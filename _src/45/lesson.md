---
summary: Walk a singly linked list with a separate current pointer, free every node safely, splice nodes in and out of the middle, and make the list safe to copy.
---

## Why walking matters

The list from the last lesson grows and shrinks at its ends: `PushBack`, `PushFront`, and `PopFront` touch only `head_` and `tail_`. Almost everything else you want from a list happens in the middle. Find a value. Insert after a particular node. Remove a node by value. Free the whole chain when the list goes away.

A linked list has no `list[3]`. The nodes are scattered on the free store, so there is no arithmetic that jumps to the fourth one. You reach it by starting at `head_` and following `next` pointers three times. Every operation in this lesson begins with that walk, and then the real work is **keeping the chain intact** while you change it.

The diagrams use the same notation as before: `[value|next]`, with `*` meaning "`next` points at the box to its right" and `/` meaning `nullptr`.

## Traversing with current

**Traversing** a list means visiting its nodes one at a time by following `next` pointers. You start with a pointer to the first node and move it forward until you find what you want or fall off the end.

```cpp
Node* current = head_;
while (current != nullptr) {
  // use current->value here
  current = current->next;
}
```

`current` is an ordinary local pointer that starts as a copy of `head_`. Changing `current` never changes the list; only writing through it (`current->next = ...`) does. The loop ends when `current` becomes `nullptr`, which happens right after the last node, because the last node's `next` is `nullptr`.

Searching is the same loop with an early exit. This member function returns the position of the first node holding `value`, or `-1`:

```cpp
int SinglyLinkedList::IndexOf(int value) const {
  int index = 0;
  for (const Node* current = head_; current != nullptr; current = current->next) {
    if (current->value == value) {
      return index;
    }
    ++index;
  }
  return -1;
}
```

Two loop conditions come up constantly, and they stop in different places:

| Condition | The loop stops when | Use it to | On an empty list |
| --- | --- | --- | --- |
| `current != nullptr` | `current` has moved past the last node | visit every node, or search | Body never runs; safe |
| `current->next != nullptr` | `current` is **at** the last node | stop on a node so you can change its `next` | Crashes: `current` is null, so `current->next` dereferences null |

Reaching the node at position `n` takes `n` steps, so these walks take time proportional to the length of the list. That is the price of nodes that are not contiguous.

!!! warning "Common mistake: walking with head_ itself"
    It is tempting to skip the extra variable and advance `head_`:

    ```cpp
    void SinglyLinkedList::Print() {
      while (head_ != nullptr) {
        std::cout << head_->value << " ";
        head_ = head_->next;   // head_ moves, and nothing remembers where it started
      }
    }
    ```

    When the loop ends, `head_` is `nullptr`. The list now thinks it is empty, but the nodes are still on the free store with nothing pointing at the first one:

    ```text
    head_ = nullptr

    [10|*]-->[20|*]-->[30|/]
                        ^
                        |
                      tail_
    ```

    The destructor starts at `head_`, finds nothing, and deletes nothing, so all three nodes leak. The leak checker you used in the memory-tools lessons reports it. Always copy `head_` into a separate `current`, and leave `head_` alone unless you are deliberately changing which node is first.

## Freeing every node

Every `new` needs a matching `delete`, and the list made one `new` per node. `delete head_;` frees one node and leaves the rest of the chain unreachable, so freeing a list means walking it and deleting each node. The destructor does that, and so does a `Clear()` member that empties the list while keeping it usable:

```cpp
void SinglyLinkedList::Clear() {
  Node* current = head_;
  while (current != nullptr) {
    Node* next = current->next;   // 1. remember where the chain continues
    delete current;               // 2. free this node
    current = next;               // 3. move on
  }
  head_ = nullptr;
  tail_ = nullptr;
}

SinglyLinkedList::~SinglyLinkedList() {
  Clear();
}
```

The order of the three lines inside the loop is not negotiable. Once `delete current` runs, the node is gone, and so is its `next` field. So you read `next` first.

```text
Before the first pass:
head_                      tail_
  |                          |
  v                          v
[10|*]-->[20|*]-->[30|/]
  ^
current

After one pass:  next = current->next;  delete current;  current = next;
head_ (stale)              tail_
  |                          |
  v                          v
(freed)   [20|*]-->[30|/]
            ^
          current
```

The loop repeats until `current` is `nullptr`. After it, `head_` and `tail_` still hold the addresses of freed nodes. The last two lines of `Clear` reset them so the list is a valid empty list again. That matters for `Clear`, because a later `PushBack` would otherwise link onto freed memory. In a destructor the object is about to vanish, so it would not matter there, but writing it once in `Clear` and calling that from the destructor keeps the two consistent.

!!! warning "Common mistake: reading a node after deleting it"
    ```cpp
    delete current;
    current = current->next;   // use after free
    ```

    This often appears to work, because the freed memory has not been overwritten yet. It is still undefined behavior, and the address sanitizer reports it.

To watch the order, here is a node that announces when it is destroyed. (The `~Node` is only for this demo; real nodes stay silent.)

```cpp
#include <iostream>

struct Node {
  int value;
  Node* next = nullptr;
  Node(int value) : value(value) {}
  ~Node() { std::cout << "freeing " << value << "\n"; }
};

class SinglyLinkedList {
 public:
  SinglyLinkedList() = default;
  ~SinglyLinkedList() { Clear(); }
  SinglyLinkedList(const SinglyLinkedList& other) = delete;
  SinglyLinkedList& operator=(const SinglyLinkedList& other) = delete;

  void PushBack(int value) {
    Node* new_node = new Node(value);
    if (head_ == nullptr) {
      head_ = new_node;
      tail_ = new_node;
      return;
    }
    tail_->next = new_node;
    tail_ = new_node;
  }

  void Clear() {
    Node* current = head_;
    while (current != nullptr) {
      Node* next = current->next;
      delete current;
      current = next;
    }
    head_ = nullptr;
    tail_ = nullptr;
  }

 private:
  Node* head_ = nullptr;
  Node* tail_ = nullptr;
};

int main() {
  {
    SinglyLinkedList list;
    list.PushBack(1);
    list.PushBack(2);
    list.PushBack(3);
    std::cout << "leaving scope\n";
  }
  std::cout << "after scope\n";
  return 0;
}
```

```output
leaving scope
freeing 1
freeing 2
freeing 3
after scope
```

When `list` goes out of scope its destructor runs, and the nodes are freed from the front to the back, one `delete` each.

## Inserting after a node

To insert a node after a particular value, you walk until `current` is the node to insert after, then splice the new node in. Splicing takes exactly two assignments:

```cpp
new_node->next = current->next;   // 1. new node takes over "whatever came next"
current->next = new_node;         // 2. current now points at the new node
```

Here is `25` going in after `20`:

```text
Before:
head_             tail_
  |                 |
  v                 v
[10|*]-->[20|*]-->[30|/]
           ^
           |
         current           new_node --> [25|/]

After  new_node->next = current->next;
[10|*]-->[20|*]-->[30|/]
           ^         ^
           |         |
         current   [25|*]  <-- new_node

After  current->next = new_node;
[10|*]-->[20|*]   [30|/]
           |        ^
           v        |
         [25|*]-----+
```

Straightened out, that is `[10|*]-->[20|*]-->[25|*]-->[30|/]`, and no node was moved or copied. Notice how little this touched: two pointers. An array would have shifted every element after the insertion point.

The order is the same lesson as in part 1: attach the new node to the existing structure first. The old `current->next` is the **only** pointer to the rest of the list. If you overwrite it first, you lose the way to `30`:

!!! warning "Common mistake: updating current->next first"
    ```cpp
    current->next = new_node;         // the only pointer to 30 is overwritten
    new_node->next = current->next;   // current->next is new_node, so this is a self-pointer
    ```

    ```text
    [10|*]-->[20|*]-->[25|*]--+        [30|/]
                      ^     |
                      +-----+
    ```

    The new node points at itself and the rest of the list (`30` and anything after it) is cut off.

There is one more case. If `current` is the last node, the new node becomes the new last node, so `tail_` must move. Here is the whole operation, with the allocation placed after the search so that a failed search allocates nothing:

```cpp
bool SinglyLinkedList::InsertAfter(int target, int value) {
  Node* current = head_;
  while (current != nullptr && current->value != target) {
    current = current->next;
  }
  if (current == nullptr) {
    return false;
  }
  Node* new_node = new Node(value);
  new_node->next = current->next;
  current->next = new_node;
  if (current == tail_) {
    tail_ = new_node;
  }
  return true;
}
```

A singly linked list can insert only **after** a node it already holds, because changing a node's neighbor means changing the node before it, and a node cannot reach backward. To insert *before* something, you walk to the node in front of it, which is why insertion at a numbered position stops one node early. The same idea inserts into a sorted list: walk until the node's `next` is the first value larger than the new one, then splice there.

## Removing a node

Removing a node means making its predecessor skip over it. Pointing the predecessor's `next` at the removed node's `next` bypasses the node; then you `delete` it. So the walk needs two pointers: `current`, the node to remove, and `previous`, the node just before it.

```cpp
bool SinglyLinkedList::Remove(int value) {
  Node* previous = nullptr;
  Node* current = head_;
  while (current != nullptr && current->value != value) {
    previous = current;
    current = current->next;
  }
  if (current == nullptr) {
    return false;               // not found (this also covers an empty list)
  }
  if (previous == nullptr) {
    head_ = current->next;      // removing the first node
  } else {
    previous->next = current->next;
  }
  if (current == tail_) {
    tail_ = previous;           // removing the last node
  }
  delete current;
  return true;
}
```

Removing `20` from `10 -> 20 -> 30`, the middle case:

```text
Before:
head_             tail_
  |                 |
  v                 v
[10|*]-->[20|*]-->[30|/]
  ^        ^
  |        |
previous current

After  previous->next = current->next;
[10|*]-------------+
                   v
         [20|*]-->[30|/]       (20 is bypassed; nothing points at it)

After  delete current;
[10|*]-->[30|/]
```

The special cases are exactly the places where `head_` or `tail_` is involved, and the code above handles all four in one pass:

| Node being removed | `previous` | What changes |
| --- | --- | --- |
| In the middle | the node before it | `previous->next` skips it |
| The first node | `nullptr` | `head_` moves to `current->next` |
| The last node | the node before it | `previous->next` becomes `nullptr`, and `tail_ = previous` |
| The only node | `nullptr` | `head_` becomes `nullptr`, and `tail_ = previous` is also `nullptr` |

Here is the last-node case on `10 -> 20 -> 30`:

```text
Before removing 30:
head_             tail_
  |                 |
  v                 v
[10|*]-->[20|*]-->[30|/]
           ^         ^
           |         |
        previous  current

After  previous->next = current->next;  tail_ = previous;  delete current;
head_    tail_
  |        |
  v        v
[10|*]-->[20|/]
```

The assignment `tail_ = previous` is worth a second look. When `previous` is `nullptr` the list had a single node and is now empty, so `tail_` correctly becomes `nullptr` as well. One line covers both cases.

Unlink first, and delete last. If you `delete current` before reading `current->next`, you read freed memory. The same goes for removal as for insertion: the order of the pointer updates is the whole difficulty.

All of the operations so far fit in one class. This program uses each of them and checks the invariants along the way, in particular that `PushBack` still works after the tail has been changed by an insertion or a removal:

```cpp
#include <iostream>

struct Node {
  int value;
  Node* next = nullptr;
  Node(int value) : value(value) {}
};

class SinglyLinkedList {
 public:
  SinglyLinkedList() = default;
  ~SinglyLinkedList() { Clear(); }
  SinglyLinkedList(const SinglyLinkedList& other) = delete;
  SinglyLinkedList& operator=(const SinglyLinkedList& other) = delete;

  void PushBack(int value) {
    Node* new_node = new Node(value);
    if (head_ == nullptr) {
      head_ = new_node;
      tail_ = new_node;
      return;
    }
    tail_->next = new_node;
    tail_ = new_node;
  }

  int IndexOf(int value) const {
    int index = 0;
    for (const Node* current = head_; current != nullptr; current = current->next) {
      if (current->value == value) {
        return index;
      }
      ++index;
    }
    return -1;
  }

  bool InsertAfter(int target, int value) {
    Node* current = head_;
    while (current != nullptr && current->value != target) {
      current = current->next;
    }
    if (current == nullptr) {
      return false;
    }
    Node* new_node = new Node(value);
    new_node->next = current->next;
    current->next = new_node;
    if (current == tail_) {
      tail_ = new_node;
    }
    return true;
  }

  bool Remove(int value) {
    Node* previous = nullptr;
    Node* current = head_;
    while (current != nullptr && current->value != value) {
      previous = current;
      current = current->next;
    }
    if (current == nullptr) {
      return false;
    }
    if (previous == nullptr) {
      head_ = current->next;
    } else {
      previous->next = current->next;
    }
    if (current == tail_) {
      tail_ = previous;
    }
    delete current;
    return true;
  }

  void Clear() {
    Node* current = head_;
    while (current != nullptr) {
      Node* next = current->next;
      delete current;
      current = next;
    }
    head_ = nullptr;
    tail_ = nullptr;
  }

  void Print() const {
    if (head_ == nullptr) {
      std::cout << "(empty)\n";
      return;
    }
    for (const Node* current = head_; current != nullptr; current = current->next) {
      std::cout << current->value;
      if (current->next != nullptr) {
        std::cout << " -> ";
      }
    }
    std::cout << "\n";
  }

 private:
  Node* head_ = nullptr;
  Node* tail_ = nullptr;
};

int main() {
  SinglyLinkedList list;
  list.PushBack(10);
  list.PushBack(20);
  list.PushBack(30);
  std::cout << "IndexOf(20) = " << list.IndexOf(20) << "\n";
  std::cout << "IndexOf(99) = " << list.IndexOf(99) << "\n";

  list.InsertAfter(20, 25);   // middle
  list.InsertAfter(30, 40);   // after the tail: tail_ must move
  list.PushBack(50);          // proves tail_ is now the node holding 40
  list.Print();

  std::cout << std::boolalpha;
  std::cout << "InsertAfter(99, 1) = " << list.InsertAfter(99, 1) << "\n";

  list.Remove(10);            // head
  list.Remove(50);            // tail
  list.Remove(25);            // middle
  std::cout << "Remove(7) = " << list.Remove(7) << "\n";
  list.Print();

  list.Remove(20);
  list.Remove(30);
  list.Remove(40);            // the only node left
  list.Print();
  list.PushBack(1);           // proves tail_ was reset when the list emptied
  list.Print();
  return 0;
}
```

```output
IndexOf(20) = 1
IndexOf(99) = -1
10 -> 20 -> 25 -> 30 -> 40 -> 50
InsertAfter(99, 1) = false
Remove(7) = false
20 -> 30 -> 40
(empty)
1
```

## The rule of three for a list

A list class owns memory, so it has a destructor, and the **rule of three** says that a class with a destructor almost always needs a copy constructor and a copy assignment operator too. For a list, the reason is concrete. The compiler-generated copy copies the members one by one, and the members are two pointers:

```text
a.head_ --+
          v
        [10|*]-->[20|*]-->[30|/]
          ^
b.head_ --+
```

This is a **shallow copy**: `a` and `b` are two lists sharing one chain. Push to one and the other changes. Worse, when both go out of scope, both destructors delete the same three nodes. That is a double free, and the program crashes or corrupts the heap.

You have two honest options:

- **Forbid copying** with `= delete`, which is what the classes so far have done. If nobody needs to copy the list, this is the smallest and safest choice.
- **Write a deep copy**, which builds new nodes holding the same values.

A deep copy is a walk plus `PushBack`. The copy constructor starts from an empty list (the in-class `= nullptr` initializers see to that) and appends one new node for every node in `other`. The assignment operator does the same after emptying the left-hand side:

```cpp
SinglyLinkedList::SinglyLinkedList(const SinglyLinkedList& other) {
  for (const Node* current = other.head_; current != nullptr; current = current->next) {
    PushBack(current->value);
  }
}

SinglyLinkedList& SinglyLinkedList::operator=(const SinglyLinkedList& other) {
  if (this == &other) {
    return *this;
  }
  Clear();
  for (const Node* current = other.head_; current != nullptr; current = current->next) {
    PushBack(current->value);
  }
  return *this;
}
```

The `this == &other` check matters. If someone writes `list = list`, then `Clear()` would destroy the very nodes the loop is about to read. Assignment also has to free the left side's old nodes (`Clear()`), or they leak. Here is the result:

```cpp
#include <iostream>

struct Node {
  int value;
  Node* next = nullptr;
  Node(int value) : value(value) {}
};

class SinglyLinkedList {
 public:
  SinglyLinkedList() = default;
  SinglyLinkedList(const SinglyLinkedList& other) {
    for (const Node* current = other.head_; current != nullptr; current = current->next) {
      PushBack(current->value);
    }
  }
  SinglyLinkedList& operator=(const SinglyLinkedList& other) {
    if (this == &other) {
      return *this;
    }
    Clear();
    for (const Node* current = other.head_; current != nullptr; current = current->next) {
      PushBack(current->value);
    }
    return *this;
  }
  ~SinglyLinkedList() { Clear(); }

  void PushBack(int value) {
    Node* new_node = new Node(value);
    if (head_ == nullptr) {
      head_ = new_node;
      tail_ = new_node;
      return;
    }
    tail_->next = new_node;
    tail_ = new_node;
  }

  void Clear() {
    Node* current = head_;
    while (current != nullptr) {
      Node* next = current->next;
      delete current;
      current = next;
    }
    head_ = nullptr;
    tail_ = nullptr;
  }

  void Print() const {
    if (head_ == nullptr) {
      std::cout << "(empty)\n";
      return;
    }
    for (const Node* current = head_; current != nullptr; current = current->next) {
      std::cout << current->value;
      if (current->next != nullptr) {
        std::cout << " -> ";
      }
    }
    std::cout << "\n";
  }

 private:
  Node* head_ = nullptr;
  Node* tail_ = nullptr;
};

int main() {
  SinglyLinkedList original;
  original.PushBack(1);
  original.PushBack(2);
  original.PushBack(3);

  SinglyLinkedList copy(original);   // copy constructor
  copy.PushBack(4);
  original.Print();
  copy.Print();

  SinglyLinkedList other;
  other.PushBack(9);
  other = original;                  // copy assignment: frees the 9, then copies
  other.PushBack(5);
  original.Print();
  other.Print();
  return 0;
}
```

```output
1 -> 2 -> 3
1 -> 2 -> 3 -> 4
1 -> 2 -> 3
1 -> 2 -> 3 -> 5
```

Each list now owns its own nodes. Changing `copy` or `other` leaves `original` untouched, and each destructor frees only its own chain.

## Recap

- A linked list has no indexing. To reach a node you **traverse**: copy `head_` into a local `current` and follow `next` until you find what you want or `current` is `nullptr`.
- Never advance `head_` itself while walking. It is the only way into the list, and losing it leaks every node.
- `while (current != nullptr)` visits every node and is safe on an empty list. `while (current->next != nullptr)` stops at the last node and crashes on an empty list.
- To free the list, walk it: save `next`, `delete current`, then move to the saved `next`. Afterwards set `head_` and `tail_` to `nullptr`. The destructor can call a `Clear()` that does this.
- To insert after `current`, set `new_node->next = current->next` first and `current->next = new_node` second. Reversing them cuts off the rest of the list. If `current` was the tail, move `tail_` to the new node.
- To remove a node, keep a `previous` pointer. Set `previous->next = current->next` (or move `head_` if `previous` is `nullptr`), set `tail_ = previous` if the tail was removed, and `delete` last.
- A singly linked list can insert only *after* a node it already has. Inserting before a node, or removing one, needs that node's predecessor, and finding the predecessor takes a walk from `head_`.
- A list that owns nodes needs the rule of three. The default copy is shallow and leads to a double free. Either `= delete` the copy operations or write a deep copy that allocates new nodes. Assignment must check for self-assignment and free the old nodes first.
