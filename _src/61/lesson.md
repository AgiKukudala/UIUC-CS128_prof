---
summary: A bidirectional iterator adds operator-- to a forward iterator; the hard part is stepping back from end(), which a doubly linked list or a tree must handle explicitly.
---

## Why forward is not enough

The iterators you have built move one way, from `begin()` toward `end()`. Some algorithms need to move both ways. The standard example is `std::reverse`: it swaps the first element with the last, the second with the second to last, and so on, walking two iterators toward each other. Written with nothing but iterator operations, it looks like this:

```cpp
#include <algorithm>
#include <iostream>
#include <vector>

template <typename It>
void MyReverse(It first, It last) {
  while (first != last) {
    --last;  // step back onto the last element
    if (first == last) {
      break;  // odd length: both stopped on the middle element
    }
    std::iter_swap(first, last);
    ++first;
  }
}

int main() {
  std::vector<int> nums{1, 2, 3, 4, 5};
  MyReverse(nums.begin(), nums.end());
  for (int n : nums) {
    std::cout << n << " ";
  }
  std::cout << "\n";
  return 0;
}
```

```output
5 4 3 2 1 
```

The very first operation is `--last` on the end iterator. A forward iterator has no `--`, so an algorithm like this cannot compile with one, and the standard library's `std::reverse` will not accept it.

Your singly linked list cannot support `--` for a structural reason. Each node stores only `next`. From the node holding 30 there is no way to find the node holding 20 except to start over at `head_` and walk forward until you reach the node whose `next` is the one you are standing on. That is linear time, not the constant time an iterator operation is expected to take.

A doubly linked list fixes this by storing a second pointer in every node. Each `DNode` has `next` and also `prev`, so moving back costs the same as moving forward:

```cpp
template <typename T>
struct DNode {
  T data;
  DNode<T>* next = nullptr;
  DNode<T>* prev = nullptr;
  DNode(T data) : data(data) {}
};
```

```text
nullptr <- [10] <-> [20] <-> [30] <-> [40] -> nullptr
```

The data structure decides how an iterator can move. A singly linked list supports forward movement only. A doubly linked list supports both directions.

## Adding operator--

The iterator for a doubly linked list has the same structure as the one for the singly linked list. It wraps a `DNode*` instead of a `Node*`, it has the six type aliases, `operator*`, `operator->`, `==`, `!=`, and both forms of `++`. The new operator is `operator--`, and it is the mirror image of `++`: where `++` follows `next`, `--` follows `prev`.

```cpp
DLLIterator& operator--() {
  node_ = node_->prev;
  return *this;
}

DLLIterator operator--(int) {
  DLLIterator copy = *this;
  --(*this);
  return copy;
}
```

The prefix form moves the iterator and returns a reference to it, so the expression's value is the new position. The postfix form saves a copy, moves the iterator with the prefix form, and returns the copy, so the expression's value is the old position. As with postfix `++`, the `int` parameter only distinguishes the two signatures, and it stays unnamed because the body never uses it. Here is what one prefix `--` does:

```text
before --it:  [10] <-> [20] <-> [30] <-> [40]
                                 ^
                                 it  (*it is 30)

after  --it:  [10] <-> [20] <-> [30] <-> [40]
                        ^
                        it  (*it is 20)
```

The `--` shown here works from every position that has a node, but there are two positions where it does not. Decrementing `begin()` has nothing to step back onto: `node_->prev` is `nullptr`, so the iterator silently becomes equal to `end()`. The standard library says that is undefined, and you should treat it as a bug in the caller. The second position, `end()`, is the subject of the next section, because the contract requires it to work.

## Decrementing end()

Recall that `end()` wraps `nullptr`. If `--` ran `node_->prev` on that iterator, it would read a member of a null pointer, which is undefined behavior. Yet `--end()` is not optional. It is the first thing `MyReverse` does, and it is how any backward traversal starts. The iterator must be able to find the last element without going through a node.

The simplest fix is to give every iterator a second pointer, `tail_`, that points at the container's last node. The container passes it in when it builds iterators:

```cpp
DLLIterator(DNode<T>* node, DNode<T>* tail) : node_(node), tail_(tail) {}

iterator begin() { return iterator(head_, tail_); }
iterator end() { return iterator(nullptr, tail_); }
```

and `operator--` checks for the end position first:

```cpp
DLLIterator& operator--() {
  if (node_ == nullptr) {
    node_ = tail_;  // stepping back from end(): land on the last node
  } else {
    node_ = node_->prev;
  }
  return *this;
}
```

```text
 head_                      tail_
  |                          |
  v                          v
 [10] <-> [20] <-> [30] <-> [40] -> nullptr
                                    ^
                                    end(): node_ is nullptr, tail_ points at [40]
```

A decrement from this iterator sets `node_` to `tail_`, and the iterator lands on 40. From there ordinary `prev` links take over.

This design has costs. Every iterator is now two pointers wide, even if it never goes backward. And each iterator stores a *copy* of the container's `tail_` from the moment it was created. If you save `end()`, then append another element, the saved iterator still holds the old tail:

```cpp
auto stale = list.end();   // stale.tail_ is the current last node
list.PushBack(99);         // the list's tail_ moves to the new node
--stale;                   // lands on the OLD last node, not on 99
```

The complete program later in this lesson runs exactly this and shows the result, next to what `std::list` does. The sentinel design near the end of the lesson avoids the problem entirely.

## The category tag

Setting the iterator's category tells the standard library what the iterator can do. In the forward iterator you wrote two parallel aliases, `iterator_category` and `iterator_concept`, both `std::forward_iterator_tag`. For a bidirectional iterator both become `std::bidirectional_iterator_tag`. Two lines change; no other part of the class does.

```cpp
using iterator_category = std::bidirectional_iterator_tag;
using iterator_concept = std::bidirectional_iterator_tag;
```

The tags form a ladder, and each rung includes everything below it:

| Tag | Moves it supports | Examples | Algorithms that need at least this tag |
| --- | --- | --- | --- |
| `std::input_iterator_tag` | `++`, reading each position once | `std::istream_iterator` | `std::find` on a stream |
| `std::forward_iterator_tag` | `++`, and revisiting a position | your list and tree iterators, `std::forward_list` | `std::count`, `std::replace`, `std::unique` |
| `std::bidirectional_iterator_tag` | adds `--` | your doubly linked list iterator, `std::list`, `std::set`, `std::map` | `std::reverse`, `std::prev`, `std::next_permutation`, `std::copy_backward` |
| `std::random_access_iterator_tag` | adds `it + n`, `it - other`, `it[n]`, and `<`, all in constant time | `std::vector`, `std::deque`, raw pointers | `std::sort`, `std::nth_element` |

You can predict what compiles. With the bidirectional tag, `std::find`, `std::count`, `std::reverse`, and `std::prev(list.end())` all work on the doubly linked list. `std::sort` does not: it needs `it + n` and `<`, which a linked list cannot provide in constant time. That is why `std::list` has its own member function `sort()`.

The tag is a promise that the class has to keep. If you declare `std::bidirectional_iterator_tag` and never write `operator--`, the error appears deep inside an algorithm that tries to use it. The opposite mistake is just as real: leave the forward tag in place and `std::reverse` will not compile even though `--` exists.

```cpp bad
// Both aliases still say std::forward_iterator_tag.
DoublyLinkedList<int> list;
std::reverse(list.begin(), list.end());  // error: reverse needs a bidirectional iterator
```

Both aliases must change together. Classic algorithms read `iterator_category`, while concept-checked and ranges-library algorithms read `iterator_concept`. If they disagree, which one an algorithm sees depends on which path it takes through the library.

## Traversing backward

With `--` and the tag in place, you can walk a range backward. The pattern differs from forward iteration in one way: you **decrement before you dereference**.

```cpp
for (auto it = list.end(); it != list.begin();) {
  --it;                       // move onto an element first ...
  std::cout << *it << " ";    // ... then read it
}
```

The reason is that `end()` is one past the last element: nothing is stored there, so the first thing the loop must do is step back onto a real element. The table traces it on the list `{10, 20, 30}`:

| Step | Header test `it != begin()` | After `--it`, `it` is at | `*it` printed |
| --- | --- | --- | --- |
| start | `it` is `end()`, so true | | |
| 1 | true | 30 | 30 |
| 2 | true | 20 | 20 |
| 3 | true | 10 | 10 |
| after step 3 | `it == begin()`, so false | | loop ends |

The loop ends after the body has already processed the element at `begin()`. On an empty list `begin()` equals `end()`, the first test is false, and nothing runs.

!!! warning "Common mistake: dereference first, then decrement"
    Writing the backward loop like a forward one reads `end()` on the first pass:

    ```cpp
    for (auto it = list.end(); it != list.begin(); --it) {
      std::cout << *it << " ";   // first pass dereferences end(): undefined behavior
    }
    ```

    Even if the first read were safe, the test `it != list.begin()` fails when `it` reaches the first element, so the loop would end without ever printing it.

The standard library packages this pattern in `std::reverse_iterator`. A container's `rbegin()` returns a reverse iterator wrapped around `end()`, and `rend()` one wrapped around `begin()`. Its `*` does a decrement-before-dereference internally (it copies the wrapped iterator, decrements the copy, and reads that), and its `++` calls your `--`. Because of that, adding `rbegin()` and `rend()` to the list is two lines once `--` works.

Here is the complete doubly linked list with its bidirectional iterator, put through everything in this lesson so far. `IsConst` works as it did for the singly linked list. The last two blocks of output are the stale-`tail_` case, with `std::list` as the comparison.

```cpp
#include <algorithm>
#include <cstddef>
#include <iostream>
#include <iterator>
#include <list>
#include <type_traits>

template <typename T>
struct DNode {
  T data;
  DNode<T>* next = nullptr;
  DNode<T>* prev = nullptr;
  DNode(T data) : data(data) {}
};

template <typename T, bool IsConst = false>
class DLLIterator {
 public:
  using iterator_category = std::bidirectional_iterator_tag;
  using iterator_concept = std::bidirectional_iterator_tag;
  using value_type = T;
  using difference_type = std::ptrdiff_t;
  using pointer = std::conditional_t<IsConst, const T*, T*>;
  using reference = std::conditional_t<IsConst, const T&, T&>;

  DLLIterator() = default;
  DLLIterator(DNode<T>* node, DNode<T>* tail) : node_(node), tail_(tail) {}

  reference operator*() const { return node_->data; }
  pointer operator->() const { return &node_->data; }

  DLLIterator& operator++() {
    node_ = node_->next;
    return *this;
  }
  DLLIterator operator++(int) {
    DLLIterator copy = *this;
    ++(*this);
    return copy;
  }

  DLLIterator& operator--() {
    if (node_ == nullptr) {
      node_ = tail_;  // stepping back from end(): land on the last node
    } else {
      node_ = node_->prev;
    }
    return *this;
  }
  DLLIterator operator--(int) {
    DLLIterator copy = *this;
    --(*this);
    return copy;
  }

  bool operator==(const DLLIterator& other) const {
    return node_ == other.node_;
  }
  bool operator!=(const DLLIterator& other) const {
    return node_ != other.node_;
  }

 private:
  DNode<T>* node_ = nullptr;
  DNode<T>* tail_ = nullptr;
};

template <typename T>
class DoublyLinkedList {
 public:
  using iterator = DLLIterator<T>;
  using const_iterator = DLLIterator<T, true>;
  using reverse_iterator = std::reverse_iterator<iterator>;

  DoublyLinkedList() = default;
  ~DoublyLinkedList() {
    while (head_ != nullptr) {
      DNode<T>* next = head_->next;
      delete head_;
      head_ = next;
    }
  }
  DoublyLinkedList(const DoublyLinkedList&) = delete;
  DoublyLinkedList& operator=(const DoublyLinkedList&) = delete;

  void PushBack(const T& value) {
    DNode<T>* node = new DNode<T>(value);
    node->prev = tail_;
    if (tail_ == nullptr) {
      head_ = node;
    } else {
      tail_->next = node;
    }
    tail_ = node;
  }

  iterator begin() { return iterator(head_, tail_); }
  iterator end() { return iterator(nullptr, tail_); }
  const_iterator begin() const { return const_iterator(head_, tail_); }
  const_iterator end() const { return const_iterator(nullptr, tail_); }
  reverse_iterator rbegin() { return reverse_iterator(end()); }
  reverse_iterator rend() { return reverse_iterator(begin()); }

 private:
  DNode<T>* head_ = nullptr;
  DNode<T>* tail_ = nullptr;
};

int main() {
  static_assert(std::bidirectional_iterator<DLLIterator<int>>);
  static_assert(!std::random_access_iterator<DLLIterator<int>>);

  DoublyLinkedList<int> list;
  for (int value : {10, 20, 30, 40}) {
    list.PushBack(value);
  }

  auto it = list.end();
  --it;
  std::cout << "last: " << *it << "\n";
  int old = *it--;
  std::cout << "postfix returned " << old << ", now at " << *it << "\n";

  std::cout << "backward:";
  for (auto back = list.end(); back != list.begin();) {
    --back;
    std::cout << " " << *back;
  }
  std::cout << "\n";

  std::cout << "reverse iterators:";
  for (auto r = list.rbegin(); r != list.rend(); ++r) {
    std::cout << " " << *r;
  }
  std::cout << "\n";

  std::reverse(list.begin(), list.end());
  std::cout << "after std::reverse:";
  for (int value : list) {
    std::cout << " " << value;
  }
  std::cout << "\n";

  DoublyLinkedList<int> shorter;
  for (int value : {1, 2, 3}) {
    shorter.PushBack(value);
  }
  auto stale = shorter.end();
  shorter.PushBack(99);
  --stale;
  std::cout << "tail_ design, end() saved before PushBack(99): " << *stale << "\n";

  std::list<int> reference{1, 2, 3};
  auto reference_end = reference.end();
  reference.push_back(99);
  --reference_end;
  std::cout << "std::list, same steps: " << *reference_end << "\n";
  return 0;
}
```

```output
last: 40
postfix returned 40, now at 30
backward: 40 30 20 10
reverse iterators: 40 30 20 10
after std::reverse: 40 30 20 10
tail_ design, end() saved before PushBack(99): 3
std::list, same steps: 99
```

The two `static_assert` lines check the iterator against the standard's concepts: it is a `std::bidirectional_iterator`, and it is not a random access iterator because it has no `+` or `<`. The postfix line shows the old position being returned: `*it--` reads 40, and `it` is left at 30. The last two lines are the stale-tail case: the saved `end()` of the `tail_` design lands on 3, the element that was last when the iterator was created, while `std::list` lands on 99.

## The sentinel alternative

`std::list` has no stale-iterator problem and no special case in `--` because of how it stores the list. It keeps one extra node, a **sentinel**, that holds no element. The list is circular through the sentinel: the sentinel's `next` is the first real node, the sentinel's `prev` is the last real node, the last node's `next` is the sentinel, and the first node's `prev` is the sentinel.

```text
        +-----------------------------------------+
        |                                         |
        v                                         |
     [ S ] <-> [10] <-> [20] <-> [30] <-> [40] <--+
       ^
     end() is an iterator at S;  begin() is an iterator at S->next

     S->next is [10] (first)      S->prev is [40] (last)
     [40]->next is S              [10]->prev is S
```

`end()` returns an iterator at the sentinel, so `--end()` is the same line as every other decrement: `node_ = node_->prev` lands on the last element, because that is what the sentinel's `prev` is. An empty list is a sentinel pointing at itself, and `begin() == end()` falls out for free. The iterator needs only one pointer, and since `end()` always refers to the same node, it stays valid when elements are added.

```cpp
#include <cstddef>
#include <iostream>
#include <iterator>

template <typename T>
struct DNode {
  T data;
  DNode<T>* next = nullptr;
  DNode<T>* prev = nullptr;
  DNode(T data) : data(data) {}
};

template <typename T>
class SentinelIterator {
 public:
  using iterator_category = std::bidirectional_iterator_tag;
  using iterator_concept = std::bidirectional_iterator_tag;
  using value_type = T;
  using difference_type = std::ptrdiff_t;
  using pointer = T*;
  using reference = T&;

  SentinelIterator() = default;
  explicit SentinelIterator(DNode<T>* node) : node_(node) {}

  reference operator*() const { return node_->data; }
  pointer operator->() const { return &node_->data; }

  SentinelIterator& operator++() {
    node_ = node_->next;
    return *this;
  }
  SentinelIterator operator++(int) {
    SentinelIterator copy = *this;
    ++(*this);
    return copy;
  }
  SentinelIterator& operator--() {
    node_ = node_->prev;  // the same line for every position, end() included
    return *this;
  }
  SentinelIterator operator--(int) {
    SentinelIterator copy = *this;
    --(*this);
    return copy;
  }

  bool operator==(const SentinelIterator& other) const {
    return node_ == other.node_;
  }
  bool operator!=(const SentinelIterator& other) const {
    return node_ != other.node_;
  }

 private:
  DNode<T>* node_ = nullptr;
};

template <typename T>
class SentinelList {
 public:
  using iterator = SentinelIterator<T>;

  SentinelList() : sentinel_(new DNode<T>(T())) {
    sentinel_->next = sentinel_;
    sentinel_->prev = sentinel_;
  }
  ~SentinelList() {
    DNode<T>* cur = sentinel_->next;
    while (cur != sentinel_) {
      DNode<T>* next = cur->next;
      delete cur;
      cur = next;
    }
    delete sentinel_;
  }
  SentinelList(const SentinelList&) = delete;
  SentinelList& operator=(const SentinelList&) = delete;

  void PushBack(const T& value) {
    DNode<T>* node = new DNode<T>(value);
    node->prev = sentinel_->prev;
    node->next = sentinel_;
    sentinel_->prev->next = node;
    sentinel_->prev = node;
  }

  iterator begin() { return iterator(sentinel_->next); }
  iterator end() { return iterator(sentinel_); }

 private:
  DNode<T>* sentinel_;
};

int main() {
  static_assert(std::bidirectional_iterator<SentinelIterator<int>>);

  SentinelList<int> list;
  std::cout << "empty: " << (list.begin() == list.end()) << "\n";

  for (int value : {1, 2, 3}) {
    list.PushBack(value);
  }
  auto stop = list.end();
  list.PushBack(99);
  --stop;
  std::cout << "end() saved before PushBack, then --: " << *stop << "\n";

  std::cout << "backward:";
  for (auto it = list.end(); it != list.begin();) {
    --it;
    std::cout << " " << *it;
  }
  std::cout << "\n";
  return 0;
}
```

```output
empty: 1
end() saved before PushBack, then --: 99
backward: 99 3 2 1
```

This time the saved `end()` lands on 99, exactly as `std::list` does, and the backward loop is unchanged. The trade-offs are in the container: it allocates one extra node, `PushBack` and every other insertion or removal must keep the sentinel's links correct, and this simple version needs `T` to be default-constructible so that the sentinel can hold a placeholder (`std::list` avoids that with a node type that has no element in it). Production lists use the sentinel design. This lesson introduced the `tail_` design first because it shows the problem with the smallest change to the iterator you already had.

## Bidirectional on trees

The tree iterator from the previous lesson used a stack, which only remembers ancestors that are still *ahead*. It has no record of where it has been, so it cannot step back. The parent-pointer version can. Moving backward is the mirror image of moving forward, with left and right swapped:

| | `++` (next key) | `--` (previous key) |
| --- | --- | --- |
| Has a child on that side | go to the right child, then left as far as possible | go to the left child, then right as far as possible |
| No such child | climb while you are a right child; the first parent reached from a left child is the answer | climb while you are a left child; the first parent reached from a right child is the answer |
| Climb runs off the top | the iterator is at the end | there is no previous key; the iterator was at `begin()` |

Just like the list, the end position needs help. `end()` is `current_ == nullptr`, which has no parent and no children. So the iterator carries a second pointer, `rightmost_`, the largest node in the tree, and `--` on a null `current_` jumps to it. The container computes it by following `right` pointers from the root, and passes it to every iterator it creates. This is the `tail_` idea again, with the same stale-copy caveat if the tree changes.

Take the tree from before with a node 35 added under 30. Two cases are worth tracing. From 40 there is a left subtree, so `--` goes to 20 and then right as far as possible (30, then 35):

```text
      [40]
      /  \
     /    \
   20      60
  /  \    /  \
 10  30  50  70
       \
      (35)
```

From 50 there is no left child, and 50 is itself a left child, so the climb continues. Its parent 60 is a right child of 40, so the climb stops at 40:

```text
      (40)
      /  \
     /    \
   20      60
  /  \    /  \
 10  30 [50] 70
       \
       35
```

Here `[ ]` marks where `--` starts and `( )` marks where it lands. Decrementing from `end()` of this tree, step by step:

| Step | `--` starts at | Rule | Lands on |
| --- | --- | --- | --- |
| 1 | `end()` | `current_` is null, so use `rightmost_` | 70 |
| 2 | 70 | no left child; 70 is a right child, so its parent answers | 60 |
| 3 | 60 | left child 50; 50 has no right child | 50 |
| 4 | 50 | no left child; 50 is a left child, climb to 60; 60 is a right child, so its parent answers | 40 |
| 5 | 40 | left child 20; go right to 30, then right to 35 | 35 |

The full iterator and a small tree class follow. The iterator is read-only (`const T&`), like the iterators of `std::set`, so the keys cannot be changed behind the tree's back.

```cpp
#include <cstddef>
#include <iostream>
#include <iterator>

template <typename T>
struct TNode {
  T value;
  TNode<T>* left = nullptr;
  TNode<T>* right = nullptr;
  TNode<T>* parent = nullptr;
  TNode(T value) : value(value) {}
};

template <typename T>
class BSTIterator {
 public:
  using iterator_category = std::bidirectional_iterator_tag;
  using iterator_concept = std::bidirectional_iterator_tag;
  using value_type = T;
  using difference_type = std::ptrdiff_t;
  using pointer = const T*;
  using reference = const T&;

  BSTIterator() = default;
  BSTIterator(TNode<T>* current, TNode<T>* rightmost)
      : current_(current), rightmost_(rightmost) {}

  reference operator*() const { return current_->value; }
  pointer operator->() const { return &current_->value; }

  BSTIterator& operator++() {
    if (current_->right != nullptr) {
      current_ = current_->right;
      while (current_->left != nullptr) {
        current_ = current_->left;
      }
    } else {
      TNode<T>* child = current_;
      TNode<T>* parent = current_->parent;
      while (parent != nullptr && child == parent->right) {
        child = parent;
        parent = parent->parent;
      }
      current_ = parent;
    }
    return *this;
  }
  BSTIterator operator++(int) {
    BSTIterator copy = *this;
    ++(*this);
    return copy;
  }

  BSTIterator& operator--() {
    if (current_ == nullptr) {
      current_ = rightmost_;
    } else if (current_->left != nullptr) {
      current_ = current_->left;
      while (current_->right != nullptr) {
        current_ = current_->right;
      }
    } else {
      TNode<T>* child = current_;
      TNode<T>* parent = current_->parent;
      while (parent != nullptr && child == parent->left) {
        child = parent;
        parent = parent->parent;
      }
      current_ = parent;
    }
    return *this;
  }
  BSTIterator operator--(int) {
    BSTIterator copy = *this;
    --(*this);
    return copy;
  }

  bool operator==(const BSTIterator& other) const {
    return current_ == other.current_;
  }
  bool operator!=(const BSTIterator& other) const {
    return current_ != other.current_;
  }

 private:
  TNode<T>* current_ = nullptr;
  TNode<T>* rightmost_ = nullptr;
};

template <typename T>
class BinarySearchTree {
 public:
  using iterator = BSTIterator<T>;

  BinarySearchTree() = default;
  ~BinarySearchTree() { Clear(root_); }
  BinarySearchTree(const BinarySearchTree&) = delete;
  BinarySearchTree& operator=(const BinarySearchTree&) = delete;

  void Insert(const T& value) {
    TNode<T>* parent = nullptr;
    TNode<T>* cur = root_;
    while (cur != nullptr) {
      if (value == cur->value) {
        return;
      }
      parent = cur;
      cur = (value < cur->value) ? cur->left : cur->right;
    }
    TNode<T>* node = new TNode<T>(value);
    node->parent = parent;
    if (parent == nullptr) {
      root_ = node;
    } else if (value < parent->value) {
      parent->left = node;
    } else {
      parent->right = node;
    }
  }

  iterator begin() const { return iterator(Leftmost(), Rightmost()); }
  iterator end() const { return iterator(nullptr, Rightmost()); }

 private:
  TNode<T>* Leftmost() const {
    TNode<T>* node = root_;
    while (node != nullptr && node->left != nullptr) {
      node = node->left;
    }
    return node;
  }
  TNode<T>* Rightmost() const {
    TNode<T>* node = root_;
    while (node != nullptr && node->right != nullptr) {
      node = node->right;
    }
    return node;
  }
  static void Clear(TNode<T>* node) {
    if (node == nullptr) {
      return;
    }
    Clear(node->left);
    Clear(node->right);
    delete node;
  }

  TNode<T>* root_ = nullptr;
};

int main() {
  static_assert(std::bidirectional_iterator<BSTIterator<int>>);

  BinarySearchTree<int> tree;
  for (int key : {40, 20, 60, 10, 30, 50, 70, 35}) {
    tree.Insert(key);
  }

  std::cout << "forward: ";
  for (int key : tree) {
    std::cout << key << " ";
  }
  std::cout << "\n";

  std::cout << "backward: ";
  for (auto it = tree.end(); it != tree.begin();) {
    --it;
    std::cout << *it << " ";
  }
  std::cout << "\n";

  auto last = std::prev(tree.end());
  std::cout << "largest: " << *last << ", one before: " << *std::prev(last) << "\n";
  return 0;
}
```

```output
forward: 10 20 30 35 40 50 60 70 
backward: 70 60 50 40 35 30 20 10 
largest: 70, one before: 60
```

The backward loop is the same decrement-before-dereference loop as for the list. `std::prev`, an algorithm that needs a bidirectional iterator, works on the tree for the same reason that `std::reverse` works on the list. The standard library's `std::set` and `std::map` use this design (parent pointers plus a way to reach the largest node from `end()`), which is why they are bidirectional.

## Recap

- A forward iterator only moves forward. Algorithms such as `std::reverse` step back from `end()`, so they need a **bidirectional iterator**, which adds `operator--`.
- A singly linked list cannot go back in constant time, because a node has no `prev`. A doubly linked list can, so its iterator can be bidirectional.
- Prefix `--` moves and returns `*this`. Postfix `--` saves a copy, moves, and returns the copy. The `int` parameter of the postfix form stays unnamed.
- `--end()` must work, but `end()` wraps `nullptr`. The `tail_` design stores the container's last node in the iterator and uses it when `node_` is null. It makes every iterator two pointers wide, and an iterator saved before the list grows keeps a stale `tail_`.
- The sentinel design (used by `std::list`) closes the list into a circle through an extra node that holds no element. `end()` is the sentinel, `--end()` is the ordinary `node_ = node_->prev`, and saved iterators stay valid. The cost is one extra node and more careful link updates in the container.
- Set both `iterator_category` and `iterator_concept` to `std::bidirectional_iterator_tag`. With the tag and `--`, `std::reverse`, `std::prev`, `std::next_permutation`, and `std::reverse_iterator` work. `std::sort` still needs random access.
- To walk a range backward, decrement before you dereference: start at `end()`, `--it`, then read `*it`, and stop when `it == begin()`.
- For a tree with parent pointers, `--` is the mirror of `++`: take the rightmost node of the left subtree, or climb until you arrive from a right child. `rightmost_` plays the role of `tail_` for `--end()`.
