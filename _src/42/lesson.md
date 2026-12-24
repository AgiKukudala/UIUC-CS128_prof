---
summary: Arrays store elements contiguously, which makes indexing constant time but insertion and removal linear; this lesson explains why and shows an index chain that avoids shifting.
---

## Why look inside arrays

You have used `std::vector` for weeks, and it behaves in a lopsided way. `values[400000]` returns instantly. `values.insert(values.begin(), x)` on that same vector has to move all 400,000 elements before it can store `x`. Both operations are simple to write, yet one costs almost nothing and the other costs a lot, and the difference has nothing to do with how clever the code is.

Both behaviors come from one fact about how arrays sit in memory. This lesson opens the box: how elements are laid out, how `values[i]` turns an index into an address, what that makes cheap and what it makes expensive, how a resizable array grows, and how storing a *next index* in each element lets you rearrange a sequence without moving anything. That last idea leads directly to linked lists.

## Contiguous memory

An array (including the block of memory inside a `std::vector`, or one you get from `new int[n]`) is one **contiguous** block: the elements sit right next to each other, in index order, with no gaps. If the first `int` is at address `0x1000` and an `int` takes 4 bytes, the rest follow at fixed distances:

```text
  address:   0x1000   0x1004   0x1008   0x100c   0x1010   0x1014
           +--------+--------+--------+--------+--------+--------+
  value    |   10   |   25   |    7   |   42   |    3   |   18   |
           +--------+--------+--------+--------+--------+--------+
  index         0        1        2        3        4        5
```

The distance between neighbors is always `sizeof` the element type. The program below measures it for three kinds of arrays: one on the stack, one on the free store, and the storage inside a vector.

```cpp
#include <cstddef>
#include <iostream>
#include <vector>

// Number of bytes from one address to another.
std::ptrdiff_t ByteGap(const int* from, const int* to) {
  return reinterpret_cast<const char*>(to) - reinterpret_cast<const char*>(from);
}

int main() {
  int on_stack[6] = {10, 25, 7, 42, 3, 18};
  int* on_heap = new int[6]{10, 25, 7, 42, 3, 18};
  std::vector<int> in_vector = {10, 25, 7, 42, 3, 18};

  std::cout << "stack:  " << ByteGap(&on_stack[0], &on_stack[1]) << "\n";
  std::cout << "heap:   " << ByteGap(&on_heap[0], &on_heap[1]) << "\n";
  std::cout << "vector: " << ByteGap(&in_vector[0], &in_vector[1]) << "\n";

  delete[] on_heap;
  return 0;
}
```

```output
stack:  4
heap:   4
vector: 4
```

On any machine where an `int` is 4 bytes, which is nearly all of them, each gap is 4 bytes. Change the element type to `double` and every gap becomes 8. The layout is the same wherever the block lives. The names are the only thing that differs.

## Subscripting is pointer arithmetic

The name of an array stands for the address of its first element, the **base address**. To find element `i`, start at the base and skip `i` elements. Because each element takes `sizeof(element)` bytes, that means moving forward `i * sizeof(element)` bytes. C++ does this for you with **pointer arithmetic**: adding an integer `i` to a pointer moves it forward by `i` *elements*, and the compiler multiplies by the element size itself.

So `arr[i]` is defined as `*(arr + i)`: add `i` to the base address, then dereference the result. These two expressions are the same operation.

```cpp
#include <cstddef>
#include <iostream>

std::ptrdiff_t ByteGap(const int* from, const int* to) {
  return reinterpret_cast<const char*>(to) - reinterpret_cast<const char*>(from);
}

int main() {
  int arr[] = {10, 25, 7, 42, 3, 18};

  std::cout << std::boolalpha;
  std::cout << (arr + 3 == &arr[3]) << "\n";          // same address
  std::cout << arr[3] << " " << *(arr + 3) << "\n";   // same element
  std::cout << ByteGap(arr, arr + 3) << "\n";         // 3 elements = 12 bytes
  std::cout << (&arr[5] - &arr[1]) << "\n";           // subtraction counts elements

  int total = 0;
  for (const int* p = arr; p != arr + 6; ++p) {       // walk a pointer
    total += *p;
  }
  std::cout << total << "\n";
  return 0;
}
```

```output
true
42 42
12
4
105
```

Adding 3 to `arr` moved 12 bytes because an `int` is 4 bytes wide. Subtracting two pointers into the same array gives the number of *elements* between them. The loop at the end walks a pointer from the first element until it equals `arr + 6`, the **one-past-the-end** address. You may form and compare that address, but you must never dereference it, because there is no element there. This is how many loops over a range are written; later in the course you will see it as the `begin()` and `end()` of a container.

This also explains two things you already know. Indices start at 0 because the index is an *offset*: element 0 is zero elements away from the base. And nothing checks the index. `arr[9]` is just `*(arr + 9)`, an address that is computed and then read, whether or not it belongs to your array. That is undefined behavior.

The formula is the reason arrays have **constant time** access: the work to reach element `i` is one multiplication, one addition, and one memory read, and it does not depend on how many elements the array holds. An array of ten elements and an array of ten million elements answer `arr[i]` in the same number of steps.

## What constant-time access buys

Constant-time access makes three things cheap.

**Reading or writing any element by index.** You do not walk past the earlier elements to reach `arr[500000]`; you compute where it is.

**Appending when there is room.** If an array has a free slot at the end, adding an element is one write to `data[size]` and one increment of `size`. Nothing else moves.

**Binary search on a sorted array.** To find a value in unsorted data you must test the elements one by one, which takes time proportional to the number of elements, or **linear time**. If the array is sorted, you can jump to the middle, compare, and discard half the range at once, then repeat on the half that remains. The jump to the middle is only possible because indexing is constant time.

```cpp
#include <iostream>

// Returns the index of target in a[0..n), or -1. Counts every element examined.
int LinearSearch(const int* a, int n, int target, int& examined) {
  examined = 0;
  for (int i = 0; i < n; ++i) {
    ++examined;
    if (a[i] == target) {
      return i;
    }
  }
  return -1;
}

// Same contract, but a must be sorted in ascending order.
int BinarySearch(const int* a, int n, int target, int& examined) {
  examined = 0;
  int low = 0;
  int high = n - 1;
  while (low <= high) {
    int mid = low + (high - low) / 2;
    ++examined;
    if (a[mid] == target) {
      return mid;
    }
    if (a[mid] < target) {
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }
  return -1;
}

int main() {
  int a[20] = {3, 8, 14, 21, 29, 34, 41, 47, 52, 60,
               66, 71, 78, 85, 90, 96, 103, 111, 120, 134};
  int targets[] = {3, 85, 134, 50};

  for (int target : targets) {
    int linear = 0;
    int binary = 0;
    int where = LinearSearch(a, 20, target, linear);
    BinarySearch(a, 20, target, binary);
    std::cout << "target " << target << " at index " << where
              << ": linear " << linear << ", binary " << binary << "\n";
  }
  return 0;
}
```

```output
target 3 at index 0: linear 1, binary 4
target 85 at index 13: linear 14, binary 5
target 134 at index 19: linear 20, binary 5
target 50 at index -1: linear 20, binary 5
```

The linear count depends on where the target is, and for a missing value it examines everything. The binary count stays small. Each step halves the range, so even a sorted array of one million elements needs at most about 20 steps, because 2^20 is just over a million. The first row shows the price: if the target happens to be the first element, a linear scan wins by luck. Binary search is a better bet on average and far better in the worst case.

## Growing a resizable array

An array's size is fixed, yet `std::vector` grows when you call `push_back`. The trick is to separate two numbers: the **size**, how many elements are in use, and the **capacity**, how many slots the block has. Appending with room to spare is the cheap write described above. When size equals capacity, the array is full and must grow:

1. Allocate a new, larger block.
2. Copy the existing elements into it.
3. Free the old block.
4. Point at the new block and update the capacity.

The block cannot simply be extended in place, because the memory right after it may already belong to something else. Here is a minimal version for `int`. It deletes its copy operations to keep the example short; you know how to write them from the copy-semantics lessons.

```cpp
#include <iostream>

class DynArray {
 public:
  DynArray() : data_(new int[kStartCapacity]), size_(0), capacity_(kStartCapacity), copied_(0) {}
  ~DynArray() { delete[] data_; }
  DynArray(const DynArray&) = delete;
  DynArray& operator=(const DynArray&) = delete;

  void PushBack(int value) {
    if (size_ == capacity_) {
      Grow();
    }
    data_[size_] = value;
    ++size_;
  }

  int Get(int index) const { return data_[index]; }
  int Size() const { return size_; }
  int Capacity() const { return capacity_; }
  int Copied() const { return copied_; }   // elements copied by all growths so far

 private:
  static constexpr int kStartCapacity = 2;

  void Grow() {
    int new_capacity = capacity_ * 2;
    int* bigger = new int[new_capacity];
    for (int i = 0; i < size_; ++i) {
      bigger[i] = data_[i];
    }
    delete[] data_;
    data_ = bigger;
    capacity_ = new_capacity;
    copied_ += size_;
  }

  int* data_;
  int size_;
  int capacity_;
  int copied_;
};

int main() {
  DynArray numbers;
  for (int i = 1; i <= 10; ++i) {
    int old_capacity = numbers.Capacity();
    numbers.PushBack(i * 10);
    if (numbers.Capacity() != old_capacity) {
      std::cout << "push " << i << ": capacity " << old_capacity << " -> "
                << numbers.Capacity() << ", " << numbers.Copied() << " copied so far\n";
    }
  }
  std::cout << "size " << numbers.Size() << ", capacity " << numbers.Capacity()
            << ", element 9 = " << numbers.Get(9) << "\n";
  return 0;
}
```

```output
push 3: capacity 2 -> 4, 2 copied so far
push 5: capacity 4 -> 8, 6 copied so far
push 9: capacity 8 -> 16, 14 copied so far
size 10, capacity 16, element 9 = 100
```

Only three of the ten pushes triggered a growth, and each copied every element then in the array. The growth step is a factor of 2, not a fixed +1, and that choice matters. The function below counts how many element copies 1000 pushes would need under each policy, starting from capacity 1:

```cpp
#include <iostream>

long CopiesNeeded(int pushes, bool doubling) {
  long copies = 0;
  int size = 0;
  int capacity = 1;
  for (int i = 0; i < pushes; ++i) {
    if (size == capacity) {
      copies += size;
      capacity = doubling ? capacity * 2 : capacity + 1;
    }
    ++size;
  }
  return copies;
}

int main() {
  std::cout << "grow by one: " << CopiesNeeded(1000, false) << "\n";
  std::cout << "doubling:    " << CopiesNeeded(1000, true) << "\n";
  return 0;
}
```

```output
grow by one: 499500
doubling:    1023
```

Growing by one copies the whole array on every push, roughly `n * n / 2` copies in total. Doubling copies 1 + 2 + 4 + ... + 512, which is less than twice the final size. Spread over all the pushes, that is under two extra copies per push, so the average cost of `push_back` is constant even though a single unlucky push is linear. This is called **amortized** constant time. The price of doubling is wasted space: up to half the block can be empty slots. `std::vector` works exactly this way, and `reserve` lets you pick the capacity up front to skip the early growths.

## Shifting for insertion and removal

Contiguity has a cost. There can be no gaps, so to insert a value in the middle you must first make a gap by sliding the later elements one slot to the right. Removing leaves a hole that the later elements must slide left to close.

```text
  insert 20 at index 3        (size 5, capacity 6)

  before:   4    9   16   25   36    _
  index     0    1    2    3    4    5

  step 1:   4    9   16   25   36   36      copy index 4 to index 5
  step 2:   4    9   16   25   25   36      copy index 3 to index 4
  step 3:   4    9   16   20   25   36      store 20 at index 3
```

The loop runs from the **back** toward the insertion point. Each element is copied into a slot that has already been vacated, so nothing is overwritten before it has been moved. Removal is the mirror image: copy forward from the front of the shifted region.

```cpp
#include <cstddef>
#include <iostream>
#include <vector>

// Inserts value at index, shifting later elements right. Needs room for size + 1
// elements. Returns how many elements were moved.
int InsertAt(int* data, int size, int index, int value) {
  int moved = 0;
  for (int i = size; i > index; --i) {
    data[i] = data[i - 1];
    ++moved;
  }
  data[index] = value;
  return moved;
}

// Removes the element at index, shifting later elements left. Returns how many
// elements were moved.
int RemoveAt(int* data, int size, int index) {
  int moved = 0;
  for (int i = index; i < size - 1; ++i) {
    data[i] = data[i + 1];
    ++moved;
  }
  return moved;
}

void Print(const int* data, int size) {
  for (int i = 0; i < size; ++i) {
    std::cout << data[i] << " ";
  }
  std::cout << "\n";
}

int MovesForInsert(int n, int index) {
  std::vector<int> data(static_cast<std::size_t>(n) + 1, 0);
  return InsertAt(data.data(), n, index, 7);
}

int main() {
  int data[6] = {4, 9, 16, 25, 36, 0};
  int size = 5;

  int moved = InsertAt(data, size, 3, 20);
  ++size;
  Print(data, size);
  std::cout << "insert moved " << moved << "\n";

  moved = RemoveAt(data, size, 0);
  --size;
  Print(data, size);
  std::cout << "remove moved " << moved << "\n";

  for (int n : {10, 1000, 100000}) {
    std::cout << "n = " << n << ": front " << MovesForInsert(n, 0)
              << ", middle " << MovesForInsert(n, n / 2)
              << ", back " << MovesForInsert(n, n) << "\n";
  }
  return 0;
}
```

```output
4 9 16 20 25 36 
insert moved 2
9 16 20 25 36 
remove moved 5
n = 10: front 10, middle 5, back 0
n = 1000: front 1000, middle 500, back 0
n = 100000: front 100000, middle 50000, back 0
```

The number of elements moved is the number of elements *after* the insertion point. At the back it is 0, in the middle it grows with `n`, and at the front it is all `n` of them. That is **linear time**: double the array and the worst case doubles. Removing from the back is just decreasing `size`, so that is constant, and removing from the front moves everything.

!!! warning "Common mistake: shifting in the wrong direction"
    If you shift right starting from the *front* of the region, each copy overwrites the element the next copy needs. Every element ends up as a copy of the first one:

    ```cpp
    #include <iostream>

    int main() {
      int data[6] = {4, 9, 16, 25, 36, 0};
      int size = 5;
      for (int i = 3; i < size; ++i) {   // WRONG: front to back
        data[i + 1] = data[i];
      }
      data[3] = 20;
      for (int x : data) {
        std::cout << x << " ";
      }
      std::cout << "\n";
      return 0;
    }
    ```

    ```output
    4 9 16 20 25 25 
    ```

    The 36 is gone and 25 appears twice. Shifting right means looping downward; shifting left means looping upward.

## Chains of indices

Everything expensive above comes from one requirement: physical order must equal logical order. Suppose instead that each element stored the index of the element that *follows* it. Then the order is carried by the data, and elements could sit in any slot.

Here is a playlist. Each slot holds a track title and a `next` field. A separate variable `head` holds the slot of the first track, and `-1` marks the end of the chain.

```cpp
struct Track {
  std::string title;
  int next;   // slot of the next track in play order, or -1 at the end
};
```

```text
  slot:       0          1         2          3          4          5
          +---------+---------+---------+---------+---------+---------+
  title   |  Dusk   | (free)  | Opener  | Bridge  | Finale  | (free)  |
  next    |    3    |         |    0    |    4    |   -1    |         |
          +---------+---------+---------+---------+---------+---------+
  head = 2
```

To find the play order, trace the chain. Start at `head`, which is slot 2: **Opener**. Its `next` is 0, so go to slot 0: **Dusk**. Its `next` is 3: **Bridge**. Its `next` is 4: **Finale**. Its `next` is -1, so stop. The order is Opener, Dusk, Bridge, Finale, which is not the order of the slots. Slots 1 and 5 are not in the chain at all; a `std::set<int>` of free slots tracks them.

Insertion becomes a few assignments. To add a track after "Dusk", claim a free slot, fill it, and splice it into the chain. No other track moves, and the cost does not depend on how many tracks there are:

```cpp
#include <iostream>
#include <set>
#include <string>

struct Track {
  std::string title;
  int next;
};

void PrintOrder(const Track* tracks, int head) {
  for (int slot = head; slot != -1; slot = tracks[slot].next) {
    if (slot != head) {
      std::cout << " -> ";
    }
    std::cout << tracks[slot].title;
  }
  std::cout << "\n";
}

// Stores title in the smallest free slot and links it in right after slot `after`.
void InsertAfter(Track* tracks, std::set<int>& free_slots, int after,
                 const std::string& title) {
  int slot = *free_slots.begin();
  free_slots.erase(free_slots.begin());
  tracks[slot].title = title;
  tracks[slot].next = tracks[after].next;   // new track points at the old successor
  tracks[after].next = slot;                // predecessor points at the new track
}

// Unlinks the track in `slot` and returns the slot to the free set.
void Remove(Track* tracks, int& head, std::set<int>& free_slots, int slot) {
  if (head == slot) {
    head = tracks[slot].next;
  } else {
    int prev = head;
    while (tracks[prev].next != slot) {
      prev = tracks[prev].next;
    }
    tracks[prev].next = tracks[slot].next;   // skip over the removed track
  }
  tracks[slot].title = "";
  tracks[slot].next = -1;
  free_slots.insert(slot);
}

int main() {
  Track tracks[6] = {{"Dusk", 3},   {"", -1},      {"Opener", 0},
                     {"Bridge", 4}, {"Finale", -1}, {"", -1}};
  int head = 2;
  std::set<int> free_slots = {1, 5};

  PrintOrder(tracks, head);
  InsertAfter(tracks, free_slots, 0, "Interlude");
  PrintOrder(tracks, head);
  Remove(tracks, head, free_slots, 3);
  PrintOrder(tracks, head);
  Remove(tracks, head, free_slots, 2);
  PrintOrder(tracks, head);

  std::cout << "free slots:";
  for (int slot : free_slots) {
    std::cout << " " << slot;
  }
  std::cout << "\n";
  return 0;
}
```

```output
Opener -> Dusk -> Bridge -> Finale
Opener -> Dusk -> Interlude -> Bridge -> Finale
Opener -> Dusk -> Interlude -> Finale
Dusk -> Interlude -> Finale
free slots: 2 3 5
```

"Interlude" went into slot 1 but plays third: the insertion changed two `next` values, the new slot's and "Dusk"'s. Removing "Bridge" changed one, the `next` of the track before it. Removing the first track changed only `head`. When the whole array is full, you grow it exactly as in `DynArray`: allocate a bigger block, copy the slots to the *same* indices (so every `next` stays correct), and add the new slots to the free set.

The chain gives up what contiguity provided:

| Operation | Contiguous array | Index chain |
| --- | --- | --- |
| Read the element at position `k` | Constant | Linear: follow `k` links from `head` |
| Insert at the front | Linear: shift everything | Constant |
| Insert right after a known element | Linear: shift the rest | Constant |
| Remove the front | Linear: shift everything | Constant |
| Remove an arbitrary element | Linear: shift the rest | Linear to find its predecessor, then constant |
| Search for a value | Linear (binary search if sorted) | Linear, always |

There is no more binary search, since you cannot jump to the middle of a chain. The idea of letting each element say where the next one is does not depend on the elements living in an array. Replace each `next` index with the address of the next element's own block of memory, and the array of slots disappears: that is a linked list, which is where the course goes next.

## Recap

- An array is one **contiguous** block: elements are adjacent, in order, with no gaps. The distance between neighbors is `sizeof` the element type.
- `arr[i]` means `*(arr + i)`. Adding `i` to a pointer moves it `i` elements; the compiler scales by the element size. Subtracting two pointers into one array counts elements. The address one past the last element may be formed but not dereferenced.
- The computation does not depend on the array's length, so indexing is **constant time**. Nothing checks the index, so an out-of-range index is undefined behavior.
- Constant-time access makes indexing, appending with room, and **binary search** on sorted data cheap.
- A resizable array tracks **size** and **capacity**. When full, it allocates a bigger block, copies, and frees the old one. Doubling the capacity makes `push_back` constant time on average (**amortized**); growing by one makes the total copying quadratic.
- Inserting or removing in the middle shifts the later elements, which is **linear time**. Shift right starting from the back and left starting from the front, or elements are overwritten before they are moved.
- An **index chain** stores a `next` index in each element and a `head` index for the start. To trace it, follow `next` values from `head` until `-1`. Inserting or removing changes a few indices and moves nothing, but reading position `k` now takes `k` steps.
- Replacing indices with addresses of separately allocated elements gives a linked list.
