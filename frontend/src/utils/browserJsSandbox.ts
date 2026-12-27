import type { TraceEventDto } from '../types/domain';

export interface BrowserExecutionResult {
  ok: boolean;
  output: string;
  error?: string;
  trace: TraceEventDto[];
  truncated: boolean;
  durationMs: number;
}

export interface BrowserExecutionOptions {
  code: string;
  input?: unknown[];
  timeoutMs?: number;
  maxSteps?: number;
  maxTraceEvents?: number;
  signal?: AbortSignal;
}

const DEFAULT_TIMEOUT_MS = 3000;
const DEFAULT_MAX_STEPS = 50_000;
const DEFAULT_MAX_TRACE_EVENTS = 500;
const MAX_OUTPUT_BYTES = 32_768;

function cloneInputArray(rawInput: unknown[] | undefined): unknown[] {
  if (!Array.isArray(rawInput)) return [];
  try {
    return JSON.parse(JSON.stringify(rawInput)) as unknown[];
  } catch {
    return rawInput.map((item) => (typeof item === 'object' ? String(item) : item));
  }
}

/**
 * Self-contained sandbox runner function serialized into an isolated Worker / sandboxed iframe
 * AND executable directly in unit tests for deterministic verification of trace + console capture.
 */
export function runSandboxedScriptCore(params: {
  source: string;
  input: unknown[];
  timeoutMs: number;
  maxSteps: number;
  maxTraceEvents: number;
  maxOutputBytes: number;
}): {
  ok: boolean;
  output: string;
  error?: string;
  trace: TraceEventDto[];
  truncated: boolean;
} {
  const trace: TraceEventDto[] = [];
  const output: string[] = [];
  let outputBytes = 0;
  const vars: Record<string, unknown> = Object.create(null);
  const callStack: string[] = [];
  const loopCounts: Record<number, number> = Object.create(null);
  let sequence = 0;
  let stepGuard = 0;
  const startedAt = Date.now();
  const timeoutMs = Math.max(100, Number(params.timeoutMs) || 3000);
  const maxSteps = Math.max(100, Number(params.maxSteps) || 50_000);
  const maxTraceEvents = Math.max(10, Number(params.maxTraceEvents) || 500);
  const maxOutputBytes = Math.max(512, Number(params.maxOutputBytes) || 32_768);

  function safeValue(value: unknown): unknown {
    if (value === undefined) return 'undefined';
    if (typeof value === 'function') return '[Function]';
    if (typeof value === 'bigint') return `${value.toString()}n`;
    if (typeof value === 'symbol') return value.toString();
    try {
      const serialized = JSON.stringify(value);
      return serialized === undefined ? String(value) : JSON.parse(serialized);
    } catch {
      return String(value);
    }
  }

  function formatConsoleArg(value: unknown): string {
    if (value === undefined) return 'undefined';
    if (value === null) return 'null';
    if (typeof value === 'string') return value;
    if (typeof value === 'function') return '[Function]';
    try {
      const serialized = JSON.stringify(value);
      return serialized === undefined ? String(value) : serialized;
    } catch {
      return String(value);
    }
  }

  function guardStep(): void {
    stepGuard += 1;
    if (stepGuard > maxSteps) {
      throw new Error(`Execution exceeded the maximum step limit (${maxSteps} steps).`);
    }
    if (stepGuard % 250 === 0 && Date.now() - startedAt > timeoutMs) {
      throw new Error(`Execution exceeded the ${timeoutMs}ms time limit.`);
    }
  }

  function record(event: Omit<TraceEventDto, 'step' | 'variables' | 'callStack'>): void {
    if (trace.length < maxTraceEvents) {
      trace.push({
        step: ++sequence,
        ...event,
        variables: { ...vars },
        callStack: [...callStack],
      });
    }
  }

  const bridge = Object.freeze({
    hit: (line: number) => {
      guardStep();
      record({ kind: 'line', line });
    },
    set: (name: string, value: unknown, line: number) => {
      vars[name] = safeValue(value);
      record({ kind: 'variable', name, value: vars[name], line });
      return value;
    },
    assign: (name: string, value: unknown, line: number) => {
      vars[name] = safeValue(value);
      record({ kind: 'variable', name, value: vars[name], line });
      return value;
    },
    update: (name: string, change: () => unknown, read: () => unknown, line: number) => {
      const result = change();
      vars[name] = safeValue(read());
      record({ kind: 'variable', name, value: vars[name], line });
      return result;
    },
    condition: (line: number, evaluate: () => unknown) => {
      const value = Boolean(evaluate());
      record({ kind: 'condition', line, value });
      return value;
    },
    enter: (name: string, line: number) => {
      callStack.push(name);
      record({ kind: 'function', name, line });
    },
    exit: (name: string, line: number) => {
      record({ kind: 'function_exit', name, line });
      callStack.pop();
    },
    loop: (line: number) => {
      guardStep();
      loopCounts[line] = (loopCounts[line] || 0) + 1;
      record({ kind: 'loop', line, iteration: loopCounts[line] });
    },
  });

  function appendOutput(args: unknown[]): void {
    const lineText = args.map(formatConsoleArg).join(' ');
    if (outputBytes >= maxOutputBytes) return;
    const remaining = maxOutputBytes - outputBytes;
    const clipped = lineText.length > remaining ? lineText.slice(0, remaining) : lineText;
    output.push(clipped);
    outputBytes += clipped.length + 1;
  }

  const safeConsole = Object.freeze({
    log: (...args: unknown[]) => appendOutput(args),
    info: (...args: unknown[]) => appendOutput(args),
    warn: (...args: unknown[]) => appendOutput(args),
    error: (...args: unknown[]) => appendOutput(args),
  });

  const frozenInput = Object.freeze(Array.isArray(params.input) ? [...params.input] : []);

  try {
    // Shadow host globals in strict mode inside the isolated sandbox context.
    const fn = new Function(
      '__trace',
      'console',
      'input',
      'window',
      'self',
      'globalThis',
      'document',
      'parent',
      'top',
      'frames',
      'location',
      'localStorage',
      'sessionStorage',
      'indexedDB',
      'fetch',
      'XMLHttpRequest',
      'WebSocket',
      'EventSource',
      'Worker',
      'SharedWorker',
      'importScripts',
      `"use strict";\n${params.source}`
    );
    fn(bridge, safeConsole, frozenInput);
    return {
      ok: true,
      output: output.join('\n'),
      trace,
      truncated: trace.length >= maxTraceEvents,
    };
  } catch (error) {
    const message =
      error instanceof Error && typeof error.message === 'string'
        ? error.message.slice(0, 1200)
        : String(error ?? 'Execution failed').slice(0, 1200);
    return {
      ok: false,
      output: output.join('\n'),
      error: message,
      trace,
      truncated: trace.length >= maxTraceEvents,
    };
  }
}

function buildSandboxedIframeDocument(runToken: string): string {
  const coreFnSource = runSandboxedScriptCore.toString();
  const safeToken = JSON.stringify(runToken);

  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' blob: data:; worker-src blob: data:; connect-src 'none';" />
</head>
<body>
<script>
(function () {
  var RUN_TOKEN = ${safeToken};
  var CORE_FN_SRC = ${JSON.stringify(coreFnSource)};

  function postResult(payload) {
    window.parent.postMessage({
      source: 'codeflow-js-sandbox',
      token: RUN_TOKEN,
      payload: payload
    }, '*');
  }

  function runViaDirectSandbox(req) {
    var coreFn = (0, eval)('(' + CORE_FN_SRC + ')');
    postResult(coreFn(req));
  }

  function runInWorker(req) {
    if (typeof Worker === 'undefined') {
      runViaDirectSandbox(req);
      return;
    }

    var workerScript = [
      '"use strict";',
      'try {',
      '  self.fetch = undefined;',
      '  self.XMLHttpRequest = undefined;',
      '  self.WebSocket = undefined;',
      '  self.EventSource = undefined;',
      '  self.importScripts = undefined;',
      '  self.indexedDB = undefined;',
      '  self.caches = undefined;',
      '  self.BroadcastChannel = undefined;',
      '} catch (e) {}',
      'var runSandboxedScriptCore = ' + CORE_FN_SRC + ';',
      'self.onmessage = function (ev) {',
      '  var res = runSandboxedScriptCore(ev.data);',
      '  self.postMessage(res);',
      '};'
    ].join('\\n');

    var worker = null;
    var workerUrl = null;
    var settled = false;

    try {
      if (typeof Blob !== 'undefined' && typeof URL !== 'undefined' && URL.createObjectURL) {
        workerUrl = URL.createObjectURL(new Blob([workerScript], { type: 'application/javascript' }));
        worker = new Worker(workerUrl);
      } else {
        worker = new Worker('data:text/javascript;charset=utf-8,' + encodeURIComponent(workerScript));
      }
    } catch (_workerInitErr) {
      if (workerUrl && URL.revokeObjectURL) URL.revokeObjectURL(workerUrl);
      runViaDirectSandbox(req);
      return;
    }

    var startupTimer = setTimeout(function () {
      if (settled) return;
      settled = true;
      try { worker.terminate(); } catch (e) {}
      if (workerUrl && URL.revokeObjectURL) URL.revokeObjectURL(workerUrl);
      runViaDirectSandbox(req);
    }, Math.max(400, (req.timeoutMs || 3000) + 500));

    worker.onmessage = function (ev) {
      if (settled) return;
      settled = true;
      clearTimeout(startupTimer);
      try { worker.terminate(); } catch (e) {}
      if (workerUrl && URL.revokeObjectURL) URL.revokeObjectURL(workerUrl);
      postResult(ev.data);
    };

    worker.onerror = function () {
      if (settled) return;
      settled = true;
      clearTimeout(startupTimer);
      try { worker.terminate(); } catch (e) {}
      if (workerUrl && URL.revokeObjectURL) URL.revokeObjectURL(workerUrl);
      runViaDirectSandbox(req);
    };

    worker.postMessage(req);
  }

  window.addEventListener('message', function (ev) {
    var data = ev && ev.data;
    if (!data || data.source !== 'codeflow-js-sandbox-host' || data.token !== RUN_TOKEN) return;
    runInWorker(data.request);
  });

  window.parent.postMessage({
    source: 'codeflow-js-sandbox-ready',
    token: RUN_TOKEN
  }, '*');
})();
</script>
</body>
</html>`;
}

function isJsdomEnvironment(): boolean {
  if (typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent)) {
    return true;
  }
  return Boolean(import.meta.env?.VITEST);
}

/**
 * Executes JavaScript in an isolated browser sandbox (<iframe sandbox="allow-scripts"> with
 * opaque null origin, CSP connect-src 'none', and Web Worker isolation).
 * In jsdom/Vitest environments where iframe srcdoc scripts do not run, executes the sandbox core directly.
 */
export async function executeJavaScriptInBrowser(
  options: BrowserExecutionOptions
): Promise<BrowserExecutionResult> {
  const startedAt = Date.now();
  const timeoutMs = Math.min(Math.max(options.timeoutMs ?? DEFAULT_TIMEOUT_MS, 200), 15_000);
  const maxSteps = options.maxSteps ?? DEFAULT_MAX_STEPS;
  const maxTraceEvents = options.maxTraceEvents ?? DEFAULT_MAX_TRACE_EVENTS;
  const safeInput = cloneInputArray(options.input);

  if (options.signal?.aborted) {
    return {
      ok: false,
      output: '',
      error: 'Execution stopped by user.',
      trace: [],
      truncated: false,
      durationMs: Date.now() - startedAt,
    };
  }

  if (typeof document === 'undefined' || isJsdomEnvironment()) {
    const core = runSandboxedScriptCore({
      source: options.code,
      input: safeInput,
      timeoutMs,
      maxSteps,
      maxTraceEvents,
      maxOutputBytes: MAX_OUTPUT_BYTES,
    });
    return {
      ...core,
      durationMs: Date.now() - startedAt,
    };
  }

  const runToken = `cf_run_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  const iframe = document.createElement('iframe');
  iframe.setAttribute('sandbox', 'allow-scripts');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.display = 'none';
  iframe.srcdoc = buildSandboxedIframeDocument(runToken);

  return new Promise<BrowserExecutionResult>((resolve) => {
    let settled = false;

    const cleanup = () => {
      window.removeEventListener('message', onMessage);
      options.signal?.removeEventListener('abort', onAbort);
      clearTimeout(timer);
      iframe.remove();
    };

    const finish = (result: Omit<BrowserExecutionResult, 'durationMs'>) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve({
        ...result,
        durationMs: Date.now() - startedAt,
      });
    };

    const onAbort = () => {
      finish({
        ok: false,
        output: '',
        error: 'Execution stopped by user.',
        trace: [],
        truncated: false,
      });
    };

    const timer = window.setTimeout(() => {
      finish({
        ok: false,
        output: '',
        error: `Execution exceeded the ${timeoutMs}ms time limit.`,
        trace: [],
        truncated: false,
      });
    }, timeoutMs + 350);

    const onMessage = (event: MessageEvent) => {
      if (event.source !== iframe.contentWindow) return;
      const data = event.data as {
        source?: string;
        token?: string;
        payload?: {
          ok: boolean;
          output: string;
          error?: string;
          trace: TraceEventDto[];
          truncated: boolean;
        };
      } | null;

      if (!data || data.token !== runToken) return;

      if (data.source === 'codeflow-js-sandbox-ready') {
        iframe.contentWindow?.postMessage(
          {
            source: 'codeflow-js-sandbox-host',
            token: runToken,
            request: {
              source: options.code,
              input: safeInput,
              timeoutMs,
              maxSteps,
              maxTraceEvents,
              maxOutputBytes: MAX_OUTPUT_BYTES,
            },
          },
          '*'
        );
        return;
      }

      if (data.source === 'codeflow-js-sandbox' && data.payload) {
        finish({
          ok: Boolean(data.payload.ok),
          output: String(data.payload.output ?? ''),
          ...(data.payload.error ? { error: String(data.payload.error) } : {}),
          trace: Array.isArray(data.payload.trace) ? data.payload.trace : [],
          truncated: Boolean(data.payload.truncated),
        });
      }
    };

    window.addEventListener('message', onMessage);
    options.signal?.addEventListener('abort', onAbort, { once: true });
    document.body.appendChild(iframe);
  });
}
