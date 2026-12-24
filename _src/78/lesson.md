---
summary: Hand a class's resources to a new owner instead of copying them, using rvalues, std::move, move operations, noexcept, the rule of five, and the rule of zero.
---

## Why copies waste work

The copy semantics lessons made copying correct. Their copy constructor allocates a fresh array and copies every element, so two `IntBuffer` objects never share storage. Correct is not the same as cheap, and sometimes the work is wasted outright. Here is the same `IntBuffer`, with a message added to the copy constructor so you can see when it runs:

```cpp
#include <iostream>
#include <vector>

class IntBuffer {
 public:
  explicit IntBuffer(int size) : data_(new int[size]()), size_(size) {}

  IntBuffer(const IntBuffer& other)
      : data_(new int[other.size_]), size_(other.size_) {
    for (int i = 0; i < size_; i++) {
      data_[i] = other.data_[i];
    }
    std::cout << "copied " << size_ << " ints\n";
  }

  IntBuffer& operator=(const IntBuffer&) = delete;  // not needed here
  ~IntBuffer() { delete[] data_; }

  int Size() const { return size_; }

 private:
  int* data_;
  int size_;
};

int main() {
  std::vector<IntBuffer> shelf;
  shelf.push_back(IntBuffer(1000));
  std::cout << "shelf holds " << shelf.size() << " buffer\n";
  return 0;
}
```

```output
copied 1000 ints
shelf holds 1 buffer
```

`IntBuffer(1000)` builds a temporary buffer, and `push_back` has to put a buffer inside the vector. The vector cannot keep the temporary itself, because the temporary is destroyed at the end of the statement. So the copy constructor allocates a second array and copies 1,000 ints into it, and a moment later the original array is freed. All that work produced a duplicate of something that was about to vanish.

Nobody will ever look at that temporary again, so the vector could simply take its array: copy the pointer and the size, and leave the temporary holding nothing. That costs two assignments, however long the array is. This is a **move**: transferring ownership of a resource from one object to another instead of duplicating it.

Moves pay off for classes that own something expensive to duplicate, such as a free-store array, a string's characters, or a vector's elements. A class holding a few `int`s gains nothing.

## Lvalues and rvalues

To move only when it is safe, the compiler has to tell a value somebody still wants from a value nobody will use again. C++ draws that line with **lvalues** and **rvalues**. Two categories are enough in practice:

- An **lvalue** is an expression that refers to an object with a name or a stable location: a variable, `v[2]`, `*p`, a data member. The object is still there after the statement finishes.
- An **rvalue** is an expression whose result is a temporary: a literal like `42`, the sum `a + b`, a call to a function that returns by value, `IntBuffer(1000)`. The temporary is destroyed at the end of the full expression it appears in, and nothing else can refer to it.

A reliable test is to ask whether you can take the expression's address with `&`. If you can, it is an lvalue. The compiler refuses to take the address of a temporary:

```cpp bad
int Double(int n) { return 2 * n; }

int main() {
  int a = 2;
  int b = 3;
  int* p = &a;          // fine: a is an lvalue
  int* q = &(a + b);    // error: cannot take the address of an rvalue
  int* r = &Double(a);  // error: a function result is an rvalue too
  return 0;
}
```

| Expression | Kind | Why |
| --- | --- | --- |
| `count` | lvalue | A named variable |
| `v[2]` | lvalue | An element that stays in the vector |
| `*p` | lvalue | The object `p` points to |
| `42` | rvalue | A literal, with no object of its own to refer to |
| `a + b` | rvalue | A freshly computed value with no home |
| `IntBuffer(1000)` | rvalue | A temporary object, like any function result returned by value |

This matters for moves because nobody else can see an rvalue, so taking its contents can never surprise anyone. An lvalue is different. After `IntBuffer b = a;` the caller may read `a` on the very next line, so `a` has to keep its data. The rule C++ follows is **copy from lvalues, move from rvalues**. A class supplies two different functions, and overload resolution picks between them according to whether the argument is an lvalue or an rvalue.

## Rvalue references and `std::move`

### `T&&` parameters

An **rvalue reference** is written `T&&`. It is a reference that can bind to an rvalue but not to an lvalue. A `const T&` can bind to either, so when a function has both overloads, an rvalue argument picks `T&&` and an lvalue picks `const T&`:

```cpp
#include <iostream>
#include <string>
#include <utility>

void Describe(const std::string& s) { std::cout << "const&: " << s << "\n"; }
void Describe(std::string&& s) { std::cout << "&&: " << s << "\n"; }

int main() {
  std::string name = "ada";
  Describe(name);
  Describe(name + "!");
  Describe(std::string("bo"));
  Describe(std::move(name));
  std::cout << "name is still " << name << "\n";
  return 0;
}
```

```output
const&: ada
&&: ada!
&&: bo
&&: ada
name is still ada
```

`Describe(name)` passes a variable, so only the `const&` overload can take it. `name + "!"` and `std::string("bo")` are temporaries, so the `&&` overload wins. The fourth call uses `std::move`, explained next. Notice the last line: that call took the `&&` overload, yet `name` kept its value. Binding to an rvalue reference moves nothing. It is only permission, telling the function the object is expendable; the function decides whether to take its contents.

A `T&&` parameter is how a move operation announces itself: `IntBuffer(IntBuffer&& other)` means "build me from an `IntBuffer` that nobody else needs." (In a template, `T&&` can mean something more general; this lesson uses it only with concrete types.)

!!! warning "Common mistake: a named rvalue reference is an lvalue"
    Inside a function, a parameter of type `std::string&&` has a name, and anything with a name is an lvalue. Passing it on without `std::move` selects the lvalue overload, so the data is copied, not moved.

```cpp
#include <iostream>
#include <string>
#include <utility>

void Inner(const std::string&) { std::cout << "lvalue\n"; }
void Inner(std::string&&) { std::cout << "rvalue\n"; }

void Outer(std::string&& s) {
  Inner(s);
  Inner(std::move(s));
}

int main() {
  Outer(std::string("x"));
  return 0;
}
```

```output
lvalue
rvalue
```

`Outer` was called with a temporary, yet `Inner(s)` sees an lvalue, because `s` is a name. Only `std::move(s)` makes it an rvalue again.

### `std::move` is a cast

`std::move`, declared in `<utility>`, turns an lvalue into an rvalue so that the `T&&` overload is chosen. Despite its name, **`std::move` moves nothing**. It is a cast, equivalent to `static_cast<T&&>(x)`. Any actual moving happens afterwards, inside whichever function receives the rvalue. Writing `std::move(x)` says: "I am finished with the value in `x`; treat it as expendable."

Because it is only a cast, it can end up doing nothing at all. A move constructor takes a `T&&`, and `std::move` applied to a `const` object produces a `const T&&`, which cannot bind to it. The copy constructor takes `const T&`, which binds to anything, so it runs instead, with no error and no warning:

```cpp
#include <iostream>
#include <utility>

class Probe {
 public:
  explicit Probe(int id) : id_(id) {}
  Probe(const Probe& other) : id_(other.id_) {
    std::cout << "copy " << id_ << "\n";
  }
  Probe(Probe&& other) noexcept : id_(other.id_) {
    std::cout << "move " << id_ << "\n";
  }

 private:
  int id_;
};

int main() {
  Probe a(1);
  Probe b = a;
  Probe c = std::move(a);
  const Probe d(4);
  Probe e = std::move(d);
  return 0;
}
```

```output
copy 1
move 1
copy 4
```

`b` copies from the variable `a`. `c` moves from `a`, because `std::move(a)` is an rvalue and `Probe(Probe&&)` is the better match. `e` asks to move from a `const` object, which cannot be stolen from, so the copy constructor quietly runs instead. The rule of five brings back this silent fallback.

## Writing the move operations

Now for a class that owns a free-store array. A move constructor does the opposite of a copy constructor in one respect: it **steals** the pointer instead of allocating a new array, and then leaves the source in a state its destructor can safely handle.

```text
before:  a.data_ ──► [7, 0, 0]       c does not exist yet
after:   a.data_ == nullptr          c.data_ ──► [7, 0, 0]
         a.size_ == 0                c.size_ == 3
```

### The move constructor

```cpp
IntBuffer(IntBuffer&& other) noexcept
    : data_(other.data_), size_(other.size_) {
  other.data_ = nullptr;
  other.size_ = 0;
}
```

The initializer list takes the pointer and the size, and the body resets the source so that it no longer claims the array. Nothing is allocated, so nothing here can fail; the `noexcept` is explained in a later section. The reset is the step people forget.

!!! warning "Common mistake: copying the pointer without clearing the source"
    A "move constructor" that only copies the pointer leaves two objects believing they own one array:

    ```cpp
    IntBuffer(IntBuffer&& other) noexcept
        : data_(other.data_), size_(other.size_) {}  // bug: other still owns it
    ```

    The first destructor to run frees the array, and the other object is left holding a dangling pointer to freed memory. The second destructor then frees the same array again, which is a double free. Setting the source's pointer to `nullptr` prevents both, because `delete[] nullptr` does nothing.

### The move assignment operator

Move assignment handles `d = std::move(c);`, where `d` already exists and owns an array of its own:

```cpp
IntBuffer& operator=(IntBuffer&& other) noexcept {
  if (this == &other) {
    return *this;
  }
  delete[] data_;        // 1. release what this object owns now
  data_ = other.data_;   // 2. take over the other object's array
  size_ = other.size_;
  other.data_ = nullptr; // 3. leave the source empty
  other.size_ = 0;
  return *this;
}
```

Compared with copy assignment, it has the same guard and release but no allocation and no loop. Leaving out the `delete[]` is a leak, because nothing points to the array `d` owned before. Leaving out step 3 is the double free from the warning above.

### Self-move

`x = std::move(x)` looks silly, but like self-assignment it happens through references and aliases. Without the guard, `delete[] data_` frees the array, `data_ = other.data_` copies the freed pointer onto itself, and `other.data_ = nullptr` clears it. Nothing crashes, but the object has silently lost its data. The `this == &other` check makes a self-move do nothing (and `&other` is legal because a named `T&&` parameter is an lvalue).

Here is the whole class with all five functions and a program that exercises each:

```cpp
#include <iostream>
#include <utility>
#include <vector>

class IntBuffer {
 public:
  explicit IntBuffer(int size) : data_(new int[size]()), size_(size) {}

  IntBuffer(const IntBuffer& other)
      : data_(new int[other.size_]), size_(other.size_) {
    for (int i = 0; i < size_; i++) {
      data_[i] = other.data_[i];
    }
    std::cout << "copy " << size_ << " ints\n";
  }

  IntBuffer& operator=(const IntBuffer& other) {
    if (this == &other) {
      return *this;
    }
    delete[] data_;
    size_ = other.size_;
    data_ = new int[size_];
    for (int i = 0; i < size_; i++) {
      data_[i] = other.data_[i];
    }
    std::cout << "copy-assign " << size_ << " ints\n";
    return *this;
  }

  IntBuffer(IntBuffer&& other) noexcept
      : data_(other.data_), size_(other.size_) {
    other.data_ = nullptr;
    other.size_ = 0;
    std::cout << "move\n";
  }

  IntBuffer& operator=(IntBuffer&& other) noexcept {
    if (this == &other) {
      return *this;
    }
    delete[] data_;
    data_ = other.data_;
    size_ = other.size_;
    other.data_ = nullptr;
    other.size_ = 0;
    std::cout << "move-assign\n";
    return *this;
  }

  ~IntBuffer() { delete[] data_; }

  int Get(int i) const { return data_[i]; }
  void Set(int i, int value) { data_[i] = value; }
  int Size() const { return size_; }

 private:
  int* data_;
  int size_;
};

int main() {
  std::vector<IntBuffer> shelf;
  shelf.push_back(IntBuffer(1000));

  IntBuffer a(3);
  a.Set(0, 7);
  IntBuffer b = a;
  IntBuffer c = std::move(a);
  std::cout << "a: " << a.Size() << ", b: " << b.Size() << ", c: " << c.Size()
            << "\n";

  IntBuffer d(5);
  d = std::move(c);
  std::cout << "c: " << c.Size() << ", d: " << d.Size() << ", d[0] = "
            << d.Get(0) << "\n";

  IntBuffer& alias = d;
  d = std::move(alias);
  std::cout << "d: " << d.Size() << ", d[0] = " << d.Get(0) << "\n";

  c = b;
  std::cout << "c: " << c.Size() << "\n";
  return 0;
}
```

```output
move
copy 3 ints
move
a: 0, b: 3, c: 3
move-assign
c: 0, d: 3, d[0] = 7
d: 3, d[0] = 7
copy-assign 3 ints
c: 3
```

The first `move` is the `shelf.push_back(IntBuffer(1000))` from the start of the lesson: the 1,000-int copy has become a move. `IntBuffer b = a;` copies because `a` is an lvalue, while `IntBuffer c = std::move(a);` moves and leaves `a` with size 0. `d = std::move(c)` frees `d`'s old five-int array and takes `c`'s. The self-move through `alias` changes nothing. Finally `c = b` assigns into the moved-from `c`, which is fine, and copies because `b` is an lvalue.

### The moved-from state

After `IntBuffer c = std::move(a);`, the object `a` still exists, and its destructor will run at the end of its scope. A moved-from object therefore has to be **valid**: safe to destroy, and safe to assign a new value to. For your own class you choose that state. `IntBuffer` leaves a size of 0 and a null pointer, so `Size()` is meaningful but `Get(0)` must be avoided.

For standard library types, the standard promises only that a moved-from object is in a **valid but unspecified** state. You can destroy it, assign to it, and call functions that have no preconditions, but you cannot assume what it holds. A moved-from `std::string` is usually empty, but that is a detail of the implementation and not something your code may depend on.

```cpp
#include <iostream>
#include <string>
#include <utility>

int main() {
  std::string a = "hello";
  std::string b = std::move(a);
  std::cout << b << "\n";
  a = "again";
  std::cout << a << "\n";
  return 0;
}
```

```output
hello
again
```

Assigning a new value always works. If you want the object empty, call `clear()` instead of trusting the move to have emptied it. After `std::move(x)` there are three safe choices: stop using `x`, assign to it, or clear it.

## `noexcept` and `std::vector`

When a `std::vector` is full, `push_back` allocates a bigger array and relocates the old elements into it. Relocating by move is cheap and by copy is expensive, so you would expect the vector to always move. It does not, because `push_back` makes a promise: if anything throws, the vector is left exactly as it was.

Copying keeps that promise easily. If the fifth copy throws, the vector discards the new array, and the old elements are still intact. A move that throws partway is a disaster: the first four old elements are already moved-from, and there is no safe way to put them back. So the vector moves only when the move constructor is declared **`noexcept`**, a promise that the function cannot throw (if it throws anyway, the program is terminated). If the move might throw and the type can be copied, the vector copies instead.

```cpp
#include <iostream>
#include <vector>

int g_copies = 0;
int g_moves = 0;

class Steady {
 public:
  explicit Steady(int id) : id_(id) {}
  Steady(const Steady& other) : id_(other.id_) { ++g_copies; }
  Steady(Steady&& other) noexcept : id_(other.id_) { ++g_moves; }

 private:
  int id_;
};

class Shaky {
 public:
  explicit Shaky(int id) : id_(id) {}
  Shaky(const Shaky& other) : id_(other.id_) { ++g_copies; }
  Shaky(Shaky&& other) : id_(other.id_) { ++g_moves; }

 private:
  int id_;
};

template <typename T>
void GrowOnce(const char* name) {
  std::vector<T> v;
  v.reserve(3);
  while (v.size() < v.capacity()) {
    v.emplace_back(0);
  }
  int old_size = static_cast<int>(v.size());
  g_copies = 0;
  g_moves = 0;
  v.emplace_back(0);  // the vector is full, so this must reallocate
  std::cout << name << ": " << old_size << " elements, " << g_copies
            << " copies, " << g_moves << " moves\n";
}

int main() {
  GrowOnce<Steady>("Steady");
  GrowOnce<Shaky>("Shaky");
  return 0;
}
```

```output
Steady: 3 elements, 0 copies, 3 moves
Shaky: 3 elements, 3 copies, 0 moves
```

The two classes differ only in the word `noexcept`. Each run fills a vector to capacity, then adds one more element to force a reallocation, and counts what happened to the old elements. (The 3 is the capacity this library gave after `reserve(3)`. Another library may report a larger number, but the pattern is the same.) Libraries have to keep the promise above, so they copy `Shaky`'s elements, and every major library moves `Steady`'s. Nothing warned you about `Shaky`, and the program was correct. It was just silently slow.

Library code can ask whether a move is `noexcept`:

```cpp
#include <iostream>
#include <string>
#include <type_traits>

struct Loose {
  Loose(Loose&&) {}
};

struct Tight {
  Tight(Tight&&) noexcept {}
};

struct Plain {
  std::string text;
};

int main() {
  std::cout << std::is_nothrow_move_constructible_v<Loose>
            << std::is_nothrow_move_constructible_v<Tight>
            << std::is_nothrow_move_constructible_v<Plain> << "\n";
  return 0;
}
```

```output
011
```

`Loose` makes no promise, so it prints 0. `Tight` does, so 1. `Plain` writes no move at all, and a compiler-generated move is `noexcept` whenever the moves of all its members are, as `std::string`'s is. The same holds for a move requested with `= default`. For your own hand-written moves, add `noexcept` whenever they only transfer pointers and numbers, as `IntBuffer`'s do: they allocate nothing, so they cannot throw.

## The rule of five

The destructor, copy constructor, and copy assignment operator are the three special member functions of the rule of three. Moving adds two more:

| Function | Signature | Runs for |
| --- | --- | --- |
| Destructor | `~T()` | The object dies |
| Copy constructor | `T(const T& other)` | `T b = a;` with an lvalue `a` |
| Copy assignment | `T& operator=(const T& other)` | `b = a;` with an lvalue `a` |
| Move constructor | `T(T&& other) noexcept` | `T b = std::move(a);`, or any other rvalue source |
| Move assignment | `T& operator=(T&& other) noexcept` | `b = std::move(a);`, or any other rvalue source |

The **rule of five** extends the rule of three: if a class needs a user-written destructor, copy constructor, or copy assignment, it needs all five. Write each one, or ask for it explicitly with `= default` or `= delete`. The reason to be explicit is that the compiler decides what to generate by looking at what you declared:

| You declared | Copy operations | Move operations |
| --- | --- | --- |
| Nothing | Generated | Generated |
| A destructor | Generated (deprecated) | Not generated: a move becomes a copy |
| A copy constructor or copy assignment | The other one is generated (deprecated) | Not generated: a move becomes a copy |
| A move constructor or move assignment | Deleted | The other one is not generated |

The dangerous direction is the quiet one. If you declare a destructor, the compiler generates no moves, and `std::move(x)` falls back to the copy constructor, exactly like the `const` case earlier. Your code still compiles and gives the right answers. It is only slow. That is why the very first program in this lesson copied 1,000 ints: `IntBuffer` had a destructor and copy operations but no moves. The other direction is loud. Declare a move and the copies are deleted, so `T b = a;` stops compiling.

```cpp
#include <iostream>
#include <utility>

class Probe {
 public:
  explicit Probe(int id) : id_(id) {}
  Probe(const Probe& other) : id_(other.id_) {
    std::cout << "  copy " << id_ << "\n";
  }
  Probe(Probe&& other) noexcept : id_(other.id_) {
    std::cout << "  move " << id_ << "\n";
  }

 private:
  int id_;
};

class Silent {
 public:
  Silent() : probe_(1) {}

 private:
  Probe probe_;
};

class Noisy {
 public:
  Noisy() : probe_(2) {}
  ~Noisy() {}

 private:
  Probe probe_;
};

class Restored {
 public:
  Restored() : probe_(3) {}
  ~Restored() {}
  Restored(const Restored&) = default;
  Restored(Restored&&) = default;

 private:
  Probe probe_;
};

int main() {
  std::cout << "Silent:\n";
  Silent a;
  Silent b = std::move(a);
  std::cout << "Noisy:\n";
  Noisy c;
  Noisy d = std::move(c);
  std::cout << "Restored:\n";
  Restored e;
  Restored f = std::move(e);
  return 0;
}
```

```output
Silent:
  move 1
Noisy:
  copy 2
Restored:
  move 3
```

`Silent` declares nothing, so the compiler generates a move that moves its `Probe` member. `Noisy` declares only an empty destructor, and that alone switches off the generated move: `std::move(c)` compiles and then copies. `Restored` has the same destructor but asks for the moves with `= default`, and moving works again. A complete version would also default the two assignment operators.

## Returning by value

Returning a big object by value looks expensive, and old advice was to return pointers or fill output parameters instead. Modern C++ removes most of that cost without any help from `std::move`.

There are three cases to tell apart:

- **Returning a temporary**, as in `return Probe(1);`. Since C++17 the language **guarantees** that no temporary is created: the object is constructed directly where the caller wants it. No copy and no move constructor is even needed.
- **Returning a named local**, as in `Probe p(2); return p;`. Compilers are allowed to build `p` directly in the caller's storage, a trick called **named return value optimization (NRVO)**, but they are not required to. If they do not, the language treats `p` as an rvalue for the return and moves it (when the class has a move constructor). So the cost is zero moves or one move, not a copy.
- **Returning `std::move(local)`**, as in `return std::move(p);`. This is worse. `std::move(p)` is no longer just the name of a local, so the compiler may not elide anything, and one move always happens.

```cpp
#include <iostream>
#include <utility>

class Probe {
 public:
  explicit Probe(int id) : id_(id) {}
  Probe(const Probe& other) : id_(other.id_) { ++copies; }
  Probe(Probe&& other) noexcept : id_(other.id_) { ++moves; }

  int Id() const { return id_; }

  static inline int copies = 0;
  static inline int moves = 0;

 private:
  int id_;
};

Probe FromTemporary() { return Probe(1); }

Probe FromLocal() {
  Probe p(2);
  return p;
}

Probe FromMove() {
  Probe p(3);
  return std::move(p);
}

int main() {
  Probe a = FromTemporary();
  std::cout << "FromTemporary: " << a.Id() << ", " << Probe::copies
            << " copies, " << Probe::moves << " moves\n";
  Probe::moves = 0;

  Probe b = FromLocal();
  std::cout << "FromLocal: " << b.Id() << ", " << Probe::copies
            << " copies, " << (Probe::moves <= 1 ? "at most 1 move" : "more")
            << "\n";
  Probe::moves = 0;

  Probe c = FromMove();
  std::cout << "FromMove: " << c.Id() << ", " << Probe::copies << " copies, "
            << Probe::moves << " moves\n";
  return 0;
}
```

```output
FromTemporary: 1, 0 copies, 0 moves
FromLocal: 2, 0 copies, at most 1 move
FromMove: 3, 0 copies, 1 moves
```

The first line is a guarantee. The second is worded carefully on purpose: a compiler may elide that move or may not, and both are correct, so the program only claims the bound. The third is guaranteed too, and it is the worst of the three. Clang even warns about it (`-Wpessimizing-move`), because the `std::move` took away the compiler's freedom to skip the move.

!!! tip "When `std::move` on a return is right"
    `std::move` belongs in a `return` only when the thing returned is not a local variable or a by-value parameter, for example a data member that must outlive the call:

    ```cpp
    std::string TakeName() { return std::move(name_); }  // name_ is a member
    ```

    A local object is about to die anyway, and the compiler already knows it.

## The rule of zero

The rule of five is for the rare class that manages a raw resource directly. The better design is a class that does not: build it from members that already own their memory, and write **none** of the five. This is the **rule of zero**, and you met it for copying in the copy semantics lessons. It covers moving too, because `std::string` and `std::vector` have correct, `noexcept` moves of their own, and the compiler-generated move of your class simply moves each member.

```cpp
#include <iostream>
#include <string>
#include <utility>
#include <vector>

class Playlist {
 public:
  explicit Playlist(std::string title) : title_(std::move(title)) {}

  void Add(int song) { songs_.push_back(song); }
  const int* Data() const { return songs_.data(); }
  int Count() const { return static_cast<int>(songs_.size()); }
  const std::string& Title() const { return title_; }

 private:
  std::string title_;
  std::vector<int> songs_;
};

int main() {
  Playlist a("Road trip");
  a.Add(11);
  a.Add(12);
  a.Add(13);
  const int* before = a.Data();

  Playlist b = std::move(a);
  std::cout << (b.Data() == before ? "same buffer" : "new buffer") << "\n";
  std::cout << b.Title() << " has " << b.Count() << " songs\n";

  Playlist c = b;
  std::cout << (c.Data() == before ? "same buffer" : "new buffer") << "\n";
  return 0;
}
```

```output
same buffer
Road trip has 3 songs
new buffer
```

`Playlist` declares no destructor, copy operations, or move operations, yet it behaves like the five-function `IntBuffer`. The generated move gave `b` the vector's own buffer without copying a song, as the comparison of `Data()` before and after shows. The copy `c` is a deep copy with a buffer of its own. There is nothing to leak, nothing to double free, and nothing to mark `noexcept`.

The constructor shows one more habit. It takes `title` **by value** and moves it into the member. If the caller passes a temporary, the parameter is built directly from it; if the caller passes a variable, the parameter is a copy of it; and either way the member is move-constructed from the parameter.

Reach for the rule of zero first: arrays in `std::vector`, text in `std::string`, and let the compiler write the five. Write them by hand only for a class whose job is to own a raw resource, and then write all five.

## Recap

- A **move** transfers ownership of a resource and leaves the source empty, at the cost of a few assignments. It replaces a copy of an object that is about to be destroyed.
- An **lvalue** has a name or stable location and you can take its address. An **rvalue** is a temporary. Copy from lvalues, move from rvalues.
- `T&&` binds only to rvalues, but a named `T&&` parameter is itself an lvalue inside the function.
- **`std::move` is only a cast** to an rvalue. It moves nothing, and on a `const` object it silently falls back to copying.
- A move constructor takes the pointer and size and resets the source to `nullptr` and 0. Move assignment frees what the object owns, then does the same, and guards against self-move with `this == &other`. A missing reset gives a double free; a missing `delete[]` gives a leak.
- A moved-from object must be valid. For library types it is also unspecified, so assign to it or `clear()` it before reading it.
- Mark moves `noexcept` when they cannot throw. `std::vector` moves elements on growth only then, and otherwise copies them, silently.
- **Rule of five:** a class that needs a destructor, copy constructor, or copy assignment needs all five special functions. Declaring a destructor or a copy operation switches off the generated moves; declaring a move deletes the copies.
- Return locals by plain name. `return Probe(1);` builds in place by guarantee since C++17, NRVO may or may not happen, and `return std::move(local);` only prevents it.
- **Rule of zero:** members that own their memory, like `std::vector` and `std::string`, give you correct copies and cheap moves with none of the five written. It is the usual best answer.
