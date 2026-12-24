---
summary: An overloaded operator is an ordinary non-member function named operator== or operator+, which lets the compiler evaluate a == b or a + b on types you define yourself.
---

## Why operators on your own types

You can compare two `int`s with `==`, order two `std::string`s with `<`, and add two `double`s with `+`. The compiler knows how because the language and the standard library define those operations. For a type you write yourself, the compiler knows nothing. Here is a `Fraction` class with private data and two getters, and an attempt to compare two fractions:

```cpp bad
#include <iostream>

class Fraction {
 public:
  Fraction(int numerator, int denominator) {
    numerator_ = numerator;
    denominator_ = denominator;
  }
  int GetNumerator() const { return numerator_; }
  int GetDenominator() const { return denominator_; }

 private:
  int numerator_;
  int denominator_;
};

int main() {
  Fraction f1(1, 2);
  Fraction f2(2, 4);
  if (f1 == f2) {
    std::cout << "equal\n";
  }
  return 0;
}
```

The compiler stops at the `if` line:

```text
error: invalid operands to binary expression ('Fraction' and 'Fraction')
```

Nobody has told it what "equal" means for a `Fraction`, so it cannot evaluate the expression. You already know one workaround, a named helper function:

```cpp
bool AreEqual(const Fraction& lhs, const Fraction& rhs) {
  return lhs.GetNumerator() * rhs.GetDenominator() ==
         rhs.GetNumerator() * lhs.GetDenominator();
}
```

`AreEqual(f1, f2)` gives the right answer, but you are stuck with call syntax, and the standard library cannot use your function. `std::sort`, `std::set`, and `std::map` order their contents with `<`. They look for an operator, not for a function whose name you happened to choose.

**Operator overloading** closes the gap. Name the function `operator==` instead of `AreEqual`, and the compiler treats it as the meaning of `==` for those types. An overloaded operator is not new machinery. It is a non-member function with a name the compiler knows to look for.

## Defining an operator

Start with a type whose data is public, so there is nothing to work around. A `Point` has two coordinates:

```cpp
struct Point {
  int x;
  int y;
};

bool operator==(const Point& lhs, const Point& rhs) {
  return lhs.x == rhs.x && lhs.y == rhs.y;
}
```

The pieces are the ones every function has:

- `bool` is the return type, because an equality test is true or false.
- `operator==` is the name: the keyword `operator` followed by the symbol.
- `(const Point& lhs, const Point& rhs)` is the parameter list, one parameter per operand. The names stand for "left-hand side" and "right-hand side". They are a convention, not a rule.
- The body decides what equality means for this type: both coordinates must match.

Both parameters are `const` references. A reference avoids copying, and `const` promises the operator will not change its operands. It also lets the operator accept temporaries and `const` objects, which a plain `Point&` would reject.

Each operator is its own function. Writing `operator==` does not give you `operator<` or `operator+`. The one exception is `!=`: since C++20, if no `operator!=` exists, the compiler rewrites `a != b` as `!(a == b)`, so a type with `operator==` gets `!=` for free. Code written before C++20, and many exercises, still define `operator!=` by hand. Doing so is good practice in building one operator out of another so that the two can never disagree:

```cpp
#include <iostream>

struct Point {
  int x;
  int y;
};

bool operator==(const Point& lhs, const Point& rhs) {
  return lhs.x == rhs.x && lhs.y == rhs.y;
}

bool operator!=(const Point& lhs, const Point& rhs) {
  return !(lhs == rhs);
}

int main() {
  Point p1 = {1, 2};
  Point p2 = {1, 2};
  Point p3 = {3, 4};

  std::cout << std::boolalpha;
  std::cout << "p1 == p2: " << (p1 == p2) << "\n";
  std::cout << "p1 == p3: " << (p1 == p3) << "\n";
  std::cout << "p1 != p3: " << (p1 != p3) << "\n";
  return 0;
}
```

```output
p1 == p2: true
p1 == p3: false
p1 != p3: true
```

`std::boolalpha` makes `std::cout` print `true` and `false` instead of `1` and `0`. The parentheses around each comparison are required, because `<<` binds more tightly than `==`.

!!! warning "Common mistake: an operator that calls itself"
    Inside `operator==(const Point&, const Point&)`, writing `lhs == rhs` calls `operator==(const Point&, const Point&)` again, which does the same thing again, forever:

    ```cpp
    bool operator==(const Point& lhs, const Point& rhs) {
      return lhs == rhs;   // infinite recursion
    }
    ```

    Compare the individual members instead (`lhs.x == rhs.x`). Those are `int`s, and `==` on `int`s is built in.

## How the compiler reads operators

When the compiler meets `p1 == p2`, it turns the expression into a function call. These two lines mean exactly the same thing:

```cpp
#include <iostream>

struct Point {
  int x;
  int y;
};

bool operator==(const Point& lhs, const Point& rhs) {
  return lhs.x == rhs.x && lhs.y == rhs.y;
}

int main() {
  Point p1 = {1, 2};
  Point p2 = {1, 2};

  std::cout << std::boolalpha;
  std::cout << (p1 == p2) << "\n";           // operator syntax
  std::cout << operator==(p1, p2) << "\n";   // function-call syntax
  return 0;
}
```

```output
true
true
```

Nobody writes the second form in real code, but it shows what the compiler does. The left operand initializes the first parameter and the right operand initializes the second:

| Expression | Becomes |
| --- | --- |
| `a == b` | `operator==(a, b)` |
| `a + b` | `operator+(a, b)` |
| `a < b` | `operator<(a, b)` |
| `-a` | `operator-(a)` |

That is why parameter order matters for operators like `-`, where `a - b` and `b - a` give different answers. The compiler chooses among all functions named `operator==` by the types of the arguments, exactly as it does for any overloaded function. Your `Point` version is selected only for two `Point`s.

## Operators on classes

`Point` was a struct, so `lhs.x` was legal. With a class, the data members are private, and a non-member function, whether it is called `AreEqual` or `operator==`, cannot touch them:

```cpp bad
bool operator==(const Fraction& lhs, const Fraction& rhs) {
  return lhs.numerator_ * rhs.denominator_ ==     // error
         rhs.numerator_ * lhs.denominator_;
}
```

```text
error: 'numerator_' is a private member of 'Fraction'
```

The fix is the one you already use for every non-member helper: go through the public interface. `Fraction` provides `GetNumerator()` and `GetDenominator()`, so the operator uses them. This keeps encapsulation intact. The operator works with the class the way any outside code does.

What should equality mean for fractions? 1/2 and 2/4 are different pairs of numbers but the same value, so compare values. The fractions a/b and c/d are equal exactly when a × d equals c × b, which avoids converting to floating point:

```cpp
bool operator==(const Fraction& lhs, const Fraction& rhs) {
  return lhs.GetNumerator() * rhs.GetDenominator() ==
         rhs.GetNumerator() * lhs.GetDenominator();
}
```

For 1/2 and 2/4 that is 1 × 4 == 2 × 2, which is true. You could have chosen otherwise, for example requiring identical numerators and denominators. The operator is yours to define, and it should match what "equal" means for your type.

!!! tip "You may see `friend` elsewhere"
    C++ has a `friend` declaration that lets a class grant a non-member function access to its private members. You do not need it here. Operators built on the public interface keep working if you later change how the class stores its data, because only the getters have to change.

## Comparison and arithmetic

Ordering follows the same pattern. The fraction a/b is less than c/d when a × d is less than c × b, provided the denominators are positive. Only the comparison in the body changes:

```cpp
bool operator<(const Fraction& lhs, const Fraction& rhs) {
  return lhs.GetNumerator() * rhs.GetDenominator() <
         rhs.GetNumerator() * lhs.GetDenominator();
}
```

The other three ordering operators can be built from `<` so that they all agree:

```cpp
bool operator>(const Fraction& lhs, const Fraction& rhs) { return rhs < lhs; }
bool operator<=(const Fraction& lhs, const Fraction& rhs) { return !(rhs < lhs); }
bool operator>=(const Fraction& lhs, const Fraction& rhs) { return !(lhs < rhs); }
```

Not every operator returns a `bool`. Adding fractions produces a new fraction, using a/b + c/d = (a × d + c × b) / (b × d):

```cpp
Fraction operator+(const Fraction& lhs, const Fraction& rhs) {
  int numerator = lhs.GetNumerator() * rhs.GetDenominator() +
                  rhs.GetNumerator() * lhs.GetDenominator();
  int denominator = lhs.GetDenominator() * rhs.GetDenominator();
  return Fraction(numerator, denominator);
}
```

The return type is `Fraction`, not `Fraction&`. The function builds a brand-new object with the constructor and returns it by value. Neither operand changes, and a reference to a local variable would dangle anyway. Because `+` returns a `Fraction`, expressions chain naturally: `a + b + c` is `operator+(operator+(a, b), c)`.

Here is everything together. The `Print` helper writes a fraction through its getters, since printing with `<<` is itself an overloaded operator, which the next lesson covers:

```cpp
#include <algorithm>
#include <iostream>
#include <vector>

class Fraction {
 public:
  Fraction(int numerator, int denominator) {
    numerator_ = numerator;
    denominator_ = denominator;
  }
  int GetNumerator() const { return numerator_; }
  int GetDenominator() const { return denominator_; }

 private:
  int numerator_;
  int denominator_;
};

bool operator==(const Fraction& lhs, const Fraction& rhs) {
  return lhs.GetNumerator() * rhs.GetDenominator() ==
         rhs.GetNumerator() * lhs.GetDenominator();
}

bool operator<(const Fraction& lhs, const Fraction& rhs) {
  return lhs.GetNumerator() * rhs.GetDenominator() <
         rhs.GetNumerator() * lhs.GetDenominator();
}

Fraction operator+(const Fraction& lhs, const Fraction& rhs) {
  int numerator = lhs.GetNumerator() * rhs.GetDenominator() +
                  rhs.GetNumerator() * lhs.GetDenominator();
  int denominator = lhs.GetDenominator() * rhs.GetDenominator();
  return Fraction(numerator, denominator);
}

void Print(const Fraction& f) {
  std::cout << f.GetNumerator() << "/" << f.GetDenominator() << "\n";
}

int main() {
  Fraction a(1, 4);
  Fraction b(1, 2);
  Fraction c = a + b;

  std::cout << "a + b = ";
  Print(c);
  std::cout << "a is still ";
  Print(a);
  std::cout << "b is still ";
  Print(b);

  std::cout << std::boolalpha;
  std::cout << "a + b == 3/4: " << (c == Fraction(3, 4)) << "\n";
  std::cout << "a < b: " << (a < b) << "\n";
  std::cout << "b < a: " << (b < a) << "\n";

  std::vector<Fraction> fractions = {Fraction(3, 4), Fraction(1, 2), Fraction(7, 8)};
  std::sort(fractions.begin(), fractions.end());
  for (const Fraction& f : fractions) {
    Print(f);
  }
  return 0;
}
```

```output
a + b = 6/8
a is still 1/4
b is still 1/2
a + b == 3/4: true
a < b: true
b < a: false
1/2
3/4
7/8
```

The sum is `6/8` because the constructor stores what it is given and `operator+` never reduces. That is why `==` compares values and not fields: `6/8 == 3/4` is true. Defining `<` is what lets `std::sort` put a `std::vector<Fraction>` in order.

!!! tip "`std::sort` needs only `<`"
    `std::sort`, `std::set`, and `std::map` use only `operator<`. `std::ranges::sort` is pickier: it requires the type to support all six comparison operators, so with only `<` defined it fails to compile with a long error. Define `==` and the four ordering operators as shown above, and it works.

Two limits to keep in mind. The cross-multiplying `operator<` is only right when denominators are positive. And `int` arithmetic can overflow if the numerators and denominators are large, so these operators suit small values.

## Unary and binary forms

Every operator so far took two operands. The `-` in `5 - 3` is a **binary operator**, with two operands. The `-` in `-5` is a **unary operator**, with one. For overloaded operators the parameter count says which one you are defining: one parameter is unary, two is binary. The symbols `-`, `+`, `*`, and `&` can all be either, so you can overload one form or both.

```cpp
#include <iostream>

struct Point {
  int x;
  int y;
};

Point operator-(const Point& p) {
  return Point{-p.x, -p.y};
}

Point operator-(const Point& lhs, const Point& rhs) {
  return Point{lhs.x - rhs.x, lhs.y - rhs.y};
}

void Print(const Point& p) {
  std::cout << "(" << p.x << ", " << p.y << ")\n";
}

int main() {
  Point a = {5, 2};
  Point b = {1, 4};

  Print(-a);
  Print(a - b);
  Print(b - a);
  return 0;
}
```

```output
(-5, -2)
(4, -2)
(-4, 2)
```

Both functions are named `operator-`, and they are different overloads. `-a` has one operand, so it calls the one-parameter version. `a - b` has two, so it calls the two-parameter version. The last two lines show the left-to-right mapping: `a - b` and `b - a` give opposite answers because `lhs` is always the left operand.

For `Fraction` the unary form negates the numerator:

```cpp
Fraction operator-(const Fraction& f) {
  return Fraction(-f.GetNumerator(), f.GetDenominator());
}
```

## Rules for overloading

C++ restricts what you may overload:

1. **At least one parameter must be a user-defined type.** You cannot change what an operator means for built-in types.
2. **Only existing operators can be overloaded.** You cannot invent `**` or `<>`. A few operators (`.`, `::`, `?:`, `sizeof`) cannot be overloaded at all.
3. **The number of operands is fixed.** A binary operator stays binary and a unary one stays unary.
4. **Precedence and associativity do not change.** `a + b * c` multiplies first for any types, no matter what your functions do.

The first rule is the one that rejects code. Defining your own `+` for two `int`s does not compile:

```cpp bad
int operator+(int a, int b) {   // error
  return a - b;
}
```

```text
error: overloaded 'operator+' must have at least one parameter of class or enumeration type
```

A fifth rule is advice, not law: overload an operator only when its usual meaning has a natural reading for your type. `+` on fractions, points, or amounts of money is clear. A `+` that subtracts, or an `==` that ignores half the fields, will mislead everyone who reads the code, including you.

## Why non-member functions

Every operator in this lesson is a non-member function, and that is deliberate. They are **symmetric**: neither operand is changed, and neither plays a special role. `==` returns a `bool`, `+` and binary `-` return a new object, and unary `-` returns a new object. They are ordinary helper functions that read one or two objects through the public interface and belong to neither more than the other.

Non-members also have a practical advantage: the left operand does not have to be your class. A member function always works on its own object, so `p * 3` could be a member, but `3 * p` could not, because the left operand is an `int` and an `int` has no member functions. As non-members, you write one overload for each order:

```cpp
#include <iostream>

struct Point {
  int x;
  int y;
};

Point operator*(const Point& p, int k) {
  return Point{p.x * k, p.y * k};
}

Point operator*(int k, const Point& p) {
  return p * k;
}

void Print(const Point& p) {
  std::cout << "(" << p.x << ", " << p.y << ")\n";
}

int main() {
  Point p = {2, -3};

  Print(p * 3);
  Print(3 * p);
  return 0;
}
```

```output
(6, -9)
(6, -9)
```

The two functions differ in their parameter types, just like any overloaded functions. The second one calls the first, so the arithmetic lives in one place. If you delete the second, `p * 3` still compiles but `3 * p` fails with the same "invalid operands" error you saw at the start.

Not every operator is symmetric. `a += b` changes `a` and leaves `b` alone, and `++a` changes `a`. For those, the object being modified has a special role, and the next lesson shows why they belong inside the class.

## Recap

- Without an overload, `==`, `<`, `+`, and the rest do not compile for your own types. An **overloaded operator** is a function named `operator` followed by the symbol, such as `operator==`.
- The compiler turns `a == b` into `operator==(a, b)`. The left operand initializes the first parameter and the right operand the second.
- Each operator is a separate function. Build related ones from each other (`!=` from `==`, `>` from `<`) so they stay consistent. Since C++20 the compiler can rewrite `!=` from `==` itself.
- Take operands by `const` reference. Return a `bool` for comparisons and a new object, by value, for arithmetic. Neither operand changes.
- A non-member operator cannot see private data. Use the class's getters, which preserves encapsulation.
- One parameter makes a unary operator; two make a binary one. `-` can be both, as two separate overloads.
- At least one parameter must be a user-defined type, only existing operators can be overloaded, and precedence and associativity stay as they are.
- Symmetric operators belong outside the class. As non-members they also allow a non-class type on the left, as in `3 * p`.
- `std::sort`, `std::set`, and `std::map` use `operator<`. Never write `lhs == rhs` inside `operator==` for the same type.
