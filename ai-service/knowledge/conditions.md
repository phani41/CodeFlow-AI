# Conditions and branches

An `if` statement evaluates its condition once and runs the first branch when the result is truthy. If the condition is falsy, the optional else branch can run. Values such as `0`, an empty string, `null`, `undefined`, `NaN`, and `false` are falsy. Most other values are truthy, including empty arrays and empty objects.

For a compound condition, `&&` stops when its left side is falsy and `||` stops when its left side is truthy. Parentheses make intended grouping easier to read. Use `===` for equality checks in beginner code.

Common confusion: evaluate each comparison using its current variable values. Do not infer a condition outcome from the intended meaning of a variable name.
