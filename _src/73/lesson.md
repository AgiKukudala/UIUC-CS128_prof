---
summary: Translate the BST into C++ with a node struct, a class that owns the root, Insert, a duplicates policy, the effect of insertion order on shape, and cleanup.
---

## Why this matters

Last lesson gave you the vocabulary of trees (root, leaf, parent, child, subtree, height) and the **BST property**: at every node, the values in the left subtree are smaller and the values in the right subtree are larger. It also showed that searching a BST costs about the height of the tree, not the number of nodes, which is why the structure is worth building.

A diagram does not run. To use a BST you need a node type, a class that holds the tree, and an `Insert` that puts each new value in a place that keeps the ordering property true. You have already met every idea involved while writing linked lists. A tree reuses the same machinery with one extra pointer per node. This lesson builds the tree, shows that the order you insert values in decides the tree's shape, and frees the memory properly. Searching, traversing, and removing come in the next lessons.

## From list nodes to tree nodes

A singly linked list node holds a value and one pointer to the next node. A **tree node** holds a value and two pointers, one for each child:

```cpp
struct Node {          // singly linked list
  int value;
  Node* next = nullptr;
  Node(int value) : value(value) {}
};

struct TNode {         // binary tree
  int value;
  TNode* left = nullptr;
  TNode* right = nullptr;
  TNode(int value) : value(value) {}
};
```

The name `TNode` (tree node) keeps it apart from the list's `Node`. Both pointers start as `nullptr`, so a freshly created `TNode` is a leaf. Nothing else about memory changes. You allocate nodes on the free store with `new`, reach their members with `->`, and every `new` has to be matched by a `delete`.

You can build a tree by hand, the same way your first linked lists were built: allocate nodes, then wire up the pointers.

```cpp
#include <iostream>

struct TNode {
  int value;
  TNode* left = nullptr;
  TNode* right = nullptr;
  TNode(int value) : value(value) {}
};

int main() {
  TNode* n10 = new TNode(10);
  TNode* n5 = new TNode(5);
  TNode* n15 = new TNode(15);
  TNode* n3 = new TNode(3);
  TNode* n7 = new TNode(7);

  n10->left = n5;
  n10->right = n15;
  n5->left = n3;
  n5->right = n7;

  std::cout << "root: " << n10->value << "\n";
  std::cout << "root's left: " << n10->left->value << "\n";
  std::cout << "root's left's right: " << n10->left->right->value << "\n";
  std::cout << "15 has a left child: " << (n15->left != nullptr ? "yes" : "no") << "\n";

  delete n3;
  delete n7;
  delete n5;
  delete n15;
  delete n10;
  return 0;
}
```

```output
root: 10
root's left: 5
root's left's right: 7
15 has a left child: no
```

The five nodes now form this tree:

```text
        10
       /  \
      5    15
     / \
    3   7
```

`n10->left->right->value` reads left to right: start at 10, follow `left` to 5, follow `right` to 7, read its value. Every arrow in that chain is a dereference, so every pointer on the way must be non-null. `n10->right->left->value` would dereference a null pointer, because 15 has no left child, and crash.

Building trees this way is tedious and nothing checks the ordering. We delete the leaves before their parents, and the reason for that order matters later in this lesson. First, the same fix that worked for lists: wrap the nodes in a class that manages them.

## A class that owns the root

The linked list class tracked `head_` (and maybe `tail_`). A tree has a single entry point, the root, so one pointer is enough: every other node is reachable by following `left` and `right` from `root_`. An empty tree is a tree whose `root_` is `nullptr`.

```cpp
class BinarySearchTree {
 public:
  BinarySearchTree() = default;
  ~BinarySearchTree();
  void Insert(int value);
  void PrintTree() const;

 private:
  TNode* root_ = nullptr;
};
```

The class owns every node it allocates. Code outside the class never sees a `TNode*` and never calls `delete` on one. Because `root_` is private, the only way a value gets into the tree is through `Insert`, so the ordering property cannot be broken from the outside. Keeping that promise is `Insert`'s job.

## Insert: walk, then attach

Inserting a value means creating a node and attaching it in the one place where it keeps the BST property. The algorithm has two phases:

1. **Walk** down from the root. At each node, go left if the new value is smaller than the node's value, and right otherwise.
2. When the walk steps off the tree (the next pointer is `nullptr`), **attach** the new node in that empty slot.

Every inserted node becomes a leaf. No existing node moves, and exactly one null pointer in the tree is replaced by the new node's address.

```cpp
void BinarySearchTree::Insert(int value) {
  TNode* new_node = new TNode(value);
  if (root_ == nullptr) {
    root_ = new_node;
    return;
  }
  TNode* current = root_;
  TNode* parent = nullptr;
  while (current != nullptr) {
    parent = current;
    if (value < current->value) {
      current = current->left;
    } else {
      current = current->right;
    }
  }
  if (value < parent->value) {
    parent->left = new_node;
  } else {
    parent->right = new_node;
  }
}
```

An empty tree is a special case: there is no node to walk through, so the new node simply becomes `root_`.

The `parent` pointer exists for a reason. When the loop ends, `current` is `nullptr`, and a null pointer has no `left` or `right` member to assign to. You need the last real node you stood on, so `parent` trails one step behind `current`. This is the same "one pointer behind" pattern you used for linked list insertion and removal. After the loop, one more comparison repeats the decision made on the last step to pick which side of `parent` gets the new node.

Here is the tree growing as you insert 10, 5, 15, and 7:

```text
Insert 10:    10              empty tree: the new node becomes root_

Insert 5:     10              5 < 10, go left; the slot is empty
             /
            5

Insert 15:    10              15 is not < 10, go right; the slot is empty
             /  \
            5    15

Insert 7:     10              7 < 10, go left; at 5, 7 is not < 5, go right;
             /  \             the slot is empty
            5    15
             \
              7
```

Each step down the tree costs one comparison, so insertion costs about the height of the tree. It is the same walk that search makes, with one extra step at the end.

### A recursive version

Because every subtree of a BST is itself a BST, insertion can also be written recursively. The function returns the root of the subtree it was given, and the caller stores that pointer back into the slot it came from:

```cpp
TNode* Insert(TNode* node, int value) {
  if (node == nullptr) {
    return new TNode(value);
  }
  if (value < node->value) {
    node->left = Insert(node->left, value);
  } else {
    node->right = Insert(node->right, value);
  }
  return node;
}
```

You call it as `root = Insert(root, 10);`. An empty subtree is where a new node belongs, so the base case creates the node and returns its address. On the way back up, each call assigns the returned pointer to its own `left` or `right`. Every one of those assignments stores the pointer that was already there, except the single empty slot, which receives the new node. The class in this course uses the iterative version, but the recursive one is shorter and makes the same comparisons.

!!! warning "Common mistake: forgetting to store the result"
    `Insert(root, 10);` on its own discards the returned pointer. When the tree is empty, nothing is attached to anything and the new node leaks. Write `root = Insert(root, 10);`.

## Duplicates go right

Look at the comparison in `Insert`: `value < current->value` sends a value left, and **everything else**, including a value equal to the current node's, goes right. A duplicate therefore lands in the right subtree of the node it equals. The ordering rule your tree actually obeys is: the left subtree holds strictly smaller values, and the right subtree holds values greater than or equal.

```text
Insert 10, 5, 10, 10:

     10
    /  \
   5    10       the second 10 is not < 10, so it goes right
          \
           10    the third 10 goes right again
```

This is a policy choice, not a law of binary search trees. `std::set` rejects duplicates, and `std::multiset` keeps them. A tree could also store a count in each node. What matters is that **every operation agrees on the policy**. A `Find` that sent equal values left would never locate the duplicates that `Insert` put on the right.

!!! tip "Rejecting duplicates"
    To reject a duplicate, add an equality check to the walk and return before anything is allocated. The code above calls `new` first, so rejecting from inside the loop would have to `delete` the node or it leaks. Allocating after the walk avoids the problem.

## Cleaning up the nodes

Every `new TNode` needs a `delete`, and the tree's destructor is the one place that does it. The order is the interesting part. A parent holds the only pointers to its children. If you delete the parent first, you lose the way to reach the subtrees. If you delete only the root, every other node leaks.

The fix is to free the children before the parent:

```cpp
void BinarySearchTree::Clear(TNode* node) {
  if (node == nullptr) {
    return;
  }
  Clear(node->left);
  Clear(node->right);
  delete node;
}
```

The destructor is `~BinarySearchTree() { Clear(root_); }`. `Clear` empties the left subtree, then the right subtree, then deletes the node itself. That left, right, node order is called **postorder**, and the next lesson studies it as one of three standard ways to visit a tree.

!!! warning "Common mistake: deleting the parent first"
    ```cpp
    delete node;            // the node is gone...
    Clear(node->left);      // ...and now we read it: use after free
    Clear(node->right);
    ```
    This reads freed memory. Under AddressSanitizer it is reported immediately. Without it the program may appear to work and then fail on another run.

The compiler-generated copy operations are not safe for this class. They would copy the `root_` pointer, leaving two trees that both own the same nodes, and both destructors would free them: a double free. Making copies safe is the rule of three, and the BST rule of three lesson does it for this class. Until then, the class marks its copy operations as deleted so that any attempt to copy a tree fails to compile.

## Insertion order and shape

The BST property says where each value must go relative to its ancestors, but it does not say what the whole tree looks like. The shape depends on the order the values arrive. The first value inserted becomes the root, and each later value follows the path the earlier values created.

Here is the complete class, with the destructor, the deleted copy operations, and a `PrintTree` that draws a tree sideways. It inserts the same seven values in different orders and prints each result:

```cpp
#include <iostream>
#include <string>
#include <vector>

struct TNode {
  int value;
  TNode* left = nullptr;
  TNode* right = nullptr;
  TNode(int value) : value(value) {}
};

class BinarySearchTree {
 public:
  BinarySearchTree() = default;
  ~BinarySearchTree() { Clear(root_); }
  BinarySearchTree(const BinarySearchTree& other) = delete;
  BinarySearchTree& operator=(const BinarySearchTree& other) = delete;

  void Insert(int value);
  void PrintTree() const { PrintTree(root_, 0); }

 private:
  void Clear(TNode* node);
  void PrintTree(const TNode* node, int depth) const;

  TNode* root_ = nullptr;
};

void BinarySearchTree::Insert(int value) {
  TNode* new_node = new TNode(value);
  if (root_ == nullptr) {
    root_ = new_node;
    return;
  }
  TNode* current = root_;
  TNode* parent = nullptr;
  while (current != nullptr) {
    parent = current;
    if (value < current->value) {
      current = current->left;
    } else {
      current = current->right;
    }
  }
  if (value < parent->value) {
    parent->left = new_node;
  } else {
    parent->right = new_node;
  }
}

void BinarySearchTree::Clear(TNode* node) {
  if (node == nullptr) {
    return;
  }
  Clear(node->left);
  Clear(node->right);
  delete node;
}

void BinarySearchTree::PrintTree(const TNode* node, int depth) const {
  if (node == nullptr) {
    return;
  }
  PrintTree(node->right, depth + 1);
  std::cout << std::string(4 * depth, ' ') << node->value << "\n";
  PrintTree(node->left, depth + 1);
}

int main() {
  std::vector<std::vector<int>> orders = {
      {10, 5, 15, 3, 7, 12, 20},
      {3, 5, 7, 10, 12, 15, 20},
      {10, 5, 10, 10},
  };
  for (const std::vector<int>& order : orders) {
    BinarySearchTree tree;
    for (int value : order) {
      tree.Insert(value);
    }
    tree.PrintTree();
    std::cout << "---\n";
  }
  return 0;
}
```

```output
        20
    15
        12
10
        7
    5
        3
---
                        20
                    15
                12
            10
        7
    5
3
---
        10
    10
10
    5
---
```

`PrintTree` prints the right subtree first, then the node indented four spaces per level of depth, then the left subtree. Tilt your head to the right and the printout stands up as a tree with the root on top and larger values on the right. (It is a recursive function that visits the subtrees of every node. The next lesson names this pattern and explains it; for now it is a viewing tool.)

The first tree is the balanced one you drew in the last lesson. The second, built from the same values in sorted order, is a single chain going right. Every new value is larger than everything already in the tree, so every insertion goes right and the tree never branches. The third tree is the duplicates example from earlier, and the output matches the diagram.

Four orders of the same seven values show how much the shape varies. The first line of each diagram gives the insertion order:

```text
10, 5, 15, 3, 7, 12, 20            height 2

        10
       /  \
      5    15
     / \   / \
    3   7 12  20
```

```text
7, 3, 10, 5, 15, 12, 20            height 3

        7
       / \
      3   10
       \    \
        5    15
            /  \
           12   20
```

```text
3, 5, 7, 10, 12, 15, 20            height 6

   3
    \
     5
      \
       7
        \
         10
          \
           12
            \
             15
              \
               20
```

```text
20, 15, 12, 10, 7, 5, 3            height 6

               20
              /
             15
            /
           12
          /
         10
        /
       7
      /
     5
    /
   3
```

The first two trees are reasonably balanced. The last two are **degenerate**: every node has at most one child, so the tree is really a linked list, and searching it costs as much as searching a list. The set of values is identical in all four. Only the insertion order differs.

Sorted or nearly sorted input is the dangerous case, and it is a narrow one. Values that arrive in no particular order tend to produce a tree whose height is close to the logarithm of its size. Self-balancing trees such as AVL trees and red-black trees rearrange themselves during insertion to guarantee a good shape whatever the order, but that is beyond this course. For now, remember that the quality of a plain BST depends on the order of its input.

## Making the tree generic

Nothing in the tree's structure depends on `int`. A node holds a value and two pointers, and `Insert` compares values and follows pointers. The same code works for any type that supports `<`. You make it generic with class templates, the same technique you used for linked lists: `TNode` becomes `TNode<T>` and the class becomes `BinarySearchTree<T>`. As with other class templates, the member function definitions need to be visible wherever the template is used, so they go in the header, here directly inside the class.

```cpp
#include <iostream>
#include <string>

template <typename T>
struct TNode {
  T value;
  TNode<T>* left = nullptr;
  TNode<T>* right = nullptr;
  TNode(const T& value) : value(value) {}
};

template <typename T>
class BinarySearchTree {
 public:
  BinarySearchTree() = default;
  ~BinarySearchTree() { Clear(root_); }
  BinarySearchTree(const BinarySearchTree& other) = delete;
  BinarySearchTree& operator=(const BinarySearchTree& other) = delete;

  void Insert(const T& value) {
    TNode<T>* new_node = new TNode<T>(value);
    if (root_ == nullptr) {
      root_ = new_node;
      return;
    }
    TNode<T>* current = root_;
    TNode<T>* parent = nullptr;
    while (current != nullptr) {
      parent = current;
      if (value < current->value) {
        current = current->left;
      } else {
        current = current->right;
      }
    }
    if (value < parent->value) {
      parent->left = new_node;
    } else {
      parent->right = new_node;
    }
  }

  void PrintTree() const { PrintTree(root_, 0); }

 private:
  void Clear(TNode<T>* node) {
    if (node == nullptr) {
      return;
    }
    Clear(node->left);
    Clear(node->right);
    delete node;
  }

  void PrintTree(const TNode<T>* node, int depth) const {
    if (node == nullptr) {
      return;
    }
    PrintTree(node->right, depth + 1);
    std::cout << std::string(4 * depth, ' ') << node->value << "\n";
    PrintTree(node->left, depth + 1);
  }

  TNode<T>* root_ = nullptr;
};

int main() {
  BinarySearchTree<std::string> names;
  for (const char* name : {"Maria", "Carlos", "Priya", "Amir", "Diana", "Kenji", "Zara"}) {
    names.Insert(name);
  }
  names.PrintTree();

  std::cout << "---\n";

  BinarySearchTree<double> heights;
  heights.Insert(1.75);
  heights.Insert(1.60);
  heights.Insert(1.90);
  heights.PrintTree();
  return 0;
}
```

```output
        Zara
    Priya
Maria
            Kenji
        Diana
    Carlos
        Amir
---
    1.9
1.75
    1.6
```

For strings, `<` is alphabetical (lexicographic) order, so Maria is the root, Carlos and Amir go left because they come earlier in the alphabet, and Priya and Zara go right. Diana is later than Carlos and Kenji is later than Diana, so they hang off Carlos's right side one after the other. The program uses the same `Insert` for `std::string` and `double` without any change, because each type's `<` supplies the ordering.

!!! tip "Strings compare by character code"
    `std::string`'s `<` compares character by character using character codes, so every uppercase letter sorts before every lowercase one. `"Zebra" < "apple"` is true. If a tree of names looks wrongly ordered, check the capitalization.

## Recap

- A **tree node** is a list node with a second pointer: `TNode` holds `value`, `left`, and `right`. New nodes start as leaves because both pointers are `nullptr`.
- `BinarySearchTree` owns the nodes through one pointer, `root_`. An empty tree has `root_ == nullptr`, and `Insert` is the only way a value enters, which protects the BST property.
- **Insert** walks down from the root (left if the value is smaller, right otherwise), keeping a `parent` pointer one step behind, then attaches the new node in the empty slot. Every inserted node is a leaf, and an empty tree makes the new node the root.
- The recursive form, `node->left = Insert(node->left, value)`, makes the same comparisons. Store the result: `root = Insert(root, value)`.
- With `value < current->value` as the test, **duplicates go right**. The tree keeps smaller values on the left and greater-or-equal values on the right, and every operation must follow the same policy.
- **Insertion order decides shape.** The same values can give a balanced tree or a degenerate chain. Sorted input produces a chain, and a chain makes searching as slow as a linked list.
- The destructor frees nodes in postorder: left subtree, right subtree, then the node. Deleting a parent first loses the children or reads freed memory.
- Copying a tree with the compiler's default copy would double-free its nodes, so the copy operations are deleted until the BST rule of three lesson.
- The structure works for any type with `<`. Make it generic with `TNode<T>` and `BinarySearchTree<T>`, with member functions defined in the header.
