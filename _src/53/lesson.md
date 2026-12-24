---
summary: Use AddressSanitizer to catch out-of-bounds accesses, use after free, and bad frees at run time, and read its report to find and fix the line at fault.
---

## Why memory bugs hide

Here is a program with a bug in it:

```cpp
#include <iostream>

int main() {
  int* scores = new int[5];
  for (int i = 0; i <= 5; ++i) {   // runs six times: writes scores[5]
    scores[i] = i * 10;
  }
  std::cout << scores[2] << "\n";
  delete[] scores;
  return 0;
}
```

The array has five elements, indexes 0 to 4, and the loop writes index 5. That is **undefined behavior**: the language promises nothing about what happens. On most machines this program prints `20` and exits normally. The write lands in a few bytes that the free store manager had set aside as padding, nothing else notices, and the bug sits there until a different input, a different compiler, or a later edit makes the same mistake corrupt something that matters, usually far away from the line that caused it.

Reading code carefully finds some of these bugs. Tests find some more, but only when the bug visibly changes the output, and memory bugs often do not. What you need is a tool that **checks every memory access while the program runs** and stops at the first illegal one. This lesson introduces the one the course uses first, AddressSanitizer, and teaches you to read what it prints.

## The errors worth knowing

Almost every memory bug you will write in this course is one of the following. The right-hand column is the label AddressSanitizer prints; it says "heap" for what this course calls the free store.

| Mistake | Example | ASan label |
| --- | --- | --- |
| Read or write past either end of a free store array | `scores[5]` on `new int[5]` | `heap-buffer-overflow` |
| The same on a stack array | `grid[4]` on `int grid[4]` | `stack-buffer-overflow` |
| Use after free | `delete p;` then `*p` | `heap-use-after-free` |
| Free the same block twice | `delete p;` twice | `double-free` |
| Free something that was never allocated, or the middle of a block | `delete &local;` | `bad-free` (the message says "attempting free on address which was not malloc()-ed") |
| Free with the wrong form | `new int[5]` then `delete` | `alloc-dealloc-mismatch` |
| Never free | no `delete[]` at all | a leak report at exit (next lesson) |

The middle rows are the second and third clauses of the free store contract, now with names. All of them are undefined behavior, so none of them has to crash.

## Building with AddressSanitizer

**AddressSanitizer**, usually called **ASan**, is a feature of the compiler. When you ask for it, the compiler adds a check in front of every load and store in your program, and links in a runtime library that replaces `new` and `delete`. You turn it on with a flag:

```console
$ clang++ -std=c++20 -g -fsanitize=address -fno-omit-frame-pointer main.cc -o main
$ ./main
```

- `-fsanitize=address` is the switch itself. It has to be on when you compile **and** when you link, which a single command like the one above does for you.
- `-g` stores file names and line numbers in the executable. Without it the report still appears, but it shows addresses instead of your source lines.
- `-fno-omit-frame-pointer` keeps the stack traces in the report complete.
- Leave optimization off while debugging. The default level, `-O0`, is what you want.

You run the program exactly as before. If nothing is wrong, nothing extra is printed.

ASan finds bugs with two tricks. First, every block it hands out is surrounded by **red zones**, strips of poisoned bytes that no legal access may touch. Second, when you free a block, ASan poisons the whole thing and keeps it out of circulation for a while instead of reusing it right away.

```text
  new int[5]   (20 bytes)

  ┌─────────────┬──────────────────────────┬─────────────┐
  │  red zone   │   5 ints you may use     │  red zone   │
  │  (poisoned) │   scores[0] .. scores[4] │  (poisoned) │
  └─────────────┴──────────────────────────┴─────────────┘
                                             ▲
                       scores[5] lands here: ASan stops the program
```

Every check asks one question: "are the bytes I am about to touch poisoned?" If so, the program stops and prints a report. A stale pointer into a freed block lands on poison, so use after free is caught too, for as long as the block is quarantined.

ASan is a development tool. It makes programs roughly two to three times slower and larger, and it stops at the first error it sees, so you fix one problem, rebuild, and run again.

## Anatomy of an ASan report

Build the program from the start of this lesson with ASan and run it, and you get a report like this (the long table of "shadow bytes" that follows has been cut):

```text
==81086==ERROR: AddressSanitizer: heap-buffer-overflow on address 0x603000000fb4 at pc 0x00010477c944 bp 0x00016b681af0 sp 0x00016b681ae8
WRITE of size 4 at 0x603000000fb4 thread T0
    #0 0x00010477c940 in main over.cc:6
    #1 0x000182530d78 in start

0x603000000fb4 is located 0 bytes after 20-byte region [0x603000000fa0,0x603000000fb4)
allocated by thread T0 here:
    #0 0x000105008268 in operator new[](unsigned long)
    #1 0x00010477c8b4 in main over.cc:4

SUMMARY: AddressSanitizer: heap-buffer-overflow over.cc:6 in main
```

The addresses and process number change from run to run, and frames that belong to the system or to ASan's runtime look different on different platforms (a Linux report also adds a column number after each line number, as in `over.cc:6:15`). The structure is always the same:

| Part | What it tells you |
| --- | --- |
| `ERROR: AddressSanitizer: heap-buffer-overflow` | The **kind** of mistake. Look this up first. |
| `WRITE of size 4` | Whether the bad access was a read or a write, and how many bytes it touched. Size 4 is an `int`. |
| `#0 ... in main over.cc:6` | The **stack trace** of the bad access. `#0` is the innermost frame. Find the first frame that names one of your files; that line performed the access. |
| `0 bytes after 20-byte region` | Which block was involved and where the access landed relative to it. `0 bytes after` means exactly one element past the end. |
| `allocated by ... over.cc:4` | The stack trace of the `new` that created the block. This tells you who owns the block and how big it was meant to be. |
| `SUMMARY` | The kind and the location again, on one line. |

Reading this report: line 6 wrote four bytes immediately after a 20-byte block that line 4 allocated. Twenty bytes is five ints, so the write was to `scores[5]`, one past the end. The fix is the loop bound.

A relative position other than "0 bytes after" is also informative. "4 bytes after" means one element beyond the end (index 6 here). "4 bytes before" means index -1. "Inside of" a freed block means a stale pointer.

## The errors ASan reports

Each of these programs is small enough to read in a glance, but the reports are the same shape as the ones you will get from a large program.

### Out of bounds on the stack

```cpp
#include <iostream>

int main() {
  int grid[4] = {1, 2, 3, 4};
  int total = 0;
  for (int i = 0; i <= 4; ++i) {
    total += grid[i];
  }
  std::cout << total << "\n";
  return 0;
}
```

```text
==81121==ERROR: AddressSanitizer: stack-buffer-overflow on address 0x00016bcf9a90 at pc ...
READ of size 4 at 0x00016bcf9a90 thread T0
    #0 0x000104104a2c in main stk.cc:7
Address 0x00016bcf9a90 is located in stack of thread T0 at offset 48 in frame
  This frame has 1 object(s):
    [32, 48) 'grid' (line 4) <== Memory access at offset 48 overflows this variable
SUMMARY: AddressSanitizer: stack-buffer-overflow stk.cc:7 in main
```

There is no allocation trace, because nothing was allocated: the report names the variable instead. `grid` occupies bytes 32 to 47 of the frame, and the read was at byte 48, one past the end.

### Use after free

```cpp
#include <iostream>

int main() {
  int* lives = new int(3);
  delete lives;
  std::cout << *lives << "\n";
  return 0;
}
```

```text
==81097==ERROR: AddressSanitizer: heap-use-after-free on address 0x602000000950 at pc ...
READ of size 4 at 0x602000000950 thread T0
    #0 0x000102160980 in main uaf.cc:6
0x602000000950 is located 0 bytes inside of 4-byte region [0x602000000950,0x602000000954)
freed by thread T0 here:
    #0 0x000102c1c558 in operator delete(void*)
    #1 0x00010216092c in main uaf.cc:5
previously allocated by thread T0 here:
    #0 0x000102c1c150 in operator new(unsigned long)
    #1 0x0001021608b4 in main uaf.cc:4
SUMMARY: AddressSanitizer: heap-use-after-free uaf.cc:6 in main
```

This report has **three** stack traces, and each answers a different question. The first says where the program used the block (line 6). The second says where it was freed (line 5). The third says where it was allocated (line 4). The bug is the combination: the block was freed at line 5 and used at line 6. The fix could be to move the use before the free, to copy the value out first, or to remove an early free, depending on what the program means to do.

### Double free and bad free

```cpp
int main() {
  int* a = new int(1);
  int* b = a;
  delete a;
  delete b;
  return 0;
}
```

```text
==81108==ERROR: AddressSanitizer: attempting double-free on 0x602000000950 in thread T0:
    #0 0x0001016a0558 in operator delete(void*)
    #1 0x000100b58688 in main dbl.cc:5
0x602000000950 is located 0 bytes inside of 4-byte region [0x602000000950,0x602000000954)
freed by thread T0 here:
    #0 0x0001016a0558 in operator delete(void*)
    #1 0x000100b5866c in main dbl.cc:4
previously allocated by thread T0 here:
    #0 0x0001016a0150 in operator new(unsigned long)
    #1 0x000100b585ec in main dbl.cc:2
SUMMARY: AddressSanitizer: double-free dbl.cc:5 in main
```

The first trace is the second `delete`, which is where the program stopped. The `freed by` trace is the first one. A double free usually means two pointers to one block (here `a` and `b`) where each owner believes it is responsible for the free.

Freeing something that never came from the free store produces a different label. After `int local = 5; delete &local;` ASan reports `attempting free on address which was not malloc()-ed`, then says the address is "located in stack of thread T0" and names the variable.

### Mismatched new and delete

```cpp
int main() {
  int* a = new int[5];
  delete a;   // should be delete[] a
  return 0;
}
```

```text
==81138==ERROR: AddressSanitizer: alloc-dealloc-mismatch (operator new [] vs operator delete) on 0x603000000fa0
    #0 0x0001030e8558 in operator delete(void*)
    #1 0x0001025d05f8 in main mism.cc:3
0x603000000fa0 is located 0 bytes inside of 20-byte region [0x603000000fa0,0x603000000fb4)
allocated by thread T0 here:
    #0 0x0001030e8268 in operator new[](unsigned long)
    #1 0x0001025d05dc in main mism.cc:2
SUMMARY: AddressSanitizer: alloc-dealloc-mismatch mism.cc:3 in main
```

The label spells out the problem: `new[]` on one side, plain `delete` on the other. Clang may also warn about this at compile time, as `-Wmismatched-new-delete`; read your compiler warnings. On Linux this check is on by default. On macOS you have to ask for it by running with `ASAN_OPTIONS=alloc_dealloc_mismatch=1`.

## From report to fix

When ASan stops your program, work through the report in this order:

1. **Read the kind.** Is it an out-of-bounds access, a use after free, or a bad free? That tells you whether to hunt for a wrong index or a wrong lifetime.
2. **Find the first frame in your own code.** That is the line where the illegal thing *happened*. It is not always the line where the *bug* is.
3. **Read where the access landed.** "0 bytes after a 20-byte region" points at a loop bound or an array size. "Inside of a freed region" points at a stale pointer.
4. **For frees, read the second trace.** The `freed by` and `allocated by` traces show who released the block and who created it. Decide which side is wrong.
5. **Fix the cause, not the symptom.** Making the array bigger so the write fits just hides the mistake.
6. **Rebuild and run again.** ASan stops at the first error. Repeat until a run is clean.

Here is the process on a function that should reverse an array in place:

```cpp
#include <iostream>

void Reverse(int* values, int n) {
  for (int i = 0; i < n / 2; ++i) {
    int j = n - i;
    int temp = values[i];
    values[i] = values[j];
    values[j] = temp;
  }
}

int main() {
  int* values = new int[5]{1, 2, 3, 4, 5};
  Reverse(values, 5);
  for (int i = 0; i < 5; ++i) {
    std::cout << values[i] << " ";
  }
  std::cout << "\n";
  delete[] values;
  return 0;
}
```

Without ASan this program may print something that looks nearly right, or garbage, or crash later. With it:

```text
==98679==ERROR: AddressSanitizer: heap-buffer-overflow on address 0x603000000fb4 at pc ...
READ of size 4 at 0x603000000fb4 thread T0
    #0 0x000102cc89b4 in Reverse(int*, int) reverse.cc:7
    #1 0x000102cc8cd0 in main reverse.cc:14

0x603000000fb4 is located 0 bytes after 20-byte region [0x603000000fa0,0x603000000fb4)
allocated by thread T0 here:
    #0 0x0001037c4268 in operator new[](unsigned long)
    #1 0x000102cc8af8 in main reverse.cc:13
SUMMARY: AddressSanitizer: heap-buffer-overflow reverse.cc:7 in Reverse(int*, int)
```

Step 1: out-of-bounds read. Step 2: the first frame in our code is line 7, `values[i] = values[j];`, called from `main`. Step 3: the read landed 0 bytes after the 20-byte block that `main` allocated at line 13, so it read `values[5]`, which can only be `values[j]` with `j == 5`. Step 5: `j` is computed as `n - i`, and for `i = 0` that is `n`. The last valid index is `n - 1`, so the partner of `i` is `n - 1 - i`. Notice that the bug is the formula on line 5 and the report points at line 7, where the bad value was used.

```cpp
#include <iostream>

void Reverse(int* values, int n) {
  for (int i = 0; i < n / 2; ++i) {
    int j = n - 1 - i;
    int temp = values[i];
    values[i] = values[j];
    values[j] = temp;
  }
}

int main() {
  int* values = new int[5]{1, 2, 3, 4, 5};
  Reverse(values, 5);
  for (int i = 0; i < 5; ++i) {
    if (i > 0) {
      std::cout << ' ';
    }
    std::cout << values[i];
  }
  std::cout << "\n";
  delete[] values;
  return 0;
}
```

```output
5 4 3 2 1
```

Rebuilt with ASan, this version runs clean.

## What a clean run does not prove

A quiet ASan run means that the accesses your run made were legal. It says nothing about the accesses it did not make.

- **Only executed code is checked.** If no test calls `Reverse` with an even `n`, an odd `n`, `n == 1`, and `n == 0`, a bug on one of those paths survives. Put edge cases in your tests, then run the tests under ASan.
- **A far-away index can slip through.** A wild index can land in a different, perfectly valid block. ASan reliably catches accesses that land in poison, which is the common case, not every conceivable one.
- **It does not find wrong answers.** A function that reads valid memory and returns the wrong value is invisible to it.
- **It does not catch reads of uninitialized values.** `new int[5]` followed by reading `[0]` before writing it is legal memory, only meaningless data. Valgrind, in the next lesson, can report that.

!!! tip "Make ASan your default build"
    While you are developing, compile everything with `-g -fsanitize=address`. A bug that crashes the first time you run the test is much cheaper than one that surfaces a week later. Only switch to a normal build to measure speed.

## Recap

- Memory errors are undefined behavior. They often run silently and show up far from the line that caused them, so you need a tool that checks every access.
- Build with `clang++ -std=c++20 -g -fsanitize=address -fno-omit-frame-pointer`, then run normally. ASan surrounds blocks with poisoned red zones and poisons freed blocks, and checks every load and store against that poison.
- A report names the **kind** of error, whether it was a read or a write, the **stack trace** of the bad access, where the access landed relative to a block, and the stack trace of the allocation (and, for frees, the earlier free).
- `heap-buffer-overflow` and `stack-buffer-overflow` mean a bad index or size. `heap-use-after-free` means a stale pointer. `double-free` and `bad-free` mean the free was wrong. `alloc-dealloc-mismatch` means `new[]` was paired with `delete`, or the reverse.
- Read in order: kind, first frame in your code, where the access landed, the free and allocation traces. Fix the cause, rebuild, and rerun until clean.
- The line in the report is where the program stopped, which can be later than the line where the mistake was made.
- A clean run proves only that the paths you ran were legal. Exercise edge cases.
