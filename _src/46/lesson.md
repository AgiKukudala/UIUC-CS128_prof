---
summary: Adding a prev pointer to each node lets a list be walked in both directions and makes removal at either end constant time, at the cost of more pointer upkeep.
---

## Why a second pointer

A singly linked list only knows where each node's successor is. That one-way street makes some operations needlessly slow.

Take `PopBack`. The last node is easy to find because `tail_` points at it. But removing it means setting the **second-to-last** node's `next` to `nullptr` and moving `tail_` back to that node, and nothing leads backward from the last node. The only way to find the second-to-last node is to walk from `head_` all the way down the list. For a thousand nodes that is a thousand steps to remove one.

The same problem appears when you already hold a pointer to the node you want to remove. A singly linked list still has to walk from `head_` to find the node in front of it. Think of a browser's history: going back one page and going forward one page should both be a single step, and a one-way chain cannot do that.

The fix is to give every node a second pointer, `prev`, which points at the node before it. A list built from such nodes is a **doubly linked list**. The predecessor of any node is now one dereference away, and the list can be walked in either direction. The cost is one extra pointer per node and more pointers to keep consistent on every change. This lesson covers that trade.

## The DNode and its list

A **doubly linked node** stores a value, a `next` pointer to its successor, and a `prev` pointer to its predecessor. This is the templated form you used at the end of part 1, with one more pointer:

```cpp
template <typename T>
struct DNode {
  T data;
  DNode<T>* next = nullptr;
  DNode<T>* prev = nullptr;
  DNode(const T& data) : data(data) {}
};
```

The first node's `prev` is `nullptr`, and the last node's `next` is `nullptr`, so the list still has two clear ends. Every node in between is linked in both directions. In the diagrams, a node is drawn `[prev|value|next]`: `<` means "`prev` points at the box to the left", `>` means "`next` points at the box to the right", and `/` means `nullptr`. The two-way connector `<-->` stands for both pointers at once.

```text
head_                               tail_
    |                                   |
    v                                   v
[/|10|>]<-->[<|20|>]<-->[<|30|>]<-->[<|40|/]
```

Here is the smallest possible example: three nodes linked by hand, in both directions, then walked forward from the first node and backward from the last.

```cpp
#include <iostream>

template <typename T>
struct DNode {
  T data;
  DNode<T>* next = nullptr;
  DNode<T>* prev = nullptr;
  DNode(const T& data) : data(data) {}
};

int main() {
  DNode<int>* a = new DNode<int>(10);
  DNode<int>* b = new DNode<int>(20);
  DNode<int>* c = new DNode<int>(30);
  a->next = b;
  b->prev = a;
  b->next = c;
  c->prev = b;

  std::cout << "forward: ";
  for (const DNode<int>* current = a; current != nullptr; current = current->next) {
    std::cout << current->data;
    if (current->next != nullptr) {
      std::cout << " -> ";
    }
  }
  std::cout << "\nbackward: ";
  for (const DNode<int>* current = c; current != nullptr; current = current->prev) {
    std::cout << current->data;
    if (current->prev != nullptr) {
      std::cout << " -> ";
    }
  }
  std::cout << "\n";

  delete a;
  delete b;
  delete c;
  return 0;
}
```

```output
forward: 10 -> 20 -> 30
backward: 30 -> 20 -> 10
```

Notice that each link took two assignments: `a->next = b` and `b->prev = a`. Forgetting the second half leaves a list that walks forward correctly and goes wrong the moment anything walks backward.

The list class keeps `head_` and `tail_`, as before. In a singly linked list `tail_` was a convenience. Here it is essential, because backward traversal and every operation at the back start from it. The invariants become:

1. `head_` and `tail_` are both `nullptr` or both non-null.
2. `head_->prev` and `tail_->next` are `nullptr`.
3. For every node `n` with a successor, `n->next->prev == n`. Equivalently, every `next` link is mirrored by a `prev` link.

Number 3 is the new one, and almost every doubly linked list bug breaks it.

## Pushing and popping at both ends

`PushBack` now has three assignments in the non-empty case:

```cpp
new_node->prev = tail_;     // 1. new node points back at the old last node
tail_->next = new_node;     // 2. old last node points forward at the new one
tail_ = new_node;           // 3. tail_ moves
```

An empty list is the same as before: the new node becomes both `head_` and `tail_`, with both of its pointers `nullptr`.

```text
Before PushBack(40):
head_                   tail_
    |                       |
    v                       v
[/|10|>]<-->[<|20|>]<-->[<|30|/]      [/|40|/]  <-- new_node

After steps 1 and 2 (tail_ has not moved yet):
head_                   tail_
    |                       |
    v                       v
[/|10|>]<-->[<|20|>]<-->[<|30|>]<-->[<|40|/]

After step 3:
head_                               tail_
    |                                   |
    v                                   v
[/|10|>]<-->[<|20|>]<-->[<|30|>]<-->[<|40|/]
```

As always, the new node learns where it fits (step 1) before the old structure is changed (step 2), and `tail_` moves last because step 2 relies on it still pointing at the old last node. `PushFront` is the mirror image: `new_node->next = head_; head_->prev = new_node; head_ = new_node;`.

The payoff is `PopBack`. It no longer needs a walk, because the new last node is just `tail_->prev`:

```cpp
DNode<T>* old_tail = tail_;
T value = old_tail->data;
tail_ = old_tail->prev;
if (tail_ == nullptr) {
  head_ = nullptr;           // that was the only node
} else {
  tail_->next = nullptr;     // the new last node has no successor
}
delete old_tail;
```

`PopFront` is the mirror: `head_ = old_head->next`, then either `tail_ = nullptr` or `head_->prev = nullptr`. The extra step compared with a singly linked list is clearing the survivor's pointer to the node you are about to delete. In `PopBack`, if you leave `tail_->next` pointing at `old_tail`, the list has a dangling pointer to freed memory, and walking forward to the end would read it.

So all four operations, `PushFront`, `PushBack`, `PopFront` and `PopBack`, take constant time. A singly linked list could do three of them in constant time.

## Walking both ways

Forward traversal is unchanged: start at `head_` and follow `next` until `nullptr`. Backward traversal is its mirror: start at `tail_` and follow `prev`.

```cpp
for (const DNode<T>* current = head_; current != nullptr; current = current->next) {
  // forward: visits the first node first
}
for (const DNode<T>* current = tail_; current != nullptr; current = current->prev) {
  // backward: visits the last node first
}
```

As in the singly linked list, always walk with a separate `current` variable. Moving `head_` or `tail_` loses the end of the list.

Being able to start from either end is more than a convenience. If you want the **last** node holding a value, start at `tail_` and stop at the first match. A singly linked list would have to scan the whole list and remember the latest match.

```cpp
DNode<T>* FindLast(const T& value) const {
  for (DNode<T>* current = tail_; current != nullptr; current = current->prev) {
    if (current->data == value) {
      return current;
    }
  }
  return nullptr;
}
```

The same reasoning decides where to begin whenever a position is known to be near an end. Reading the third node from the back is two steps from `tail_`, and not a walk of `size - 3` steps from `head_`.

## Inserting in the middle

Inserting in the middle of a doubly linked list takes **four** pointer updates, not two. The new node needs a forward pointer and a backward pointer, and each of its two neighbors needs a pointer to it. To insert a new node immediately before `position`:

```cpp
new_node->next = position;            // 1
new_node->prev = position->prev;      // 2
position->prev->next = new_node;      // 3
position->prev = new_node;            // 4
```

Here `20` goes in front of `30`. The new node first learns both neighbors (steps 1 and 2); then the neighbors are told about it (steps 3 and 4):

```text
Before:
head_       tail_
    |           |
    v           v
[/|10|>]<-->[<|30|/]
                ^
                |
            position      [/|20|/]  <-- new_node

After steps 1 and 2 (the new node points at both neighbors; they do not point at it yet):
[/|10|>]<-->[<|30|/]
    ^           ^
    |           |
    +--[<|20|>]-+

After steps 3 and 4:
head_                   tail_
    |                       |
    v                       v
[/|10|>]<-->[<|20|>]<-->[<|30|/]
```

The order matters, and the reason is the same as in every operation this week: **read a pointer before you overwrite it**. Step 2 copies `position->prev`, and step 4 overwrites it. Follow the pointers through each line:

| After line | `new_node->next` | `new_node->prev` | `10->next` | `30->prev` |
| --- | --- | --- | --- | --- |
| start | `nullptr` | `nullptr` | `30` | `10` |
| 1 | `30` | `nullptr` | `30` | `10` |
| 2 | `30` | `10` | `30` | `10` |
| 3 | `30` | `10` | `20` | `10` |
| 4 | `30` | `10` | `20` | `20` |

The mirror links are updated last, which means that at every moment the list can still be walked from the front. If line 4 ran before line 2, `position->prev` would already be `new_node`, so line 2 would set `new_node->prev = new_node`. The new node would point back at itself, and the way to `10` would be lost.

!!! tip "Name the neighbors first"
    Instead of keeping the four lines in a delicate order, you can copy both neighbors into locals: `DNode<T>* before = position->prev;` and `DNode<T>* after = position;`. Then write `new_node->prev = before; new_node->next = after; before->next = new_node; after->prev = new_node;`. The locals do not change, so the order of the last four statements no longer matters.

The four lines assume that `position` has a predecessor. They also assume `position` exists at all. The edge cases are the places where `head_` or `tail_` has to change:

| Where | What is missing | What to do |
| --- | --- | --- |
| Before the first node | `position->prev` is `nullptr`, so line 3 would dereference null | `PushFront` |
| After the last node (no `position`) | there is no successor to point at | `PushBack` |
| Into an empty list | there are no neighbors at all | `PushBack` or `PushFront`, which set both ends |
| Anywhere else | nothing | the four lines |

```cpp
void InsertBefore(DNode<T>* position, const T& value) {
  if (position == nullptr) {       // "before the end" means at the back
    PushBack(value);
    return;
  }
  if (position->prev == nullptr) { // position is the first node
    PushFront(value);
    return;
  }
  DNode<T>* new_node = new DNode<T>(value);
  new_node->next = position;
  new_node->prev = position->prev;
  position->prev->next = new_node;
  position->prev = new_node;
}
```

## Erasing a node

Here the extra pointer pays for itself. Suppose you hold a pointer `target` to the node you want to remove. Its neighbors are `target->prev` and `target->next`, so there is nothing to search for. The two neighbors are pointed at each other, which skips the node, and then the node is deleted:

```cpp
target->prev->next = target->next;   // predecessor skips target
target->next->prev = target->prev;   // successor skips target
delete target;
```

```text
Before:
head_                   tail_
    |                       |
    v                       v
[/|10|>]<-->[<|20|>]<-->[<|30|/]
                ^
                |
             target

After the two assignments:
[/|10|>]<-------------->[<|30|/]
            [<|20|>]   <-- bypassed: nobody points at it
```

Those two lines assume both neighbors exist. At either end one neighbor is missing, and its place is taken by `head_` or `tail_`:

| `target` is | `target->prev` | `target->next` | Instead of the missing neighbor |
| --- | --- | --- | --- |
| In the middle | a node | a node | nothing; both lines run |
| The first node | `nullptr` | a node | `head_ = target->next` |
| The last node | a node | `nullptr` | `tail_ = target->prev` |
| The only node | `nullptr` | `nullptr` | both `head_` and `tail_` become `nullptr` |

```cpp
void Erase(DNode<T>* target) {
  if (target->prev == nullptr) {
    head_ = target->next;
  } else {
    target->prev->next = target->next;
  }
  if (target->next == nullptr) {
    tail_ = target->prev;
  } else {
    target->next->prev = target->prev;
  }
  delete target;
}
```

The two `if`/`else` pairs each handle one side independently. For the only node, both take their first branch and set `head_` and `tail_` to `nullptr` without any special case. Removing the last node of `10 <-> 20 <-> 30` looks like this:

```text
Before:
head_                   tail_
    |                       |
    v                       v
[/|10|>]<-->[<|20|>]<-->[<|30|/]
                            ^
                            |
                         target

After  tail_ = target->prev;  and  delete target;
head_       tail_
    |           |
    v           v
[/|10|>]<-->[<|20|/]
```

Finally, `delete target` comes last, after both neighbors have stopped pointing at it. A neighbor that still points at a freed node is a dangling pointer, the doubly linked version of reading `current->next` after `delete current`.

Here is the whole class working together, including a `PrintBackward` that proves the `prev` pointers are right:

```cpp
#include <iostream>
#include <stdexcept>
#include <string>

template <typename T>
struct DNode {
  T data;
  DNode<T>* next = nullptr;
  DNode<T>* prev = nullptr;
  DNode(const T& data) : data(data) {}
};

template <typename T>
class DoublyLinkedList {
 public:
  DoublyLinkedList() = default;
  ~DoublyLinkedList() {
    DNode<T>* current = head_;
    while (current != nullptr) {
      DNode<T>* next = current->next;
      delete current;
      current = next;
    }
  }
  DoublyLinkedList(const DoublyLinkedList& other) = delete;
  DoublyLinkedList& operator=(const DoublyLinkedList& other) = delete;

  void PushBack(const T& value) {
    DNode<T>* new_node = new DNode<T>(value);
    if (tail_ == nullptr) {
      head_ = new_node;
      tail_ = new_node;
      return;
    }
    new_node->prev = tail_;
    tail_->next = new_node;
    tail_ = new_node;
  }

  void PushFront(const T& value) {
    DNode<T>* new_node = new DNode<T>(value);
    if (head_ == nullptr) {
      head_ = new_node;
      tail_ = new_node;
      return;
    }
    new_node->next = head_;
    head_->prev = new_node;
    head_ = new_node;
  }

  T PopBack() {
    if (tail_ == nullptr) {
      throw std::out_of_range("PopBack on an empty list");
    }
    DNode<T>* old_tail = tail_;
    T value = old_tail->data;
    tail_ = old_tail->prev;
    if (tail_ == nullptr) {
      head_ = nullptr;
    } else {
      tail_->next = nullptr;
    }
    delete old_tail;
    return value;
  }

  T PopFront() {
    if (head_ == nullptr) {
      throw std::out_of_range("PopFront on an empty list");
    }
    DNode<T>* old_head = head_;
    T value = old_head->data;
    head_ = old_head->next;
    if (head_ == nullptr) {
      tail_ = nullptr;
    } else {
      head_->prev = nullptr;
    }
    delete old_head;
    return value;
  }

  DNode<T>* Find(const T& value) const {
    for (DNode<T>* current = head_; current != nullptr; current = current->next) {
      if (current->data == value) {
        return current;
      }
    }
    return nullptr;
  }

  DNode<T>* FindLast(const T& value) const {
    for (DNode<T>* current = tail_; current != nullptr; current = current->prev) {
      if (current->data == value) {
        return current;
      }
    }
    return nullptr;
  }

  void InsertBefore(DNode<T>* position, const T& value) {
    if (position == nullptr) {
      PushBack(value);
      return;
    }
    if (position->prev == nullptr) {
      PushFront(value);
      return;
    }
    DNode<T>* new_node = new DNode<T>(value);
    new_node->next = position;
    new_node->prev = position->prev;
    position->prev->next = new_node;
    position->prev = new_node;
  }

  void Erase(DNode<T>* target) {
    if (target->prev == nullptr) {
      head_ = target->next;
    } else {
      target->prev->next = target->next;
    }
    if (target->next == nullptr) {
      tail_ = target->prev;
    } else {
      target->next->prev = target->prev;
    }
    delete target;
  }

  void PrintForward() const {
    if (head_ == nullptr) {
      std::cout << "(empty)\n";
      return;
    }
    for (const DNode<T>* current = head_; current != nullptr; current = current->next) {
      std::cout << current->data;
      if (current->next != nullptr) {
        std::cout << " -> ";
      }
    }
    std::cout << "\n";
  }

  void PrintBackward() const {
    if (tail_ == nullptr) {
      std::cout << "(empty)\n";
      return;
    }
    for (const DNode<T>* current = tail_; current != nullptr; current = current->prev) {
      std::cout << current->data;
      if (current->prev != nullptr) {
        std::cout << " -> ";
      }
    }
    std::cout << "\n";
  }

 private:
  DNode<T>* head_ = nullptr;
  DNode<T>* tail_ = nullptr;
};

int main() {
  DoublyLinkedList<std::string> list;
  list.PushBack("b");
  list.PushBack("c");
  list.PushFront("a");
  list.PushBack("b");
  list.PrintForward();
  list.PrintBackward();

  list.InsertBefore(list.FindLast("b"), "x");   // middle
  list.InsertBefore(list.Find("a"), "w");       // front
  list.InsertBefore(nullptr, "z");              // back
  list.PrintForward();
  list.PrintBackward();

  list.Erase(list.Find("x"));                   // middle
  list.Erase(list.Find("w"));                   // first node
  list.Erase(list.Find("z"));                   // last node
  list.PrintForward();
  list.PrintBackward();

  std::string last = list.PopBack();
  std::string first = list.PopFront();
  std::cout << "popped " << last << " and " << first << "\n";
  list.PrintForward();
  list.PrintBackward();

  list.Erase(list.Find("b"));
  list.Erase(list.Find("c"));                   // the only node
  list.PrintForward();
  list.PushBack("q");
  list.PrintBackward();
  return 0;
}
```

```output
a -> b -> c -> b
b -> c -> b -> a
w -> a -> b -> c -> x -> b -> z
z -> b -> x -> c -> b -> a -> w
a -> b -> c -> b
b -> c -> b -> a
popped b and a
b -> c
c -> b
(empty)
q
```

Every operation is checked in both directions. If any `prev` pointer were wrong, one of the `PrintBackward` lines would differ from the reversed `PrintForward` line above it, or the program would crash.

## Singly or doubly?

Neither kind is better everywhere. Here is what the extra pointer buys and costs:

| | Singly linked (`head_` and `tail_`) | Doubly linked |
| --- | --- | --- |
| `PushFront`, `PushBack`, `PopFront` | constant | constant |
| `PopBack` | linear: walk to the second-to-last node | constant |
| Remove a node you hold a pointer to | linear: walk to find its predecessor | constant |
| Walk or search backward | not possible | start at `tail_` and follow `prev` |
| Pointer updates for a middle insert or erase | 2 | 4 |
| Memory per node | the value and 1 pointer | the value and 2 pointers |

For an `int` on a typical 64-bit machine a singly linked node takes 16 bytes and a doubly linked one takes 24. For a larger value type the extra pointer is a small fraction of the node. Using a doubly linked list is worthwhile when you remove from the back, remove nodes you already have a pointer to, or walk in both directions.

Finding a node by value is still a walk from one end, and the extra pointer does not speed that up. What the extra pointer removes is the second walk, the one to find the predecessor after you have found the node.

The rule of three applies unchanged. The destructor is the same walk that deletes every node. Copying must be deleted or written as a deep copy, because a shallow copy shares nodes and frees them twice. A deep copy can reuse `PushBack`, which builds the `prev` links as it goes, so a copied list never has to be fixed up afterwards.

## Recap

- A **doubly linked list** node has a `next` and a `prev` pointer. The first node's `prev` and the last node's `next` are `nullptr`.
- `head_` and `tail_` are both essential. Every `next` link must be mirrored by a `prev` link: `n->next->prev == n`.
- `PushBack` sets `new_node->prev = tail_`, then `tail_->next = new_node`, then moves `tail_`. `PushFront` is its mirror. `PopBack` and `PopFront` reset the survivor's pointer to `nullptr`. All four take constant time.
- Traverse forward from `head_` with `next`, or backward from `tail_` with `prev`, always using a separate `current`. Search from the end that is closer to what you want.
- Inserting in the middle takes four updates: the new node's `next` and `prev`, then the neighbors' pointers back to it. Read `position->prev` before you overwrite it, or copy the neighbors into locals first.
- Erasing a known node needs no search: `target->prev->next = target->next` and `target->next->prev = target->prev`, then `delete target`. At the ends, update `head_` or `tail_` in place of the missing neighbor.
- Each end case (empty list, first node, last node, only node) needs its own check. Insertion at an end is just a push, and erasing the only node sets both `head_` and `tail_` to `nullptr`.
- The trade-off is one more pointer per node and four updates instead of two, in exchange for backward traversal and constant-time `PopBack` and removal of a known node.
