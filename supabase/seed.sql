-- Idempotent seed data for CodeFlow AI learning curriculum (9 topics, 20 exercises)
-- and curated knowledge base (8 resources).

insert into public.learning_topics (slug, title, description, category, difficulty, language, sort_order, is_recommended_default)
values
  ('variables', 'Variables and Data Types', 'Understand const vs let bindings, primitives, undefined, and value copies.', 'Fundamentals', 'Beginner', 'JavaScript', 1, false),
  ('operators', 'Operators', 'Master arithmetic, modulo %, strict equality ===, and short-circuit logical operators.', 'Fundamentals', 'Beginner', 'JavaScript', 2, false),
  ('conditions', 'Conditional Statements', 'Evaluate truthy/falsy rules, if-else chains, and early-return guard clauses.', 'Control Flow', 'Beginner', 'JavaScript', 3, false),
  ('loops', 'Loops', 'Track loop initialization, termination conditions (< vs <=), and iteration state.', 'Control Flow', 'Beginner', 'JavaScript', 4, true),
  ('functions', 'Functions', 'Follow parameter passing, return values, local scope, and call stack frames.', 'Functions', 'Intermediate', 'JavaScript', 5, false),
  ('arrays', 'Arrays', 'Traverse zero-indexed lists safely, avoid out-of-bounds reads, and build accumulators.', 'Data Structures', 'Intermediate', 'JavaScript', 6, false),
  ('objects', 'Objects', 'Access structured keys with dot and bracket notation and handle missing properties.', 'Data Structures', 'Intermediate', 'JavaScript', 7, false),
  ('recursion', 'Recursion', 'Verify reachable base cases and trace call stack descent and unwinding.', 'Functions', 'Advanced', 'JavaScript', 8, false),
  ('debugging', 'Debugging', 'Isolate minimal failing cases, compare expected vs actual traces, and validate fixes.', 'Debugging', 'Advanced', 'JavaScript', 9, false)
on conflict (slug) do update set
  title = excluded.title,
  description = excluded.description,
  category = excluded.category,
  difficulty = excluded.difficulty,
  language = excluded.language,
  sort_order = excluded.sort_order,
  is_recommended_default = excluded.is_recommended_default;

insert into public.learning_exercises (topic_id, slug, title, estimated_minutes, sample_program_slug, sort_order)
select t.id, v.slug, v.title, v.estimated_minutes, v.sample_program_slug, v.sort_order
from (
  values
    ('variables', 'ex-v1', 'Predict const vs let reassignment', 5, 'sample-variables', 1),
    ('variables', 'ex-v2', 'Trace primitive vs reference bindings', 7, 'sample-variables', 2),
    ('operators', 'ex-o1', 'Check = vs === inside conditionals', 5, null, 1),
    ('operators', 'ex-o2', 'Predict modulo remainders with negative values', 6, null, 2),
    ('conditions', 'ex-c1', 'Order multi-branch score thresholds', 8, 'sample-conditions', 1),
    ('conditions', 'ex-c2', 'Spot truthiness edge cases ([], "", 0)', 6, 'sample-conditions', 2),
    ('loops', 'ex-l1', 'Boundary check: 0, 1, and n elements', 7, 'sample-loops', 1),
    ('loops', 'ex-l2', 'Eliminate <= off-by-one array reads', 8, 'sample-loops', 2),
    ('loops', 'ex-l3', 'Compare i++ vs i += 2 iteration paths', 6, 'sample-loops', 3),
    ('functions', 'ex-f1', 'Return values vs console output', 6, 'sample-functions', 1),
    ('functions', 'ex-f2', 'Trace nested function call frames', 9, 'sample-functions', 2),
    ('arrays', 'ex-a1', 'Trace valid array index ranges', 6, 'sample-arrays', 1),
    ('arrays', 'ex-a2', 'Shallow copies with spread [...arr]', 8, 'sample-arrays', 2),
    ('objects', 'ex-ob1', 'Inspect object property mutation via const', 7, null, 1),
    ('objects', 'ex-ob2', 'Dynamic key lookup vs dot syntax', 8, null, 2),
    ('recursion', 'ex-r1', 'Identify base case & recursive step in sumDown', 9, 'sample-functions', 1),
    ('recursion', 'ex-r2', 'Predict stack order during unwinding', 10, 'sample-functions', 2),
    ('recursion', 'ex-r3', 'Debug infinite recursion missing base case', 8, null, 3),
    ('debugging', 'ex-d1', 'Replay and fix inverted modulo check', 7, null, 1),
    ('debugging', 'ex-d2', 'Generate boundary & invalid test inputs', 9, null, 2)
) as v(topic_slug, slug, title, estimated_minutes, sample_program_slug, sort_order)
join public.learning_topics t on t.slug = v.topic_slug
on conflict (slug) do update set
  topic_id = excluded.topic_id,
  title = excluded.title,
  estimated_minutes = excluded.estimated_minutes,
  sample_program_slug = excluded.sample_program_slug,
  sort_order = excluded.sort_order;

insert into public.knowledge_resources (slug, title, topic, category, summary, explanation, example, common_mistake, related_slugs)
values
  (
    'variables',
    'Variables & Bindings (`const` vs `let`)',
    'fundamentals',
    'Fundamentals',
    'Bindings connect names to values. Use const by default and let when reassignment is needed.',
    'JavaScript variables bind names to values. `const` prevents reassigning the binding itself, though an array or object referenced by `const` can still have its internal contents mutated. Use `let` for loop counters or accumulators that change across steps.',
    E'const scores = [72, 91];\nlet total = 0;\ntotal += scores[0];\nscores.push(64); // Valid: mutates array, not binding',
    'Assuming `const` makes arrays/objects immutable, or confusing a variable name with its snapshot value.',
    array['operators', 'arrays']
  ),
  (
    'operators',
    'Comparison & Modulo Operators',
    'fundamentals',
    'Fundamentals',
    'Prefer strict equality === and verify remainder behavior with %.',
    'Strict equality `===` compares both type and value without implicit coercion. The modulo operator `%` computes the remainder after division, which is commonly used to check divisibility (`n % 2 === 0`).',
    E'const isEven = (n) => n % 2 === 0;\nconsole.log(isEven(4)); // true\nconsole.log(5 === "5"); // false',
    'Accidentally writing `=` (assignment) inside an `if` condition instead of `===` (comparison).',
    array['conditions', 'variables']
  ),
  (
    'conditions',
    'Conditions & Truthiness',
    'control-flow',
    'Control Flow',
    'An if statement evaluates a condition to truthy or falsy and chooses one execution branch.',
    'Values `0`, `""`, `null`, `undefined`, `NaN`, and `false` are falsy; nearly everything else (including `[]` and `{}`) is truthy. In `if / else if` chains, order specific higher thresholds before broader lower thresholds.',
    E'if (score >= 85) {\n  return "Distinction";\n} else if (score >= 60) {\n  return "Pass";\n}',
    'Checking `score >= 60` before `score >= 85`, causing scores like 92 to match the first branch early.',
    array['operators', 'loops']
  ),
  (
    'loops',
    'Loop Boundaries & Iterations',
    'control-flow',
    'Control Flow',
    'Track initialization, condition, body, and update separately to avoid off-by-one bugs.',
    'A standard `for` loop runs initialization once, checks the condition before each iteration, runs the body, and applies the update expression. Testing 0, 1, and 2 elements quickly exposes `<` vs `<=` mistakes.',
    E'for (let i = 0; i < items.length; i++) {\n  console.log(i, items[i]);\n}',
    'Writing `i <= items.length`, which runs one extra iteration where `items[i]` is `undefined`.',
    array['arrays', 'debugging']
  ),
  (
    'functions',
    'Functions, Parameters & Call Stack',
    'functions',
    'Functions',
    'Each function call pushes a frame with its own parameter bindings and exits on return.',
    'Defining a function prepares reusable logic, while calling it creates a new stack frame. Arguments evaluate before entering the function. Without an explicit `return`, a function evaluates to `undefined`.',
    E'function double(n) {\n  return n * 2;\n}\nconst out = double(6); // 12',
    'Logging a value with `console.log` inside a helper and expecting the caller to receive it without `return`.',
    array['recursion', 'debugging']
  ),
  (
    'arrays',
    'Arrays & Zero-Based Indexing',
    'data-structures',
    'Data Structures',
    'Valid array indices span from 0 to array.length - 1.',
    'An array with `n` items occupies indices `0` through `n - 1`. Reading `arr[arr.length]` returns `undefined` rather than throwing, which silently introduces `NaN` in arithmetic.',
    E'const list = ["a", "b", "c"];\nconst last = list[list.length - 1]; // "c"',
    'Using `arr[arr.length]` as the last element or copying an array reference without `[...arr]`.',
    array['loops', 'variables']
  ),
  (
    'recursion',
    'Recursion & Base Cases',
    'functions',
    'Functions',
    'Every recursive function needs a reachable base case and a step moving toward it.',
    'Recursive calls pause the outer frame on the call stack until the inner call returns. Trace both the descent toward the base case and the unwinding computations on the way back up.',
    E'function sumDown(n) {\n  if (n <= 1) return n;\n  return n + sumDown(n - 1);\n}',
    'Omitting a base case or mutating the argument in the wrong direction, causing stack overflow.',
    array['functions', 'debugging']
  ),
  (
    'debugging',
    'Systematic Debugging & Edge Testing',
    'debugging',
    'Debugging',
    'Shrink the failing input, compare predicted vs actual state, and verify boundary cases.',
    'Effective debugging turns surprises into testable hypotheses. Inspect variable snapshots right before the output diverges, and verify normal, boundary, edge, and invalid inputs.',
    E'// Always verify boundary & empty inputs:\n// [] , [single], [-1], invalid string',
    'Changing multiple lines at once without replaying how a single change affects execution.',
    array['loops', 'conditions']
  )
on conflict (slug) do update set
  title = excluded.title,
  topic = excluded.topic,
  category = excluded.category,
  summary = excluded.summary,
  explanation = excluded.explanation,
  example = excluded.example,
  common_mistake = excluded.common_mistake,
  related_slugs = excluded.related_slugs;
