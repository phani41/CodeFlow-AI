import type { PredictionChallenge, PredictionRecord } from '../types/domain';

export const PREDICTION_CHALLENGES: PredictionChallenge[] = [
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
    expectedOutput: '10',
    explanation:
      'Because the condition uses <= 4, `i` takes values 1, 2, 3, and 4 before stopping at 5. Summing 1 + 2 + 3 + 4 yields 10.',
    traceId: 'trace-loop-boundary',
  },
  {
    id: 'pred-array-index',
    title: 'Array Index Offset',
    difficulty: 'Beginner',
    concept: 'Arrays',
    code: `const items = [10, 20, 30, 40];
let pick = items[1] + items[items.length - 1];
console.log(pick);`,
    expectedOutput: '60',
    explanation:
      'Arrays are zero-indexed: `items[1]` is 20 and `items[3]` (`items.length - 1`) is 40, so `20 + 40 = 60`.',
    traceId: 'trace-array-avg',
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
    expectedOutput: 'Pass\nDistinction',
    explanation:
      '78 skips >= 85 and matches >= 60 ("Pass"). 92 matches >= 85 on the first branch and returns "Distinction" immediately.',
    traceId: 'trace-condition-grade',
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
    expectedOutput: '6',
    explanation:
      'Calls unwind from the base case `sumDown(1) = 1`: `sumDown(2) = 2 + 1 = 3`, then `sumDown(3) = 3 + 3 = 6`.',
    traceId: 'trace-recursion-sum',
  },
];

export const INITIAL_PREDICTION_HISTORY: PredictionRecord[] = [
  {
    id: 'pr-101',
    challengeId: 'pred-array-index',
    title: 'Array Index Offset',
    code: PREDICTION_CHALLENGES[1].code,
    userPrediction: '60',
    actualOutput: '60',
    correct: true,
    concept: 'Arrays',
    createdAt: '2026-12-25T14:20:00.000Z',
    explanation: PREDICTION_CHALLENGES[1].explanation,
  },
  {
    id: 'pr-102',
    challengeId: 'pred-loop-sum',
    title: 'Loop Boundary Sum',
    code: PREDICTION_CHALLENGES[0].code,
    userPrediction: '6',
    actualOutput: '10',
    correct: false,
    concept: 'Loops',
    createdAt: '2026-12-24T17:10:00.000Z',
    explanation: PREDICTION_CHALLENGES[0].explanation,
  },
  {
    id: 'pr-103',
    challengeId: 'pred-cond-branch',
    title: 'Early Return Guard',
    code: PREDICTION_CHALLENGES[2].code,
    userPrediction: 'Pass\nDistinction',
    actualOutput: 'Pass\nDistinction',
    correct: true,
    concept: 'Conditions',
    createdAt: '2026-12-23T11:05:00.000Z',
    explanation: PREDICTION_CHALLENGES[2].explanation,
  },
];
