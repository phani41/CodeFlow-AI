import type {
  BugReplayTemplate,
  PredictionPrompt,
  StarterProgram,
  TestSuiteTemplate,
  WhatIfTemplate,
} from '../types/domain';

export const ONBOARDING_GOALS = [
  'Build strong fundamentals in variables, loops, and conditions',
  'Understand execution flow and call stacks visually',
  'Reduce off-by-one and runtime boundary bugs',
  'Prepare for technical coding assessments',
];

export const ONBOARDING_TOPICS = [
  'Variables',
  'Operators',
  'Conditions',
  'Loops',
  'Functions',
  'Arrays',
  'Objects',
  'Recursion',
  'Debugging',
];

export const SUGGESTED_TUTOR_QUESTIONS = [
  'Why did this loop run one extra time?',
  'Explain this code line by line',
  'What happens on the call stack here?',
  'How could an off-by-one bug happen?',
];

export const STARTER_PROGRAMS: StarterProgram[] = [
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
    concepts: ['Arrays', 'Loops', 'Arithmetic'],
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
    concepts: ['Variables', 'Operators'],
  },
  {
    id: 'sample-loops',
    filename: 'loop-boundary.js',
    title: 'Loop Boundary Counter',
    category: 'Loops',
    description: 'Track how an inclusive <= boundary adds an extra iteration compared to <.',
    code: `let sum = 0;
for (let i = 1; i <= 4; i++) {
  sum += i;
}
console.log(sum);`,
    defaultInput: '[]',
    concepts: ['Loops', 'Conditions'],
  },
  {
    id: 'sample-conditions',
    filename: 'classify-score.js',
    title: 'Conditional Branching',
    category: 'Conditions',
    description: 'Inspect branch evaluation order across guard clauses.',
    code: `function classifyScore(score) {
  if (score >= 85) return "Distinction";
  if (score >= 60) return "Pass";
  return "Retry";
}

console.log(classifyScore(78));
console.log(classifyScore(92));`,
    defaultInput: '[]',
    concepts: ['Conditions', 'Functions'],
  },
  {
    id: 'sample-functions',
    filename: 'recursive-sum.js',
    title: 'Recursive Call Stack',
    category: 'Functions',
    description: 'Watch stack frames push and unwind through a recursive base case.',
    code: `function sumDown(n) {
  if (n <= 1) return n;
  return n + sumDown(n - 1);
}

console.log(sumDown(3));`,
    defaultInput: '[]',
    concepts: ['Functions', 'Recursion'],
  },
];

export const PREDICTION_PROMPTS: PredictionPrompt[] = [
  {
    id: 'pred-loop-sum',
    title: 'Loop Boundary Sum',
    difficulty: 'Beginner',
    concept: 'Loops',
    code: `let sum = 0;
for (let i = 1; i <= 4; i++) {
  sum += i;
}
console.log(sum);`,
  },
  {
    id: 'pred-array-index',
    title: 'Array Index Offset',
    difficulty: 'Beginner',
    concept: 'Arrays',
    code: `const items = [10, 20, 30, 40];
let pick = items[1] + items[items.length - 1];
console.log(pick);`,
  },
  {
    id: 'pred-cond-branch',
    title: 'Early Return Guard',
    difficulty: 'Intermediate',
    concept: 'Conditions',
    code: `function label(score) {
  if (score >= 85) return "Distinction";
  if (score >= 60) return "Pass";
  return "Retry";
}
console.log(label(78));
console.log(label(92));`,
  },
  {
    id: 'pred-recursion',
    title: 'Recursive Accumulation',
    difficulty: 'Intermediate',
    concept: 'Recursion',
    code: `function sumDown(n) {
  if (n <= 1) return n;
  return n + sumDown(n - 1);
}
console.log(sumDown(3));`,
  },
];

export const WHAT_IF_TEMPLATES: WhatIfTemplate[] = [
  {
    id: 'whatif-boundary',
    title: 'Strict `<` vs Inclusive `<=` Boundary',
    description: 'Observe how changing a single operator alters loop iterations and final sum.',
    originalCode: `let total = 0;
const limit = 4;
for (let i = 1; i < limit; i++) {
  total += i;
}
console.log("total =", total);`,
    modifiedCode: `let total = 0;
const limit = 4;
for (let i = 1; i <= limit; i++) {
  total += i;
}
console.log("total =", total);`,
  },
  {
    id: 'whatif-threshold',
    title: 'Condition Threshold Shift',
    description: 'Test how adjusting an eligibility threshold changes branch selection.',
    originalCode: `const score = 75;
let status = "pending";
if (score >= 80) {
  status = "honors";
} else {
  status = "pass";
}
console.log(status);`,
    modifiedCode: `const score = 75;
let status = "pending";
if (score >= 70) {
  status = "honors";
} else {
  status = "pass";
}
console.log(status);`,
  },
  {
    id: 'whatif-step',
    title: 'Loop Stride (`i++` vs `i += 2`)',
    description: 'Compare single-step vs stride-2 traversal across an integer sequence.',
    originalCode: `const visited = [];
for (let i = 0; i < 6; i++) {
  visited.push(i);
}
console.log(visited.join(","));`,
    modifiedCode: `const visited = [];
for (let i = 0; i < 6; i += 2) {
  visited.push(i);
}
console.log(visited.join(","));`,
  },
];

export const BUG_REPLAY_TEMPLATES: BugReplayTemplate[] = [
  {
    id: 'bug-even-modulo',
    title: 'Inverted Modulo Check in `isEven`',
    bugType: 'Logic Error',
    incorrectCode: `function isEven(n) {
  return n % 2 === 1;
}
const result = isEven(4);
console.log("isEven(4):", result);`,
    correctedCode: `function isEven(n) {
  return n % 2 === 0;
}
const result = isEven(4);
console.log("isEven(4):", result);`,
  },
  {
    id: 'bug-offbyone',
    title: 'Off-By-One Array Read (`<= length`)',
    bugType: 'Boundary Error',
    incorrectCode: `const nums = [10, 20, 30];
let total = 0;
for (let i = 0; i <= nums.length; i++) {
  total += nums[i];
}
console.log("total:", total);`,
    correctedCode: `const nums = [10, 20, 30];
let total = 0;
for (let i = 0; i < nums.length; i++) {
  total += nums[i];
}
console.log("total:", total);`,
  },
];

export const TEST_SUITE_TEMPLATES: TestSuiteTemplate[] = [
  {
    id: 'suite-score',
    title: 'classifyScore(score)',
    code: `function classifyScore(score) {
  if (typeof score !== "number" || Number.isNaN(score)) return "invalid";
  if (score < 0 || score > 100) return "invalid";
  if (score >= 60) return "pass";
  return "retry";
}
console.log(classifyScore(input[0]));`,
  },
  {
    id: 'suite-max',
    title: 'findMax(items)',
    code: `function findMax(items) {
  if (!Array.isArray(items) || items.length === 0) return null;
  let max = items[0];
  for (let i = 1; i < items.length; i++) {
    if (items[i] > max) max = items[i];
  }
  return max;
}
console.log(findMax(input[0]));`,
  },
];
