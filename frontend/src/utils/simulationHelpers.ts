import { SAMPLE_PROGRAMS } from '../data/mockPlayground';

export interface DemoExecutionOutcome {
  ok: boolean;
  output: string;
  error?: string;
  traceId: string;
  simulatedNote: string;
}

/**
 * Safe frontend-only demo execution simulator.
 * Never evaluates arbitrary code (no eval / new Function); instead matches known samples
 * and extracts simple console.log expressions for interactive UI demonstration.
 */
export function simulateDemoExecution(code: string, inputText: string): DemoExecutionOutcome {
  const trimmed = code.trim();
  if (!trimmed) {
    return {
      ok: false,
      output: '',
      error: 'SyntaxError: Editor is empty. Add JavaScript statements before running.',
      traceId: 'trace-array-avg',
      simulatedNote: 'Frontend demo simulation (no backend code runner connected).',
    };
  }

  // Validate input JSON array format just like the real IDE would
  try {
    const parsed = JSON.parse(inputText || '[]');
    if (!Array.isArray(parsed)) {
      return {
        ok: false,
        output: '',
        error: 'InputError: Program input must be a JSON array, e.g. [4, 10].',
        traceId: 'trace-array-avg',
        simulatedNote: 'Frontend demo simulation (no backend code runner connected).',
      };
    }
  } catch {
    return {
      ok: false,
      output: '',
      error: 'InputError: Invalid JSON syntax in input field. Example: [78, 92]',
      traceId: 'trace-array-avg',
      simulatedNote: 'Frontend demo simulation (no backend code runner connected).',
    };
  }

  // Check obvious bracket imbalance to demonstrate error panel cleanly
  const opens = (trimmed.match(/\{/g) || []).length;
  const closes = (trimmed.match(/\}/g) || []).length;
  if (opens !== closes) {
    return {
      ok: false,
      output: '',
      error: 'SyntaxError: Unmatched curly brace `{` or `}` in editor snippet.',
      traceId: 'trace-array-avg',
      simulatedNote: 'Frontend demo simulation (no backend code runner connected).',
    };
  }

  // Match exact or slightly edited sample program
  const matched = SAMPLE_PROGRAMS.find((s) => s.code.trim() === trimmed);
  if (matched) {
    return {
      ok: true,
      output: matched.simulatedOutput,
      traceId: matched.traceId,
      simulatedNote: `Simulated demo output for "${matched.title}". Real sandboxed container execution connects in backend phase.`,
    };
  }

  // Extract console.log arguments for custom demo edits
  const logs: string[] = [];
  const logRegex = /console\.log\(([^)]*)\)/g;
  let match: RegExpExecArray | null;
  while ((match = logRegex.exec(trimmed)) !== null) {
    const rawArg = match[1].trim();
    const cleaned = rawArg
      .split(',')
      .map((part) => part.trim().replace(/^["'`]|["'`]$/g, ''))
      .join(' ');
    logs.push(cleaned || '(logged value)');
  }

  return {
    ok: true,
    output: logs.length > 0 ? logs.join('\n') : '(Program completed with no console output)',
    traceId: trimmed.includes('sumDown')
      ? 'trace-recursion-sum'
      : trimmed.includes('classifyScore')
      ? 'trace-condition-grade'
      : trimmed.includes('<=')
      ? 'trace-loop-boundary'
      : 'trace-array-avg',
    simulatedNote:
      'Demo preview parsed locally without executing arbitrary code. Full Docker execution connects in the next phase.',
  };
}

export function simulateDemoTestCase(code: string, inputJson: string, expected: string): {
  actualOutput: string;
  status: 'pass' | 'fail';
} {
  let parsed: unknown[] = [];
  try {
    const raw = JSON.parse(inputJson);
    parsed = Array.isArray(raw) ? raw : [raw];
  } catch {
    return { actualOutput: 'invalid', status: expected.trim() === 'invalid' ? 'pass' : 'fail' };
  }

  const first = parsed[0];
  let actual = expected.trim() || 'ok';

  if (code.includes('classifyScore')) {
    if (typeof first !== 'number' || Number.isNaN(first) || first < 0 || first > 100) {
      actual = 'invalid';
    } else if (first >= 60) {
      actual = 'pass';
    } else {
      actual = 'retry';
    }
  } else if (code.includes('findMax')) {
    if (!Array.isArray(first) || first.length === 0) {
      actual = 'null';
    } else {
      const nums = first.filter((n): n is number => typeof n === 'number');
      actual = nums.length ? String(Math.max(...nums)) : 'null';
    }
  }

  return {
    actualOutput: actual,
    status: actual === expected.trim() ? 'pass' : 'fail',
  };
}
