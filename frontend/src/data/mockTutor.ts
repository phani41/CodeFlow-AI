import type { TutorConversation, TutorMessage } from '../types/domain';

export const SUGGESTED_TUTOR_QUESTIONS = [
  'Why did this loop run one extra time?',
  'Explain this code line by line',
  'What happens on the call stack here?',
  'How could an off-by-one bug happen?',
];

export const INITIAL_TUTOR_CONVERSATIONS: TutorConversation[] = [
  {
    id: 'conv-loops',
    title: 'Off-by-one loop boundaries',
    updatedAt: '2026-12-26T09:15:00.000Z',
    attachedCode: `for (let i = 0; i <= scores.length; i++) {\n  total += scores[i];\n}`,
    messages: [
      {
        id: 'm-1',
        role: 'student',
        content: 'Why does `total` turn into `NaN` when I use `<= scores.length`?',
        timestamp: '2026-12-26T09:14:00.000Z',
      },
      {
        id: 'm-2',
        role: 'assistant',
        content:
          'Demo Tutor Response: Great catch! In a 3-element array, valid indices are `0`, `1`, and `2`. Using `i <= scores.length` lets `i` reach `3`, where `scores[3]` is `undefined`. Adding `undefined` to a number produces `NaN`.',
        codeSnippet: `// Valid indices: 0 .. scores.length - 1\nfor (let i = 0; i < scores.length; i++) {\n  total += scores[i];\n}`,
        timestamp: '2026-12-26T09:15:00.000Z',
        sources: ['Loop Boundaries', 'Arrays & Zero-Based Indices'],
      },
    ],
  },
  {
    id: 'conv-recursion',
    title: 'Understanding recursive return flow',
    updatedAt: '2026-12-25T16:40:00.000Z',
    attachedCode: `function sumDown(n) {\n  if (n <= 1) return n;\n  return n + sumDown(n - 1);\n}`,
    messages: [
      {
        id: 'm-3',
        role: 'student',
        content: 'Does `sumDown(3)` return 1 or 6 when the base case hits?',
        timestamp: '2026-12-25T16:39:00.000Z',
      },
      {
        id: 'm-4',
        role: 'assistant',
        content:
          'Demo Tutor Response: Only the innermost frame `sumDown(1)` returns `1`. Each paused frame above it finishes its pending addition (`2 + 1 = 3`, then `3 + 3 = 6`) as the call stack unwinds.',
        codeSnippet: `sumDown(3) -> 3 + sumDown(2)\n  sumDown(2) -> 2 + sumDown(1)\n    sumDown(1) -> returns 1`,
        timestamp: '2026-12-25T16:40:00.000Z',
        sources: ['Recursion & Base Cases'],
      },
    ],
  },
];

export function buildMockTutorReply(question: string, attachedCode: string): TutorMessage {
  const lower = question.toLowerCase();
  const hasCode = attachedCode.trim().length > 0;
  let content =
    'Demo Tutor Response: Follow execution sequentially from the first statement. Watch how each variable binding changes before every condition check and function return.';
  let codeSnippet: string | undefined;
  let sources = ['Execution Tracing Guide'];

  if (lower.includes('loop') || attachedCode.includes('for') || attachedCode.includes('while')) {
    content =
      'Demo Tutor Response: A `for` loop executes in four repeating phases: (1) initialize once, (2) evaluate the condition, (3) run the loop body if true, and (4) run the update step (`i++`). Check whether `<` or `<=` matches the final valid index.';
    codeSnippet = `for (let i = 0; i < items.length; i++) {\n  // Runs for 0, 1, ..., items.length - 1\n}`;
    sources = ['Loop Boundaries', 'Arrays & Zero-Based Indices'];
  } else if (lower.includes('stack') || lower.includes('recurs') || attachedCode.includes('return')) {
    content =
      'Demo Tutor Response: Every function invocation pushes a new stack frame with its own parameter values. Once `return` runs, that frame pops off the stack and hands its return value back to the caller line.';
    codeSnippet = `// Trace frame depth:\n// [global] -> [fn(3)] -> [fn(2)] -> [fn(1)] (base case)`;
    sources = ['Functions & Call Frames', 'Recursion & Base Cases'];
  } else if (lower.includes('line by line') && hasCode) {
    const lines = attachedCode.trim().split('\n').length;
    content = `Demo Tutor Response: Your attached snippet has ${lines} line${lines === 1 ? '' : 's'}. Start by identifying variable declarations, then trace any conditional checks or loop headers to see which lines repeat and what values print.`;
    sources = ['Code Reading Strategy'];
  }

  return {
    id: `m-${Date.now()}`,
    role: 'assistant',
    content,
    codeSnippet,
    timestamp: new Date().toISOString(),
    sources,
  };
}
