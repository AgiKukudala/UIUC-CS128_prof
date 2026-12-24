---
summary: Build a forward iterator for a singly linked list you wrote yourself: a class that holds a node pointer, operator*, prefix operator++, operator!=, the container's begin() and end(), and the six type aliases.
---

## From using to building

In the last lesson you used iterators. You received them from `begin()`, passed them to algorithms, and wrote a generic `Find` that needs only three operations on its iterators: dereference, advance, and compare. This lesson is the other side of the contract. You will write an iterator for a container of your own.

The container is the singly linked list you already know. Right now it cannot be used with a range-based `for` loop:

```cpp bad
SinglyLinkedList<int> list;
list.PushFront(1);
for (int& x : list) {   // error: the list has no begin() or end()
  x += 1;
}
```

The loop needs `begin()`, `end()`, and an iterator type for them to return. Without those, the only way to visit every element is to walk the nodes by hand:

```cpp
Node<T>* cur = head_;
while (cur != nullptr) {
  // use cur->data
  cur = cur->next;
}
```

That loop works, but it makes every piece of code that traverses the list depend on how the list is built: that it has nodes, that each node has `data` and `next`, and that the chain starts at `head_`. If the internal representation ever changes, every traversal has to change with it. An iterator hides the node pointer behind `*`, `++`, and `!=`, so code written with iterators never touches a node.

## The list we start with

This is the list used in this lesson and the next. A `Node<T>` holds a value and a pointer to the following node. A `SinglyLinkedList<T>` owns a chain of nodes through `head_`:

```cpp
template <typename T>
struct Node {
  T data;
  Node<T>* next = nullptr;
  Node(T value) : data(value) {}
};

template <typename T>
class SinglyLinkedList {
 public:
  SinglyLinkedList() = default;
  ~SinglyLinkedList();                                   // deletes every node
  SinglyLinkedList(const SinglyLinkedList&) = delete;    // copying is disabled
  SinglyLinkedList& operator=(const SinglyLinkedList&) = delete;

  void PushFront(const T& value);   // inserts at the head
  unsigned int Size() const;

 private:
  Node<T>* head_ = nullptr;
  unsigned int size_ = 0;
};
```

`PushFront` puts the new node at the head, so elements appear in the reverse of the order you pushed them. Copying is deleted because a default copy would duplicate `head_` and both lists would delete the same nodes.

The member definitions in this lesson are written inside the class body to keep the listings short. Defining a member below the class is equivalent; it just repeats the template header and qualifies the name. The next section shows one function written both ways.

## What an iterator must know

A position in a singly linked list is a node. So the iterator needs exactly one piece of information: which node it is currently at. That single `Node<T>*` is its entire state.

```text
  head_
    |
    v
  [10 | *]--->[20 | *]--->[30 | *]---> nullptr
    ^
    it.node_
```

Every operation follows from that one pointer. Advancing follows `next`. Dereferencing reads the node's `data`. Comparing two iterators compares their node pointers. The iterator does not store an index, does not know how long the list is, and holds no reference to the list. Creating, copying, and comparing one costs about as much as a raw pointer.

You implement the iterator as its own class, `SLLIterator<T>`. The container's job is to manage storage. The iterator's job is to track a position and expose pointer-like operations. Keeping them separate also means you can have many iterators into one list at once, each at a different node, without them affecting each other or the list. (The standard library puts the iterator class inside the container, which is why you write `std::vector<int>::iterator`. The next lesson shows how to give the list the same public names. Either layout works.)

The iterator is a template because `operator*` must return a `T&`, and `T` is whatever the list stores.

```cpp
template <typename T>
class SLLIterator {
 public:
  SLLIterator(Node<T>* node) : node_(node) {}

 private:
  Node<T>* node_ = nullptr;
};
```

The constructor stores whichever node it is given. Passing `nullptr` makes an iterator that is at no node, which will serve as the end iterator. Nothing outside the iterator can make one at a real node yet; the list's `begin()` will do that.

## The three operators

### Dereference: `operator*`

Without an iterator you reach an element with `cur->data`, which exposes the node. With an iterator you write `*it`, and the call lands in a function you define:

```cpp
T& operator*() const { return node_->data; }
```

The return type is `T&`, a reference, not `T`. If it returned a copy, `*it = 42` would assign to a temporary: for an `int` the compiler rejects it outright, and for a class type such as `std::string` it compiles and silently changes a copy while the list stays the same. `for (int& x : list)` could not bind `x` to the element either. Returning a reference means the caller works with the element stored in the node, exactly as dereferencing a raw pointer does.

The trailing `const` says that reading through the iterator does not change the iterator itself (`node_` stays put). It does not stop the caller from changing the element: the iterator holds a pointer to the node, and constness of the iterator does not extend to what that pointer points at.

### Advance: prefix `operator++`

Without an iterator you move on with `cur = cur->next`. With an iterator you write `++it`:

```cpp
SLLIterator& operator++() {
  node_ = node_->next;
  return *this;
}
```

The function performs that same assignment and then returns a reference to the iterator itself, so `++it` can be used inside a larger expression. That is how `++ptr` behaves for a raw pointer: it advances the pointer and the expression's value is the new position. Written below the class, the same function looks like this:

```cpp
template <typename T>
SLLIterator<T>& SLLIterator<T>::operator++() {
  node_ = node_->next;
  return *this;
}
```

Inside the class `SLLIterator` is a shorthand for `SLLIterator<T>`. Outside it, the return type needs the full name.

!!! warning "Common mistake: advancing past the end"
    When `node_` is `nullptr`, `node_->next` dereferences a null pointer, which is undefined behavior. Loops stop at `end()` precisely so that nobody advances an end iterator. If you call `++it` yourself, make sure `it != end()` first.

### Compare: `operator!=`

A traversal loop runs `while (it != end)`. Two iterators are equal when they are at the same node and different when they are at different nodes, so comparing iterators reduces to comparing the node pointers:

```cpp
bool operator!=(const SLLIterator& other) const { return node_ != other.node_; }
```

This compares **addresses**, not the `data` inside the nodes. Two nodes holding the same value are still two different positions.

The end iterator wraps `nullptr`. When a traversal moves past the last node, `node_` becomes `nullptr`, `it != end()` turns false, and the loop stops.

## begin() and end()

The iterator class is functional. The list still needs two member functions that produce iterators:

```cpp
SLLIterator<T> begin() { return SLLIterator<T>(head_); }
SLLIterator<T> end() { return SLLIterator<T>(nullptr); }
```

`begin()` wraps `head_`, the first node. `end()` wraps `nullptr`. Note that `end()` does not refer to the last element; it refers to the position **past** it, a sentinel that marks where to stop. The range `[begin(), end())` is half-open, so for an empty list, where `head_` is `nullptr`, `begin()` equals `end()` and the loop never runs. No special case is needed.

The names must be exactly `begin` and `end`, in lowercase, because that is what the compiler looks for. When you write `for (int& x : list)`, the compiler calls `list.begin()` and `list.end()`, then uses `operator*`, `operator++`, and `operator!=` to walk from one to the other. You have now written all of them:

```cpp
#include <iostream>

template <typename T>
struct Node {
  T data;
  Node<T>* next = nullptr;
  Node(T value) : data(value) {}
};

template <typename T>
class SLLIterator {
 public:
  SLLIterator(Node<T>* node) : node_(node) {}

  T& operator*() const { return node_->data; }

  SLLIterator& operator++() {
    node_ = node_->next;
    return *this;
  }

  bool operator!=(const SLLIterator& other) const { return node_ != other.node_; }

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

int main() {
  SinglyLinkedList<int> list;
  list.PushFront(30);
  list.PushFront(20);
  list.PushFront(10);

  for (int& x : list) {
    x += 1;
  }
  for (auto it = list.begin(); it != list.end(); ++it) {
    std::cout << *it << " ";
  }
  std::cout << "\n";

  SinglyLinkedList<int> empty;
  std::cout << (empty.begin() != empty.end() ? "not empty" : "empty") << "\n";
  return 0;
}
```

```output
11 21 31
empty
```

Pushing 30, 20, 10 in that order builds the list 10, 20, 30. The first loop is a range-based `for` over `int&`, which works because `operator*` returns a reference: each `x += 1` changes the element inside its node. The second loop is the explicit iterator form, and the last two lines show that an empty list has `begin() == end()`.

## The type aliases

Three operators and two container functions are enough for a range-based `for`. Library algorithms want more. `std::find`, `std::count`, and `std::distance` are templates, so the compiler generates a version specialized for your iterator type. To do that it has to learn some facts about the iterator: what type it points to, what kind of movement it supports, and what type the difference between two iterators has. Those facts cannot be looked up when the program runs, because the algorithm is already compiled by then. They have to be declared on the iterator class, where the compiler can read them while compiling. A **type alias** is how you declare them.

A type alias gives an existing type another name:

```cpp
using value_type = T;
```

This does not create a new type; `value_type` is a second name for whatever `T` is. Library algorithms look inside the iterator class for specific alias names. The six they expect are:

```cpp
using iterator_category = std::forward_iterator_tag;
using iterator_concept  = std::forward_iterator_tag;
using value_type        = T;
using difference_type   = std::ptrdiff_t;
using pointer           = T*;
using reference         = T&;
```

Because the iterator is a template, three of these adapt to the element type. The other three are the same for every instantiation:

| Alias | `SLLIterator<int>` | `SLLIterator<std::string>` |
| --- | --- | --- |
| `iterator_category` | `std::forward_iterator_tag` | `std::forward_iterator_tag` |
| `iterator_concept` | `std::forward_iterator_tag` | `std::forward_iterator_tag` |
| `value_type` | `int` | `std::string` |
| `difference_type` | `std::ptrdiff_t` | `std::ptrdiff_t` |
| `pointer` | `int*` | `std::string*` |
| `reference` | `int&` | `std::string&` |

What each one tells the compiler:

- **`iterator_category`** names the iterator's category with a **tag type**. The library defines `std::forward_iterator_tag`, `std::bidirectional_iterator_tag`, and `std::random_access_iterator_tag`, matching the three categories from the last lesson. This is how `std::sort` knows to refuse an iterator that is not random access.
- **`iterator_concept`** is the C++20 counterpart. Concept-checked algorithms and the ranges library read it when present and fall back to `iterator_category` otherwise. For this iterator both say the same thing, and declaring both keeps older and newer algorithms satisfied.
- **`value_type`** is the element type, handy when an algorithm needs a local variable of that type.
- **`difference_type`** is the signed integer type for the distance between two iterators. `std::distance` returns it. Every iterator in this unit uses `std::ptrdiff_t`.
- **`pointer`** and **`reference`** are the types that `operator->` and `operator*` return.

The aliases must be `public`, because the library reads them from outside the class, so put them at the top of the public section. They need `<cstddef>` for `std::ptrdiff_t` and `<iterator>` for the tag types. With them in place, standard algorithms work on the list:

```cpp
#include <algorithm>
#include <cstddef>
#include <iostream>
#include <iterator>
#include <string>
#include <type_traits>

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

  SLLIterator(Node<T>* node) : node_(node) {}

  T& operator*() const { return node_->data; }

  SLLIterator& operator++() {
    node_ = node_->next;
    return *this;
  }

  bool operator!=(const SLLIterator& other) const { return node_ != other.node_; }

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

static_assert(std::is_same_v<SLLIterator<int>::reference, int&>);
static_assert(std::is_same_v<SLLIterator<std::string>::value_type, std::string>);

int main() {
  SinglyLinkedList<int> numbers;
  numbers.PushFront(20);
  numbers.PushFront(30);
  numbers.PushFront(20);
  numbers.PushFront(10);  // the list is 10, 20, 30, 20

  auto it = std::find(numbers.begin(), numbers.end(), 30);
  std::cout << "found " << *it << "\n";
  std::cout << "count of 20: " << std::count(numbers.begin(), numbers.end(), 20) << "\n";
  std::cout << "length: " << std::distance(numbers.begin(), numbers.end()) << "\n";

  SinglyLinkedList<std::string> fruits;
  fruits.PushFront("cherry");
  fruits.PushFront("banana");
  fruits.PushFront("apple");
  std::cout << "third fruit: " << *std::next(fruits.begin(), 2) << "\n";
  return 0;
}
```

```output
found 30
count of 20: 2
length: 4
third fruit: cherry
```

The two `static_assert` lines check at compile time that the aliases adapt to the element type; they print nothing. `std::find` and `std::count` run the same three-operator loop you wrote for `Find`. `std::distance` and `std::next` also read `iterator_category`, and `std::distance` returns a `difference_type`.

!!! warning "Common mistake: leaving out or hiding the aliases"
    Delete the six aliases from the program above and `std::count`, `std::distance`, and `std::next` stop compiling. (`std::find` can get away without them in some library implementations, because its loop uses only `*`, `++`, and `!=`, but relying on that breaks when you change compilers.) The same happens if the aliases sit in a `private:` section. The error message names the missing alias, which makes it one of the more direct diagnostics you will see from library code.

The tag `std::forward_iterator_tag` is a promise, and this iterator does not keep all of it yet. The full forward iterator contract also requires `operator==`, postfix `operator++`, a default constructor, and (for struct elements) `operator->`. The next lesson adds them.

## Recap

- A container needs an **iterator class** so that traversal code never touches nodes. For a singly linked list the iterator's whole state is one `Node<T>*`.
- `SLLIterator<T>` is a template so that `operator*` can return `T&`. The constructor stores a node pointer; `nullptr` makes an end iterator.
- `T& operator*() const` returns `node_->data` **by reference**, so the caller can modify the element in place.
- Prefix `SLLIterator& operator++()` sets `node_ = node_->next` and returns `*this`.
- `bool operator!=(const SLLIterator&) const` compares **node pointers**, not the data they hold.
- `begin()` wraps `head_` and `end()` wraps `nullptr`. The range `[begin(), end())` is half-open, so an empty list has `begin() == end()`. The names must be lowercase `begin` and `end` for range-based `for` to find them.
- Never advance or dereference an end iterator.
- The six `public` type aliases (`iterator_category`, `iterator_concept`, `value_type`, `difference_type`, `pointer`, `reference`) let library algorithms read facts about your iterator at compile time. `value_type`, `pointer`, and `reference` follow the template parameter `T`.
- `std::forward_iterator_tag` declares the iterator as forward. The remaining pieces of the forward iterator contract come in the next lesson.
