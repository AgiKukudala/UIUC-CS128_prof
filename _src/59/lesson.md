---
summary: Finish the forward iterator for the singly linked list with operator==, postfix operator++, a default constructor, operator->, and a const_iterator, then confirm it satisfies the standard forward iterator contract.
---

## What the contract still needs

Last lesson you built `SLLIterator<T>`: a class that wraps a `Node<T>*`, with `operator*`, prefix `operator++`, `operator!=`, and the six type aliases, plus `begin()` and `end()` on `SinglyLinkedList<T>`. That is enough for a range-based `for` loop. It is not yet a complete **forward iterator**, the category the iterator's `std::forward_iterator_tag` promises to be.

Algorithms are written against the full contract, not against the minimum that one loop happens to need. Code in the standard library may write `it == end` instead of `it != end`, may read and advance in one expression with `*it++`, may declare an iterator variable before it has a position, and may be handed a `const` container. Your iterator has to support all of that, or some algorithm somewhere will fail to compile.

C++20 lets you ask the compiler directly. The concept `std::forward_iterator` (in `<iterator>`) is true only for types that meet the requirements, so a `static_assert` turns "is my iterator complete?" into a compile-time check:

```cpp bad
// With last lesson's iterator, this fails to compile:
static_assert(std::forward_iterator<SLLIterator<int>>);
```

The compiler's explanation names a requirement the type does not meet. With the compiler used to check this lesson, the first one named for last lesson's iterator is the postfix `it++`. This lesson adds the missing pieces one at a time:

- `operator==`, the other half of equality.
- Postfix `operator++(int)`, which returns the old position.
- A default constructor, so an iterator can exist before it has a position.
- `operator->`, for member access on struct elements.
- A `const_iterator`, so a `const` list can still be traversed.

## Equality: `operator==`

You already have `operator!=`, which is true when two iterators are at different nodes. `operator==` is true when they are at the same node, and its body mirrors `!=` exactly:

```cpp
bool operator==(const SLLIterator& other) const { return node_ == other.node_; }
bool operator!=(const SLLIterator& other) const { return !(*this == other); }
```

The inequality now just negates the equality, so there is a single place that decides what "same position" means. As before, the comparison is between **node pointers**, not the data inside the nodes, and two iterators that are both `nullptr` are equal.

C++20 can also synthesize `a != b` from `operator==` on its own, so a C++20-only class could skip `operator!=`. This course writes both, which keeps the code explicit and behaves the same under older standards.

## Postfix increment: `operator++(int)`

Some code reads the current element and advances in a single expression, the way `*p++` does for a raw pointer. That needs the **postfix** form, `it++`. The two forms return different things:

| Form | Does | Expression's value |
| --- | --- | --- |
| `++it` (prefix) | advance, then return | the **new** position |
| `it++` (postfix) | save a copy, advance, return the copy | the **old** position |

```text
list:  10 -> 20 -> 30          it starts at 10

*++it   advances to 20 first, then reads        value 20, it at 20
*it++   copies the position (10), advances,
        then reads the copy                     value 10, it at 20
```

Both leave `it` at the second element. They differ in which position the surrounding expression sees.

```cpp
SLLIterator operator++(int) {
  SLLIterator old = *this;   // save the current position
  ++(*this);                 // advance using the prefix version
  return old;                // return the saved copy
}
```

The `int` parameter is a dummy. Its only job is to make the signature different from the prefix `operator++()` so that the compiler can tell the two apart; the compiler passes `0` and you never use it. Leave it **unnamed**. A named parameter that is never used triggers an unused-parameter warning, and this course compiles with `-Werror`.

Postfix returns by value (a copy), while prefix returns by reference, so postfix is slightly more expensive. Use `++it` whenever you do not need the old position, which includes every loop increment.

## The default constructor

The forward iterator contract requires that you can write `SLLIterator<int> it;` with no arguments. Code needs this to declare an iterator before it knows where it will point, the same way you might write `int x;` and assign inside an `if`. It also lets iterators live in containers and be stored as members before they are positioned.

Because you already defined a constructor that takes a `Node<T>*`, the compiler no longer generates a default one. You have to ask for it:

```cpp
SLLIterator() = default;   // node_ starts as nullptr
```

The member `Node<T>* node_ = nullptr;` already has a default initializer, so a default-constructed iterator holds `nullptr`. Such an iterator is valid for exactly two things: being assigned a real position later (`it = list.begin();`) and being compared with another default-constructed iterator, which is equal. Dereferencing it or advancing it is undefined behavior. Because both hold `nullptr`, this implementation also compares a default-constructed iterator equal to `end()`, but the standard promises only default-versus-default, so do not build logic on the other case.

## Member access: `operator->`

When the elements are structs, you often want one member of the current element. Without `operator->` you write `(*it).title`. With it you write `it->title`, the same notation as for a pointer. The implementation returns the **address** of the element:

```cpp
pointer operator->() const { return &(node_->data); }
```

Here is why returning an address is the right job. When the compiler sees `it->title`, it calls `it.operator->()`, which yields a `T*`, and then applies an ordinary built-in `->title` to that pointer:

```text
it->title                    what you wrote
(it.operator->())->title     the compiler calls your operator, then applies ->title to its result
(&(node_->data))->title      substitute the body: it returns the address of the element
node_->data.title            (&x)->y is the same as x.y
```

Two arrows resolve in sequence: your overloaded one, then the built-in one. For `std::map` iterators this is exactly what made `it->first` work in the introduction to iterators. Containers of `int` rarely need `operator->`, but containers of structs and classes depend on it.

!!! warning "Common mistake: returning the wrong thing from `operator->`"
    `operator->` must return a pointer to the element (or an object that itself has an `operator->`). Returning `node_->data` (the element, not its address) or `node_` (a pointer to the node, not the element) does not give you `it->title` on the element. Only `&(node_->data)` does.

The program below puts the pieces so far together. It is last lesson's iterator plus `operator==`, postfix `++`, a default constructor, and `operator->`, used on a list of `int`s and a list of structs:

```cpp
#include <cstddef>
#include <iostream>
#include <iterator>
#include <string>

template <typename T>
struct Node {
  T data;
  Node<T>* next = nullptr;
  Node(T value) : data(value) {}
};

template <typename T>
class SLLIterator {
 public:
  using iterator_category = std::forward_iterator_tag;
  using iterator_concept = std::forward_iterator_tag;
  using value_type = T;
  using difference_type = std::ptrdiff_t;
  using pointer = T*;
  using reference = T&;

  SLLIterator() = default;
  SLLIterator(Node<T>* node) : node_(node) {}

  reference operator*() const { return node_->data; }
  pointer operator->() const { return &(node_->data); }

  SLLIterator& operator++() {
    node_ = node_->next;
    return *this;
  }

  SLLIterator operator++(int) {
    SLLIterator old = *this;
    ++(*this);
    return old;
  }

  bool operator==(const SLLIterator& other) const { return node_ == other.node_; }
  bool operator!=(const SLLIterator& other) const { return !(*this == other); }

 private:
  Node<T>* node_ = nullptr;
};

template <typename T>
class SinglyLinkedList {
 public:
  SinglyLinkedList() = default;
  ~SinglyLinkedList() {
    while (head_ != nullptr) {
      Node<T>* next = head_->next;
      delete head_;
      head_ = next;
    }
  }
  SinglyLinkedList(const SinglyLinkedList&) = delete;
  SinglyLinkedList& operator=(const SinglyLinkedList&) = delete;

  void PushFront(const T& value) {
    Node<T>* node = new Node<T>(value);
    node->next = head_;
    head_ = node;
    ++size_;
  }

  unsigned int Size() const { return size_; }

  SLLIterator<T> begin() { return SLLIterator<T>(head_); }
  SLLIterator<T> end() { return SLLIterator<T>(nullptr); }

 private:
  Node<T>* head_ = nullptr;
  unsigned int size_ = 0;
};

struct Book {
  std::string title;
  int pages;
};

int main() {
  std::cout << std::boolalpha;

  SinglyLinkedList<int> numbers;
  numbers.PushFront(30);
  numbers.PushFront(20);
  numbers.PushFront(10);

  auto it = numbers.begin();
  std::cout << *it++ << "\n";           // postfix: reads 10, then moves
  std::cout << *it << "\n";             // now at 20
  std::cout << *++it << "\n";           // prefix: moves to 30, then reads
  ++it;
  std::cout << (it == numbers.end()) << "\n";

  SLLIterator<int> a;                   // default constructed
  SLLIterator<int> b;
  std::cout << (a == b) << "\n";
  a = numbers.begin();                  // assign a real position
  std::cout << *a << "\n";

  SinglyLinkedList<Book> shelf;
  shelf.PushFront({"Emma", 474});
  shelf.PushFront({"Dune", 612});
  for (auto bi = shelf.begin(); bi != shelf.end(); ++bi) {
    std::cout << bi->title << ": " << bi->pages << "\n";
  }
  shelf.begin()->pages += 1;            // write through operator->
  std::cout << (*shelf.begin()).pages << "\n";
  return 0;
}
```

```output
10
20
30
true
true
10
Dune: 612
Emma: 474
613
```

`*it++` prints 10 (the old position) and leaves `it` at 20, so the next line prints 20. `*++it` moves first and prints 30. After one more `++it`, the iterator is at `nullptr`, which equals `end()`. The two default-constructed iterators are equal, and after the assignment `a` reads like any other iterator. The book loop uses `->` to read two members, and `shelf.begin()->pages += 1` writes through the arrow, which works because `operator->` returns a non-const `T*`.

## Const iteration

Consider a function that only prints a list. Good design says it takes the list by `const` reference, which promises the caller that the function will not modify it:

```cpp
void PrintAll(const SinglyLinkedList<std::string>& list);
```

Inside, the function calls `list.begin()`. Last lesson's `begin()` is not marked `const`, so on a `const` list that call does not compile. Marking it `const` and returning the same `SLLIterator<T>` would compile, but it would be a hole in `const` correctness: that iterator's `operator*` returns `T&`, so the function could write `*it = "x"` and change an element it promised not to touch. A `const` list must hand out an iterator that cannot write.

The standard solution is a second iterator type, a **`const_iterator`**, whose `operator*` returns `const T&` and whose `operator->` returns `const T*`. It wraps the same `Node<T>*`, uses the same category tag, and has the same operator bodies. Only the return types differ.

### One class, two behaviors

You could copy the whole class and change the return types, but then every later bug fix has to be made twice. Templates remove the duplication: write the iterator once and let a parameter choose between mutable and read-only behavior.

The standard library provides `std::conditional_t` in `<type_traits>`. It selects between two **types** at compile time based on a `bool`, much as the ternary operator `condition ? a : b` selects between two **values** at run time:

```cpp
std::conditional_t<true,  const T&, T&>   // is const T&
std::conditional_t<false, const T&, T&>   // is T&
```

The selection happens entirely during compilation, with no run-time cost. Next, the iterator needs a condition to hand it. A template parameter does not have to be a type; it can be a compile-time value, such as a `bool`. This is a **non-type template parameter**. Add one, named `IsConst` by convention, and default it to `false`:

```cpp
template <typename T, bool IsConst = false>
class SLLIterator {
 public:
  using pointer   = std::conditional_t<IsConst, const T*, T*>;
  using reference = std::conditional_t<IsConst, const T&, T&>;
  // ...
  reference operator*() const { return node_->data; }
  pointer operator->() const { return &(node_->data); }
  // ... everything else unchanged
};
```

With `IsConst` false, `reference` is `T&` and the iterator can modify elements. With `IsConst` true, `reference` is `const T&` and it cannot. The function bodies do not change at all, because they only return what the aliases say. Because the default is `false`, existing code that says `SLLIterator<int>` still gets the mutable iterator without noticing the new parameter.

Defining these two functions below the class is a little awkward, because the return type is an alias that depends on the template parameters and needs `typename`:

```cpp
template <typename T, bool IsConst>
typename SLLIterator<T, IsConst>::reference
SLLIterator<T, IsConst>::operator*() const {
  return node_->data;
}
```

Defining them inside the class, as in this lesson's listings, avoids that.

### The container's side

The container gives the two iterator types readable names and provides both flavors of its range functions:

```cpp
using iterator       = SLLIterator<T>;          // IsConst defaults to false
using const_iterator = SLLIterator<T, true>;

iterator begin() { return iterator(head_); }
iterator end() { return iterator(nullptr); }
const_iterator begin() const { return const_iterator(head_); }
const_iterator end() const { return const_iterator(nullptr); }
const_iterator cbegin() const { return const_iterator(head_); }
const_iterator cend() const { return const_iterator(nullptr); }
```

Code that wants the type writes `SinglyLinkedList<int>::const_iterator`; the `SLLIterator<int, true>` spelling stays an implementation detail. When you call `begin()` on a non-`const` list, the non-`const` overload is chosen and you get a mutable `iterator`. When you call it on a `const` list, or through a `const` reference, the `const` overload is chosen and you get a `const_iterator` automatically. `cbegin()` and `cend()` always give const iterators, even from a non-`const` list.

### `const_iterator` is not a `const` iterator

These sound alike and are independent:

| | Can `++it`? | Can `*it = v`? |
| --- | --- | --- |
| `const_iterator` | yes | **no** (the element is read-only) |
| `const iterator` (an `iterator` variable declared `const`) | **no** (the iterator itself cannot change) | yes (the element is writable) |

```cpp bad
SinglyLinkedList<int> list;
const SinglyLinkedList<int>::iterator it = list.begin();
++it;       // error: it is const, so it cannot move
*it = 5;    // fine: the element is not const
```

A `const_iterator` travels but cannot write. A `const iterator` writes but cannot travel.

## The finished iterator

Here is what the two lessons built, and the lesson each piece came from:

| Member | Role | Added in |
| --- | --- | --- |
| `operator*` | Read (and, for `iterator`, write) the current element | Building a forward iterator |
| prefix `operator++` | Advance and return the new position | Building a forward iterator |
| `operator!=` | Compare positions | Building a forward iterator |
| six type aliases | Let algorithms inspect the iterator at compile time | Building a forward iterator |
| `operator==` | The other half of equality | this lesson |
| postfix `operator++(int)` | Advance and return the old position | this lesson |
| default constructor | Declare an iterator before assigning it | this lesson |
| `operator->` | Member access on struct elements | this lesson |
| `IsConst` and `const_iterator` | Read-only iteration over `const` lists | this lesson |

With every row in place, the `std::forward_iterator` check passes for both flavors, and ordinary algorithms work. This program contains the complete iterator and list, and uses `std::for_each`, `std::count`, `std::find`, and `std::accumulate` on it:

```cpp
#include <algorithm>
#include <cstddef>
#include <iostream>
#include <iterator>
#include <numeric>
#include <string>
#include <type_traits>

template <typename T>
struct Node {
  T data;
  Node<T>* next = nullptr;
  Node(T value) : data(value) {}
};

template <typename T, bool IsConst = false>
class SLLIterator {
 public:
  using iterator_category = std::forward_iterator_tag;
  using iterator_concept = std::forward_iterator_tag;
  using value_type = T;
  using difference_type = std::ptrdiff_t;
  using pointer = std::conditional_t<IsConst, const T*, T*>;
  using reference = std::conditional_t<IsConst, const T&, T&>;

  SLLIterator() = default;
  SLLIterator(Node<T>* node) : node_(node) {}

  reference operator*() const { return node_->data; }
  pointer operator->() const { return &(node_->data); }

  SLLIterator& operator++() {
    node_ = node_->next;
    return *this;
  }

  SLLIterator operator++(int) {
    SLLIterator old = *this;
    ++(*this);
    return old;
  }

  bool operator==(const SLLIterator& other) const { return node_ == other.node_; }
  bool operator!=(const SLLIterator& other) const { return !(*this == other); }

 private:
  Node<T>* node_ = nullptr;
};

template <typename T>
class SinglyLinkedList {
 public:
  using iterator = SLLIterator<T>;
  using const_iterator = SLLIterator<T, true>;

  SinglyLinkedList() = default;
  ~SinglyLinkedList() {
    while (head_ != nullptr) {
      Node<T>* next = head_->next;
      delete head_;
      head_ = next;
    }
  }
  SinglyLinkedList(const SinglyLinkedList&) = delete;
  SinglyLinkedList& operator=(const SinglyLinkedList&) = delete;

  void PushFront(const T& value) {
    Node<T>* node = new Node<T>(value);
    node->next = head_;
    head_ = node;
    ++size_;
  }

  unsigned int Size() const { return size_; }

  iterator begin() { return iterator(head_); }
  iterator end() { return iterator(nullptr); }
  const_iterator begin() const { return const_iterator(head_); }
  const_iterator end() const { return const_iterator(nullptr); }
  const_iterator cbegin() const { return const_iterator(head_); }
  const_iterator cend() const { return const_iterator(nullptr); }

 private:
  Node<T>* head_ = nullptr;
  unsigned int size_ = 0;
};

static_assert(std::forward_iterator<SLLIterator<int>>);
static_assert(std::forward_iterator<SLLIterator<int, true>>);

void Double(int& x) { x *= 2; }

int Total(const SinglyLinkedList<int>& list) {
  int total = 0;
  for (SinglyLinkedList<int>::const_iterator it = list.begin(); it != list.end(); ++it) {
    total += *it;
  }
  return total;
}

int main() {
  SinglyLinkedList<int> numbers;
  numbers.PushFront(20);
  numbers.PushFront(30);
  numbers.PushFront(20);
  numbers.PushFront(10);  // the list is 10, 20, 30, 20

  std::cout << "total: " << Total(numbers) << "\n";
  std::for_each(numbers.begin(), numbers.end(), Double);
  std::cout << "total after doubling: " << Total(numbers) << "\n";

  std::cout << "count of 40: " << std::count(numbers.cbegin(), numbers.cend(), 40) << "\n";
  auto it = std::find(numbers.begin(), numbers.end(), 60);
  std::cout << "found: " << *it << "\n";
  std::cout << "sum: " << std::accumulate(numbers.begin(), numbers.end(), 0) << "\n";

  const SinglyLinkedList<int>& view = numbers;
  auto first = view.begin();
  std::cout << "first via const view: " << *first << "\n";
  // *first = 0;     // would not compile: first is a const_iterator
  return 0;
}
```

```output
total: 80
total after doubling: 160
count of 40: 2
found: 60
sum: 160
first via const view: 20
```

The two `static_assert` lines are the proof of completeness: both the mutable and the read-only iterator satisfy the standard forward iterator concept. `Total` takes the list by `const` reference, so `list.begin()` returns a `const_iterator`, and its loop can read but not write. `std::for_each` receives mutable iterators, so `Double` can change each element through an `int&`. The standard algorithms rely only on the operators and aliases you wrote; they know nothing about nodes.

!!! warning "Common mistake: mixing `iterator` and `const_iterator`"
    `SLLIterator<int>` and `SLLIterator<int, true>` are two unrelated types as far as the compiler is concerned. `std::find(numbers.cbegin(), numbers.end(), 3)` on a non-`const` list passes one of each and does not compile. Use `cbegin()` with `cend()`, or `begin()` with `end()`. The standard containers add a conversion from `iterator` to `const_iterator` to make mixed calls work; this list does not.

## Recap

- The forward iterator contract is wider than the three operators a range-based `for` needs. `static_assert(std::forward_iterator<It>)` checks it at compile time.
- `operator==` compares node pointers. Define `operator!=` as `!(*this == other)`.
- Postfix `operator++(int)` saves a copy, advances with prefix `++`, and returns the copy by value. The dummy `int` is **unnamed**. Prefer `++it` when the old position is not needed.
- `SLLIterator() = default;` makes an iterator whose `node_` is `nullptr`. You must ask for it once another constructor exists. It may be assigned and compared with other default-constructed iterators, never dereferenced or advanced.
- `pointer operator->() const` returns `&(node_->data)`; the compiler then applies the built-in `->` to that address, so `it->member` works.
- A `const_iterator` has `reference` = `const T&` and `pointer` = `const T*`. Add `bool IsConst = false` to the template and select the types with `std::conditional_t<IsConst, const T&, T&>`; the operator bodies stay identical.
- The container names the types with `using iterator = SLLIterator<T>;` and `using const_iterator = SLLIterator<T, true>;`, and provides `begin()`, `end()`, their `const` overloads, `cbegin()`, and `cend()`.
- `const_iterator` can move but not write; a `const iterator` can write but not move.
- With every piece in place, the list works with range-based `for` and with standard algorithms such as `std::find`, `std::count`, `std::for_each`, and `std::accumulate`.
