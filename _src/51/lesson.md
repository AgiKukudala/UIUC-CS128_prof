---
summary: A class template is a blueprint for a family of classes: each type you plug in, like Box<int>, produces a distinct class, and the whole template lives in a header.
---

## One class per type

Suppose you write a small class that holds one value and counts how many times it has been changed. It works well for `int`. Then you need the same thing for `std::string`, and then for `double`. Side by side, the copies look like this:

```cpp
class IntBox {
 public:
  explicit IntBox(int value) : value_(value) {}
  const int& Get() const { return value_; }
  void Set(int value) { value_ = value; ++changes_; }

 private:
  int value_;
  int changes_ = 0;
};

class StringBox {
 public:
  explicit StringBox(const std::string& value) : value_(value) {}
  const std::string& Get() const { return value_; }
  void Set(const std::string& value) { value_ = value; ++changes_; }

 private:
  std::string value_;
  int changes_ = 0;
};
```

The data members and the behavior are identical. Only the type of the stored thing changes. You solved this problem for functions in the last two lessons; a **class template** solves it for classes. You already use them constantly: `std::vector<int>`, `std::map<std::string, int>`, and `std::set<double>` are all class templates with types plugged in. Now you will write your own.

## Defining a class template

Put `template <typename T>` directly before the class definition, then use `T` wherever the stored type belongs:

```cpp
#include <iostream>
#include <string>

template <typename T>
class Box {
 public:
  explicit Box(const T& value) : value_(value) {}

  const T& Get() const { return value_; }

  void Set(const T& value) {
    value_ = value;
    ++changes_;
  }

  int Changes() const { return changes_; }

 private:
  T value_;
  int changes_ = 0;
};

int main() {
  Box<int> count(5);
  count.Set(6);
  count.Set(7);

  Box<std::string> name("ann");
  name.Set("bo");

  std::cout << count.Get() << " changed " << count.Changes() << " times\n";
  std::cout << name.Get() << " changed " << name.Changes() << " time\n";
  return 0;
}
```

```output
7 changed 2 times
bo changed 1 time
```

`Box<int>` and `Box<std::string>` are **instantiations** of the class template. As with function templates, the compiler stamps out a real class for each type you use. For `Box<int>`, it takes the template and replaces every `T` with `int`.

Not every `int` in a class turns into `T`. Ask what each member represents. `value_` holds the element the box stores, so it becomes `T`. `changes_` counts operations and has nothing to do with the stored type, so it stays an `int` in every instantiation. The same test applies to parameters and return types: use `T` where the stored type belongs, and leave counts, sizes, and indexes as `int` or `std::size_t`.

You write the type in angle brackets every time you use a class template: `Box<int> count(5);`. (Since C++17 the compiler can sometimes infer it from the constructor arguments, which is called class template argument deduction. This course always writes the type explicitly.)

Inside the class body, the name `Box` by itself means `Box<T>`. That is why the constructor is just `Box(...)` and not `Box<T>(...)`.

## Members outside the class

You can define member functions inside the class, as above, or declare them in the class and define them below, as you do for ordinary classes. Outside the class the syntax needs more:

```cpp
#include <iostream>

template <typename T>
class Box {
 public:
  explicit Box(const T& value);
  const T& Get() const;
  void Set(const T& value);
  int Changes() const;

 private:
  T value_;
  int changes_ = 0;
};

template <typename T>
Box<T>::Box(const T& value) : value_(value) {}

template <typename T>
const T& Box<T>::Get() const {
  return value_;
}

template <typename T>
void Box<T>::Set(const T& value) {
  value_ = value;
  ++changes_;
}

template <typename T>
int Box<T>::Changes() const {
  return changes_;
}

int main() {
  Box<double> price(9.5);
  price.Set(7.25);
  std::cout << price.Get() << " after " << price.Changes() << " change\n";
  return 0;
}
```

```output
7.25 after 1 change
```

Each definition outside the class follows the same pattern:

1. **Repeat the template header.** Every member function definition begins with its own `template <typename T>`. The one on the class does not carry over.
2. **Qualify with `Box<T>::`, not `Box::`.** The class is `Box<T>`, so that is the scope the function belongs to.
3. **The constructor is `Box<T>::Box`.** The scope has `<T>`; the constructor's own name does not.
4. **Inside the function, `Box` alone means `Box<T>`.** Once the compiler has read `Box<T>::`, you may write `Box` in the parameter list and body, as in `Box(const Box& other)`. The return type comes before `Box<T>::`, so there you must write `Box<T>&`, not `Box&`.

!!! warning "Common mistake: leaving out the template parts"
    Each of these fails to compile:

    ```cpp bad
    // 1. No template header, so T is not declared.
    int Box<T>::Changes() const {
      return changes_;
    }

    // 2. Box is a template, not a class, so Box:: names nothing.
    template <typename T>
    const T& Box::Get() const {
      return value_;
    }

    // 3. The constructor's own name takes no template arguments.
    template <typename T>
    Box<T>::Box<T>(const T& value) : value_(value) {}
    ```

    The compiler complains respectively about an undeclared `T`, a class template used without template arguments, and an out-of-line constructor with template arguments.

## Each instantiation is a type

`Box<int>` and `Box<double>` come from one template, but they are different, unrelated classes. A function that takes a `Box<int>` does not accept a `Box<double>`, and you cannot assign one to the other:

```cpp bad
Box<double> d(1.5);
Box<int> i(2);
i = d;   // no conversion from Box<double> to Box<int>
```

This is no different from `std::vector<int>` and `std::vector<double>`. Having a similar shape does not make them interchangeable.

To write one function that accepts any `Box`, make the function a template too. The compiler deduces `T` from the box you pass:

```cpp
template <typename T>
void Show(const Box<T>& box) {
  std::cout << "[" << box.Get() << "]\n";
}
```

Calling `Show` with a `Box<int>` deduces `T = int`, and calling it with a `Box<std::string>` deduces `T = std::string`. This is the same deduction through nested templates that you saw in part 2.

## Members are checked on use

With function templates, the body is checked only when you instantiate it. Class templates add a finer rule: instantiating a class does **not** instantiate all of its member functions. The compiler checks the body of a member function only when that member is called for that specific type.

Suppose `Box` gets a `Print` member that writes the value to `std::cout`. A type with no `operator<<` can still be used in a `Box` as long as nobody calls `Print` on it:

```cpp
#include <iostream>

template <typename T>
class Box {
 public:
  explicit Box(const T& value) : value_(value) {}
  const T& Get() const { return value_; }
  void Print() const { std::cout << value_ << "\n"; }

 private:
  T value_;
};

struct Plain {
  int n;
};

int main() {
  Box<int> number(4);
  number.Print();

  Box<Plain> plain(Plain{9});
  std::cout << plain.Get().n << "\n";
  return 0;
}
```

```output
4
9
```

`Box<Plain>` compiles and works: the constructor and `Get` need nothing special from `Plain`. The failure appears only if you ask for the member that needs the missing operator:

```cpp bad
Box<Plain> plain(Plain{9});
plain.Print();   // Print needs operator<< for Plain, and Plain has none
```

| | `Box<int>` | `Box<Plain>` |
| --- | --- | --- |
| Constructor | works | works |
| `Get()` | works | works |
| `Print()` | works | compile error |

You only pay for what you use. Document which members need which operations (`Print` needs `<<` on `T`), and a type is fine for every member whose requirements it meets. As with function templates, the error message points into the member function and has a note naming the instantiation that triggered it, such as `Box<Plain>::Print`.

## Two type parameters

A class template can take several type parameters, separated by commas, each independent of the others. A `Pair` that holds two values of possibly different types needs two:

```cpp
#include <iostream>
#include <string>

template <typename T, typename U>
class Pair {
 public:
  Pair(const T& first, const U& second);
  const T& First() const;
  const U& Second() const;

 private:
  T first_;
  U second_;
};

template <typename T, typename U>
Pair<T, U>::Pair(const T& first, const U& second)
    : first_(first), second_(second) {}

template <typename T, typename U>
const T& Pair<T, U>::First() const {
  return first_;
}

template <typename T, typename U>
const U& Pair<T, U>::Second() const {
  return second_;
}

template <typename T, typename U>
std::ostream& operator<<(std::ostream& os, const Pair<T, U>& pair) {
  return os << "(" << pair.First() << ", " << pair.Second() << ")";
}

int main() {
  Pair<int, std::string> id_name(1, "ann");
  Pair<std::string, double> grade("bo", 3.75);
  Pair<int, int> point(3, 4);
  std::cout << id_name << " " << grade << " " << point << "\n";
  return 0;
}
```

```output
(1, ann) (bo, 3.75) (3, 4)
```

The pattern is the same as before, with two placeholders instead of one: the template header lists both parameters, and the qualified name `Pair<T, U>::` lists both. `Pair<int, std::string>`, `Pair<std::string, double>`, and `Pair<int, int>` are three different types; `T` and `U` may even be the same type.

The last function is itself a function template. It deduces `T` and `U` from whichever `Pair<T, U>` you print, so one `operator<<` works for all of them.

## Owning memory in a template

Everything from the copy-semantics lessons carries over. If a class template allocates memory with `new`, it needs a destructor, a copy constructor, and a copy assignment operator, and each one is written as a template member:

```cpp
#include <cstddef>
#include <iostream>
#include <string>

template <typename T>
class Buffer {
 public:
  explicit Buffer(std::size_t size);
  Buffer(const Buffer& other);
  Buffer& operator=(const Buffer& other);
  ~Buffer();

  T& At(std::size_t index);
  std::size_t Size() const;

 private:
  T* data_;
  std::size_t size_;
};

template <typename T>
Buffer<T>::Buffer(std::size_t size) : data_(new T[size]()), size_(size) {}

template <typename T>
Buffer<T>::Buffer(const Buffer& other)
    : data_(new T[other.size_]), size_(other.size_) {
  for (std::size_t i = 0; i < size_; ++i) {
    data_[i] = other.data_[i];
  }
}

template <typename T>
Buffer<T>& Buffer<T>::operator=(const Buffer& other) {
  if (this != &other) {
    T* fresh = new T[other.size_];
    for (std::size_t i = 0; i < other.size_; ++i) {
      fresh[i] = other.data_[i];
    }
    delete[] data_;
    data_ = fresh;
    size_ = other.size_;
  }
  return *this;
}

template <typename T>
Buffer<T>::~Buffer() {
  delete[] data_;
}

template <typename T>
T& Buffer<T>::At(std::size_t index) {
  return data_[index];
}

template <typename T>
std::size_t Buffer<T>::Size() const {
  return size_;
}

int main() {
  Buffer<int> a(3);
  a.At(0) = 10;
  a.At(1) = 20;
  a.At(2) = 30;

  Buffer<int> b = a;
  b.At(0) = 99;

  Buffer<std::string> words(2);
  words.At(0) = "red";
  words.At(1) = "blue";
  Buffer<std::string> more(1);
  more = words;

  std::cout << a.At(0) << " " << b.At(0) << "\n";
  std::cout << more.Size() << " " << more.At(1) << "\n";
  return 0;
}
```

```output
10 99
2 blue
```

The copy constructor gives `b` its own array, so changing `b.At(0)` leaves `a` alone. The assignment operator builds the new array before deleting the old one and skips the work on self-assignment, exactly as for a non-template class. The requirements on `T` are hidden in the body again: `new T[size]()` needs `T` to be default-constructible, and copying elements needs copy assignment. Note the return type `Buffer<T>&` on `operator=`, written out in full because it comes before the `Buffer<T>::` qualifier.

!!! tip "Rule of three, once per template"
    You do not write three versions of the rule of three, one for each type. You write it once, in terms of `T`, and every instantiation gets correct copying and cleanup. If you leave it out, every instantiation gets the same shallow-copy bug.

## Definitions live in headers

All the member definitions above were written in the same file as the class. For a class template this is not a style choice; it is a requirement, for the reason from part 2. The compiler instantiates `Box<int>::Get` only where it can see the definition of `Get`. If the class is in `box.hpp` and the member definitions are in `box.cc`, then compiling `main.cc` finds the declarations only, and compiling `box.cc` sees templates that nobody instantiates. Both compile; the linker then reports undefined symbols named `Box<int>::Box(...)` and `Box<int>::Get() const`.

```text
box.hpp   declares class Box<T> and its members
box.cc    defines Box<T>::Get(), Box<T>::Set(), ...     <-- wrong place: nothing here is ever instantiated
main.cc   uses Box<int>, sees only the declarations     <-- cannot instantiate Box<int>::Get either
```

The rule: **the class template definition and every member function definition go in the header.** There is no `.cc` file for a class template. Keep the include guard so that each source file sees the definitions once.

## Recap

- A **class template** starts with `template <typename T>` before the class. Replace `T` for the things that depend on the stored type; counts and sizes stay `int` or `std::size_t`.
- You write the type arguments when you use it: `Box<int>`. Each distinct combination is its own **instantiation**, a distinct class with no relationship to the others.
- Defining a member outside the class needs a fresh `template <typename T>` header and the `Box<T>::` qualifier. The constructor is `Box<T>::Box`. A return type written before the qualifier must say `Box<T>`.
- To write one function that accepts any `Box`, make it a function template with a `const Box<T>&` parameter.
- A member function is checked only when it is called for a given type, so one instantiation can be partly usable. Document which members need which operations on `T`.
- A class template can have several type parameters, listed in the header and in every qualifier: `Pair<T, U>::`.
- A class template that owns memory still needs the destructor, copy constructor, and copy assignment operator, written once for all `T`.
- The class template and all of its member definitions belong in the header. A member defined in a `.cc` file causes a linker error.
