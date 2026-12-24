---
summary: An array stores a fixed number of same-typed elements side by side in memory; learn to index it, pass it to functions with its size, and avoid its traps.
---

## Why arrays matter

Suppose a program has to remember a week of daily high temperatures. Seven separate variables (`temp1` through `temp7`) are awkward: you cannot loop over them, pass them to a function as a group, or add them up without typing every name. You already know the usual fix, `std::vector<int>`. Underneath, a vector is built on something plainer that C++ inherited from C: the **array**, a fixed number of elements of one type stored one after another in a single block of memory.

You need to understand arrays even if you reach for `std::vector` first, for three reasons:

- Arrays show up in the language itself. The `char* argv[]` parameter of `main` is an array of command-line arguments, and `argc` is its separate length. You will see why it needs one in this lesson.
- Many libraries, and all code written in C, describe a sequence as "a pointer to the first element plus a count".
- Arrays make visible the work `std::vector` does for you: remembering the size, growing, and copying. Knowing what is missing explains what a vector adds.

## Declaring and indexing

An array declaration gives the element type, a name, and the number of elements in square brackets:

```cpp
int scores[5];       // five ints, in one block of memory
double rates[12];    // twelve doubles
```

The size must be a **compile-time constant**: a literal like `5`, or a `constexpr` (or `const`) integer initialized with a constant. The compiler has to know how much memory to set aside before the program runs.

```cpp bad
int main() {
  int n = 5;
  int scores[n];   // error under the course's flags: n is not a constant
  return 0;
}
```

Some compilers accept this as a non-standard extension, but the course's compile flags reject it and you should not rely on it. If the size is only known while the program runs, use a `std::vector`.

An element is reached by its **index**, written in square brackets after the array name. Indices start at 0, so an array of five elements has valid indices 0 through 4. `scores[0]` is the first element and `scores[4]` is the last. Each element behaves like an ordinary variable of the element type: you can read it, assign to it, or pass it along.

```cpp
#include <iostream>

int main() {
  constexpr int kDays = 5;
  int high_temps[kDays] = {61, 58, 64, 70, 66};

  int total = 0;
  for (int i = 0; i < kDays; ++i) {
    total += high_temps[i];
  }
  high_temps[2] = 65;   // change one element
  std::cout << "total = " << total << "\n";
  std::cout << "midweek = " << high_temps[2] << "\n";
  return 0;
}
```

```output
total = 319
midweek = 65
```

The loop condition is `i < kDays`, not `i <= kDays`. With five elements the last valid index is 4, and an index of 5 is outside the array. More on that shortly.

### Initializing an array

An array declared without an initializer is **not** set to zero. Its elements hold whatever bits were left in that memory, and reading them is undefined behavior. You can supply the values in braces:

```cpp
#include <iostream>
#include <iterator>

int main() {
  int b[4] = {1, 2};        // 1 2 0 0: unlisted elements become zero
  int c[4] = {};            // 0 0 0 0
  int d[] = {7, 8, 9};      // no size given: the compiler counts the values

  for (int x : b) {
    std::cout << x << " ";
  }
  std::cout << "\n";
  for (int x : c) {
    std::cout << x << " ";
  }
  std::cout << "\n";
  std::cout << "d has " << std::size(d) << " elements\n";
  return 0;
}
```

```output
1 2 0 0 
0 0 0 0 
d has 3 elements
```

Listing more values than the array has room for is a compile error. Listing fewer fills the rest with zeros, and `= {}` is the shortest way to zero an entire array.

Two other things appear in that program. A range-based `for` loop works directly on an array, because in the scope where the array is declared the compiler knows exactly how many elements it has. And `std::size(d)` (from `<iterator>`) reports that count. Remember both; the next sections show where they stop working.

## How arrays sit in memory

The elements of an array are stored **contiguously**: in one unbroken block, in index order, with nothing between them. If an `int` takes 4 bytes and the array starts at address `0x1000`, the picture looks like this:

```text
  int scores[4] = {90, 85, 70, 100};     (addresses are made up)

  address:   0x1000    0x1004    0x1008    0x100c
           +---------+---------+---------+---------+
  value    |   90    |   85    |   70    |   100   |
           +---------+---------+---------+---------+
  index        0         1         2         3
```

Element `i` lives `i` elements past the start of the block, so finding it is quick arithmetic and does not depend on how large the array is. The name `scores` stands for the address of element 0, which is the same address as `&scores[0]`. That connects arrays to Lesson 25: you can store it in a pointer, and the pointer then points at the first element.

```cpp
#include <iostream>
#include <iterator>

int main() {
  int scores[4] = {90, 85, 70, 100};
  int* p = scores;                     // p points at scores[0]

  std::cout << std::boolalpha;
  std::cout << (p == &scores[0]) << "\n";
  std::cout << *p << "\n";
  std::cout << (sizeof(scores) == std::size(scores) * sizeof(int)) << "\n";
  return 0;
}
```

```output
true
90
true
```

The last line says that the whole array occupies exactly four ints' worth of bytes: there is no hidden length field and no padding stored beside the elements. Keep that in mind, because it is the root of the limitations below. A later lesson looks at exactly how `scores[i]` turns an index into an address.

## What arrays do not give you

An array is just the block of elements. Compare that with what you are used to from `std::vector`.

**The size is fixed.** You choose it when you write the declaration and it never changes. There is no `push_back`. If you need room for more elements you must make a bigger array yourself and copy the elements across.

**The array does not remember its size.** The block holds elements and nothing else. `std::size(scores)` works only where the compiler can see the array's declaration. As soon as the array is handed to another function, as the next section shows, the length is gone and you have to carry it around in a separate variable.

**Nothing checks the index.** `scores[4]` and `scores[-1]` compile without complaint, even though the array has only indices 0 through 3. The program simply computes an address and reads or writes there.

```text
int scores[4] = {90, 85, 70, 100};
scores[4] = 50;                    // compiles; writes past the end of the array
std::cout << scores[-1];           // compiles; reads before the start
```

Reading or writing outside an array is **undefined behavior**. Depending on what happens to be next to the array, the program may crash, silently change an unrelated variable, or appear to work and fail on another day. Unlike `std::vector::at`, there is no exception to catch. Tools such as AddressSanitizer, which you will meet later, can catch these errors while you test, but the first line of defense is writing loops with the correct bounds.

**Arrays cannot be copied or assigned.** Where a `std::vector` copies its elements with `=`, an array does not:

```cpp bad
int main() {
  int a[3] = {1, 2, 3};
  int b[3] = a;     // error: array initializer must be an initializer list
  int c[3] = {};
  c = a;            // error: array type 'int[3]' is not assignable
  return 0;
}
```

To copy an array you write a loop that copies one element at a time. Comparing two arrays with `==` does not compare their elements either; it compares where they live. Compare element by element in a loop.

## Passing arrays to functions

Passing an array to a function does not copy it. When the array's name is used as an argument, it is converted to a pointer to its first element. This conversion is called **pointer decay**: the array "decays" into `int*`, and the pointer is what the function receives. A parameter written `int values[]` means exactly the same thing as `int* values`. Any number written inside the brackets is ignored.

Because the length did not make the trip, you pass it as a second argument:

```cpp
#include <iostream>

int Sum(const int* values, int size) {
  int total = 0;
  for (int i = 0; i < size; ++i) {
    total += values[i];
  }
  return total;
}

void AddBonus(int* scores, int size, int bonus) {
  for (int i = 0; i < size; ++i) {
    scores[i] += bonus;
  }
}

int main() {
  int scores[4] = {70, 85, 90, 60};
  std::cout << "before: " << Sum(scores, 4) << "\n";
  AddBonus(scores, 4, 5);
  std::cout << "after:  " << Sum(scores, 4) << "\n";
  std::cout << "scores[0] = " << scores[0] << "\n";
  return 0;
}
```

```output
before: 305
after:  325
scores[0] = 75
```

That is also how `main` receives its command-line arguments: `argv` is the array and `argc` is its length.

`AddBonus` changed the caller's array. Since the function holds the address of the original elements, `scores[i] += bonus` writes straight into `main`'s array, exactly like writing through a pointer in Lesson 25. No copy was made, so there is nothing to copy back. The first parameter of `Sum` is `const int*`, which says "I will read through this pointer but never write through it". The compiler enforces that promise.

Inside a function the array's size is simply not available. This does not compile:

```cpp bad
#include <iterator>

int Count(const int* values) {
  return std::size(values);   // error: a pointer has no size
}
```

Older code sometimes uses `sizeof(values) / sizeof(values[0])` to get the element count. Inside a function that expression divides the size of a pointer (8 bytes on a typical 64-bit machine) by the size of an `int`, and gives the same wrong answer no matter how long the array is. The compiler may warn about it, but the code compiles. Always pass the size.

!!! warning "Common mistake: a function that scribbles on your array"
    Because the function works on the original elements, any stray write is permanent. This `Largest` returns the right answer but uses `values[0]` as scratch space:

    ```cpp
    #include <iostream>

    int Largest(int* values, int size) {
      for (int i = 1; i < size; ++i) {
        if (values[i] > values[0]) {
          values[0] = values[i];   // overwrites the caller's first element
        }
      }
      return values[0];
    }

    int main() {
      int data[3] = {3, 9, 4};
      std::cout << "largest = " << Largest(data, 3) << "\n";
      std::cout << "data[0] = " << data[0] << "\n";
      return 0;
    }
    ```

    ```output
    largest = 9
    data[0] = 9
    ```

    The caller's `3` is gone. Declaring the parameter `const int* values` turns the assignment into a compile error, so the mistake cannot reach a running program. If a function only reads an array, declare it `const`.

A function cannot hand back an array by returning it. If you return a pointer to an array that was declared inside the function, that array is destroyed when the function ends and the pointer dangles. The usual pattern is the one in the practice problems: the caller declares an array of the right size and passes it, with its size, for the function to fill in.

A `std::vector` can feed such a function: `v.data()` is a pointer to its first element and `v.size()` is the count. So `Sum(v.data(), static_cast<int>(v.size()))` works.

## Arrays versus `std::vector`

| | Array | `std::vector` |
| --- | --- | --- |
| Size | Fixed at compile time | Grows and shrinks while running |
| Knows its own size | No | Yes, `size()` |
| Bounds checking | None | `at(i)` throws `std::out_of_range` |
| Initial values | Garbage unless initialized | Zero-initialized when you give a size |
| Copy with `=` | Not allowed | Copies every element |
| Passed to a function | Decays to a pointer; you also pass the size | Copied when passed by value (the next lesson shows how to avoid the copy) |
| Memory layout | Contiguous | Contiguous |

In ordinary code, default to `std::vector`. Use an array when the size really is a small fixed constant known when you write the program, or when you must work with an interface that is built on a pointer and a count.

## Mistakes to watch for

**Off-by-one loops.** For an array of `n` elements the valid indices are `0` to `n - 1`. A loop written `for (int i = 0; i <= n; ++i)` reads or writes one element past the end on its final pass.

**Passing the wrong size.** A function trusts the count you give it. If the array holds 4 elements and you pass 5, the function will read or write element 4, which does not exist.

**Expecting a copy.** Passing an array to a function and then being surprised that the function changed it. The function works on the original.

**Reading before writing.** Using an element of an array that was never initialized. Write `= {}` when you want zeros.

**Assuming `=` copies an array.** It does not compile. Copy with a loop, or use a `std::vector`.

## Recap

- An **array** holds a fixed number of elements of one type in one contiguous block of memory. Declare it as `type name[size]`, where `size` is a compile-time constant.
- Indices run from `0` to `size - 1`. The compiler does not check them; going outside the array is undefined behavior.
- Elements are not initialized by default. `= {}` zeroes the whole array, and `{1, 2}` zero-fills the elements you leave out.
- An array does not store its length. `std::size(arr)` and range-based `for` only work where the array's declaration is visible.
- Arrays cannot be copied or assigned with `=`.
- Passing an array to a function **decays** it to a pointer to its first element. You must pass the size separately, and the function works on the caller's original elements.
- Use `const` on a parameter for an array the function only reads.
- `std::vector` adds the size, resizing, bounds-checked `at`, and copying that arrays lack. Prefer it unless you need a small fixed-size block or a pointer-and-count interface.
