---
summary: A function template is a blueprint the compiler uses to generate a separate function for each type you call it with, so one definition replaces many near-identical copies.
---

## Why templates exist

You have been using templates since the vectors lesson. `std::vector<int>` and `std::vector<std::string>` are one blueprint, `std::vector`, with a type plugged in between the angle brackets. This lesson shows how to write that kind of reusable code yourself, starting with functions.

Here is the problem. You need a function that swaps two values, so you write one for `int`. Then you need to swap `double`s, and then `std::string`s:

```cpp
#include <iostream>
#include <string>

void Swap(int& a, int& b) {
  int temp = a;
  a = b;
  b = temp;
}

void Swap(double& a, double& b) {
  double temp = a;
  a = b;
  b = temp;
}

void Swap(std::string& a, std::string& b) {
  std::string temp = a;
  a = b;
  b = temp;
}

int main() {
  int x = 3;
  int y = 7;
  Swap(x, y);

  double a = 1.5;
  double b = 2.5;
  Swap(a, b);

  std::string s = "left";
  std::string t = "right";
  Swap(s, t);

  std::cout << x << " " << y << "\n";
  std::cout << a << " " << b << "\n";
  std::cout << s << " " << t << "\n";
  return 0;
}
```

```output
7 3
2.5 1.5
right left
```

This works, and function overloading makes the calls look tidy. But read the three bodies side by side: the only thing that changes is the type name. You are copying and pasting, and every bug fix has to be made in three places. Every new type means another copy.

**Generic programming** means writing the logic once, in terms of a placeholder for the type, and letting the compiler fill the type in. In C++ the tool for this is the **template**. Think of a cookie cutter: the cutter fixes the shape (the logic of swapping), and the dough you press it into (`int`, `double`, `std::string`) decides what you get.

## Your first function template

A **function template** is a function written with a type placeholder. Here are all three `Swap` functions replaced by one definition:

```cpp
#include <iostream>
#include <string>

template <typename T>
void Swap(T& a, T& b) {
  T temp = a;
  a = b;
  b = temp;
}

int main() {
  int x = 3;
  int y = 7;
  Swap(x, y);

  std::string s = "left";
  std::string t = "right";
  Swap(s, t);

  std::cout << x << " " << y << "\n";
  std::cout << s << " " << t << "\n";
  return 0;
}
```

```output
7 3
right left
```

The line `template <typename T>` is the **template header**. The part inside the angle brackets is the **template parameter list**, and here it declares one **type parameter** named `T`. Everywhere `T` appears in the function, the compiler substitutes a real type when the template is used. You may see `template <class T>` in other code; in this position `class` and `typename` mean exactly the same thing. This course writes `typename` because it says what `T` is: a type.

A template is not a function. It is a recipe for making functions, and by itself it produces no machine code. When you write `Swap(x, y)` with two `int` variables, the compiler replaces every `T` with `int` and generates a real function, `Swap` for `int`. That generated function is an **instantiation** of the template. The call with strings makes a second, separate instantiation. The compiler does not generate the same instantiation twice, no matter how many times you call it.

```text
                 template <typename T> void Swap(T&, T&)
                    /                |                \
        Swap for int         Swap for double      Swap for std::string
        (made when you       (made if you         (made when you
         call Swap(x, y))     call it on doubles)  call Swap(s, t))
```

The standard library already provides `std::swap`, `std::min`, and `std::max` as function templates. In real code you would use those. Writing your own here is how you learn what they are doing.

## Deduction and explicit arguments

There are two ways to tell the compiler what `T` is.

With **template argument deduction**, you say nothing and the compiler works out `T` from the types of the arguments. That is what `Swap(x, y)` did above. This is the normal way to call a function template.

With **explicit template arguments**, you write the type in angle brackets after the function name:

```cpp
#include <iostream>

template <typename T>
void Swap(T& a, T& b) {
  T temp = a;
  a = b;
  b = temp;
}

int main() {
  int x = 3;
  int y = 7;

  Swap<int>(x, y);   // explicit: T is int because you said so
  std::cout << x << " " << y << "\n";

  Swap(x, y);        // deduced: T is int because x and y are ints
  std::cout << x << " " << y << "\n";
  return 0;
}
```

```output
7 3
3 7
```

Both calls instantiate the same `Swap` for `int`, so the compiler generates it once.

### When deduction fails

Deduction looks at every function parameter that mentions `T` and reads off a type from each argument. All of those answers must agree **exactly**. The compiler does not try converting one argument to match another.

```cpp bad
int count = 3;
double ratio = 2.5;
Swap(count, ratio);   // the first argument says T = int, the second says T = double
```

The compiler rejects this call and explains that it deduced conflicting types for `T`. The template is fine and so is each variable; the two arguments just disagree about what `T` is.

### Explicit arguments and reference parameters

Explicit arguments seem like the obvious fix: tell the compiler `T` is `double` and let the `int` convert. Whether that works depends on how the parameter is declared. First, a template whose parameters are `const T&`:

```cpp
#include <iostream>

template <typename T>
T Greater(const T& a, const T& b) {
  if (a > b) {
    return a;
  }
  return b;
}

int main() {
  std::cout << Greater(3, 8) << "\n";
  std::cout << Greater<double>(3, 7.5) << "\n";
  return 0;
}
```

```output
8
7.5
```

`Greater(3, 7.5)` without the explicit argument would fail, because `3` says `T = int` and `7.5` says `T = double`. Writing `Greater<double>` removes the question: `T` is `double`, so the parameters are `const double&`. The `int` literal `3` converts to a temporary `double`, and a `const` reference is allowed to bind to a temporary.

Now try the same trick on `Swap`:

```cpp bad
int count = 3;
double ratio = 2.5;
Swap<double>(count, ratio);   // double& cannot refer to an int variable
```

Here the parameters are `double&`, a non-`const` reference. It can only refer to an existing `double` variable. To pass `count`, the compiler would have to make a temporary `double` copy, and `Swap` would then swap the copy and leave `count` untouched. That would be a silent bug, so the compiler refuses.

The rule: a `const T&` parameter accepts variables, literals, and values converted from another type. A `T&` parameter accepts only a variable of exactly type `T`. Given `Swap` as defined above:

| Call | Compiles? | Why |
| --- | --- | --- |
| `Swap(a, b)` with two `int` variables | yes | `T` = `int` |
| `Swap(c1, c2)` with two `char` variables | yes | `T` = `char` |
| `Swap(m, n)` with an `int` and a `double` | no | deduction finds two different answers |
| `Swap<double>(m, n)` with an `int` and a `double` | no | `double&` cannot bind to the `int` variable |
| `Swap(1, 2)` | no | literals are not variables, so `T&` cannot bind to them |

## What T must support

Look at the body of `Greater`: it uses `a > b`. Look at `Swap`: it copies with `T temp = a` and assigns with `=`. Every operation a template applies to a `T` is a **requirement** on whatever type you instantiate it with. The signature does not list the requirements; they are hidden in the body. A good habit is to write them in a comment above the template.

Here is a template with two requirements, run on two different types:

```cpp
#include <iostream>
#include <string>
#include <vector>

// Requires: T supports operator> and can be printed with operator<<.
template <typename T>
void PrintAbove(const std::vector<T>& items, const T& threshold) {
  for (const T& item : items) {
    if (item > threshold) {
      std::cout << item << " ";
    }
  }
  std::cout << "\n";
}

int main() {
  std::vector<int> scores = {72, 88, 65, 91, 78};
  PrintAbove(scores, 80);

  std::vector<std::string> names = {"Alice", "Bob", "Charlie", "Diana"};
  PrintAbove(names, std::string("Bob"));
  return 0;
}
```

```output
88 91
Charlie Diana
```

The template does not know or care that it is looking at strings. It uses `>`, and `std::string` defines `>` as dictionary order, so "Charlie" and "Diana" come after "Bob" while "Alice" does not. This is the power of generic programming: the same logic adapts to each type through the operators that type provides.

!!! warning "Common mistake: mixing a string literal with a std::string"
    `PrintAbove(names, "Bob")` looks reasonable but does not compile:

    ```cpp bad
    PrintAbove(names, "Bob");   // vector says T = std::string, "Bob" says T = char[4]
    ```

    A string literal is an array of `char`, not a `std::string`. The vector argument deduces `T = std::string`, the literal deduces something else, and the two disagree. Wrap the literal, as in `std::string("Bob")`, or write the explicit argument `PrintAbove<std::string>(names, "Bob")` so that the literal is converted.

Your own types can meet a template's requirements by providing the operator. A `Version` type only needs `operator>` to work with `Greater`:

```cpp
#include <iostream>

template <typename T>
T Greater(const T& a, const T& b) {
  if (a > b) {
    return a;
  }
  return b;
}

struct Version {
  int major;
  int minor;

  bool operator>(const Version& other) const {
    if (major != other.major) {
      return major > other.major;
    }
    return minor > other.minor;
  }
};

int main() {
  Version a{1, 4};
  Version b{1, 10};
  Version newer = Greater(a, b);
  std::cout << newer.major << "." << newer.minor << "\n";
  return 0;
}
```

```output
1.10
```

`Greater` needs only `>`, so `Version` needs only `>`. It does not need `<<`, because `Greater` never prints anything; the caller does the printing field by field.

## Errors appear at instantiation

When does the compiler check a template body? Not fully until you instantiate it. The compiler checks that the template is well-formed C++ syntax and that anything which does not depend on `T` makes sense. Anything that depends on `T`, such as `animal.Quack()` where `animal` has type `T`, cannot be checked until it knows what `T` is.

So this template compiles and runs even though no type in the program has a `Quack` or `Waddle` member:

```cpp
#include <iostream>

template <typename T>
void ActLikeDuck(T& animal) {
  animal.Quack();
  animal.Waddle();
}

int main() {
  std::cout << "no ducks were harmed\n";
  return 0;
}
```

```output
no ducks were harmed
```

The mental model is a recipe. The compiler only finds out whether your ingredients work when you actually cook. If nobody calls the template, it has nothing to check. The error arrives when somebody does:

```cpp bad
int n = 5;
ActLikeDuck(n);   // instantiates ActLikeDuck with T = int
```

This fails because `n` is an `int`, which has no member functions. The same thing happens when a type lacks an operator the template needs:

```cpp bad
struct Color {
  int r;
  int g;
  int b;
};

Color red{255, 0, 0};
Color blue{0, 0, 255};
Greater(red, blue);   // Greater needs operator>, and Color does not have one
```

!!! tip "Reading an instantiation error"
    The error message points inside the template, at the line `a > b`, even though your mistake is at the call. Compilers add a note, usually containing the words "in instantiation of" (GCC says "required from here"), that names the call that triggered the instantiation and the type that was substituted for `T`. Read the first error to learn what operation is missing, then read the note to learn which call and which type caused it. The exact wording varies between compilers and versions.

Two consequences follow. The template is not "broken"; the same `Greater` works for `int`, `double`, `std::string`, and `Version`, and fails only for the type that lacks `>`. Each type succeeds or fails independently. And a template that you never instantiate can hide bugs for a long time, so test every template with at least two different types before you trust it.

## Recap

- A **function template** is written with `template <typename T>` before the function. `T` is a type parameter; `typename` and `class` mean the same thing there.
- A template is a recipe, not a function. Using it with a concrete type makes an **instantiation**, a real function with `T` replaced by that type. The compiler makes one instantiation per distinct type.
- **Deduction** infers `T` from the arguments. Every argument that mentions `T` must give the same answer, with no conversions, or the call is rejected.
- **Explicit template arguments** (`Greater<double>(3, 7.5)`) fix `T` yourself. Then ordinary conversions apply, but only where the parameter can accept the converted value: `const T&` can, `T&` cannot.
- Every operation the body applies to a `T` is a requirement on that type. Document the requirements in a comment; give your own types the operators the template needs.
- The compiler fully checks a template body only when you instantiate it. A template never used may contain errors, and one template can work for some types and fail for others.
- When an instantiation fails, find the "in instantiation of" note to see which call and which type caused it.
- Mixing a string literal with a `std::string` in one deduction is a classic failure: the literal is a `char` array, not a string.
