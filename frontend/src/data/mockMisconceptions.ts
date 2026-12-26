import type { MisconceptionItem } from '../types/domain';

export const INITIAL_MISCONCEPTIONS: MisconceptionItem[] = [
  {
    id: 'mis-loop-offbyone',
    title: 'Inclusive loop boundary (`<=` vs `<`) on zero-indexed arrays',
    category: 'loops',
    description:
      'Repeatedly treating `array.length` as an inclusive final index rather than the item count, causing an extra iteration that reads `undefined`.',
    severity: 'High',
    frequency: 4,
    status: 'Needs Review',
    evidence: [
      {
        attemptTitle: 'Loop Boundary Sum',
        codeSnippet: 'for (let i = 1; i <= 4; i++) sum += i;',
        studentExpectation: '6 (assumed loop stops before 4)',
        actualBehavior: '10 (<= includes i = 4)',
      },
      {
        attemptTitle: 'Array Traversal Quiz',
        codeSnippet: 'for (let i = 0; i <= arr.length; i++)',
        studentExpectation: '3 iterations',
        actualBehavior: '4 iterations; arr[3] is undefined',
      },
    ],
    recommendedExercises: [
      { id: 'ex-loop-1', title: 'Boundary check: 0, 1, and n elements', topicId: 'loops' },
      { id: 'ex-arr-1', title: 'Trace valid array index ranges', topicId: 'arrays' },
    ],
  },
  {
    id: 'mis-cond-assign',
    title: 'Assignment `=` confused with strict equality `===`',
    category: 'conditions',
    description:
      'Evaluating `if (flag = true)` as a comparison instead of an assignment that always evaluates to the assigned truthy value.',
    severity: 'Moderate',
    frequency: 2,
    status: 'Improving',
    evidence: [
      {
        attemptTitle: 'Status Flag Check',
        codeSnippet: 'if (isReady = true) { ... }',
        studentExpectation: 'Branch skipped when isReady was false',
        actualBehavior: 'isReady mutated to true and branch executed',
      },
    ],
    recommendedExercises: [
      { id: 'ex-cond-1', title: 'Truthy vs comparison operators', topicId: 'conditions' },
    ],
  },
  {
    id: 'mis-var-const-ref',
    title: 'Assuming `const` freezes array or object contents',
    category: 'variables',
    description:
      'Expecting `const arr = [1, 2]` to throw an error on `arr.push(3)`, rather than locking only variable reassignment.',
    severity: 'Low',
    frequency: 2,
    status: 'Improving',
    evidence: [
      {
        attemptTitle: 'Const Array Push',
        codeSnippet: 'const nums = [1, 2]; nums.push(3);',
        studentExpectation: 'TypeError on mutation',
        actualBehavior: 'nums becomes [1, 2, 3]',
      },
    ],
    recommendedExercises: [
      { id: 'ex-var-1', title: 'Bindings vs object references', topicId: 'variables' },
    ],
  },
  {
    id: 'mis-fn-return',
    title: 'Forgetting that missing `return` yields `undefined`',
    category: 'functions',
    description:
      'Assuming `console.log(result)` inside a helper function returns `result` to the caller expression.',
    severity: 'Moderate',
    frequency: 3,
    status: 'Needs Review',
    evidence: [
      {
        attemptTitle: 'Helper Sum Return',
        codeSnippet: 'function add(a, b) { console.log(a + b); }\nconst x = add(2, 3);',
        studentExpectation: 'x equals 5',
        actualBehavior: 'x is undefined',
      },
    ],
    recommendedExercises: [
      { id: 'ex-fn-1', title: 'Return values vs console output', topicId: 'functions' },
    ],
  },
  {
    id: 'mis-arr-mutation',
    title: 'Aliasing an array variable instead of copying',
    category: 'arrays',
    description:
      'Expecting `const copy = original; copy.push(9)` to keep `original` unchanged when both point to the same array reference.',
    severity: 'Low',
    frequency: 1,
    status: 'Resolved',
    evidence: [
      {
        attemptTitle: 'Reference Copy Check',
        codeSnippet: 'const b = a; b.push(4);',
        studentExpectation: 'a stays [1, 2, 3]',
        actualBehavior: 'Both a and b reflect [1, 2, 3, 4]',
      },
    ],
    recommendedExercises: [
      { id: 'ex-arr-2', title: 'Shallow copies with spread [...a]', topicId: 'arrays' },
    ],
  },
];
