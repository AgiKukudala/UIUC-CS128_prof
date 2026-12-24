---
summary: Constructors, initializer lists, and in-class initializers build objects in a valid state; careful public and private design, private helpers, and non-member helpers keep a class small and safe.
---

## Why constructors exist

Last lesson's classes started life through the compiler's default construction: every object began in the same state, set by default member initializers such as `int target_ = 20;`. That is enough for a thermostat, but it breaks down quickly:

- **The caller wants to choose the starting state.** To start a `Thermostat` at 25 you would create it at 20 and then call `SetTarget(25)`. For a moment the object exists in a state nobody asked for.
- **Some classes have no sensible default.** A `Rectangle` needs a width and a height, and there is no meaningful "default" for either. A rectangle that exists before it has dimensions is an object that already violates its invariant.

A **constructor** solves both. It is a member function that runs automatically at the moment an object is created, receives the caller's arguments, and has one job: leave the new object in a valid state. If the constructor cannot do that, it throws, and no object comes into existence.

## Writing constructors

A constructor has the same name as its class and **no return type**, not even `void`. It can take parameters, and a class can have several constructors with different parameter lists (overloading, as with ordinary functions).

```cpp
#include <iostream>

class Rectangle {
 public:
  Rectangle(int width, int height) : width_(width), height_(height) {}

  int GetWidth() const { return width_; }
  int GetHeight() const { return height_; }
  int Area() const { return width_ * height_; }

 private:
  int width_;
  int height_;
};

int main() {
  Rectangle a(3, 4);    // parentheses
  Rectangle b{5, 2};    // braces work too
  std::cout << a.Area() << " " << b.Area() << "\n";
  return 0;
}
```

```output
12 10
```

You pass the constructor's arguments when you declare the object: `Rectangle a(3, 4);` or `Rectangle b{5, 2};`. The part after the colon in the constructor is an initializer list, explained in the next section.

A **default constructor** is any constructor that can be called with no arguments. The compiler writes one for you only if your class declares **no** constructors at all. The moment you write any constructor, the free default one disappears:

```cpp bad
Rectangle r;   // error: no matching constructor for initialization of 'Rectangle'
```

If you still want objects with no arguments, ask for it. You can write a constructor with an empty parameter list, or write `Rectangle() = default;` to tell the compiler to generate the standard one. The `= default` form is most useful together with the default member initializers covered below.

!!! warning "Common mistake: parentheses with no arguments"
    To use the default constructor, write the declaration with nothing after the name:

    ```cpp bad
    Rectangle r();     // declares a FUNCTION named r that returns a Rectangle
    r.Area();          // error: base of member reference is a function
    ```

    The compiler reads `Rectangle r();` as a function declaration. Write `Rectangle r;` or `Rectangle r{};`.

### Constructors validate

A class with invariants must establish them in every constructor. The check goes in the constructor body, and the failure is an exception:

```cpp
#include <iostream>
#include <stdexcept>

class Rectangle {
 public:
  Rectangle(int width, int height) : width_(width), height_(height) {
    if (width <= 0 || height <= 0) {
      throw std::invalid_argument("dimensions must be positive");
    }
  }

  int Area() const { return width_ * height_; }

 private:
  int width_;
  int height_;
};

int main() {
  Rectangle ok(3, 4);
  std::cout << "area = " << ok.Area() << "\n";

  try {
    Rectangle bad(0, 5);
    std::cout << "unreachable\n";
  } catch (const std::invalid_argument& e) {
    std::cout << "error: " << e.what() << "\n";
  }
  return 0;
}
```

```output
area = 12
error: dimensions must be positive
```

When a constructor throws, the object is never created, so no invalid `Rectangle` can ever be observed. Together with validating mutators from the last lesson, this means the invariant holds from the first instant of an object's life to the last.

!!! tip "Mark one-argument constructors `explicit`"
    A constructor that takes a single argument also acts as an automatic conversion. Given `Volume(int level)`, a function taking a `Volume` accepts a bare `7`, and an `int` silently becomes a `Volume`. Writing `explicit Volume(int level);` turns that conversion off, so objects are only built when you say so. Make this a habit for every constructor that can be called with one argument.

## Initializer lists

The part after the colon is the **member initializer list**:

```cpp
Rectangle(int width, int height) : width_(width), height_(height) {}
```

It names each data member and the value it is **initialized** with. This is different from assigning in the body, and the difference matters. Every data member is initialized *before* the constructor body begins. If you leave a member out of the list, it is default-initialized (a `std::string` becomes empty, an `int` is left with garbage), and any assignment in the body then overwrites it. For a `std::string` or `std::vector` that is wasted work. For some members it is impossible:

```cpp bad
class Badge {
 public:
  explicit Badge(int id) { id_ = id; }   // error: must explicitly initialize the const member 'id_'

 private:
  const int id_;   // fixed for the life of the object
};
```

A `const` member, a reference member, and a member whose type has no default constructor cannot be assigned in the body. They must be given a value by the initializer list (or by a default member initializer, covered next). Written correctly, the constructor is `explicit Badge(int id) : id_(id) {}`. Inside the parentheses `id` is the parameter, and `id_` outside them is the member, so the two never clash.

!!! warning "Common mistake: assuming the list controls the order"
    Members are initialized in the order they are **declared in the class**, not the order you list them. Listing them differently is almost always a bug waiting to happen. With `-Wall`, clang reports it:

    ```cpp
    class Pair {
     public:
      Pair(int a, int b) : b_(b), a_(a) {}   // warning: field 'b_' will be initialized after field 'a_'

     private:
      int a_;   // initialized first
      int b_;
    };
    ```

    The danger is a member whose initial value is computed from another. In `Segment(int start, int length) : end_(start_ + length), start_(start)` with `end_` declared before `start_`, `end_` is computed from `start_` before `start_` has a value. Write the list in declaration order, and keep your constructors' warnings enabled and fixed.

## Default member initializers

C++11 lets you write a starting value right where a data member is declared. This is a **default member initializer** (also called an in-class initializer):

```cpp
#include <iostream>
#include <string>

class Server {
 public:
  Server() = default;
  explicit Server(int port) : port_(port) {}
  Server(const std::string& name, int port) : name_(name), port_(port) {}

  void Print() const {
    std::cout << name_ << ":" << port_ << " max=" << max_connections_ << "\n";
  }

 private:
  std::string name_ = "unnamed";
  int port_ = 8080;
  int max_connections_ = 100;
};

int main() {
  Server a;
  Server b(9000);
  Server c("files", 2121);
  a.Print();
  b.Print();
  c.Print();
  return 0;
}
```

```output
unnamed:8080 max=100
unnamed:9000 max=100
files:2121 max=100
```

Each constructor decides every member by a simple rule:

1. If the member is in the constructor's initializer list, that value is used.
2. Otherwise, if it has a default member initializer, that value is used.
3. Otherwise a class-type member is default-constructed, and a built-in-type member is left uninitialized.

So each constructor mentions only the members it changes. `Server(int port)` names `port_` and inherits the other two defaults; the default `max_connections_` of 100 appears exactly once in the file. Without in-class initializers, all three constructors would repeat all three values, and changing one default would mean editing every constructor. `Server() = default;` asks for the compiler-generated default constructor, which here applies the three in-class values.

## Destructors in brief

A **destructor** is the opposite of a constructor: a member function named `~ClassName()`, with no parameters and no return type, that runs automatically when an object's lifetime ends. For a local variable that is the end of its scope, and when several locals end together, they are destroyed in the **reverse** of the order they were created:

```cpp
#include <iostream>
#include <string>

class Tracer {
 public:
  explicit Tracer(const std::string& name) : name_(name) {
    std::cout << "construct " << name_ << "\n";
  }
  ~Tracer() { std::cout << "destroy " << name_ << "\n"; }

 private:
  std::string name_;
};

int main() {
  Tracer a("a");
  {
    Tracer b("b");
    std::cout << "inner scope ends\n";
  }
  Tracer c("c");
  std::cout << "main ends\n";
  return 0;
}
```

```output
construct a
construct b
inner scope ends
destroy b
construct c
main ends
destroy c
destroy a
```

You almost never need to write a destructor yet. The compiler-generated one destroys each member in turn, and members like `std::string`, `std::vector`, and `std::map` clean up after themselves. You only write your own when a class directly owns a resource it must give back, such as memory obtained with `new`. That topic comes later, along with the rules about copying such objects. Until then, if your members are ordinary values and standard containers, leave the destructor out.

## Public versus private

The access rule for a class is short: **data members are private; the public part is the smallest set of operations that callers need.** The hidden part is free to change. Consider a `Duration`:

```cpp
#include <iostream>
#include <stdexcept>

class Duration {
 public:
  explicit Duration(int seconds) : seconds_(seconds) {
    if (seconds < 0) {
      throw std::invalid_argument("negative duration");
    }
  }

  int GetMinutes() const { return seconds_ / 60; }
  int GetLeftoverSeconds() const { return seconds_ % 60; }

 private:
  int seconds_;
};

int main() {
  Duration d(135);
  std::cout << d.GetMinutes() << " min " << d.GetLeftoverSeconds() << " s\n";
  return 0;
}
```

```output
2 min 15 s
```

Suppose you later need millisecond precision. You change only the private part:

```cpp
class Duration {
 public:
  explicit Duration(int seconds) : millis_(seconds * 1000LL) {
    if (seconds < 0) {
      throw std::invalid_argument("negative duration");
    }
  }

  int GetMinutes() const { return static_cast<int>(millis_ / 60000); }
  int GetLeftoverSeconds() const { return static_cast<int>(millis_ / 1000 % 60); }

 private:
  long long millis_;
};
```

The `main` above compiles unchanged and prints the same line. Had `seconds_` been a public field, every line of code that touched it would have had to change. Callers depend on the interface; the interface is a promise; everything private is yours to rewrite.

Private is a compile-time rule, not a security feature. It stops *accidental* misuse by other code in your program, which is exactly the bug that invariants need protection from.

## Designing an interface

The public interface is the part of your class that you cannot change without breaking other code, so design it deliberately. These practices keep an interface small and hard to misuse:

- **Keep it minimal.** Every public function is a promise to maintain. Add one when a caller needs it, not because a field exists.
- **Name operations after intent.** `Deposit` and `Withdraw` say what is happening and can enforce the rules for each. `SetBalance` lets any caller write any number.
- **Establish invariants in constructors and preserve them everywhere.** Every public function must leave the object valid, including when it fails: validate first, change second.
- **Make every state reachable only through valid operations.** Do not require callers to call `Init()` after construction, or to remember to call a `Validate()` method.
- **Do not expose the representation.** Return values or `const` views, never non-const references to members.
- **Be `const`-correct and document failure.** Mark non-modifying functions `const`, and say in a comment which exceptions each function throws.

A `Wallet` that follows them:

```cpp
#include <iostream>
#include <stdexcept>

class Wallet {
 public:
  explicit Wallet(int cents) : cents_(cents) {
    if (cents < 0) {
      throw std::invalid_argument("negative balance");
    }
  }

  // Throws std::invalid_argument if cents <= 0.
  void Deposit(int cents) {
    if (cents <= 0) {
      throw std::invalid_argument("deposit must be positive");
    }
    cents_ += cents;
  }

  // Throws std::invalid_argument if cents <= 0, std::runtime_error if the
  // balance is too small. The balance is unchanged when it throws.
  void Withdraw(int cents) {
    if (cents <= 0) {
      throw std::invalid_argument("withdrawal must be positive");
    }
    if (cents > cents_) {
      throw std::runtime_error("insufficient funds");
    }
    cents_ -= cents;
  }

  int GetCents() const { return cents_; }

 private:
  int cents_;
};

int main() {
  Wallet w(500);
  std::cout << "start: " << w.GetCents() << "\n";
  w.Deposit(250);
  std::cout << "after deposit: " << w.GetCents() << "\n";
  try {
    w.Withdraw(1000);
  } catch (const std::runtime_error& e) {
    std::cout << "rejected: " << e.what() << "\n";
  }
  std::cout << "final: " << w.GetCents() << "\n";
  return 0;
}
```

```output
start: 500
after deposit: 750
rejected: insufficient funds
final: 750
```

The invariant `cents_ >= 0` is established by the constructor and cannot be broken by anything the public interface allows. Here is the same advice as a comparison:

| Instead of | Prefer | Because |
| --- | --- | --- |
| `void SetBalance(int)` | `Deposit` and `Withdraw` | each operation enforces its own rule |
| `std::vector<int>& GetItems()` | `GetItem(i) const` and `GetNumItems() const` | callers cannot modify or depend on the vector |
| `Wallet w; w.Init(500);` | `Wallet w(500);` | there is no half-built state |
| a public `Check()` callers must remember | validation inside each mutator | it cannot be forgotten |

## Private and non-member helpers

### Private member functions

A class often needs functions that are part of its *implementation* and not its interface. Declare them in the `private:` section. Callers cannot see or call them, so you can rename, merge, or delete them freely. They also solve a readability problem: a constructor or public function should read as a short list of steps at one level of detail, with the fiddly parts delegated to helpers named for what they do.

```cpp
#include <iostream>
#include <string>
#include <vector>

class CsvRow {
 public:
  explicit CsvRow(const std::string& line);

  int GetNumFields() const { return static_cast<int>(fields_.size()); }
  std::string GetField(int index) const { return fields_.at(index); }

 private:
  void AddField(const std::string& text);

  std::vector<std::string> fields_;
};

CsvRow::CsvRow(const std::string& line) {
  std::string current;
  for (char c : line) {
    if (c == ',') {
      AddField(current);
      current.clear();
    } else {
      current += c;
    }
  }
  AddField(current);
}

void CsvRow::AddField(const std::string& text) {
  if (text.empty()) {
    fields_.push_back("(blank)");
  } else {
    fields_.push_back(text);
  }
}

int main() {
  CsvRow row("ann,,urbana");
  std::cout << row.GetNumFields() << " fields:";
  for (int i = 0; i < row.GetNumFields(); ++i) {
    std::cout << " [" << row.GetField(i) << "]";
  }
  std::cout << "\n";
  return 0;
}
```

```output
3 fields: [ann] [(blank)] [urbana]
```

The constructor only worries about splitting at commas. What happens to each finished piece, including the rule for empty ones, lives in `AddField`. Private helpers are also the right home for logic shared by several public functions, such as a range check used by both a constructor and a setter. Because a helper is only reachable from inside the class, it can assume that the public functions already validated what they pass in.

### Non-member helper functions

Not every helper belongs inside the class. A function should be a member only if it needs access to private data. If it can be written using the public interface, make it a **non-member function**. That keeps the class interface minimal, and it shrinks the set of functions that can possibly break the invariants: only members can touch the private data.

```cpp
#include <iostream>

class Rectangle {
 public:
  Rectangle(int width, int height) : width_(width), height_(height) {}
  int GetWidth() const { return width_; }
  int GetHeight() const { return height_; }

 private:
  int width_;
  int height_;
};

bool IsSquare(const Rectangle& r) {
  return r.GetWidth() == r.GetHeight();
}

int main() {
  std::cout << std::boolalpha;
  std::cout << "3x3 square: " << IsSquare(Rectangle(3, 3)) << "\n";
  std::cout << "3x5 square: " << IsSquare(Rectangle(3, 5)) << "\n";
  return 0;
}
```

```output
3x3 square: true
3x5 square: false
```

`IsSquare` uses only `GetWidth` and `GetHeight`, so it lives outside the class. A helper that only the class's implementation needs can stay out of the header entirely. Define it in the `.cc` file inside an **unnamed namespace**, which gives its name internal linkage: it is visible only in that file, so it can never collide with a function of the same name in another file.

```cpp nocheck
// src/date.cc
#include "date.hpp"

namespace {

bool IsLeapYear(int year) {
  return (year % 4 == 0 && year % 100 != 0) || year % 400 == 0;
}

}  // namespace

int Date::GetDaysInYear() const {
  return IsLeapYear(year_) ? 366 : 365;
}
```

## Recap

- A **constructor** has the class's name and no return type. It runs when an object is created and must leave the object valid, or throw so that no object exists.
- Writing any constructor removes the compiler's free default constructor. Restore it with `ClassName() = default;` or write one. `ClassName r();` declares a function, not an object.
- Mark constructors that can take one argument `explicit`.
- The **initializer list** (`: width_(width), height_(height)`) initializes members before the body runs. It is the only way to set `const` and reference members, and it avoids default-then-assign for others. Members are initialized in **declaration order**.
- A **default member initializer** (`int port_ = 8080;`) supplies a value for every constructor that does not name the member, so each default appears once.
- A **destructor** `~ClassName()` runs when an object's lifetime ends, in reverse order of creation. Leave it out unless the class owns a resource, a topic for later.
- Data members are private; the public interface is the minimal set of operations callers need. Private details can change without breaking callers.
- Design operations around intent (`Deposit`), establish invariants in constructors, preserve them on every path including failure, and never hand out non-const references to private data.
- **Private member functions** hold implementation steps and shared checks. Functions that need only the public interface should be **non-member functions**; file-local helpers go in an unnamed namespace in the `.cc` file.
