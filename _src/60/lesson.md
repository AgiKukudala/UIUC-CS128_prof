---
summary: An in-order iterator for a binary search tree finds the next key using a stack of ancestors or parent pointers, behind the same operators as a linked-list iterator.
---

## Why trees need more state

The iterator you built for a singly linked list holds one `Node*`, and `operator++` is one line: `node_ = node_->next`. That works because every node stores the address of the node that comes after it. Everything else you wrote (`operator*`, `operator==`, the type aliases, `begin()` and `end()`) is bookkeeping around that single hop.

A binary search tree has no such field. Here is a tree, and below it the keys in sorted order:

```text
       40
      /  \
     /    \
   20      60
  /  \    /  \
 10  30  50  70
            /
           65

sorted:  10  20  30  40  50  60  65  70
```

Ask what comes after each key. After 10 comes 20, its parent. After 30 comes 40, which is not a child of 30 but an ancestor two levels up. After 40 comes 50, which is neither a child nor an ancestor: it is the leftmost node of 40's right subtree. Depending on where you are, "next" is a parent, a distant ancestor, or a node deep in another subtree. No single pointer stores the answer, so `operator++` has to work it out, and that means the iterator must remember more than its current node.

The goal is to make this loop print the keys in sorted order:

```cpp
for (int key : tree) {
  std::cout << key << " ";   // 10 20 30 40 50 60 65 70
}
```

The range-based `for` needs the same operators as before. What changes is the state the iterator keeps and the body of `operator++`. The nodes look like this; the `parent` pointer is left over from the BST lessons, and the first iterator in this lesson ignores it.

```cpp
template <typename T>
struct TNode {
  T value;
  TNode<T>* left = nullptr;
  TNode<T>* right = nullptr;
  TNode<T>* parent = nullptr;
  TNode(T value) : value(value) {}
};
```

## The call stack, made explicit

You already know how to visit a tree in sorted order: recursive in-order traversal.

```cpp
template <typename T>
void InOrder(const TNode<T>* node) {
  if (node == nullptr) {
    return;
  }
  InOrder(node->left);
  std::cout << node->value << " ";
  InOrder(node->right);
}
```

The recursion remembers its place for you. While it is visiting 10, the call stack holds frames for 40, 20, and 10. Each frame is an ancestor that is waiting for its left subtree to finish. When the call for 10 returns, the most recent frame (20) resumes and prints 20. The last frame pushed is the first one resumed.

An iterator cannot recurse. `++it` must move one step and return to its caller, who may do other work before calling `++it` again. A recursive traversal does not return until it has visited every node. So the iterator has to keep its place itself, in a data member. The natural container is **`std::stack`**, the standard library's last-in, first-out adapter with `push`, `pop`, `top`, and `empty`. It plays the role of the call stack, and the LIFO order matters. After finishing 10, the ancestors still waiting are 40 (pushed first) and 20 (pushed last). Sorted order says 20 comes next, which is exactly what `top()` returns. A queue would hand back 40 first and produce the wrong order.

One piece of vocabulary: the **leftmost path** of a subtree is the chain of nodes you get by starting at its root and following `left` pointers until they run out. For the whole tree above it is 40, 20, 10. The leftmost path of a leaf is just the leaf.

The iterator keeps two pieces of state:

- `current_`: the node that `*it` refers to, or `nullptr` when the iterator is at the end.
- `stack_`: the ancestors that are still waiting to be visited, with the next one on top.

The current node is *not* on the stack. It was popped off when it became current. Every operation in this lesson maintains that rule, so it is worth keeping in your head: `current_` is the answer to `*it`, and `stack_` is everything that will have to be visited after the current node's right subtree is finished.

## Starting at the smallest

The first key in sorted order is the leftmost node of the whole tree. To reach it, the constructor pushes every node on the root's leftmost path, so each ancestor on the way down is remembered, and then takes the top of the stack as the current node.

```cpp
void PushLeftPath(TNode<T>* node) {
  while (node != nullptr) {
    stack_.push(node);
    node = node->left;
  }
}

void TakeTop() {
  if (stack_.empty()) {
    current_ = nullptr;
  } else {
    current_ = stack_.top();
    stack_.pop();
  }
}

explicit BSTIterator(TNode<T>* root) {
  PushLeftPath(root);
  TakeTop();
}
```

On the example tree the constructor pushes 40, 20, 10, then pops 10. The iterator is now in this state (`[ ]` marks `current_`, and `*` marks nodes that are on the stack):

```text
       40*
      /  \
     /    \
   20*     60
  /  \    /  \
[10] 30  50  70
            /
           65

current_ = 10      stack_ (top first): 20, 40
sorted:  10  20  30  40  50  60  65  70
         ^
```

The container's `begin()` returns `iterator(root_)`, which runs this constructor. `end()` returns `iterator(nullptr)`. Pushing the leftmost path of `nullptr` pushes nothing, `TakeTop` finds an empty stack, and the result is an iterator with `current_ == nullptr` and an empty stack. That is also what the default constructor produces, and it is the state an iterator reaches after walking off the last node. An empty tree gives `begin() == end()` immediately, so a loop over it runs zero times with no special case.

## Advancing the iterator

Now the real work. Suppose `current_` is a node `X` that has just been visited. Its left subtree and `X` itself are done, so the next key is one of two things:

1. If `X` has a right child, the next key is the smallest key in that right subtree: its leftmost node.
2. If `X` has no right child, the next key is the nearest ancestor still waiting, which is the top of the stack.

Both cases collapse into two lines. Push the leftmost path of `X`'s right child (if there is no right child, `PushLeftPath(nullptr)` pushes nothing), then take the top of the stack.

```cpp
BSTIterator& operator++() {
  PushLeftPath(current_->right);
  TakeTop();
  return *this;
}
```

If the stack is empty after that, `TakeTop` sets `current_` to `nullptr`, and the iterator equals `end()`. Here is the whole traversal of the example tree, one `++` per row:

| Step | What happens | `current_` after | Stack after (top first) |
| --- | --- | --- | --- |
| construct | push 40, 20, 10; pop 10 | 10 | 20, 40 |
| `++` | 10 has no right child; pop 20 | 20 | 40 |
| `++` | 20's right child is 30; push 30; pop 30 | 30 | 40 |
| `++` | 30 has no right child; pop 40 | 40 | (empty) |
| `++` | 40's right child is 60; push 60, 50; pop 50 | 50 | 60 |
| `++` | 50 has no right child; pop 60 | 60 | (empty) |
| `++` | 60's right child is 70; push 70, 65; pop 65 | 65 | 70 |
| `++` | 65 has no right child; pop 70 | 70 | (empty) |
| `++` | 70 has no right child; stack is empty | `nullptr` | (empty) |

Read the `current_` column from top to bottom and you get 10, 20, 30, 40, 50, 60, 65, 70, then the end. Two of those steps are worth drawing. When the iterator moves from 40, it pushes the whole leftmost path of 60's subtree (60 and 50) and lands on 50, with 60 left on the stack:

```text
       40
      /  \
     /    \
   20      60*
  /  \    /  \
 10  30 [50] 70
            /
           65

current_ = 50      stack_ (top first): 60
sorted:  10  20  30  40  50  60  65  70
                         ^
```

Two steps later, moving from 60, it pushes 70 and 65 and lands on 65, with 70 waiting:

```text
       40
      /  \
     /    \
   20      60
  /  \    /  \
 10  30  50  70*
            /
          [65]

current_ = 65      stack_ (top first): 70
sorted:  10  20  30  40  50  60  65  70
                                 ^
```

The cost is easy to account for. Every node is pushed once and popped once over a full traversal, so walking the whole tree takes time proportional to the number of nodes. A single `++` can be expensive, because it may push a long path, but most are cheap, so the average is constant. The stack never holds more than one node per level of the tree. In a balanced tree that is small; in a tree shaped like a linked list it can grow to one entry per node.

## The complete iterator

Everything else in the iterator is carried over from the singly linked list. The six type aliases, the `IsConst` template parameter with `std::conditional_t`, `operator*`, `operator->`, both forms of `operator++`, `operator==`, `operator!=`, and the default constructor all work as before, with `current_` in place of `node_`. Only `operator++` and the constructor changed. Here is the finished program, with a tree class around it. `Insert` is the BST insert you already know, plus setting each new node's `parent`.

```cpp
#include <algorithm>
#include <cstddef>
#include <iostream>
#include <iterator>
#include <stack>
#include <type_traits>

template <typename T>
struct TNode {
  T value;
  TNode<T>* left = nullptr;
  TNode<T>* right = nullptr;
  TNode<T>* parent = nullptr;
  TNode(T value) : value(value) {}
};

template <typename T, bool IsConst = false>
class BSTIterator {
 public:
  using iterator_category = std::forward_iterator_tag;
  using iterator_concept = std::forward_iterator_tag;
  using value_type = T;
  using difference_type = std::ptrdiff_t;
  using pointer = std::conditional_t<IsConst, const T*, T*>;
  using reference = std::conditional_t<IsConst, const T&, T&>;

  BSTIterator() = default;
  explicit BSTIterator(TNode<T>* root) {
    PushLeftPath(root);
    TakeTop();
  }

  reference operator*() const { return current_->value; }
  pointer operator->() const { return &current_->value; }

  BSTIterator& operator++() {
    PushLeftPath(current_->right);
    TakeTop();
    return *this;
  }
  BSTIterator operator++(int) {
    BSTIterator copy = *this;
    ++(*this);
    return copy;
  }

  bool operator==(const BSTIterator& other) const {
    return current_ == other.current_;
  }
  bool operator!=(const BSTIterator& other) const {
    return current_ != other.current_;
  }

 private:
  void PushLeftPath(TNode<T>* node) {
    while (node != nullptr) {
      stack_.push(node);
      node = node->left;
    }
  }
  void TakeTop() {
    if (stack_.empty()) {
      current_ = nullptr;
    } else {
      current_ = stack_.top();
      stack_.pop();
    }
  }

  TNode<T>* current_ = nullptr;
  std::stack<TNode<T>*> stack_;
};

template <typename T>
class BinarySearchTree {
 public:
  using iterator = BSTIterator<T>;
  using const_iterator = BSTIterator<T, true>;

  BinarySearchTree() = default;
  ~BinarySearchTree() { Clear(root_); }
  BinarySearchTree(const BinarySearchTree&) = delete;
  BinarySearchTree& operator=(const BinarySearchTree&) = delete;

  void Insert(const T& value) {
    TNode<T>* parent = nullptr;
    TNode<T>* cur = root_;
    while (cur != nullptr) {
      if (value == cur->value) {
        return;  // ignore duplicates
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

  iterator begin() { return iterator(root_); }
  iterator end() { return iterator(nullptr); }
  const_iterator begin() const { return const_iterator(root_); }
  const_iterator end() const { return const_iterator(nullptr); }
  const_iterator cbegin() const { return begin(); }
  const_iterator cend() const { return end(); }

 private:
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

void PrintAll(const BinarySearchTree<int>& tree) {
  for (int key : tree) {
    std::cout << key << " ";
  }
  std::cout << "\n";
}

int main() {
  static_assert(std::forward_iterator<BSTIterator<int>>);
  static_assert(std::forward_iterator<BSTIterator<int, true>>);

  BinarySearchTree<int> tree;
  for (int key : {40, 20, 60, 10, 30, 50, 70, 65}) {
    tree.Insert(key);
  }

  std::cout << "sorted: ";
  PrintAll(tree);

  auto it = std::find(tree.begin(), tree.end(), 50);
  std::cout << "found: " << *it << "\n";
  ++it;
  std::cout << "after it: " << *it << "\n";
  std::cout << "count: " << std::distance(tree.begin(), tree.end()) << "\n";

  BinarySearchTree<int> empty;
  std::cout << "empty tree has begin == end: " << (empty.begin() == empty.end()) << "\n";
  return 0;
}
```

```output
sorted: 10 20 30 40 50 60 65 70 
found: 50
after it: 60
count: 8
empty tree has begin == end: 1
```

The two `static_assert` lines ask the compiler whether `BSTIterator` satisfies the standard's `std::forward_iterator` concept, for both the mutable and the const version. They compile only if the aliases, the operators, and the default constructor are all in place, so they are a quick way to check an iterator against the contract. `PrintAll` takes the tree by `const&`, so its loop calls the `const` overloads of `begin()` and `end()` and uses the `const_iterator`. `std::find` and `std::distance` work because the iterator declares itself a forward iterator and honors the contract.

Equality compares only `current_`. The stack never needs to be inspected. A node has exactly one path from the root, so two iterators that reached the same node by walking from `begin()` are waiting on the same ancestors.

!!! warning "Common mistake: pushing only the right child"
    `++` must push the leftmost path of the right child, not just the right child itself. If you write `stack_.push(current_->right)` the iterator still looks plausible, but it skips every node on that subtree's left side. On the example tree it prints `10 20 30 40 60 70`: it jumps from 40 straight to 60 and misses 50, and later jumps from 60 to 70 and misses 65.

!!! warning "Common mistake: changing keys, or the tree, while iterating"
    A mutable `iterator` hands out `T&`, so `*it = 5` can silently break the tree's ordering. The standard library avoids the problem by making `std::set` iterators read-only. The stack also holds raw node pointers, so calling `Insert` while iterating can make the iterator skip or repeat keys, and removing a node the stack still refers to leaves a dangling pointer. Finish the loop before you change the tree.

!!! tip "Prefer prefix ++ on tree iterators"
    The postfix `it++` copies the iterator, and copying a stack-based iterator copies the whole stack. On a list iterator the copy is one pointer. When you do not need the old position, write `++it`.

## Using parent pointers instead

The stack is not the only way to remember where to go next. Every node already knows its parent, so an iterator can find the ancestor it needs by climbing, with no stack at all. The rule for the next node after `X` is:

1. If `X` has a right child, go to it, then follow `left` pointers to the leftmost node.
2. Otherwise, climb: move up while the current node is its parent's right child, since that parent has already been visited. Stop at the first parent you arrive at from a left child. That parent is the next node. If the climb runs off the top of the tree, there is no next node and the iterator is at the end.

Take 30 in the example tree. It has no right child. Its parent is 20, and 30 is 20's right child, so climb. The parent of 20 is 40, and 20 is 40's left child, so stop: the successor is 40. Take 70: no right child; 70 is the right child of 60, and 60 is the right child of 40, and 40 has no parent. The climb runs off the top, so `Successor` returns `nullptr`, which is the end. Take 65: no right child, but it is the left child of 70, so the very first parent is the answer. The `Successor` function below is the rule written as code. The program starts at the leftmost node and calls `Successor` until it returns `nullptr`.

```cpp
#include <iostream>

struct Node {
  int value;
  Node* left = nullptr;
  Node* right = nullptr;
  Node* parent = nullptr;
  explicit Node(int value) : value(value) {}
};

Node* Insert(Node* root, int value) {
  Node* node = new Node(value);
  if (root == nullptr) {
    return node;
  }
  Node* cur = root;
  while (true) {
    Node*& child = (value < cur->value) ? cur->left : cur->right;
    if (child == nullptr) {
      child = node;
      node->parent = cur;
      return root;
    }
    cur = child;
  }
}

void Free(Node* node) {
  if (node != nullptr) {
    Free(node->left);
    Free(node->right);
    delete node;
  }
}

Node* Successor(Node* node) {
  if (node->right != nullptr) {
    node = node->right;
    while (node->left != nullptr) {
      node = node->left;
    }
    return node;
  }
  Node* child = node;
  Node* parent = node->parent;
  while (parent != nullptr && child == parent->right) {
    child = parent;
    parent = parent->parent;
  }
  return parent;
}

int main() {
  Node* root = nullptr;
  for (int key : {40, 20, 60, 10, 30, 50, 70, 65}) {
    root = Insert(root, key);
  }

  Node* node = root;
  while (node->left != nullptr) {
    node = node->left;
  }
  for (; node != nullptr; node = Successor(node)) {
    std::cout << node->value << " ";
  }
  std::cout << "\n";

  Free(root);
  return 0;
}
```

```output
10 20 30 40 50 60 65 70
```

Wrapping this logic in an iterator means moving the body of `Successor` into `operator++` and keeping `current_` as the only data member. Compare the two designs:

| | Stack of ancestors | Parent pointers |
| --- | --- | --- |
| State in the iterator | `current_` plus a `std::stack` (up to one entry per level) | `current_` only |
| Cost of copying an iterator | proportional to the stack height | one pointer |
| What a node must store | `left`, `right` | `left`, `right`, `parent` |
| `begin()` | walk down the leftmost path | walk down the leftmost path |
| `++` | one step is O(height); a full walk averages O(1) per step | same |
| Stepping backward | not possible; the stack only remembers ancestors still to visit | possible with the mirror-image rule (next lesson) |

The stack version needs nothing from the nodes beyond `left` and `right`, which makes it the right choice when nodes have no parent pointer. The parent version makes iterators as light as a list iterator, and it is the version that extends to moving backward.

## Sets and maps in the standard library

`std::set` and `std::map` are balanced binary search trees, and their iterators are the same idea you just built: in-order, behind `*`, `++`, `==`, and `!=`. That is why a range-based `for` over either one produces sorted output.

```cpp
#include <iostream>
#include <map>
#include <set>
#include <string>

int main() {
  std::set<int> ids{40, 20, 60, 10, 30, 20};
  for (int id : ids) {
    std::cout << id << " ";
  }
  std::cout << "\n";

  std::map<std::string, int> scores{{"mia", 82}, {"ben", 91}, {"zoe", 77}};
  for (const auto& entry : scores) {
    std::cout << entry.first << "=" << entry.second << " ";
  }
  std::cout << "\n";
  return 0;
}
```

```output
10 20 30 40 60 
ben=91 mia=82 zoe=77 
```

The values were inserted out of order, and the duplicate 20 appears once, but both containers iterate in sorted key order. A `std::set` iterator gives read-only access to its keys, for the reason in the warning above: changing a key in place would break the tree. A `std::map` iterator refers to a `std::pair` whose first member, the key, is `const`.

The common standard library implementations keep a parent pointer in each tree node and use the climbing rule rather than a stack, so an iterator stays one pointer wide and can also step backward. The code you write to loop over a `std::set` is the same loop you would write for a list or a vector. That is the point of the iterator abstraction: what the caller sees stays the same, and the cost of finding "next" is hidden behind `++`.

## Recap

- A linked-list iterator advances with one pointer hop. In a binary search tree the next key in sorted order can be a descendant or a distant ancestor, so `operator++` has to compute it, and the iterator needs extra state.
- Recursive in-order traversal keeps its place on the call stack. An iterator must return after every step, so it keeps that place in an explicit `std::stack` of the ancestors still waiting to be visited. Last in, first out is the order the traversal needs.
- The **leftmost path** of a subtree is the chain you get by following `left` pointers from its root.
- Construction pushes the leftmost path of the root, then pops the top as `current_`. That is the smallest key. `end()` has `current_ == nullptr` and an empty stack, and an empty tree has `begin() == end()`.
- `operator++` pushes the leftmost path of `current_->right`, then pops the top as the new `current_`, or sets it to `nullptr` if the stack is empty. Walking the whole tree costs time proportional to the number of nodes.
- `current_` is never on the stack. Equality compares `current_` only.
- The interface is the same as the list iterator's: the six type aliases, `IsConst` with `std::conditional_t`, `operator*`, `operator->`, prefix and postfix `++`, `==`, `!=`, and a default constructor.
- Parent-pointer alternative: go to the leftmost node of the right subtree if there is a right child, otherwise climb while you are a right child and stop at the first parent reached from a left child. Running off the top means the end.
- `std::set` and `std::map` iterate in sorted order through the same kind of tree iterator, and their keys are read-only.
