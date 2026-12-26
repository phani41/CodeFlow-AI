import type { BugReplayScenario } from '../types/domain';

export const BUG_REPLAY_SCENARIOS: BugReplayScenario[] = [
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
    errorHighlightLine: 2,
    incorrectOutput: 'isEven(4): false',
    correctedOutput: 'isEven(4): true',
    explanation:
      'Even numbers leave a remainder of `0` when divided by `2`. Checking `=== 1` mistakenly classifies even numbers as `false` and odd numbers as `true`.',
    buggySteps: [
      {
        step: 1,
        line: 4,
        nextLine: 1,
        kind: 'function_enter',
        label: 'Call isEven(4)',
        explanation: 'Enters `isEven` with `n = 4`.',
        variables: [{ name: 'n', value: '4', type: 'number', changed: true }],
        callStack: ['<global>', 'isEven(4)'],
        stdoutSoFar: '',
      },
      {
        step: 2,
        line: 2,
        prevLine: 4,
        nextLine: 4,
        kind: 'error',
        label: '4 % 2 === 1 evaluates to false',
        explanation: '4 % 2 is 0. Comparing 0 === 1 returns the inverted result `false`!',
        conditionResult: false,
        variables: [
          { name: 'n', value: '4', type: 'number' },
          { name: 'remainder', value: '0', type: 'number', changed: true },
          { name: 'returnValue', value: 'false', type: 'boolean', changed: true },
        ],
        callStack: ['<global>', 'isEven(4)'],
        stdoutSoFar: '',
      },
      {
        step: 3,
        line: 5,
        prevLine: 4,
        kind: 'output',
        label: 'Prints incorrect false',
        explanation: 'Stores `result = false` and prints `isEven(4): false`.',
        variables: [{ name: 'result', value: 'false', type: 'boolean', changed: true }],
        callStack: ['<global>'],
        stdoutSoFar: 'isEven(4): false',
      },
    ],
    fixedSteps: [
      {
        step: 1,
        line: 4,
        nextLine: 1,
        kind: 'function_enter',
        label: 'Call isEven(4)',
        explanation: 'Enters `isEven` with `n = 4`.',
        variables: [{ name: 'n', value: '4', type: 'number', changed: true }],
        callStack: ['<global>', 'isEven(4)'],
        stdoutSoFar: '',
      },
      {
        step: 2,
        line: 2,
        prevLine: 4,
        nextLine: 4,
        kind: 'condition',
        label: '4 % 2 === 0 evaluates to true',
        explanation: '4 % 2 is 0, and `0 === 0` correctly evaluates to `true`.',
        conditionResult: true,
        variables: [
          { name: 'n', value: '4', type: 'number' },
          { name: 'remainder', value: '0', type: 'number', changed: true },
          { name: 'returnValue', value: 'true', type: 'boolean', changed: true },
        ],
        callStack: ['<global>', 'isEven(4)'],
        stdoutSoFar: '',
      },
      {
        step: 3,
        line: 5,
        prevLine: 4,
        kind: 'output',
        label: 'Prints corrected true',
        explanation: 'Stores `result = true` and prints `isEven(4): true`.',
        variables: [{ name: 'result', value: 'true', type: 'boolean', changed: true }],
        callStack: ['<global>'],
        stdoutSoFar: 'isEven(4): true',
      },
    ],
  },
  {
    id: 'bug-array-oob',
    title: 'Off-By-One Array Access (`<=` length)',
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
    errorHighlightLine: 3,
    incorrectOutput: 'total: NaN',
    correctedOutput: 'total: 60',
    explanation:
      'Using `i <= nums.length` runs when `i === 3`. Because `nums[3]` is `undefined`, `60 + undefined` becomes `NaN`. Changing `<=` to `<` stops at index 2.',
    buggySteps: [
      {
        step: 1,
        line: 2,
        nextLine: 3,
        kind: 'variable',
        label: 'Initialize nums and total = 0',
        explanation: 'Array length is 3 (valid indices 0, 1, 2).',
        variables: [
          { name: 'nums', value: '[10, 20, 30]', type: 'number[]', changed: true },
          { name: 'total', value: '0', type: 'number', changed: true },
        ],
        callStack: ['<global>'],
        stdoutSoFar: '',
      },
      {
        step: 2,
        line: 4,
        prevLine: 3,
        nextLine: 3,
        kind: 'loop',
        label: 'After 3 valid steps, total = 60',
        explanation: 'Indices 0, 1, 2 added 10 + 20 + 30 = 60.',
        loopIteration: 3,
        variables: [
          { name: 'i', value: '2', type: 'number' },
          { name: 'total', value: '60', type: 'number', changed: true, previousValue: '30' },
        ],
        callStack: ['<global>'],
        stdoutSoFar: '',
      },
      {
        step: 3,
        line: 3,
        prevLine: 4,
        nextLine: 4,
        kind: 'error',
        label: 'Bug: i = 3 <= 3 is true!',
        explanation: 'Boundary `<=` permits `i = 3`, which is out of array bounds.',
        conditionResult: true,
        loopIteration: 4,
        variables: [
          { name: 'i', value: '3', type: 'number', changed: true, previousValue: '2' },
          { name: 'nums[3]', value: 'undefined', type: 'undefined', changed: true },
        ],
        callStack: ['<global>'],
        stdoutSoFar: '',
      },
      {
        step: 4,
        line: 6,
        prevLine: 4,
        kind: 'output',
        label: 'total becomes NaN',
        explanation: '`60 + undefined` evaluates to `NaN`, corrupting the sum.',
        variables: [{ name: 'total', value: 'NaN', type: 'number', changed: true, previousValue: '60' }],
        callStack: ['<global>'],
        stdoutSoFar: 'total: NaN',
      },
    ],
    fixedSteps: [
      {
        step: 1,
        line: 2,
        nextLine: 3,
        kind: 'variable',
        label: 'Initialize nums and total = 0',
        explanation: 'Array length is 3 (valid indices 0, 1, 2).',
        variables: [
          { name: 'nums', value: '[10, 20, 30]', type: 'number[]', changed: true },
          { name: 'total', value: '0', type: 'number', changed: true },
        ],
        callStack: ['<global>'],
        stdoutSoFar: '',
      },
      {
        step: 2,
        line: 4,
        prevLine: 3,
        nextLine: 3,
        kind: 'loop',
        label: 'Indices 0..2 sum to 60',
        explanation: 'Accumulates 10 + 20 + 30 = 60.',
        loopIteration: 3,
        variables: [
          { name: 'i', value: '2', type: 'number' },
          { name: 'total', value: '60', type: 'number', changed: true, previousValue: '30' },
        ],
        callStack: ['<global>'],
        stdoutSoFar: '',
      },
      {
        step: 3,
        line: 3,
        prevLine: 4,
        nextLine: 6,
        kind: 'condition',
        label: 'Fix: i = 3 < 3 is false — exits safely',
        explanation: 'Strict `<` rejects `i = 3`, preventing out-of-bounds read.',
        conditionResult: false,
        variables: [
          { name: 'i', value: '3', type: 'number', changed: true, previousValue: '2' },
          { name: 'total', value: '60', type: 'number' },
        ],
        callStack: ['<global>'],
        stdoutSoFar: '',
      },
      {
        step: 4,
        line: 6,
        prevLine: 3,
        kind: 'output',
        label: 'Prints total: 60',
        explanation: 'Outputs the exact sum `total: 60`.',
        variables: [{ name: 'total', value: '60', type: 'number' }],
        callStack: ['<global>'],
        stdoutSoFar: 'total: 60',
      },
    ],
  },
];
