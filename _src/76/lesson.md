---
summary: A BST that allocates nodes with new must free them in postorder in its destructor, deep-copy them in preorder in its copy constructor, and combine both steps in copy assignment.
---

## Why a tree needs the rule of three

Your BST class from the last few lessons works. `Insert` adds nodes, the traversals visit them in order. But look at what the class never does: every node came from `new`, and no code anywhere calls `delete`. When a `BinarySearchTree` object goes out of scope, its `root_` pointer disappears with it, and every node it pointed to stays allocated, unreachable, for the rest of the program. That is a **memory leak**.

Copying is worse. Nothing in the class says what `BinarySearchTree b = a;` should do, so the compiler writes a copy for you that copies each member in turn. The only member is the pointer `root_`, so `b` ends up pointing at the very same nodes as `a`. Whichever of the two trees is destroyed first frees nodes that the other still believes it owns.

You met this problem with linked lists. A class that owns memory allocated with `new` needs three special member functions, together called the **rule of three**:

1. a **destructor**, which releases the memory when an object dies;
2. a **copy constructor**, which builds a new object as an independent copy of an existing one;
3. a **copy assignment operator**, which overwrites an existing object with a copy of another one.

This lesson writes all three for a BST. A tree is more interesting than a list here, because you cannot walk it with a single loop. Each of the three functions is a recursion over the tree, and the order in which the recursion does its work decides whether the function is correct.

## The class we are completing

Here is the class from the earlier lessons, reduced to what this lesson needs. It stores `int`s, and each node knows only its two children. (Your course version is a class template, `BinarySearchTree<T>` with `TNode<T>`. Add `template <typename T>` and replace `int` with `T` and nothing below changes.)

```cpp nocheck
struct TNode {
  explicit TNode(int v) : value(v) {}

  int value;
  TNode* left = nullptr;
  TNode* right = nullptr;
};

class BinarySearchTree {
 public:
  void Insert(int value);   // from the earlier lessons: allocates a TNode with new
  // ... traversals, Find, Remove ...

 private:
  TNode* root_ = nullptr;   // the only data member
};
```

`root_` is the only member, and it is a pointer. The tree owns every node reachable from it, so the class is responsible for all of them. We will add three public members and two private helpers:

| Member | Job | Recursion order |
| --- | --- | --- |
| `~BinarySearchTree()` | free every node | calls `Clear` |
| `Clear(node)` | free one subtree | **postorder** |
| `CopyTree(node)` | build a copy of one subtree | **preorder** |
| `BinarySearchTree(const BinarySearchTree&)` | copy into a new object | calls `CopyTree` |
| `operator=(const BinarySearchTree&)` | copy into an existing object | calls `Clear`, then `CopyTree` |

Writing the recursion once in a helper and reusing it is what keeps the three functions short.

## Freeing a tree in postorder

`Clear` takes a pointer to the root of a subtree and frees every node in it. The question is the order. Try the obvious ones:

- **Delete the root first.** Once the root is gone, so are its `left` and `right` pointers, and nothing else points to the rest of the tree. Every other node is leaked.
- **Inorder** (left, node, right). You free the left subtree and then the current node, and then you try to visit `node->right`, a pointer stored inside memory you just freed.

The only order that works is **postorder**: free the left subtree, free the right subtree, and only then free the current node. By the time a node is deleted, both of its subtrees are already gone and nobody needs its pointers any more.

```cpp nocheck
void Clear(TNode* node) {
  if (node == nullptr) {
    return;                 // base case: an empty subtree has nothing to free
  }
  Clear(node->left);        // 1. everything to the left
  Clear(node->right);       // 2. everything to the right
  delete node;              // 3. this node, last
}
```

The destructor is then one line, because `Clear` already knows what to do with the whole tree: `~BinarySearchTree() { Clear(root_); }`.

To see the order, let `TNode`'s own destructor print a line each time a node is freed. The tree below has root 10, children 5 and 15, and a leaf level of 3, 7, 12, 20:

```text
            10
          /    \
        5        15
       / \      /  \
      3   7    12   20
```

The program builds that tree and lets it go out of scope. The copy operations are deleted for now, because the compiler's versions would be wrong; we fix that in the next sections.

```cpp
#include <iostream>

struct TNode {
  explicit TNode(int v) : value(v) {}
  ~TNode() { std::cout << "freeing " << value << "\n"; }

  int value;
  TNode* left = nullptr;
  TNode* right = nullptr;
};

class BinarySearchTree {
 public:
  BinarySearchTree() = default;
  ~BinarySearchTree() { Clear(root_); }
  BinarySearchTree(const BinarySearchTree&) = delete;
  BinarySearchTree& operator=(const BinarySearchTree&) = delete;

  void Insert(int value) {
    TNode* node = new TNode(value);
    if (root_ == nullptr) {
      root_ = node;
      return;
    }
    TNode* current = root_;
    while (true) {
      if (value < current->value) {
        if (current->left == nullptr) {
          current->left = node;
          return;
        }
        current = current->left;
      } else {
        if (current->right == nullptr) {
          current->right = node;
          return;
        }
        current = current->right;
      }
    }
  }

 private:
  void Clear(TNode* node) {
    if (node == nullptr) {
      return;
    }
    Clear(node->left);
    Clear(node->right);
    delete node;
  }

  TNode* root_ = nullptr;
};

int main() {
  BinarySearchTree tree;
  for (int value : {10, 5, 15, 3, 7, 12, 20}) {
    tree.Insert(value);
  }
  std::cout << "tree built\n";
  return 0;  // tree is destroyed here
}
```

```output
tree built
freeing 3
freeing 7
freeing 5
freeing 12
freeing 20
freeing 15
freeing 10
```

The leftmost leaf, 3, goes first and the root goes last. Every parent appears after both of its children, which is exactly the postorder guarantee.

!!! warning "Common mistake: deleting the node before its children"
    Swapping the `delete` to the top of `Clear` compiles and may even appear to work:

    ```cpp
    void Clear(TNode* node) {
      if (node == nullptr) {
        return;
      }
      delete node;
      Clear(node->left);    // reads node->left from freed memory
      Clear(node->right);
    }
    ```

    The two recursive calls read `node->left` and `node->right` after `node` was freed. That is a use-after-free: the behavior is undefined, and AddressSanitizer reports `heap-use-after-free`.

An empty tree needs no special handling. `root_` is `nullptr`, so `Clear(root_)` returns at the base case.

## Why the compiler's copy fails

Suppose the destructor exists but you let the compiler write the copy constructor:

```cpp nocheck
BinarySearchTree a;
a.Insert(10);
a.Insert(5);
BinarySearchTree b = a;   // compiler-generated copy: b.root_ = a.root_
```

A **shallow copy** copies the pointer and nothing else. A **deep copy** allocates new nodes and copies the values into them. The compiler can only do the first, because it does not know that `root_` is the front door to a whole tree.

```text
shallow copy (what the compiler gives you)

  a.root_ ──┐
            ├──►  [10] ──► [5]
  b.root_ ──┘

deep copy (what we want)

  a.root_ ──►  [10] ──► [5]
  b.root_ ──►  [10] ──► [5]      (new nodes, same values)
```

With the shallow copy, `b` and `a` share one set of nodes. When the scope ends, `b`'s destructor calls `Clear` and frees them, and then `a`'s destructor calls `Clear` on the same, already freed, nodes. Running this under AddressSanitizer gives a report that starts like this (addresses differ on every run):

```text
ERROR: AddressSanitizer: heap-use-after-free on address 0x603000000fa8
READ of size 8 at 0x603000000fa8 thread T0
    #0 in BinarySearchTree::Clear(TNode*)
    #1 in BinarySearchTree::~BinarySearchTree()
```

Sharing also breaks independence even before the crash: an `Insert` into `a` would change what `b` contains. A copy has to be a separate tree.

## Copying a subtree in preorder

`CopyTree` takes the root of a subtree in the source and returns the root of a brand-new copy of it. Its base case matches `Clear`: an empty subtree copies to an empty subtree, so return `nullptr`. Otherwise, allocate a node with the same value, then copy the left subtree and the right subtree and hook the results onto the new node.

```cpp nocheck
TNode* CopyTree(const TNode* node) const {
  if (node == nullptr) {
    return nullptr;                      // an empty tree copies to an empty tree
  }
  TNode* copy = new TNode(node->value);  // 1. this node first
  copy->left = CopyTree(node->left);     // 2. a copy of everything on the left
  copy->right = CopyTree(node->right);   // 3. a copy of everything on the right
  return copy;                           // the root of the new subtree
}
```

The shape is **preorder**: handle the current node, then the left subtree, then the right. Each recursive call returns a pointer to the root of the subtree it built, and the parent stores that pointer in its own `left` or `right`. Because the copy visits nodes in the same positions as the source, the copy has exactly the same shape as the source tree, not just the same values.

The copy constructor is then one line:

```cpp nocheck
BinarySearchTree(const BinarySearchTree& other) {
  root_ = CopyTree(other.root_);
}
```

`root_` starts as `nullptr` from its default member initializer, so copying an empty tree leaves an empty tree.

### When nodes have a parent pointer

Many BSTs store a `parent` pointer in each node, so that code can walk upward from a node. A copy has to rebuild those pointers too, and each one must point to a node in the **new** tree. That is why the helper takes the new parent as an extra argument, and why preorder matters: the new parent must exist before its children can be told about it.

```cpp nocheck
TNode* CopyTree(const TNode* node, TNode* parent) const {
  if (node == nullptr) {
    return nullptr;
  }
  TNode* copy = new TNode(node->value);
  copy->parent = parent;                       // the NEW parent, passed down
  copy->left = CopyTree(node->left, copy);     // copy is the parent of the left subtree
  copy->right = CopyTree(node->right, copy);   // and of the right subtree
  return copy;
}

// in the copy constructor:
root_ = CopyTree(other.root_, nullptr);        // the new root has no parent
```

!!! warning "Common mistake: copying the source's parent pointer"
    Writing `copy->parent = node->parent;` compiles and gives every node a parent. But that parent lives in the original tree. As soon as the original is destroyed, every parent pointer in the copy dangles. Always pass the new parent down.

## Copy assignment: clear, then copy

The copy constructor builds a new object, so there is nothing to throw away first. Copy assignment (`dest = source;`) is different: `dest` already exists and already owns a tree. The operator has to release the old tree and replace it with a copy of the source. The pattern has four steps:

```cpp nocheck
BinarySearchTree& operator=(const BinarySearchTree& other) {
  if (this == &other) {                 // 1. guard against self-assignment
    return *this;
  }
  Clear(root_);                         // 2. release what we own now
  root_ = CopyTree(other.root_);        // 3. deep copy the source
  return *this;                         // 4. allow chains like a = b = c
}
```

**Step 2 must happen.** If you skip `Clear` and just overwrite `root_`, the old tree has no pointer left to it. Every old node is leaked.

**Step 1 must happen.** In `a = a;`, `this` and `&other` are the same object. Without the guard, step 2 frees every node of `a`, and step 3 then walks `other.root_`, which is the same tree you just freed:

```cpp nocheck
// no self-assignment guard
Clear(root_);                 // frees every node of the source as well
root_ = CopyTree(other.root_);   // reads freed nodes
```

The guard compares addresses, `this == &other`, which asks "is this the same object?" and not "do they hold equal trees?". On a self-assignment it returns right away and the tree is untouched.

**Step 4 is the contract.** Built-in assignment returns the left-hand side, so `a = b = c` works, and your operator should behave the same. Return `*this` by reference, and take `other` as `const&` so that the source is neither copied nor modified.

!!! tip "A safer ordering exists"
    If `new` throws partway through `CopyTree`, the tree has already been cleared and `root_` still holds the address of freed nodes. Production code usually builds the copy first and only then releases the old tree, which also makes the self-assignment guard unnecessary. The four-step pattern above is the one this course asks for, and it is correct as long as allocation succeeds.

## Putting it together and testing it

Here is the whole class: all three special members plus the two helpers. `main` copy-constructs one tree, assigns into another, and finishes with a self-assignment. A static counter in `TNode` tracks how many nodes are alive, so a leak or a missing copy shows up as a wrong number.

```cpp
#include <iostream>

struct TNode {
  explicit TNode(int v) : value(v) { ++live_count; }
  ~TNode() { --live_count; }
  TNode(const TNode&) = delete;
  TNode& operator=(const TNode&) = delete;

  int value;
  TNode* left = nullptr;
  TNode* right = nullptr;
  static inline int live_count = 0;
};

class BinarySearchTree {
 public:
  BinarySearchTree() = default;

  ~BinarySearchTree() { Clear(root_); }

  BinarySearchTree(const BinarySearchTree& other) {
    root_ = CopyTree(other.root_);
  }

  BinarySearchTree& operator=(const BinarySearchTree& other) {
    if (this == &other) {
      return *this;
    }
    Clear(root_);
    root_ = CopyTree(other.root_);
    return *this;
  }

  void Insert(int value) {
    TNode* node = new TNode(value);
    if (root_ == nullptr) {
      root_ = node;
      return;
    }
    TNode* current = root_;
    while (true) {
      if (value < current->value) {
        if (current->left == nullptr) {
          current->left = node;
          return;
        }
        current = current->left;
      } else {
        if (current->right == nullptr) {
          current->right = node;
          return;
        }
        current = current->right;
      }
    }
  }

  void Print() const {
    Inorder(root_);
    std::cout << "\n";
  }

 private:
  void Clear(TNode* node) {
    if (node == nullptr) {
      return;
    }
    Clear(node->left);
    Clear(node->right);
    delete node;
  }

  TNode* CopyTree(const TNode* node) const {
    if (node == nullptr) {
      return nullptr;
    }
    TNode* copy = new TNode(node->value);
    copy->left = CopyTree(node->left);
    copy->right = CopyTree(node->right);
    return copy;
  }

  void Inorder(const TNode* node) const {
    if (node == nullptr) {
      return;
    }
    Inorder(node->left);
    std::cout << " " << node->value;
    Inorder(node->right);
  }

  TNode* root_ = nullptr;
};

int main() {
  BinarySearchTree a;
  for (int value : {10, 5, 15, 3, 7}) {
    a.Insert(value);
  }

  BinarySearchTree b(a);  // copy constructor
  a.Insert(12);           // changes a only
  std::cout << "a:";
  a.Print();
  std::cout << "b:";
  b.Print();

  BinarySearchTree c;
  c.Insert(99);
  c = a;  // copy assignment: 99 is released, then a is copied
  std::cout << "c:";
  c.Print();

  BinarySearchTree& same = c;
  c = same;  // self-assignment changes nothing
  std::cout << "c:";
  c.Print();

  std::cout << "live nodes: " << TNode::live_count << "\n";
  return 0;
}
```

```output
a: 3 5 7 10 12 15
b: 3 5 7 10 15
c: 3 5 7 10 12 15
c: 3 5 7 10 12 15
live nodes: 17
```

Read the output against the code:

- `b` was copied before `12` went into `a`, and it does not contain 12. The copy is independent.
- `c` held `99` before the assignment and does not contain it afterwards.
- The counter reads 17: `a` has 6 nodes, `b` has 5, and `c` has 6. If `operator=` had skipped `Clear`, the leaked `99` node would make it 18. If the copy constructor had shared nodes instead of copying them, the numbers would be smaller and the destructors would crash.

The counter is a cheap test, and AddressSanitizer is the thorough one. Compile with `-fsanitize=address` and it reports use-after-free and double frees as they happen. For unfreed nodes, use a leak checker: LeakSanitizer (included on Linux), `leaks` on macOS, or Valgrind.

```console
$ clang++ -std=c++20 -g -fsanitize=address,undefined tree.cc -o tree
$ ./tree
```

Writing `a = a;` in a test is a trap of its own: clang recognizes it and warns (`-Wself-assign-overloaded`), and `-Werror` turns that into a compile error. To test self-assignment, go through a reference as `main` did: `BinarySearchTree& same = c; c = same;`. The compiler cannot tell that the two names are the same object, but the operator can.

One last limit: all three functions recurse once per level of the tree. A balanced tree of a million nodes is only about 20 levels deep, but a tree built from sorted input is a chain, and a chain with hundreds of thousands of nodes can overflow the call stack. For this course's tree sizes that is not a concern.

## Recap

- A class that allocates nodes with `new` needs a destructor, a copy constructor, and a copy assignment operator. The compiler's versions copy only the `root_` pointer, which is a shallow copy.
- `Clear(node)` frees a subtree in **postorder**: left, right, then the node. Deleting the node first loses the pointers you still need.
- The destructor is `Clear(root_)`. An empty tree is handled by `Clear`'s `nullptr` base case.
- `CopyTree(node)` builds a **deep copy** in **preorder**: allocate the new node, then copy the left and right subtrees and attach them. The copy has the same shape and the same values, and shares no nodes.
- With parent pointers, `CopyTree(node, parent)` passes the new node down as the parent of each child. Never copy the source's `parent`.
- The copy constructor is `root_ = CopyTree(other.root_)`.
- Copy assignment has four steps: guard with `this == &other`, `Clear(root_)`, `root_ = CopyTree(other.root_)`, `return *this`.
- The self-assignment guard prevents freeing the source before copying it. `Clear` prevents leaking the nodes the destination already owned.
- Test with AddressSanitizer and a leak checker, and test self-assignment through a reference to avoid `-Wself-assign-overloaded`.
