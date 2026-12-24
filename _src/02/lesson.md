---
summary: How C++ stores data in typed objects, the four primitive types you will use (bool, char, int, double), and how to declare, initialize, assign, and scope variables.
---

## Why this matters

Memory is a long row of switches that are each on or off. Consider this pattern of eight of them: `01011000`. By itself it means nothing. Read as a whole number, it is 88. Read as a letter in the ASCII character set, it is `X`. Same bits, two meanings, and the only difference is how the reader was told to interpret them. It is like the number 12, which could be dollars, centimeters, or a house number until someone supplies the unit.

Every program you write keeps its data in memory, so every program must settle one question for every piece of data: how are these bits to be read? C++ answers with **types**. This lesson explains what a type, an object, and a value are, introduces the four primitive types you will use all semester, and shows how to create named objects (variables) with sensible starting values and well-chosen lifetimes.

## Objects, types, and values

A few words have precise meanings in this course, and they are worth learning exactly:

| Term | Meaning |
| --- | --- |
| **Type** | Defines a set of possible values and a set of operations allowed on them |
| **Object** | A region of memory that stores a value of some type |
| **Value** | The bits currently stored in an object, interpreted according to its type |
| **Declaration** | A statement that introduces a name for an object |
| **Variable** | A named object |

Here is the byte from above, read two ways:

```cpp
#include <iostream>

int main() {
  char letter = 'X';
  int code = letter;
  std::cout << letter << "\n";
  std::cout << code << "\n";
  return 0;
}
```

```output
X
88
```

`letter` and `code` hold the same number, 88, but the compiler remembers that one is a `char` and the other an `int`. When `std::cout` prints a `char`, it prints the character with that number; when it prints an `int`, it prints the number. The line `int code = letter;` copies the character's number into a new `int`, and the next lesson explains the conversion rules behind that.

The compiler uses a variable's type in three ways. It decides how many bytes the object needs. It decides how to interpret those bytes whenever the object is read. And it rejects operations the type does not support, long before your program runs:

```cpp bad
int main() {
  int x = "hello";   // error: an int cannot be built from text
  return 0;
}
```

```text
error: cannot initialize a variable of type 'int' with an lvalue of type 'const char[6]'
```

## The primitive types

C++ has a small set of **primitive built-in types**: a Boolean type (`bool`), a character type (`char`), several integer types, and several floating-point types. The Boolean, character, and integer types together are the **integral types**; the integral and floating-point types together are the **arithmetic types**.

Most types come in several sizes, trading storage for range and precision. You will not need that choice. This course uses exactly four types:

| Type | Holds | Literal examples |
| --- | --- | --- |
| `bool` | A logical value | `true`, `false` |
| `char` | One character | `'a'`, `'9'`, `'\n'` |
| `int` | A whole number | `29`, `0`, `-4` |
| `double` | A number with a fractional part | `8.6`, `0.5`, `2.0` |

A **literal** is a fixed value written directly in the source code, and each type has its own style: the words `true` and `false`, a single character in single quotes, digits, or digits with a decimal point. Text in double quotes, like `"Howdy"`, is a string literal, which is not one of the four primitives; strings get their own lesson later.

### bool

A `bool` is either `true` or `false`. It is the result of logical operations, such as asking whether one number is bigger than another. In arithmetic, a `bool` becomes an integer: `true` is 1 and `false` is 0. Going back, any nonzero value becomes `true` and zero becomes `false`.

```cpp
#include <iostream>

int main() {
  bool is_open = true;
  bool is_closed = false;
  std::cout << is_open << " " << is_closed << "\n";
  std::cout << std::boolalpha << is_open << " " << is_closed << "\n";
  return 0;
}
```

```output
1 0
true false
```

By default, `std::cout` prints a `bool` as `1` or `0`. Inserting `std::boolalpha` into the stream switches it to the words `true` and `false`, and it stays switched on for the rest of the output. That is a frequent surprise when output has to match exactly.

### char

A `char` holds one character from the implementation's character set. Most systems use ASCII, in which `'a'` is 97, `'A'` is 65, and `'0'` is 48. A character literal is one character in **single** quotes. A few characters have names written with a backslash: `'\n'` is the newline character.

Because a `char` is stored as a number, it is an integral type and you can do arithmetic on it. The result of that arithmetic is an `int`, which has a visible effect when you print it:

```cpp
#include <iostream>

int main() {
  char letter = 'a';
  std::cout << letter << "\n";
  std::cout << letter + 1 << "\n";
  char next = letter + 1;
  std::cout << next << "\n";
  return 0;
}
```

```output
a
98
b
```

`letter + 1` is an `int` (97 + 1), so it prints as a number. Storing the result back into a `char` named `next` makes it print as a character again. Do not assume more than the basics about a character set: a system's characters are not guaranteed to be anything beyond the English letters, the digits, and common punctuation, and the letters are not guaranteed to be in an unbroken run.

!!! warning "Common mistake: double quotes around a single character"
    `'a'` is a `char`. `"a"` is a string literal, which is a different thing, and `char c = "a";` does not compile (`cannot initialize a variable of type 'char' with an lvalue of type 'const char[2]'`).

### int

An `int` holds a whole number, positive, negative, or zero. C++ also has `short`, `long`, and `unsigned` variants, but this course uses plain `int` for every integer. The range of an `int` is **implementation-defined**, meaning the standard leaves it to each compiler and machine. You can ask the machine what its range is:

```cpp
#include <iostream>
#include <limits>

int main() {
  std::cout << std::numeric_limits<int>::max() << "\n";
  std::cout << std::numeric_limits<int>::min() << "\n";
  return 0;
}
```

```text
2147483647
-2147483648
```

Those are the values on a typical modern machine, where an `int` is 32 bits: about plus or minus 2.1 billion, which is far more than anything in this course needs. If a calculation goes past the maximum, the behavior is undefined, so keep your values in range.

### double

A `double` holds a number with a fractional part, stored in the 64-bit IEEE 754 format that gives about 15 to 16 significant decimal digits. Write a literal with a decimal point: `8.6`, `2.0`. A literal such as `3.14` is already a `double`, so you do not need a suffix. Whenever this course asks for floating-point arithmetic, use `double`.

Doubles are approximations, and `std::cout` prints them with only six significant digits by default and drops trailing zeros:

```cpp
#include <iostream>

int main() {
  double pi = 3.14159265358979;
  double whole = 2.0;
  double half = 0.5;
  std::cout << pi << "\n";
  std::cout << whole << "\n";
  std::cout << half << "\n";
  std::cout << 1234567.0 << "\n";
  return 0;
}
```

```output
3.14159
2
0.5
1.23457e+06
```

`2.0` prints as `2`, and `1234567.0` switches to scientific notation. The variable still holds all its digits; only the printing is abbreviated. Later lessons show how to control the format.

## Variables and names

A **variable** is a named object. People often think of a variable as just a name for a memory location, but it has six attributes:

| Attribute | What it is |
| --- | --- |
| Name | The identifier your code uses |
| Address | Where in memory the object lives. The name maps to this address |
| Type | The set of values the object can hold and the operations allowed on it |
| Value | What is stored right now; it can change over time |
| Scope | The part of the program where the name can be used |
| Lifetime | The time during which the object exists in memory |

The name, type, and starting value come from the declaration. Scope and lifetime come from where the declaration sits, and they get their own section below. The address is chosen by the system when the object is created, and it becomes important when you meet pointers.

### Choosing a name

A name is made of letters, digits, and underscores. It cannot start with a digit, it is case-sensitive (`score` and `Score` are different), and it cannot be a keyword such as `int`, `double`, or `return`. Avoid names that begin with an underscore, which are reserved for the system in many contexts.

| Name | Valid? |
| --- | --- |
| `score_1` | Yes |
| `1st_score` | No, starts with a digit |
| `my-score` | No, `-` is an operator, so this reads as `my` minus `score` |
| `double` | No, it is a keyword |

Follow the Google C++ style used in this course: variable names are lowercase with underscores between words, such as `elapsed_seconds`, and they describe the purpose of the object. Skip abbreviations that a stranger would not recognize.

## Declaration and initialization

A **declaration** names an object and gives its type:

```cpp
int age;
```

This creates an object of type `int` called `age`, but it does not give it a value. For a local variable, the starting contents are whatever happened to be in that memory before. They are not guaranteed to be zero, and reading them is undefined behavior:

```cpp
#include <iostream>

int main() {
  int age;                    // no initial value
  std::cout << age << "\n";   // undefined behavior: reads garbage
  return 0;
}
```

```text
(output varies from run to run)
```

**Initialization** gives the object its first value at the moment it is created:

```cpp
int age = 25;
```

Always initialize your variables. If you do not yet know the real value, give it a sensible placeholder such as `0` and assign the real one later.

## Assignment

**Assignment** replaces the value an existing object holds. It looks like initialization, because both use `=`, but they are different operations:

| | Initialization | Assignment |
| --- | --- | --- |
| When | When the object is created | Any time afterward |
| Written | With a type: `int a = 5;` | Without a type: `a = 8;` |
| Effect | Gives the object its first value | Replaces the current value |
| Allowed on a constant? | Yes | No |

```cpp
#include <iostream>

int main() {
  int a = 5;             // initialization: a starts out with 5
  std::cout << a << "\n";
  a = 8;                 // assignment: a gets 8
  std::cout << a << "\n";
  a += 2;                // shorthand: a gets its old value plus 2
  std::cout << a << "\n";
  return 0;
}
```

```output
5
8
10
```

The presence of a type is the quick test. `int a = 5;` names a type, so it creates a new object. `a = 8;` names none, so it works on one that already exists. Writing the type a second time in the same scope is an error, because it tries to create a second object with the same name:

```cpp bad
int main() {
  int a = 5;
  int a = 8;   // error: redefinition of 'a'
  return 0;
}
```

## Constants

A **constant** is an object that cannot be changed after it is initialized. Use constants for values that should never vary, such as conversion factors or limits, and give them names instead of scattering raw numbers through your code. Constant names start with a lowercase `k` followed by mixed case, as in `kMaxPlayers`.

There are two keywords. `constexpr` is for values the compiler can work out while it is compiling, such as literal numbers and arithmetic on them. `const` is for any value that will not change after it is set, including one that is only known when the program runs.

```cpp
#include <iostream>

constexpr double kPi = 3.14159;   // known at compile time

int main() {
  int boxes = 6;
  const int kEggs = boxes * 12;   // computed while the program runs
  std::cout << kPi << "\n";
  std::cout << kEggs << "\n";
  return 0;
}
```

```output
3.14159
72
```

Because `boxes` is an ordinary variable, `boxes * 12` is not known at compile time, so `kEggs` has to be `const`. Declaring it `constexpr` would be an error: `constexpr variable 'kEggs' must be initialized by a constant expression`.

Trying to change a constant is an error, and the compiler is your safety net:

```cpp bad
int main() {
  const int kMaxPlayers = 4;
  kMaxPlayers = 5;   // error: assignment to a const
  return 0;
}
```

```text
error: cannot assign to variable 'kMaxPlayers' with const-qualified type 'const int'
```

This is the sharpest difference between the two operations from the last section. A constant can be initialized but never assigned.

## Scope and lifetime

A **scope** is a region of the program where a name has a particular meaning. Curly braces usually mark its edges. A name is visible from the point of its declaration to the closing brace of the scope that contains it. A variable declared inside a function or block is **local** to it. A variable declared outside every function has **global** scope and can be used anywhere after its declaration, though you should rarely need one. Names that are visible in a block but declared outside it are **non-local** there.

```cpp
#include <iostream>

const int kLimit = 10;          // global scope

int main() {
  int b = 12;                   // local to main
  {
    int c = 8;                  // local to this inner block
    b += c;                     // b is visible here: b is now 20
  }                             // c goes out of scope here
  std::cout << kLimit + b << "\n";
  return 0;
}
```

```output
30
```

After the inner block closes, `c` no longer exists, and a line that mentions `c` would not compile:

```cpp bad
int main() {
  int b = 12;
  {
    int c = 8;
    b += c;
  }
  b = c;   // error: use of undeclared identifier 'c'
  return 0;
}
```

This ties scope to **lifetime**. When a local variable is created, it is bound to a cell of memory taken from the pool of available memory. That is called **allocation**. When the variable's scope ends, the cell is released back to the pool, which is **deallocation**. A variable's lifetime is the time during which it is bound to its memory, so a local variable lives from its declaration to the closing brace of its block.

The same name can be reused in a nested scope. The inner variable is a different object that **shadows** the outer one for as long as the inner scope lasts:

```cpp
#include <iostream>

int main() {
  int a = 5;
  {
    int a = 0;
    a = 8;
    std::cout << "inner a = " << a << "\n";
  }
  std::cout << "outer a = " << a << "\n";
  return 0;
}
```

```output
inner a = 8
outer a = 5
```

The assignment `a = 8` changed the inner `a` only. The outer `a` was never touched, and that is also what you see after the inner block ends.

!!! warning "Common mistake: a type in front of a variable you meant to update"
    Writing `int total = a + b;` inside a block declares a **new** `total` that disappears at the closing brace, and leaves the `total` you meant untouched. To update the existing variable, write `total = a + b;` with no type.

Choose the smallest scope that works, and declare each variable as close to its first use as you can. Compare:

```cpp
int main() {
  int a, b, c;       // declared far from use, with no initial values
  {
    a = 2;
    b = 1;
    a += b;
  }
  c = a;
}
```

```cpp
int main() {
  int a = 2;         // initialized when it is first needed
  {
    int b = 1;       // lives only inside the block that uses it
    a += b;
  }
  int c = a;
}
```

The second version initializes each variable at its declaration, keeps `b` inside the only block that needs it, and leaves no moment when a variable exists but holds garbage.

## Recap

- An **object** is memory that holds a value; its **type** says how to interpret the bits and which operations are allowed. The same bits can mean different things under different types.
- A **variable** is a named object with six attributes: name, address, type, value, scope, and lifetime.
- This course uses four primitive types: `bool` (`true`, `false`), `char` (`'a'`), `int` (`29`), and `double` (`8.6`). Use `int` for whole numbers and `double` for floating-point.
- `std::cout` prints a `bool` as `1` or `0` unless you use `std::boolalpha`, and prints a `double` with six significant digits and no trailing zeros. Arithmetic on a `char` produces an `int`.
- The range of `int` is implementation-defined; typically it is about plus or minus 2.1 billion.
- Names use letters, digits, and underscores, cannot start with a digit or be a keyword, and are case-sensitive. Style: `snake_case` for variables, `kConstantName` for constants.
- **Initialize** every variable when you declare it. Reading an uninitialized local variable is undefined behavior.
- **Initialization** creates an object and has a type (`int a = 5;`). **Assignment** changes an existing object and has none (`a = 8;`).
- `constexpr` is for compile-time constants and `const` for read-only values. A constant can be initialized, never assigned.
- A scope runs from a name's declaration to the end of the enclosing block. A name cannot be declared twice in one scope, but an inner scope may shadow an outer name.
- A local variable lives from its declaration to the end of its block. Declare variables in the smallest scope, close to where they are first used.
