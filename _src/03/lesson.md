---
summary: Values change type when they meet in an expression or an assignment; learn which conversions are safe, which lose data, and how static_cast makes your intent explicit.
---

## Why types convert

You scored 7 out of 8 on a quiz and want the percentage. The first expression most people write gives the wrong answer, and the compiler has no complaint about it:

```cpp
#include <iostream>

int main() {
  int points = 7;
  int possible = 8;
  std::cout << points / possible * 100 << "\n";
  std::cout << points * 100.0 / possible << "\n";
  return 0;
}
```

```output
0
87.5
```

The first line prints `0`. Both `points` and `possible` are `int`, so `points / possible` is integer division. The quotient 7 / 8 has no whole-number part, so it is 0, and `0 * 100` is still 0. The second line prints `87.5`. Multiplying by the `double` literal `100.0` first turns the working value into a `double`, and from that point on the arithmetic is floating-point.

The difference comes from **type conversion**: producing a value of one type from a value of another. Conversions happen in three common places:

- An operator receives operands of different types, such as an `int` and a `double`.
- A value is stored in an object of a different type, as in `int whole = 2.9;`.
- A function receives an argument whose type differs from the parameter's type, or returns a value whose type differs from the declared return type.

Some conversions are exact and harmless. Others silently throw information away. This lesson gives you the vocabulary to tell them apart and the tools to control them.

## Widening and narrowing

A **widening conversion** goes to a type that can represent at least an approximation of every value of the original type. `int` to `double` is widening. A **narrowing conversion** goes to a type that cannot represent every value of the original type, so some values may be lost or changed. `double` to `int` is narrowing.

Narrowing means "loss is possible", not "loss is certain". Converting the `double` 3.0 to an `int` gives exactly 3. Converting 3.9 gives 3, and the 0.9 is gone. The types alone cannot tell you whether a particular value survives, so narrowing conversions are treated as unsafe.

| Conversion | Kind | What happens |
| --- | --- | --- |
| `bool` to `int` | Widening | `false` becomes 0, `true` becomes 1 |
| `char` to `int` | Widening | You get the character's numeric code, such as 97 for `'a'` |
| `int` to `double` | Widening | Exact for every `int` |
| `int` to `float` | Widening | The range grows, but only about 7 significant digits survive |
| `double` to `int` | Narrowing | The fractional part is discarded; undefined if the value does not fit |
| `int` to `char` | Narrowing | Typically only the lowest 8 bits are kept |
| `int` to `bool` | Narrowing | 0 becomes `false`, every other value becomes `true` |

### Widening is usually safe, not always

An `int` and a `float` are both typically four bytes. The `int` spends all 32 bits on an exact whole number. The `float` has to split its bits between a sign, an exponent, and a 24-bit significand, which is only about seven decimal digits. So a widening `int` to `float` conversion can still lose precision:

```cpp
#include <iomanip>
#include <iostream>

int main() {
  int big = 16777217;   // 2^24 + 1
  float as_float = big;
  std::cout << std::setprecision(10);
  std::cout << big << "\n";
  std::cout << as_float << "\n";
  return 0;
}
```

```output
16777217
16777216
```

A `float` cannot represent 16,777,217, so it stores one of the two nearest values it can, 16,777,216. This course uses `double`, whose 53-bit significand holds every `int` exactly, so `int` to `double` never loses anything.

!!! tip "Seeing more digits"
    `std::cout` prints a `double` with six significant digits by default, so `5.0 / 3` shows as `1.66667`. `std::setprecision(n)` from `<iomanip>` changes that to `n` significant digits. Add `std::fixed` and it means `n` digits after the decimal point instead, so `std::cout << std::fixed << std::setprecision(2) << 5.0 / 3;` prints `1.67`. Formatting output properly is covered in a later lesson; for now these two tools let you look at what a conversion did.

### What narrowing does to a value

Three things can happen, depending on the types involved:

- **Floating-point to integer:** the fractional part is discarded and the value is rounded toward zero. 2.9 becomes 2 and -2.9 becomes -2. It is not rounded to the nearest integer, and it is not rounded down.
- **Integer to a smaller integer type:** a value that does not fit wraps around, because only the low-order bits are kept. On a typical machine, converting 353 to a `char` leaves the low 8 bits, which hold 97, the code for `'a'`.
- **Floating-point to an integer that cannot hold it:** the behavior is undefined. Converting a `double` such as 1.5E25 to an `int` does not produce "a very large number"; it produces nothing you can rely on, and the program is allowed to do anything.

## Implicit conversions

An **implicit conversion**, also called **coercion**, is one the compiler performs automatically, without you asking. You meet it in two main places.

### Mixed-mode expressions

An expression whose operands have different types is called **mixed-mode**. The compiler converts the narrower operand to the wider type so that both match, then performs the operation in that type. Informally, the order is `bool` and `char`, then `int`, then `double`. In `3.14 + 8`, the `int` 8 becomes the `double` 8.0, and the result is the `double` 11.14.

The conversion is decided one operator at a time, not once for the whole expression. That matters when integer division is involved:

```cpp
#include <iostream>

int main() {
  std::cout << 5 / 2 * 1.0 << "\n";
  std::cout << 1.0 * 5 / 2 << "\n";
  return 0;
}
```

```output
2
2.5
```

Both expressions group left to right. In the first, `5 / 2` is still `int` divided by `int`, so it is 2 before the `double` ever appears, and `2 * 1.0` is 2. In the second, `1.0 * 5` happens first and produces the `double` 5.0, so `5.0 / 2` is 2.5.

### Initialization and assignment

When you initialize or assign, the value on the right is converted to the type of the object on the left, whatever that type is:

```cpp
#include <iostream>

int main() {
  double ratio = 1.8;
  int whole = ratio;       // narrowing: 1.8 becomes 1
  double d = 9 / 5;        // 9 / 5 is 1, and then 1 becomes 1.0
  std::cout << whole << "\n";
  std::cout << d << "\n";
  return 0;
}
```

```output
1
1
```

!!! warning "Common mistake: the target type does not change the arithmetic"
    In `double d = 9 / 5;` the `double` on the left tempts you to believe the division is done in floating point. It is not. The expression `9 / 5` is evaluated on its own, using only the types of its operands, and only then is the answer converted to fit `d`. The same trap appears as `double z = x / y;` with two `int` variables: `z` ends up as 1.0 when `x` is 5 and `y` is 3.

### Other places conversions happen

Function arguments are converted too. `std::sqrt` from `<cmath>` takes a `double`, so `std::sqrt(16)` quietly converts the `int` 16 to 16.0 first. A `bool` converts to an `int` as 0 or 1, and any `int` converts to a `bool` as `false` for 0 and `true` for everything else:

```cpp
#include <cmath>
#include <iostream>

int main() {
  bool a = 42;
  bool b = 0;
  int c = true;
  std::cout << a << " " << b << " " << c << "\n";
  std::cout << std::sqrt(16) << "\n";
  return 0;
}
```

```output
1 0 1
4
```

## Explicit conversions with static_cast

An **explicit conversion**, or **cast**, is one you write down yourself. In C++ you spell it `static_cast<type>(value)`, where `type` is what you want and `value` is any expression:

```cpp
#include <iostream>

int main() {
  int x = 5;
  int y = 3;
  double wrong = static_cast<double>(x / y);
  double right = static_cast<double>(x) / y;
  double also_right = x / static_cast<double>(y);
  std::cout << wrong << " " << right << " " << also_right << "\n";
  return 0;
}
```

```output
1 1.66667 1.66667
```

A cast applies to exactly what sits inside its parentheses. In `wrong`, the cast wraps `x / y`, so the integer division has already happened and the cast just turns the 1 into 1.0. In `right`, only `x` is cast. That makes the division mixed-mode: `y` is converted implicitly, and the division is done on `double` values. Casting either operand is enough.

There are two reasons to write a cast even where the compiler would convert for you:

- **To make a conversion happen early.** As the `wrong` line shows, converting the result is too late. You must convert an operand before the operator runs.
- **To say the conversion is deliberate.** `int cents = static_cast<int>(price * 100);` tells the reader that dropping the fraction is intended, not an accident. Readable intent is worth a few extra characters.

You will see older code that writes `(double)x` or `double(x)`. They do the same job in simple cases, but `static_cast` is easy to search for and refuses conversions that make no sense, so this course uses it.

### Truncating and rounding

Casting a `double` to an `int` truncates toward zero. To round to the nearest whole number instead, add 0.5 first. This works for non-negative values:

```cpp
#include <iostream>

int main() {
  double a = 2.4;
  double b = 2.5;
  double c = 2.6;
  std::cout << "truncated: " << static_cast<int>(a) << " " << static_cast<int>(b)
            << " " << static_cast<int>(c) << "\n";
  std::cout << "rounded: " << static_cast<int>(a + 0.5) << " " << static_cast<int>(b + 0.5)
            << " " << static_cast<int>(c + 0.5) << "\n";
  return 0;
}
```

```output
truncated: 2 2 2
rounded: 2 3 3
```

For a negative value the trick rounds the wrong way, because truncation moves toward zero. `std::round` from `<cmath>` handles both signs, but it returns a `double`, so you still cast the result if you want an `int`: `static_cast<int>(std::round(x))`.

## Characters and numbers

A `char` is a small integer. The number stored is the character's code in the machine's character set, which on nearly every system you will use is ASCII: `'0'` is 48, `'A'` is 65, and `'a'` is 97. Arithmetic on a `char` first converts it to an `int`, so the result of `'a' + 1` is the `int` 98, not the character `'b'`. What `std::cout` prints depends on the type, so the cast changes the output:

```cpp
#include <iostream>

int main() {
  char letter = 'a';
  std::cout << letter + 1 << "\n";
  std::cout << static_cast<char>(letter + 1) << "\n";
  return 0;
}
```

```output
98
b
```

The first line prints a number because `letter + 1` is an `int`. The second converts that `int` back to a `char`, so `std::cout` prints a character.

### Converting between cases and digits

In ASCII, each uppercase letter's code is 32 less than its lowercase partner's. You can convert case by subtracting 32, but writing the difference as `'a' - 'A'` or computing the position from `'a'` explains the idea better than a bare 32:

```cpp
char lower = 'g';
char upper = static_cast<char>(lower - 'a' + 'A');   // 'G'
```

The expression `lower - 'a'` is the letter's position counting from zero, and adding `'A'` places it in the uppercase alphabet. C++ does not promise that letters have consecutive codes in every character set, but ASCII does, and that is what this course assumes.

Digits are different: the standard does guarantee that `'0'` through `'9'` are consecutive. That gives a safe way to turn a digit character into the number it shows, and back:

```cpp
#include <iostream>

int main() {
  char digit = '7';
  int wrong = digit;
  int value = digit - '0';
  char back = static_cast<char>('0' + value);
  std::cout << wrong << " " << value << " " << back << "\n";
  return 0;
}
```

```output
55 7 7
```

`wrong` holds 55, the code for the character `'7'`, because a `char` converts to its code, not to the digit it displays. Subtracting `'0'` removes the offset and leaves 7.

## When conversions lose data

A cast does not make a conversion safe. It tells the compiler and the reader that you meant it. Three hazards remain.

**Converting too late.** Suppose `width` and `height` are `int` variables that both hold 100,000. Their product, 10 billion, does not fit in an `int`, and signed overflow is undefined behavior. In the first line below the multiplication overflows before the cast sees anything. In the second, the cast runs first, and the multiplication is done in `double`:

```cpp
double bad_area = static_cast<double>(width * height);    // overflow happens first
double good_area = static_cast<double>(width) * height;   // arithmetic done in double
```

The rule from the `x / y` example applies again: convert an operand before the operator, not the result after it.

**Negative values and unsigned types.** Converting a negative `int` to an `unsigned int` wraps around to a huge positive number. On a typical machine with 32-bit integers:

```text
unsigned int u = -1;     // u holds 4294967295
```

This is why comparing a signed value with an unsigned one is a classic source of bugs, and why compilers warn about it.

**Values that do not fit.** Casting a `double` that is too large to an `int`, or an `int` that is too large to a `char`, loses the value. The cast will not stop you.

!!! tip "Let the compiler catch narrowing"
    Initializing with braces turns an implicit narrowing conversion into an error. You will see this form more later in the course.

    ```cpp bad
    int main() {
      double price = 3.5;
      int a{price};   // error: narrowing conversion from double to int
      int b{3.5};     // error: narrowing conversion from double to int
      return 0;
    }
    ```

    To keep the conversion, write it out with `static_cast`, which says you accept the loss.

## Recap

- A **type conversion** produces a value of one type from a value of another. It happens in mixed-mode expressions, in initialization and assignment, and when passing arguments and returning values.
- A **widening** conversion goes to a type that can hold at least an approximation of every original value. A **narrowing** conversion may lose information. Narrowing means loss is possible, not certain.
- `int` to `double` is exact. `int` to `float` can lose precision above about 16.7 million.
- `double` to `int` discards the fraction and rounds toward zero. A value that does not fit is undefined behavior. Add 0.5 before the cast to round non-negative values to the nearest integer.
- **Implicit conversion** (coercion) is done by the compiler. In a mixed-mode expression the narrower operand is converted to the wider one, one operator at a time.
- On assignment or initialization, the right-hand value is converted to the left-hand type. The left-hand type never changes how the right-hand expression is computed.
- `int / int` is always integer division. Cast an operand, such as `static_cast<double>(x) / y`, to get floating-point division. Casting the quotient is too late.
- `static_cast<type>(value)` is the explicit conversion. It makes intent clear but does not make a lossy conversion safe.
- A `char` is an integer code. `'a' + 1` is an `int`; cast back to `char` to print a character. `c - '0'` converts a digit character to its value.
- Convert before you operate. Overflow in `a * b` happens before any cast applied to the result.
