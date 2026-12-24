---
summary: A binary search tree gives each node two child pointers and orders values so a search can skip whole subtrees; its shape decides how fast searching is.
---

## Why list searches are slow

Linked lists solved a real problem: inserting or removing an element means allocating a node and updating a couple of pointers, with no shifting or resizing. But they cost you something in return. The only way to find a value in a list is to start at `head_` and walk the chain, comparing as you go:

```text
  head ─► [3] ─► [5] ─► [7] ─► [10] ─► [12] ─► [15] ─► [20] ─► nullptr

  Searching for 15 visits 3, 5, 7, 10, 12, 15: six nodes.
```

For 1,000 elements a search can visit 1,000 nodes, and for 1,000,000 elements it can visit 1,000,000. The structure gives you no way to skip ahead.

Keeping the list sorted does not help much. Sorted insertion walks the chain to find the right position, so now every insertion is slow. Skipping the sorting and appending at the end makes insertion fast but leaves the data in no order, so a search must check every node. You pay either when you insert or when you search.

Linked lists came from asking what would happen if data did not have to sit in one contiguous block. The question that leads to trees is similar: what if each node could point to more than one successor?

## One more pointer

A singly linked list node holds a value and one pointer, `next`. One pointer means one direction to go, which is why the structure is a chain. Give each node two pointers instead, `left` and `right`:

```cpp
struct Node {
  int value;
  Node* left = nullptr;
  Node* right = nullptr;
};
```

Each node can now lead to two others, and those can lead to two more each. Instead of a single path from head to tail, the data branches outward from one entry point. A structure of two-pointer nodes is a **binary tree**: every node has at most two children. Just as a list is reached through `head_`, a tree is reached through a pointer called `root_`, and every other node is reachable by following `left` and `right` pointers from it.

Here is a tree with seven values:

```text
            10
          /    \
         5      15
        / \    /  \
       3   7  12   20
```

To search it for 15, you compare with 10, see that 15 is larger, and go right. You find 15 after two nodes. The nodes 3, 5, and 7 were never visited, and the decision that skipped them took one comparison. That only works because the values are arranged by a rule, which we get to shortly. First you need the vocabulary for talking about trees.

In the code below and the problems that follow, trees are built by hand with a small helper that allocates a node and attaches its children, so a whole tree can be written as one nested expression:

```cpp
Node* MakeNode(int value, Node* left = nullptr, Node* right = nullptr) {
  return new Node{value, left, right};
}

Node* root = MakeNode(10,
                      MakeNode(5, MakeNode(3), MakeNode(7)),
                      MakeNode(15, MakeNode(12), MakeNode(20)));
```

Building a tree by inserting values one at a time is the subject of the next lesson. For now, the shape is written out by hand.

## Tree vocabulary

Every term below is shown on the seven-node tree above.

| Term | Meaning | In the example |
| --- | --- | --- |
| **Root** | The topmost node and the single entry point. It has no parent. | 10 |
| **Edge** | The link from a parent to a child. In code, each edge is one `left` or `right` pointer. | 6 edges for 7 nodes |
| **Parent**, **child** | If a node's `left` or `right` points to another node, the first is the parent and the second is its child. Every node except the root has exactly one parent. | 5 is the parent of 3 and 7 |
| **Sibling** | Nodes with the same parent. | 5 and 15; 3 and 7 |
| **Leaf** | A node with no children: both pointers are `nullptr`. | 3, 7, 12, 20 |
| **Internal node** | A node with at least one child. | 10, 5, 15 |
| **Path** | A sequence of nodes connected by edges. Between any two nodes of a tree there is exactly one path that does not revisit a node. | 10, 15, 12 |
| **Subtree** | A node together with all of its descendants. That node is the root of its subtree. | 15, 12, 20 is the subtree rooted at 15 |
| **Level** | All nodes the same distance from the root. The root is level 0. | level 1 is 5 and 15 |

A tree with n nodes always has exactly n − 1 edges, because every node except the root has exactly one pointer leading into it.

Two more terms measure position, and they point in opposite directions. The **depth** of a node is the number of edges on the path from the root down to it, which equals its level. The **height** of a node is the number of edges on the longest path from it down to a leaf. A leaf has height 0, and the height of a tree is the height of its root.

| Node | 10 | 5 | 15 | 3 | 7 | 12 | 20 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Depth | 0 | 1 | 1 | 2 | 2 | 2 | 2 |
| Height | 2 | 1 | 1 | 0 | 0 | 0 | 0 |

Depth counts down from the root, and height counts down to the deepest leaf. The tree's height here is 2.

!!! note "Counting edges, not nodes"
    Both depth and height count **edges**, so a single node has height 0 and a tree with one level of children has height 1. An empty tree (a null root) has no nodes at all, and by convention its height is -1. That convention makes the height formula below work without special cases.

## Subtrees and recursion

A subtree is itself a tree. The subtree rooted at 15 is a three-node tree with its own root, children, and height. This is why tree functions are usually **recursive**: a function that handles a whole tree can handle a subtree by calling itself on each child, since a child is the root of a smaller tree. A recursive function needs a **base case** that answers without calling itself. For trees the base case is the null pointer, an empty tree.

The height of a tree is one more than the height of its taller subtree, and an empty tree has height -1, so a leaf (two empty subtrees) comes out as `1 + max(-1, -1) = 0`:

```cpp
#include <algorithm>
#include <iostream>

struct Node {
  int value;
  Node* left = nullptr;
  Node* right = nullptr;
};

Node* MakeNode(int value, Node* left = nullptr, Node* right = nullptr) {
  return new Node{value, left, right};
}

int Height(const Node* node) {
  if (node == nullptr) {
    return -1;                                   // base case: empty tree
  }
  return 1 + std::max(Height(node->left), Height(node->right));
}

int CountNodes(const Node* node) {
  if (node == nullptr) {
    return 0;                                    // base case: no nodes
  }
  return 1 + CountNodes(node->left) + CountNodes(node->right);
}

void FreeTree(Node* node) {
  if (node == nullptr) {
    return;
  }
  FreeTree(node->left);                          // free the children first...
  FreeTree(node->right);
  delete node;                                   // ...then the node holding them
}

int main() {
  Node* root = MakeNode(10,
                        MakeNode(5, MakeNode(3), MakeNode(7)),
                        MakeNode(15, MakeNode(12), MakeNode(20)));

  std::cout << "nodes: " << CountNodes(root) << "\n";
  std::cout << "height of tree: " << Height(root) << "\n";
  std::cout << "height of subtree at 15: " << Height(root->right) << "\n";
  std::cout << "height of leaf 3: " << Height(root->left->left) << "\n";

  FreeTree(root);
  return 0;
}
```

```output
nodes: 7
height of tree: 2
height of subtree at 15: 1
height of leaf 3: 0
```

`Height(root->right)` treats the node 15 as the root of its own tree, which is exactly what a subtree is. To see how the answer for 15 is built: `Height(12)` and `Height(20)` are both 0, so `Height(15)` is `1 + max(0, 0) = 1`.

`FreeTree` is the same pattern with one extra rule: it must free the children before the node, because `delete node` would otherwise throw away the only pointers to them. Every tree built with `new` has to be freed this way, or each node leaks. A later lesson turns this into a destructor.

## The binary search tree property

The shape alone does not make searching fast. If the values are scattered arbitrarily, you would still have to check every node, just along branching paths instead of a straight line. What makes a tree searchable is a rule about where values go. A **binary search tree** (BST) is a binary tree in which every node satisfies:

- Every value in the node's **left** subtree is **less than** the node's value.
- Every value in the node's **right** subtree is **greater than or equal to** the node's value.

This course puts equal values in the right subtree. Other textbooks forbid duplicates or put them on the left, so check the rule in use whenever you read about BSTs.

The property holds at **every** node, not only the root, so every subtree of a BST is itself a BST. In the seven-node tree above, 5 is greater than everything in its left subtree (just 3) and less than everything in its right subtree (just 7), and the same is true at 10 and at 15.

!!! warning "Common mistake: checking only parent and child"
    The rule is about whole subtrees, not just a node and its direct children. This tree passes the parent-and-child check at every node, and is **not** a BST:

    ```text
              10
             /  \
            5    15
                /  \
               6    20
    ```

    6 is less than its parent 15 and 20 is greater than it, so each edge looks fine. But 6 is in the right subtree of 10, and it is less than 10. A search for 6 would compare with 10, go left because 6 < 10, and never find the 6 that is sitting on the right.

The rule does two things. It makes **searching fast**: at each node one comparison tells you which subtree could hold the target, and the other subtree is skipped entirely. It also **organizes the data**: read the example tree's values from left to right and you get 3, 5, 7, 10, 12, 15, 20, in sorted order. That is not a coincidence, since smaller values always sit to the left and larger ones to the right. A list has to choose between slow sorted insertion and slow unsorted search. A BST places each value by comparison as it arrives, whatever the arrival order. How it does that is the next lesson.

## Searching a BST

The search compares the target with the current node and decides:

- target equals the node's value: found.
- target is smaller: continue in the left subtree.
- target is larger: continue in the right subtree.
- the subtree you need is `nullptr`: the value is not in the tree.

The loop below records the value of every node it visits. It runs on the seven-node tree and on the broken tree from the warning above:

```cpp
#include <iostream>
#include <vector>

struct Node {
  int value;
  Node* left = nullptr;
  Node* right = nullptr;
};

Node* MakeNode(int value, Node* left = nullptr, Node* right = nullptr) {
  return new Node{value, left, right};
}

void FreeTree(Node* node) {
  if (node == nullptr) {
    return;
  }
  FreeTree(node->left);
  FreeTree(node->right);
  delete node;
}

std::vector<int> SearchPath(const Node* root, int target) {
  std::vector<int> path;
  const Node* current = root;
  while (current != nullptr) {
    path.push_back(current->value);
    if (target == current->value) {
      break;                              // found
    }
    if (target < current->value) {
      current = current->left;
    } else {
      current = current->right;
    }
  }
  return path;                            // last entry is the target if it was found
}

void Report(const Node* root, int target) {
  std::vector<int> path = SearchPath(root, target);
  std::cout << "search " << target << ":";
  for (int value : path) {
    std::cout << " " << value;
  }
  bool found = !path.empty() && path.back() == target;
  std::cout << (found ? " -> found" : " -> not found") << ", "
            << path.size() << " nodes visited\n";
}

int main() {
  Node* root = MakeNode(10,
                        MakeNode(5, MakeNode(3), MakeNode(7)),
                        MakeNode(15, MakeNode(12), MakeNode(20)));
  Report(root, 15);
  Report(root, 7);
  Report(root, 13);
  Report(root, 25);

  // The tree from the warning: not a BST.
  Node* broken = MakeNode(10,
                          MakeNode(5),
                          MakeNode(15, MakeNode(6), MakeNode(20)));
  Report(broken, 6);

  FreeTree(root);
  FreeTree(broken);
  return 0;
}
```

```output
search 15: 10 15 -> found, 2 nodes visited
search 7: 10 5 7 -> found, 3 nodes visited
search 13: 10 15 12 -> not found, 3 nodes visited
search 25: 10 15 20 -> not found, 3 nodes visited
search 6: 10 5 -> not found, 2 nodes visited
```

Searching for 13 goes right at 10 (13 is larger), left at 15 (13 is smaller), and right at 12 (13 is larger). The right child of 12 is `nullptr`, so the search stops: 13 is absent, and the search proved it after three nodes. The last line shows why the property must hold at every node. The value 6 is in the tree, but the search turned left at 10 and never reached it.

A search follows a single path from the root downward, so it visits at most one node per level. The number of nodes it can visit is therefore bounded by the tree's height plus one. That brings us to shape.

## Shape and performance

Different trees can hold the same values. The seven values 1 through 7 can form a compact tree or a chain:

```text
  Balanced (height 2)              Degenerate (height 6)

            4                      1
          /   \                     \
         2     6                     2
        / \   / \                     \
       1   3 5   7                     3
                                        \
                                         ...  up to 7
```

Both satisfy the BST property. The chain on the right is a **degenerate tree**: every node uses only its right pointer, so the tree has collapsed into a linked list and searching it is just as slow. This is what you get when values arrive already sorted.

The worst case for a search is the height plus one, because it may have to follow the longest path all the way to a leaf:

```cpp
#include <iostream>

struct Node {
  int value;
  Node* left = nullptr;
  Node* right = nullptr;
};

Node* MakeNode(int value, Node* left = nullptr, Node* right = nullptr) {
  return new Node{value, left, right};
}

void FreeTree(Node* node) {
  if (node == nullptr) {
    return;
  }
  FreeTree(node->left);
  FreeTree(node->right);
  delete node;
}

int Height(const Node* node) {
  if (node == nullptr) {
    return -1;
  }
  int left = Height(node->left);
  int right = Height(node->right);
  return 1 + (left > right ? left : right);
}

int Visits(const Node* root, int target) {
  int count = 0;
  const Node* current = root;
  while (current != nullptr) {
    count++;
    if (target == current->value) {
      break;
    }
    current = (target < current->value) ? current->left : current->right;
  }
  return count;
}

int main() {
  Node* balanced = MakeNode(4,
                            MakeNode(2, MakeNode(1), MakeNode(3)),
                            MakeNode(6, MakeNode(5), MakeNode(7)));
  Node* chain = MakeNode(1, nullptr,
              MakeNode(2, nullptr,
              MakeNode(3, nullptr,
              MakeNode(4, nullptr,
              MakeNode(5, nullptr,
              MakeNode(6, nullptr,
              MakeNode(7)))))));

  std::cout << "balanced: height " << Height(balanced)
            << ", search for 7 visits " << Visits(balanced, 7) << " nodes\n";
  std::cout << "chain:    height " << Height(chain)
            << ", search for 7 visits " << Visits(chain, 7) << " nodes\n";

  FreeTree(balanced);
  FreeTree(chain);
  return 0;
}
```

```output
balanced: height 2, search for 7 visits 3 nodes
chain:    height 6, search for 7 visits 7 nodes
```

The same seven values, the same search, and the cost differs by more than a factor of two. At larger sizes the gap is dramatic:

| Values | Linked list or degenerate tree (worst case) | Balanced BST (worst case) |
| --- | --- | --- |
| 15 | 15 nodes visited | 4 |
| 1,000 | 1,000 | 10 |
| 1,000,000 | 1,000,000 | 20 |

A balanced tree's height grows with the base-2 logarithm of its size, because each level can hold twice as many nodes as the one above it. Doubling the number of values adds only one more level.

You can measure how balanced a node is with its **balance factor**:

```text
balance factor = height(left subtree) - height(right subtree)
```

with an empty subtree counting as height -1. A tree is **balanced** when every node has a balance factor of -1, 0, or +1. A node with a factor of +2 or higher, or -2 or lower, has one side much taller than the other, and searches down that side visit more nodes than they need to. The chain above has a root balance factor of -6.

Self-balancing variants, such as AVL trees and red-black trees, rearrange the tree automatically after each insertion or removal to keep it balanced. They are beyond this course. The point to take away is that a BST's speed comes from its shape: balanced trees are fast, degenerate trees are as slow as lists, and most real trees fall in between and are still far better than a list.

## Recap

- A linked list can only be searched by walking it from `head_`, which visits up to every node. A tree node has two pointers, `left` and `right`, so the structure branches and a search can skip whole branches.
- A **binary tree** has at most two children per node. Its entry point is the **root**, an **edge** is one pointer, a **leaf** has no children, an **internal node** has at least one, and a **subtree** is a node with all its descendants. A tree with n nodes has n − 1 edges.
- **Depth** is edges from the root down to a node (the root is 0, and depth equals level). **Height** is edges from a node down to its deepest leaf (a leaf is 0). An empty tree has height -1.
- Tree functions are recursive: handle the null pointer as the base case, and call the function on `left` and `right`. Free a tree children first.
- The **BST property**: at every node, all values in the left subtree are less than the node's value, and all values in the right subtree are greater than or equal to it. Checking only parents and children is not enough.
- Searching compares the target with each node: equal means found, smaller goes left, larger goes right, `nullptr` means not found. It follows one path from the root downward.
- A search visits at most height + 1 nodes. A balanced tree has height about log2(n); a degenerate tree built from sorted data is a chain of height n − 1 and is no better than a linked list.
- The balance factor of a node is height(left) − height(right). A tree is balanced when every node's factor is -1, 0, or +1.
