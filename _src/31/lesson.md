---
summary: A class bundles data with the functions that work on it and hides the data behind a public interface, so every object stays in a valid state.
---

## Why classes exist

A `struct` bundles values together, but it cannot protect them. Anyone who can see a `struct` can write anything into any field:

```cpp
#include <iostream>

struct Thermostat {
  int target;   // degrees Celsius; should stay between 10 and 30
};

int main() {
  Thermostat t{21};
  t.target = 500;   // nothing stops this
  std::cout << "target = " << t.target << "\n";
  return 0;
}
```

```output
target = 500
```

The comment says the target should stay between 10 and 30, but the language does not enforce it. Every function in the program that touches `target` has to remember the rule, and one forgetful line breaks it. The bug then surfaces far from its cause, when the heater tries to hold 500 degrees.

A **class** fixes this by hiding the data. The fields become **private**, so only the class's own functions can read or write them, and those functions refuse bad changes. A condition that must always be true of an object's data (here, `10 <= target <= 30`) is called an **invariant**. A well-written class makes its invariants impossible to break from the outside.

Three terms come up constantly:

- **Encapsulation** means bundling data together with the functions that operate on it.
- **Data hiding** means making that data inaccessible from outside the bundle.
- The **interface** of a class is the set of public functions that other code may call. Everything else is **implementation**, and you can change it later without breaking any caller.

## Structs versus classes

In C++, `struct` and `class` are almost the same thing. Both can have data members, member functions, and constructors. The only language-level difference is the default access:

| Keyword | Default access for members |
| --- | --- |
| `struct` | public |
| `class` | private |

By convention, use a `struct` for a plain bundle of independent values with no rules attached (a `Point`, a record you fill in and read back). Use a `class` when the data has invariants or the type has behavior worth protecting.

Inside a class you control access with **access specifiers**, the labels `public:` and `private:`. A label applies to every member after it, until the next label. Code outside the class can use public members and nothing else:

```cpp bad
#include <iostream>

class Secret {
  int code_ = 42;   // no label yet, so this is private
};

int main() {
  Secret s;
  std::cout << s.code_ << "\n";   // error: 'code_' is a private member of 'Secret'
  return 0;
}
```

The compiler rejects the access to `s.code_`. That rejection is the whole point: the check happens at compile time, before the program ever runs.

## Your first class

A class definition lists the **data members** (the variables each object holds) and the **member functions** (the operations on them). Here is a small one that tracks a shopping list:

```cpp
#include <iostream>
#include <string>
#include <vector>

class ShoppingList {
 public:
  void AddItem(const std::string& item) { items_.push_back(item); }

  int GetNumItems() const { return static_cast<int>(items_.size()); }

  bool Contains(const std::string& item) const {
    for (const std::string& existing : items_) {
      if (existing == item) {
        return true;
      }
    }
    return false;
  }

 private:
  std::vector<std::string> items_;
};

int main() {
  ShoppingList groceries;
  ShoppingList hardware;
  groceries.AddItem("milk");
  groceries.AddItem("eggs");
  hardware.AddItem("tape");

  std::cout << groceries.GetNumItems() << " " << hardware.GetNumItems() << "\n";
  std::cout << std::boolalpha;
  std::cout << groceries.Contains("eggs") << " " << hardware.Contains("eggs") << "\n";
  return 0;
}
```

```output
2 1
true false
```

Several things are happening here.

- `ShoppingList groceries;` creates an **object**, one instance of the class. The compiler supplies a **default constructor** that gives each data member its default value, so a `std::vector` member starts out empty. Writing your own constructors is the subject of the next lesson.
- Each object has its **own copy** of every data member. `groceries` and `hardware` hold separate vectors, which is why the counts differ.
- You call a member function with the dot operator, `groceries.AddItem("milk")`. Inside the function, `items_` means "the `items_` of the object this call was made on."
- Data members end in an underscore (`items_`), the Google style convention. It makes members easy to tell apart from parameters and locals.
- The `private:` section holds the vector. Writing `groceries.items_.clear();` in `main` is a compile error, so the only way to change a list is through `AddItem`.

The `const` after the parameter list of `GetNumItems` and `Contains` has a meaning of its own, covered next.

## Const member functions

A member function marked `const` promises not to change the object it is called on. The compiler holds you to the promise:

```cpp bad
class Counter {
 public:
  void Bump() const {
    count_++;   // error: cannot assign to non-static data member within const member function
  }

 private:
  int count_ = 0;
};
```

The promise matters because of who can call what. A `const` object, or a `const&` parameter, may only call `const` member functions:

```cpp bad
void PrintSummary(const ShoppingList& list) {
  std::cout << list.GetNumItems() << " items\n";   // fine: GetNumItems is const
  list.AddItem("soap");   // error: 'this' argument to member function 'AddItem' has type
                           // 'const ShoppingList', but function is not marked const
}
```

If you forget `const` on a getter, that getter becomes unusable on every `const&` parameter in the program, and fixing it later means touching every function that was written around the problem. Make it a habit: **every member function that does not modify the object gets `const`**.

## Header and source files

Real classes are split across two files, so that other files can learn what the class offers without seeing how it is built. The **header** (`.hpp`) holds the class declaration: the data members and the signatures of the member functions. The **source file** (`.cc`) holds the definitions of those functions.

```cpp nocheck
// includes/shopping_list.hpp
#ifndef SHOPPING_LIST_HPP
#define SHOPPING_LIST_HPP

#include <string>
#include <vector>

class ShoppingList {
 public:
  void AddItem(const std::string& item);
  int GetNumItems() const;
  bool Contains(const std::string& item) const;

 private:
  std::vector<std::string> items_;
};

#endif  // SHOPPING_LIST_HPP
```

```cpp nocheck
// src/shopping_list.cc
#include "shopping_list.hpp"

void ShoppingList::AddItem(const std::string& item) {
  items_.push_back(item);
}

int ShoppingList::GetNumItems() const {
  return static_cast<int>(items_.size());
}

bool ShoppingList::Contains(const std::string& item) const {
  for (const std::string& existing : items_) {
    if (existing == item) {
      return true;
    }
  }
  return false;
}
```

Any file that wants to use the class, such as a `src/main.cc` containing `main`, writes `#include "shopping_list.hpp"`, and the build compiles all the `.cc` files together:

```console
$ clang++ -std=c++20 -Wall -Wextra -Werror -pedantic -Iincludes src/main.cc src/shopping_list.cc -o main
```

The pieces of syntax to learn:

- `ShoppingList::AddItem` is the **qualified name** of the member function. The `ShoppingList::` prefix says "this definition belongs to the class." Without it you would be defining an unrelated free function, and `items_` would not be in scope.
- The signature in the `.cc` file must match the declaration exactly, including `const`. If you write `int ShoppingList::GetNumItems()` without `const`, the compiler reports that the definition "does not match any declaration" because the declaration is `const`-qualified.
- The `#ifndef` / `#define` / `#endif` lines are an **include guard**. They stop the class from being defined twice when a file reaches the header through more than one `#include`.
- The header includes everything the declaration itself needs (`<string>`, `<vector>`), and never contains `using namespace std;`, because every file that includes it would inherit that.

Very short functions are fine to define inside the class body, as in the first example. Move anything longer into the `.cc` file.

## Getters, setters, and invariants

An **accessor** (or **getter**) is a `const` member function that reports something about the object, like `GetNumItems`. A **mutator** (or **setter**) changes the object. Mutators are where invariants are defended, because every change goes through them.

Do not write a getter and a setter for every field by reflex. A `SetTarget` that blindly assigns is just a public field with extra typing. A mutator earns its place by checking its argument first:

```cpp
#include <iostream>
#include <stdexcept>

class Thermostat {
 public:
  int GetTarget() const { return target_; }

  void SetTarget(int target) {
    if (target < 10 || target > 30) {
      throw std::out_of_range("target out of range");
    }
    target_ = target;
  }

 private:
  int target_ = 20;   // the starting value must satisfy the invariant too
};

int main() {
  Thermostat t;
  std::cout << "start: " << t.GetTarget() << "\n";

  t.SetTarget(25);
  std::cout << "after SetTarget(25): " << t.GetTarget() << "\n";

  try {
    t.SetTarget(500);
  } catch (const std::out_of_range& e) {
    std::cout << "rejected: " << e.what() << "\n";
  }
  std::cout << "still: " << t.GetTarget() << "\n";
  return 0;
}
```

```output
start: 20
after SetTarget(25): 25
rejected: target out of range
still: 25
```

Three habits are visible in that class, and together they keep the invariant true for the object's whole lifetime:

1. **The starting state is valid.** `target_ = 20` is a **default member initializer**: every new object begins with that value. The next lesson covers it fully. For now, know that you need one for any member of a built-in type, as the warning below explains.
2. **Validate before you modify.** The `if` comes first, and the assignment only happens if the check passes. A rejected call leaves the object exactly as it was, which is why the last line prints 25.
3. **Report failure with an exception.** A mutator cannot return a half-done result, so it throws, and the caller decides what to do. Pick the standard exception that describes the problem: `std::out_of_range` for a number outside its allowed range, `std::invalid_argument` for an argument that is unacceptable in some other way.

When a mutator changes more than one field, check all the conditions before assigning to any of them, so a failure cannot leave the object half-updated.

!!! warning "Common mistake: assuming numbers start at zero"
    The default constructor initializes members that are class types, but a plain `Tally t;` leaves built-in types (`int`, `double`, `bool`, pointers) with **indeterminate** values:

    ```cpp
    class Tally {
     public:
      int GetCount() const { return count_; }   // undefined behavior: count_ was never set

     private:
      int count_;   // garbage; write `int count_ = 0;`
    };
    ```

    Give every built-in data member a starting value, and make sure that value obeys your invariant.

!!! warning "Common mistake: handing out the private data"
    A getter that returns a non-const reference lets callers bypass the setter completely:

    ```cpp
    int& Target() { return target_; }   // now t.Target() = 500; works, and the invariant is gone
    ```

    Return built-in values by value. Returning a `const&` to a larger member is safe to read, but it ties your interface to that member's type, so prefer functions that answer the question callers are really asking.

## Shared and constant members

The numbers 10 and 30 appear in `SetTarget` as bare literals. Named constants are clearer, and the class is the right place for them. A member declared `static` belongs to the class itself, not to any one object, so there is a single copy shared by every object. A constant declared `static constexpr` is a compile-time constant that exists once for the whole class:

```cpp
#include <iostream>
#include <stdexcept>

class Thermostat {
 public:
  static constexpr int kMinTarget = 10;
  static constexpr int kMaxTarget = 30;

  int GetTarget() const { return target_; }

  void SetTarget(int target) {
    if (target < kMinTarget || target > kMaxTarget) {
      throw std::out_of_range("target out of range");
    }
    target_ = target;
  }

 private:
  int target_ = 20;
};

static_assert(Thermostat::kMinTarget < Thermostat::kMaxTarget);

int main() {
  std::cout << "allowed: " << Thermostat::kMinTarget << " to "
            << Thermostat::kMaxTarget << "\n";
  Thermostat t;
  t.SetTarget(Thermostat::kMaxTarget);
  std::cout << "target: " << t.GetTarget() << "\n";
  return 0;
}
```

```output
allowed: 10 to 30
target: 30
```

Points worth knowing:

- **Naming.** Constants use `kPascalCase`: a leading `k`, then capitalized words.
- **Access.** Outside the class you reach a static member with the scope operator, `Thermostat::kMaxTarget`, with no object needed. Inside member functions the bare name works. Constants like these are normally public, because callers want to check their input against the limits before calling.
- **`constexpr` versus `const`.** `const` means the value cannot change after it is set, but it may be set at run time. `constexpr` means the value is known to the compiler, so it can be used where a compile-time constant is required, such as an array size or the `static_assert` above, which checks a condition while compiling and fails the build if it is false.
- **No separate definition.** Since C++17, a `static constexpr` member is implicitly `inline`, so the class body is all you write, and it can live in the header.

Static members are not limited to constants. A non-const static data member is one variable shared by all objects. Mark it `inline static` so it can be initialized in the class body:

```cpp
#include <iostream>

class Clicker {
 public:
  void Click() {
    ++my_clicks_;
    ++all_clicks_;
  }

  int GetMyClicks() const { return my_clicks_; }
  int GetAllClicks() const { return all_clicks_; }

 private:
  int my_clicks_ = 0;                  // one per object
  inline static int all_clicks_ = 0;   // one for the whole class
};

int main() {
  Clicker a;
  Clicker b;
  a.Click();
  a.Click();
  b.Click();

  std::cout << "a: " << a.GetMyClicks() << "\n";
  std::cout << "b: " << b.GetMyClicks() << "\n";
  std::cout << "all: " << a.GetAllClicks() << " " << b.GetAllClicks() << "\n";
  return 0;
}
```

```output
a: 2
b: 1
all: 3 3
```

Each `Clicker` has its own `my_clicks_`, but both see the same `all_clicks_`. Shared mutable state like this is sometimes useful and often a trap, since any object can change what every other object sees. Prefer plain data members, and keep `static` for constants.

## Recap

- A `class` hides its data so that its **invariants** cannot be broken from outside. Data members are `private`; the **interface** is the `public` member functions.
- `struct` and `class` differ only in default access (public versus private). Use `struct` for plain bundles of values and `class` when there are rules to protect.
- Each object has its own copy of every non-static data member. Call member functions with `.`, and use the bare member name inside them.
- Mark every member function that does not change the object `const`. Only `const` functions can be called through a `const` object or `const&`.
- Put the declaration in a `.hpp` with an include guard, and the definitions in a `.cc` as `ClassName::Function`, repeating `const` exactly.
- A mutator validates first, modifies second, and throws a suitable standard exception on bad input, so a failed call changes nothing.
- Built-in members are not zeroed by default; give each one a starting value that satisfies the invariant.
- Never return a non-const reference to private data, since it bypasses your validation.
- `static constexpr` members are compile-time constants shared by the class, named `kName`. A `static` (or `inline static`) non-const member is one variable shared by all objects.
