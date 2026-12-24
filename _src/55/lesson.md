---
summary: A class that acquires memory in its constructor and releases it in its destructor cleans up after itself on every path out of a scope, including early returns and exceptions.
---

## Why this matters

You already know the free store's rule: every `new` needs exactly one matching `delete`. Following that rule by hand is easy while the code between the two is simple. It breaks the moment something can leave the function early:

```cpp nocheck
double Average(int n) {
  double* readings = new double[n];
  ReadSensors(readings, n);        // might throw an exception
  if (n == 0) {
    return 0.0;                    // early return: the delete[] below is skipped
  }
  double total = 0.0;
  for (int i = 0; i < n; ++i) {
    total += readings[i];
  }
  delete[] readings;
  return total / n;
}
```

On the `n == 0` path the function returns without freeing the array, and if `ReadSensors` throws, the `delete[]` is skipped as well. Both leak. You could patch the early return by adding a second `delete[]`, but exceptions create exits that are not written anywhere on the page. Cleanup that depends on the programmer remembering every exit will eventually be forgotten.

C++ offers a stronger guarantee: **when an object's lifetime ends, its destructor runs**, no matter how control left the scope. If the memory belongs to an object, then freeing it can be the destructor's job, and it can no longer be skipped. This design is called **RAII**, and it is why you have never had to call `delete` on a `std::vector` or a `std::string`. This lesson shows you how to build your own classes the same way.

## Destructors

A **destructor** is a special member function that runs automatically when an object's lifetime ends. Its name is the class name with a `~` in front. It takes no parameters, returns nothing, and a class has only one.

```cpp
#include <iostream>
#include <string>

class Noisy {
 public:
  explicit Noisy(const std::string& name) : name_(name) {
    std::cout << "construct " << name_ << "\n";
  }
  ~Noisy() { std::cout << "destroy " << name_ << "\n"; }

 private:
  std::string name_;
};

int main() {
  Noisy first("first");
  {
    Noisy inner("inner");
    std::cout << "inside the block\n";
  }
  Noisy second("second");
  std::cout << "end of main\n";
  return 0;
}
```

```output
construct first
construct inner
inside the block
destroy inner
construct second
end of main
destroy second
destroy first
```

You never call `~Noisy()` yourself. `inner` is destroyed at the closing brace of its block. `first` and `second` are destroyed when `main` ends, and they go in the **reverse order of construction**: the object built last is destroyed first. That mirrors how the stack works, and it matters when a later object depends on an earlier one.

If you do not write a destructor, the compiler writes one for you. The generated destructor destroys each data member, but destroying a raw pointer member only discards the address. The array that pointer pointed to stays on the free store. So a class that allocates memory needs a destructor that you write.

## When destructors run

| The object is... | Its destructor runs... |
| --- | --- |
| A local variable | At the closing brace of its scope, in reverse order of construction |
| Created with `new` | When you `delete` the pointer (and never, if you forget) |
| A data member of another object | After the owner's destructor body finishes, in reverse order of declaration |
| In a scope that an exception leaves | During the exception's unwinding, just as if the scope ended normally |

The second row is the one that surprises people. A pointer going out of scope does not destroy the object it points to, because a pointer is only an address.

```cpp
#include <iostream>
#include <string>

class Noisy {
 public:
  explicit Noisy(const std::string& name) : name_(name) {
    std::cout << "construct " << name_ << "\n";
  }
  ~Noisy() { std::cout << "destroy " << name_ << "\n"; }

 private:
  std::string name_;
};

class Pair {
 public:
  Pair() : left_("left"), right_("right") { std::cout << "Pair ready\n"; }
  ~Pair() { std::cout << "Pair closing\n"; }

 private:
  Noisy left_;
  Noisy right_;
};

int main() {
  Noisy* a = new Noisy("a");
  Noisy* b = new Noisy("b");
  delete b;
  delete a;

  Pair pair;
  return 0;
}
```

```output
construct a
construct b
destroy b
destroy a
construct left
construct right
Pair ready
Pair closing
destroy right
destroy left
```

For the objects created with `new`, you decide when each destructor runs by choosing the order of the `delete` calls. Delete neither one and no `destroy` line prints, because nothing ever ends their lifetimes.

For `Pair`, the members are constructed before the constructor body runs, in the order they are declared in the class. The destructor body runs first, and then the members are destroyed in the opposite order. A class made of members that clean up after themselves (a `std::string`, a `std::vector`) needs no destructor work of its own. Only a raw owning pointer needs your help.

## RAII: acquire, then release

A **resource** is anything your program must give back after it takes it: memory from the free store, an open file, a lock, a network connection. **RAII** stands for "Resource Acquisition Is Initialization", an awkward name for a simple rule:

- **Acquire** the resource in the constructor.
- **Release** it in the destructor.

A class that follows the rule **owns** its resource. The resource lives exactly as long as the object does, so the cleanup happens whenever the object goes away, without anyone writing a `delete` at the call site. Code that uses the class never touches `new` or `delete`.

## A class that owns an array

`VectorInt` is the start of a simplified `std::vector<int>`. It stores how many elements it holds and a pointer to an array on the free store. Its member functions are lowercase (`size`, not `Size`) because they imitate the interface of `std::vector`, which you already know.

```cpp
#include <iostream>

class VectorInt {
 public:
  explicit VectorInt(unsigned int size);
  ~VectorInt();

  // Copying is dangerous for this class; the next lessons explain why.
  VectorInt(const VectorInt&) = delete;
  VectorInt& operator=(const VectorInt&) = delete;

  unsigned int size() const { return size_; }
  int& operator[](unsigned int index) { return array_[index]; }
  int operator[](unsigned int index) const { return array_[index]; }

 private:
  unsigned int size_ = 0;
  int* array_ = nullptr;
};

VectorInt::VectorInt(unsigned int size) {
  array_ = new int[size]();   // the () sets every element to 0
  size_ = size;
}

VectorInt::~VectorInt() { delete[] array_; }

int main() {
  VectorInt scores(4);
  scores[0] = 90;
  scores[1] = 85;
  scores[3] = 70;

  int total = 0;
  for (unsigned int i = 0; i < scores.size(); ++i) {
    total += scores[i];
  }
  std::cout << "size " << scores.size() << ", total " << total << "\n";
  return 0;
}
```

```output
size 4, total 245
```

Here is where everything lives while `main` is running:

```text
 stack                            free store
+----------------+
| scores         |
|   size_   4    |            +----+----+----+----+
|   array_  ●────┼──────────► | 90 | 85 |  0 | 70 |
+----------------+            +----+----+----+----+
```

The `VectorInt` object is a small, fixed-size thing on the stack. The data it owns sits on the free store. When `scores` goes out of scope at the end of `main`, the compiler runs `~VectorInt()`, which executes `delete[] array_`. The block on the right is freed, and `main` contains no `delete` at all.

Two details in the class are worth copying into your own work. The `new int[size]()` form with empty parentheses zero-fills the array; without them the elements hold garbage. And `array_` has a default member initializer of `nullptr`, so the pointer is never left uninitialized, and `delete[] nullptr` is defined to do nothing.

The `operator[]` has two versions. The non-const one returns `int&` so that `scores[0] = 90` can write into the array. The const one returns a value so that code holding a `const VectorInt&` can still read.

!!! warning "Common mistake: `delete` instead of `delete[]`"
    Memory from `new[]` must be released with `delete[]`, and memory from plain `new` with plain `delete`. Mixing them is undefined behavior, and AddressSanitizer reports it as an allocation/deallocation mismatch. Writing `delete array_;` in the destructor above would be a bug that might even appear to work.

## Early returns and exceptions

Now the problem from the start of the lesson, solved. This `Buffer` class prints a line when it acquires and when it releases, so you can watch the destructor run on every path out of `Process`.

```cpp
#include <iostream>
#include <stdexcept>

class Buffer {
 public:
  explicit Buffer(int count) : data_(new int[count]()) {
    std::cout << "acquired " << count << " ints\n";
  }
  ~Buffer() {
    delete[] data_;
    std::cout << "released\n";
  }
  Buffer(const Buffer&) = delete;
  Buffer& operator=(const Buffer&) = delete;

  int& operator[](int index) { return data_[index]; }

 private:
  int* data_;
};

int Process(int count) {
  Buffer scratch(count);
  scratch[0] = 42;
  if (count > 5) {
    throw std::runtime_error("too many");
  }
  if (count == 1) {
    return scratch[0];       // early return
  }
  return scratch[0] + 1;     // normal return
}

int main() {
  std::cout << Process(1) << "\n";
  std::cout << Process(3) << "\n";
  try {
    Process(9);
  } catch (const std::runtime_error& e) {
    std::cout << "caught: " << e.what() << "\n";
  }
  return 0;
}
```

```output
acquired 1 ints
released
42
acquired 3 ints
released
43
acquired 9 ints
released
caught: too many
```

`Process` has three ways out: an early return, a normal return, and a throw. Every one of them prints `released` before control reaches the caller. When the exception is thrown, C++ **unwinds the stack**: it leaves each scope between the `throw` and the matching `catch`, destroying the local objects in each one. That is why `released` appears before `caught: too many`. The function contains no cleanup code at all, so there is no exit path where it could be forgotten.

## Constructors that throw

A constructor can fail, and what happens then follows from the rule above. If a constructor throws, the object was never fully constructed, so **its destructor does not run**.

```cpp
#include <iostream>
#include <stdexcept>

class Probe {
 public:
  explicit Probe(int count) {
    std::cout << "constructor starts\n";
    if (count < 0) {
      throw std::invalid_argument("negative count");
    }
    data_ = new int[count];
  }
  ~Probe() {
    std::cout << "destructor runs\n";
    delete[] data_;
  }
  Probe(const Probe&) = delete;
  Probe& operator=(const Probe&) = delete;

 private:
  int* data_ = nullptr;
};

int main() {
  try {
    Probe bad(-1);
  } catch (const std::invalid_argument& e) {
    std::cout << "caught: " << e.what() << "\n";
  }
  Probe good(2);
  return 0;
}
```

```output
constructor starts
caught: negative count
constructor starts
destructor runs
```

Only `good` prints `destructor runs`. This is safe here because the constructor checks its argument **before** it acquires anything, so there is nothing to give back when it throws. Follow the same habit in your own constructors: validate first, allocate last. If a constructor acquired a resource and then threw, nothing would ever release that resource.

## Why copying is dangerous

Every `VectorInt` and `Buffer` above declared its copy operations as `= delete`. That line tells the compiler to refuse any code that tries to copy the object. Here is what it prevents. Without it, the compiler would generate a copy that copies each member, and for a pointer member that means copying the address:

```cpp nocheck
VectorInt a(3);
VectorInt b = a;    // would copy size_ and the pointer array_, not the array
```

```text
 a.array_  ●───┐
               ├────►  [ 0 | 0 | 0 ]      one array, two owners
 b.array_  ●───┘
```

Both objects now believe they own the same array. At the end of the scope, `b` is destroyed and frees it, and then `a` is destroyed and frees it again. That second `delete[]` is a double free, and it is undefined behavior. With the deletion in place, the compiler stops you instead:

```cpp bad
VectorInt a(3);
VectorInt b = a;    // error: the copy constructor is deleted
```

Making copies of an owning class actually work takes extra code, and it is the subject of the next lessons. Until then, delete the copy constructor and the copy assignment operator in any class that owns memory, and pass such objects by reference when you need to give them to a function.

## Recap

- A **destructor** `~ClassName()` runs automatically at the end of an object's lifetime. It has no parameters and no return value.
- Local objects are destroyed at the closing brace of their scope, in reverse order of construction. A member is destroyed after its owner's destructor body, in reverse order of declaration.
- An object made with `new` is destroyed only when you `delete` it. A pointer going out of scope destroys nothing.
- The compiler-generated destructor does not free memory that a raw pointer member points to. A class that allocates must define a destructor that frees.
- **RAII**: acquire the resource in the constructor, release it in the destructor. The class owns the resource, and its lifetime matches the object's.
- Use `delete[]` for `new[]` and `delete` for `new`. `delete` on `nullptr` is harmless.
- Destructors run during stack unwinding, so RAII cleans up on early returns and on exceptions with no extra code.
- If a constructor throws, its own destructor does not run. Validate arguments before acquiring anything.
- Copying an owning object by default copies the pointer and leads to a double free. Declare the copy operations `= delete` until you learn to write them properly.
