import type { WhatIfScenario } from '../types/domain';

export const WHAT_IF_SCENARIOS: WhatIfScenario[] = [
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
    originalOutput: 'total = 6',
    modifiedOutput: 'total = 10',
    changedVariables: [
      { name: 'total', before: '6', after: '10' },
      { name: 'i (exit)', before: '4', after: '5' },
      { name: 'iterations', before: '3', after: '4' },
    ],
    executionDifferences: [
      'Original executes loop body for i = 1, 2, 3 (3 iterations).',
      'Modified includes boundary i = 4 (4 iterations), adding +4 to total.',
      'Loop exit condition fails at i = 4 originally vs i = 5 in modified.',
    ],
    explanation:
      'Switching `<` to `<=` includes the endpoint `limit` in the loop body, adding one extra pass (`i = 4`) and raising `total` from 6 to 10.',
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
    originalOutput: 'pass',
    modifiedOutput: 'honors',
    changedVariables: [
      { name: 'status', before: '"pass"', after: '"honors"' },
      { name: 'condition', before: 'false', after: 'true' },
    ],
    executionDifferences: [
      'Original takes the `else` branch at line 6 because 75 >= 80 is false.',
      'Modified takes the `if` branch at line 4 because 75 >= 70 is true.',
    ],
    explanation:
      'Lowering the branch cutoff from 80 to 70 flips the `if` condition from false to true for `score = 75`, routing control into the honors branch.',
  },
  {
    id: 'whatif-step',
    title: 'Step Increment `i++` vs `i += 2`',
    description: 'Compare stepping by 1 versus stepping by 2 over an array.',
    originalCode: `const nums = [2, 4, 6, 8];
let sum = 0;
for (let i = 0; i < nums.length; i++) {
  sum += nums[i];
}
console.log(sum);`,
    modifiedCode: `const nums = [2, 4, 6, 8];
let sum = 0;
for (let i = 0; i < nums.length; i += 2) {
  sum += nums[i];
}
console.log(sum);`,
    originalOutput: '20',
    modifiedOutput: '8',
    changedVariables: [
      { name: 'sum', before: '20', after: '8' },
      { name: 'visited indices', before: '0, 1, 2, 3', after: '0, 2' },
    ],
    executionDifferences: [
      'Original accumulates every index (2 + 4 + 6 + 8 = 20).',
      'Modified skips odd indices (2 + 6 = 8) and executes half as many loop bodies.',
    ],
    explanation:
      'Changing the loop update to `i += 2` jumps directly from index 0 to index 2 and then exits at index 4.',
  },
];
