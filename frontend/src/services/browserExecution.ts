import { ApiError } from '../api';
import { codingApi } from '../services/apiService';
import {
  executeJavaScriptInBrowser,
  type BrowserExecutionResult,
} from '../utils/browserJsSandbox';

export interface RunBrowserJsOptions {
  code: string;
  input?: unknown[];
  timeoutMs?: number;
  instrumentTrace?: boolean;
  signal?: AbortSignal;
}

/**
 * Instruments JavaScript via the backend AST endpoint (which never executes user code)
 * and runs the resulting code inside the isolated browser sandbox.
 */
export async function runJavaScriptInBrowser(
  options: RunBrowserJsOptions
): Promise<BrowserExecutionResult & { concepts?: string[] }> {
  const startedAt = Date.now();
  const shouldInstrument = options.instrumentTrace !== false;
  let sourceToRun = options.code;
  let concepts: string[] | undefined;

  if (shouldInstrument) {
    try {
      const instrumented = await codingApi.instrumentCode(options.code);
      if (instrumented && typeof instrumented.instrumentedCode === 'string' && instrumented.instrumentedCode.trim()) {
        sourceToRun = instrumented.instrumentedCode;
        concepts = instrumented.concepts;
      }
    } catch (error) {
      if (error instanceof ApiError && (error.status === 400 || error.code === 'syntax_error' || error.code === 'validation')) {
        return {
          ok: false,
          output: '',
          error: error.message,
          trace: [],
          truncated: false,
          durationMs: Date.now() - startedAt,
        };
      }
      // If AST endpoint is unavailable in an offline/mock test environment, fall back to direct sandbox run.
    }
  }

  const result = await executeJavaScriptInBrowser({
    code: sourceToRun,
    input: options.input,
    timeoutMs: options.timeoutMs,
    signal: options.signal,
  });

  return {
    ...result,
    ...(concepts ? { concepts } : {}),
  };
}
