# Recursion and debugging

Recursive code creates a new function call before earlier calls finish. Trace each call's argument values and return path. A base case stops recursion. A recursive step should move toward a base case on every path.

When debugging, reduce the program to a minimal example, inspect actual values at the point of failure, and compare the expected and observed behavior. For a loop boundary, write down the condition result on each iteration. For a function, record each call and returned value.

Common mistakes include a base case that is never reached, updating the wrong variable, and assuming that a later statement runs after an early return.
