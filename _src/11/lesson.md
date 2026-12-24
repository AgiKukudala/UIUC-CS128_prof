---
summary: A two-dimensional std::vector is a vector of vectors that models grids and tables; you declare it, reach cells with double subscripts, and visit them with nested loops.
---

## Why grids matter

A single vector is a line of values. Plenty of real data is a table instead: a seating chart with rows and seats, a spreadsheet, a game board, the pixels of an image, or the scores of every student on every assignment. You could store a 3-by-4 table in one vector of 12 numbers and compute positions yourself, but then every access turns into arithmetic that is easy to get wrong.

It is much clearer to say "row 2, column 3" directly. C++ has no separate grid type for this. Instead, you build one out of what you already know: a vector whose elements are themselves vectors. Everything from the previous lesson (`size()`, `push_back`, indexing, copying) applies, once to the outer vector and once to each inner one.

## A vector of vectors

The type `std::vector<std::vector<int>>` means "a vector whose elements are `std::vector<int>`s". Each inner vector is one **row**, and the position of a value inside its row is its **column**.

```text
                col 0  col 1  col 2
  grid[0]  -->  [  1      2      3  ]      row 0
  grid[1]  -->  [  4      5      6  ]      row 1
  grid[2]  -->  [  7      8      9  ]      row 2
```

The outer vector has three elements (`grid.size()` is 3), and each of those elements is a vector of three `int`s. A grid made this way is often called **two-dimensional**, because you need two indices to name one value.

Two things follow directly from "a vector of vectors":

- Each row is a separate vector with its own size. The rows do not have to be the same length.
- You can create the rows in several different ways, which the next section covers.

## Declaring a grid

Include `<vector>`, then pick the declaration that matches what you know in advance.

**Size and starting value are known.** Give the outer constructor a row count and one row to copy:

```cpp
std::vector<std::vector<int>> filled(3, std::vector<int>(4, 0));
```

The inner `std::vector<int>(4, 0)` is a row of four zeros. The outer constructor makes three copies of it, so `filled` is a grid of 3 rows and 4 columns, all zeros.

**Only the number of rows is known.** Declare that many rows, then assign each one:

```cpp
std::vector<std::vector<int>> rows(2);       // two rows, both empty
rows[0] = std::vector<int>{1};
rows[1] = std::vector<int>{2, 3};            // rows can differ in length
```

**Nothing is known yet.** Start with an empty grid and `push_back` one row at a time, which is how you handle data that arrives from the user:

```cpp
std::vector<std::vector<int>> grown;
grown.push_back(std::vector<int>{4, 5, 6});
grown.push_back(std::vector<int>{7});
```

**All the values are known.** Write the rows as nested braces:

```cpp
std::vector<std::vector<int>> literal = {{1, 2, 3}, {4, 5, 6}};
```

Putting the four together shows what each one creates:

```cpp
#include <iostream>
#include <vector>

int main() {
  std::vector<std::vector<int>> filled(3, std::vector<int>(4, 0));
  std::vector<std::vector<int>> rows(2);
  rows[0] = std::vector<int>{1};
  rows[1] = std::vector<int>{2, 3};
  std::vector<std::vector<int>> grown;
  grown.push_back(std::vector<int>{4, 5, 6});
  grown.push_back(std::vector<int>{7});
  std::vector<std::vector<int>> literal = {{1, 2, 3}, {4, 5, 6}};

  std::cout << filled.size() << " " << filled[0].size() << "\n";
  std::cout << rows.size() << " " << rows[0].size() << " " << rows[1].size() << "\n";
  std::cout << grown.size() << " " << grown[1].size() << "\n";
  std::cout << literal.size() << " " << literal[1][2] << "\n";
  return 0;
}
```

```output
3 4
2 1 2
2 1
2 6
```

!!! warning "Common mistake: a size of 3 does not mean 3 by anything"
    `std::vector<std::vector<int>> grid(3);` creates three rows, but every one of them is **empty**. Writing `grid[0][0] = 1;` then reaches past the end of an empty vector, which is undefined behavior. Either give the inner size too, as in `grid(3, std::vector<int>(4))`, or build each row with `push_back` or assignment before you index into it.

## Accessing elements

Subscripting twice reaches a single value. In `grid[row][col]`, the first subscript picks a row, and the second picks a position inside that row. The expression `grid[row]` on its own is a whole `std::vector<int>`.

- The number of rows is `grid.size()`. Valid row indices are `0` through `grid.size() - 1`.
- The number of columns **in a given row** is `grid[row].size()`. Valid column indices for that row are `0` through `grid[row].size() - 1`.

```cpp
#include <iostream>
#include <vector>

int main() {
  std::vector<std::vector<int>> grid = {{1, 2, 3}, {4, 5, 6}, {7, 8, 9}};

  std::cout << grid[1][2] << "\n";   // row 1, column 2
  grid[0][0] = 10;                   // write one cell
  std::cout << grid[0][0] << "\n";

  std::vector<int> middle = grid[1]; // a copy of the whole row
  middle[0] = 99;                    // changes the copy only
  std::cout << grid[1][0] << " " << middle[0] << "\n";
  return 0;
}
```

```output
6
10
4 99
```

Read the first line as "row 1 is `{4, 5, 6}`, and its index 2 is 6". The last two lines show that `middle` is a copy, exactly as when you copy any vector, so changing it leaves `grid` alone.

Name your two indices `row` and `col` rather than `i` and `j`. Swapping them is the most common 2-D bug, and descriptive names make `grid[col][row]` look wrong at a glance. Declare both as `size_t`, for the same reasons as in the previous lesson.

## Visiting every element

To visit every cell, nest one loop inside another. The outer loop walks the rows. The inner loop walks the columns of the current row, so its limit is `grid[row].size()`.

```cpp
#include <iostream>
#include <vector>

int main() {
  std::vector<std::vector<int>> grid(3, std::vector<int>(4, 0));
  for (size_t row = 0; row < grid.size(); ++row) {
    for (size_t col = 0; col < grid[row].size(); ++col) {
      grid[row][col] = (row + col) % 2;   // alternate 0 and 1 like a checkerboard
    }
  }

  for (size_t row = 0; row < grid.size(); ++row) {
    for (size_t col = 0; col < grid[row].size(); ++col) {
      if (col > 0) {
        std::cout << " ";
      }
      std::cout << grid[row][col];
    }
    std::cout << "\n";
  }
  return 0;
}
```

```output
0 1 0 1
1 0 1 0
0 1 0 1
```

This order, finishing one whole row before starting the next, is **row-major order**, the same order you read a page of text. The first nested loop writes every cell and the second prints them. Like `std::cout << vector`, there is no shortcut for printing a whole grid, so a print function with nested loops is a common helper.

Sometimes you need **column-major order** instead: all of column 0, then all of column 1, and so on. Then the outer loop runs over columns and the inner loop over rows. The column count comes from a row, so make sure the grid has at least one row first.

```cpp
#include <iostream>
#include <vector>

int main() {
  std::vector<std::vector<int>> scores = {{80, 90, 70}, {60, 100, 95}};

  for (size_t row = 0; row < scores.size(); ++row) {
    int total = 0;
    for (size_t col = 0; col < scores[row].size(); ++col) {
      total += scores[row][col];
    }
    std::cout << "row " << row << ": " << total << "\n";
  }

  if (!scores.empty()) {
    for (size_t col = 0; col < scores[0].size(); ++col) {
      int total = 0;
      for (size_t row = 0; row < scores.size(); ++row) {
        total += scores[row][col];
      }
      std::cout << "col " << col << ": " << total << "\n";
    }
  }
  return 0;
}
```

```output
row 0: 240
row 1: 255
col 0: 140
col 1: 190
col 2: 165
```

When you only need to read values, nested range-based `for` loops are shorter:

```cpp
int count = 0;
for (std::vector<int> row : scores) {
  for (int value : row) {
    if (value >= 90) {
      count += 1;
    }
  }
}
```

Here `row` is a copy of each row in turn, so assigning to `row` or `value` does not change `scores`. Use index loops whenever you need to write to the grid or need the row and column numbers.

## Rows of different lengths

Because each row is its own vector, a grid can be **ragged**: its rows have different sizes. Triangles, lists of groups, and the contents of lines of text all fit this shape. Build one by creating each row separately and adding it to the grid:

```cpp
#include <iostream>
#include <vector>

int main() {
  std::vector<std::vector<int>> steps;
  for (int length = 1; length <= 4; ++length) {
    std::vector<int> row;
    for (int value = 1; value <= length; ++value) {
      row.push_back(value);
    }
    steps.push_back(row);
  }

  for (size_t row = 0; row < steps.size(); ++row) {
    for (size_t col = 0; col < steps[row].size(); ++col) {
      if (col > 0) {
        std::cout << " ";
      }
      std::cout << steps[row][col];
    }
    std::cout << "\n";
  }
  return 0;
}
```

```output
1
1 2
1 2 3
1 2 3 4
```

`push_back(row)` stores a copy of the finished row, so reusing the name `row` on the next trip through the outer loop is safe: that `row` is a brand-new vector each time. Every inner loop uses `steps[row].size()`, so each row is visited to exactly its own length.

!!! warning "Common mistake: assuming every row is as long as the first"
    If you write the inner loop limit as `grid[0].size()`, the loop is correct only for rectangular grids. On a ragged grid it reads past the end of any shorter row. It also reads `grid[0]` on a grid with no rows at all. Use `grid[row].size()` unless the problem promises a rectangle, and test `grid.empty()` before you touch `grid[0]`.

## Staying in bounds near the edges

Many grid tasks look at a cell's neighbors: the cell above, below, left, and right. At an edge, one of those neighbors does not exist. Check the bounds **before** you index.

The unsigned index makes the top and left edges tricky. If `row` is `0`, then `row - 1` does not become `-1`; it wraps around to an enormous number. So test `row > 0` first, and write the other direction as `row + 1 < grid.size()`, which never subtracts.

```cpp
#include <iostream>
#include <vector>

int CountNeighbors(std::vector<std::vector<int>> grid, size_t row, size_t col, int target) {
  int count = 0;
  if (row > 0 && grid[row - 1][col] == target) {
    ++count;
  }
  if (row + 1 < grid.size() && grid[row + 1][col] == target) {
    ++count;
  }
  if (col > 0 && grid[row][col - 1] == target) {
    ++count;
  }
  if (col + 1 < grid[row].size() && grid[row][col + 1] == target) {
    ++count;
  }
  return count;
}

int main() {
  std::vector<std::vector<int>> grid = {{1, 0, 1}, {1, 1, 0}, {0, 1, 1}};
  std::cout << CountNeighbors(grid, 1, 1, 1) << " ";
  std::cout << CountNeighbors(grid, 0, 0, 1) << " ";
  std::cout << CountNeighbors(grid, 2, 2, 1) << "\n";
  return 0;
}
```

```output
2 1 1
```

The center cell has all four neighbors, and two of them (below and left) equal 1. The corner `(0, 0)` has only two neighbors, below and to the right, and just the one below equals 1. The corner `(2, 2)` has its upper and left neighbors, and only the left one equals 1. In each `&&`, the bounds test comes first, so when it fails the indexing on its right-hand side never runs. This function assumes a rectangular grid.

## Mistakes to watch for

**Indexing a row that is empty or missing.** `std::vector<std::vector<int>> grid(3);` has three empty rows, and a default-constructed grid has no rows. Create a row (by `push_back`, assignment, or a sized declaration) before using `grid[row][col]`. Likewise, `grid[2].push_back(5)` needs a row 2 to already exist.

**Swapping the row and column indices.** `grid[col][row]` compiles and may even appear to work on a square grid. On a 3-by-5 grid it indexes out of range. Use the names `row` and `col`, and say the dimensions in words: rows come first.

**Using the wrong size as a loop limit.** Rows are counted by `grid.size()`. Columns are counted by `grid[row].size()`, and the number of columns can differ from row to row.

**Expecting changes to a copy to reach the grid.** A row taken as `std::vector<int> r = grid[0];`, a range-based loop variable, and a grid passed by value to a function are all copies. Write through `grid[row][col]` when you mean to modify the grid, and return a new grid from a function when it needs to hand back a changed one.

**Subtracting from an unsigned index.** `grid[row - 1]` on row 0 is an out-of-range access. Test `row > 0` first.

## Recap

- A two-dimensional vector is a **vector of vectors**: `std::vector<std::vector<int>>`. Each element of the outer vector is a row.
- Declare one with `(rows, std::vector<T>(cols, value))` for a filled rectangle, `(rows)` for empty rows to fill in, no arguments plus `push_back(row)` to grow it, or nested braces for known values. `grid(3)` gives three **empty** rows.
- `grid[row]` is one row (a vector); `grid[row][col]` is one value. `grid.size()` is the number of rows and `grid[row].size()` is the number of columns in that row.
- Visit every cell with an outer loop over rows and an inner loop to `grid[row].size()`. Row-major order loops rows outside; column-major order loops columns outside.
- Rows may have different lengths (a ragged grid). Use each row's own `size()`, and check `grid.empty()` before reading `grid[0]`.
- Index with `size_t` and name the indices `row` and `col`. Check `row > 0` before `row - 1`, and write the other edge as `row + 1 < grid.size()`.
- Copies of rows or grids are independent of the original. Assign through `grid[row][col]` to change the grid itself.
