---
summary: Operators that modify an object, such as +=, ++, and [], belong inside the class as member functions, while << must stay outside it so the stream can be its left operand.
---

## Operators that modify

Every operator in the last lesson was a non-member function, and every one of them left its operands alone: `==` returned a `bool`, `+` and `-` returned a new object. Now consider `+=`:

```cpp
Fraction a(1, 4);
Fraction b(1, 2);

a += b;   // a should change; b should not
```

This expression is not symmetric. `a` and `b` play different roles, because `a` is the one being modified. The same is true of `++a`, `--a`, and `a[i] = x`. For these operators one particular object is the target, and the natural home for the operator is inside that object's class, as a **member function**.

You could still write `+=` as a non-member, `Fraction& operator+=(Fraction& lhs, const Fraction& rhs)`, and the language would accept it. But `Fraction` only offers getters, so a non-member has no way to store the new numerator. A member function can read and write the private data directly, and its place inside the class declaration tells every reader that this operator changes the object it belongs to.

This lesson covers compound assignment, increment and decrement, subscripting, and the one operator that looks like a candidate for membership but cannot be one: stream insertion with `<<`.

## The implicit this parameter

When you call an ordinary member function, the object before the dot is passed along invisibly. Inside the function that object is reached through the pointer `this`, and a bare name like `numerator_` means `this->numerator_`. Member operators work the same way. The object on the **left** of the operator is the invoking object:

```cpp
a += b          // operator syntax
a.operator+=(b) // the same thing, written as a member function call
```

Here `a` arrives through `this`, and `b` is the one explicit argument. So a member operator has **one fewer explicit parameter** than the non-member version of the same operator:

| Operator form | Non-member parameters | Member parameters |
| --- | --- | --- |
| Binary, such as `a += b` | 2: `(lhs, rhs)` | 1: `(rhs)`, and the left operand is `*this` |
| Unary, such as `-a` or `++a` | 1: `(operand)` | 0, and the operand is `*this` |

In declaration form, the difference looks like this:

```cpp
// Non-member: two explicit parameters.
Fraction& operator+=(Fraction& lhs, const Fraction& rhs);

// Member: one explicit parameter; the invoking object is implicit.
Fraction& Fraction::operator+=(const Fraction& rhs);
```

Do not copy the non-member parameter list into a member. A member `operator+=` declared with two explicit parameters is rejected, because together with the implicit left operand it would have three operands: `error: overloaded 'operator+=' must be a binary operator (has 3 parameters)`.

## Compound assignment

Declare the operator inside the class like any other member function and define it with the `Fraction::` prefix:

```cpp
Fraction& Fraction::operator+=(const Fraction& rhs) {
  numerator_ = numerator_ * rhs.denominator_ + rhs.numerator_ * denominator_;
  denominator_ = denominator_ * rhs.denominator_;
  return *this;
}
```

Two details are worth a careful look.

**Access to the other object's private data.** The function reads `rhs.numerator_` and `rhs.denominator_` directly, with no getters. Access control in C++ applies per class, not per object. A member function of `Fraction` may touch the private members of any `Fraction`, not only the one it was called on. The non-member `operator+` from the last lesson had to use `GetNumerator()` instead, and that is the practical difference between member and non-member.

**Returning `*this`.** The function ends with `return *this;` and its return type is `Fraction&`. Since `this` is a pointer to the invoking object, `*this` is the object itself, and returning it by reference hands the caller the same object, not a copy. This makes `+=` usable inside a larger expression, and you have been relying on the same idea already: `std::cout << "x = " << x` works because each `<<` returns a reference to the stream, which becomes the left operand of the next `<<`.

```cpp
#include <iostream>

class Fraction {
 public:
  Fraction(int numerator, int denominator) {
    numerator_ = numerator;
    denominator_ = denominator;
  }
  int GetNumerator() const { return numerator_; }
  int GetDenominator() const { return denominator_; }

  Fraction& operator+=(const Fraction& rhs);

 private:
  int numerator_;
  int denominator_;
};

Fraction& Fraction::operator+=(const Fraction& rhs) {
  numerator_ = numerator_ * rhs.denominator_ + rhs.numerator_ * denominator_;
  denominator_ = denominator_ * rhs.denominator_;
  return *this;
}

void Print(const Fraction& f) {
  std::cout << f.GetNumerator() << "/" << f.GetDenominator() << "\n";
}

int main() {
  Fraction a(1, 4);
  Fraction b(1, 2);
  a += b;
  std::cout << "a = ";
  Print(a);
  std::cout << "b = ";
  Print(b);

  Fraction a2(1, 4);
  a2.operator+=(b);   // exactly what "a2 += b" means
  std::cout << "a2 = ";
  Print(a2);

  Fraction x(1, 4);
  Fraction y(1, 4);
  Fraction z(1, 4);
  x += y += z;        // x.operator+=(y.operator+=(z))
  std::cout << "x = ";
  Print(x);
  std::cout << "y = ";
  Print(y);
  return 0;
}
```

```output
a = 6/8
b = 1/2
a2 = 6/8
x = 48/64
y = 8/16
```

`a` becomes `6/8` and `b` is untouched. The explicit call `a2.operator+=(b)` gives the same result as `a2 += b`, because the second is just a nicer spelling of the first. In the chain, `+=` groups from the right, so `y += z` runs first. It changes `y` to `8/16` and returns a reference to `y`, and that reference is the argument of `x += (...)`. Then `x` becomes 1/4 + 8/16, which is `48/64`, or 3/4. If `operator+=` returned `void`, there would be nothing to pass to the outer call, and the chain would not compile.

!!! warning "Common mistake: returning a copy instead of a reference"
    Return type `Fraction` (without `&`) still compiles, but every chained use then modifies a temporary copy:

    ```cpp
    #include <iostream>

    struct Score {
      int total;

      Score& operator+=(int n) {
        total += n;
        return *this;   // the object itself
      }

      Score operator-=(int n) {
        total -= n;
        return *this;   // a copy of the object: a bug
      }
    };

    int main() {
      Score s = {10};
      (s += 5) += 5;
      std::cout << "s = " << s.total << "\n";

      Score t = {10};
      (t -= 5) -= 5;
      std::cout << "t = " << t.total << "\n";
      return 0;
    }
    ```

    ```output
    s = 20
    t = 5
    ```

    Both `s` and `t` should have changed by 10, as they would for plain `int`s. `s` did. In `t`, the second `-=` was applied to the copy returned by the first, so `t` lost only 5. Every compound assignment operator (`+=`, `-=`, `*=`, and the rest) should return `*this` by reference.

## Increment and decrement

For an `int i`, `++i` is the **prefix** form: it increments `i` and evaluates to the new value. `i++` is the **postfix** form: it increments `i` but evaluates to the old value. Your own types can support both, but there is a puzzle: both are spelled `operator++`. C++ settles it with a convention. The postfix version takes one extra parameter of type `int`. The value is never used; it exists only to give the two functions different signatures.

```cpp
Fraction& operator++();     // prefix: no extra parameter
Fraction operator++(int);   // postfix: dummy int parameter
```

For `Fraction`, "increment" will mean "add 1". Since 1 equals `denominator_/denominator_`, that means adding `denominator_` to `numerator_`: incrementing 3/4 gives 7/4.

The prefix version changes the object and returns a reference to it, like compound assignment. The postfix version must return the state from **before** the change, so it saves a copy, changes the object, and returns the copy:

```cpp
#include <iostream>

class Fraction {
 public:
  Fraction(int numerator, int denominator) {
    numerator_ = numerator;
    denominator_ = denominator;
  }
  int GetNumerator() const { return numerator_; }
  int GetDenominator() const { return denominator_; }

  Fraction& operator++();     // prefix
  Fraction operator++(int);   // postfix

 private:
  int numerator_;
  int denominator_;
};

Fraction& Fraction::operator++() {
  numerator_ += denominator_;
  return *this;
}

Fraction Fraction::operator++(int) {
  Fraction old = *this;        // save the current state
  numerator_ += denominator_;  // change the object
  return old;                  // hand back the saved state
}

void Print(const Fraction& f) {
  std::cout << f.GetNumerator() << "/" << f.GetDenominator() << "\n";
}

int main() {
  Fraction f(3, 4);

  Fraction a = ++f;
  std::cout << "a = ";
  Print(a);
  std::cout << "f = ";
  Print(f);

  Fraction b = f++;
  std::cout << "b = ";
  Print(b);
  std::cout << "f = ";
  Print(f);
  return 0;
}
```

```output
a = 7/4
f = 7/4
b = 7/4
f = 11/4
```

`++f` incremented first and then copied the new value 7/4 into `a`. `f++` copied the current value 7/4 into `b` and then incremented, leaving `f` at 11/4. The definition of the postfix version leaves its `int` parameter unnamed, which tells the compiler you know it is unused and avoids an "unused parameter" warning.

Decrement works the same way: `operator--()` takes no extra parameter and returns by reference, and `operator--(int)` takes the dummy `int` and returns by value.

!!! warning "Common mistake: returning the saved copy by reference"
    The postfix version must return by value. A local variable is destroyed when the function returns, so a reference to it dangles:

    ```cpp
    Fraction& Fraction::operator++(int) {   // wrong
      Fraction old = *this;
      numerator_ += denominator_;
      return old;   // reference to a variable that no longer exists
    }
    ```

    The compiler warns about this ("reference to stack memory associated with local variable returned"). Treat that warning as a bug.

Because the postfix form makes a copy, prefer `++x` over `x++` when you do not need the old value. For an `int` the difference is invisible, but for a bigger type the copy is wasted work.

## Subscript operator

The subscript operator `[]` is another operator that the language requires to be a member function. `board[1]` is always `board.operator[](1)`. It is most useful when it returns a **reference** to an element, because a reference lets the caller both read and write:

```cpp
board[1] = 25;       // writes through the returned reference
int x = board[1];    // reads
```

You normally provide two versions. A non-const object gets a version that returns `int&`; a `const` object gets one that returns `const int&`. Both are member functions with the same name and parameters, and they differ only in the trailing `const`, which is part of a member function's signature. The compiler calls the plain version on a non-const object and the `const` version on a `const` object (or through a `const` reference), so a read-only view of the object cannot be used to change it.

```cpp
#include <iostream>
#include <stdexcept>
#include <vector>

class Scoreboard {
 public:
  Scoreboard(const std::vector<int>& scores) { scores_ = scores; }

  int& operator[](int index) {
    CheckIndex(index);
    return scores_[index];
  }

  const int& operator[](int index) const {
    CheckIndex(index);
    return scores_[index];
  }

 private:
  void CheckIndex(int index) const {
    if (index < 0 || index >= static_cast<int>(scores_.size())) {
      throw std::out_of_range("index out of range");
    }
  }

  std::vector<int> scores_;
};

int main() {
  Scoreboard board({10, 20, 30});

  board[1] = 25;
  std::cout << board[0] << " " << board[1] << " " << board[2] << "\n";

  const Scoreboard& view = board;
  std::cout << view[1] << "\n";

  try {
    std::cout << board[3] << "\n";
  } catch (const std::out_of_range& e) {
    std::cout << "caught: " << e.what() << "\n";
  }
  return 0;
}
```

```output
10 25 30
25
caught: index out of range
```

Both overloads check the index first and throw `std::out_of_range` instead of letting `std::vector` read outside its storage. `board[1] = 25` calls the non-const version and writes through the reference. `view[1]` calls the `const` version, which returns a `const int&`, so reading works and writing is refused:

```cpp bad
const Scoreboard& view = board;
view[1] = 99;   // error: cannot assign to return value because function 'operator[]' returns a const value
```

## Stream insertion

You will want almost every class to work with `std::cout`:

```cpp
Fraction f(3, 4);
std::cout << f;   // we want this to print 3/4
```

You might expect `operator<<` to be a member of `Fraction`, like the operators above. It cannot be. A member operator's left operand is the invoking object, so a member `Fraction::operator<<` would have to be called as `f << std::cout`, which is backwards. Here the left operand is `std::cout`, an `std::ostream`. Making the operator a member of `std::ostream` instead would mean editing the standard library. The fix is to make it a non-member, where the parameters can be in whatever order you need:

```cpp
std::ostream& operator<<(std::ostream& os, const Fraction& f) {
  os << f.GetNumerator() << "/" << f.GetDenominator();
  return os;
}
```

The stream is the first parameter and is taken by non-const reference: streams cannot be copied, and inserting into a stream changes it. The `Fraction` is the second parameter, by `const` reference. Because this is a non-member, it reads the data through the getters. The body inserts whatever text you choose, and it returns the stream so a chain can continue: `std::cout << a << " + " << b` runs `std::cout << a`, which returns `std::cout`, which becomes the left operand of the next `<<`.

Keep the output to the object itself and do not print a newline, so the caller decides what comes before and after it.

```cpp
#include <iostream>

class Fraction {
 public:
  Fraction(int numerator, int denominator) {
    numerator_ = numerator;
    denominator_ = denominator;
  }
  int GetNumerator() const { return numerator_; }
  int GetDenominator() const { return denominator_; }

  Fraction& operator+=(const Fraction& rhs) {
    numerator_ = numerator_ * rhs.denominator_ + rhs.numerator_ * denominator_;
    denominator_ = denominator_ * rhs.denominator_;
    return *this;
  }

 private:
  int numerator_;
  int denominator_;
};

Fraction operator+(Fraction lhs, const Fraction& rhs) {
  lhs += rhs;
  return lhs;
}

std::ostream& operator<<(std::ostream& os, const Fraction& f) {
  os << f.GetNumerator() << "/" << f.GetDenominator();
  return os;
}

int main() {
  Fraction a(1, 2);
  Fraction b(3, 4);

  std::cout << a << " + " << b << " = " << a + b << "\n";
  std::cout << "a is still " << a << "\n";
  std::cout << "a += b gives " << (a += b) << "\n";
  std::cout << "a is now " << a << "\n";
  return 0;
}
```

```output
1/2 + 3/4 = 10/8
a is still 1/2
a += b gives 10/8
a is now 10/8
```

This program also shows the two lessons working together. The member `+=` changes `a`. The non-member `+` is written in terms of it: its first parameter is taken **by value**, so `lhs` is a private copy that `+=` can modify freely, and the caller's `a` stays unchanged. And because `+=` returns a reference to the object, `(a += b)` can be printed directly.

!!! warning "Common mistake: breaking the chain"
    If `operator<<` returns `void` (or forgets to return `os`), the first `<<` works and the second has nothing to attach to:

    ```cpp bad
    void operator<<(std::ostream& os, const Fraction& f) {
      os << f.GetNumerator() << "/" << f.GetDenominator();
    }

    // std::cout << a << " and " << b;   // error
    ```

    ```text
    error: invalid operands to binary expression ('void' and 'const char[6]')
    ```

    Making it a member by mistake fails differently. With `std::ostream& operator<<(std::ostream& os) const` inside `Fraction`, the call `std::cout << f` does not compile, and only the backwards `f << std::cout` does.

## Member or non-member

The central question is whether the operator modifies one of its operands. These guidelines cover nearly every case:

| Situation | Define it as | Examples |
| --- | --- | --- |
| The language requires it | Member | `=`, `[]`, `()`, `->` |
| It modifies its left operand | Member | `+=`, `-=`, `*=`, `++`, `--` |
| It is symmetric: no operand changes | Non-member | `==`, `!=`, `<`, `+`, `-` |
| The left operand is not your class | Non-member | `<<` with a stream on the left, `3 * p` |

The first row needs one note. Assignment `=` is one of the operators that must be a member, and you will meet it later in the course, when classes manage memory themselves. For now the compiler provides a working `=` for the classes you write. A final remark for later: C++20 adds a three-way comparison operator `<=>`, which can generate all the relational operators from one function. It is the subject of a subsequent lesson.

## Recap

- A **member** operator receives its left operand through `this`, so it has one fewer explicit parameter than the non-member form. `a += b` is `a.operator+=(b)`.
- A member function can access the private members of any object of its class, including the right-hand operand, so `+=` can read `rhs.numerator_` directly.
- Compound assignment operators change `*this` and **return `*this` by reference**, so that `a += b += c` and `(a += b) += c` work and modify the right object.
- Prefix `++` and `--` take no extra parameter and return a reference to the changed object. Postfix versions take an unused `int` parameter and return the **old value by value**.
- Never return a reference to a local variable. Prefer prefix increment when the old value is not needed.
- `operator[]` must be a member. Return a reference so the caller can write, and provide both a non-const and a `const` overload. Check the index and throw `std::out_of_range`.
- `operator<<` cannot be a member, because its left operand is the stream. Write it as a non-member taking `std::ostream&` and `const T&`, use getters, and return the stream.
- Operators that must be members: `=`, `[]`, `()`, `->`. Operators that modify the left operand should be members. Symmetric operators and operators with a non-class left operand should be non-members.
- A non-member `+` is easy to write in terms of `+=`: copy the left operand, apply `+=`, return the copy.
