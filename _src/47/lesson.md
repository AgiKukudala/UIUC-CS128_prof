---
summary: The compiler copies objects member by member, which shares free-store memory between owners; a deep copy gives each object its own storage instead.
---

## Why copying needs thought

By now you can write a class that owns memory: the constructor allocates an array with `new[]` and the destructor releases it with `delete[]`. That pattern is solid as long as every object stays where it was created. The trouble starts the first time someone copies one:

```cpp
IntBuffer a(3);
IntBuffer b = a;   // compiles without a single warning
```

Both lines compile. Depending on what the program does next, it either crashes when `a` and `b` are destroyed, or it runs and `b` quietly changes `a`'s data. Neither is what the author of the class intended, and the compiler gave no hint.

This lesson explains what the compiler does when it copies an object, why that is wrong for a class that owns memory, and what a correct copy looks like. The next lesson shows how to make the language use that correct copy automatically.

## Copies you already make

Copies happen constantly. `int y = x;` copies an `int`. Passing an argument by value copies it into the parameter. Returning a value by value copies it out. Each time, the result is a separate object: changing one does not affect the other.

```cpp
#include <iostream>
#include <vector>

struct Point {
  int x;
  int y;
};

int main() {
  Point a{1, 2};
  Point b = a;        // b starts as a copy of a
  b.x = 10;           // changes b only

  std::vector<int> v{1, 2, 3};
  std::vector<int> w = v;
  w[0] = 99;          // changes w only

  std::cout << "a = (" << a.x << ", " << a.y << ")\n";
  std::cout << "b = (" << b.x << ", " << b.y << ")\n";
  std::cout << "v[0] = " << v[0] << ", w[0] = " << w[0] << "\n";
  return 0;
}
```

```output
a = (1, 2)
b = (10, 2)
v[0] = 1, w[0] = 99
```

This behavior is called **value semantics**: after a copy, the two objects are independent. Built-in types, structs of built-in types, and standard-library types like `std::vector` and `std::string` all work this way. The question for this lesson is whether your own classes do.

## Initialization versus assignment

C++ has two different operations that both look like "put one object's value into another." They are easy to confuse, and the difference matters once you write your own copy code.

**Initialization** gives a brand-new object its first value. **Assignment** replaces the value of an object that already exists, and so must deal with whatever that object held before.

| Code | Operation | Does a new object come into existence? | What the compiler calls |
| --- | --- | --- | --- |
| `T b = a;` | initialization | yes | copy constructor |
| `T b(a);` | initialization | yes | copy constructor |
| `Show(a)` where `Show` takes a `T` by value | initialization of the parameter | yes | copy constructor |
| `b = a;` | assignment | no | copy assignment operator |

The **copy constructor** builds a new object from an existing one of the same type. The **copy assignment operator** (`operator=`) overwrites an existing object with another one's value. If you do not write them, the compiler writes them for you.

To see when each one runs, the class below writes both by hand and has them print a message. (How to write real ones is the subject of the next lesson. Here the bodies only print.)

```cpp
#include <iostream>

class Tracer {
 public:
  Tracer() { std::cout << "  constructed\n"; }
  Tracer(const Tracer&) { std::cout << "  copy constructor\n"; }
  Tracer& operator=(const Tracer&) {
    std::cout << "  copy assignment\n";
    return *this;
  }
};

void TakeByValue(Tracer) { std::cout << "  inside TakeByValue\n"; }

int main() {
  std::cout << "Tracer a;\n";
  Tracer a;
  std::cout << "Tracer b = a;\n";
  Tracer b = a;
  std::cout << "Tracer c(a);\n";
  Tracer c(a);
  std::cout << "Tracer d;\n";
  Tracer d;
  std::cout << "d = a;\n";
  d = a;
  std::cout << "TakeByValue(a);\n";
  TakeByValue(a);
  return 0;
}
```

```output
Tracer a;
  constructed
Tracer b = a;
  copy constructor
Tracer c(a);
  copy constructor
Tracer d;
  constructed
d = a;
  copy assignment
TakeByValue(a);
  copy constructor
  inside TakeByValue
```

!!! warning "Common mistake: `=` in a declaration is not assignment"
    `Tracer b = a;` uses the `=` character, but `b` does not exist before this line, so it is initialization and calls the copy constructor. Only `b = a;` on a variable that was already declared is assignment. The same split applies to function calls: passing an object by value initializes the parameter, which is why `TakeByValue(a)` runs the copy constructor.

## The default copy is memberwise

When you do not write a copy constructor or a copy assignment operator, the compiler generates both. The generated versions copy **memberwise**: each data member of the new object is copied from the matching member of the source, using that member's own copy rules.

For an `int` or a `double` that means copying the value. For a `std::string` member it means running `std::string`'s own copy constructor, which duplicates the characters. For a pointer member it means copying the pointer, and a pointer's value is an address. The compiler copies the address, not the object at that address.

That is a **shallow copy**: the copy and the original hold the same address, so they share whatever it points to. A **deep copy** instead allocates new storage for the copy and duplicates the contents, so each object has its own.

Here is the default copy applied to a struct that holds a pointer:

```cpp
#include <iostream>

struct IntBuffer {
  int* data = nullptr;
  int size = 0;
};

int main() {
  IntBuffer a;
  a.size = 3;
  a.data = new int[3]{1, 2, 3};

  IntBuffer b = a;    // default memberwise copy
  b.data[0] = 99;

  std::cout << "a.data[0] = " << a.data[0] << "\n";
  std::cout << (a.data == b.data ? "same array" : "different arrays") << "\n";

  delete[] a.data;    // freed exactly once
  return 0;
}
```

```output
a.data[0] = 99
same array
```

The program never touched `a.data[0]`, yet it changed. `b.data` is a copy of the pointer, so both point at the one array:

```text
  Before:
    a:  data ───────►  [ 1 | 2 | 3 ]       (free store)
        size = 3

  After  IntBuffer b = a;
    a:  data ───────┐
        size = 3    ├──►  [ 1 | 2 | 3 ]    one array, two pointers
    b:  data ───────┘
        size = 3
```

Sharing like this is called **aliasing**: two names for the same data. It is a surprise when you wanted a copy, but it is not yet a crash. The crash arrives with the destructor.

## When sharing breaks

Add a destructor, as an RAII class would have, and the shallow copy becomes a bug:

```cpp nocheck
struct IntBuffer {
  int* data = nullptr;
  int size = 0;
  ~IntBuffer() { delete[] data; }
};

void Broken() {
  IntBuffer a;
  a.size = 3;
  a.data = new int[3]{1, 2, 3};

  IntBuffer b = a;   // shallow copy: b.data == a.data
}                    // both destructors run here
```

Local variables are destroyed in reverse order of declaration, so at the closing brace:

```text
  1. b is destroyed:  delete[] b.data   frees the array
  2. a is destroyed:  delete[] a.data   same address, already freed
```

The second `delete[]` is a **double free**, which is undefined behavior. The program may crash, may corrupt the free store so that a later, unrelated `new` fails, or may appear to work. Under AddressSanitizer you get a report like this (the exact text differs between tools and platforms):

```text
ERROR: AddressSanitizer: attempting double-free on 0x602000000010
```

A related failure is the **dangling pointer**. If `b` is destroyed first while `a` lives on, `a.data` still holds the address of an array that has been freed. Any read or write through it is a use after free.

Both problems have the same cause: two objects each believe they own the same array. Nothing in the language stops you, so you have to prevent it.

!!! warning "Common mistake: copying you never wrote"
    You do not need to write `b = a` for this bug to appear. Any function that takes an `IntBuffer` by value, such as `void Print(IntBuffer buffer)`, copies its argument into the parameter and destroys that copy when the function returns, which frees the caller's array. Storing objects in a `std::vector` (which copies them when it grows) and returning a class by value (when the compiler does not skip the copy) also make copies behind your back.

## Deep copy

A correct copy gives the new object its own array with the same contents:

```text
    a:  data ───────►  [ 1 | 2 | 3 ]
        size = 3

    b:  data ───────►  [ 1 | 2 | 3 ]       a separate array
        size = 3
```

Now `b.data[0] = 99` changes only `b`'s array, and each destructor frees a different array. Making a deep copy into an object that already exists takes four steps:

1. **If the source is the same object, stop.** Step 2 would destroy the data that step 4 needs to read.
2. **Free what the object currently owns.** Skipping this leaks the old array. Calling `delete[]` on `nullptr` is harmless, so this is safe even if the object owns nothing yet.
3. **Allocate new storage** sized for the source, and copy the size.
4. **Copy the elements**, one by one. Do not copy the pointer.

Here is a class that does this in an ordinary member function named `CopyFrom`:

```cpp
#include <iostream>

class IntBuffer {
 public:
  // explicit stops an int from being silently converted into an IntBuffer.
  explicit IntBuffer(int size) : data_(new int[size]()), size_(size) {}
  ~IntBuffer() { delete[] data_; }

  void CopyFrom(const IntBuffer& other) {
    if (this == &other) {          // step 1: copying onto itself
      return;
    }
    delete[] data_;                // step 2: release the old array
    size_ = other.size_;           // step 3: take the size...
    data_ = new int[size_];        //         ...and allocate a new array
    for (int i = 0; i < size_; i++) {
      data_[i] = other.data_[i];   // step 4: copy contents, not the pointer
    }
  }

  int Get(int i) const { return data_[i]; }
  void Set(int i, int value) { data_[i] = value; }
  int Size() const { return size_; }

 private:
  int* data_ = nullptr;
  int size_ = 0;
};

int main() {
  IntBuffer a(3);
  a.Set(0, 1);
  a.Set(1, 2);
  a.Set(2, 3);

  IntBuffer b(1);
  b.CopyFrom(a);      // b's 1-element array is freed, then replaced
  a.Set(0, 99);       // changes a only

  std::cout << "a[0] = " << a.Get(0) << "\n";
  std::cout << "b[0] = " << b.Get(0) << ", b.Size() = " << b.Size() << "\n";

  a.CopyFrom(a);      // copying onto itself does nothing
  std::cout << "a[0] after self-copy = " << a.Get(0) << "\n";
  return 0;
}
```

```output
a[0] = 99
b[0] = 1, b.Size() = 3
a[0] after self-copy = 99
```

`b` ends up with its own array holding `1 2 3`, so the later change to `a[0]` does not reach it. The guard matters because of step 2: without it, `a.CopyFrom(a)` would free `data_`, and the values would be gone before the loop could copy them. `other` is `a` itself, so `other.data_` already points to the new, unfilled array.

Self-copy looks like something nobody would write on purpose, but it happens through references and loops: `items[i].CopyFrom(items[j])` copies an item onto itself whenever `i == j`.

!!! danger "The compiler's copy is still there"
    `CopyFrom` is just a convention. Nothing makes anyone call it. `IntBuffer c = a;`, `c = a;`, and passing `a` by value all still use the compiler's shallow copy, and still double-free. The next lesson fixes this by defining the copy constructor and copy assignment operator themselves, so the language calls your deep copy automatically.

## Deep means every level

A deep copy has to duplicate everything the object owns, at every level of pointers. A grid stored as `int**` owns two things: an outer array of row pointers, and one array per row. Copying only the outer array is not enough:

```text
  Outer array copied, rows shared (still broken):

    a.cells ──► [ •  • ] ──┐
                           ├──► row 0, row 1      one set of rows
    b.cells ──► [ •  • ] ──┘

  Every level copied (deep):

    a.cells ──► [ •  • ] ──► row 0,  row 1
    b.cells ──► [ •  • ] ──► row 0', row 1'       separate rows
```

The rule is simple: for every `new` the original made, the copy needs its own `new`, and for every `delete[]` the destructor makes, the copy will need one too.

```cpp
int** CopyCells(int** source, int rows, int cols) {
  int** copy = new int*[rows];             // new outer array
  for (int r = 0; r < rows; r++) {
    copy[r] = new int[cols];               // new array for each row
    for (int c = 0; c < cols; c++) {
      copy[r][c] = source[r][c];
    }
  }
  return copy;
}
```

Releasing is the mirror image: `delete[]` each row, then `delete[]` the outer array. When a copy function replaces an existing grid, free the old rows using the **old** row count, before overwriting `rows_` with the source's.

Members that manage themselves need no such care. A `std::string` or `std::vector` member already deep-copies when the object is copied. Only raw owning pointers need your attention.

## Sharing on purpose

A shallow copy is not always a bug. Sometimes you want two names for one array: a function that reads a large buffer does not need its own duplicate. A **view** holds a pointer to data it does not own, and a view must never `delete[]` that data.

| Role | Allocates the memory? | Frees the memory? | Copying it should |
| --- | --- | --- | --- |
| **Owner** | yes | yes, in its destructor | duplicate the data (deep copy) |
| **View** | no | never | copy only the pointer |

The bug is not sharing; it is two objects that both believe they own the same memory. Decide for each pointer member whether the class is an owner or a view, and write the copy and destructor to match. A view also has a limit: it only works while the owner is alive, so if the owner is destroyed first the view dangles.

## Recap

- Copying an object into a new one is **initialization** (`T b = a;`, `T b(a);`, passing by value) and uses the **copy constructor**. Overwriting an existing object is **assignment** (`b = a;`) and uses the **copy assignment operator**.
- If you do not write them, the compiler generates both. The generated versions copy **memberwise**.
- Memberwise copy of a pointer copies the address: a **shallow copy**. The copy and the original share one block of free-store memory (aliasing).
- If the class has a destructor that calls `delete[]`, a shallow copy ends in a **double free**, and the other object's pointer dangles. Both are undefined behavior.
- A **deep copy** gives the new object its own storage and duplicates the contents: guard against self-copy, free the old storage, allocate, copy the elements.
- Deep means every level: every `new` the original made needs a matching `new` in the copy, and old storage is freed using the old dimensions.
- Members like `std::string` and `std::vector` already deep-copy themselves. Only raw owning pointers need hand-written copying.
- A pointer that is only a view of someone else's data is copied as a pointer and never freed. Know whether each pointer member owns or views.
