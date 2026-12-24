---
summary: Search a BST with Find, locate its smallest and largest values, measure its height recursively, and visit every node in inorder, preorder, or postorder.
---

## Why this matters

The tree from the last lesson can take values in, but it cannot give anything back. The class `BinarySearchTree<T>` holds `TNode<T>` nodes (each with `value`, `left`, and `right`) through one pointer, `root_`. `Insert` walks down comparing values, sends a value left only if it is smaller than the node's, and so places equal values on the right.

A container is only useful if you can ask it questions: is this value present, and can I have it? What is the smallest value? How tall has the tree grown? Show me everything in it. This lesson adds those operations. They come in two families. `Find`, `FindMin`, and `FindMax` follow a single path down the tree, using the ordering to decide which way to go. `Height` and the three traversals recurse into both subtrees of every node.

## Find by walking down

You already wrote `Find` for a singly linked list: start at `head_`, compare each node's value with the target, and move along with `current = current->next` until you find it or run out of nodes.

```cpp
const Node* current = head_;
while (current != nullptr) {
  if (current->value == target) {
    return current;
  }
  current = current->next;
}
return nullptr;
```

A list node has one way forward, so the search has to look at nodes one by one. A tree node has two ways forward, and the ordering property tells you which one to take. If the target is smaller than the current node's value, it cannot be in the right subtree, so you can ignore the entire right subtree with one comparison. If it is larger, you ignore the left subtree.

```cpp
const T* Find(const T& target) const {
  const TNode<T>* current = root_;
  while (current != nullptr) {
    if (target == current->value) {
      return &current->value;
    } else if (target < current->value) {
      current = current->left;
    } else {
      current = current->right;
    }
  }
  return nullptr;
}
```

The structure is the list's `Find` with one change: instead of always moving to `next`, the loop picks `left` or `right`. The loop ends in one of two ways: a node matches, or `current` becomes `nullptr`, which means the target would have been in that spot and is not there.

Here is what `Find(7)` and `Find(8)` do in the tree built from 10, 5, 15, 3, 7, 12, 20:

```text
Find(7):   at 10: 7 < 10, go left
           at 5:  7 > 5,  go right
           at 7:  match   -> pointer to the 7 stored in the tree      (3 nodes visited)

Find(8):   at 10: 8 < 10, go left
           at 5:  8 > 5,  go right
           at 7:  8 > 7,  go right
           nullptr        -> not found: return nullptr                (3 nodes visited)
```

Each step discards a whole subtree, so the number of nodes visited is at most the height of the tree plus one. In the balanced tree above, a search never visits more than three of the seven nodes. In a degenerate chain of seven, it can visit all seven, no better than a list.

If the tree holds duplicates, `Find` returns the first equal node on the path from the root, which is the one closest to the root. That is consistent with `Insert`, which sends equal values right, so every other copy lies deeper in that node's right subtree.

### The recursive version

A BST is either empty, or a node whose left and right subtrees are themselves BSTs. That definition is already a recursive `Find`: an empty tree does not contain the target, and for a non-empty one you either match the root or search the one subtree that could hold the target.

```cpp
const T* FindIn(const TNode<T>* node, const T& target) const {
  if (node == nullptr) {
    return nullptr;
  }
  if (target == node->value) {
    return &node->value;
  }
  if (target < node->value) {
    return FindIn(node->left, target);
  }
  return FindIn(node->right, target);
}

const T* FindRecursive(const T& target) const { return FindIn(root_, target); }
```

The public function passes `root_` to a private helper that takes a node, the usual way recursion on a subtree is exposed. The iterative and recursive versions visit exactly the same nodes. The loop variable `current` is replaced by the `node` parameter of each call.

## What Find returns

`Find` returns `const T*`. That choice deserves a look, because the alternatives all have problems.

**Returning `bool`** answers "is it there?" and nothing else. If the tree held student records keyed by ID, the caller would almost always want the record itself, not just confirmation that it exists.

**Returning `T*`** hands the caller write access to the stored value. Suppose `Find(7)` returned a plain `T*` and the caller wrote `*tree.Find(7) = 100;`. The node would now hold 100 while still sitting where 7 belongs, in the right subtree of 5, which is in the left subtree of 10. The value 100 is in a place where only values below 10 are allowed. `Find(100)` would go right at 10, then right at 15, then right at 20, and report "not found" for a value that is in the tree. The tree cannot re-sort itself, because it never saw the change. With `const T*` that assignment does not compile. To change a value, the caller has to remove the old one and insert the new one, and then the tree is the one that decides where it goes.

**Returning `TNode<T>*`** exposes the node. Every caller could then read `node->left`, walk the tree itself, or rewire the pointers. The class would no longer be able to protect its own invariants, and changing how the tree is built later would break every caller. A `const T*` exposes only what the caller asked about, the value, and keeps the node type private. This is also why standard containers return a handle to the element (an iterator, which comes in a later lesson) and not a pointer to their internals.

A null result means "not found", so a caller checks it before dereferencing:

```cpp
const int* result = tree.Find(7);
if (result != nullptr) {
  std::cout << "found " << *result << "\n";
}
```

!!! warning "Common mistake: dereferencing Find's result without checking"
    `*tree.Find(8)` when 8 is not in the tree dereferences `nullptr`, which is undefined behavior. Treat the return value of `Find` the way you treat any pointer that might be null.

!!! warning "Common mistake: keeping the pointer too long"
    The pointer points inside a node. It stays valid only while that node exists. Once the tree is destroyed, or the node is removed (the next lesson), the pointer dangles. Read what you need right away rather than storing the pointer.

## Smallest and largest

The BST property answers these two questions with no comparisons at all. At every node, everything smaller is in the left subtree. So the smallest value is at the node that has no left child: start at the root and follow `left` until you cannot. The largest value is found the same way by following `right`.

```cpp
const T* FindMin() const {
  if (root_ == nullptr) {
    return nullptr;
  }
  const TNode<T>* current = root_;
  while (current->left != nullptr) {
    current = current->left;
  }
  return &current->value;
}
```

`FindMax` is the same function with `right` in place of `left`. Both return `const T*` for the reasons above, and both return `nullptr` for an empty tree, because there is no smallest or largest value to hand back. Each walks one path, so the cost is again the height. In the seven-node tree, `FindMin` visits 10, 5, 3 and returns 3, and `FindMax` visits 10, 15, 20 and returns 20.

You will use "follow `left` as far as it goes" again when removal needs the next-larger value in the tree.

## Computing height

The **height** of a node is the number of edges on the longest path from that node down to a leaf. A leaf has height 0, and the height of the tree is the height of its root. A node's height follows directly from its children's: it is one more than the taller child's height.

```cpp
int Height(const TNode<T>* node) const {
  if (node == nullptr) {
    return -1;
  }
  int left_height = Height(node->left);
  int right_height = Height(node->right);
  return 1 + std::max(left_height, right_height);
}
```

This needs `#include <algorithm>` for `std::max`. The base case is an empty subtree, and it returns -1. That choice makes a leaf come out right without special handling: a leaf's two children are both empty, so its height is `1 + max(-1, -1)`, which is 0. (Some books count nodes instead of edges, so that an empty tree is 0 and a leaf is 1. This course counts edges.) The public `Height()` calls the helper with `root_`.

Here is the call tree for a three-node tree, 10 with children 5 and 15:

```text
Height(10)
  Height(5)
    Height(nullptr) returns -1
    Height(nullptr) returns -1
  Height(5) returns 1 + max(-1, -1) = 0
  Height(15)
    Height(nullptr) returns -1
    Height(nullptr) returns -1
  Height(15) returns 1 + max(-1, -1) = 0
Height(10) returns 1 + max(0, 0) = 1
```

Height is your first recursive function that returns a value instead of printing or modifying something, and its shape will come back: ask both subtrees a question, then combine the answers. Each call waits for two smaller calls and then adds one.

The program below puts everything so far into one class. It builds the balanced tree and a degenerate one from the same seven values and prints what each query returns:

```cpp
#include <algorithm>
#include <iostream>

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

  const T* Find(const T& target) const {
    const TNode<T>* current = root_;
    while (current != nullptr) {
      if (target == current->value) {
        return &current->value;
      } else if (target < current->value) {
        current = current->left;
      } else {
        current = current->right;
      }
    }
    return nullptr;
  }

  const T* FindRecursive(const T& target) const { return FindIn(root_, target); }

  const T* FindMin() const {
    if (root_ == nullptr) {
      return nullptr;
    }
    const TNode<T>* current = root_;
    while (current->left != nullptr) {
      current = current->left;
    }
    return &current->value;
  }

  const T* FindMax() const {
    if (root_ == nullptr) {
      return nullptr;
    }
    const TNode<T>* current = root_;
    while (current->right != nullptr) {
      current = current->right;
    }
    return &current->value;
  }

  int Height() const { return Height(root_); }

 private:
  const T* FindIn(const TNode<T>* node, const T& target) const {
    if (node == nullptr) {
      return nullptr;
    }
    if (target == node->value) {
      return &node->value;
    }
    if (target < node->value) {
      return FindIn(node->left, target);
    }
    return FindIn(node->right, target);
  }

  int Height(const TNode<T>* node) const {
    if (node == nullptr) {
      return -1;
    }
    int left_height = Height(node->left);
    int right_height = Height(node->right);
    return 1 + std::max(left_height, right_height);
  }

  void Clear(TNode<T>* node) {
    if (node == nullptr) {
      return;
    }
    Clear(node->left);
    Clear(node->right);
    delete node;
  }

  TNode<T>* root_ = nullptr;
};

void Report(const char* label, const int* result) {
  if (result == nullptr) {
    std::cout << label << ": not found\n";
  } else {
    std::cout << label << ": found " << *result << "\n";
  }
}

int main() {
  BinarySearchTree<int> tree;
  for (int value : {10, 5, 15, 3, 7, 12, 20}) {
    tree.Insert(value);
  }
  Report("Find(7)", tree.Find(7));
  Report("Find(8)", tree.Find(8));
  Report("FindRecursive(7)", tree.FindRecursive(7));
  Report("FindRecursive(8)", tree.FindRecursive(8));
  Report("FindMin()", tree.FindMin());
  Report("FindMax()", tree.FindMax());

  BinarySearchTree<int> empty;
  Report("empty FindMin()", empty.FindMin());

  BinarySearchTree<int> chain;
  for (int value : {3, 5, 7, 10, 12, 15, 20}) {
    chain.Insert(value);
  }
  BinarySearchTree<int> single;
  single.Insert(42);

  std::cout << "height of balanced tree: " << tree.Height() << "\n";
  std::cout << "height of sorted-input tree: " << chain.Height() << "\n";
  std::cout << "height of one-node tree: " << single.Height() << "\n";
  std::cout << "height of empty tree: " << empty.Height() << "\n";
  return 0;
}
```

```output
Find(7): found 7
Find(8): not found
FindRecursive(7): found 7
FindRecursive(8): not found
FindMin(): found 3
FindMax(): found 20
empty FindMin(): not found
height of balanced tree: 2
height of sorted-input tree: 6
height of one-node tree: 0
height of empty tree: -1
```

The last four lines show why insertion order mattered last lesson. Seven nodes can give a tree of height 2 or of height 6, and since searching costs about the height, the same data is cheap or expensive to search depending on how it arrived.

## Three traversals

A **traversal** visits every node of a structure exactly once. In a linked list there is one path, so there is one order. In a tree each node splits into two subtrees, so you have a choice about when to handle the node itself relative to its left and right subtrees. The recursive pattern from `Height` (do something with the left subtree, do something with the right subtree, combine) gives three standard orders, named for where the node goes:

| Traversal | Order of steps | Where the node falls | Output on 10, 5, 15, 3, 7, 12, 20 |
| --- | --- | --- | --- |
| Inorder | left subtree, node, right subtree | between the subtrees | 3 5 7 10 12 15 20 |
| Preorder | node, left subtree, right subtree | before the subtrees | 10 5 3 7 15 12 20 |
| Postorder | left subtree, right subtree, node | after the subtrees | 3 7 5 12 20 15 10 |

In all three the left subtree is visited before the right one. Only the position of "visit the node" changes. Each one is a short recursive function whose base case is an empty subtree:

```cpp
void Inorder(const TNode<T>* node, std::vector<T>& result) const {
  if (node == nullptr) {
    return;
  }
  Inorder(node->left, result);
  result.push_back(node->value);
  Inorder(node->right, result);
}

void Preorder(const TNode<T>* node, std::vector<T>& result) const {
  if (node == nullptr) {
    return;
  }
  result.push_back(node->value);
  Preorder(node->left, result);
  Preorder(node->right, result);
}

void Postorder(const TNode<T>* node, std::vector<T>& result) const {
  if (node == nullptr) {
    return;
  }
  Postorder(node->left, result);
  Postorder(node->right, result);
  result.push_back(node->value);
}
```

"Visiting" a node here means appending its value to a vector that the caller passes in by reference. You could print the value instead, and the course's walkthroughs do, but collecting the values in a `std::vector<T>` is the same walk and gives the caller something it can use and test. Public wrappers such as `std::vector<T> InorderTraversal() const` create an empty vector, call the helper on `root_`, and return the vector.

For the three-node tree with root 10, left child 5, and right child 15, the three orders produce:

```text
Inorder:    Inorder(5)   visit 10   Inorder(15)    ->  5 10 15
Preorder:   visit 10   Preorder(5)   Preorder(15)  ->  10 5 15
Postorder:  Postorder(5)   Postorder(15)   visit 10  ->  5 15 10
```

(Each `Inorder(5)` on a leaf visits just 5, because both of its children are empty.) For bigger trees, trace the calls the same way: the call for a node does not finish until everything under it is done, and the node's own value goes into the result at the position its traversal name gives.

!!! note "A fourth order"
    Level order visits the root, then all nodes at depth 1, then depth 2, and so on, row by row. It does not follow the recursive pattern, because it needs a queue, and this lesson does not cover it.

Each order is the right tool for different jobs:

- **Preorder** processes a parent before its children, so the first value is always the root. If you insert a preorder listing into an empty BST, you get back the same tree. When each node arrives, its ancestors are already in the tree, so the walk from the root reaches the same spot as before. That makes preorder the natural order for writing a tree out so it can be rebuilt.
- **Postorder** processes children before their parent, so the root comes last. Freeing a tree needs this: the destructor from the last lesson is postorder, because a parent's pointers are the only way to reach its children. `Height` has the same shape: it recurses into both subtrees and combines after they return.
- **Inorder** has a property the other two do not. On a BST, it produces the values in sorted order.

## Inorder gives sorted order

Take any node in a BST. Everything in its left subtree is smaller, and everything in its right subtree is larger. Inorder visits the entire left subtree first (all the smaller values), then the node, then the entire right subtree (all the larger values). Each of those subtrees is itself a BST, so the same argument shows that its own inorder output is sorted. Putting sorted-smaller, node, sorted-larger together gives a sorted whole.

The consequence is that the tree sorts its data as a side effect of the comparisons made during `Insert`. With a linked list you had to pay for sorted order, either by inserting each value in its sorted position or by sorting the list afterward. With a BST the order is already there and inorder reads it out. The order the values arrived in does not matter. The program below prints the three traversals of the standard tree, then the inorder result for four different insertion orders, and finally rebuilds a tree from a preorder listing:

```cpp
#include <iostream>
#include <vector>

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

  std::vector<T> InorderTraversal() const {
    std::vector<T> result;
    Inorder(root_, result);
    return result;
  }

  std::vector<T> PreorderTraversal() const {
    std::vector<T> result;
    Preorder(root_, result);
    return result;
  }

  std::vector<T> PostorderTraversal() const {
    std::vector<T> result;
    Postorder(root_, result);
    return result;
  }

 private:
  void Inorder(const TNode<T>* node, std::vector<T>& result) const {
    if (node == nullptr) {
      return;
    }
    Inorder(node->left, result);
    result.push_back(node->value);
    Inorder(node->right, result);
  }

  void Preorder(const TNode<T>* node, std::vector<T>& result) const {
    if (node == nullptr) {
      return;
    }
    result.push_back(node->value);
    Preorder(node->left, result);
    Preorder(node->right, result);
  }

  void Postorder(const TNode<T>* node, std::vector<T>& result) const {
    if (node == nullptr) {
      return;
    }
    Postorder(node->left, result);
    Postorder(node->right, result);
    result.push_back(node->value);
  }

  void Clear(TNode<T>* node) {
    if (node == nullptr) {
      return;
    }
    Clear(node->left);
    Clear(node->right);
    delete node;
  }

  TNode<T>* root_ = nullptr;
};

void Print(const char* label, const std::vector<int>& values) {
  std::cout << label;
  for (int value : values) {
    std::cout << " " << value;
  }
  std::cout << "\n";
}

int main() {
  BinarySearchTree<int> tree;
  for (int value : {10, 5, 15, 3, 7, 12, 20}) {
    tree.Insert(value);
  }
  Print("inorder:  ", tree.InorderTraversal());
  Print("preorder: ", tree.PreorderTraversal());
  Print("postorder:", tree.PostorderTraversal());

  std::cout << "--- same values, different insertion orders ---\n";
  std::vector<std::vector<int>> orders = {
      {7, 3, 10, 5, 15, 12, 20},
      {3, 5, 7, 10, 12, 15, 20},
      {20, 15, 12, 10, 7, 5, 3},
      {12, 3, 20, 7, 15, 5, 10},
  };
  for (const std::vector<int>& order : orders) {
    BinarySearchTree<int> other;
    for (int value : order) {
      other.Insert(value);
    }
    Print("inserted:", order);
    Print("inorder: ", other.InorderTraversal());
  }

  std::cout << "--- rebuilding from the preorder listing ---\n";
  BinarySearchTree<int> rebuilt;
  for (int value : tree.PreorderTraversal()) {
    rebuilt.Insert(value);
  }
  Print("preorder:", rebuilt.PreorderTraversal());
  return 0;
}
```

```output
inorder:   3 5 7 10 12 15 20
preorder:  10 5 3 7 15 12 20
postorder: 3 7 5 12 20 15 10
--- same values, different insertion orders ---
inserted: 7 3 10 5 15 12 20
inorder:  3 5 7 10 12 15 20
inserted: 3 5 7 10 12 15 20
inorder:  3 5 7 10 12 15 20
inserted: 20 15 12 10 7 5 3
inorder:  3 5 7 10 12 15 20
inserted: 12 3 20 7 15 5 10
inorder:  3 5 7 10 12 15 20
--- rebuilding from the preorder listing ---
preorder: 10 5 3 7 15 12 20
```

Four different tree shapes, one sorted sequence. The rebuilt tree's preorder listing matches the original, because inserting in preorder reproduces the shape.

!!! warning "Common mistake: expecting sorted output from any tree"
    Inorder is sorted only because of the BST property. On a binary tree whose values are not ordered, inorder is just "left, node, right" in whatever order the values happen to sit. If a traversal of your BST comes out unsorted, the tree's ordering has been broken somewhere, for example by a value written through a pointer that should have been `const`.

## Recap

- `Find` walks one path from the root: smaller targets go left, larger go right, equal means found, and `nullptr` means not found. It is the linked list `Find` with a two-way choice, and it costs about the height of the tree.
- The recursive `Find` is the same walk, with the subtree passed as a parameter. A BST is empty or a node with two BST subtrees.
- `Find` returns `const T*`: a pointer to the stored value, or `nullptr`. Not `bool`, which loses the value; not `T*`, which lets callers break the ordering; not `TNode<T>*`, which exposes the structure. Check for `nullptr` before dereferencing, and do not keep the pointer after the tree changes.
- `FindMin` follows `left` to the end, `FindMax` follows `right`. Both return `nullptr` for an empty tree.
- `Height(node)` is `-1` for an empty subtree and `1 + max(Height(left), Height(right))` otherwise. A leaf has height 0. Balanced and degenerate trees of the same seven values have heights 2 and 6.
- **Inorder** (left, node, right), **preorder** (node, left, right), and **postorder** (left, right, node) each visit every node once. They differ only in where the node falls relative to its subtrees.
- Inorder on a BST gives sorted output, whatever the insertion order. Preorder lists the root first and, inserted in order, rebuilds the same tree. Postorder lists the root last and is the order for freeing a tree.
