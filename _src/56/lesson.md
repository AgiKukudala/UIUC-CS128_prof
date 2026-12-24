---
summary: A vector-like class tracks a size and a capacity, and grows by allocating a bigger block, copying the elements over, and freeing the old block, all while keeping ownership clear.
---

## Why this matters

Last lesson's `VectorInt` knew its size from the moment it was constructed, and that size never changed. The real `std::vector` is different: you start with nothing, call `push_back` as many times as you like, and it always has room. You have used it that way since the second week of the course.

The free store makes that harder than it looks. A block you get from `new int[n]` has exactly `n` slots, and C++ gives you no way to stretch it in place. The only way to get more room is to get a **different** block. A growable vector therefore has to do something that last lesson's class never did: replace the array it owns while the object is still alive, without leaking the old one, without losing the data, and without ever leaving `array_` pointing at memory that has been freed. This lesson builds that, and the result is a small working version of how `std::vector` manages its memory.

## Size and capacity

A growable array needs two numbers, not one.

- The **size** is how many elements the vector currently holds.
- The **capacity** is how many elements fit in the block it currently owns.

The block is allocated with room to spare, so the capacity is usually larger than the size:

```text
 size_ = 3, capacity_ = 5

 array_ ●──► [ 7 | 2 | 9 |   |   ]
               0   1   2   3   4
              \_______/ \_____/
               in use     spare
```

Only the slots from index 0 up to (but not including) `size_` are elements. The spare slots hold nothing meaningful yet. These rules always hold, and every member function has to keep them true:

- `size_ <= capacity_`
- `array_` points to a block of exactly `capacity_` ints that this object owns. When `capacity_` is 0, `array_` is `nullptr`.

Here is the class, with the interface from last lesson plus the new members:

```cpp
class VectorInt {
 public:
  VectorInt() = default;                    // an empty vector: no allocation
  explicit VectorInt(unsigned int count);   // count zeros
  ~VectorInt();

  VectorInt(const VectorInt&) = delete;
  VectorInt& operator=(const VectorInt&) = delete;

  unsigned int size() const { return size_; }
  unsigned int capacity() const { return capacity_; }

  int& operator[](unsigned int index) { return array_[index]; }
  int operator[](unsigned int index) const { return array_[index]; }
  int& at(unsigned int index);

  void push_back(int value);
  void pop_back();
  void reserve(unsigned int new_capacity);

 private:
  unsigned int size_ = 0;
  unsigned int capacity_ = 0;
  int* array_ = nullptr;
};
```

The names are lowercase because they imitate `std::vector`. A default-constructed `VectorInt` owns nothing, and its destructor still works, because `delete[] nullptr` does nothing.

## Growing the block

The one operation that changes which block the object owns is `reserve(new_capacity)`: "make sure there is room for at least this many elements." Everything else that grows the vector will call it. Growing a block takes four steps, and their order is the whole difficulty:

1. **Allocate** a new, larger block.
2. **Copy** the `size_` existing elements into it.
3. **Free** the old block with `delete[]`.
4. **Point** `array_` at the new block and update `capacity_`.

```cpp
void VectorInt::reserve(unsigned int new_capacity) {
  if (new_capacity <= capacity_) {
    return;                              // already enough room; never shrinks
  }
  int* bigger = new int[new_capacity];   // 1. allocate
  for (unsigned int i = 0; i < size_; ++i) {
    bigger[i] = array_[i];               // 2. copy
  }
  delete[] array_;                       // 3. free the old block
  array_ = bigger;                       // 4. take ownership of the new one
  capacity_ = new_capacity;
}
```

The new block gets its own temporary pointer, `bigger`, so that the old pointer `array_` stays valid while you copy from it. Here is what the memory looks like at each step when a full vector with capacity 4 is asked for room for 8:

```text
start      array_ ●──► [ 7 | 2 | 9 | 4 ]

1 allocate array_ ●──► [ 7 | 2 | 9 | 4 ]
           bigger ●──► [ ? | ? | ? | ? | ? | ? | ? | ? ]

2 copy     array_ ●──► [ 7 | 2 | 9 | 4 ]
           bigger ●──► [ 7 | 2 | 9 | 4 | ? | ? | ? | ? ]

3 free     array_ ●──► (freed)
           bigger ●──► [ 7 | 2 | 9 | 4 | ? | ? | ? | ? ]

4 adopt    array_ ●──► [ 7 | 2 | 9 | 4 | ? | ? | ? | ? ]     capacity_ = 8
```

Between steps 3 and 4, `array_` holds the address of freed memory. That is harmless only because nothing reads it before step 4 replaces it.

Allocating first also makes the function safe if the allocation fails. If `new` throws `std::bad_alloc`, the exception leaves from step 1, before anything has changed, and the vector is still valid and still owns its old block.

!!! warning "Common mistake: doing the steps in the wrong order"
    Each of these variations looks plausible and fails differently:

    ```cpp nocheck
    // Wrong: frees the data before copying it. The loop reads freed memory.
    delete[] array_;
    int* bigger = new int[new_capacity];
    for (unsigned int i = 0; i < size_; ++i) { bigger[i] = array_[i]; }

    // Wrong: overwrites the only pointer to the old block. It can no longer
    // be copied from or freed, so every growth leaks a block.
    array_ = new int[new_capacity];

    // Wrong: forgets delete[] on the old block. Leaks one block per growth.
    array_ = bigger;
    ```

    Forgetting `capacity_ = new_capacity;` is a quieter bug: the vector then believes it is still full, so it reallocates on every `push_back`.

## How much to grow

`push_back` has two cases. If there is spare capacity, it writes the new value at index `size_` and increments `size_`. If the vector is full, it first makes room and then does the same thing. The question is how much room to make.

```cpp
void VectorInt::push_back(int value) {
  if (size_ == capacity_) {
    reserve(capacity_ == 0 ? 1 : capacity_ * 2);
  }
  array_[size_] = value;
  ++size_;
}
```

This code **doubles** the capacity each time the vector fills up, starting at 1. The ternary matters: `0 * 2` is still 0, so doubling an empty vector would "grow" it to nothing, and the next line would write through a null pointer.

Why not add one slot at a time? Every growth copies every element, so the policy decides how often that expensive copy happens. This program counts the element copies that 1,000 calls to `push_back` cause under each policy:

```cpp
#include <iostream>

long long CopyCount(int pushes, bool doubling) {
  long long copies = 0;
  int size = 0;
  int capacity = 0;
  for (int i = 0; i < pushes; ++i) {
    if (size == capacity) {
      copies += size;
      if (doubling) {
        capacity = (capacity == 0) ? 1 : capacity * 2;
      } else {
        capacity = capacity + 1;
      }
    }
    ++size;
  }
  return copies;
}

int main() {
  std::cout << "1000 push_backs\n";
  std::cout << "double the capacity: " << CopyCount(1000, true) << " element copies\n";
  std::cout << "add one slot:        " << CopyCount(1000, false) << " element copies\n";
  return 0;
}
```

```output
1000 push_backs
double the capacity: 1023 element copies
add one slot:        499500 element copies
```

With doubling, the expensive growths get rarer as the vector gets bigger, and the total number of copies stays below twice the number of pushes. Grow-by-one copies everything on every push, so the cost grows with the square of the vector's size. Doubling is why `push_back` is described as fast "on average", even though a single call occasionally triggers a copy of everything. Real implementations use a constant factor like 2 or 1.5.

If you know in advance how many elements are coming, `reserve` lets you pay for one allocation up front instead of several growths.

## Reading and removing

The two ways to read an element differ in what they check.

- `operator[]` does no checking. It is as fast as indexing an array, and a bad index is undefined behavior.
- `at` checks the index against `size_` and throws `std::out_of_range` if it is too large.

The valid indexes are `0` to `size_ - 1`, so `at` compares against the **size**, not the capacity. A spare slot is inside the allocated block, so reading it is not an out-of-bounds access as far as the memory tools are concerned, but it holds no element, and AddressSanitizer will not flag it. This is why a checked accessor is worth having.

```cpp
int& VectorInt::at(unsigned int index) {
  if (index >= size_) {
    throw std::out_of_range("index out of range");
  }
  return array_[index];
}
```

Removing an element from the back requires no memory work at all. `pop_back` just decrements `size_`, and the slot becomes spare. The block is not freed or shrunk, so the capacity stays where it was. Shrinking the capacity would need another allocate, copy, free cycle.

!!! warning "Common mistake: keeping a pointer into the vector across `push_back`"
    Because growth moves every element to a new block, any pointer or reference you took into the old block now points to freed memory:

    ```cpp nocheck
    VectorInt v;
    v.push_back(10);
    int* first = &v[0];   // points into the current block
    v.push_back(20);      // full, so the block is replaced and freed
    std::cout << *first;  // undefined behavior: the old block is gone
    ```

    `std::vector` has the same rule, and it is why you re-read `v[0]` after a `push_back` instead of holding on to its address.

## Putting it together

Here is the complete class with a `main` that exercises it. The growth sequence printed at the top is the doubling policy from the previous section.

```cpp
#include <iostream>
#include <stdexcept>

class VectorInt {
 public:
  VectorInt() = default;
  explicit VectorInt(unsigned int count);
  ~VectorInt();

  VectorInt(const VectorInt&) = delete;
  VectorInt& operator=(const VectorInt&) = delete;

  unsigned int size() const { return size_; }
  unsigned int capacity() const { return capacity_; }

  int& operator[](unsigned int index) { return array_[index]; }
  int operator[](unsigned int index) const { return array_[index]; }
  int& at(unsigned int index);

  void push_back(int value);
  void pop_back();
  void reserve(unsigned int new_capacity);

 private:
  unsigned int size_ = 0;
  unsigned int capacity_ = 0;
  int* array_ = nullptr;
};

VectorInt::VectorInt(unsigned int count) {
  reserve(count);
  for (unsigned int i = 0; i < count; ++i) {
    array_[i] = 0;
  }
  size_ = count;
}

VectorInt::~VectorInt() { delete[] array_; }

int& VectorInt::at(unsigned int index) {
  if (index >= size_) {
    throw std::out_of_range("index out of range");
  }
  return array_[index];
}

void VectorInt::reserve(unsigned int new_capacity) {
  if (new_capacity <= capacity_) {
    return;
  }
  int* bigger = new int[new_capacity];
  for (unsigned int i = 0; i < size_; ++i) {
    bigger[i] = array_[i];
  }
  delete[] array_;
  array_ = bigger;
  capacity_ = new_capacity;
}

void VectorInt::push_back(int value) {
  if (size_ == capacity_) {
    reserve(capacity_ == 0 ? 1 : capacity_ * 2);
  }
  array_[size_] = value;
  ++size_;
}

void VectorInt::pop_back() {
  if (size_ == 0) {
    throw std::out_of_range("pop_back on an empty vector");
  }
  --size_;
}

int main() {
  VectorInt v;
  unsigned int last_capacity = v.capacity();
  for (int i = 1; i <= 10; ++i) {
    v.push_back(i * i);
    if (v.capacity() != last_capacity) {
      std::cout << "push_back #" << i << ": capacity " << last_capacity
                << " -> " << v.capacity() << "\n";
      last_capacity = v.capacity();
    }
  }
  std::cout << "contents:";
  for (unsigned int i = 0; i < v.size(); ++i) {
    std::cout << " " << v[i];
  }
  std::cout << "\n";

  v.pop_back();
  std::cout << "after pop_back: size " << v.size() << ", capacity " << v.capacity() << "\n";

  try {
    v.at(9);
  } catch (const std::out_of_range& e) {
    std::cout << "caught: " << e.what() << "\n";
  }

  VectorInt zeros(3);
  zeros.push_back(7);
  std::cout << "zeros: size " << zeros.size() << ", capacity " << zeros.capacity() << "\n";
  return 0;
}
```

```output
push_back #1: capacity 0 -> 1
push_back #2: capacity 1 -> 2
push_back #3: capacity 2 -> 4
push_back #5: capacity 4 -> 8
push_back #9: capacity 8 -> 16
contents: 1 4 9 16 25 36 49 64 81 100
after pop_back: size 9, capacity 16
caught: index out of range
zeros: size 4, capacity 6
```

The capacity changes only on pushes 1, 2, 3, 5, and 9, which are the moments the vector was full. Every other push just wrote into a spare slot. After `pop_back` the vector has 9 elements, so index 9 is out of range for `at` even though the block is still big enough to hold it. The sized constructor reuses `reserve` and then fills in the zeros, so `zeros` starts full with capacity 3, and its first `push_back` doubles the capacity to 6.

When `main` ends, both destructors run and each frees the one block its object owns. Because `reserve` always frees the old block before dropping its pointer, no block was ever lost along the way.

## Recap

- A growable array tracks a **size** (elements in use) and a **capacity** (slots allocated). The invariants are `size_ <= capacity_` and "`array_` points to a block of `capacity_` ints that this object owns", with `nullptr` for capacity 0.
- A `new[]` block cannot be resized in place. To grow, allocate a bigger block, copy the elements, `delete[]` the old block, then update `array_` and `capacity_`.
- Do the growth steps in that order, and keep the old pointer until the copy is done. Allocating first leaves the object valid if the allocation throws.
- `push_back` writes at index `size_` when there is room. When full, it grows first. Doubling keeps the total copying proportional to the number of pushes, and it needs a special case for capacity 0.
- `reserve(n)` grows the capacity without changing the size, and it never shrinks.
- Valid indexes run from 0 to `size_ - 1`, not to `capacity_ - 1`. `operator[]` does not check; `at` checks and throws `std::out_of_range`.
- `pop_back` only decrements `size_`. It does not free memory or change the capacity.
- Growing frees the old block, so any pointer or reference into the vector from before the growth is left dangling.
- The destructor frees the one block the object owns. Copying stays deleted until you learn to write it safely in the next lessons.
