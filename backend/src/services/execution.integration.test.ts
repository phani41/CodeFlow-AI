import { describe, expect, it } from 'vitest';
import { executeJavaScript } from './execution.js';

const dockerTest = process.env.RUN_DOCKER_INTEGRATION === '1' ? it : it.skip;

describe('restricted Docker execution integration', () => {
  dockerTest('captures output, assignments, condition outcomes, loop steps, and function stack', async () => {
    const result = await executeJavaScript('function sumTo(n) { let total = 0; for (let i = 1; i <= n; i++) total += i; return total; } console.log(sumTo(3));');
    expect(result.ok).toBe(true);
    expect(result.output).toBe('6');
    expect(result.trace.some((event) => event.kind === 'condition')).toBe(true);
    expect(result.trace.some((event) => event.kind === 'loop')).toBe(true);
    expect(result.trace.some((event) => event.callStack?.includes('sumTo'))).toBe(true);
  });

  dockerTest('returns a runtime error and contains infinite loops', async () => {
    const error = await executeJavaScript('throw new Error("expected failure");');
    const timeout = await executeJavaScript('while (true) {}');
    expect(error.ok).toBe(false);
    expect(error.error).toContain('expected failure');
    expect(timeout.ok).toBe(false);
    expect(timeout.error).toMatch(/timed out|timeout/i);
  });
});
