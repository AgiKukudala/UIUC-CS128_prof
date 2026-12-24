---
summary: Each function call pushes a frame holding its parameters, locals, and return address onto the call stack, and each return pops it, which explains recursion, overflow, and dead locals.
---

## Why the stack matters

A function can be called from a hundred different places, and it has to return to whichever one called it. It can call another function, which calls another, and every one of them has variables with ordinary names like `n` or `result` that must not interfere with each other. A function can even call itself, so that two calls that are running at the same moment hold different values in the same parameter. Something in the running program has to keep all of this straight.

That something is the **call stack**. Every time a function is called, the program sets aside a small block of memory for that one call. Every time a function returns, the block is released. The blocks are stacked in the order the calls happened, newest on top.

You never write code to manage this; the compiler does it. But you need a picture of it, for three reasons. Recursion only makes sense once you can see each call holding its own copy of the parameters. Several crashes that look mysterious (a program that dies after thousands of recursive calls, a pointer that suddenly holds nonsense) are explained by what happens to the stack. And every memory lesson later in this course builds on this picture.

## Where things live in memory

When your program runs, its memory is divided into regions, each used for a different kind of data. A typical picture, with high addresses at the top:

```text
  high addresses
  +----------------------------+
  | stack                      |  frames of the running functions
  |   (grows downward)         |
  |             |              |
  |             v              |
  |                            |
  |             ^              |
  |             |              |
  |   (grows upward)           |
  | free store ("heap")        |  objects created on request
  +----------------------------+
  | static data                |  globals, static variables, string literals
  +----------------------------+
  | code                       |  the machine instructions of your functions
  +----------------------------+
  low addresses
```

- **Code** holds the compiled instructions of every function. It does not change while the program runs.
- **Static data** holds objects that exist for the whole run: global variables, `static` variables, and string literals.
- The **stack** holds the data of the functions that are running right now.
- The **free store** (also called the heap) holds objects that the program creates explicitly and that can outlive the function that created them. It is the subject of the lessons after this one; for now it is enough to know it exists.

This lesson is about the stack.

!!! note "The stack is an implementation detail"
    The C++ standard never uses the word "stack" for this. It only specifies how long each variable lives and what happens when you use it. Every mainstream compiler implements those rules with a call stack, though, and the exact layout (which direction it grows, where each variable sits) differs between systems. Treat the diagrams in this lesson as an accurate model, not as a promise about any particular machine.

## Activation records

Each call to a function gets its own **activation record**, also called a **stack frame** or just a **frame**: the block of stack memory that belongs to that one call. A frame holds:

| Part | What it is |
| --- | --- |
| Return address | Where in the caller's code to resume once this call finishes |
| Parameters | One variable per parameter, initialized from the arguments of this call |
| Local variables | Every variable declared in the function body |
| Bookkeeping | Saved CPU state the compiler needs to restore on return; you never name it |

A parameter is just a local variable whose starting value comes from the caller. This is why a by-value parameter behaves as a copy: it is a different object, in a different frame, from the caller's variable. Changing it cannot touch the caller's.

Here is a pointer parameter, from the Pointers lesson. The frame of `AddOne` holds a variable `n` whose value is the address of an object that lives in `main`'s frame:

```text
  +----------------------------+
  | AddOne                     |
  |   return to: main          |
  |   n = address of count     |----+
  +----------------------------+    |
  | main                       |    |
  |   count = 5                |<---+
  +----------------------------+
```

That is why a callee can modify the caller's object through a pointer or a reference: the caller's frame is still on the stack, below the callee's, and the address leads there. Only the top frame is running, but every frame beneath it is still alive, waiting for its call to return.

## Pushing and popping

Calling a function **pushes** a new frame on top of the stack. Returning from it **pops** that frame off. Here is a program whose output shows the order:

```cpp
#include <iostream>

int Square(int n) {
  std::cout << "  enter Square(" << n << ")\n";
  int result = n * n;
  std::cout << "  leave Square(" << n << ")\n";
  return result;
}

int SumOfSquares(int a, int b) {
  std::cout << "enter SumOfSquares(" << a << ", " << b << ")\n";
  int first = Square(a);
  int second = Square(b);
  std::cout << "leave SumOfSquares\n";
  return first + second;
}

int main() {
  std::cout << "enter main\n";
  int total = SumOfSquares(3, 4);
  std::cout << "total = " << total << "\n";
  return 0;
}
```

```output
enter main
enter SumOfSquares(3, 4)
  enter Square(3)
  leave Square(3)
  enter Square(4)
  leave Square(4)
leave SumOfSquares
total = 25
```

Each `enter` is a push and each `leave` is a pop. Here is the stack while the first `Square(3)` is running. A `?` means the space has been reserved but nothing meaningful has been stored there yet:

```text
  +--------------------------------+
  | Square                         |  <-- top: running now
  |   return to: SumOfSquares      |
  |   n      = 3                   |
  |   result = ?                   |
  +--------------------------------+
  | SumOfSquares                   |
  |   return to: main              |
  |   a      = 3                   |
  |   b      = 4                   |
  |   first  = ?                   |
  |   second = ?                   |
  +--------------------------------+
  | main                           |
  |   total  = ?                   |
  +--------------------------------+
```

When `Square(3)` returns, its frame is popped and `SumOfSquares` is on top again. The value 9 was handed back and stored in `first`:

```text
  +--------------------------------+
  | SumOfSquares                   |  <-- top again
  |   return to: main              |
  |   a      = 3                   |
  |   b      = 4                   |
  |   first  = 9                   |
  |   second = ?                   |
  +--------------------------------+
  | main                           |
  |   total  = ?                   |
  +--------------------------------+
```

The call `Square(4)` then pushes a new frame into the space the first one used. (We draw the newest frame on top, like a pile of plates. On most machines the addresses actually decrease as the stack grows.)

Notice the rule at work: the most recently called function is always the first to return. This is **last in, first out** (LIFO), and it is the defining property of a stack. A function cannot return while a function it called is still running, so the frames always unwind in exactly the reverse of the order they were pushed.

!!! tip "A debugger shows this picture"
    When a debugger stops at a breakpoint, its "call stack" or "backtrace" view lists the frames from the newest at the top to `main` at the bottom. Reading it tells you not just where you are but how the program got there, and each frame can be opened to inspect that call's parameters and locals.

### How a value gets back to the caller

A return value cannot stay in the callee's frame, because that frame is about to disappear. Before the pop, the value is copied to a place the caller can read it (on most machines, a CPU register). The caller then stores it, as `first = 9` above. What reaches the caller is always a copy, which is exactly why returning by value is safe. Hold on to this thought; the last section of the lesson shows what goes wrong when a function returns something that is not a copy.

## The stack pointer

The running code has to find the variables in the top frame. The CPU has a register called the **stack pointer** (SP) that holds the address of the top of the stack, which is the start of the current frame. The compiler decides the layout of every frame when it compiles the function, so each variable has a fixed **offset** from SP. For `Square`, one possible layout is:

```text
  SP --> +--------------------+  offset 0
         | result  (4 bytes)  |
         +--------------------+  offset 4
         | n       (4 bytes)  |
         +--------------------+  offset 8
         | return address     |  (8 bytes on a 64-bit machine)
         +--------------------+
```

The statement `result = n * n;` compiles to something like "read the 4 bytes at SP + 4, multiply, write the answer to SP + 0." A call and its return move SP like this:

1. The caller arranges the arguments so the callee finds them as its parameters.
2. The return address is saved.
3. SP moves down by the size of the callee's frame. This one step makes room for every parameter and local at once.
4. The callee body runs, reaching every variable as SP plus an offset.
5. On return, SP moves back up by the same amount, the return address is used to jump back, and the caller continues right after its call. SP is where it was before the call, so the caller's own variables are again at their usual offsets.

Two consequences matter. First, nothing is searched for or looked up at run time: allocating a frame is a subtraction and freeing it is an addition. Second, the code for `Square` never contains a fixed address for `n`. It contains an offset from SP, and SP is different for every call. That is how the same function body can be running in two frames at once, which is what recursion needs.

!!! note "Frame pointers"
    Many compilers also keep a second register, the **frame pointer**, aimed at a fixed spot in the current frame, and use offsets from it instead. The idea is identical, and the SP-only picture above is enough for this course.

You can see different frames at different addresses by printing the address of a local in a recursive function:

```cpp
#include <iostream>

void Dive(int depth) {
  int local = depth;
  std::cout << "depth " << depth << " local at " << &local << "\n";
  if (depth < 3) {
    Dive(depth + 1);
  }
}

int main() {
  Dive(1);
  return 0;
}
```

```text
depth 1 local at 0x16d755b58
depth 2 local at 0x16d755b38
depth 3 local at 0x16d755b18
```

Your addresses will differ, and they change from run to run. What does not change is the pattern: the three variables named `local` are three separate objects at three different addresses, and on most machines each deeper call sits at a lower address than the one before. The gap, `0x20` or 32 bytes here, is the size of one frame. It depends on the compiler and its optimization settings.

## Recursion as stacked frames

A **recursive** function calls itself. The stack makes this unremarkable: each call is just another push, with its own copy of every parameter and local. Here is `Factorial` with a trace that indents each line by the depth of the call:

```cpp
#include <iostream>

void Indent(int depth) {
  for (int i = 0; i < depth; ++i) {
    std::cout << "  ";
  }
}

int Factorial(int n, int depth) {
  Indent(depth);
  std::cout << "call Factorial(" << n << ")\n";
  int result = 1;
  if (n > 1) {
    result = n * Factorial(n - 1, depth + 1);
  }
  Indent(depth);
  std::cout << "return " << result << " from Factorial(" << n << ")\n";
  return result;
}

int main() {
  int answer = Factorial(3, 0);
  std::cout << "answer = " << answer << "\n";
  return 0;
}
```

```output
call Factorial(3)
  call Factorial(2)
    call Factorial(1)
    return 1 from Factorial(1)
  return 2 from Factorial(2)
return 6 from Factorial(3)
answer = 6
```

At the moment `Factorial(1)` is about to return, the stack holds four frames:

```text
  +-------------------------------------+
  | Factorial  n = 1, depth = 2         |  <-- top
  |            result = 1               |
  +-------------------------------------+
  | Factorial  n = 2, depth = 1         |  waiting for its call
  |            result = 1               |
  +-------------------------------------+
  | Factorial  n = 3, depth = 0         |  waiting for its call
  |            result = 1               |
  +-------------------------------------+
  | main       answer = ?               |
  +-------------------------------------+
```

There are three variables named `n` and three named `result`, all alive at once, all different objects. The top frame returns 1 and is popped. The frame for `n = 2` was paused in the middle of `result = n * Factorial(...)`; it resumes, computes `2 * 1`, stores 2 in its own `result`, and returns. The frame for `n = 3` then computes `3 * 2`. Recursion works because each frame remembers where its call left off, and the **base case** (here `n <= 1`) is the call that finally returns without pushing another frame.

### The stack holds a chain, not a tree

A function that makes two recursive calls produces a tree of calls, but the stack only ever holds one path through that tree. Take `Fib`, where each call makes two further calls:

```cpp
#include <iostream>

void Indent(int depth) {
  for (int i = 0; i < depth; ++i) {
    std::cout << "  ";
  }
}

int Fib(int n, int depth) {
  Indent(depth);
  std::cout << "call Fib(" << n << ")\n";
  int result = n;
  if (n >= 2) {
    int first = Fib(n - 1, depth + 1);
    int second = Fib(n - 2, depth + 1);
    result = first + second;
  }
  Indent(depth);
  std::cout << "return " << result << "\n";
  return result;
}

int main() {
  Fib(3, 0);
  return 0;
}
```

```output
call Fib(3)
  call Fib(2)
    call Fib(1)
    return 1
    call Fib(0)
    return 0
  return 1
  call Fib(1)
  return 1
return 2
```

There are five calls in total, but never more than three frames of `Fib` at once. `Fib(1)` and `Fib(0)` each return before the next one starts, so the second reuses the space the first gave back. What limits the stack is the **depth** of the recursion, the longest chain of calls waiting on each other, not the total number of calls.

!!! tip "Store each call in its own variable"
    The program computes `first` and `second` in separate statements on purpose. If you wrote `Fib(n - 1, ...) + Fib(n - 2, ...)` in a single expression, C++ does not say which call runs first, and the trace could come out in a different order on a different compiler. Whenever the order of calls matters, give each one its own statement.

## Stack overflow

The stack is a fixed-size region of memory. Its size is set when the program starts and it cannot grow without limit; a common default is 8 MB on Linux and macOS, and 1 MB on Windows. Every frame uses some of it. If calls nest so deeply that the stack runs out of room, the program has a **stack overflow** and the operating system ends it, usually with a segmentation fault.

The usual cause is recursion that does not stop. This function sums the numbers from `n` down to 1, and works for any positive `n`:

```cpp nocheck
int SumTo(int n) {
  if (n == 0) {
    return 0;
  }
  return n + SumTo(n - 1);
}
```

Called as `SumTo(-1)`, it never reaches `n == 0`. It calls `SumTo(-2)`, then `SumTo(-3)`, and each call pushes another frame that can never be popped. Some hundreds of thousands of calls later, the stack is exhausted:

```text
$ ./a.out
Segmentation fault: 11
```

The exact message depends on your system and shell. With a sanitizer enabled you would instead see a report that names "stack-overflow".

!!! warning "Common mistake: a missing or unreachable base case"
    Every recursive function needs a base case that returns without recursing, and every recursive call has to move closer to it. Here the test `n == 0` is only reachable from non-negative inputs. Writing the check as `n <= 0` would fix it. When a recursive program crashes after a long delay, suspect the base case first.

Deep recursion is not the only way to run out. A very large local variable takes its space from the same stack, in one frame:

```cpp nocheck
void Process() {
  int samples[10000000];   // about 40 MB: far more than the whole stack
  samples[0] = 1;
}
```

A `std::vector` handles this differently. The vector object itself is small and sits in the frame, while its elements are stored in the free store, which you will meet in the next lessons.

## Dead frames and dangling addresses

Popping a frame does not erase it. The only thing that changes is SP, which moves back up. The bytes of the old frame stay where they were until a later call pushes a new frame over them. The memory is no longer yours, and the variables that lived in it no longer exist, but nothing announces that.

This is the reason a function must never return the address of one of its own locals:

```cpp nocheck
#include <iostream>

int* MakeTen() {
  int ten = 10;
  return &ten;                      // address of a variable that is about to die
}

int Add(int a, int b) {
  int sum = a + b;
  return sum;
}

int main() {
  int* p = MakeTen();
  int total = Add(3, 4);
  std::cout << *p << " " << total << "\n";   // undefined behavior
  return 0;
}
```

Follow the stack through three moments. First, while `MakeTen` is running:

```text
  +--------------------------+
  | MakeTen                  |  <-- top
  |   ten = 10               |
  +--------------------------+
  | main                     |
  |   p = ?                  |
  +--------------------------+
```

Second, after `MakeTen` has returned. Its frame is popped, so SP has moved back to the top of `main`'s frame, but the old bytes were not touched. `p` holds the address of a variable that is no longer reserved for anything:

```text
  old bytes: ten = 10   <----------+   (no longer reserved)
                                   |
  +--------------------------+     |
  | main                     |     |
  |   p = address of ten     |-----+   <-- top
  +--------------------------+
```

Third, while `Add` is running. It pushes its own frame into the space `MakeTen` just gave up:

```text
  +--------------------------+
  | Add                      |  <-- top
  |   a = 3                  |
  |   b = 4                  |
  |   sum = 7                |  <-- may sit on the bytes where ten was
  +--------------------------+
  | main                     |
  |   p = address of ten     |
  +--------------------------+
```

Right after the second moment, `*p` may still read 10, because nothing has overwritten the bytes, and the bug seems not to be a bug. After the third, the new call's variables may occupy those same bytes, so `*p` might read 7, or anything else. The language promises nothing at all: using the address of a dead local is **undefined behavior**, so the program can print a stale value, print garbage, or crash, and it may behave differently after an unrelated change elsewhere in the program.

A pointer like `p` is called a **dangling pointer**: it still holds an address, but the object at that address is gone. A reference to a local that has been returned dangles in the same way. The compiler can catch the obvious cases; clang reports

```text
warning: address of stack memory associated with local variable 'ten' returned
```

but it cannot catch every case, and a warning is easy to ignore. Treat it as an error.

The same leftover bytes cause the opposite surprise. A local variable you forget to initialize holds whatever the previous occupant of those bytes left behind:

```cpp nocheck
void First() {
  int secret = 1234;
  std::cout << secret << "\n";
}

void Second() {
  int unset;                       // never assigned
  std::cout << unset << "\n";      // undefined behavior: may print 1234
}
```

If `Second()` is called right after `First()`, its frame can sit exactly where the frame of `First()` was, and some builds print `1234`. Other builds print something else. Always initialize your locals.

!!! warning "Common mistake: returning the address of a local"
    Returning `&local`, or returning a reference to a variable declared inside the function, hands the caller a way to reach memory that the return itself just gave up. Returning the value (`return local;`) is safe, because a copy goes back. What to do when you need a result larger than a copy, or an object that outlives the call, is the subject of the next lessons.

## Recap

- Each call pushes an **activation record** (stack frame) onto the **call stack**; each return pops it. The stack is last in, first out.
- A frame holds the return address, the parameters, and the local variables of one call, plus some bookkeeping. Parameters are locals initialized from the arguments.
- The **stack pointer** marks the top of the stack. The compiler fixes every variable's offset from it, so allocating a frame is just moving SP, and the same code can run in many frames at once.
- Recursion is ordinary calls: every call has its own frame with its own copies of the parameters and locals, and the frames unwind in reverse order.
- Stack usage is set by the **depth** of the chain of active calls, not by the total number of calls.
- The stack has a fixed size. Runaway recursion, or a huge local variable, causes a **stack overflow**.
- Popping a frame moves SP; it does not erase memory. A pointer or reference to a local is a **dangling** pointer once its function returns, and using it is undefined behavior.
- A return value is copied out before the frame disappears, so returning by value is safe.
