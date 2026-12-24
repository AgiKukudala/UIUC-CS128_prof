---
summary: Function overloading lets several functions share one name when their parameter lists differ; learn how the compiler picks one, when that fails, and when overloading is a good idea.
---

## Why overloading matters

Suppose you need a function that prints a number along with its type. Without overloading, you need a different name for every type you support:

```cpp
void PrintInt(int i);
void PrintDouble(double d);
```

Callers must remember which name goes with which type. If a variable changes from `int` to `double`, every call has to be renamed. Yet the operation is the same: print a value. Addition works this way in the language itself: there is one `+`, and it adds ints, doubles, and every other arithmetic type.

**Function overloading** solves this. You define several functions with the **same name** and **different parameter lists**, and the compiler chooses which one to call by looking at the arguments you pass. It is sometimes called **ad hoc polymorphism** ("many forms"): one name, many implementations, each of which you write by hand.

You have already used overloading without knowing it. The `<<` operator on `std::cout` is overloaded: it has one version that prints an `int` as a number and another that prints a `char` as a letter, which is why `std::cout << 65` prints `65` but `std::cout << 'A'` prints `A`.

## Defining overloaded functions

Overloaded functions share a name and differ in their **parameter lists**. Two parameter lists are different if they differ in any of:

- the **number** of parameters,
- the **types** of the parameters, or
- the **order** of the parameter types.

```cpp
#include <iostream>

void Print(int i) {
  std::cout << i << " is an int\n";
}

void Print(double d) {
  std::cout << d << " is a double\n";
}

void Print(int a, int b) {
  std::cout << a << " and " << b << " are two ints\n";
}

int main() {
  Print(42);
  Print(2.5);
  Print(1, 2);
  return 0;
}
```

```output
42 is an int
2.5 is a double
1 and 2 are two ints
```

Each call finds the version whose parameters match its arguments. Each overload is a separate function with its own body.

What does **not** count as a difference is as important as what does:

| Overloads | Legal? | Why |
| --- | --- | --- |
| `void F(int)` and `void F(double)` | yes | parameter types differ |
| `void F(int)` and `void F(int, int)` | yes | parameter count differs |
| `void F(int, double)` and `void F(double, int)` | yes | order of types differs |
| `int F(int)` and `double F(int)` | **no** | only the return type differs |
| `void F(int x)` and `void F(int y)` | **no** | parameter names are not part of the signature |

Return types are ignored because the compiler picks a function from the call's arguments, before it considers what you will do with the result. A call like `F(3);` gives it nothing to choose between if only the return types differ:

```cpp bad
int Area(int side);
double Area(int side);   // error: functions that differ only in their return type
                         // cannot be overloaded
```

All overloads of a name must be declared in the same scope, and each one needs its own definition. If you put overloads in a header, declare each of them there.

## How the compiler chooses

When you call `Print(x)`, the compiler performs **overload resolution**:

1. It collects every function named `Print` that is visible at the call. These are the **candidates**.
2. It discards candidates that cannot accept the call: wrong number of arguments (after allowing for default arguments), or an argument that cannot be converted to the parameter's type. The survivors are the **viable** functions.
3. It ranks the viable functions by how well each argument matches its parameter, and picks the best.

The ranking, from best to worst, is:

| Rank | Kind of match | Example |
| --- | --- | --- |
| 1 | **Exact match**: the argument already has the parameter's type | `int` argument, `int` parameter |
| 2 | **Promotion**: a safe widening within a type family | `char`, `short`, or `bool` to `int`; `float` to `double` |
| 3 | **Standard conversion**: any other built-in conversion | `int` to `double`, `double` to `int`, `long` to `int` |

The winner is the function that is at least as good as every other candidate on every argument and strictly better on at least one. The call's return type and what you do with the result play no part. Here are several calls to the `Print(int)` and `Print(double)` pair:

```cpp
#include <iostream>

void Print(int i) {
  std::cout << i << " is an int\n";
}

void Print(double d) {
  std::cout << d << " is a double\n";
}

int main() {
  Print(42);
  Print(2.5);
  Print('A');
  Print(true);
  Print(1.5f);
  Print(10 / 4);
  Print(10 / 4.0);
  Print(5.0);
  return 0;
}
```

```output
42 is an int
2.5 is a double
65 is an int
1 is an int
1.5 is a double
2 is an int
2.5 is a double
5 is a double
```

Walk through them:

- `42` is an `int` and `2.5` is a `double`: exact matches.
- `'A'` is a `char`. There is no `char` overload, so the compiler looks for the best alternative. `char` to `int` is a promotion (rank 2); `char` to `double` is a conversion (rank 3). The promotion wins, so the `int` version runs and prints the character's numeric code, 65.
- `true` is a `bool`, which also promotes to `int`, giving 1.
- `1.5f` is a `float`. `float` to `double` is a promotion; `float` to `int` is a conversion. The `double` version wins.
- `10 / 4` is an integer division whose result has type `int`, so it calls the `int` version with the value 2. `10 / 4.0` has type `double`, giving 2.5.
- `5.0` has type `double`, so the `double` version runs even though the value prints as `5`.

The lesson in the last three lines is that the **type of the argument expression** decides, not whether its value looks whole.

## When resolution fails

Overload resolution can end in two kinds of error.

### No match

If no candidate is viable, you get a "no matching function" error. Either the argument count is wrong, or an argument cannot convert to any parameter type:

```cpp bad
void Describe(int n);
void Describe(double d);

int main() {
  Describe("hello");   // error: no matching function for call to 'Describe'
  Describe(1, 2);      // error: no matching function for call to 'Describe'
  return 0;
}
```

The compiler's notes list each candidate and why it was not viable ("no known conversion from `const char[6]` to `int`", "requires single argument"). Read them: they tell you which overload you probably meant.

### Ambiguous call

If two or more viable functions tie for best, the call is **ambiguous**. This usually happens when one candidate is better on one argument and another is better on a different argument:

```cpp bad
bool GreaterOrEqual(int a, double d);
bool GreaterOrEqual(double d, int a);

int main() {
  GreaterOrEqual(2.2, 3.13);   // error: call to 'GreaterOrEqual' is ambiguous
  return 0;
}
```

For the first overload, argument 1 needs a conversion (`double` to `int`) and argument 2 matches exactly. For the second, argument 1 matches exactly and argument 2 needs the conversion. Neither is at least as good on both, so there is no winner.

Another common source is passing a type that neither overload matches exactly. `Print(5L)`, a `long`, is ambiguous with the `Print(int)` and `Print(double)` pair above: `long` to `int` and `long` to `double` are both rank-3 conversions, so nothing breaks the tie. The same is true for `unsigned int`.

You have three ways out. The first is to cast the argument so one overload matches exactly: `Print(static_cast<int>(5L))`. The second is to add an overload that matches the call exactly. The third is to rethink the overloads so that the call is not confusing. Adding an exact match works because an exact match on every argument always wins:

```cpp
#include <iostream>

bool GreaterOrEqual(int a, double d) {
  return a >= d;
}

bool GreaterOrEqual(double d, int a) {
  return d >= a;
}

bool GreaterOrEqual(double a, double b) {
  return a >= b;
}

int main() {
  std::cout << std::boolalpha;
  std::cout << GreaterOrEqual(5, 2.5) << "\n";
  std::cout << GreaterOrEqual(2.5, 5) << "\n";
  std::cout << GreaterOrEqual(2.2, 3.13) << "\n";
  return 0;
}
```

```output
true
false
false
```

The first call matches `(int, double)` exactly, the second matches `(double, int)` exactly, and the third, which was ambiguous before, now matches `(double, double)` exactly on both arguments.

!!! warning "Common mistake: a missing overload that silently converts"
    If no exact match exists but a conversion does, the compiler uses it without complaint, even when it throws information away:

    ```cpp
    #include <iostream>

    void Show(int n) {
      std::cout << n << "\n";
    }

    int main() {
      double price = 3.7;
      Show(price);   // compiles; the 0.7 is silently lost
      return 0;
    }
    ```

    This prints `3`. A `double` converts to `int` by truncation, and nothing warns you by default. If a type matters, provide an overload for it.

## Overloading with default arguments

A function with default arguments is viable for several argument counts. So a default argument can make two overloads both viable for the same call:

```cpp bad
void Log(int code, int level = 0);
void Log(int code);

int main() {
  Log(7);   // error: ambiguous: both overloads accept one argument
  return 0;
}
```

Overloads and defaults combine well when the argument counts they accept do not overlap:

```cpp
#include <iostream>

void Show(int n) {
  std::cout << "one arg: " << n << "\n";
}

void Show(int n, int width, char fill = '.') {
  std::cout << "n=" << n << " width=" << width << " fill=" << fill << "\n";
}

int main() {
  Show(5);
  Show(5, 8);
  Show(5, 8, '#');
  return 0;
}
```

```output
one arg: 5
n=5 width=8 fill=.
n=5 width=8 fill=#
```

`Show(5)` can only be the first overload, since the second needs at least two arguments. `Show(5, 8)` can only be the second, which fills in `'.'`. When you add a default to an overload, check every other overload for a call that would now match both.

## When to use overloading

Overloading is a naming tool. Use it when **the name carries the meaning**: the same general action applies to different parameter lists, and only the implementation differs. `Max` of two ints, `Max` of two doubles, and `Max` of three ints are all "find the largest":

```cpp
#include <iostream>

int Max(int a, int b) {
  if (a > b) {
    return a;
  }
  return b;
}

double Max(double a, double b) {
  if (a > b) {
    return a;
  }
  return b;
}

int Max(int a, int b, int c) {
  return Max(Max(a, b), c);
}

int main() {
  std::cout << Max(3, 9) << "\n";
  std::cout << Max(2.5, 1.5) << "\n";
  std::cout << Max(4, 8, 6) << "\n";
  return 0;
}
```

```output
9
2.5
8
```

The three-argument version reuses the two-argument one, which is typical: overloads for related parameter lists often call each other.

Do **not** overload when the functions do different jobs that merely share a parameter type. If `Process(int)` doubles its argument and `Process(double)` prints it, a reader cannot guess what `Process(x)` does without checking the type of `x`. Give them different names (`Double` and `PrintValue`) and the call site explains itself. A useful test is to describe the function in one sentence without mentioning types. If you can ("returns the larger value"), overloading fits. If the sentence needs "for ints it does this, but for doubles it does that", use separate names.

A good overload set also avoids pairs that differ only by the order of unrelated parameter types, such as `Move(int, double)` and `Move(double, int)`. They are legal, but callers cannot easily tell which one they will get, and calls with two ints or two doubles turn ambiguous.

## Mistakes to watch for

**Overloading on return type.** It is not allowed. Different results need different parameter lists or different names.

**Passing an argument that matches nothing exactly.** `long`, `unsigned`, and mixed `int`/`double` arguments often trigger "ambiguous call". Cast, or add an overload.

**Forgetting what promotion does.** `Print('A')` with only `int` and `double` overloads prints 65, not `A`. If a `char` should behave differently, give it its own overload.

**Declaring an overload but never defining it.** The program compiles, but the linker reports an undefined symbol when you call that overload.

**Overloads that do unrelated things.** If the name does not predict the behavior, rename the functions.

## Recap

- **Function overloading** means several functions in the same scope share a name and differ in their parameter lists: the number, the types, or the order of the parameter types.
- Differences in return type or in parameter names do not make a different overload.
- **Overload resolution** collects candidates, discards the ones that are not viable, and ranks the rest. For each argument the order is exact match, then promotion (`char`/`short`/`bool` to `int`, `float` to `double`), then standard conversion.
- The best function must be at least as good on every argument and strictly better on one. The type of the argument expression decides, not its value.
- If nothing is viable, you get a **no matching function** error. If two functions tie, you get an **ambiguous call** error. Fix it with a cast, an added exact-match overload, or a redesign.
- A missing exact match may silently convert (`double` to `int` truncates), so provide overloads for the types that matter.
- Default arguments make a function viable for several argument counts; make sure two overloads never accept the same call.
- Overload a name when it is semantically significant: the same general action on different parameter lists. If the behavior differs in kind, use different names.
