import { describe, expect, it } from 'vitest';
import {
  executeJavaScriptInBrowser,
  runSandboxedScriptCore,
} from './browserJsSandbox';

describe('isolated browser JavaScript sandbox', () => {
  it('executes JavaScript, captures console output, reads frozen input, and records trace events', () => {
    const result = runSandboxedScriptCore({
      source: `
        __trace.hit(1);
        const total = input[0] + input[1];
        __trace.set('total', total, 2);
        console.log('sum =', total);
      `,
      input: [4, 6],
      timeoutMs: 2000,
      maxSteps: 10_000,
      maxTraceEvents: 500,
      maxOutputBytes: 32_768,
    });

    expect(result.ok).toBe(true);
    expect(result.output).toBe('sum = 10');
    expect(result.trace.some((ev) => ev.kind === 'variable' && ev.name === 'total' && ev.value === 10)).toBe(true);
  });

  it('shadows host DOM and network globals inside the execution scope', () => {
    const result = runSandboxedScriptCore({
      source: `
        console.log(
          typeof window,
          typeof document,
          typeof localStorage,
          typeof fetch,
          typeof parent
        );
      `,
      input: [],
      timeoutMs: 2000,
      maxSteps: 10_000,
      maxTraceEvents: 500,
      maxOutputBytes: 32_768,
    });

    expect(result.ok).toBe(true);
    expect(result.output).toBe('undefined undefined undefined undefined undefined');
  });

  it('enforces step guard on infinite loops and catches runtime errors cleanly', () => {
    const loopResult = runSandboxedScriptCore({
      source: 'while (true) { __trace.loop(1); }',
      input: [],
      timeoutMs: 2000,
      maxSteps: 200,
      maxTraceEvents: 500,
      maxOutputBytes: 32_768,
    });
    expect(loopResult.ok).toBe(false);
    expect(loopResult.error).toMatch(/maximum step limit/i);

    const errResult = runSandboxedScriptCore({
      source: 'throw new Error("boom");',
      input: [],
      timeoutMs: 2000,
      maxSteps: 10_000,
      maxTraceEvents: 500,
      maxOutputBytes: 32_768,
    });
    expect(errResult.ok).toBe(false);
    expect(errResult.error).toContain('boom');
  });

  it('honors AbortSignal cancellation in executeJavaScriptInBrowser', async () => {
    const controller = new AbortController();
    controller.abort();
    const res = await executeJavaScriptInBrowser({
      code: 'console.log("should not run");',
      signal: controller.signal,
    });
    expect(res.ok).toBe(false);
    expect(res.error).toMatch(/stopped/i);
  });
});
