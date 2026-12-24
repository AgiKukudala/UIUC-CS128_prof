---
summary: A singly linked list class owns a chain of nodes through head_ and tail_ pointers, which lets it add nodes at either end in constant time.
---

## Why a list class

In the last lesson you built a chain of nodes by hand: allocate a node, store its address in the previous node's `next`, repeat. For three nodes in `main` that is fine:

```cpp
#include <iostream>

struct Node {
  int value;
  Node* next = nullptr;
  Node(int value) : value(value) {}
};

int main() {
  Node* first = new Node(10);
  first->next = new Node(20);
  first->next->next = new Node(30);

  Node* current = first;
  while (current != nullptr) {
    std::cout << current->value;
    if (current->next != nullptr) {
      std::cout << " -> ";
    }
    current = current->next;
  }
  std::cout << "\n";

  current = first;
  while (current != nullptr) {
    Node* next = current->next;
    delete current;
    current = next;
  }
  return 0;
}
```

```output
10 -> 20 -> 30
```

It does not scale. Every piece of code that wants a longer chain repeats the same pointer surgery, and one wrong assignment either loses nodes or ties the chain into a loop. A list built by hand also has no obvious owner, so nobody knows who is supposed to free it.

The fix is the same one you used for dynamic arrays: put the pointers inside a class. A **singly linked list** is a class that owns a chain of nodes, remembers where the chain begins and ends, and offers operations such as `PushBack` that keep the pointers consistent. Callers write `list.PushBack(40)` and never touch a `next` pointer.

## The node, briefly

The node is the one from last lesson. It holds a value and the address of the next node, and a new node points at nothing until you link it in:

```cpp
struct Node {
  int value;
  Node* next = nullptr;
  Node(int value) : value(value) {}
};
```

Some code calls the data member `data` instead of `value`. The role is identical, so always check which name a struct uses.

The diagrams in this lesson draw each node as `[value|next]`. A `*` in the second slot means "`next` points at the box to the right", and a `/` means `nullptr`:

```text
[10|*]-->[20|*]-->[30|/]
```

The nodes are separate objects on the free store, and they are not next to each other in memory. The `next` pointers are the only thing holding the sequence together. That is also why the last node's `next` must be `nullptr`: it is the only marker that says "the chain ends here".

## head_ and tail_

A chain needs an entry point. A list class keeps two private pointers:

- `head_` points to the first node. It is the only way into the chain. If you lose it, every node becomes unreachable and leaks.
- `tail_` points to the last node.

```text
head_                      tail_
  |                          |
  v                          v
[10|*]-->[20|*]-->[30|*]-->[40|/]
```

An empty list has `head_ == nullptr` and `tail_ == nullptr`.

You could do without `tail_`, but then adding to the back means starting at `head_` and following every `next` to find the last node. For a thousand nodes that is a thousand steps to add one. With `tail_` the class jumps straight to the end. The cost is that every operation has to keep `tail_` correct too.

Every operation must leave three facts true when it returns. These are the list's **invariants**:

1. `head_` and `tail_` are either both `nullptr` or both non-null.
2. `tail_->next` is `nullptr`.
3. Starting at `head_` and following `next` pointers reaches `tail_`.

Each bug in this lesson breaks one of them. When you write a new operation, check it against all three, including for the empty list and the one-node list.

Here is the class. The destructor deletes every node; it appears in the complete program near the end of this lesson, and the next lesson explains how it works. The two `= delete` lines forbid copying, which would otherwise produce two lists that share one chain; the next lesson explains that too. `Print` walks the chain with a `current` pointer, the way you did at the end of the last lesson.

```cpp
class SinglyLinkedList {
 public:
  SinglyLinkedList() = default;
  ~SinglyLinkedList();
  SinglyLinkedList(const SinglyLinkedList& other) = delete;
  SinglyLinkedList& operator=(const SinglyLinkedList& other) = delete;

  void PushBack(int value);
  void PushFront(int value);
  int PopFront();
  void Print() const;

 private:
  Node* head_ = nullptr;
  Node* tail_ = nullptr;
};
```

## PushBack

`PushBack` creates a node on the free store and links it after the current last node. There are two cases.

**Empty list.** The new node is the whole list, so it becomes both `head_` and `tail_`.

**Non-empty list.** Two assignments finish the job: the old last node's `next` points at the new node, then `tail_` moves to the new node.

```cpp
void SinglyLinkedList::PushBack(int value) {
  Node* new_node = new Node(value);
  if (head_ == nullptr) {
    head_ = new_node;
    tail_ = new_node;
    return;
  }
  tail_->next = new_node;
  tail_ = new_node;
}
```

Here is `PushBack(40)` on a three-node list. The new node already exists and its `next` is `nullptr`, but nothing points to it yet:

```text
Before:
head_             tail_
  |                 |
  v                 v
[10|*]-->[20|*]-->[30|/]        new_node --> [40|/]

After  tail_->next = new_node;
head_             tail_
  |                 |
  v                 v
[10|*]-->[20|*]-->[30|*]-->[40|/]

After  tail_ = new_node;
head_                      tail_
  |                          |
  v                          v
[10|*]-->[20|*]-->[30|*]-->[40|/]
```

The order matters. `tail_->next` only means "the old last node's `next`" while `tail_` still points at the old last node.

!!! warning "Common mistake: moving tail_ first"
    Swap the two assignments and the code links the new node to itself:

    ```cpp
    tail_ = new_node;        // tail_ now IS new_node
    tail_->next = new_node;  // so this sets new_node->next = new_node
    ```

    ```text
    [10|*]-->[20|*]-->[30|/]          [40|*]--+
                                        ^     |
                                        +-----+
    ```

    The old last node never learns about the new one, and the new node points at itself, so any loop that follows `next` runs forever.

The other classic mistake is leaving out the empty-list case. With an empty list `tail_` is `nullptr`, so `tail_->next = new_node` dereferences a null pointer and the program crashes.

`PushBack` contains no loop. It does the same few steps whether the list holds three nodes or three million, so it takes constant time. That is exactly what `tail_` buys.

## PushFront

`PushFront` is the mirror image. The new node's `next` takes the current `head_`, and then `head_` moves to the new node. `tail_` does not change, unless the list was empty, in which case the new node is also the last node.

```cpp
void SinglyLinkedList::PushFront(int value) {
  Node* new_node = new Node(value);
  if (head_ == nullptr) {
    head_ = new_node;
    tail_ = new_node;
    return;
  }
  new_node->next = head_;
  head_ = new_node;
}
```

```text
Before PushFront(10):
head_    tail_
  |        |
  v        v
[20|*]-->[30|/]        new_node --> [10|/]

After  new_node->next = head_;
                       head_    tail_
                         |        |
                         v        v
new_node --> [10|*]--> [20|*]-->[30|/]

After  head_ = new_node;
head_             tail_
  |                 |
  v                 v
[10|*]-->[20|*]-->[30|/]
```

Again the order is the whole point: connect the new node to the existing chain **before** you move the entry point.

!!! warning "Common mistake: moving head_ first"
    ```cpp
    head_ = new_node;        // the old front is no longer reachable from head_
    new_node->next = head_;  // head_ is new_node, so the node points at itself
    ```

    ```text
    head_
      |
      v
    [10|*]--+          [20|*]-->[30|/]     nothing points to 20 any more
      ^     |
      +-----+
    ```

    The old chain is cut off from the list, and `Print` would loop forever on the self-pointing node.

A useful rule for every linked list operation in this course: **point the new node at the existing structure first, and only then change the existing structure to point at the new node.**

## PopFront

Removing the first node is the reverse of `PushFront`, with one new danger: memory is freed. The steps are:

1. Save a pointer to the old head and copy out its value.
2. Move `head_` to the second node.
3. If that left the list empty, set `tail_` to `nullptr` too.
4. `delete` the old head.

```cpp
int SinglyLinkedList::PopFront() {
  if (head_ == nullptr) {
    throw std::out_of_range("PopFront on an empty list");
  }
  Node* old_head = head_;
  int value = old_head->value;
  head_ = head_->next;
  if (head_ == nullptr) {
    tail_ = nullptr;
  }
  delete old_head;
  return value;
}
```

Popping from an empty list has no value to return, so the function throws `std::out_of_range`. Step 3 is the one people forget. If the list had one node, `head_` becomes `nullptr` but `tail_` still points at the node you just deleted. The next `PushBack` would then write through a dangling pointer.

!!! warning "Common mistake: deleting before you read"
    ```cpp
    delete head_;
    head_ = head_->next;   // reads memory that was just freed
    ```

    After `delete head_` the node is gone, and so is its `next` field. Save what you need (the value and the second node's address) before the `delete`, and delete last.

Notice that there is no `PopBack` in this lesson. To remove the last node you must set the **second-to-last** node's `next` to `nullptr`, and a node only points forward. The only way to find the second-to-last node is to walk from `head_`, which takes time proportional to the length of the list. The doubly linked lists lesson fixes that.

## Making it generic

Nothing in `Node`, `PushBack`, or `PushFront` depends on the values being `int`. A node holds some data and a pointer, and the class manages two pointers. Class templates, which you met earlier, let one definition serve every type. `Node` becomes `Node<T>`, the list becomes `SinglyLinkedList<T>`, and values travel as `const T&`.

Because the compiler needs to see the whole template when it instantiates it, the member definitions live in the same file as the class (in a real project, the header). Each out-of-class definition repeats `template <typename T>` and writes `SinglyLinkedList<T>::` before the name.

```cpp
#include <iostream>
#include <stdexcept>
#include <string>

template <typename T>
struct Node {
  T data;
  Node<T>* next = nullptr;
  Node(const T& data) : data(data) {}
};

template <typename T>
class SinglyLinkedList {
 public:
  SinglyLinkedList() = default;
  ~SinglyLinkedList();
  SinglyLinkedList(const SinglyLinkedList& other) = delete;
  SinglyLinkedList& operator=(const SinglyLinkedList& other) = delete;

  void PushBack(const T& value);
  void PushFront(const T& value);
  T PopFront();
  void Print() const;

 private:
  Node<T>* head_ = nullptr;
  Node<T>* tail_ = nullptr;
};

template <typename T>
SinglyLinkedList<T>::~SinglyLinkedList() {
  Node<T>* current = head_;
  while (current != nullptr) {
    Node<T>* next = current->next;
    delete current;
    current = next;
  }
}

template <typename T>
void SinglyLinkedList<T>::PushBack(const T& value) {
  Node<T>* new_node = new Node<T>(value);
  if (head_ == nullptr) {
    head_ = new_node;
    tail_ = new_node;
    return;
  }
  tail_->next = new_node;
  tail_ = new_node;
}

template <typename T>
void SinglyLinkedList<T>::PushFront(const T& value) {
  Node<T>* new_node = new Node<T>(value);
  if (head_ == nullptr) {
    head_ = new_node;
    tail_ = new_node;
    return;
  }
  new_node->next = head_;
  head_ = new_node;
}

template <typename T>
T SinglyLinkedList<T>::PopFront() {
  if (head_ == nullptr) {
    throw std::out_of_range("PopFront on an empty list");
  }
  Node<T>* old_head = head_;
  T value = old_head->data;
  head_ = head_->next;
  if (head_ == nullptr) {
    tail_ = nullptr;
  }
  delete old_head;
  return value;
}

template <typename T>
void SinglyLinkedList<T>::Print() const {
  if (head_ == nullptr) {
    std::cout << "(empty)\n";
    return;
  }
  const Node<T>* current = head_;
  while (current != nullptr) {
    std::cout << current->data;
    if (current->next != nullptr) {
      std::cout << " -> ";
    }
    current = current->next;
  }
  std::cout << "\n";
}

int main() {
  SinglyLinkedList<std::string> words;
  words.PushBack("pear");
  words.PushBack("plum");
  words.PushFront("apple");
  words.Print();

  std::cout << "popped " << words.PopFront() << "\n";
  words.Print();

  SinglyLinkedList<double> readings;
  readings.PushBack(2.5);
  readings.PushFront(1.5);
  readings.Print();

  SinglyLinkedList<int> empty;
  empty.Print();
  try {
    empty.PopFront();
  } catch (const std::out_of_range& e) {
    std::cout << "error: " << e.what() << "\n";
  }
  return 0;
}
```

```output
apple -> pear -> plum
popped apple
pear -> plum
1.5 -> 2.5
(empty)
error: PopFront on an empty list
```

The pointer logic is character for character what you saw for `int`. Only the type of the stored value changed. The same class now holds strings and doubles, and `Print` works for any `T` that `std::cout` can print.

Two details in that program are worth reading again. The destructor walks the chain and deletes every node; you will see why it is written that way in the next lesson. And `words.PushBack("pear")` compiles because `T` is already fixed as `std::string` by the class, so the parameter `const std::string&` can be built from a string literal.

!!! tip "Check the invariants on the small cases"
    After writing any list operation, trace it on three lists: empty, one node, and two or more nodes. Almost every linked list bug shows up on one of the first two, because those are the cases where `head_` and `tail_` are the same node or both null.

## Recap

- A **singly linked list** class owns a chain of separately allocated nodes. Each node holds a value and a `next` pointer; the last node's `next` is `nullptr`.
- `head_` points to the first node and is the only way into the chain. `tail_` points to the last node so that adding at the back does not require a walk. An empty list has both set to `nullptr`.
- Invariants to preserve: `head_` and `tail_` are both null or both non-null; `tail_->next` is `nullptr`; following `next` from `head_` reaches `tail_`.
- `PushBack` handles the empty list (set both pointers), otherwise sets `tail_->next = new_node` and then `tail_ = new_node`. `PushFront` sets `new_node->next = head_` and then `head_ = new_node`, setting `tail_` only if the list was empty. Both take constant time.
- Always link the new node to the existing chain first, then move the entry pointer. Reversing the order makes a self-pointing node and cuts off part of the list.
- `PopFront` saves the old head and its value, moves `head_`, clears `tail_` if the list became empty, and deletes the old node last.
- Removing the last node of a singly linked list needs the second-to-last node, which means a walk from `head_`.
- Making the list generic changes `Node` to `Node<T>`, the class to `SinglyLinkedList<T>`, and values to `const T&`. The member definitions go in the same file as the template.
