---
summary: Build a grid whose size is known only at run time as an array of row pointers on the free store, free it in reverse order, and pass it to functions.
---

## Why a grid needs the free store

A tic-tac-toe board is 3 by 3 forever, so `int board[3][3]` is fine. A spreadsheet, an image, or a game map is different: its dimensions arrive while the program runs, from a file, from the user, or from an earlier calculation. The size of a stack array must be a compile-time constant, so this does not compile:

```cpp bad
int main() {
  int rows = 3;
  int cols = 4;
  int grid[rows][cols];   // error: rows and cols are not constants
  grid[0][0] = 1;
  return 0;
}
```

You already know how to get a run-time-sized *one-dimensional* array: `new int[n]`. This lesson stretches that idea to two dimensions. The free store contract gets harder, because one grid is now many separate allocations, and each of them has to be returned exactly once. (`std::vector<std::vector<int>>` does all of this behind your back. Seeing the raw version shows you what it costs and how the memory is laid out.)

## An array of row pointers

A grid is an array of rows, and each row is an array of `int`s. So build it in two levels: an outer array whose elements are *pointers*, each pointing to one row.

The outer array has elements of type `int*`, so `new int*[rows]` returns a pointer to its first element, which has type `int**`. A **pointer to a pointer** is an ordinary pointer whose target happens to be another pointer: an `int**` holds the address of an `int*`, and that `int*` holds the address of an `int`.

```cpp
int** grid = new int*[rows];    // 1. the array of row pointers
for (int r = 0; r < rows; ++r) {
  grid[r] = new int[cols];      // 2. one array of ints per row
}
```

For `rows = 3` and `cols = 4`, the free store now holds four separate blocks:

```text
  stack               free store

  grid ─────────►  ┌────────┐
  (int**)          │ grid[0]│──────►  ┌────┬────┬────┬────┐
                   ├────────┤         │    │    │    │    │   row 0
                   │ grid[1]│───┐     └────┴────┴────┴────┘
                   ├────────┤   │     ┌────┬────┬────┬────┐
                   │ grid[2]│─┐ └───► │    │    │    │    │   row 1
                   └────────┘ │       └────┴────┴────┴────┘
                   array of   │       ┌────┬────┬────┬────┐
                   3 int*     └─────► │    │    │    │    │   row 2
                                      └────┴────┴────┴────┘
```

Two things to notice. The grid costs `rows + 1` allocations, so it will need `rows + 1` deallocations. And the rows are not necessarily next to each other in memory, because each `new` is a separate request to the free store manager.

Indexing follows the arrows. In `grid[r][c]`, the first subscript `grid[r]` reads the `r`-th pointer out of the outer array, which gives you row `r`. The second subscript picks element `c` of that row. Written with explicit dereferences it is `*(*(grid + r) + c)`: two hops, one per level of the diagram.

```cpp
#include <iostream>

void Print(int** grid, int rows, int cols) {
  for (int r = 0; r < rows; ++r) {
    for (int c = 0; c < cols; ++c) {
      if (c > 0) {
        std::cout << ' ';
      }
      std::cout << grid[r][c];
    }
    std::cout << '\n';
  }
}

int main() {
  int rows = 3;
  int cols = 4;

  int** grid = new int*[rows];
  for (int r = 0; r < rows; ++r) {
    grid[r] = new int[cols];
    for (int c = 0; c < cols; ++c) {
      grid[r][c] = r * 10 + c;
    }
  }

  Print(grid, rows, cols);

  for (int r = 0; r < rows; ++r) {
    delete[] grid[r];
  }
  delete[] grid;
  return 0;
}
```

```output
0 1 2 3
10 11 12 13
20 21 22 23
```

Each cell holds `r * 10 + c`, so row 2, column 3 holds 23. Remember that `new int[cols]` leaves the ints **uninitialized**. This program is safe because it writes every cell before reading it. When you need a clean grid, write `new int[cols]()`: the empty parentheses set every element to zero.

## Freeing in reverse order

The last three lines of that program are the whole deallocation procedure: free every row, then free the outer array.

```cpp
for (int r = 0; r < rows; ++r) {
  delete[] grid[r];     // 1. each row, using the row pointers
}
delete[] grid;          // 2. then the array of row pointers itself
```

The order is forced. The outer array holds the **only** copy of each row's address. Free the outer array first and you have thrown away the addresses you need in order to free the rows. Allocation goes outside in; deallocation goes inside out.

This is the free store contract again, with more blocks to keep track of: return everything you borrowed, never touch it afterwards, and never return anything twice. A grid gives you three new ways to break it.

!!! warning "Common mistake: freeing only the outer array"
    ```cpp
    delete[] grid;   // the rows are still allocated, and nothing points to them
    ```
    The outer array is returned, but the `rows` row blocks are not. Their addresses were stored in the block you just freed, so they can never be freed now. That is a memory leak of `rows` blocks.

    ```text
      after `delete[] grid;` alone

      grid ─► (returned)          row 0: still allocated, nobody knows where
                                  row 1: still allocated, nobody knows where
                                  row 2: still allocated, nobody knows where
    ```

!!! warning "Common mistake: wrong order, wrong form, wrong bound"
    Freeing the outer array first and then looping over `grid[r]` reads pointers out of memory that has already been returned: use after free. Writing `delete grid[r]` instead of `delete[] grid[r]` uses the single-object form on an array, which is undefined behavior. And a free loop that runs to `r <= rows` reads one pointer past the end of the outer array and then deletes whatever garbage it finds there.

After the final `delete[]`, set `grid = nullptr;` if the pointer variable is going to stay in scope. A null pointer is safe to check; a pointer to freed memory is a trap.

## Rows of different lengths

Because every row is its own allocation, nothing forces the rows to have the same length. A grid whose rows differ in length is called a **jagged array**. A triangle is the classic example: row `r` holds `r + 1` values.

```cpp
#include <iostream>

int main() {
  int rows = 4;
  int** triangle = new int*[rows];
  for (int r = 0; r < rows; ++r) {
    triangle[r] = new int[r + 1];
    for (int c = 0; c <= r; ++c) {
      triangle[r][c] = c + 1;
    }
  }

  for (int r = 0; r < rows; ++r) {
    for (int c = 0; c <= r; ++c) {
      if (c > 0) {
        std::cout << ' ';
      }
      std::cout << triangle[r][c];
    }
    std::cout << '\n';
  }

  for (int r = 0; r < rows; ++r) {
    delete[] triangle[r];
  }
  delete[] triangle;
  return 0;
}
```

```output
1
1 2
1 2 3
1 2 3 4
```

Neither the outer array nor any row knows its own length. Here the rule "row `r` has `r + 1` elements" is what keeps the loops in bounds. When the lengths follow no rule, store them yourself, for example in a second array `int* lengths` with one entry per row, and pass it along with the grid. The freeing loop is the same for jagged and rectangular grids: one `delete[]` per row pointer, then one for the outer array. It never needs to know the row lengths.

## One block and index arithmetic

The row-pointer layout is not the only option. If every row has the same length, you can ask for a single block of `rows * cols` ints and do the two-dimensional addressing yourself:

```cpp
int* data = new int[rows * cols];
data[r * cols + c] = 7;           // the cell at row r, column c
```

The rows are stored one after another, a layout called **row-major order**:

```text
  rows = 2, cols = 3

  data ─► ┌───┬───┬───┬───┬───┬───┐
          │ 0 │ 1 │ 2 │ 3 │ 4 │ 5 │      index = r * cols + c
          └───┴───┴───┴───┴───┴───┘
           └── row 0 ──┘└── row 1 ──┘      (1, 2)  ->  1 * 3 + 2 = 5
```

To reach row `r`, skip `r` complete rows of `cols` ints each, then move `c` more. The multiplier is the **width** of a row (`cols`), never the number of rows.

```cpp
#include <iostream>

int main() {
  int rows = 2;
  int cols = 3;

  int* data = new int[rows * cols]();   // all zeros
  data[1 * cols + 2] = 7;               // row 1, column 2

  for (int i = 0; i < rows * cols; ++i) {
    if (i > 0) {
      std::cout << ' ';
    }
    std::cout << data[i];
  }
  std::cout << '\n';

  delete[] data;
  return 0;
}
```

```output
0 0 0 0 0 7
```

The 7 landed at index 5, the very last slot. There is exactly one allocation and exactly one `delete[]`. You cannot write `data[r][c]`, because `data` is an `int*` and `data[r]` is just an `int`. The trade-offs:

| | Array of row pointers | Single block |
| --- | --- | --- |
| Allocations | `rows + 1` | 1 |
| Element access | `grid[r][c]` | `data[r * cols + c]` |
| Rows of different lengths | Yes | No |
| Swap two rows | Swap two pointers | Copy every element |
| Memory | Each row contiguous | Whole grid contiguous |
| Cleanup | A loop, then one more `delete[]` | One `delete[]` |

!!! warning "Common mistake: r * rows + c"
    Multiplying by the wrong dimension passes every test on a square grid, because `rows == cols` there, and silently corrupts any other shape. On a 2-row, 3-column block, `r * rows + c` maps (1, 2) to index 4 instead of 5 and maps (1, 0) onto (0, 2). Always multiply the row number by `cols`.

## Passing grids to functions

A function that receives a grid needs to know where the cells are and how far each dimension runs. A pointer carries no size information, so the dimensions are always extra parameters. There are three common signatures, one per kind of grid:

| Grid you have | Parameter | Element access |
| --- | --- | --- |
| Array of row pointers | `int** grid, int rows, int cols` | `grid[r][c]` |
| Single block | `const int* data, int rows, int cols` | `data[r * cols + c]` |
| Stack array, width fixed | `const int grid[][3], int rows` | `grid[r][c]` |

```cpp
#include <iostream>

int SumPointers(int** grid, int rows, int cols) {
  int total = 0;
  for (int r = 0; r < rows; ++r) {
    for (int c = 0; c < cols; ++c) {
      total += grid[r][c];
    }
  }
  return total;
}

int SumBlock(const int* data, int rows, int cols) {
  int total = 0;
  for (int i = 0; i < rows * cols; ++i) {
    total += data[i];
  }
  return total;
}

int SumFixed(const int grid[][3], int rows) {
  int total = 0;
  for (int r = 0; r < rows; ++r) {
    for (int c = 0; c < 3; ++c) {
      total += grid[r][c];
    }
  }
  return total;
}

int main() {
  int** pointers = new int*[2];
  for (int r = 0; r < 2; ++r) {
    pointers[r] = new int[3];
    for (int c = 0; c < 3; ++c) {
      pointers[r][c] = r * 3 + c + 1;     // 1 2 3 / 4 5 6
    }
  }
  int block[6] = {1, 2, 3, 4, 5, 6};
  int fixed[2][3] = {{1, 2, 3}, {4, 5, 6}};

  std::cout << "row pointers: " << SumPointers(pointers, 2, 3) << '\n';
  std::cout << "single block: " << SumBlock(block, 2, 3) << '\n';
  std::cout << "stack array:  " << SumFixed(fixed, 2) << '\n';

  for (int r = 0; r < 2; ++r) {
    delete[] pointers[r];
  }
  delete[] pointers;
  return 0;
}
```

```output
row pointers: 21
single block: 21
stack array:  21
```

All three see the same six numbers. The third signature is the odd one out. A stack array `int fixed[2][3]` is *two arrays of three ints, stored back to back*. It contains no pointers at all. When passed to a function it becomes a pointer to its first row, of type `int (*)[3]`, and the `3` has to be part of the type so that `grid[r]` knows how far to jump. That is why the width is baked into the signature, and why a stack 2D array cannot be handed to a function that expects `int**`:

```cpp bad
void Show(int** grid, int r, int c);

int main() {
  int fixed[2][3] = {{1, 2, 3}, {4, 5, 6}};
  Show(fixed, 0, 0);   // error: no conversion from 'int[2][3]' to 'int**'
  return 0;
}
```

The compiler is protecting you. If the call were allowed, `grid[0]` would reinterpret the first few `int`s as an address.

### Who owns the grid?

Passing `int**` by value copies only the address of the outer array. The function can read and write every cell, and can even replace a row with `grid[r] = other`. It cannot change which outer array the caller's variable points to. Two rules follow:

- A function that **builds** a grid should return it (`int** MakeGrid(int rows, int cols)`), so the caller receives the pointer and becomes responsible for freeing it.
- A function that **frees** a grid through a by-value pointer cannot null the caller's variable, so the caller must not use that pointer afterwards. Note that a matching `FreeGrid(int** grid, int rows)` needs `rows` but not `cols`: there is one block per row.

!!! tip "Promise not to modify"
    If a function only reads a row-pointer grid, declare it `const int* const* grid`. The cells are `const` and so are the row pointers. A plain `int**` converts to this type automatically, so callers do not have to change anything.

## Mistakes to watch for

**Swapping rows and cols.** The outer array has `rows` entries and each row has `cols` entries. Writing `new int*[cols]` for the outer array works on square grids and corrupts memory on the rest.

**Off-by-one in a loop bound.** Both the allocation loop and the free loop must stop at `r < rows`. A bound of `r <= rows` writes or deletes one pointer past the end of the outer array.

**Leaving a row behind.** If any `new` in the allocation loop has no matching `delete[]` in the free loop, you leak that row. Allocate and free in matching loops, and read them side by side.

**Freeing a stack array.** `delete[] fixed;` on a stack array, or on a pointer into the middle of a block, returns memory that was never borrowed from the free store. That is the third clause of the contract, and it crashes.

**Using the grid after freeing it.** Freed blocks can be reused for the next allocation, so a stale `grid[r][c]` may read someone else's data without crashing. The next lesson introduces tools that report exactly this mistake.

## Recap

- A grid whose size is known only at run time is an **array of row pointers**: `int** grid = new int*[rows];` followed by `grid[r] = new int[cols];` for every row.
- `int**` is a pointer to a pointer. `grid[r][c]` follows two arrows: first to row `r`, then to cell `c` in that row.
- A `rows`-row grid is `rows + 1` allocations. Free it with one `delete[]` per row, then one `delete[]` for the outer array, in that order.
- Freeing only the outer array leaks every row. Freeing it first loses the row addresses.
- Because each row is a separate allocation, rows may have different lengths (a jagged array). Nothing records the lengths for you.
- A single `new int[rows * cols]` block uses row-major indexing `r * cols + c`: one allocation, one `delete[]`, no jagged rows, no `data[r][c]` syntax.
- Pass a grid together with its dimensions. Row-pointer grids take `int**`; flat blocks take `int*`; stack 2D arrays take a pointer to a fixed-width row, and cannot be passed as `int**`.
- A function that builds a grid should return it, and the caller frees it. A freeing function needs `rows`, not `cols`.
