# JavaScript data types and operators

JavaScript has primitive values including strings, numbers, booleans, undefined, bigint, symbols, and null. Objects and arrays are reference values. `typeof null` is the historical string `object`, so a null check should use `value === null`.

Arithmetic operators produce values. `===` compares without type coercion, while `==` permits coercion and can lead to surprising results. Prefer strict equality in beginner exercises. Logical operators `&&` and `||` short-circuit and return operand values, not necessarily booleans.

Common confusion: `=` assigns a value, while `===` checks equality. In an if condition, assignment can change a variable and then test the assigned value.
