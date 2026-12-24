---
summary: Learn how C++ builds and evaluates expressions, how precedence and associativity group operators, where overflow and floating-point error creep in, and what simple, empty, and compound statements do.
---

## Why expressions matter

Almost everything a program does comes down to evaluating an expression and doing something with the answer. Take `3 + 4 * 5`. It could mean "add, then multiply" (35) or "multiply, then add" (23). The compiler never asks which you meant. It applies fixed rules, and if you guess those rules wrong, the program compiles, runs, and prints a wrong number.

```cpp
#include <iostream>

int main() {
  std::cout << 3 + 4 * 5 << "\n";
  std::cout << (3 + 4) * 5 << "\n";
  return 0;
}
```

```output
23
35
```

This lesson covers how expressions are built, how C++ decides which operator acts on which operands, and how the answer can still go wrong even when the grouping is right. It ends with **statements**, the units a program is actually made of.

## Tokens and expressions

A **token** is the smallest meaningful unit of source code: a keyword such as `int`, a name such as `total`, a literal such as `42` or `3.5`, an operator such as `+`, or punctuation such as `;`. Tokens that name or hold a value are **operands**. Tokens that act on operands are **operators**.

An **expression** is a combination of operands and operators that can be evaluated to produce a value. Every expression has a type as well as a value; `7 / 2` is an `int` with the value 3, while `7 / 2.0` is a `double` with the value 3.5.

The simplest expression is a single operand: a literal like `5`, a variable name like `x`, or a constant like `kLimit`. You build bigger ones by combining smaller ones with operators:

```cpp
x + y
x * y + 5
```

Assignment is an expression too. `x = y + 5` evaluates `y + 5`, stores the result in `x`, and the whole expression has the value that `x` now holds.

**Parentheses** group an expression so it is evaluated first. In `z = x * (y + 5)`, the sum `(y + 5)` is computed first, the result is multiplied by `x`, and that product is assigned to `z`.

## Unary and binary operators

A **unary operator** takes one operand. A **binary operator** takes two. Some tokens are both, depending on where they appear. The `-` in `-x` is unary minus and negates `x`. The `-` in `x - y` is binary and subtracts `y` from `x`.

| Group | Operators | Arity |
| --- | --- | --- |
| Arithmetic | `+ - * / %` | binary |
| Sign | `+x -x` | unary |
| Increment and decrement | `++x --x x++ x--` | unary |
| Relational | `< <= > >=` | binary |
| Equality | `== !=` | binary |
| Logical and, or | `&& ||` | binary |
| Logical not | `!x` | unary |
| Assignment | `= += -= *= /= %=` | binary |

### Division and remainder

When both operands of `/` are `int`, the result is an `int` and the fractional part is discarded, rounding toward zero. The `%` operator gives the remainder, and it only works on integers. The two always fit together: `(a / b) * b + a % b` equals `a`. That rule forces the remainder to take the sign of the left operand:

```cpp
#include <iostream>

int main() {
  std::cout << 7 / 2 << " " << -7 / 2 << "\n";
  std::cout << 7 % 2 << " " << -7 % 3 << " " << 7 % -3 << "\n";
  return 0;
}
```

```output
3 -3
1 -1 1
```

`-7 / 2` is -3 because -3.5 rounds toward zero. For `-7 % 3`, the quotient `-7 / 3` is -2, and the rule `(a / b) * b + a % b == a` then requires `-2 * 3 + r == -7`, so the remainder `r` is -1. In `7 % -3` the quotient is -2 again, and the remainder is 1: the sign follows the left operand, and the sign of the divisor is ignored. A negative left operand gives a zero or negative remainder, which surprises people who expect `%` to always land between 0 and the divisor minus 1. Dividing an `int` by zero, or taking `% 0`, is undefined behavior.

### Increment and decrement

`++x` and `x++` both add 1 to `x`, and `--x` and `x--` subtract 1. They differ in the **value** of the expression. The prefix form `++x` produces the new value, and the postfix form `x++` produces the old value:

```cpp
#include <iostream>

int main() {
  int n = 5;
  int old_value = n++;
  int new_value = ++n;
  std::cout << old_value << " " << new_value << " " << n << "\n";
  return 0;
}
```

```output
5 7 7
```

`n++` hands back 5 and then bumps `n` to 6. `++n` bumps `n` to 7 and hands back 7. As a standalone statement, `++x;` and `x++;` do the same thing, because nobody uses the value.

The compound assignments are shorthand: `x += 3` means `x = x + 3`, and `x %= 10` means `x = x % 10`.

## Precedence and associativity

An expression with two or more operators is a **compound expression**. To evaluate one, C++ needs rules for which operands belong to which operator.

**Precedence** says that operators with higher precedence group more tightly. Multiplication outranks addition, so `3 + 4 * 5` is `3 + (4 * 5)`, which is 23.

**Associativity** settles ties. When operators of the same precedence sit side by side, associativity says whether they group from the left or from the right. Arithmetic operators group left to right, so `20 - 15 - 3` is `(20 - 15) - 3`, which is 2, not 8. Assignment groups right to left, so `x = y = 5` is `x = (y = 5)`: `y` gets 5, and then `x` gets the value of that assignment, 5.

The table lists the operators you have met, tightest first:

| Rank | Operators | Groups |
| --- | --- | --- |
| 1 | postfix `x++ x--` | left to right |
| 2 | unary `+x -x !x ++x --x` | right to left |
| 3 | `* / %` | left to right |
| 4 | `+ -` | left to right |
| 5 | `<< >>` (stream operators) | left to right |
| 6 | `< <= > >=` | left to right |
| 7 | `== !=` | left to right |
| 8 | `&&` | left to right |
| 9 | `||` | left to right |
| 10 | `= += -= *= /= %=` | right to left |

Here is how those rules apply to a longer expression. In `2 + 3 * 4 - 6 / 2`, the `*` and `/` run first, giving `2 + 12 - 3`. Then `+` and `-` share a rank, so they group left to right: `(2 + 12) - 3`, which is 11.

```cpp
#include <iostream>

int main() {
  std::cout << 2 + 3 * 4 - 6 / 2 << "\n";
  std::cout << 100 / 10 / 5 << " " << 100 / (10 / 5) << "\n";
  return 0;
}
```

```output
11
2 50
```

`100 / 10 / 5` groups from the left as `(100 / 10) / 5`, giving 2. The parentheses in the second version force the other grouping and give 50.

!!! tip "When in doubt, add parentheses"
    Parentheses cost nothing at run time and make the grouping unmistakable to the next reader. You do not need them around every operation, but `(a + b) * c` and `a || (b && c)` are worth the extra characters.

### Mistakes with relational and logical operators

`&&` outranks `||`, so `a || b && c` means `a || (b && c)`. The relational operators outrank `&&` and `||`, so `x > 0 && y > 0` needs no parentheses. The `<<` operator outranks the relational and equality operators, so `std::cout << a == b` parses as `(std::cout << a) == b` and fails to compile. That is why every expression printed below sits in its own parentheses:

```cpp
#include <iostream>

int main() {
  bool a = true;
  bool b = false;
  bool c = false;
  std::cout << std::boolalpha;
  std::cout << (a || b && c) << "\n";
  std::cout << ((a || b) && c) << "\n";
  return 0;
}
```

```output
true
false
```

Another trap is the chained comparison. In math, `1 < x < 10` means "x is between 1 and 10". In C++ it means `(1 < x) < 10`. The inner comparison produces 0 or 1, and either is less than 10, so the whole thing would always be true. Your compiler knows this is almost never what you meant and refuses to build it. Write the two comparisons out and join them:

```cpp
bool in_range = 1 < x && x < 10;   // correct
bool oops = 1 < x < 10;            // error: chained comparison
```

## Order of evaluation

Precedence and associativity decide how an expression is **grouped**. They do not decide **when** each operand is evaluated. The compiler may evaluate the operands and subexpressions of most operators in any order.

```cpp
#include <iostream>

int First() {
  std::cout << "First called\n";
  return 2;
}

int Second() {
  std::cout << "Second called\n";
  return 3;
}

int main() {
  int product = First() * Second();
  std::cout << "product = " << product << "\n";
  return 0;
}
```

A function call is an expression whose value is whatever the function returns. You will write your own functions soon; here, `First` and `Second` simply print a line and hand back a number. The multiplication cannot happen until both calls are finished, but the language does not say which call comes first. One compiler might print the lines in either order:

```text
First called
Second called
product = 6
```

or

```text
Second called
First called
product = 6
```

Do not confuse this with associativity. In `a - b - c` the grouping is `(a - b) - c`, but `c` may be read before `a`.

This freedom makes one kind of expression dangerous: one that changes a variable and also reads it somewhere else without a rule fixing the order. `int r = i + i++;` has undefined behavior, because the left `i` might be read before or after the increment. Change a variable and use it in the same expression only when you are sure the order is guaranteed, which means rarely.

### The exceptions: && and ||

The logical operators `&&` and `||` are guaranteed to evaluate their left operand first. They also **short-circuit**: if the left operand already decides the answer, the right operand is never evaluated. `&&` skips the right side when the left is false, and `||` skips it when the left is true.

```cpp
#include <iostream>

int main() {
  int d = 0;
  int calls = 0;
  bool safe = d != 0 && 10 / d > 2;
  bool early = d == 0 || ++calls > 0;
  std::cout << std::boolalpha << safe << " " << early << " " << calls << "\n";
  return 0;
}
```

```output
false true 0
```

Since `d != 0` is false, `10 / d` is never computed, so there is no division by zero. Since `d == 0` is true, `++calls` never runs, and `calls` stays 0. Putting the cheap or protective check on the left of `&&` is a standard way to guard a risky operation on the right.

## Errors in expressions

Even when the grouping is right, an expression can fail because its result cannot be represented in the type that holds it.

### Integer overflow

An `int` holds a fixed range, typically -2,147,483,648 to 2,147,483,647. **Overflow** happens when a result is too large for its type. Going below the minimum is the same problem in the other direction. For signed integers, overflow is undefined behavior:

```cpp
#include <iostream>
#include <limits>

int main() {
  int biggest = std::numeric_limits<int>::max();
  std::cout << biggest << "\n";
  std::cout << biggest + 1 << "\n";
  return 0;
}
```

On a typical machine this prints the following, but the C++ standard promises nothing, and an optimizing compiler is allowed to assume overflow never happens:

```text
2147483647
-2147483648
```

The value "wraps around" to the negative end of the range. Do not write programs that depend on it. Unsigned types are different: their arithmetic is defined to wrap around.

```cpp
#include <iostream>
#include <limits>

int main() {
  unsigned int top = std::numeric_limits<unsigned int>::max();
  unsigned int zero = 0;
  std::cout << top + 1 << "\n";
  std::cout << std::boolalpha << (zero - 1 == top) << "\n";
  return 0;
}
```

```output
0
true
```

To avoid overflow, pick a type with enough range, rearrange the arithmetic so intermediate values stay small, or do the calculation in `double` (converting an operand first, as in the previous lesson).

### Floating-point overflow and underflow

A `double` has a huge range, but it is finite. Going past the largest value gives infinity. **Underflow** is the opposite problem: a result so close to zero that the type cannot represent it, so it becomes zero. (Some people also use the word for an integer that falls below its minimum, which is overflow in the negative direction.)

```cpp
#include <iostream>

int main() {
  double huge = 1e308;
  double tiny = 1e-200;
  std::cout << huge * 10 << "\n";
  std::cout << tiny * tiny << "\n";
  return 0;
}
```

```output
inf
0
```

This output is what you get on machines that follow the IEEE 754 standard for floating point, which is essentially all of them.

### Floating-point imprecision

A `double` stores a value with a fixed number of binary digits. Many decimal fractions cannot be written exactly in binary, just as 1/3 cannot be written exactly in decimal. The stored value is a close approximation, and the small error grows as operations pile up.

A toy example in decimal shows the idea. Suppose a "computer" keeps only four decimal digits and chops the rest. It stores 2/3 as 0.6666, which is already slightly too small. Add six copies of that:

```text
0.6666 + 0.6666 = 1.3332 -> stored as 1.333
1.333  + 0.6666 = 1.9996 -> stored as 1.999
1.999  + 0.6666 = 2.6656 -> stored as 2.665
2.665  + 0.6666 = 3.3316 -> stored as 3.331
3.331  + 0.6666 = 3.9976 -> stored as 3.997
```

Six copies of 2/3 should make 4, but the toy machine says 3.997. A test such as `result == 4` would be false. A real `double` has about 16 digits instead of four, but the same thing happens:

```cpp
#include <iomanip>
#include <iostream>

int main() {
  std::cout << std::setprecision(17);
  std::cout << 0.1 << "\n";
  std::cout << 0.1 + 0.2 << "\n";
  std::cout << 0.3 << "\n";
  std::cout << std::boolalpha << (0.1 + 0.2 == 0.3) << "\n";
  return 0;
}
```

```output
0.10000000000000001
0.30000000000000004
0.29999999999999999
false
```

Asking for 17 significant digits exposes what is really stored. The nearest `double` to 0.1 is slightly above 0.1, and the sum 0.1 + 0.2 lands one step above the nearest `double` to 0.3. So the two are not equal.

!!! warning "Common mistake: comparing computed doubles with =="
    You cannot rely on `==` for floating-point values that were produced by arithmetic. Compare the difference against a small tolerance instead. `std::abs` for `double` lives in `<cmath>`:

    ```cpp
    #include <cmath>
    #include <iostream>

    int main() {
      const double kTolerance = 1e-9;
      double sum = 0.1 + 0.2;
      std::cout << std::boolalpha;
      std::cout << (sum == 0.3) << "\n";
      std::cout << (std::abs(sum - 0.3) < kTolerance) << "\n";
      return 0;
    }
    ```

    ```output
    false
    true
    ```

    A fixed tolerance such as `1e-9` suits values near 1. For very large or very small values you scale the tolerance to match. Adding a tiny number to a huge one can even do nothing at all: `1e16 + 1 == 1e16` is true.

## Statements

A **statement** is a complete command, the unit a function body is made of. Three kinds matter now.

### Simple statements

A simple statement ends with a semicolon. Most are declarations or expressions followed by `;`:

```cpp
int x = 5;               // declaration statement
z = f(x) * g(y);         // expression statement: evaluate, store the result
++count;                 // expression statement: the effect is the point
f(x) * 3.5;              // legal, but the result is thrown away
```

An expression statement evaluates its expression and discards the value. That is useful when the expression has an effect, such as assignment or increment. In the last line the effect is nothing, so compilers warn about it.

### Empty statements

The **empty statement** (or null statement) is just a semicolon. It does nothing, and it exists for places where the language requires a statement but your logic has none to give. You will meet a real use for it when you learn loops. Right now it is mostly a bug to avoid: an accidental stray semicolon creates an empty statement that quietly takes the place of the one you meant.

### Compound statements

A **compound statement**, usually called a **block**, is a sequence of statements and declarations in curly braces. It is itself a single statement. You use a block where the language requires one statement but your program needs several, which is how `if` and loop bodies hold more than one line. There is no semicolon after the closing brace.

A block also creates a new scope. Names declared inside are visible only until the closing brace, and a name reused inside hides the outer one for the duration:

```cpp
#include <iostream>

int main() {
  int x = 1;
  {
    int y = 2;
    int x = 10;
    std::cout << x << " " << y << "\n";
  }
  std::cout << x << "\n";
  return 0;
}
```

```output
10 2
1
```

Inside the block, the inner `x` hides the outer one, so the first line prints 10. After the closing brace, the inner `x` and `y` no longer exist and the outer `x` is visible again, so the second line prints 1. Using `y` after the block is a compile error:

```cpp bad
int main() {
  {
    int y = 2;
  }
  return y;   // error: y is out of scope
}
```

## Recap

- A **token** is the smallest meaningful piece of source code. Operands hold values; operators act on them. An **expression** combines them and has both a value and a type.
- A unary operator has one operand and a binary operator has two. Some tokens, like `-`, are both.
- Integer `/` rounds toward zero, and `%` gives a remainder that takes the sign of the left operand. Prefix `++x` yields the new value; postfix `x++` yields the old one.
- **Precedence** decides which operator grabs its operands first. **Associativity** breaks ties between operators of the same rank. Parentheses override both.
- Arithmetic operators group left to right (`20 - 15 - 3` is 2). Assignment groups right to left (`x = y = 5`). `&&` outranks `||`. `1 < x < 10` does not test a range.
- Precedence and associativity do not fix **order of evaluation**. Only `&&` and `||` guarantee left-to-right order, and they short-circuit.
- Signed `int` overflow is undefined behavior; unsigned arithmetic wraps. A `double` overflows to infinity and underflows to zero.
- Floating-point values are approximations. Do not compare computed `double` values with `==`; compare against a tolerance.
- A simple statement ends in `;`. The empty statement is a lone `;`. A compound statement is a block in braces that acts as one statement and opens a new scope.
