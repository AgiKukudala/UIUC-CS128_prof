---
summary: A function can safely return an array it built with new[], and a dynamic array can grow by allocating a bigger one, copying the old elements, releasing the old array, and updating the pointer and capacity.
---

## Returning an array from a function

Last lesson you learned that `new[]` creates an array on the free store and that `delete[]` releases it. This lesson uses those two operations to solve a problem the stack could not: a function that builds an array and gives it to its caller, and an array that can outgrow its original size.

Start with the problem. A function wants to return a table of values it computed. The tempting version builds the table as a local array:

```cpp nocheck
int* MakeTable() {
  int table[5] = {1, 4, 9, 16, 25};   // lives in this call's stack frame
  return table;                       // returns the address of that local array
}
```

This compiles, and the compiler is likely to warn about it. When `MakeTable` returns, its frame is popped and `table` ceases to exist. The caller receives an address, but the memory behind it now belongs to whatever function is called next. Reading it gives garbage, and writing to it corrupts someone else's variables. It is the same dangling pointer you met with `Problematic()` in the stack lessons, just with an array in place of an `int`.

The free store fixes this, because free-store memory does not belong to any frame:

```cpp
#include <iostream>

int* MakeTable() {
  int* table = new int[5]{1, 4, 9, 16, 25};
  return table;                       // the address is copied out; the array stays
}

int main() {
  int* t = MakeTable();
  for (int i = 0; i < 5; i++) {
    std::cout << t[i] << " ";
  }
  std::cout << "\n";
  delete[] t;                         // the caller now owns the array and must release it
  return 0;
}
```

```output
1 4 9 16 25 
```

When `MakeTable` returns, the local pointer `table` is destroyed, but the array it pointed to is untouched, and `main` holds a copy of the address. There is one new responsibility. The function that created the array is gone, so the caller must call `delete[]`. A function that returns a freshly allocated block hands over the duty to free it, and a comment saying so is good practice: `// the caller must delete[] the result`.

## A pointer does not know its length

`MakeTable` has a flaw that its caller can only handle by luck: nothing says the array has five elements. A pointer holds an address and a type. It has no length, and `sizeof(t)` is the size of the pointer itself, not of the array. The caller has to know the count from somewhere else.

The usual fix is to keep the pointer and its count together. A struct does that, and it can be returned from a function by value:

```cpp
#include <cstddef>
#include <iostream>

struct IntBuffer {
  int* data = nullptr;
  std::size_t size = 0;       // number of elements in use
  std::size_t capacity = 0;   // number of elements data has room for
};

// Returns a buffer holding from, from - 1, ..., 1. The caller must delete[] the data.
IntBuffer MakeCountdown(int from) {
  IntBuffer result;
  result.data = new int[from];
  result.size = from;
  result.capacity = from;
  for (int i = 0; i < from; i++) {
    result.data[i] = from - i;
  }
  return result;
}

int main() {
  IntBuffer countdown = MakeCountdown(4);
  for (std::size_t i = 0; i < countdown.size; i++) {
    std::cout << countdown.data[i] << " ";
  }
  std::cout << "\n";
  delete[] countdown.data;
  return 0;
}
```

```output
4 3 2 1 
```

Copying a struct copies the pointer, not the array: `result` and `countdown` hold the same address, and exactly one `delete[]` is correct. `std::size_t` is the unsigned type the standard library uses for sizes and counts; it is what `std::vector::size()` returns.

## Size versus capacity

The struct has two counts, and they mean different things.

- **Size** is how many elements are currently in use. Those are the ones your program has stored and may read.
- **Capacity** is how many elements the array has room for, that is, the number you passed to `new[]`.

Always `size <= capacity`. Elements at indexes `0` up to `size - 1` are meaningful. The slots from `size` up to `capacity - 1` are allocated but unused, and you must not read them.

```text
  data ---> [ 11 | 29 | 34 |  ?  |  ?  |  ?  |  ?  |  ?  |  ?  |  ?  ]
               0    1    2    3     4     5     6     7     8     9
            |<-- size = 3 -->|
            |<-------------------- capacity = 10 ------------------->|
```

Spare capacity is what makes appending cheap. With size 3 and capacity 10, adding a value is a store at `data[size]` and an increment. The array only needs to change when `size == capacity`: there is no room, and an array on the free store cannot be extended in place.

## Growing an array

You cannot make an existing `new[]` array longer. What you can do is replace it with a bigger one. Resizing takes four steps, always in this order:

1. Allocate a new array with the larger capacity.
2. Copy the `size` elements in use from the old array into the new one.
3. Release the old array with `delete[]`.
4. Point the buffer at the new array and record the new capacity.

```text
  start:     data -> [ 1 | 2 | 3 ]                         size 3, capacity 3

  step 1:    bigger -> [ ? | ? | ? | ? | ? | ? ]           allocate 6 slots
  step 2:    bigger -> [ 1 | 2 | 3 | ? | ? | ? ]           copy 3 elements

  step 3:    old array released
  step 4:    data -> [ 1 | 2 | 3 | ? | ? | ? ]             size 3, capacity 6
```

In code, with a `PushBack` that grows only when it must:

```cpp
#include <cstddef>
#include <iostream>

struct IntBuffer {
  int* data = nullptr;
  std::size_t size = 0;
  std::size_t capacity = 0;
};

void Grow(IntBuffer& buf, std::size_t new_capacity) {
  int* bigger = new int[new_capacity];           // 1. allocate
  for (std::size_t i = 0; i < buf.size; i++) {   // 2. copy the elements in use
    bigger[i] = buf.data[i];
  }
  delete[] buf.data;                             // 3. release the old array
  buf.data = bigger;                             // 4. adopt the new array
  buf.capacity = new_capacity;
}

void PushBack(IntBuffer& buf, int value) {
  if (buf.size == buf.capacity) {
    Grow(buf, buf.capacity == 0 ? 1 : buf.capacity * 2);
  }
  buf.data[buf.size] = value;
  buf.size++;
}

int main() {
  IntBuffer scores;
  for (int i = 1; i <= 6; i++) {
    PushBack(scores, i * 10);
    std::cout << "size " << scores.size << ", capacity " << scores.capacity << "\n";
  }
  delete[] scores.data;
  return 0;
}
```

```output
size 1, capacity 1
size 2, capacity 2
size 3, capacity 4
size 4, capacity 4
size 5, capacity 8
size 6, capacity 8
```

`buf` is a reference parameter, so `Grow` changes the caller's pointer and capacity, not a copy. The first push finds `0 == 0` and grows to capacity 1. After that the capacity doubles each time the buffer fills. The pushes that bring the size to 1, 2, 3, and 5 each find a full buffer and resize it, while the pushes that bring it to 4 and 6 find spare room and just store. An empty buffer starts with `data` equal to `nullptr`, which is fine because `delete[] nullptr` does nothing and the copy loop runs zero times.

Each step has its own characteristic slip:

| Slip | What happens |
| --- | --- |
| Forget step 3 | The old array is never released: a leak every time the buffer grows. |
| Do step 3 before step 2 | The copy reads from memory that has been released. |
| Forget to update `data` (step 4) | `data` still holds the old, released address and every later access uses freed memory. |
| Copy `new_capacity` elements instead of `size` | The loop reads past the end of the old array and copies unused slots. |
| Forget to update `capacity` | The next push thinks there is still no room (or still room) and resizes again or writes past the end. |

!!! warning "Common mistake: holding a pointer into an array that moved"
    Growing replaces the array, so any pointer you took into the old one now dangles.

    ```cpp nocheck
    int* first = buf.data;      // address of element 0
    PushBack(buf, 99);          // may reallocate and release the old array
    *first = 5;                 // undefined behavior if it did
    ```

    After any operation that can grow a buffer, re-read `buf.data` instead of reusing an old copy of it. This is the same reason `std::vector` warns you that growth invalidates your pointers and iterators.

## How much to grow by

`PushBack` doubled the capacity, but growing by one would also work. The difference is how much copying each policy costs. This program counts element copies, with no allocation, to push 1,000 values under each policy:

```cpp
#include <iostream>

int main() {
  const int n = 1000;

  long copies_by_one = 0;   // grow by one slot whenever full
  int capacity = 0;
  for (int size = 0; size < n; size++) {
    if (size == capacity) {
      copies_by_one += size;   // a resize copies every element in use
      capacity += 1;
    }
  }

  long copies_doubling = 0;  // double the capacity whenever full
  capacity = 0;
  for (int size = 0; size < n; size++) {
    if (size == capacity) {
      copies_doubling += size;
      capacity = (capacity == 0) ? 1 : capacity * 2;
    }
  }

  std::cout << "grow by one: " << copies_by_one << " copies\n";
  std::cout << "doubling:    " << copies_doubling << " copies\n";
  return 0;
}
```

```output
grow by one: 499500 copies
doubling:    1023 copies
```

Growing by one copies the whole array on every push, so the work adds up to roughly `n * n / 2`. Doubling resizes rarely, and the copies form the series 1 + 2 + 4 + ... which stays within about twice `n`. A fixed-size increase has the same problem as growing by one, only less severe. Doubling is the standard policy for this reason, and it is what `std::vector` does for you.

## Inserting and removing in the middle

Capacity changes only when the array is replaced. Changing which elements are in use changes `size` alone.

- **Removing from the end** is just `size--`. The array and its capacity stay as they were, and the old last value is simply ignored from then on.
- **Inserting or removing in the middle** has to move the elements after the position, because the in-use elements stay packed together at the front.

To insert, shift the tail one slot to the right, then store the new value in the gap. Shift starting from the **end**. Going front to back would copy each element over its right-hand neighbor before that neighbor had moved, and the same value would be smeared across the whole tail.

```cpp
#include <cstddef>
#include <iostream>

struct IntBuffer {
  int* data = nullptr;
  std::size_t size = 0;
  std::size_t capacity = 0;
};

// Requires index <= size and size < capacity.
void InsertAt(IntBuffer& buf, std::size_t index, int value) {
  for (std::size_t i = buf.size; i > index; i--) {
    buf.data[i] = buf.data[i - 1];   // move the tail right, last element first
  }
  buf.data[index] = value;
  buf.size++;
}

// Requires index < size.
void RemoveAt(IntBuffer& buf, std::size_t index) {
  for (std::size_t i = index; i + 1 < buf.size; i++) {
    buf.data[i] = buf.data[i + 1];   // close the gap, first element first
  }
  buf.size--;
}

void Print(const IntBuffer& buf) {
  for (std::size_t i = 0; i < buf.size; i++) {
    std::cout << buf.data[i] << " ";
  }
  std::cout << "(size " << buf.size << ", capacity " << buf.capacity << ")\n";
}

int main() {
  IntBuffer buf{new int[6]{20, 10, 30}, 3, 6};
  Print(buf);

  InsertAt(buf, 1, 15);
  Print(buf);

  RemoveAt(buf, 0);
  Print(buf);

  buf.size--;   // remove the last element
  Print(buf);

  delete[] buf.data;
  return 0;
}
```

```output
20 10 30 (size 3, capacity 6)
20 15 10 30 (size 4, capacity 6)
15 10 30 (size 3, capacity 6)
15 10 (size 2, capacity 6)
```

Capacity stayed at 6 throughout, because nothing replaced the array. The loop in `InsertAt` counts down with `i > index` rather than `i >= 0`, because `i` is unsigned and an unsigned counter can never be negative: `i >= 0` is always true, and decrementing it past zero wraps around to a huge number.

!!! tip "Combining the two"
    An insert into a full buffer must grow first. A simple version calls `Grow` and then the shifting code. A more careful version allocates the new array, copies the first part, writes the new value into the gap, copies the rest, and releases the old array, which moves each element once instead of twice.

The next lesson sets out the rules that keep code like this safe. Classes that free their own arrays automatically (RAII) come later in the course; until then, whoever owns a buffer calls `delete[]` on it.

## Recap

- A function cannot safely return the address of a local array: the frame is popped and the pointer dangles. Allocate with `new[]` and return the pointer, and the array outlives the call.
- Whoever receives a returned `new[]` array owns it and must `delete[]` it exactly once. Say so in a comment.
- A pointer carries no length. Keep the pointer, the **size**, and the **capacity** together in a struct and pass them around as one unit.
- **Size** is the number of elements in use. **Capacity** is the number the array has room for. `size <= capacity` always, and slots from `size` onward must not be read.
- Growing means replacing the array. The four steps in order are: allocate a bigger array, copy the `size` elements in use, `delete[]` the old array, then update the pointer and the capacity.
- Pointers into an old array dangle after it is replaced. Re-read `buf.data` after any operation that can grow the buffer.
- Doubling the capacity when full makes the total copying work proportional to the number of pushes. Growing by one copies the whole array every time.
- Removing from the end changes only `size`. Inserting or removing in the middle shifts elements; shift right starting from the end, and shift left starting from the front.
