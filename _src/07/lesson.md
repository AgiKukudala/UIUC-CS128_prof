---
summary: A function packages a task behind a name; learn how to declare, define, and call functions, split them across header and source files, and give parameters default values.
---

## Why functions matter

Imagine a program that has to square a number in five different places. You could write `x * x` five times, but the day the rule changes (say it must also print a log line), you have to find and fix all five copies, and any copy you miss is a bug.

A **function** is a named, reusable block of code that performs one task. You write the task once, give it a name, and then **call** it wherever you need it. Functions are your first and most important tool for organizing programs:

- **Reuse.** One definition serves every call.
- **Readability.** `IsPrime(n)` says more than a six-line loop pasted into the middle of a larger algorithm.
- **Testing.** A small function with clear inputs and one result can be checked on its own.
- **Focus.** A good function does one thing, so you can hold all of it in your head.

You have already written one function: `main`. This lesson shows how to write your own.

## Anatomy of a function

A function has a **return type**, a **name**, a **parameter list**, and a **body**:

```cpp
int Square(int x) {
  return x * x;
}
```

- `int` is the return type: the type of the value the function hands back to its caller.
- `Square` is the name. Course style uses `PascalCase` for function names.
- `(int x)` is the parameter list. A **parameter** is a variable that belongs to the function and receives its value when the function is called. The type comes first, then the name, just like any other variable declaration. The parentheses are required even if the list is empty.
- The braces hold the body, and `return x * x;` ends the function and sends that value back.

At the call site, the values you supply are called **arguments**. Each argument initializes the corresponding parameter:

```cpp
#include <iostream>

int Square(int x) {
  return x * x;
}

int main() {
  int result = Square(7);
  std::cout << result << "\n";
  std::cout << Square(3) + Square(4) << "\n";
  return 0;
}
```

```output
49
25
```

A call is an expression whose value is whatever the function returns, so you can store it, print it, or use it inside a larger expression, as in `Square(3) + Square(4)`.

### Return types

A function can return any type you have met so far. Here are three functions with different kinds of result. `void` is the "return type" for functions that return nothing; they exist for their effect, such as printing:

```cpp
#include <iostream>

double Average(double a, double b) {
  return (a + b) / 2;
}

bool IsEven(int n) {
  return n % 2 == 0;
}

void PrintDashes(int count) {
  for (int i = 0; i < count; ++i) {
    std::cout << "-";
  }
  std::cout << "\n";
}

int main() {
  std::cout << Average(3, 4) << "\n";
  std::cout << std::boolalpha << IsEven(10) << " " << IsEven(7) << "\n";
  PrintDashes(5);
  return 0;
}
```

```output
3.5
true false
-----
```

`Average(3, 4)` passes ints where `double` parameters are expected, and the compiler converts them for you. The `std::boolalpha` manipulator makes `std::cout` print `true` and `false`; without it a `bool` prints as `1` or `0`. A `void` function needs no `return` statement, though a bare `return;` ends it early.

!!! warning "Common mistake: falling off the end of a non-void function"
    If a function promises to return an `int`, every path through it must return one:

    ```cpp
    int Sign(int n) {
      if (n > 0) {
        return 1;
      } else if (n < 0) {
        return -1;
      }
      // n == 0 reaches the closing brace with no return: undefined behavior
    }
    ```

    The compiler warns ("non-void function does not return a value in all control paths") if you compile with `-Wall`. Read that warning; the program may print garbage or crash when the missing path is taken.

### Parameters are copies

When you call a function, each parameter is a **copy** of its argument. Changing the parameter inside the function does not change the caller's variable:

```cpp
#include <iostream>

void AddTen(int n) {
  n += 10;
  std::cout << "inside:  " << n << "\n";
}

int main() {
  int x = 5;
  AddTen(x);
  std::cout << "outside: " << x << "\n";
  return 0;
}
```

```output
inside:  15
outside: 5
```

If you want a result back in the caller, `return` it. Later lessons show how a function can be given access to the caller's variable on purpose.

## Declarations and definitions

The compiler reads your file from top to bottom, and it has to know what a name means before you use it. Calling a function that appears further down the file is an error:

```cpp bad
#include <iostream>

int main() {
  std::cout << Square(6) << "\n";   // error: use of undeclared identifier 'Square'
  return 0;
}

int Square(int x) {
  return x * x;
}
```

You could move `Square` above `main`, but there is a better tool. A **function declaration** (also called a **prototype**) tells the compiler a function exists: its return type, its name, and its parameter types, ending in a semicolon, with no body. A **function definition** supplies the body.

```cpp
#include <iostream>

int Square(int x);              // declaration: no body, ends with a semicolon

int main() {
  std::cout << Square(6) << "\n";
  return 0;
}

int Square(int x) {             // definition: the body
  return x * x;
}
```

```output
36
```

The declaration is all `main` needs in order to check that the call is legal: `Square` is a function, it takes one `int`, and it returns an `int`. The body can live anywhere else.

The rules to remember:

- The declaration and definition must **agree exactly** on the return type, name, and parameter types. Parameter names may differ, but keep them identical so readers are not confused.
- A function may be declared many times but **defined only once** in a whole program.
- A function must be declared before the first call that uses it.

!!! warning "Common mistake: declaring a function but never defining it"
    A declaration is a promise that a definition exists somewhere. If the definition is missing, or its parameter types differ from the declaration (so it is really a different function), the file compiles but the **linker** cannot find the body when building the program:

    ```text
    Undefined symbols for architecture arm64:
      "Square(int)", referenced from:
          _main in driver.o
    ld: symbol(s) not found for architecture arm64
    ```

    The exact wording depends on your platform; look for "undefined symbol" or "undefined reference".

## Calling a function

When `main` calls `Square`, we call `main` the **caller** and `Square` the **callee**. Execution follows a fixed pattern:

1. The arguments are evaluated.
2. Each argument initializes the matching parameter in the callee.
3. The caller pauses, and execution moves to the first statement of the callee.
4. When the callee reaches a `return`, its value replaces the call expression in the caller, and the caller resumes where it left off.

```text
main                               Square
----                               ------
int result = Square(7);   --7-->   x = 7
   (paused)                        return x * x;   // 49
result = 49               <-49--
```

Arguments can be any expression of a suitable type: `Square(2 + 3)` passes 5, and `Square(Square(2))` calls the inner function first and passes its result (4) to the outer one, giving 16. If you call a function and ignore its return value, the call is legal, but for a function whose whole point is its result, ignoring it is almost always a bug.

!!! tip "One function, one job"
    Aim for functions that do one thing. A function that both computes an average and prints it cannot be reused when you want the average without the printing. Write `Average` to return the number, and let the caller decide what to do with it.

## Header and source files

Real programs split declarations and definitions across files so that many files can share one function. By convention:

- A **header file** (`.hpp`) holds declarations. It is the interface: what a caller needs to know.
- A **source file** (`.cc`) holds definitions. It is the implementation.
- Every source file that defines functions `#include`s its own header. Every file that *calls* them includes the header too.

Here are the three files for the `Square` example:

```cpp nocheck
// my_math_ops.hpp
#ifndef MY_MATH_OPS_HPP
#define MY_MATH_OPS_HPP

int Square(int x);

#endif
```

```cpp nocheck
// my_math_ops.cc
#include "my_math_ops.hpp"

int Square(int x) {
  return x * x;
}
```

```cpp nocheck
// driver.cc
#include <iostream>

#include "my_math_ops.hpp"

int main() {
  std::cout << "Number to square: ";
  int no_to_square = 0;
  std::cin >> no_to_square;

  int squared_no = Square(no_to_square);

  std::cout << "The squared value of " << no_to_square << " is " << squared_no << "\n";
  return 0;
}
```

The `#include "my_math_ops.hpp"` line is replaced by the contents of that header before compilation proper begins, so `driver.cc` sees the declaration of `Square` and can call it. Use quotes for headers you wrote and angle brackets (`<iostream>`) for headers that come with the compiler.

The `#ifndef`, `#define`, and `#endif` lines in the header are **header guards** (also called include guards):

- `#ifndef MY_MATH_OPS_HPP` means "if this name has not been defined yet, keep reading."
- `#define MY_MATH_OPS_HPP` defines the name, so a second inclusion of the same header sees it as already defined.
- `#endif` closes the conditional.

Together they ensure the contents of the header are processed at most once per source file, even if several headers include it. For plain function declarations a repeat would be harmless, but headers soon contain type definitions that may not appear twice, so put guards in every header. The guard name is usually the file name in capitals with underscores. All declarations go between the `#define` and the `#endif`.

You compile every `.cc` file together; the compiler turns each into object code and the linker joins them into one program:

```console
$ clang++ -std=c++20 driver.cc my_math_ops.cc -o square_demo
$ echo 7 | ./square_demo
Number to square: The squared value of 7 is 49
```

Later lessons cover the command line, compilation, and build tools in detail. For now, the thing to remember is that `my_math_ops.cc` has to be on the command line: if you list only `driver.cc`, the compile step succeeds and the link step fails with the "undefined symbol" error shown earlier.

!!! warning "Common mistake: putting definitions in a header"
    If you put `int Square(int x) { return x * x; }` in the `.hpp` file, every source file that includes it gets its own copy of the definition, and the linker reports that `Square` is defined more than once. Headers get declarations; source files get definitions. For the same reason, never `#include` a `.cc` file.

## Default arguments

Sometimes most callers want the same value for a parameter. A **default argument** lets the caller leave that argument out; the compiler fills it in. You write it with `=` in the parameter list of the **declaration**:

```cpp
#include <iostream>

int Power(int base, int exponent = 2);   // the default belongs here

int main() {
  std::cout << Power(5) << "\n";         // exponent defaults to 2
  std::cout << Power(2, 10) << "\n";     // exponent supplied
  return 0;
}

int Power(int base, int exponent) {      // no default repeated here
  int result = 1;
  for (int i = 0; i < exponent; ++i) {
    result *= base;
  }
  return result;
}
```

```output
25
1024
```

`Power(5)` is the same as `Power(5, 2)`. Two rules govern defaults:

1. **Defaults go on the declaration, not the definition.** Writing them in both is an error. (If a function has no separate declaration, because its definition appears before any call, the definition is the declaration and the default goes there.) In a project with header files, the default lives in the header.
2. **Defaults fill in from the right.** Once a parameter has a default, every parameter after it needs one too. That is what allows the caller to leave off trailing arguments:

```cpp bad
int Volume(int length = 1, int width, int height = 1);   // error: 'width' has no default
int Power(int base, int exponent = 2);
int Power(int base, int exponent = 2) {                  // error: default repeated
  return base * exponent;
}
```

Defaults work for any type. This function greets a name, or a guest when none is given:

```cpp
#include <iostream>
#include <string>

std::string Howdy(std::string name = "Guest");

int main() {
  std::cout << Howdy("team") << "\n";
  std::cout << Howdy() << "\n";
  return 0;
}

std::string Howdy(std::string name) {
  return "Howdy, " + name + "!";
}
```

```output
Howdy, team!
Howdy, Guest!
```

Here `"Howdy, " + name + "!"` joins strings together; `std::string` gets its own lesson later. The point is the call `Howdy()` with no arguments at all.

A call must still supply every parameter that has no default. With `int Add(int a, int b)`, the call `Add(1)` is an error ("no matching function for call to 'Add'").

## Mistakes to watch for

**Calling before declaring.** The compiler needs to see a declaration (or the definition) above the call. Add a prototype or an `#include` of the right header.

**Mismatched declaration and definition.** A different parameter type creates a different function and leaves the declared one undefined; the linker complains. Copy the signature exactly.

**A missing semicolon after a declaration**, or a semicolon between a definition's header and its body (`int Square(int x); { ... }`). The declaration needs one; the definition's header does not.

**Expecting a parameter change to reach the caller.** Parameters are copies. Return the new value instead.

**Missing `return`.** Every path through a non-void function must return a value.

**Defaults in the wrong place or the wrong order.** Declaration only, rightmost parameters first.

## Recap

- A **function** names a reusable task. It has a return type, a name, a parameter list, and a body.
- **Parameters** are variables in the function; **arguments** are the values in the call. Each parameter is a copy of its argument.
- `return value;` hands a result to the caller and ends the function. `void` functions return nothing. Non-void functions must return on every path.
- A **declaration** gives the signature and ends in a semicolon; a **definition** gives the body. They must match exactly, and a function can be declared often but defined once.
- A function must be declared before it is called. Put declarations in a **header** (`.hpp`) with **include guards**, definitions in a **source file** (`.cc`) that includes that header, and include the header wherever you call the function.
- All `.cc` files must be compiled and linked together, or the linker reports an undefined symbol.
- **Default arguments** are written in the declaration only, and must be the rightmost parameters. The caller may omit them.
- Prefer functions that do one thing: compute and return a value, and let the caller decide what to do with it.
