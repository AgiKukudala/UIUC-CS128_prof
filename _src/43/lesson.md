---
summary: A chain of separately allocated nodes, each holding a pointer to the next, avoids the shifting and copying that arrays require, and you walk it with a pointer and free it node by node.
---

## Why this matters

An array is fast at one thing: reaching element `i`. Because the elements sit side by side in one block, `arr[i]` is a single address calculation, no matter how long the array is. That speed has a price, and the price comes from the same fact, contiguity.

- **Inserting or removing in the middle (or at the front) means shifting.** The elements must stay packed with no gaps, so every element after the change has to move one slot. Removing the first of a million elements moves the other 999,999.
- **Growing means copying.** The block has a fixed capacity. To add one more element when it is full, you allocate a bigger block, copy every element across, and free the old block, as you saw when you wrote a growable vector.

Both costs trace back to the demand that neighbors be adjacent. So drop the demand. Let each element live in its own small allocation, wherever the free store puts it, and let each element hold the address of the next one. Now inserting means changing a pointer or two, and growing means allocating one new element. Nothing shifts and nothing is copied.

This lesson builds that idea from the ground up with nothing but structs, pointers, `new`, and `delete`. It is the foundation for linked lists, which come next.

## Contiguous storage versus a chain

Here is the same sequence stored both ways.

```text
Array: one block; the neighbors are adjacent

   [ 10 | 20 | 30 ]
     [0]  [1]  [2]

Chain: three separate allocations, linked by pointers

   head
    |
    v
  +----+---+       +----+---+       +----+------+
  | 10 | ●-+-----> | 20 | ●-+-----> | 30 | null |
  +----+---+       +----+---+       +----+------+
   at 0x5a0          at 0x2f0          at 0x7c8       (addresses are arbitrary)
```

In the chain, nothing says the nodes have to be near each other, or in order, in memory. The only thing that connects them is the address each node stores. The last node stores `nullptr` to say "nothing comes after me."

| | Array | Chain of nodes |
| --- | --- | --- |
| Layout | One contiguous block | Separate allocations linked by pointers |
| Reach the element at position `i` | One step: `arr[i]` | Follow `i` pointers from the start |
| Insert or remove in the middle | Shift everything after it | Change a couple of pointers (once you are at the right spot) |
| Grow by one element | Copy everything if the block is full | Allocate one new node |
| Extra memory | None | One pointer per element, plus allocation overhead |

Neither wins everywhere. The chain trades fast access by position for cheap insertion and growth.

## A struct that points to itself

A **node** is the unit of a chain: one piece of data plus a link to the next node.

```cpp
struct Node {
  int value = 0;
  Node* next = nullptr;
};
```

The member `next` has type `Node*`, a pointer to another `Node`. A struct is allowed to contain a pointer to its own type. It is not allowed to contain itself, because that would be an object of infinite size:

```cpp bad
struct Node {
  int value;
  Node next;     // error: a Node would contain a Node, which contains a Node...
};
```

A pointer is a fixed size no matter what it points to, so `Node*` is fine. Both members have default initializers, so a node with no other information has value 0 and `next` equal to `nullptr`. Always give `next` a starting value. An uninitialized `next` holds garbage, and following it later crashes the program.

The data does not have to be an `int`. Replace it with a `std::string name` and a `double gpa`, and the same shape stores a chain of students, where each student's link points at a friend. The pointer is what makes it a chain.

## The arrow operator

You create a node on the free store like any other object, and you get back a pointer to it. To reach the node's members through that pointer you must dereference it first. Writing `p.value` fails, because `p` is a pointer and not a `Node`. Writing `*p.value` fails too, because `.` binds tighter than `*`, so it means `*(p.value)`. The version that works needs parentheses:

```cpp
#include <iostream>

struct Node {
  int value = 0;
  Node* next = nullptr;
};

int main() {
  Node* p = new Node{7, nullptr};

  std::cout << (*p).value << "\n";   // dereference first, then pick the member
  std::cout << p->value << "\n";     // the same thing, spelled with the arrow

  p->value = 8;                      // writes through the pointer
  std::cout << p->value << "\n";

  delete p;
  return 0;
}
```

```output
7
7
8
```

The **arrow operator** `->` is shorthand for "dereference this pointer, then access the member": `p->value` means `(*p).value`. Use `.` on an object and `->` on a pointer to an object. The arrow reads naturally when you follow links: `p->next->value` is the value in the node that `p`'s node points to.

## Linking nodes by hand

To build a chain, allocate each node, and store the address of the following node in each `next`. This program builds the chain from the diagram above, from the back to the front, so that each node can be given the address of the node after it as it is created.

```cpp
#include <iostream>

struct Node {
  int value = 0;
  Node* next = nullptr;
};

int main() {
  Node* third = new Node{30, nullptr};
  Node* second = new Node{20, third};
  Node* first = new Node{10, second};

  std::cout << first->value << "\n";
  std::cout << first->next->value << "\n";
  std::cout << first->next->next->value << "\n";

  delete third;
  delete second;
  delete first;
  return 0;
}
```

```output
10
20
30
```

You could also create all three with `nullptr` links and wire them afterward with statements such as `first->next = second;`. The result is the same.

The memory has two parts. The three pointer variables live on the stack. The three nodes live on the free store, and the `next` members connect them:

```text
 free store
        +----+---+       +----+---+       +----+------+
        | 10 | ●-+-----> | 20 | ●-+-----> | 30 | null |
        +----+---+       +----+---+       +----+------+
           ^                 ^                 ^
           |                 |                 |
 stack   first             second            third
```

Notice that `second` and `third` are redundant once the links exist: you can reach every node by starting at `first`. The pointer you keep for the start of a chain is usually called the **head**. A chain is just its head: if you have the head, you can reach everything, and if you lose it, you have lost everything.

This is also why `first->next->next->value` works but is a fragile way to read the third node. If the chain had only two nodes, `first->next->next` would be `nullptr`, and following it would be undefined behavior.

## Walking a chain

A real chain might have ten nodes or ten thousand, so you cannot write one `->next` per node. The standard approach is to use a second pointer, conventionally named `current`, that starts at the head and moves forward one node at a time until it falls off the end.

```cpp
#include <iostream>

struct Node {
  int value = 0;
  Node* next = nullptr;
};

int Sum(Node* head) {
  int total = 0;
  Node* current = head;
  while (current != nullptr) {
    total += current->value;
    current = current->next;
  }
  return total;
}

Node* Find(Node* head, int target) {
  Node* current = head;
  while (current != nullptr) {
    if (current->value == target) {
      return current;
    }
    current = current->next;
  }
  return nullptr;
}

int main() {
  Node* third = new Node{30, nullptr};
  Node* second = new Node{20, third};
  Node* head = new Node{10, second};

  std::cout << "sum = " << Sum(head) << "\n";

  Node* hit = Find(head, 20);
  if (hit != nullptr) {
    hit->value = 25;               // modifies the node inside the chain
  }
  std::cout << "second is now " << second->value << "\n";
  std::cout << "found 99? " << (Find(head, 99) != nullptr ? "yes" : "no") << "\n";

  delete third;
  delete second;
  delete head;
  return 0;
}
```

```output
sum = 60
second is now 25
found 99? no
```

The loop has the same three parts every time: start `current` at the head, stop when `current` is `nullptr`, and finish each pass by setting `current = current->next`. The loop condition `current != nullptr` also handles an empty chain, where `head` is `nullptr` and the body never runs.

`Find` returns a pointer to the node, not a copy of its value. That is why the caller can write through it and change the node that is inside the chain. It returns `nullptr` when the value is not there, so callers have to check before using the result.

Reaching a position is a walk. To get the node at index 2, you start at the head and follow `next` twice. That is why position-based access costs more in a chain than in an array: the cost grows with the position.

!!! warning "Common mistake: walking with the head itself"
    If you advance `head` instead of a separate `current`, you overwrite the only pointer you had to the start of the chain:

    ```cpp nocheck
    while (head != nullptr) {
      std::cout << head->value << "\n";
      head = head->next;     // the caller's chain is now unreachable
    }
    ```

    When the loop ends, `head` is `nullptr`, and every node is still allocated with nothing pointing at it. They are leaked. Keep the head fixed and move a copy.

!!! warning "Common mistake: stopping one node too early or too late"
    The condition `current != nullptr` visits every node. The condition `current->next != nullptr` stops **on** the last node, which is sometimes what you want, but it dereferences `current` before checking it, so it crashes on an empty chain where `current` is `nullptr`. Decide which node you want the loop to end on, and check for an empty chain separately in the second case.

## Freeing a chain

Every node came from `new`, so every node needs a `delete`. Deleting only the head leaves the rest allocated, with no pointer left to reach them. You have to walk the chain and delete the nodes one at a time. There is one trap: once a node is deleted, you can no longer read its `next`. So you save the next pointer **before** you delete.

```cpp
#include <iostream>

struct Node {
  int value = 0;
  Node* next = nullptr;
};

int FreeChain(Node* head) {
  int freed = 0;
  Node* current = head;
  while (current != nullptr) {
    Node* following = current->next;   // save it before the node is gone
    delete current;
    current = following;
    ++freed;
  }
  return freed;
}

int main() {
  Node* head = new Node{10, new Node{20, new Node{30, nullptr}}};
  std::cout << "freed " << FreeChain(head) << " nodes\n";
  return 0;
}
```

```output
freed 3 nodes
```

Each pass has the same shape: remember where the chain continues, delete this node, and move on to the remembered node. The nested `new` expressions in `main` build the same three-node chain in one line: each inner `new` produces an address, and that address becomes the `next` of the node being built around it.

The tempting shortcut gets the order backwards:

```cpp nocheck
while (current != nullptr) {
  delete current;
  current = current->next;   // reads a node that has already been freed
}
```

That reads `current->next` from freed memory, which is undefined behavior. AddressSanitizer reports it as a heap-use-after-free.

!!! warning "Common mistake: deleting something that did not come from `new`"
    Only call `delete` on nodes that were allocated with `new`. If you link a node that is an ordinary local variable into the chain, a walk that deletes every node will try to free stack memory, which is undefined behavior. A chain should be made of nodes that are all allocated the same way.

## Gains and costs

Here is the payoff from the start of the lesson, in miniature. To insert a value between the first and second nodes, you allocate one node and change two pointers. Nothing else moves.

```cpp
#include <iostream>

struct Node {
  int value = 0;
  Node* next = nullptr;
};

void Print(Node* head) {
  Node* current = head;
  while (current != nullptr) {
    std::cout << current->value << " -> ";
    current = current->next;
  }
  std::cout << "null\n";
}

int main() {
  Node* third = new Node{30, nullptr};
  Node* second = new Node{20, third};
  Node* first = new Node{10, second};
  Print(first);

  Node* extra = new Node{15, first->next};   // the new node points at the old second node
  first->next = extra;                       // and the first node now points at the new one
  Print(first);

  delete third;
  delete second;
  delete extra;
  delete first;
  return 0;
}
```

```output
10 -> 20 -> 30 -> null
10 -> 15 -> 20 -> 30 -> null
```

The new node takes over the first node's old link, and then the first node is relinked to point at the new node. The three existing nodes stayed exactly where they were in memory. Compare that with an array, where inserting 15 at index 1 would shift 20 and 30 one slot to the right.

The cost of the design was visible in the loops above. To reach any node you must walk from the head, so the time to find the node at position `i` is proportional to `i`. There is no `arr[i]` shortcut. You also took on a responsibility: you allocated every node, so you are the one who must delete every node, and the walk that does it must save each link before freeing its node.

The next lessons turn this pattern into a proper linked list class that manages the head and does the insertion, removal, and cleanup for you.

## Recap

- An array stores its elements contiguously. Indexing is one step, but inserting in the middle shifts elements, and growing a full array copies them all.
- A **chain** stores each element in its own allocation, and each element holds the address of the next. The last one holds `nullptr`.
- A **node** is a struct holding data and a `next` pointer to another node of the same type. A struct can hold a pointer to its own type, but not an object of its own type.
- Always give `next` an initial value, normally `nullptr`.
- `p->member` means `(*p).member`: use `.` on an object and `->` on a pointer to an object.
- The pointer to the first node is the **head**. A chain is reached only through its head, so never lose it.
- Walk a chain with a separate `current` pointer: start at the head, loop while `current != nullptr`, and finish each pass with `current = current->next`. Do not move the head itself.
- Returning a `Node*` from a search lets the caller change the node in place. It returns `nullptr` when nothing matches.
- To free a chain, walk it and delete each node, saving the `next` pointer before the delete.
- Inserting into a chain changes a few pointers, and nothing is shifted or copied. Reaching position `i` takes `i` steps.
