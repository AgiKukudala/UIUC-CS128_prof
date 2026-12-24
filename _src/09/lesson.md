---
summary: A struct bundles several related variables into one named type, so you can create, copy, pass to functions, and return them as a single value.
---

## Why structs matter

Suppose you are writing a program that keeps track of books. Each book has a title, a genre, a publication year, and a page count. With the types you have so far, every book is four separate variables, and every function that works on a book needs four separate parameters:

```cpp
void PrintBook(std::string title, std::string genre, int year, int pages);
```

This gets painful quickly. Two of the parameters are `int`s, so swapping `year` and `pages` at a call site compiles without complaint and silently produces nonsense. A function can only return one value, so a function like "find the oldest book" has no way to hand back all four pieces. And if you later add a fifth piece of information, every function signature in the program has to change.

A **struct** (short for *structure*) solves this. It lets you define a new type that bundles related variables together. After that, one `Book` variable holds all four pieces, and a function can take a `Book`, return a `Book`, or both.

## Defining a struct

You define a struct with the keyword `struct`, a name for the new type, and a braced list of variables. The closing brace is followed by a semicolon.

```cpp
#include <string>

struct Book {
  std::string title;
  std::string genre;
  int year;
  int pages;
};  // this semicolon is required
```

Each variable inside the braces is a **data member** (or just *member*) of the struct. `Book` has four members: two `std::string`s and two `int`s.

The definition does not create any variables. It teaches the compiler a new type named `Book`, the same way the compiler already knows what an `int` is. You create actual books (called **objects** or *instances* of the type) separately, and each one gets its own copy of all four members.

The course follows the Google C++ style guide for structs:

- The type name is `PascalCase`: `Book`, `BoundingBox`, `StudentRecord`.
- Member names are `snake_case`: `first_name`, `phone_number`.
- A struct holds **passive data**: values that sit together and carry information. A struct is not the place for rules like "this field must always be larger than that one," because any code that has a `Book` can change any member directly and break such a rule. Later in the course you will meet classes, which can protect their data. For now, use a struct when the pieces are independent of each other.

## Creating objects and using the dot operator

An object of a struct type is declared like any other variable: the type, then a name. To reach one member of the object, write the object's name, a dot, and the member's name. The dot is the **member access operator**.

```cpp
#include <iostream>
#include <string>

struct Book {
  std::string title;
  std::string genre;
  int year;
  int pages;
};

int main() {
  Book novel;
  novel.title = "Tide Tables";
  novel.genre = "mystery";
  novel.year = 2011;
  novel.pages = 280;

  std::cout << novel.title << " (" << novel.year << ")\n";
  novel.pages = novel.pages + 20;
  std::cout << novel.pages << " pages\n";
  return 0;
}
```

```output
Tide Tables (2011)
300 pages
```

`novel.pages` is an ordinary `int` variable that happens to live inside `novel`. You can read it, assign to it, pass it to a function, or use it in an expression, exactly as you would a standalone `int`. Two objects of the same struct type are independent: if you declared `Book other;`, then `other.pages` and `novel.pages` would be two different variables.

Notice the difference between the **type** and the **object**. `Book` is the blueprint, and `novel` is a thing built from it. `Book.pages` makes no sense, because there is no specific book to look in.

!!! warning "Common mistake: forgetting that members start with garbage"
    After `Book novel;`, the `std::string` members are empty, but the `int` members hold whatever bits happened to be in that memory. Reading `novel.year` before assigning it is undefined behavior. Either assign every member before you read it, or initialize the object when you declare it, as described next.

## Initializing with braces

Assigning members one line at a time is verbose and leaves a window where the object is half-filled. You can instead initialize every member at once with a braced list. This is called **uniform initialization** (or *brace initialization*).

```cpp
#include <iostream>
#include <string>

struct Book {
  std::string title;
  std::string genre;
  int year;
  int pages;
};

int main() {
  Book a = {"Tide Tables", "mystery", 2011, 280};
  Book b{"Salt Road", "travel", 1998, 344};  // the = is optional

  std::cout << a.title << ", " << a.year << "\n";
  std::cout << b.title << ", " << b.year << "\n";
  return 0;
}
```

```output
Tide Tables, 2011
Salt Road, 1998
```

The values in the braces are matched to the members **in the order the members were declared**, not by name. `"Tide Tables"` goes to `title` because `title` is first, `"mystery"` goes to `genre`, `2011` to `year`, and `280` to `pages`. The compiler checks that each value can be stored in the member it lines up with, but it cannot know what you meant. If you wrote `{"Tide Tables", "mystery", 280, 2011}`, both values are `int`s, so the code compiles and the book now has 280 as its year.

Brace initialization is also stricter than assignment about lossy conversions. Storing a `double` into an `int` member is an error inside braces, and so is supplying more values than there are members:

```cpp bad
Book c = {"Tide Tables", "mystery", 2011.5, 280};   // error: double cannot be narrowed to int
Book d = {"Tide Tables", "mystery", 2011, 280, 3};  // error: excess elements in struct initializer
```

If you supply fewer values than there are members, the remaining members are set to zero (or empty, for a `std::string`). That is legal, but compilers commonly warn about it, and a reader cannot tell whether you forgot a member or meant the default. An empty pair of braces, `Book e{};`, sets every member to zero or empty and is the clearest way to say "start blank."

### Default values for members

You can also give a member a default value right where it is declared. Any object that is created without an explicit value for that member starts with the default.

```cpp
#include <iostream>

struct Counter {
  int hits = 0;
  int misses = 0;
};

int main() {
  Counter plain;                 // both members use their defaults
  Counter mixed = {5, 2};        // explicit values replace the defaults
  std::cout << plain.hits << " " << plain.misses << "\n";
  std::cout << mixed.hits << " " << mixed.misses << "\n";
  return 0;
}
```

```output
0 0
5 2
```

This is the safest way to avoid the "members start with garbage" problem for members that have an obvious starting value.

## Structs are copied

A struct object behaves like the `int`s and `double`s you already know: it is a value. Assigning one struct to another copies every member, and afterwards the two objects are completely independent.

The same is true for function calls. A function parameter of struct type receives its own **copy** of the argument, so changes the function makes to the parameter's members never reach the caller. This is the same by-value behavior you saw with `int` parameters. To get a changed struct back to the caller, the function **returns** the new struct, and the caller stores it.

```cpp
#include <iostream>

struct Point {
  int x;
  int y;
};

void BrokenShift(Point p, int dx) {
  p.x += dx;  // changes this function's private copy only
}

Point Shift(Point p, int dx, int dy) {
  p.x += dx;
  p.y += dy;
  return p;  // hand the modified copy back
}

int main() {
  Point a = {1, 2};
  Point b = a;  // b gets its own copy of every member of a
  b.x = 100;
  std::cout << a.x << " " << b.x << "\n";

  BrokenShift(a, 5);
  std::cout << a.x << "\n";

  a = Shift(a, 5, 5);
  std::cout << a.x << ", " << a.y << "\n";
  return 0;
}
```

```output
1 100
1
6, 7
```

Reading the output line by line: changing `b.x` left `a.x` alone, so the first line is `1 100`. `BrokenShift` modified a copy that vanished when the function ended, so `a.x` is still `1`. `Shift` returned the updated copy, and the assignment `a = Shift(...)` stored it back into `a`, giving `6, 7`.

A function can return a struct, which is the easiest way to give a function more than one result. Instead of choosing between returning an `x` or a `y`, return a `Point`.

### Structs inside structs

A member can itself be a struct. Chain the dots to dig down one level at a time, and nest braces to initialize.

```cpp
#include <iostream>

struct Point {
  int x;
  int y;
};

struct Rectangle {
  Point top_left;
  Point bottom_right;
};

int main() {
  Rectangle r = {{0, 10}, {20, 0}};
  int width = r.bottom_right.x - r.top_left.x;
  int height = r.top_left.y - r.bottom_right.y;
  std::cout << width << " by " << height << "\n";
  return 0;
}
```

```output
20 by 10
```

`r.top_left` is a `Point`, so `r.top_left.y` is that point's `y` member. The inner braces `{0, 10}` initialize `top_left`, and `{20, 0}` initializes `bottom_right`.

## Struct definitions in header files

A struct definition has to be visible in every source file that uses the type. As with functions, the course puts the definition in a **header file** and has each source file `#include` it. The header is named after the type, in lowercase with underscores between words: `Book` lives in `book.hpp`, and a type named `BoundingBox` would live in `bounding_box.hpp`.

A header gets **include guards**, three preprocessor lines that make sure the definition is read only once per source file even if several headers include it. Without them, including the same header twice produces a "redefinition of struct" error.

```cpp
// book.hpp
#ifndef BOOK_HPP
#define BOOK_HPP

#include <string>

struct Book {
  std::string title;
  std::string genre;
  int year;
  int pages;
};

#endif
```

The header includes `<string>` itself because the struct uses `std::string`; a header should compile on its own, without depending on what the including file happened to include first. Any source file can then use the type:

```cpp nocheck
// main.cc
#include <iostream>

#include "book.hpp"

int main() {
  Book novel = {"Tide Tables", "mystery", 2011, 280};
  std::cout << novel.title << "\n";
  return 0;
}
```

Your own headers are included with double quotes (`"book.hpp"`), and standard library headers with angle brackets (`<string>`).

## What structs cannot do

When you define `Book`, you teach the compiler what a `Book` contains, but not how any operator should treat one. C++ does not guess. Using a struct object with an operator that has no meaning for it is a compile error.

```cpp bad
Book a = {"Tide Tables", "mystery", 2011, 280};
Book b = {"Tide Tables", "mystery", 2011, 280};

std::cout << a;      // error: no way to print a Book
if (a == b) {        // error: no way to compare two Books
  std::cout << "same\n";
}
```

The compiler reports messages like `invalid operands to binary expression ('ostream' and 'Book')` for the first and `invalid operands to binary expression ('Book' and 'Book')` for the second. The same applies to `!=`, `<`, `+`, and the rest.

Until you learn how to teach the compiler about those operators (operator overloading, later in the course), do the work yourself: print a struct by printing its members, and compare two structs by comparing their members one at a time.

```cpp
#include <iostream>
#include <string>

struct Book {
  std::string title;
  std::string genre;
  int year;
  int pages;
};

void PrintBook(Book b) {
  std::cout << b.title << " [" << b.genre << ", " << b.year << ", " << b.pages << " pages]\n";
}

bool SameBook(Book a, Book b) {
  return a.title == b.title && a.genre == b.genre && a.year == b.year && a.pages == b.pages;
}

int main() {
  Book a = {"Tide Tables", "mystery", 2011, 280};
  Book b = a;
  PrintBook(a);
  std::cout << SameBook(a, b) << "\n";
  b.pages = 300;
  std::cout << SameBook(a, b) << "\n";
  return 0;
}
```

```output
Tide Tables [mystery, 2011, 280 pages]
1
0
```

The comparison functions for `std::string` and `int` members already exist, so `SameBook` just combines them with `&&`. Printing a `bool` shows `1` for true and `0` for false.

!!! tip "Comparison rules are yours to write"
    A struct gives you the pieces, and you supply the logic. For a question like "which of two books comes first?", you must decide the rule yourself, for example "compare `year`, and break ties by `pages`", and then write the `if` statements that carry it out.

## Mistakes to watch for

**Forgetting the semicolon after the closing brace.** Every other `}` you have written ends a block, so this one is easy to forget. The error message often points at the line *after* the struct, not at the missing semicolon:

```cpp bad
struct Point {
  int x;
  int y;
}                     // error: expected ';' after struct

int main() {
  return 0;
}
```

**Writing the type name where the object name belongs.** `Book.year = 2011;` fails with "cannot use dot operator on a type". Declare an object first, then use its name.

**Mixing up the initializer order.** The braced list follows the order of declaration in the struct, not the order that feels natural. When two members have the same type, the compiler cannot catch a swap. Keep the struct definition in view when you write an initializer.

**Expecting a function to change the caller's struct.** The parameter is a copy. Return the modified struct and assign it back, as `Shift` did above.

**Reading members you never set.** `int` and `double` members of a default-declared object are indeterminate. Use braces, `{}`, or default member values.

## Recap

- A **struct** bundles related variables into one new type. The definition is `struct Name { members };`, and the semicolon after the closing brace is required.
- Type names are `PascalCase` and member names are `snake_case`. Use a struct for passive data with no rules between the fields.
- Declare an object like any variable (`Book novel;`) and reach its members with the dot operator (`novel.year`).
- Brace initialization (`Book a = {"Tide Tables", "mystery", 2011, 280};`) fills members in declaration order. Narrowing conversions and extra values are errors, and omitted trailing members become zero or empty.
- A member can have a default value (`int hits = 0;`). Without one, an `int` member of a plainly declared object holds garbage.
- Assignment, parameter passing, and `return` all copy the whole struct. A function that must change a struct returns the changed copy.
- Structs can contain structs; chain dots to reach inner members (`r.top_left.x`).
- Put each struct in its own header, named in lowercase with underscores, and wrap it in include guards.
- Operators such as `<<`, `==`, and `<` do not work on structs. Print and compare member by member until you learn to define those operators.
