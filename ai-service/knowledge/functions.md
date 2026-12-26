# Functions, parameters, and return values

Defining a function creates a callable value. Its body runs when a call is evaluated. Arguments are evaluated before the call and are assigned to the corresponding parameters. A `return` ends the current call and provides a value to the caller. Without a return statement, a function call evaluates to undefined.

Each call has its own parameter bindings. A function can call another function or call itself. Recursive functions need a reachable base case and a step that moves toward it.

Common confusion: reading a function definition does not mean the body has already executed. Look for a function call and trace the argument values.
