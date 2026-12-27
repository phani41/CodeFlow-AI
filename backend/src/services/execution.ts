import { env } from '../config/env.js';
import { AppError } from '../middleware/errorHandler.js';
import type { ExecutionResult } from '../types.js';
import { analyzeConcepts } from './concepts.js';
import { getExecutionProvider } from './executionProvider.js';
import { instrumentJavaScript } from './instrument.js';

export function instrumentJavaScriptForBrowser(code: string): {
  instrumentedCode: string;
  concepts: string[];
} {
  if (code.length > 50_000) {
    throw new AppError(400, 'validation', 'Code exceeds the 50 KB limit.');
  }
  try {
    const instrumentedCode = instrumentJavaScript(code);
    let concepts: string[] = [];
    try {
      concepts = analyzeConcepts(code);
    } catch {
      concepts = [];
    }
    return { instrumentedCode, concepts };
  } catch (error) {
    throw new AppError(
      400,
      'syntax_error',
      error instanceof Error ? error.message : 'JavaScript parse error.'
    );
  }
}

/**
 * Executes code ONLY when an external execution provider is explicitly configured and
 * supports the requested language. Arbitrary user code is never executed on the Express host.
 */
export async function executeJavaScript(
  code: string,
  input: unknown[] = [],
  languageId = 'javascript'
): Promise<ExecutionResult> {
  if (code.length > 50_000) {
    throw new AppError(400, 'validation', 'Code exceeds the 50 KB limit.');
  }

  // Validate AST subset up front for JavaScript without executing anything on the host.
  let preparedCode = code;
  if (languageId.toLowerCase() === 'javascript' || languageId.toLowerCase() === 'js') {
    try {
      preparedCode = instrumentJavaScript(code);
    } catch (error) {
      throw new AppError(
        400,
        'syntax_error',
        error instanceof Error ? error.message : 'JavaScript parse error.'
      );
    }
  }

  const provider = getExecutionProvider();
  const supported = await provider.supportsLanguage(languageId);
  if (!supported) {
    throw new AppError(
      503,
      'execution_provider_unavailable',
      'Server-side execution is unavailable because no external execution provider is configured. Execute JavaScript safely inside the browser sandbox.'
    );
  }

  return provider.executeCode({
    languageId,
    code: preparedCode,
    input,
    timeoutMs: env.EXECUTION_TIMEOUT_MS,
  });
}
