# Arrays and objects

An array stores ordered elements at zero-based indices. If an array has length n, its valid index range is 0 through n - 1. Accessing a missing index returns undefined. Array methods such as map create transformed arrays, while push mutates the existing array.

An object stores properties under string or symbol keys. Dot notation reads a fixed property name, and bracket notation can use an expression. A missing property evaluates to undefined. Objects and arrays are reference values, so two bindings can refer to the same object.

Common confusion: array length is a count, not a valid final index. For an array of length 3, index 3 is outside the populated range.
