# Loops and boundaries

A loop repeatedly checks a condition and executes its body while that condition is truthy. A `for` loop has an initialization, a condition, and an update expression. The usual order is initialization once, condition, body, update, then condition again. A `while` loop checks before each body iteration.

With `for (let i = 0; i < 3; i++)`, the body runs for i values 0, 1, and 2. It stops when i becomes 3 because 3 < 3 is false. Replacing `<` with `<=` makes the body run once more.

Common confusion: an off-by-one error often comes from choosing an inclusive `<=` boundary when the intended final index is `length - 1`. Test a loop with zero, one, and two items to expose boundary behavior.
