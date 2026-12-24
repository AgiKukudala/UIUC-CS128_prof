---
summary: Define a copy constructor and a copy assignment operator so the language itself makes deep copies, and learn the rules of three and zero for deciding which special functions a class needs.
---

## Why copies must be automatic

The last lesson showed that the compiler's copy of a class with a pointer member is shallow, and that a deep copy needs four steps: guard against self-copy, free the old storage, allocate, and copy the elements. We wrote those steps in a method called `CopyFrom`. That fixed nothing by itself, because `IntBuffer b = a;`, `b = a;`, and passing an `IntBuffer` by value never call `CopyFrom`. They call the compiler's generated copy, and that still shares one array between two owners.

The fix is to put the deep-copy logic in the two functions the language calls for you. Once you do, every copy in the program, including the ones you did not write yourself, is a correct one. This lesson covers how to write them, how they differ, and the rules that tell you when a class needs them at all.

## The copy constructor

The **copy constructor** runs when a new object is initialized from an existing one of the same type: `T b = a;`, `T b(a);`, and passing or returning by value. Its signature is always the same:

```cpp
IntBuffer(const IntBuffer& other);
```

Write the body as if you were building a duplicate of `other` from nothing:

```cpp
IntBuffer(const IntBuffer& other) : size_(other.size_) {
  data_ = new int[size_];
  for (int i = 0; i < size_; i++) {
    data_[i] = other.data_[i];
  }
}
```

The initializer list copies the plain members. The body allocates a new array and copies the elements. It never writes `data_ = other.data_`, which would be the shallow copy again.

Two details about the parameter. It is a **reference** because a copy constructor that took its argument by value would need a copy constructor to copy the argument, which needs a copy constructor, and so on forever. The compiler rejects it:

```cpp bad
class IntBuffer {
 public:
  IntBuffer() = default;
  IntBuffer(IntBuffer other);   // error: copy constructor must pass its first argument by reference
 private:
  int* data_ = nullptr;
};

int main() { return 0; }
```

It is `const` because copying must not change the source, and `const` also lets you copy from temporaries and from other `const` objects.

A copy constructor builds a **new** object, so there is nothing to free and no need for a self-check. The object starts with no resources and the constructor gives it some.

!!! warning "Common mistake: forgetting a member"
    Once you write a copy constructor, the compiler stops copying members for you. Any member you do not mention is default-initialized: a pointer you forgot stays `nullptr`, an `int` stays at its default. When you add a data member to the class later, add it to the copy constructor too.

## The copy assignment operator

The **copy assignment operator** runs for `b = a;`, where `b` already exists. Its signature, and the shape of its body, are different from the constructor's:

```cpp
IntBuffer& operator=(const IntBuffer& other) {
  if (this == &other) {          // 1. guard against self-assignment
    return *this;
  }
  delete[] data_;                // 2. release what b currently owns
  size_ = other.size_;           // 3. take the size...
  data_ = new int[size_];        //    ...allocate...
  for (int i = 0; i < size_; i++) {
    data_[i] = other.data_[i];   //    ...and copy the elements
  }
  return *this;                  // 4. return the object just assigned to
}
```

The difference from the constructor is that `b` is not new. It already owns an array, and that array has to go somewhere. Each step guards against a specific failure:

| If you skip... | What happens |
| --- | --- |
| The `this == &other` check | `a = a` frees its own array, then "copies" the new, unfilled array onto itself: the values are lost |
| `delete[] data_` | Every assignment leaks the array `b` held before |
| Allocating a new array | The copy loop writes into the array you just freed: use after free |
| `return *this` | Falling off the end of a non-void function is undefined behavior, and `a = b = c;` breaks |

**Self-assignment** looks like something nobody would write, and some compilers even warn about a literal `a = a;`. It happens anyway through references, pointers, and indexes: `items[i] = items[j]` assigns an element to itself whenever `i == j`.

The return type is `IntBuffer&`, a reference to the object itself. Assignment is an expression in C++, so `a = b = c;` works: it means `a = (b = c);`, and `b = c` must produce `b` for the outer assignment to use. Returning `*this` by reference is what makes the chain work without making a copy.

!!! tip "A sturdier order"
    The order above frees the old array before allocating the new one. If `new` throws, the object is left holding a freed pointer. Allocating and copying into the new array first, and deleting the old one afterward, avoids that, and it also makes self-assignment harmless. The explicit check is still the clearest pattern to learn, and it is what this course expects.

## A complete class

Both functions repeat the same two jobs: release storage, and allocate-and-copy. Moving those jobs into private helpers keeps each special function to a few lines. Here is the whole class, with a program that exercises every path:

```cpp
#include <iostream>

class IntBuffer {
 public:
  explicit IntBuffer(int size) : data_(new int[size]()), size_(size) {}

  IntBuffer(const IntBuffer& other) { CopyFrom(other); }

  IntBuffer& operator=(const IntBuffer& other) {
    if (this == &other) {
      return *this;
    }
    Clear();
    CopyFrom(other);
    return *this;
  }

  ~IntBuffer() { Clear(); }

  int Get(int i) const { return data_[i]; }
  void Set(int i, int value) { data_[i] = value; }
  int Size() const { return size_; }

 private:
  void Clear() {
    delete[] data_;
    data_ = nullptr;
    size_ = 0;
  }

  void CopyFrom(const IntBuffer& other) {
    size_ = other.size_;
    data_ = new int[size_];
    for (int i = 0; i < size_; i++) {
      data_[i] = other.data_[i];
    }
  }

  int* data_ = nullptr;
  int size_ = 0;
};

void AddOne(IntBuffer copy) {
  copy.Set(0, copy.Get(0) + 1);
  std::cout << "inside AddOne: " << copy.Get(0) << "\n";
}

int main() {
  IntBuffer a(2);
  a.Set(0, 10);

  IntBuffer b = a;          // copy constructor
  b.Set(0, 20);
  AddOne(a);                // copy constructor builds the parameter
  std::cout << "a[0] = " << a.Get(0) << ", b[0] = " << b.Get(0) << "\n";

  IntBuffer c(5);
  c.Set(0, 30);
  a = b = c;                // copy assignment twice: b = c, then a = b
  c.Set(0, 100);
  std::cout << "sizes: " << a.Size() << " " << b.Size() << " " << c.Size() << "\n";
  std::cout << "values: " << a.Get(0) << " " << b.Get(0) << " " << c.Get(0) << "\n";

  IntBuffer& alias = a;
  a = alias;                // self-assignment through a reference
  std::cout << "after self-assignment: " << a.Get(0) << "\n";
  return 0;
}
```

```output
inside AddOne: 11
a[0] = 10, b[0] = 20
sizes: 5 5 5
values: 30 30 100
after self-assignment: 30
```

`AddOne` modifies its own copy, so `a[0]` is still 10 afterward. The chained assignment gives `a` and `b` their own 5-element arrays holding `30`, so the later `c.Set(0, 100)` changes only `c`. Every array is freed exactly once, whether by `Clear` inside the assignment operator or by the destructor.

Here is how the two functions differ, side by side:

| | Copy constructor | Copy assignment operator |
| --- | --- | --- |
| Runs for | `T b = a;`, `T b(a);`, by-value parameters | `b = a;` |
| Does the object already exist? | No | Yes |
| Old resources to release? | None | Yes: free them first |
| Needs a self-check? | No | Yes |
| Returns | Nothing | `*this`, as `T&` |

## The rule of three

Why did this class need three special functions and not one? Because all of them exist for the same reason: the class **owns a resource**. An owning class has three jobs that the compiler's defaults get wrong:

- **Destructor:** release the resource when the object dies.
- **Copy constructor:** duplicate the resource when a new object is made from an old one.
- **Copy assignment operator:** release the old resource and duplicate the new one when an existing object is overwritten.

This is the **rule of three**: if a class needs a user-written destructor, copy constructor, or copy assignment operator, it almost certainly needs all three. Writing only some leaves a gap that the compiler fills with the shallow default:

| You wrote | The gap | The bug |
| --- | --- | --- |
| Destructor only | Both copies are shallow | Double free on `T b = a;` and on `b = a;` |
| Destructor and copy constructor | Assignment is shallow | `b = a;` leaks `b`'s old array, then double frees |
| Destructor and copy assignment | Initialization is shallow | `T b = a;` and by-value parameters double free |

The compiler will not warn you about any of these. When you write a destructor that calls `delete` or `delete[]`, treat it as a reminder to write the other two.

Newer versions of C++ add two more special functions, the move constructor and move assignment operator, which extend the rule to five. This lesson stops at three; the extra lesson on move semantics covers the other two.

## The rule of zero

The best way to follow the rule of three is to never need it. If every member of your class manages its own resources, the compiler's generated destructor and copy operations already do the right thing, and you write none of them. This is the **rule of zero**.

`std::string`, `std::vector`, and the other standard containers own their memory and implement all three special functions correctly. A class built from them copies deeply for free:

```cpp
#include <iostream>
#include <string>
#include <vector>

class Roster {
 public:
  explicit Roster(const std::string& team) : team_(team) {}
  void Add(int id) { ids_.push_back(id); }
  void Rename(const std::string& team) { team_ = team; }
  const std::string& Team() const { return team_; }
  int Count() const { return static_cast<int>(ids_.size()); }

  // No destructor, copy constructor, or copy assignment operator needed.

 private:
  std::string team_;
  std::vector<int> ids_;
};

int main() {
  Roster a("Owls");
  a.Add(7);
  a.Add(9);

  Roster b = a;          // compiler-generated copy constructor
  b.Add(11);
  b.Rename("Hawks");

  Roster c("Temp");
  c = a;                 // compiler-generated copy assignment
  a.Add(13);

  std::cout << a.Team() << " " << a.Count() << "\n";
  std::cout << b.Team() << " " << b.Count() << "\n";
  std::cout << c.Team() << " " << c.Count() << "\n";
  return 0;
}
```

```output
Owls 3
Hawks 3
Owls 2
```

`b` has its own copy of the name and ids, and `c` copied `a` before `a` gained its third id. There is no raw pointer to share, so there is nothing to get wrong. Prefer this design whenever you can: use `std::vector` instead of `new[]`, and reserve hand-written copying for the rare class that must manage raw memory itself.

Two keywords let you state your intent explicitly. `= default` asks for the compiler's version, which documents that you thought about it. `= delete` forbids an operation, so any attempt to copy fails at compile time instead of corrupting memory at run time:

```cpp bad
class Account {
 public:
  Account() = default;
  Account(const Account&) = delete;
  Account& operator=(const Account&) = delete;
};

int main() {
  Account a;
  Account b = a;   // error: call to deleted constructor of 'Account'
  return 0;
}
```

If duplicating an object makes no sense (a connection, a lock), deleting the copy is a better choice than a deep copy.

## When sharing is the goal

Sometimes several objects should share one resource, and the resource should be freed only when the last user is gone. The standard technique is a **reference count**: a second heap value that records how many objects currently share the resource. Copying increments it, destroying decrements it, and whoever brings it to zero frees both the resource and the counter.

```cpp
#include <iostream>

class SharedInt {
 public:
  explicit SharedInt(int value) : value_(new int(value)), count_(new int(1)) {}

  SharedInt(const SharedInt& other) : value_(other.value_), count_(other.count_) {
    ++*count_;                      // one more object shares the value
  }

  SharedInt& operator=(const SharedInt& other) {
    if (this == &other) {
      return *this;
    }
    Release();                      // leave the old value
    value_ = other.value_;          // join the new one
    count_ = other.count_;
    ++*count_;
    return *this;
  }

  ~SharedInt() { Release(); }

  int Get() const { return *value_; }
  void Set(int value) { *value_ = value; }
  int UseCount() const { return *count_; }

 private:
  void Release() {
    --*count_;
    if (*count_ == 0) {             // the last user frees both
      delete value_;
      delete count_;
    }
  }

  int* value_;
  int* count_;
};

int main() {
  SharedInt a(5);
  std::cout << "count: " << a.UseCount() << "\n";
  {
    SharedInt b = a;
    b.Set(9);
    std::cout << "a = " << a.Get() << ", count: " << a.UseCount() << "\n";
  }
  std::cout << "count after scope: " << a.UseCount() << "\n";

  SharedInt c(7);
  c = a;
  std::cout << "c = " << c.Get() << ", count: " << a.UseCount() << "\n";
  return 0;
}
```

```output
count: 1
a = 9, count: 2
count after scope: 1
c = 9, count: 2
```

Here the copy constructor and assignment deliberately make a shallow copy, because the shared pointers are the point. What makes it correct is that the destructor and assignment cooperate through the count. When `c = a` runs, `c` first releases its own value (a count of 1 drops to 0, so `7` is freed), then joins `a`'s value. The self-assignment check is essential here too: without it, `a = a` could drop a count of 1 to 0, free everything, and then increment freed memory.

The standard library packages this idea as `std::shared_ptr`. The rules from this lesson are the same: copies, assignment, and destruction must agree on who owns what.

## Recap

- The compiler's generated copy is shallow. To make `T b = a;`, `b = a;`, and by-value parameters deep, define the **copy constructor** and **copy assignment operator** yourself.
- The copy constructor is `T(const T& other)`. It takes a `const` **reference**, builds a new object, and has nothing to free. Copy every member, including ones added later.
- The copy assignment operator is `T& operator=(const T& other)`. In order: return early if `this == &other`, free the old resources, deep-copy from `other`, and `return *this`.
- Initialization creates an object and has no old state; assignment overwrites an existing object, which must release its old resources first and must survive being assigned to itself.
- **Rule of three:** a class that needs a destructor, a copy constructor, or a copy assignment operator almost always needs all three, because all three exist to manage an owned resource.
- **Rule of zero:** build classes from `std::string`, `std::vector`, and other self-managing members and write none of the three.
- `= delete` forbids copying at compile time when a copy would be meaningless.
- Shared ownership with a reference count is a deliberate shallow copy: copies increment the count, destruction and reassignment decrement it, and the last owner frees the resource.
