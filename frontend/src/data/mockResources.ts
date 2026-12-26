import type { KnowledgeResource } from '../types/domain';

export const KNOWLEDGE_RESOURCES: KnowledgeResource[] = [
  {
    id: 'variables',
    title: 'Variables & Bindings (`const` vs `let`)',
    category: 'Fundamentals',
    summary: 'Bindings connect names to values. Use const by default and let when reassignment is needed.',
    explanation:
      'JavaScript variables bind names to values. `const` prevents reassigning the binding itself, though an array or object referenced by `const` can still have its internal contents mutated. Use `let` for loop counters or accumulators that change across steps.',
    example: `const scores = [72, 91];\nlet total = 0;\ntotal += scores[0];\nscores.push(64); // Valid: mutates array, not binding`,
    commonMistake: 'Assuming `const` makes arrays/objects immutable, or confusing a variable name with its snapshot value.',
    relatedIds: ['operators', 'arrays'],
  },
  {
    id: 'operators',
    title: 'Comparison & Modulo Operators',
    category: 'Fundamentals',
    summary: 'Prefer strict equality === and verify remainder behavior with %.',
    explanation:
      'Strict equality `===` compares both type and value without implicit coercion. The modulo operator `%` computes the remainder after division, which is commonly used to check divisibility (`n % 2 === 0`).',
    example: `const isEven = (n) => n % 2 === 0;\nconsole.log(isEven(4)); // true\nconsole.log(5 === "5"); // false`,
    commonMistake: 'Accidentally writing `=` (assignment) inside an `if` condition instead of `===` (comparison).',
    relatedIds: ['conditions', 'variables'],
  },
  {
    id: 'conditions',
    title: 'Conditions & Truthiness',
    category: 'Control Flow',
    summary: 'An if statement evaluates a condition to truthy or falsy and chooses one execution branch.',
    explanation:
      'Values `0`, `""`, `null`, `undefined`, `NaN`, and `false` are falsy; nearly everything else (including `[]` and `{}`) is truthy. In `if / else if` chains, order specific higher thresholds before broader lower thresholds.',
    example: `if (score >= 85) {\n  return "Distinction";\n} else if (score >= 60) {\n  return "Pass";\n}`,
    commonMistake: 'Checking `score >= 60` before `score >= 85`, causing scores like 92 to match the first branch early.',
    relatedIds: ['operators', 'loops'],
  },
  {
    id: 'loops',
    title: 'Loop Boundaries & Iterations',
    category: 'Control Flow',
    summary: 'Track initialization, condition, body, and update separately to avoid off-by-one bugs.',
    explanation:
      'A standard `for` loop runs initialization once, checks the condition before each iteration, runs the body, and applies the update expression. Testing 0, 1, and 2 elements quickly exposes `<` vs `<=` mistakes.',
    example: `for (let i = 0; i < items.length; i++) {\n  console.log(i, items[i]);\n}`,
    commonMistake: 'Writing `i <= items.length`, which runs one extra iteration where `items[i]` is `undefined`.',
    relatedIds: ['arrays', 'debugging'],
  },
  {
    id: 'functions',
    title: 'Functions, Parameters & Call Stack',
    category: 'Functions',
    summary: 'Each function call pushes a frame with its own parameter bindings and exits on return.',
    explanation:
      'Defining a function prepares reusable logic, while calling it creates a new stack frame. Arguments evaluate before entering the function. Without an explicit `return`, a function evaluates to `undefined`.',
    example: `function double(n) {\n  return n * 2;\n}\nconst out = double(6); // 12`,
    commonMistake: 'Logging a value with `console.log` inside a helper and expecting the caller to receive it without `return`.',
    relatedIds: ['recursion', 'debugging'],
  },
  {
    id: 'arrays',
    title: 'Arrays & Zero-Based Indexing',
    category: 'Data Structures',
    summary: 'Valid array indices span from 0 to array.length - 1.',
    explanation:
      'An array with `n` items occupies indices `0` through `n - 1`. Reading `arr[arr.length]` returns `undefined` rather than throwing, which silently introduces `NaN` in arithmetic.',
    example: `const list = ["a", "b", "c"];\nconst last = list[list.length - 1]; // "c"`,
    commonMistake: 'Using `arr[arr.length]` as the last element or copying an array reference without `[...arr]`.',
    relatedIds: ['loops', 'variables'],
  },
  {
    id: 'recursion',
    title: 'Recursion & Base Cases',
    category: 'Functions',
    summary: 'Every recursive function needs a reachable base case and a step moving toward it.',
    explanation:
      'Recursive calls pause the outer frame on the call stack until the inner call returns. Trace both the descent toward the base case and the unwinding computations on the way back up.',
    example: `function sumDown(n) {\n  if (n <= 1) return n;\n  return n + sumDown(n - 1);\n}`,
    commonMistake: 'Omitting a base case or mutating the argument in the wrong direction, causing stack overflow.',
    relatedIds: ['functions', 'debugging'],
  },
  {
    id: 'debugging',
    title: 'Systematic Debugging & Edge Testing',
    category: 'Debugging',
    summary: 'Shrink the failing input, compare predicted vs actual state, and verify boundary cases.',
    explanation:
      'Effective debugging turns surprises into testable hypotheses. Inspect variable snapshots right before the output diverges, and verify normal, boundary, edge, and invalid inputs.',
    example: `// Always verify boundary & empty inputs:\n// [] , [single], [-1], invalid string`,
    commonMistake: 'Changing multiple lines at once without replaying how a single change affects execution.',
    relatedIds: ['loops', 'conditions'],
  },
];
