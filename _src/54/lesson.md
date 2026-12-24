---
summary: Catch undefined behavior with UBSan, find leaks with ASan's leak checker and Valgrind, read Valgrind's report, and choose the right memory tool for each kind of bug.
---

## What ASan does not see

AddressSanitizer checks every memory access and stops at the first illegal one. Two kinds of bugs slip past it. Some undefined behavior is not a memory access at all: adding 1 to the largest `int`, shifting by too many bits, dividing by zero. And a **memory leak** is not an access either. The program does nothing illegal while it runs; it just never gives a block back.

This lesson adds three more tools to the kit. **UndefinedBehaviorSanitizer** catches the non-memory kinds of undefined behavior. **Leak checking** finds blocks that are still allocated when the program exits. **Valgrind** is a separate tool that does the work of several sanitizers without recompiling your program. You also learn how to choose among them.

## UndefinedBehaviorSanitizer

**UndefinedBehaviorSanitizer**, or **UBSan**, is another compiler feature. You turn it on with `-fsanitize=undefined`, and the compiler adds checks for operations that the language says have no defined result. The ones you are most likely to hit:

| Mistake | What UBSan prints |
| --- | --- |
| Signed integer overflow | `signed integer overflow: 2147483647 + 1 cannot be represented in type 'int'` |
| Reading or writing through a null pointer | `load of null pointer of type 'int'` |
| Index past the end of an array whose size the compiler knows | `index 4 out of bounds for type 'int[4]'` |
| Shift by too many bits | `shift exponent 40 is too large for 32-bit type 'int'` |
| Division by zero | `division by zero` |
| Reaching the end of a non-`void` function without returning | `execution reached the end of a non-void function` |

A UBSan report is a single line, `file:line:column: runtime error: message`, and unlike ASan it **keeps running** by default. That makes it easy to miss in a program that prints a lot, so read the whole terminal output. Add `-fno-sanitize-recover=undefined` to make the first report stop the program with a nonzero exit status.

```cpp
#include <climits>
#include <iostream>

int main() {
  int big = INT_MAX;
  int next = big + 1;
  std::cout << next << "\n";
  return 0;
}
```

```text
ub_ovf.cc:6:18: runtime error: signed integer overflow: 2147483647 + 1 cannot be represented in type 'int'
```

The report points at line 6, column 18, which is the `+`. Without the sanitizer this program usually prints a large negative number, but the language does not promise that, and an optimizing compiler may do something else entirely.

A null dereference shows both tools working together. Compile with both sanitizers by listing them with a comma:

```console
$ clang++ -std=c++20 -g -fsanitize=address,undefined -fno-omit-frame-pointer main.cc -o main
```

```cpp
#include <iostream>

int main() {
  int* p = nullptr;
  std::cout << *p << "\n";
  return 0;
}
```

```text
ub_null.cc:5:16: runtime error: load of null pointer of type 'int'
AddressSanitizer:DEADLYSIGNAL
==81381==ERROR: AddressSanitizer: SEGV on unknown address 0x000000000000 (pc 0x000104b48998 ...)
==81381==The signal is caused by a READ memory access.
==81381==Hint: address points to the zero page.
    #0 0x000104b48998 in main ub_null.cc:5
```

UBSan names the exact expression first. Then the program really does crash, and ASan reports the segmentation fault. "Unknown address 0x000000000000" and "zero page" are how you recognize a null pointer.

UBSan and ASan overlap but do not replace each other. `grid[4]` on a stack array `int grid[4]` is flagged by UBSan, because the array's size is visible to the compiler. `scores[5]` on a `new int[5]` accessed through an `int*` is not, because the compiler cannot see the block's size. ASan knows the size, since it hands out the block, so it catches that one.

## Finding leaks

A **leak**, in the language of the tools, is a block that is still allocated when the program exits and that nothing points to any more. The first clause of the contract (return what you borrow) is the one that is broken.

On Linux, ASan includes a leak checker called **LeakSanitizer**. It needs no extra flag: build with `-fsanitize=address`, run the program, and when the program exits normally the leak report appears after its output. Here is a grid whose cleanup frees only the outer array:

```cpp
int main() {
  int** grid = new int*[3];
  for (int r = 0; r < 3; ++r) {
    grid[r] = new int[4]();
  }
  delete[] grid;
  return 0;
}
```

```text
==4903==ERROR: LeakSanitizer: detected memory leaks

Direct leak of 48 byte(s) in 3 object(s) allocated from:
    #0 0x4f1c3d in operator new[](unsigned long)
    #1 0x5026a1 in main leak.cc:4

SUMMARY: AddressSanitizer: 48 byte(s) leaked in 3 allocation(s).
```

Read the numbers. Three objects of 16 bytes each is three `new int[4]`, the rows. The trace says they were allocated by `main` at line 4, which is the line inside the loop. The report tells you **where the leaked block was allocated, not where the missing `delete` should go**. To find that, ask who owned the block last. The rows were owned by the outer array, so whatever frees the outer array has to free the rows first.

If the whole grid had been abandoned, with no `delete[]` at all, the report would list two kinds of leak:

```text
Direct leak of 24 byte(s) in 1 object(s) allocated from:
    #0 0x4f1c3d in operator new[](unsigned long)
    #1 0x5026a1 in main leak.cc:2

Indirect leak of 48 byte(s) in 3 object(s) allocated from:
    #0 0x4f1c3d in operator new[](unsigned long)
    #1 0x5026a1 in main leak.cc:4

SUMMARY: AddressSanitizer: 72 byte(s) leaked in 4 allocation(s).
```

A **direct leak** is a lost block that no other lost block points to. An **indirect leak** is lost only because the block that pointed to it was lost: the rows are reachable from the lost outer array, but the outer array is itself unreachable. Fix direct leaks first. Freeing a direct leak properly, with its own cleanup, usually removes its indirect leaks too.

!!! note "No leak checking on some platforms"
    On some systems, including Apple-silicon Macs, `-fsanitize=address` runs but refuses to look for leaks: setting `ASAN_OPTIONS=detect_leaks=1` prints `detect_leaks is not supported on this platform`. On a Mac you can run `leaks --atExit -- ./main` instead, or use a Linux machine.

The usual causes of leaks are worth knowing, because each one suggests where to look:

- **A `delete[]` that was never written.** Easy to find: the trace names the `new`.
- **A pointer overwritten while it still owned a block.** `buf = new int[n];` run twice in a row leaks the first block.
- **An early `return` between a `new` and its `delete`.** The normal path is correct; the exit you forgot is not.
- **Partial cleanup of a nested structure.** Freeing the outer array and not the rows, as above, or stopping a loop one row early.

## Valgrind

**Valgrind** is a different kind of tool. You do not recompile with a special flag. Valgrind runs your finished program on a simulated processor and checks every memory operation at the machine-code level. Its default tool, **Memcheck**, reports invalid reads and writes, bad frees, uses of uninitialized values, and leaks.

You still want line numbers, so compile with debugging information. The course uses `-gdwarf-4` instead of plain `-g`: recent versions of clang produce a newer debug-information format by default, and some Valgrind versions cannot read it. Then run the program under Valgrind with two options:

```console
$ clang++ -std=c++20 -gdwarf-4 main.cc -o main
$ valgrind --leak-check=full --track-origins=yes ./main
```

- `--leak-check=full` lists every leaked block with the stack trace that allocated it. Without it you get only a count.
- `--track-origins=yes` makes the report for an uninitialized value say where the value came from.

Do not run Valgrind on a program built with `-fsanitize=address`; the two tools interfere. Valgrind makes your program run ten to fifty times slower. It is available on Linux; it does not run on Apple-silicon Macs.

## Reading Valgrind's report

Every line of Valgrind's output starts with `==process-id==`. An **error record** has a headline, then the stack of the bad action (`at` is the innermost frame, `by` the callers), then a description of the address relative to a block, then the stacks for that block. Addresses, process ids, and the library line numbers in `vg_replace_malloc.c` differ from machine to machine; the lines to read are the ones with your file names. Here is the off-by-one loop from the last lesson:

```text
==4821== Invalid write of size 4
==4821==    at 0x109243: main (over.cc:6)
==4821==  Address 0x4dd5054 is 0 bytes after a block of size 20 alloc'd
==4821==    at 0x484A2F3: operator new[](unsigned long) (vg_replace_malloc.c:640)
==4821==    by 0x10919E: main (over.cc:4)
```

It carries the same information as ASan's report: a write of 4 bytes by line 6, landing exactly after a 20-byte block that line 4 allocated. A use after free looks similar, but the address line says the block was freed and adds a third stack:

```text
==4830== Invalid read of size 4
==4830==    at 0x1091E5: main (uaf.cc:6)
==4830==  Address 0x4dd5040 is 0 bytes inside a block of size 4 free'd
==4830==    at 0x484B8E4: operator delete(void*, unsigned long) (vg_replace_malloc.c:...)
==4830==    by 0x1091DC: main (uaf.cc:5)
==4830==  Block was alloc'd at
==4830==    at 0x4849013: operator new(unsigned long) (vg_replace_malloc.c:...)
==4830==    by 0x1091C2: main (uaf.cc:4)
```

The headlines you will see:

| Headline | Meaning |
| --- | --- |
| `Invalid read of size N` / `Invalid write of size N` | An access outside any live block. The `Address` line says whether it was after a block (overflow) or inside a freed block (use after free). |
| `Invalid free() / delete / delete[] / realloc()` | A double free, or a free of an address that is not a block. |
| `Mismatched free() / delete / delete []` | The block came from `new[]` and was released with `delete`, or the reverse. |
| `Conditional jump or move depends on uninitialised value(s)` | An uninitialized value was used in a decision. With `--track-origins=yes`, a following line says `Uninitialised value was created by a heap allocation` and shows where. |

At exit, Valgrind prints a heap summary and, with `--leak-check=full`, one record for every leak. Here is the grid that was abandoned completely:

```text
==5120== HEAP SUMMARY:
==5120==     in use at exit: 72 bytes in 4 blocks
==5120==
==5120== 72 (24 direct, 48 indirect) bytes in 1 blocks are definitely lost in loss record 2 of 2
==5120==    at 0x484A2F3: operator new[](unsigned long) (vg_replace_malloc.c:640)
==5120==    by 0x10919E: main (leak.cc:2)
==5120==
==5120== LEAK SUMMARY:
==5120==    definitely lost: 24 bytes in 1 blocks
==5120==    indirectly lost: 48 bytes in 3 blocks
==5120==      possibly lost: 0 bytes in 0 blocks
==5120==    still reachable: 0 bytes in 0 blocks
==5120==         suppressed: 0 bytes in 0 blocks
```

The four categories in the `LEAK SUMMARY` are the vocabulary of leak hunting:

| Category | Meaning | What to do |
| --- | --- | --- |
| **definitely lost** | No pointer to the block exists anywhere. | A real leak. Fix first. |
| **indirectly lost** | Reachable only from a definitely lost block (the rows of the lost grid). | Goes away when you free the owner properly. |
| **possibly lost** | Only a pointer into the middle of the block exists, for example a pointer that was advanced past the start. | Usually a bug as well. |
| **still reachable** | A pointer still exists at exit (for instance, in a global variable), but the block was never freed. | Usually harmless, but untidy. |

The record `72 (24 direct, 48 indirect) bytes in 1 blocks` matches LeakSanitizer's picture: one direct block of 24 bytes and three indirect blocks of 16. The totals can include a block or two from the C++ runtime on your machine.

## Choosing a tool

No tool finds everything, so match the tool to the bug:

| Problem | ASan | UBSan | Valgrind |
| --- | --- | --- | --- |
| Out of bounds on the free store | Yes | No | Yes |
| Out of bounds on a stack array | Yes | Yes, if the size is visible | No |
| Use after free | Yes | No | Yes |
| Double free, bad free | Yes | No | Yes |
| `new[]` released with `delete` | Yes (default on Linux) | No | Yes |
| Signed overflow, bad shift, division by zero | No | Yes | No |
| Use of an uninitialized value | No | No | Yes |
| Leaks | Yes, on Linux | No | Yes |
| Needs recompiling | Yes | Yes | No (but add `-gdwarf-4`) |
| Slowdown | About 2x | Small | 10x to 50x |

A good default routine:

1. Build everything with `-g -fsanitize=address,undefined` and run your tests.
2. Fix the **first** report only, rebuild, and run again. Later reports may be consequences of the first.
3. When the run is clean, look at the leak report at exit. Fix direct leaks before indirect ones.
4. If you suspect an uninitialized value, or ASan is not available, run the plain build under Valgrind.

## Pairing every new with a delete

Tools find leaks after you write them. A few habits stop you writing them:

- **Write the `delete` when you write the `new`.** If a function allocates a scratch buffer, put the matching `delete[]` in the same function right away, then fill in the code between.
- **Check every exit.** An early `return` between the `new` and the `delete` skips the cleanup. Either do the early checks before you allocate, or release before returning:

```cpp
// Leaks on the early return.
int FirstBelow(const int* values, int n, int limit) {
  int* copy = new int[n];
  for (int i = 0; i < n; ++i) {
    copy[i] = values[i];
  }
  for (int i = 0; i < n; ++i) {
    if (copy[i] < limit) {
      return copy[i];        // copy is never freed on this path
    }
  }
  delete[] copy;
  return -1;
}
```

```cpp
// One exit, one delete[].
int FirstBelow(const int* values, int n, int limit) {
  int* copy = new int[n];
  for (int i = 0; i < n; ++i) {
    copy[i] = values[i];
  }
  int answer = -1;
  for (int i = 0; i < n; ++i) {
    if (copy[i] < limit) {
      answer = copy[i];
      break;
    }
  }
  delete[] copy;
  return answer;
}
```

- **Release before you overwrite.** Before `buf = new int[n];`, free the block `buf` currently points to. `delete[] nullptr` is safe, so initialize pointers to `nullptr`.
- **Free nested structures inside out.** The loop that frees the rows must match the loop that allocated them, and the outer array goes last.
- **Verify, do not assume.** A clean run under the sanitizers, with tests that exercise every path including the early exits, is the evidence that every `new` has its `delete`.

!!! warning "Common mistake: fixing the report by silencing it"
    Setting `ASAN_OPTIONS=detect_leaks=0`, deleting a failing test, or enlarging an array until the overflow lands inside it makes the report go away and leaves the bug in place. The fix has to change the mistake the report describes.

## Recap

- **UBSan** (`-fsanitize=undefined`) catches undefined behavior that is not a memory access: signed overflow, bad shifts, division by zero, null dereference, and out-of-range indexes on arrays whose size the compiler knows. It prints `file:line:column: runtime error: ...` and keeps going unless you add `-fno-sanitize-recover=undefined`.
- Combine tools with `-fsanitize=address,undefined`.
- A **leak** is a block still allocated at exit with no pointer to it. ASan's leak checker reports **direct** and **indirect** leaks with the stack trace of the allocation, which shows where the block came from, not where the `delete` is missing.
- **Valgrind** (Memcheck) checks an ordinary build. Compile with `-gdwarf-4` and run `valgrind --leak-check=full --track-origins=yes ./main`.
- A Valgrind error record has a headline, the stack of the bad action, an `Address` line relative to a block, and the stacks of the free and allocation.
- Leak categories: **definitely lost** (fix first), **indirectly lost** (follows from its owner), **possibly lost**, and **still reachable**.
- Match the tool to the bug: ASan for free store and stack memory errors, UBSan for undefined arithmetic and null, Valgrind for uninitialized values and for builds you cannot recompile.
- Write each `delete` with its `new`, check every exit path, release before overwriting, and free nested structures inside out. Then confirm with a clean sanitizer run.
