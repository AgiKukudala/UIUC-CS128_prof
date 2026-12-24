---
summary: new and new[] create unnamed objects and arrays on the free store that outlive the function that made them, delete and delete[] release them, and a pointer is your only handle.
---

## Why the stack is not enough

Every variable you have declared so far lives in a function's stack frame, and that comes with two built-in restrictions. First, a variable lasts only as long as the call that declared it: when the function returns, its frame is popped and the variable is gone. Second, the compiler has to know how big every frame is before the program runs, so the size of every named object is written into the source code.

Two ordinary jobs run straight into those restrictions. One is a function that builds something and hands it back, such as an array of results. Whatever the function declares locally disappears at `return`, so a pointer to it dangles, as you saw in the stack lessons. The other is a program that learns how much storage it needs only while it runs, for example after reading the number of items from input. An array declared as `int items[count];` with a `count` that is not a compile-time constant is not allowed in standard C++.

The **free store** removes both restrictions. It is a region of memory where you ask for storage while the program runs, in whatever size you need, and where the storage stays yours until you explicitly give it back. The price is that the compiler no longer cleans up for you. You decide when each object is created and when it is destroyed.

## Where objects live

A running C++ program keeps its objects in three regions. They differ in **storage duration**: how long an object lasts, and who decides when it ends.

| Region | What lives there | Storage duration | Who ends the lifetime |
| --- | --- | --- | --- |
| Stack | Local variables and parameters | Automatic: from the declaration to the end of the enclosing scope | The compiler, when the scope ends |
| Static region | Global variables, `static` variables, string literals | Static: the whole run of the program | The program exiting |
| Free store | Objects created with `new` | Dynamic: from `new` until `delete` | You |

You will also hear the free store called "the heap." In C++ vocabulary the two are slightly different: the free store is where `new` and `new[]` put objects and where `delete` and `delete[]` take them back, while the heap is where C's `malloc` and `free` work. On most systems they are carved from the same pool of memory, but the language treats them as separate, so you never mix the two families. In C++ code you use `new` and `delete`.

## Creating one object with new

The **`new` expression** asks the free store manager for enough memory to hold one object of the given type, creates the object there, and gives you back its address as a pointer.

```cpp
#include <iostream>

int main() {
  int* p = new int{42};

  std::cout << "*p = " << *p << "\n";
  *p = 7;
  std::cout << "*p = " << *p << "\n";

  delete p;   // returns the int to the free store (next section)
  return 0;
}
```

```output
*p = 42
*p = 7
```

Two different objects exist while this program runs, and they live in different places:

```text
        stack                           free store
  +------------------+              +-----------+
  | p    [ 0x6000 ]--+------------> |    42     |   <- an int at 0x6000, no name
  +------------------+              +-----------+
```

`p` is an ordinary named variable, so it lives on the stack. The `int` that `new` created has **dynamic storage duration**. It lives on the free store, and it has no name. The only way to reach it is through an address, and `p` is the only variable holding that address. Treat that pointer as the one handle on the object: if you lose it, the object is still there but you can never reach it again.

The braces in `new int{42}` initialize the new object. You can also write `new int(42)`. What you write decides what the object contains:

| Expression | Contents of the new `int` |
| --- | --- |
| `new int{42}` or `new int(42)` | 42 |
| `new int{}` or `new int()` | 0 (value-initialized) |
| `new int` | Indeterminate garbage |

Reading an object created by plain `new int` before you assign to it is undefined behavior, exactly like reading an uninitialized local variable. Give every new object a value.

Objects of struct or class type work the same way. Because you reach the object through a pointer, you will write member access constantly, and C++ has a shorthand for it: `p->x` means `(*p).x`.

```cpp
#include <iostream>

struct Point {
  int x;
  int y;
};

int main() {
  Point* p = new Point{3, 4};

  p->x += 10;   // same as (*p).x += 10
  std::cout << "(" << p->x << ", " << p->y << ")\n";

  delete p;
  return 0;
}
```

```output
(13, 4)
```

### Objects that outlive their function

The point of the free store is that its objects do not belong to any stack frame. A function can create one and return its address, and the object survives the return:

```cpp
#include <iostream>

int* MakeAnswer() {
  int* result = new int{42};
  return result;   // copies the address out; the int itself stays where it is
}

int main() {
  int* answer = MakeAnswer();
  std::cout << "*answer = " << *answer << "\n";
  delete answer;
  return 0;
}
```

```output
*answer = 42
```

When `MakeAnswer` returns, its frame is popped and the pointer `result` is destroyed. The `int` is not touched, because it was never in the frame. Only the address was copied into `answer`. Compare that with `int local = 42; return &local;`, where the thing being pointed at dies with the frame.

!!! note "If new cannot find the memory"
    The free store is finite. If a request cannot be satisfied, `new` throws `std::bad_alloc`. It does not return `nullptr`, so there is nothing to check after a successful `new`. You will not hit this in ordinary course programs.

## Releasing with delete

A free-store object stays alive until you end it. The **`delete` expression** takes a pointer that came from `new`, ends the object's lifetime, and hands the memory back to the free store manager, which is free to give it to any later `new`.

```text
  before  delete p;                       after  delete p;

   stack            free store             stack            free store
  +--------+       +--------+             +--------+
  | p  [•]-+-----> |   42   |             | p  [•]-+- - -> (given back; may be
  +--------+       +--------+             +--------+         reused by a later new)
```

Notice what `delete` does not do: it does not change `p`. The pointer still holds the old address, but that address is no longer yours. A pointer in this state is a **dangling pointer**. Dereferencing it is undefined behavior, and the program may print the old value, print garbage, or crash.

```cpp nocheck
int* p = new int{5};
delete p;
std::cout << *p << "\n";   // undefined behavior: the int no longer exists
```

Two facts about `delete` are worth knowing now:

- `delete nullptr;` is allowed and does nothing, so you never need an `if (p != nullptr)` check in front of a `delete`.
- Assigning `p = nullptr;` right after `delete p;` is a common habit, because it makes an accidental dereference fail loudly instead of reading stale memory. The next lesson explains what that habit does and does not protect you from.

## Arrays on the free store

To create an array, put the element count in square brackets after the type. The count can be any expression, including a variable whose value is known only at run time. The result is a pointer to the first element, and `p[i]` indexes it exactly like the arrays you already know.

```cpp
#include <iostream>

int main() {
  int count = 5;                 // could just as well come from user input
  int* squares = new int[count]; // the size is decided at run time

  for (int i = 0; i < count; i++) {
    squares[i] = i * i;
  }

  for (int i = 0; i < count; i++) {
    if (i > 0) {
      std::cout << ", ";
    }
    std::cout << squares[i];
  }
  std::cout << "\n";

  delete[] squares;   // arrays are released with delete[]
  return 0;
}
```

```output
0, 1, 4, 9, 16
```

```text
        stack                          free store
  +------------------+              +----+----+----+----+----+
  | squares [ •]-----+------------> |  0 |  1 |  4 |  9 | 16 |
  +------------------+              +----+----+----+----+----+
  | count   [ 5 ]    |                 [0]  [1]  [2]  [3]  [4]
  +------------------+
```

The pointer `squares` knows an address and a type, and nothing else. It has no idea there are five elements. The 5 lives in a separate variable, `count`, and it is your job to keep the two together. Writing `squares[5]` compiles and runs, and it reads or writes memory that is not part of your array. The next lesson shows how to carry a size alongside a pointer.

You can supply initial values when you create an array:

```cpp
int* zeros = new int[100]{};         // all 100 elements are 0
int* three = new int[3]{10, 20, 30}; // 10, 20, 30
int* raw = new int[100];             // 100 indeterminate values: assign before reading
```

Compare this with the stack. A local array's length must be a compile-time constant, and the array dies with its frame. A `new[]` array can be any length and lasts until `delete[]`:

```cpp bad
int main() {
  int count = 5;
  int items[count];   // error: count is not a constant expression
  return 0;
}
```

## Two flavors of delete

C++ has two matched pairs, and each allocation must be released by the one that matches it:

| You allocated with | You release with |
| --- | --- |
| `new T` or `new T{...}` | `delete p;` |
| `new T[n]` | `delete[] p;` |

The compiler cannot check this for you. Both `new int{1}` and `new int[10]` have the type `int*`, so by the time you write the `delete`, the only record of which one it was is in your head (and your comments). Using the wrong form is undefined behavior:

```cpp nocheck
int* one = new int{1};
int* many = new int[10]{};

delete[] one;   // wrong: a single object needs plain delete
delete many;    // wrong: an array needs delete[]
```

!!! warning "Common mistake: assuming a mismatch is harmless"
    For a plain `int`, a mismatched `delete` often seems to work, and that is what makes it dangerous. On other systems, or for types that need cleanup, it can crash or silently corrupt the free store so that a later, unrelated `new` fails. A program that "works on my machine" is not evidence that the forms match. Write the matching `delete` form at the same moment you write the `new`.

The same rule applies across families. Memory from `new` is released only by `delete`, memory from `new[]` only by `delete[]`, and memory from `malloc` only by `free`. Never cross them.

## Stack or free store?

Given a line of code, you can tell where each object lives with one rule: **named variables live on the stack (or in the static region); anything created by `new` lives on the free store and has no name.** The trap is the pointer itself. A pointer variable is a named variable, so it lives on the stack even when it points at the free store.

```cpp
struct Reading {
  double value;
  int sensor_id;
};

double Demo(int n) {                    // assume n >= 1
  int doubled = n * 2;                  // stack: a named local
  Reading latest{1.5, 3};               // stack: a named local struct
  Reading* p = new Reading{2.5, 4};     // p is on the stack; the Reading it points to is on the free store
  double* samples = new double[n]{};    // samples is on the stack; the n doubles are on the free store

  samples[0] = latest.value + p->value + doubled;
  double result = samples[0];

  delete p;
  delete[] samples;
  return result;
}
```

The same split happens inside a struct. If a struct on the stack has a pointer member, the struct and its pointer member are on the stack, and whatever the pointer points to is wherever it was allocated:

```cpp
struct Buffer {
  int* data;   // the pointer is part of the Buffer
  int size;
};

Buffer b{new int[3]{1, 2, 3}, 3};   // later: delete[] b.data;
```

```text
      stack                          free store
  +----------------+              +---+---+---+
  | b.data  [ •]---+------------> | 1 | 2 | 3 |
  | b.size  [ 3 ]  |              +---+---+---+
  +----------------+
```

This is also how `std::vector` works. The vector object (its pointer and bookkeeping) sits on the stack, and the elements sit in a free-store array that the vector allocates, grows, and releases for you. Everything in this lesson is what `std::vector` does under the hood.

## Recap

- A **stack** object lives until its scope ends. A **static** object lives for the whole run. A **free-store** object lives from `new` until you `delete` it. That last lifetime is called dynamic storage duration.
- The free store is C++'s region for `new`/`delete`. The "heap" of `malloc`/`free` is a separate family, and the two are never mixed.
- `new T{...}` creates one object on the free store, initializes it, and returns a `T*`. The object has no name. Plain `new int` leaves it uninitialized.
- A pointer variable is a named object on the stack. The object it points to can be on the free store. A function can return a `new`ed object's address safely, which is not true of the address of a local.
- `delete p;` ends the object and gives the memory back. It does not change `p`, which then dangles. `delete nullptr;` is harmless.
- `new T[n]` creates an array whose length `n` can be chosen at run time. The pointer does not remember `n`. Elements are indeterminate unless you write `{}` or give values.
- Release `new` with `delete` and `new[]` with `delete[]`. The compiler cannot check the match, and a mismatch is undefined behavior.
- `p->member` is shorthand for `(*p).member`.
