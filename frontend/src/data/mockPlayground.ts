import type { SampleProgram } from '../types/domain';

export const SAMPLE_PROGRAMS: SampleProgram[] = [
  {
    id: 'sample-arrays',
    filename: 'array-average.js',
    title: 'Array Average Loop',
    category: 'Arrays',
    description: 'Accumulate numeric scores across an array using a zero-indexed for loop.',
    code: `const scores = [72, 91, 64];
let total = 0;

for (let i = 0; i < scores.length; i++) {
  total += scores[i];
}

const average = Math.round((total / scores.length) * 10) / 10;
console.log("Total:", total);
console.log("Average:", average);`,
    defaultInput: '[]',
    simulatedOutput: 'Total: 227\nAverage: 75.7',
    traceId: 'trace-array-avg',
    concepts: ['Arrays', 'Loops', 'Arithmetic'],
    insights: [
      'scores.length is 3, so valid indices are 0, 1, and 2.',
      'The loop exits when i increments to 3 because 3 < 3 is false.',
      'Accumulating into total avoids mutating the original scores array.',
    ],
  },
  {
    id: 'sample-variables',
    filename: 'variable-swap.js',
    title: 'Variables & Reassignment',
    category: 'Variables',
    description: 'Observe how let bindings update step-by-step while const references remain fixed.',
    code: `const base = 12;
let current = base;
let bonus = 5;

current = current + bonus;
bonus = bonus * 2;
const finalScore = current + bonus;

console.log("Final score:", finalScore);`,
    defaultInput: '[]',
    simulatedOutput: 'Final score: 27',
    traceId: 'trace-array-avg',
    concepts: ['Variables', 'Operators'],
    insights: [
      'current copies the primitive number 12; updating current never changes base.',
      'bonus changes from 5 to 10 before finalScore is computed.',
      'const prevents reassigning base or finalScore later in the block.',
    ],
  },
  {
    id: 'sample-loops',
    filename: 'loop-boundary.js',
    title: 'Loop Boundary Counter',
    category: 'Loops',
    description: 'Track how an inclusive <= boundary adds an extra iteration compared to <.',
    code: `let sum = 0;
const limit = 4;

for (let i = 1; i <= limit; i++) {
  sum += i;
}

console.log("Sum 1..4:", sum);`,
    defaultInput: '[4]',
    simulatedOutput: 'Sum 1..4: 10',
    traceId: 'trace-loop-boundary',
    concepts: ['Loops', 'Conditions'],
    insights: [
      'Starting at i = 1 with i <= 4 runs 4 iterations: 1, 2, 3, and 4.',
      'Changing <= to < would stop after i = 3 and output 6 instead of 10.',
      'Notice i becomes 5 on the final failed condition check before loop exit.',
    ],
  },
  {
    id: 'sample-conditions',
    filename: 'grade-classifier.js',
    title: 'Conditional Branching',
    category: 'Conditions',
    description: 'Follow short-circuit branch selection with ordered threshold checks.',
    code: `function classifyScore(score) {
  if (score < 0 || score > 100) {
    return "Invalid score";
  }
  if (score >= 85) {
    return "Distinction";
  }
  if (score >= 60) {
    return "Pass";
  }
  return "Needs review";
}

console.log(classifyScore(78));
console.log(classifyScore(92));`,
    defaultInput: '[78, 92]',
    simulatedOutput: 'Pass\nDistinction',
    traceId: 'trace-condition-grade',
    concepts: ['Conditions', 'Functions', 'Early Return'],
    insights: [
      'Early returns prevent lower branches from executing once a threshold matches.',
      'Compound condition score < 0 || score > 100 validates bounds first.',
      'Order matters: checking >= 60 before >= 85 would misclassify 92 as Pass.',
    ],
  },
  {
    id: 'sample-functions',
    filename: 'recursive-sum.js',
    title: 'Functions & Call Stack',
    category: 'Functions',
    description: 'Watch stack frames push during recursive descent and unwind back to main.',
    code: `function sumDown(n) {
  if (n <= 1) {
    return n;
  }
  return n + sumDown(n - 1);
}

const total = sumDown(3);
console.log("sumDown(3) =", total);`,
    defaultInput: '[3]',
    simulatedOutput: 'sumDown(3) = 6',
    traceId: 'trace-recursion-sum',
    concepts: ['Functions', 'Recursion', 'Call Stack'],
    insights: [
      'Each call creates an isolated parameter binding for n on the call stack.',
      'The base case n <= 1 stops recursion at sumDown(1) -> 1.',
      'Addition happens as each stack frame returns: 2 + 1 = 3, then 3 + 3 = 6.',
    ],
  },
];
