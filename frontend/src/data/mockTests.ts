import type { TestSuitePreset } from '../types/domain';

export const TEST_SUITE_PRESETS: TestSuitePreset[] = [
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
    cases: [
      {
        id: 'tc-1',
        category: 'normal',
        label: 'Typical passing score',
        input: '[78]',
        expectedOutput: 'pass',
        status: 'pending',
        rationale: 'Mid-range passing score inside [60, 100].',
      },
      {
        id: 'tc-2',
        category: 'normal',
        label: 'Typical retry score',
        input: '[42]',
        expectedOutput: 'retry',
        status: 'pending',
        rationale: 'Mid-range score below passing threshold.',
      },
      {
        id: 'tc-3',
        category: 'boundary',
        label: 'Exact pass threshold (60)',
        input: '[60]',
        expectedOutput: 'pass',
        status: 'pending',
        rationale: 'Verifies inclusive >= 60 boundary behavior.',
      },
      {
        id: 'tc-4',
        category: 'boundary',
        label: 'Maximum valid score (100)',
        input: '[100]',
        expectedOutput: 'pass',
        status: 'pending',
        rationale: 'Upper limit of valid grade range.',
      },
      {
        id: 'tc-5',
        category: 'edge',
        label: 'Negative out-of-range (-1)',
        input: '[-1]',
        expectedOutput: 'invalid',
        status: 'pending',
        rationale: 'Just below 0 lower bound.',
      },
      {
        id: 'tc-6',
        category: 'invalid',
        label: 'Non-numeric input ("75")',
        input: '["75"]',
        expectedOutput: 'invalid',
        status: 'pending',
        rationale: 'Ensures string input does not coerce implicitly.',
      },
    ],
  },
  {
    id: 'suite-max',
    title: 'findMax(nums)',
    code: `function findMax(nums) {
  if (!Array.isArray(nums) || nums.length === 0) return null;
  let max = nums[0];
  for (let i = 1; i < nums.length; i++) {
    if (nums[i] > max) max = nums[i];
  }
  return max;
}
console.log(findMax(input[0]));`,
    cases: [
      {
        id: 'tm-1',
        category: 'normal',
        label: 'Mixed positive array',
        input: '[[4, 19, 7, 12]]',
        expectedOutput: '19',
        status: 'pending',
        rationale: 'Peak value appears in the middle of array.',
      },
      {
        id: 'tm-2',
        category: 'boundary',
        label: 'Single-element array',
        input: '[[5]]',
        expectedOutput: '5',
        status: 'pending',
        rationale: 'Loop runs zero times; returns nums[0].',
      },
      {
        id: 'tm-3',
        category: 'edge',
        label: 'All negative integers',
        input: '[[-12, -3, -9]]',
        expectedOutput: '-3',
        status: 'pending',
        rationale: 'Catches bugs that initialize max = 0 instead of nums[0].',
      },
      {
        id: 'tm-4',
        category: 'invalid',
        label: 'Empty array []',
        input: '[[]]',
        expectedOutput: 'null',
        status: 'pending',
        rationale: 'Guards against undefined return on empty list.',
      },
    ],
  },
];
