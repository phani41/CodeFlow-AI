import { env } from '../config/env.js';
import { resolveLanguageRuntime } from '../config/runtimes.js';
import { AppError } from '../middleware/errorHandler.js';
import type { ExecutionResult, TraceEvent } from '../types.js';
import { analyzeConcepts } from './concepts.js';
import { getExecutionProvider } from './executionProvider.js';
import { instrumentJavaScript } from './instrument.js';

const TRACE_MARKER_PREFIX = '__CODEFLOW_TRACE_V1__';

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

function wrapInstrumentedJavaScriptForJudge0(instrumentedCode: string, input: unknown[]): string {
  const serializedInput = JSON.stringify(input ?? []);
  return `
const fs = require('node:fs');
const input = ${serializedInput};
let __rawStdin = '';
try { __rawStdin = fs.readFileSync(0, 'utf8'); } catch {}
const stdinLines = __rawStdin ? __rawStdin.replace(/\\r\\n/g, '\\n').split('\\n') : [];
const __logs = [];
const __steps = [];
const MAX_STEPS = 400;
let __stepCount = 0;
let __truncated = false;
const __vars = {};
const __stack = ['main'];
function __snap(val) {
  if (val === undefined) return 'undefined';
  if (val === null) return null;
  if (typeof val === 'function') return '[Function]';
  if (typeof val === 'string') return val.length > 160 ? val.slice(0, 160) + '...' : val;
  if (typeof val === 'number' || typeof val === 'boolean') return val;
  try { return JSON.parse(JSON.stringify(val)); } catch { return String(val); }
}
function __push(evt) {
  if (__steps.length >= MAX_STEPS) { __truncated = true; return; }
  __steps.push({ step: ++__stepCount, ...evt, variables: { ...__vars }, callStack: [...__stack] });
}
const __trace = {
  hit(line) { __push({ kind: 'line', line }); },
  set(name, val, line) { __vars[name] = __snap(val); __push({ kind: 'assign', name, value: __vars[name], line }); return val; },
  assign(name, val, line) { __vars[name] = __snap(val); __push({ kind: 'assign', name, value: __vars[name], line }); return val; },
  update(name, mutateFn, readFn, line) { const next = mutateFn(); __vars[name] = __snap(readFn()); __push({ kind: 'update', name, value: __vars[name], line }); return next; },
  condition(line, fn) { const res = Boolean(fn()); __push({ kind: 'condition', line, value: res }); return res; },
  loop(line) { __push({ kind: 'loop', line }); },
  enter(name, line) { __stack.push(name); __push({ kind: 'enter', name, line }); },
  exit(name, line) { __push({ kind: 'exit', name, line }); if (__stack.length > 1) __stack.pop(); },
};
const console = {
  log: (...args) => __logs.push(args.map((a) => typeof a === 'object' ? JSON.stringify(a) : String(a)).join(' ')),
  info: (...args) => __logs.push(args.map((a) => typeof a === 'object' ? JSON.stringify(a) : String(a)).join(' ')),
  warn: (...args) => __logs.push(args.map((a) => typeof a === 'object' ? JSON.stringify(a) : String(a)).join(' ')),
  error: (...args) => __logs.push(args.map((a) => typeof a === 'object' ? JSON.stringify(a) : String(a)).join(' ')),
};
let __runErr = null;
try {
${instrumentedCode}
} catch (err) {
  __runErr = err instanceof Error ? err.message : String(err);
}
const __payload = {
  output: __logs.join('\\n'),
  error: __runErr,
  trace: __steps,
  truncated: __truncated,
};
process.stdout.write('${TRACE_MARKER_PREFIX}' + Buffer.from(JSON.stringify(__payload), 'utf8').toString('base64'));
if (__runErr) {
  process.stderr.write(__runErr + '\\n');
  process.exitCode = 1;
}
`.trim();
}

function parseWrappedTraceResult(raw: ExecutionResult): ExecutionResult {
  const markerIndex = raw.output.lastIndexOf(TRACE_MARKER_PREFIX);
  if (markerIndex === -1) {
    return raw;
  }
  const leadingStdout = raw.output.slice(0, markerIndex).trim();
  const encoded = raw.output.slice(markerIndex + TRACE_MARKER_PREFIX.length).trim();
  try {
    const decoded = JSON.parse(Buffer.from(encoded, 'base64').toString('utf8')) as {
      output?: string;
      error?: string | null;
      trace?: TraceEvent[];
      truncated?: boolean;
    };
    const combinedOutput = [leadingStdout, decoded.output ?? ''].filter(Boolean).join('\n');
    const errorText = decoded.error || raw.error;
    return {
      ok: !decoded.error && raw.ok,
      status: decoded.error ? 'runtime_error' : raw.status ?? 'completed',
      output: combinedOutput,
      ...(errorText ? { error: errorText } : {}),
      compileOutput: raw.compileOutput ?? '',
      runtimeError: decoded.error || raw.runtimeError || '',
      executionTimeSec: raw.executionTimeSec ?? null,
      memoryKb: raw.memoryKb ?? null,
      trace: Array.isArray(decoded.trace) ? decoded.trace : [],
      truncated: Boolean(decoded.truncated),
    };
  } catch {
    return raw;
  }
}

/**
 * Executes user code exclusively via the configured external execution provider (e.g., Judge0 CE).
 * Arbitrary user code is never executed directly inside the Express server process.
 */
export async function executeJavaScript(
  code: string,
  input: unknown[] = [],
  languageId = 'javascript',
  options?: { stdin?: string; includeTrace?: boolean }
): Promise<ExecutionResult> {
  if (code.length > 50_000) {
    throw new AppError(400, 'validation', 'Code exceeds the 50 KB limit.');
  }

  const runtime = resolveLanguageRuntime(languageId);
  if (!runtime) {
    throw new AppError(400, 'validation', `Unsupported programming language: ${languageId}`);
  }

  if (runtime.executionMode !== 'external-provider') {
    throw new AppError(
      400,
      'validation',
      `${runtime.displayName} runs in ${runtime.executionMode} mode and cannot be executed on the server runtime.`
    );
  }

  const includeTrace = options?.includeTrace ?? runtime.id === 'javascript';
  let preparedCode = code;

  if (runtime.id === 'javascript' && includeTrace) {
    let instrumentedCode: string;
    try {
      instrumentedCode = instrumentJavaScript(code);
    } catch (error) {
      throw new AppError(
        400,
        'syntax_error',
        error instanceof Error ? error.message : 'JavaScript parse error.'
      );
    }
    preparedCode = wrapInstrumentedJavaScriptForJudge0(instrumentedCode, input);
  }

  const provider = getExecutionProvider();
  const status = await provider.getStatus();
  if (!status.configured || !status.available) {
    throw new AppError(
      503,
      'execution_provider_unavailable',
      status.reason ||
        `Execution for ${runtime.displayName} is currently unavailable because no external execution provider is configured.`
    );
  }

  const supported = await provider.supportsLanguage(runtime.id);
  if (!supported) {
    throw new AppError(
      503,
      'execution_provider_unavailable',
      `The configured execution provider (${status.providerName}) does not currently have a runtime available for ${runtime.displayName}.`
    );
  }

  const stdinValue =
    options?.stdin ??
    (input.length > 0 ? input.map((item) => (typeof item === 'string' ? item : JSON.stringify(item))).join('\n') : '');

  const rawResult = await provider.executeCode({
    languageId: runtime.id,
    code: preparedCode,
    input,
    stdin: stdinValue,
    timeoutMs: Math.max(env.EXECUTION_TIMEOUT_MS, runtime.timeoutMs),
  });

  if (rawResult.status === 'unavailable') {
    throw new AppError(
      503,
      'execution_provider_unavailable',
      rawResult.error || `Execution provider is unavailable for ${runtime.displayName}.`
    );
  }

  return runtime.id === 'javascript' && includeTrace
    ? parseWrappedTraceResult(rawResult)
    : rawResult;
}
