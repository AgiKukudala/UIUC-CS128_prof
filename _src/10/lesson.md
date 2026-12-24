---
summary: std::vector and std::string hold a resizable sequence of values you can index, grow, shrink, loop over, and compare, which lets a program handle data whose amount is not known in advance.
---

## Why vectors and strings matter

Every variable you have declared so far holds exactly one value. That works until the amount of data is not known when you write the program. A grade report must handle a class of 12 students or 400. A text-processing program must handle a word of three letters or a paragraph of three thousand. You cannot declare `score1`, `score2`, `score3`, and so on, and you cannot write a loop over variables that have different names.

What you need is a single object that holds many values of the same type, remembers how many it holds, lets you reach each one by position, and grows when you add more. C++ provides two such containers in its standard library:

- `std::vector<T>` is a resizable sequence of values of any one type `T`.
- `std::string` is a resizable sequence of characters, specialized for text.

The two behave alike, so most of what you learn about one applies to the other. This lesson covers the vector first, then shows how the string reuses the same tools and adds a few of its own.

## Declaring a vector

To use a vector, include `<vector>`. The type of the elements goes in angle brackets after `std::vector`, so `std::vector<int>` is a vector of `int`s and `std::vector<double>` is a vector of `double`s.

```cpp
#include <iostream>
#include <vector>

int main() {
  std::vector<int> empty;                  // no elements
  std::vector<int> zeros(5);               // five ints, each 0
  std::vector<double> halves(3, 0.5);      // three doubles, each 0.5
  std::vector<int> scores = {90, 85, 72};  // three listed values

  std::cout << empty.size() << " " << zeros.size() << " " << halves.size() << " "
            << scores.size() << "\n";
  return 0;
}
```

```output
0 5 3 3
```

| Declaration | What you get |
| --- | --- |
| `std::vector<int> v;` | an empty vector |
| `std::vector<int> v(n);` | `n` elements, each set to zero (empty for strings, `false` for `bool`) |
| `std::vector<int> v(n, x);` | `n` elements, each a copy of `x` |
| `std::vector<int> v = {a, b, c};` | exactly the listed elements, in order |

Unlike a plain `int` variable, the elements created by `v(n)` are never garbage: the vector sets them to zero for you.

!!! warning "Common mistake: parentheses and braces are different"
    With two integers, `std::vector<int> a(3, 7);` means "three elements, each 7". But `std::vector<int> b{3, 7};` means "two elements, 3 and 7". Braces always list the elements.

    ```cpp
    #include <iostream>
    #include <vector>

    int main() {
      std::vector<int> a(3, 7);
      std::vector<int> b{3, 7};
      std::cout << a.size() << " " << b.size() << "\n";
      return 0;
    }
    ```

    ```output
    3 2
    ```

## Growing a vector

The most common way to fill a vector is to start empty and add elements one at a time with **`push_back`**, which appends a value at the end and makes the vector one element larger. You never have to say how big the vector will be, which is exactly what you need when reading data of unknown length.

This program reads integers until it sees the sentinel value `-1`. (`std::cin >> value` reads the next whitespace-separated integer from the input; it is covered in detail in a later lesson.)

```cpp
#include <iostream>
#include <vector>

int main() {
  std::vector<int> numbers;
  int value = 0;
  while (true) {
    std::cin >> value;
    if (value == -1) {
      break;
    }
    numbers.push_back(value);
  }
  std::cout << "read " << numbers.size() << " numbers\n";
  return 0;
}
```

```input
4 8 15 16 23 42 -1
```

```output
read 6 numbers
```

The sentinel itself is never added to the vector: the `break` happens before `push_back`. Each `push_back` increases `size()` by one. Behind the scenes the vector keeps its elements together in one block of memory and moves them to a larger block when it runs out of room, so you never manage the storage yourself.

## Size and indexing

**`size()`** returns the number of elements, and **`empty()`** returns `true` when there are none. Elements are reached by **index**, their position counted from zero. A vector with five elements has valid indices `0` through `4`, and in general `0` through `size() - 1`.

```text
index:    0     1     2     3     4
value:  [ 11 ] [ 20 ] [ 30 ] [ 40 ] [ 50 ]
```

You can read or write an element with the **subscript operator** `v[i]`:

```cpp
#include <iostream>
#include <vector>

int main() {
  std::vector<int> v = {10, 20, 30, 40, 50};
  v[0] = 11;
  std::cout << v[0] << " " << v[2] << " " << v.back() << "\n";
  return 0;
}
```

```output
11 30 50
```

`v.back()` is the last element and `v.front()` is the first. Like `v[i]`, they are only valid when the vector is not empty.

**Indexing does not check that the index is valid.** If `i` is out of range, `v[i]` is undefined behavior: it may crash, or it may quietly read or overwrite memory that belongs to something else. The alternative `v.at(i)` checks the index and, when it is out of range, throws an exception (`std::out_of_range`) that stops the program with an error message instead of corrupting memory. The course uses `v[i]` and expects you to keep indices in range yourself, because the memory tools you will meet can then point at the exact line that went wrong.

!!! warning "Common mistake: creating elements by indexing"
    ```cpp
    std::vector<int> v;
    v[0] = 5;   // wrong: v has no elements yet, so index 0 is out of range
    ```
    Indexing can only reach elements that already exist. Add the element with `v.push_back(5)`, or declare the vector with a size, as in `std::vector<int> v(1);`.

### The type of an index: `size_t`

`size()` returns a value of type `size_t`, an **unsigned** integer type large enough for the size of any container. Declare your index variables as `size_t` too. Comparing a signed `int` index against `size()` typically makes the compiler warn (`-Wsign-compare`), and unsigned arithmetic has a trap of its own, shown in the next section.

## Visiting every element

The standard loop runs an index from `0` while it is less than `size()`:

```cpp
#include <iostream>
#include <vector>

int main() {
  std::vector<int> planes = {757, 767, 747, 777};
  for (size_t i = 0; i < planes.size(); ++i) {
    std::cout << i << ": " << planes[i] << "\n";
  }
  return 0;
}
```

```output
0: 757
1: 767
2: 747
3: 777
```

When you only need the values and not the positions, a **range-based for loop** is shorter and cannot go out of bounds. In `for (int p : planes)`, the variable `p` takes a copy of each element in turn.

```cpp
int total = 0;
for (int p : planes) {
  total += p;   // total is 3048 after the loop
}
```

Because `p` is a copy, assigning to it does not change the vector. To modify elements, use the index loop and assign to `v[i]`.

A vector cannot be sent to `std::cout` directly (there is no `<<` for it, just as for a struct), so printing one means looping. This small function is used in the examples below:

```cpp
void PrintVector(std::vector<int> v) {
  std::cout << "[";
  for (size_t i = 0; i < v.size(); ++i) {
    if (i > 0) {
      std::cout << ", ";
    }
    std::cout << v[i];
  }
  std::cout << "]\n";
}
```

!!! warning "Common mistake: counting down with an unsigned index"
    A `size_t` can never be negative. The obvious backward loop is therefore broken:

    ```cpp
    for (size_t i = v.size() - 1; i >= 0; --i) {   // wrong
      std::cout << v[i] << " ";
    }
    ```

    The test `i >= 0` is always true. After `i` reaches 0, `--i` wraps around to the largest possible `size_t` and the loop reads far out of bounds. Also, if `v` is empty, `v.size() - 1` wraps around immediately. Count from `size()` down to 1 and subtract one when you index:

    ```cpp
    for (size_t i = v.size(); i > 0; --i) {
      std::cout << v[i - 1] << " ";
    }
    ```

    This version works for an empty vector too, because the body never runs.

## Removing elements

**`pop_back()`** removes the last element, and **`clear()`** removes all of them. To remove the element at index `i`, write `v.erase(v.begin() + i)`. Everything after it shifts one position to the left, and the vector gets one element shorter. (`v.begin()` marks the first element, and adding `i` moves to the element at index `i`; you only need to know this exact form for now.)

Erasing inside a loop is where things go wrong. After `erase`, the next element slides into index `i`, but the `++i` at the end of the loop moves past it without looking.

```cpp
#include <iostream>
#include <vector>

void PrintVector(std::vector<int> v) {
  std::cout << "[";
  for (size_t i = 0; i < v.size(); ++i) {
    if (i > 0) {
      std::cout << ", ";
    }
    std::cout << v[i];
  }
  std::cout << "]\n";
}

int main() {
  // Goal: remove the even numbers.
  std::vector<int> buggy = {2, 4, 5, 6};
  for (size_t i = 0; i < buggy.size(); ++i) {
    if (buggy[i] % 2 == 0) {
      buggy.erase(buggy.begin() + i);
    }
  }
  PrintVector(buggy);

  // Fix 1: only advance the index when nothing was erased.
  std::vector<int> fixed = {2, 4, 5, 6};
  size_t i = 0;
  while (i < fixed.size()) {
    if (fixed[i] % 2 == 0) {
      fixed.erase(fixed.begin() + i);
    } else {
      ++i;
    }
  }
  PrintVector(fixed);

  // Fix 2 (preferred): build a new vector of the elements you keep.
  std::vector<int> original = {2, 4, 5, 6};
  std::vector<int> odds;
  for (int x : original) {
    if (x % 2 != 0) {
      odds.push_back(x);
    }
  }
  PrintVector(odds);
  return 0;
}
```

```output
[4, 5]
[5]
[5]
```

In the buggy loop, erasing `2` at index 0 slides `4` into index 0, but the loop moves on to index 1 (`5`), so the `4` is never tested and survives. The `while` version stays on the same index after an erase. The third version never erases at all: when you need "the elements that satisfy some condition," copying the ones you want into a new vector is simpler and harder to get wrong, which is why the course prefers it.

## Copying and comparing vectors

Assigning one vector to another copies every element, and the two vectors are independent afterward. A function parameter of type `std::vector<int>` also receives its own copy, so, as with `int` parameters, changes inside the function do not reach the caller. To give a modified vector back, return it.

```cpp
#include <iostream>
#include <vector>

std::vector<int> Doubled(std::vector<int> v) {
  for (size_t i = 0; i < v.size(); ++i) {
    v[i] = v[i] * 2;
  }
  return v;
}

int main() {
  std::vector<int> a = {1, 2, 3};
  std::vector<int> b = a;
  b[0] = 99;
  std::cout << (a == b) << "\n";

  b[0] = 1;
  std::cout << (a == b) << "\n";

  std::vector<int> c = Doubled(a);
  std::cout << a[2] << " " << c[2] << "\n";
  return 0;
}
```

```output
0
1
3 6
```

The operators `==` and `!=` compare whole vectors: two vectors are equal when they have the same size and every pair of elements at the same index is equal. Order matters, so `{1, 2, 3}` is not equal to `{3, 2, 1}`. (The operator `<` also works and compares element by element from the front, like a dictionary.) Printing a `bool` gives `1` for true and `0` for false.

!!! tip "You will see `const std::vector<int>&` in course code"
    Some function signatures you will meet write the parameter as `const std::vector<int>& v`. That form passes the vector without copying it and promises not to change it; the lesson on references explains how. For a function that only reads its vector, it behaves the same as the by-value form used here.

## Working with std::string

To use strings, include `<string>`. A string literal such as `"Howdy"` can initialize one, and an empty string is just a declaration with no value:

```cpp
std::string greeting = "Howdy";   // five characters
std::string empty;                // zero characters
std::string line(3, '-');         // "---": three copies of one character
```

The elements of a string are **characters**, of type `char`. A single character is written in single quotes (`'a'`) and a string in double quotes (`"a"`). These are different types, and mixing them up is a common source of compile errors.

Almost everything you just learned about vectors works on strings in the same way: `size()`, `empty()`, `s[i]` to read or write a character, `s.at(i)`, `push_back(c)` to append one character, `pop_back()`, `clear()`, `s.erase(s.begin() + i)`, `==`, `!=`, and range-based `for` over the characters. Here is a string being built one character at a time:

```cpp
#include <iostream>
#include <string>

int main() {
  std::string greeting = "Howdy, World!";
  std::string first_word;
  for (size_t i = 0; i < greeting.size(); ++i) {
    if (greeting[i] == ',') {
      break;
    }
    first_word.push_back(greeting[i]);
  }
  std::cout << first_word << " has " << first_word.size() << " letters\n";
  return 0;
}
```

```output
Howdy has 5 letters
```

Unlike a vector, a string can be printed directly with `<<`.

### Concatenation

**Concatenation** joins strings end to end. The `+` operator builds a new string from two, and `+=` appends to an existing one. Both accept another string, a string literal, and (for `+=`) a single `char`.

```cpp
#include <iostream>
#include <string>

int main() {
  std::string first = "Howdy, ";
  std::string second = "World";
  std::string joined = first + second;   // a new string
  joined += '!';                         // append one character
  joined += " Bye.";                     // append a literal
  std::cout << joined << "\n";
  std::cout << std::to_string(40 + 2) + " is the answer\n";
  return 0;
}
```

```output
Howdy, World! Bye.
42 is the answer
```

`std::to_string` converts a number to its text. At least one side of `+` must be a `std::string`; adding two literals, as in `"Howdy" + ", "`, does not compile.

### Characters are small integers

A `char` stores a character code, so you can compare characters and do arithmetic on them. In ASCII, the letters `'a'` through `'z'` have consecutive codes, `'A'` through `'Z'` do too, and so do the digits. That gives you range tests, `c - '0'` turns a digit character into its numeric value, and `static_cast<char>('0' + d)` turns a digit value `d` (0 to 9) back into its character.

```cpp
#include <iostream>
#include <string>

int main() {
  std::string word = "Hello, World 42!";
  int letters = 0;
  int digit_total = 0;
  for (char c : word) {
    if ((c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z')) {
      letters += 1;
    } else if (c >= '0' && c <= '9') {
      digit_total += c - '0';
    }
  }
  std::cout << letters << " " << digit_total << "\n";
  std::cout << static_cast<char>('0' + digit_total) << "\n";   // 6 as a character
  return 0;
}
```

```output
10 6
6
```

The ten letters are `Hello` and `World`, and the digits `4` and `2` add up to 6, which the last line prints as the character `'6'`. The header `<cctype>` provides ready-made helpers such as `std::isalpha` and `std::toupper`, but the range tests above are all you need for now.

### Comparing, searching, and slicing

Strings compare with `==` and `<`. The order is by character code, character by character, so all uppercase letters sort before all lowercase letters.

Two more members are worth knowing. `s.find(x)` returns the index of the first occurrence of the character or substring `x`, or the special value `std::string::npos` if there is none. `s.substr(start, count)` returns a new string of `count` characters beginning at index `start`; leave out `count` to take everything from `start` to the end.

```cpp
#include <iostream>
#include <string>

int main() {
  std::string path = "notes/week2.txt";
  size_t slash = path.find('/');
  std::string folder = path.substr(0, slash);
  std::string file = path.substr(slash + 1);
  std::cout << folder << " " << file << "\n";

  if (path.find('#') == std::string::npos) {
    std::cout << "no #\n";
  }

  std::string a = "apple";
  std::string b = "Banana";
  std::cout << (a < b) << " " << (b < a) << " " << (a == "apple") << "\n";
  return 0;
}
```

```output
notes week2.txt
no #
0 1 1
```

`'B'` has a smaller code than `'a'`, so `"Banana" < "apple"`. Always compare the result of `find` with `std::string::npos`; do not treat it as an ordinary index.

Removing characters follows the vector advice: erasing inside a loop shifts later characters and invites the same skipped-element bug. To delete punctuation, build a new string with the characters you keep.

```cpp
#include <iostream>
#include <string>

int main() {
  std::string text = "Howdy,! World!";
  std::string cleaned;
  for (char c : text) {
    if (c != ',' && c != '!') {
      cleaned += c;
    }
  }
  std::cout << cleaned << "\n";
  return 0;
}
```

```output
Howdy World
```

Both containers have many more members, and a reference such as cppreference.com lists them all; what is above is enough for this course.

## Recap

- `std::vector<T>` (from `<vector>`) is a resizable sequence of `T`; `std::string` (from `<string>`) is a resizable sequence of `char`.
- Declare a vector empty, with a size (`v(n)`, elements start at zero), with a size and value (`v(n, x)`), or with a braced list. `v(3, 7)` and `v{3, 7}` are different.
- `push_back` appends. `pop_back` removes the last element. `erase(v.begin() + i)` removes the one at index `i`. Prefer building a new container over erasing inside a loop.
- Indices start at 0 and the last valid index is `size() - 1`. `v[i]` does not check bounds; out of range is undefined behavior. `v.at(i)` checks and throws.
- `size()` returns an unsigned `size_t`. Use `size_t` for indices, count backward with `for (size_t i = v.size(); i > 0; --i)` and `v[i - 1]`, and never write `i >= 0` for an unsigned `i`.
- Loop with `for (size_t i = 0; i < v.size(); ++i)` when you need the position or want to modify elements, and with `for (T x : v)` when you only need the values.
- Assignment and by-value parameters copy the whole container. Return the container to hand a changed one back.
- `==` and `!=` compare two vectors (or strings) by size and then element by element; vectors cannot be printed with `<<`.
- Strings add `+` and `+=` for concatenation, `find` and `substr` for searching and slicing, and character tests such as `c >= 'a' && c <= 'z'` and `c - '0'`. A `char` uses single quotes; a string uses double quotes.
