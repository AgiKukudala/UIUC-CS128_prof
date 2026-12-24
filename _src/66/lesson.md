---
summary: Iterators are pointer-like objects that let one algorithm work on any container: begin() and end(), the three core operations, const iterators, and the forward, bidirectional, and random access categories.
---

## Why iterators exist

Searching a `std::vector` is easy because you can loop over indices. A `std::list` has no index, and a `std::set` has no useful one. If every algorithm had to know how every container stores its data, the library would need a separate `find` for each container, a separate `count`, a separate `reverse`, and so on for every pairing of algorithm and container.

The library avoids that with **iterators**. An iterator is an object that refers to one position inside a container and behaves like a pointer: you can read the element at that position, move to the next position, and compare positions. `std::find` is written against those few operations and nothing else, so one function works on all containers:

```cpp
#include <algorithm>
#include <iostream>
#include <list>
#include <set>
#include <vector>

int main() {
  std::vector<int> v = {3, 5, 10, 15, 20, 25, 30};
  std::list<int> l = {3, 5, 10, 15, 20, 25, 30};
  std::set<int> s = {3, 5, 10, 15, 20, 25, 30};

  auto vr = std::find(v.begin(), v.end(), 20);
  auto lr = std::find(l.begin(), l.end(), 20);
  auto sr = std::find(s.begin(), s.end(), 20);
  std::cout << *vr << " " << *lr << " " << *sr << "\n";

  auto missing = std::find(v.begin(), v.end(), 99);
  std::cout << (missing == v.end() ? "not found" : "found") << "\n";
  return 0;
}
```

```output
20 20 20
not found
```

`std::find` takes two iterators that mark the range to search and a value to look for. Notice what it returns: not the value `20`, but a **position** in the container, which the program dereferences with `*`. When the value is absent, `std::find` returns the iterator that marks the end of the range, and the program compares against `end()` to detect that.

The three containers have nothing in common on the inside:

```text
std::vector   [3][5][10][15][20][25][30]      elements side by side in memory

std::list      3 -> 5 -> 10 -> 15 -> 20 -> 25 -> 30     nodes joined by pointers

std::set               15                     a balanced binary search tree
                     /    \
                   5        25
                  / \      /  \
                 3  10   20    30
```

The container decides what each iterator operation means. "Advance" on a vector's iterator moves to the next address. On a list's iterator it follows the `next` pointer. On a set's iterator it steps to the next node of the tree in sorted order. The algorithm only asks the iterator to advance; the iterator knows how. So containers **produce** iterators, algorithms **consume** them, and neither side needs to know about the other.

## The three core operations

You have used the three operations for walking an array with a pointer since the pointers lesson: read with `*p`, advance with `++p`, and compare with `p != end` to see whether you have reached the end. An iterator is an object that supports the same three operations:

| Job | Pointer | Iterator |
| --- | --- | --- |
| Read the current element | `*p` | `*it` |
| Move to the next element | `++p` | `++it` |
| Check whether the walk is over | `p != end` | `it != end` |

Here is the same walk done both ways:

```cpp
#include <iostream>
#include <vector>

int main() {
  int array[] = {10, 20, 30};
  std::vector<int> vec = {10, 20, 30};

  for (int* p = array; p != array + 3; ++p) {
    std::cout << *p << " ";
  }
  std::cout << "\n";

  for (auto it = vec.begin(); it != vec.end(); ++it) {
    std::cout << *it << " ";
  }
  std::cout << "\n";
  return 0;
}
```

```output
10 20 30
10 20 30
```

An iterator is a **pure abstraction of a pointer**: the interface is the same and the representation varies. For a vector the iterator may be a thin wrapper around a plain pointer. For a list it wraps a pointer to a node. For a set it wraps whatever it needs to remember a position in the tree. An algorithm cannot tell the difference, and does not need to.

### An iterator remembers its position

An iterator is an object, and it carries **state**: whatever the container needs in order to represent "a position". Advancing changes that state. Two iterators into the same container are two independent objects, each with its own position, exactly like two pointers into the same array. Copying an iterator copies its position, which is how you save a place to come back to.

```cpp
#include <iostream>
#include <vector>

int main() {
  std::vector<int> numbers = {10, 20, 30, 40, 50};

  auto it1 = numbers.begin();
  ++it1;                          // second element
  auto it2 = numbers.begin();
  ++it2;
  ++it2;
  ++it2;                          // fourth element
  std::cout << *it1 << " " << *it2 << "\n";

  ++it1;                          // moves only it1
  std::cout << *it1 << " " << *it2 << "\n";

  ++it2;                          // moves only it2
  std::cout << *it1 << " " << *it2 << "\n";
  return 0;
}
```

```output
20 40
30 40
30 50
```

## begin() and end()

Every standard container has two member functions that return iterators. `begin()` returns an iterator to the first element. `end()` returns an iterator to the position **one past the last element**, where a hypothetical next element would go.

```text
  10    20    30    40    50    (one past)
  ^                             ^
  begin()                       end()
```

The range `[begin(), end())` is **half-open**: it includes the first position and excludes the last. The convention makes loops uniform. Start at `begin()`, keep going while the iterator is not `end()`, and stop the moment it is. If the container is empty, `begin()` equals `end()`, the condition is false immediately, and the body never runs. No special case is needed.

`end()` marks the boundary; it is not an element. Dereferencing it is undefined behavior.

The loop pattern is the same for every container. Only the iterator's type changes, and `auto` lets the compiler work that out. (The full type is something like `std::vector<int>::iterator`, which tells you nothing the loop does not already say.)

```cpp
#include <iostream>
#include <map>
#include <set>
#include <string>
#include <vector>

int main() {
  std::vector<int> v = {10, 20, 30};
  std::set<std::string> s = {"Charlie", "Alice", "Bob"};
  std::map<std::string, int> ages = {{"Alice", 22}, {"Bob", 19}, {"Charlie", 21}};

  for (auto it = v.begin(); it != v.end(); ++it) {
    std::cout << *it << "\n";
  }
  for (auto it = s.begin(); it != s.end(); ++it) {
    std::cout << *it << "\n";
  }
  for (auto it = ages.begin(); it != ages.end(); ++it) {
    std::cout << it->first << " is " << it->second << "\n";
  }

  std::vector<int> empty;
  std::cout << (empty.begin() == empty.end() ? "empty: begin == end" : "not empty") << "\n";
  return 0;
}
```

```output
10
20
30
Alice
Bob
Charlie
Alice is 22
Bob is 19
Charlie is 21
empty: begin == end
```

The set prints in sorted order because its iterator walks the tree in order, and the map does the same by key.

Each element of a `std::map` is a `std::pair` whose `.first` is the key and `.second` is the value, so `*it` is a pair. The arrow operator reads a member of the pointed-to object the same way it does for a pointer: `it->first` is shorthand for `(*it).first`.

!!! warning "Common mistake: looping with `<` instead of `!=`"
    `it < v.end()` happens to compile for a vector, because vector iterators can be ordered. It does not compile for a list, a set, or a map. Write `it != end` and the loop works on every container. Also never dereference an iterator you have not checked against `end()`: `*std::find(...)` on a value that is not there reads the one-past-the-end position.

## Read-only iteration

A regular iterator lets you read and write the element it refers to. A **`const_iterator`** has the same interface but forbids writing, the same distinction as `int&` versus `const int&`. Every container offers `cbegin()` and `cend()` for it. When the container itself is `const`, including when you receive it as a `const` reference parameter, `begin()` and `end()` return const iterators automatically, because letting you modify the elements would break the container's promise.

```cpp
#include <iostream>
#include <vector>

int Sum(const std::vector<int>& values) {
  int total = 0;
  for (auto it = values.begin(); it != values.end(); ++it) {
    total += *it;
  }
  return total;
}

int main() {
  std::vector<int> numbers = {10, 20, 30};
  auto it = numbers.begin();
  *it = 99;                              // a regular iterator can write
  std::cout << Sum(numbers) << "\n";
  return 0;
}
```

```output
149
```

Inside `Sum`, `values` is a `const` reference, so `values.begin()` yields a const iterator and `total += *it` is the only thing the loop can do with the elements. A write such as `*it = 0` would not compile.

```cpp bad
std::vector<int> numbers = {10, 20, 30};
auto cit = numbers.cbegin();
*cit = 99;   // error: *cit is a const int&, which cannot be assigned to
```

The guidance matches the guidance for references: if you do not need to modify the elements, use `cbegin()` and `cend()` (or take the container by `const` reference) and let the compiler catch any accidental write.

## Writing a generic Find

The algorithms in `<algorithm>` are ordinary function templates that take iterators as parameters. You can write a simplified `find` yourself with nothing but the three core operations:

```cpp
#include <iostream>
#include <list>
#include <set>
#include <vector>

template <typename Iterator, typename T>
Iterator Find(Iterator first, Iterator last, const T& value) {
  while (first != last) {
    if (*first == value) {
      return first;
    }
    ++first;
  }
  return last;
}

int main() {
  std::vector<int> v = {3, 5, 10, 15, 20};
  std::list<int> l = {3, 5, 10, 15, 20};
  std::set<int> s = {3, 5, 10, 15, 20};

  std::cout << *Find(v.begin(), v.end(), 15) << "\n";
  std::cout << *Find(l.begin(), l.end(), 15) << "\n";
  std::cout << *Find(s.begin(), s.end(), 15) << "\n";

  auto missing = Find(l.begin(), l.end(), 99);
  std::cout << (missing == l.end() ? "not found" : "found") << "\n";
  return 0;
}
```

```output
15
15
15
not found
```

The function walks forward one element at a time, dereferencing each position to compare with `value`. On a match it returns the iterator that refers to the element. If it reaches `last` without a match, it returns `last`, which is the "not found" signal.

The template parameter is what makes this work for every container. For `Find(v.begin(), v.end(), 15)` the compiler deduces `Iterator` as the vector's iterator type and generates a version of `Find` for it. For the list call it generates a different version for the list's iterator type. You write the source once, and the compiler produces one copy per iterator type. Any function that takes a pair of iterators and uses only the three core operations works on any container whose iterators support them. The library's own algorithms are longer and more careful about edge cases, but this is their skeleton.

## Range-based for, decoded

You have been writing range-based `for` loops for most of the semester. The compiler rewrites each one into an iterator loop. In effect, this loop

```cpp
for (const auto& name : names) {
  std::cout << name << "\n";
}
```

becomes the loop you now know how to write by hand:

```cpp
#include <iostream>
#include <string>
#include <vector>

int main() {
  std::vector<std::string> names = {"Alice", "Bob", "Charlie"};

  std::cout << "range-based for:\n";
  for (const auto& name : names) {
    std::cout << "  " << name << "\n";
  }

  std::cout << "iterator loop:\n";
  auto it = names.begin();
  auto end = names.end();
  while (it != end) {
    const auto& name = *it;
    std::cout << "  " << name << "\n";
    ++it;
  }
  return 0;
}
```

```output
range-based for:
  Alice
  Bob
  Charlie
iterator loop:
  Alice
  Bob
  Charlie
```

The shorthand uses `begin()`, `end()`, `*`, `!=`, and `++`, and nothing else. That is why range-based `for` accepts any type that has `begin()` and `end()` members returning iterators, including container classes you write yourself. The next lesson builds exactly that.

## Iterator categories

Not every algorithm walks forward one element at a time. `std::reverse` swaps the first element with the last, the second with the second-to-last, and so on until the two ends meet, so it must be able to step backward from the end. `std::sort` compares and swaps elements that are far apart, so it must be able to jump to position `i` directly. If a backward step meant re-walking the container from the start, or a jump meant stepping `i` times, those algorithms would do far more work than they promise.

An **iterator category** is a promise that certain operations complete in a single step on the iterators of a container. There are three categories, and each includes everything the one before it promises.

| Category | Adds | Operations |
| --- | --- | --- |
| **Forward** | (the core three) | `*it`, `++it`, `==`, `!=` |
| **Bidirectional** | stepping backward | forward operations plus `--it` |
| **Random access** | jumping and ordering | bidirectional operations plus `it + n`, `it - n`, `it[n]`, `<`, `>`, `<=`, `>=` |

The category is not an arbitrary choice by the container's author. It follows directly from the data structure:

| Container | Category | Why |
| --- | --- | --- |
| `std::vector`, `std::array` | Random access | Contiguous memory, so jumping is an address calculation |
| `std::list` | Bidirectional | Doubly linked: each node has `next` and `prev` |
| `std::set`, `std::map` | Bidirectional | Balanced tree: an in-order walk can go either way |
| `std::forward_list` | Forward | Singly linked: each node has only `next` |
| `std::unordered_set`, `std::unordered_map` | Forward | Hash buckets: one direction through the table |

A singly linked list cannot step backward because no `prev` pointer exists. A linked list cannot jump because jumping would mean walking from the front, which defeats the point. A vector can do everything because its elements are contiguous. The category reports what the layout physically allows.

```cpp
#include <forward_list>
#include <iostream>
#include <list>
#include <vector>

int main() {
  std::forward_list<int> fl = {10, 20, 30};
  auto f = fl.begin();
  ++f;                                    // forward: ++ is all you get
  std::cout << "forward_list: " << *f << "\n";

  std::list<int> l = {10, 20, 30};
  auto b = l.end();
  --b;                                    // bidirectional: -- works
  std::cout << "list, last: " << *b << "\n";
  --b;
  std::cout << "list, one before: " << *b << "\n";

  std::vector<int> v = {10, 20, 30, 40, 50};
  auto r = v.begin();                     // random access: jumps work
  std::cout << "vector: " << *(r + 3) << " " << r[2] << " " << *(v.end() - 1) << "\n";
  std::cout << "distance: " << (v.end() - v.begin()) << "\n";
  return 0;
}
```

```output
forward_list: 20
list, last: 30
list, one before: 20
vector: 40 30 50
distance: 5
```

Asking an iterator for an operation its category does not promise is a compile-time error:

```cpp bad
std::forward_list<int> fl = {10, 20, 30};
auto it = fl.end();
--it;                          // error: a forward iterator has no operator--

std::list<int> l = {10, 20, 30};
auto jumped = l.begin() + 2;   // error: a bidirectional iterator has no operator+
```

## Algorithms and containers

Every algorithm in `<algorithm>` documents the weakest category it accepts. If you pass iterators that do not meet that minimum, the code does not compile. You do not need to memorize the list. Ask what motion the algorithm needs, then ask what the container's layout allows:

- `std::find` and `std::count` scan forward, so any category works.
- `std::reverse` walks from both ends inward, so it needs at least bidirectional.
- `std::sort` compares and swaps far-apart elements, so it needs random access.

| | `std::find` | `std::reverse` | `std::sort` |
| --- | --- | --- | --- |
| `std::vector` | yes | yes | yes |
| `std::list` | yes | yes | **no** |
| `std::forward_list` | yes | **no** | **no** |

```cpp bad
std::list<int> l = {5, 3, 1, 4, 2};
std::sort(l.begin(), l.end());       // error: sort needs random access

std::forward_list<int> fl = {1, 2, 3};
std::reverse(fl.begin(), fl.end());  // error: reverse needs bidirectional
```

The compiler's message for these is long and points into the library's source, but the cause is always the one you can predict from the tables above.

When the standard algorithm cannot apply and the operation still makes sense for the container, the container usually provides its own version. `std::list` and `std::forward_list` have a `sort()` member function that uses merge sort, which needs only sequential access:

```cpp
#include <algorithm>
#include <iostream>
#include <list>

int main() {
  std::list<int> l = {5, 3, 1, 4, 2};

  l.sort();                              // member function, not std::sort
  for (int x : l) {
    std::cout << x << " ";
  }
  std::cout << "\n";

  std::reverse(l.begin(), l.end());      // list iterators are bidirectional
  for (int x : l) {
    std::cout << x << " ";
  }
  std::cout << "\n";
  return 0;
}
```

```output
1 2 3 4 5
5 4 3 2 1
```

!!! warning "Common mistake: changing a container while iterating over it"
    An iterator's state depends on the container's layout. If the layout changes underneath it, the iterator can refer to memory that is gone. Calling `push_back` on a vector may move all of its elements to a new block, and every iterator you held, including the saved `end()`, then refers to freed memory. Erasing the element an iterator points at has the same effect on that iterator. Do not add or remove elements in the middle of a loop that holds iterators into the same container.

## Recap

- An **iterator** is a pointer-like object that refers to a position in a container. Containers produce iterators and algorithms consume them, so one algorithm works on any container.
- The three core operations are `*it` (read), `++it` (advance), and `it != end` (compare). They are exactly the operations you use to walk an array with a pointer.
- An iterator carries **state**, its current position. Two iterators into one container are independent, and copying an iterator copies its position.
- `begin()` is the first element and `end()` is one past the last. The range `[begin(), end())` is half-open, so an empty container has `begin() == end()`. Never dereference `end()`.
- Loop with `!=`, not `<`, so the loop works on every container. For a `std::map`, `it->first` and `it->second` reach the key and value.
- `const_iterator`, from `cbegin()`, `cend()`, or any `const` container, allows advancing but forbids writing.
- Generic algorithms are templates over iterator types. `Find(first, last, value)` needs only `*`, `++`, and `!=`.
- The range-based `for` loop is shorthand for an iterator loop, which is why it works on any type with `begin()` and `end()`.
- The three categories are forward (`++`), bidirectional (adds `--`), and random access (adds `+`, `-`, `[]`, and ordering). The container's data structure decides the category.
- An algorithm compiles only if the iterators meet its minimum category: `find` accepts any, `reverse` needs bidirectional, `sort` needs random access.
