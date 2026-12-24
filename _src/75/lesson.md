---
summary: Remove a value from a BST in three cases (leaf, one child, two children), relinking parent pointers and promoting the inorder successor so the ordering property survives.
---

## Why removal is harder

Insertion is gentle. Every new node is attached as a leaf, one empty pointer becomes the new node's address, and no existing connection changes. Removal is not. The node you want to delete may be in the middle of the tree with whole subtrees hanging from it. If you simply delete it, those subtrees become unreachable: their only pointers came from the node that no longer exists.

A removal has to do three things at once. It must delete the node, keep the rest of the tree connected, and leave the BST property true. How hard that is depends on how many children the node has, so there are exactly three cases:

| Children | Case | What happens |
| --- | --- | --- |
| 0 | Leaf | Clear the pointer that points at the node, then delete it |
| 1 | One child | The child takes the node's place |
| 2 | Two children | The node's inorder successor takes the node's place |

The class is the same `BinarySearchTree<T>` as before, built from `TNode<T>` nodes with `value`, `left`, and `right`, owning its nodes through `root_`. `Remove` will be a short function that finds the node, looks at its children, and hands the work to one helper per case.

## A parent pointer in every node

To take a node out of the tree you must change the pointer that points at it: the `left` or `right` of its parent, or `root_` if it is the root. `Insert` kept a `parent` variable while walking down, but a removal starts from a node you have just found and needs to go back up. The simplest answer is to let every node remember its parent. `TNode` gets a fourth pointer:

```cpp
template <typename T>
struct TNode {
  T value;
  TNode<T>* left = nullptr;
  TNode<T>* right = nullptr;
  TNode<T>* parent = nullptr;   // new: the node above this one; nullptr for the root
  TNode(const T& value) : value(value) {}
};
```

`Insert` already knows the parent when it attaches the new node, so it needs one added line, `new_node->parent = parent;`, right after the node is created. The rule that every operation must preserve from now on: **for every node `n`, if `n->left` is not null then `n->left->parent == n`, and likewise for `right`; and the root's `parent` is `nullptr`.** Every pointer that changes below is paired with a `parent` update for this reason. This is the same extra bookkeeping a doubly linked list pays for its `prev` pointers.

!!! note "Removal without parent pointers"
    You can remove nodes without parent pointers by recursion, the way the recursive `Insert` works: the function returns the new root of the subtree, and the caller stores it in its own `left` or `right`. The pointer surgery is the same. This lesson keeps parent pointers because they make each case a local fix.

## Finding the node to remove

`Remove(value)` starts by locating the node. The walk is the compare-and-descend loop from `Find`, with a different return type. `Find` returns `const T*`, a read-only pointer to the stored value, which is right for callers outside the class. Removal needs the node itself, because it will rewire the node's neighbors and delete it. So the class gets a **private** helper, `FindNode`, that returns a `TNode<T>*`, or `nullptr` if the value is absent:

```cpp
TNode<T>* FindNode(const T& value) {
  TNode<T>* current = root_;
  while (current != nullptr) {
    if (value == current->value) {
      return current;
    } else if (value < current->value) {
      current = current->left;
    } else {
      current = current->right;
    }
  }
  return nullptr;
}
```

It is private because only the class's own members should ever hold node pointers, for the same reason `Find` does not return one. If the value occurs more than once, `FindNode` returns the first match on the path from the root, so one call to `Remove` removes one copy. If the value is absent, `Remove` does nothing.

The tree used for the pictures in the rest of this lesson was built by inserting 50, 30, 70, 20, 40, 60, 80, 10, 65:

```text
              50
           /      \
        30          70
       /  \        /  \
     20    40    60    80
    /              \
  10                65
```

## One helper for all three cases

Every removal ends the same way: whatever points at the removed node has to point at something else. That "something" is `nullptr` for a leaf, the child for a one-child node, and the successor for a two-child node. One private helper can do it for all three:

```cpp
// Make whatever points at `node` point at `replacement` instead.
void Relink(TNode<T>* node, TNode<T>* replacement) {
  TNode<T>* parent = node->parent;
  if (replacement != nullptr) {
    replacement->parent = parent;
  }
  if (parent == nullptr) {
    root_ = replacement;
  } else if (parent->left == node) {
    parent->left = replacement;
  } else {
    parent->right = replacement;
  }
}
```

There are three places the pointer to `node` can live. If `node->parent` is `nullptr`, the node is the root and the pointer is `root_`. Otherwise it is the parent's `left` or `right`. To tell which, compare addresses: `parent->left == node` asks whether the left pointer holds this very node. The helper also sets the replacement's `parent`, when there is a replacement, so the two directions of the link always change together. It does not delete anything.

## Case 1: a leaf

A leaf has no children, so nothing hangs below it. Set the pointer that points at it to `nullptr` and delete it. No other connection changes, much like removing the last node of a linked list. Removing 10:

```text
Remove(10)

              50                                  50
           /      \                            /      \
        30          70                      30          70
       /  \        /  \          ->        /  \        /  \
     20    40    60    80                20    40    60    80
    /              \                                     \
  10                65                                    65
```

```cpp
void RemoveLeaf(TNode<T>* node) {
  Relink(node, nullptr);
  delete node;
}
```

If the leaf is also the root, it is the only node in the tree, so `Relink` sets `root_` to `nullptr` and the tree is empty. The `delete` comes last, after the last use of `node`.

## Case 2: one child

If the node has exactly one child, that child (with everything below it) takes the node's place. The parent's pointer skips over the removed node and points straight at the child. It is the same bypass as removing a middle node of a linked list. Removing 20, whose only child is 10:

```text
Remove(20)

              50                                  50
           /      \                            /      \
        30          70                      30          70
       /  \        /  \          ->        /  \        /  \
     20    40    60    80                10    40    60    80
    /              \                                   \
  10                65                                  65
```

```cpp
void RemoveOneChild(TNode<T>* node) {
  Relink(node, node->left != nullptr ? node->left : node->right);
  delete node;
}
```

The conditional picks whichever child exists. `Relink` then changes two links: the child's `parent` becomes the removed node's parent, and the parent's `left` or `right` (or `root_`) becomes the child. If the removed node was the root, the child becomes the new root, and its `parent` becomes `nullptr` because that is what the old root's `parent` held.

The BST property survives without any comparisons. Every value in the child's subtree was already on the correct side of every ancestor of the removed node, because it was below that node. Moving the subtree up one level changes none of those relationships.

!!! warning "Common mistake: forgetting the child's parent pointer"
    If you update the parent's `left` or `right` but not the child's `parent`, the tree looks right when you walk down from the root. But `child->parent` still holds the address of a deleted node. The next time anything walks up from `child`, for example to remove `child` itself, it reads and writes freed memory.

## Case 3: two children

With two children, neither child can simply move up: the node's slot has room for one subtree, and there are two. Promoting one child would also put the other subtree under a node that does not belong to its range of values.

The fix is to replace the removed node with a node that can sit between its two subtrees: the node's **inorder successor**, the node that comes right after it in sorted order, which is the next larger value in the tree. Because the node has a right subtree, its successor is the smallest value there, found by following `left` pointers from the right child until there are none: the same walk as `FindMin`. Here it is as a private helper that returns the node instead of the value:

```cpp
TNode<T>* FindMin(TNode<T>* node) const {
  while (node->left != nullptr) {
    node = node->left;
  }
  return node;
}
```

Two facts make the successor the right choice. First, it is larger than everything in the left subtree and no larger than anything else in the right subtree, so placing it at the removed node's position leaves every value on the correct side. Second, it has no left child (a left child would be a smaller value in the right subtree, and the successor is the smallest), so detaching it is never worse than a one-child splice.

Rather than copying the successor's value into the removed node, this lesson **moves the successor node itself** by relinking pointers. That keeps every other node at the same address, and that matters: a `const T*` returned earlier by `Find` still points at a live value. (Copying the value is also what you could not do for a type that is expensive or impossible to copy.)

There are two sub-cases, depending on where the successor sits.

**3a: the successor is the removed node's right child.** The right child has no left child of its own, so it is itself the smallest value in that subtree. It is already directly below the removed node. It keeps its right subtree, takes over the removed node's left subtree, and moves into the removed node's slot. Removing 30, whose right child 40 is the successor:

```text
Remove(30)            successor of 30 is 40, its right child

              50                                  50
           /      \                            /      \
        30          70                      40          70
       /  \        /  \          ->        /           /  \
     20    40    60    80                20          60    80
    /              \                      /             \
  10                65                  10               65
```

**3b: the successor is deeper in the right subtree.** It has its own parent, which is not the removed node, and possibly a right child. Before it can move up, it has to be cut out of its current place: its right child (possibly `nullptr`) takes its place as its parent's left child. Then the successor adopts the removed node's right subtree. After that, the steps are the same as in 3a. Removing 50, the root, whose successor is 60 (go right to 70, then left to 60):

```text
Remove(50)            successor of 50 is 60, found by 50 -> 70 -> 60

              50                                  60
           /      \                            /      \
        30          70                      30          70
       /  \        /  \          ->        /  \        /  \
     20    40    60    80                20    40    65    80
    /              \                      /
  10                65                  10
```

The code handles both. The `if` is the part that only 3b needs:

```cpp
void RemoveTwoChildren(TNode<T>* node) {
  TNode<T>* next = FindMin(node->right);     // the successor
  if (next != node->right) {                 // 3b: cut the successor out first
    Relink(next, next->right);
    next->right = node->right;               // adopt the right subtree
    next->right->parent = next;
  }
  next->left = node->left;                   // adopt the left subtree
  next->left->parent = next;
  Relink(node, next);                        // take the removed node's place
  delete node;
}
```

Following 3b on the tree above, with `node` = 50 and `next` = 60:

1. `next` is not 50's right child (that is 70), so this is 3b. `Relink(60, 65)` makes 65 the left child of 70. The successor is now cut loose.
2. 60's right becomes 50's old right subtree (rooted at 70), and 70's parent becomes 60.
3. 60's left becomes 50's left subtree (rooted at 30), and 30's parent becomes 60.
4. `Relink(50, 60)` gives 60 the parent 50 had, which is `nullptr`, and sets `root_` to 60.
5. 50 is deleted. Nothing points at it any more.

!!! warning "Common mistake: deleting before relinking"
    `node->right`, `node->left`, and `node->parent` are all read while relinking. Delete `node` only on the last line. Deleting earlier and then reading its members is a use after free.

!!! note "Predecessor instead of successor"
    Mirror the whole procedure (the rightmost node of the left subtree, which is the next smaller value) and you get an equally correct removal. This course uses the successor. With duplicates going right, the successor also preserves exactly the rule `Insert` follows (left strictly smaller, right greater or equal), while a predecessor could leave a value equal to the new root in its left subtree.

## Putting Remove together

`Remove` is now short. It finds the node and picks the helper from the node's shape:

```cpp
void Remove(const T& value) {
  TNode<T>* node = FindNode(value);
  if (node == nullptr) {
    return;                      // nothing to remove
  }
  bool has_left = node->left != nullptr;
  bool has_right = node->right != nullptr;
  if (has_left && has_right) {
    RemoveTwoChildren(node);
  } else if (has_left || has_right) {
    RemoveOneChild(node);
  } else {
    RemoveLeaf(node);
  }
}
```

The order of the tests matters. Two children has to be checked first, because `has_left || has_right` is true for such a node as well.

Splitting the cases into helpers keeps each one small enough to read and test. The program below has the whole class. It also has some checking helpers that are not part of the tree's job: preorder and inorder listings, and `IsConsistent`, which confirms that an inorder listing is strictly increasing and that every `parent` pointer matches. The program starts from a fresh copy of the tree above for each removal, so you can compare each line to a picture, then removes the root again and again until the tree is empty:

```cpp
#include <cstddef>
#include <iostream>
#include <string>
#include <vector>

template <typename T>
struct TNode {
  T value;
  TNode<T>* left = nullptr;
  TNode<T>* right = nullptr;
  TNode<T>* parent = nullptr;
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
    TNode<T>* parent = nullptr;
    TNode<T>* current = root_;
    while (current != nullptr) {
      parent = current;
      current = (value < current->value) ? current->left : current->right;
    }

    TNode<T>* new_node = new TNode<T>(value);
    new_node->parent = parent;
    if (parent == nullptr) {
      root_ = new_node;
    } else if (value < parent->value) {
      parent->left = new_node;
    } else {
      parent->right = new_node;
    }
  }

  void Remove(const T& value) {
    TNode<T>* node = FindNode(value);
    if (node == nullptr) {
      return;                      // nothing to remove
    }
    bool has_left = node->left != nullptr;
    bool has_right = node->right != nullptr;
    if (has_left && has_right) {
      RemoveTwoChildren(node);
    } else if (has_left || has_right) {
      RemoveOneChild(node);
    } else {
      RemoveLeaf(node);
    }
  }

  // Checking helpers, not part of the tree's job.
  std::vector<T> PreorderTraversal() const {
    std::vector<T> result;
    Preorder(root_, result);
    return result;
  }

  std::vector<T> InorderTraversal() const {
    std::vector<T> result;
    Inorder(root_, result);
    return result;
  }

  bool IsConsistent() const {
    std::vector<T> sorted = InorderTraversal();
    for (std::size_t i = 1; i < sorted.size(); ++i) {
      if (!(sorted[i - 1] < sorted[i])) {
        return false;
      }
    }
    return ParentsMatch(root_, nullptr);
  }

 private:
  TNode<T>* FindNode(const T& value) {
    TNode<T>* current = root_;
    while (current != nullptr) {
      if (value == current->value) {
        return current;
      } else if (value < current->value) {
        current = current->left;
      } else {
        current = current->right;
      }
    }
    return nullptr;
  }

  TNode<T>* FindMin(TNode<T>* node) const {
    while (node->left != nullptr) {
      node = node->left;
    }
    return node;
  }

  // Make whatever points at `node` point at `replacement` instead.
  void Relink(TNode<T>* node, TNode<T>* replacement) {
    TNode<T>* parent = node->parent;
    if (replacement != nullptr) {
      replacement->parent = parent;
    }
    if (parent == nullptr) {
      root_ = replacement;
    } else if (parent->left == node) {
      parent->left = replacement;
    } else {
      parent->right = replacement;
    }
  }

  void RemoveLeaf(TNode<T>* node) {
    Relink(node, nullptr);
    delete node;
  }

  void RemoveOneChild(TNode<T>* node) {
    Relink(node, node->left != nullptr ? node->left : node->right);
    delete node;
  }

  void RemoveTwoChildren(TNode<T>* node) {
    TNode<T>* next = FindMin(node->right);     // the successor
    if (next != node->right) {                 // 3b: cut the successor out first
      Relink(next, next->right);
      next->right = node->right;               // adopt the right subtree
      next->right->parent = next;
    }
    next->left = node->left;                   // adopt the left subtree
    next->left->parent = next;
    Relink(node, next);                        // take the removed node's place
    delete node;
  }

  void Preorder(const TNode<T>* node, std::vector<T>& result) const {
    if (node == nullptr) {
      return;
    }
    result.push_back(node->value);
    Preorder(node->left, result);
    Preorder(node->right, result);
  }

  void Inorder(const TNode<T>* node, std::vector<T>& result) const {
    if (node == nullptr) {
      return;
    }
    Inorder(node->left, result);
    result.push_back(node->value);
    Inorder(node->right, result);
  }

  bool ParentsMatch(const TNode<T>* node, const TNode<T>* expected_parent) const {
    if (node == nullptr) {
      return true;
    }
    return node->parent == expected_parent && ParentsMatch(node->left, node) &&
           ParentsMatch(node->right, node);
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

void Build(BinarySearchTree<int>& tree) {
  for (int value : {50, 30, 70, 20, 40, 60, 80, 10, 65}) {
    tree.Insert(value);
  }
}

void Show(const std::string& label, const BinarySearchTree<int>& tree) {
  std::cout << label << ":";
  for (int value : tree.PreorderTraversal()) {
    std::cout << " " << value;
  }
  std::cout << (tree.IsConsistent() ? "   (valid)" : "   (BROKEN)") << "\n";
}

int main() {
  BinarySearchTree<int> original;
  Build(original);
  Show("start", original);

  for (int target : {10, 20, 30, 50, 99}) {
    BinarySearchTree<int> tree;
    Build(tree);
    tree.Remove(target);
    Show("Remove(" + std::to_string(target) + ")", tree);
  }

  std::cout << "--- removing the root until the tree is empty ---\n";
  while (!original.PreorderTraversal().empty()) {
    int root_value = original.PreorderTraversal().front();
    original.Remove(root_value);
    Show("Remove(" + std::to_string(root_value) + ")", original);
  }
  return 0;
}
```

```output
start: 50 30 20 10 40 70 60 65 80   (valid)
Remove(10): 50 30 20 40 70 60 65 80   (valid)
Remove(20): 50 30 10 40 70 60 65 80   (valid)
Remove(30): 50 40 20 10 70 60 65 80   (valid)
Remove(50): 60 30 20 10 40 70 65 80   (valid)
Remove(99): 50 30 20 10 40 70 60 65 80   (valid)
--- removing the root until the tree is empty ---
Remove(50): 60 30 20 10 40 70 65 80   (valid)
Remove(60): 65 30 20 10 40 70 80   (valid)
Remove(65): 70 30 20 10 40 80   (valid)
Remove(70): 80 30 20 10 40   (valid)
Remove(80): 30 20 10 40   (valid)
Remove(30): 40 20 10   (valid)
Remove(40): 20 10   (valid)
Remove(20): 10   (valid)
Remove(10):   (valid)
```

Each listing is a preorder traversal, which starts with the root and lists parents before children, so together with the removal you can redraw the tree from it. Read the first group against the pictures: removing the leaf 10 only drops 10; removing 20 leaves 10 where 20 was; removing 30 puts 40 in its place with 20 and 10 below it; removing the root 50 puts 60 at the root, with 65 now the left child of 70. Removing 99 changes nothing, because it was never in the tree.

The second group removes whatever the root is. It exercises every case at the root: 50 and 60 have two children (60's successor is the leaf 65, case 3b); 65 and 70 have two children where the successor is the right child (3a); 80 has one child; and finally 10 is a leaf and the only node, so `root_` becomes `nullptr`. Every line says `(valid)`: the inorder values are strictly increasing and every parent pointer matches its children.

## Recap

- Removal has three cases, decided by how many children the node has: none (**leaf**), one, or two. Insertion only ever adds leaves, which is why it is simpler.
- Each node stores a `parent` pointer, so a removal can change the parent's `left` or `right` (or `root_`). `Insert` sets `parent` on the new node. Every pointer that moves in `Remove` needs the matching `parent` update.
- `FindNode` is a private helper that returns the `TNode<T>*` for a value, or `nullptr`. `Remove` does nothing when the value is absent and removes one copy when there are duplicates.
- A helper, `Relink`, changes the one pointer that leads to a node, and the replacement's `parent` with it. All three cases use it.
- **Leaf:** set the parent's pointer (or `root_`) to `nullptr`, then delete the node.
- **One child:** point the child's `parent` at the removed node's parent, point that parent's child slot (or `root_`) at the child, then delete the node.
- **Two children:** the node is replaced by its **inorder successor**, the leftmost node of its right subtree, found with `FindMin`. If the successor is not the right child, first cut it out by moving its right child up into its place, and give it the removed node's right subtree. Then it adopts the left subtree, takes over the removed node's parent and slot, and the old node is deleted.
- The successor is moved by relinking, not by copying values, so other nodes keep their addresses.
- Delete the node last, after every use of its `left`, `right`, and `parent`. Forgetting a `parent` update leaves a pointer to a deleted node.
