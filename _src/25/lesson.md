---
summary: A pointer is a variable that stores the address of another object, which lets you read and change that object from somewhere else in your program.
---

## Why pointers matter

Every function you have written so far works on **copies**. When you call `Heal(health)`, the function receives its own private copy of `health`, and nothing it does to that copy can reach the caller's variable. Most of the time that isolation is exactly what you want. Sometimes it is the problem: you want a function to update a score, swap two values, or fill in a result that lives in the caller.

Pointers solve this. Instead of handing a function a copy of a value, you hand it the **location** of the original. Anyone holding the location can go there and read or change what they find.

Pointers are also the foundation for most of what comes later in this course. Arrays, dynamic memory, linked lists, and trees are all built by storing addresses and following them. Getting comfortable with the three operations in this lesson (take an address, store it, follow it) pays off for the rest of the semester.

## A quick review: objects live at addresses

When you define a variable, the program sets aside a region of memory to hold its value. C++ calls that region an **object**. Every object has four properties worth keeping straight:

| Property | Meaning | Example for `int score = 90;` |
| --- | --- | --- |
| Name | How your code refers to it | `score` |
| Type | How to interpret its bytes and how many there are | `int` |
| Value | What is currently stored | `90` |
| Address | Where in memory it lives | something like `0x16fdff04c` |

You have used the first three constantly. The fourth, the address, has been there all along; you just never needed it. Memory is a long row of numbered bytes, and an object's address is the number of its first byte.

The **address-of operator** `&` asks an object where it lives:

```cpp
#include <iostream>

int main() {
  int score = 90;
  std::cout << "value:   " << score << "\n";
  std::cout << "address: " << &score << "\n";
  return 0;
}
```

```text
value:   90
address: 0x16fdff04c
```

The address prints in hexadecimal, and it will be different on your machine and often different each time you run the program. You never need to know the actual number. What matters is that the address is a value, and values can be stored in variables.

## What a pointer is

A **pointer** is a variable whose value is the address of another object. That is the whole definition. A pointer is an ordinary object with its own name, type, value, and address; the only special thing is that its value is somebody else's location.

```text
  name      address     value
  -----     -------     ------
  score     0x1000      90
  p         0x1008      0x1000  ───►  "go look at score"
```

We say that `p` **points to** `score`. Because `p` knows where `score` lives, code that has `p` can reach `score` without using the name `score` at all. That is called **indirect access**, or **indirection**.

## Declaring and initializing a pointer

To declare a pointer, write the type of the object it will point to, then `*`, then the pointer's name:

```cpp
int score = 90;
int* p = &score;   // p is a "pointer to int"; it holds the address of score
```

Read `int* p` right to left: "`p` is a pointer to an `int`." The type of `p` is `int*`, not `int`. The pointed-to type is part of the pointer's type, and the compiler enforces it:

```cpp bad
#include <string>

int main() {
  int score = 90;
  int* a = score;          // error: score is an int, not an address
  double* b = &score;      // error: &score is an int*, not a double*
  std::string* c = &score; // error: wrong pointed-to type
  return 0;
}
```

The pointed-to type matters because it tells the compiler what it will find at that address: how many bytes to read and how to interpret them.

### The null pointer

A pointer does not have to point at anything. The keyword `nullptr` is the value that means "this pointer points to nothing":

```cpp
int* p = nullptr;   // p exists, but it does not point to any object yet
```

Always initialize your pointers. If you have a real address, use it. If you do not have one yet, use `nullptr`. A pointer you leave uninitialized holds whatever garbage bits were already in memory, and there is no way to tell that garbage from a real address.

## Dereferencing: following the pointer

Storing an address is only useful if you can follow it. The **dereference operator** `*`, placed in front of a pointer in an expression, means "the object this pointer points to."

```cpp
#include <iostream>

int main() {
  int score = 90;
  int* p = &score;   // p holds the address of score

  std::cout << "score = " << score << "\n";
  std::cout << "*p    = " << *p << "\n";   // read through the pointer

  *p = 95;                                 // write through the pointer
  std::cout << "score = " << score << "\n";
  return 0;
}
```

```output
score = 90
*p    = 90
score = 95
```

The expression `*p` is not a copy of `score`. It **is** `score`, reached by a different route. Reading `*p` reads `score`, and assigning to `*p` assigns to `score`. Anything you can do with an `int` variable you can do with `*p`: `*p += 5`, `(*p)++`, `if (*p % 2 == 0)`, and so on.

### Changing the pointer versus changing what it points to

There are two different things you can assign to, and mixing them up is the most common pointer bug:

- `*p = 20;` changes the **object `p` points to**. The pointer still points to the same place.
- `p = &other;` changes **the pointer itself**. It now points somewhere new, and the old object is untouched.

```cpp
#include <iostream>

int main() {
  int a = 1;
  int b = 2;
  int* p = &a;

  *p = 10;    // a becomes 10
  p = &b;     // p now points to b; a keeps its value
  *p = 20;    // b becomes 20

  std::cout << "a = " << a << ", b = " << b << "\n";
  return 0;
}
```

```output
a = 10, b = 20
```

## The two meanings of `*`

The `*` character does two unrelated jobs, and which one it is doing depends only on where it appears.

| Where it appears | What it is called | What it means | Example |
| --- | --- | --- | --- |
| In a **declaration**, after a type | Pointer declarator | "This variable is a pointer" | `int* p = &score;` |
| In an **expression**, before a pointer | Dereference operator | "The object this points to" | `*p = 95;` |

In `int* p = &score;` nothing is being dereferenced. The `*` is part of the type, and the `=` initializes `p` (the pointer) with an address. In `*p = 95;` there is no type in front, so the `*` is an operation on an existing pointer, and the `=` assigns to the pointed-to `int`.

The same split applies to `&`: in a declaration it means something else (a reference, which you will meet soon), and in an expression in front of an object it means address-of.

!!! warning "Common mistake: declaring two pointers on one line"
    The `*` attaches to the variable name, not to the type. This line declares one pointer and one plain `int`:

    ```cpp
    int* p, q;   // p is an int*, but q is just an int
    ```

    Declare one pointer per line and the problem never comes up.

## Pointers as function parameters

Here is the payoff. A function whose parameter is a pointer receives an address, and by dereferencing it the function can change an object that belongs to its caller.

```cpp
#include <iostream>

void AddOneByValue(int n) { n = n + 1; }       // changes a private copy

void AddOneByPointer(int* n) { *n = *n + 1; }  // changes the caller's object

int main() {
  int count = 5;

  AddOneByValue(count);
  std::cout << "after by-value:   " << count << "\n";

  AddOneByPointer(&count);
  std::cout << "after by-pointer: " << count << "\n";
  return 0;
}
```

```output
after by-value:   5
after by-pointer: 6
```

Notice the call site: `AddOneByPointer(&count)`. The `&` is a visible signal to anyone reading the code that this function might modify `count`.

The pointer itself is still passed by value. The function gets its own copy of the *address*. Reassigning that copy inside the function (`n = nullptr;`) would not affect the caller; only writing through it (`*n = ...`) does.

## Guarding against `nullptr`

Dereferencing a null pointer is **undefined behavior**. In practice the program usually crashes with a segmentation fault, but the language makes no promise about what happens. A function that accepts a pointer cannot assume the caller passed a real address, so check before you dereference:

```cpp
#include <iostream>
#include <stdexcept>

void Reset(int* value) {
  if (value == nullptr) {
    throw std::invalid_argument("null pointer");
  }
  *value = 0;
}

int main() {
  int lives = 3;
  Reset(&lives);
  std::cout << "lives = " << lives << "\n";

  try {
    Reset(nullptr);
  } catch (const std::invalid_argument& e) {
    std::cout << "caught: " << e.what() << "\n";
  }
  return 0;
}
```

```output
lives = 0
caught: null pointer
```

Do the null check **first**, before any other work. That way a bad call leaves everything exactly as it was.

!!! tip "Comparing pointers compares addresses"
    `p == q` asks "do these point to the same object?" To ask "do the objects they point to hold equal values?" you must dereference both: `*p == *q`. Two different variables can hold the same value, and those two questions then have different answers.

## Mistakes to watch for

**Using an uninitialized pointer.** `int* p; *p = 5;` writes to a random location. Initialize every pointer, with `nullptr` if nothing better is available.

**Dereferencing without checking.** If a pointer could be null (for example, it is a function parameter), test it before `*p`.

**Assigning a value where an address is needed, or the reverse.** `p = 5;` does not compile, because `5` is not an address. `*p = &x;` does not compile either, because `*p` is an `int` and `&x` is an address. When the compiler complains about converting between `int` and `int*`, you have the levels of indirection mixed up.

**Meaning `*p = b` but writing `p = &b`.** The first copies a value into the object you already point to. The second abandons that object and points somewhere else. Decide which one you want before you type.

**Holding on to an address after its object is gone.** A pointer does not keep its target alive. If a function returns the address of one of its own local variables, that variable no longer exists when the caller receives the pointer. This is called a dangling pointer, and you will study it in detail when you get to the stack.

## Recap

- Every object has a name, a type, a value, and an **address**. `&object` gives you the address.
- A **pointer** is a variable that stores an address. `int* p = &score;` makes `p` point to `score`.
- `*p` in an expression **dereferences** the pointer: it is the pointed-to object itself, for both reading and writing.
- `*` after a type in a declaration makes a pointer; `*` before a pointer in an expression follows it. Same symbol, different jobs.
- `*p = v` changes the target. `p = &other` re-aims the pointer.
- Passing a pointer to a function lets the function modify the caller's object.
- `nullptr` means "points to nothing." Never dereference it; check first and throw `std::invalid_argument` if a null pointer is not acceptable.
- `p == q` compares addresses. `*p == *q` compares values.
