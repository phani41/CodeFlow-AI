# Variables, bindings, and values

JavaScript variables are bindings between names and values. `const` prevents reassignment of the binding, while an object or array held by a const binding can still be mutated. Use `let` when the binding must be reassigned. `var` has function scope and is usually avoided in new code because its scope can surprise learners.

At each execution step, follow the value on the right side of an assignment, then record which binding changes. A declaration with no initializer receives `undefined` for `let` and `var`. A const declaration requires an initializer. Reassigning a const binding throws a TypeError.

Common confusion: a variable name is not the value itself. If `let score = 4` then `score` currently evaluates to the number 4. Reassigning score changes the current binding value.
