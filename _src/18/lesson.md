---
summary: A debugger pauses your running program at lines you choose, lets you step through it one line at a time, and shows the variables and function calls behind the current line.
---

## Why use a debugger

Your program prints 40 when it should print 80. The code looks right, so you start adding `std::cout` lines, rebuilding, and rerunning. That works, but every guess costs a rebuild, and you have to decide in advance which variables are worth printing.

A **debugger** runs your program under its control instead. It can pause the program at a line you pick, show the current value of every variable, and let you move forward one line at a time. Rather than guessing what to print, you stop the program at the moment you care about and look at its real state.

This lesson uses the Visual Studio Code debugger from the course environment. Other debuggers (gdb, lldb) call the buttons slightly different names, but the ideas are identical.

## Build before you debug

The debugger does not run your source code. It runs the **executable** you compiled, and it uses extra information stored inside that file to connect machine instructions back to lines of source. That has two consequences.

First, the executable must contain that information, which means compiling with the `-g` flag:

```console
$ clang++ -std=c++20 -g main.cc -o main
```

Second, the executable must match your source. Save the file (VS Code shows a dot on the tab of an unsaved file), recompile, and only then start the debugger. If you edit the code and skip the rebuild, the debugger happily runs the old program.

!!! warning "Common mistake: debugging a stale executable"
    You fix a line, start the debugger, and the bug is still there. Or a breakpoint stops on a line that does not match what you see in the editor, or shows up grey and never triggers. All of these usually mean the executable is older than the source. Save, rebuild, and start again before you suspect anything else.

## Breakpoints and Continue

A **breakpoint** is a marker on a line that tells the debugger to pause the program just before it runs that line. To add one, click in the margin to the left of the line number; a red dot appears. Click the dot again to remove it. (Pressing F9 with the cursor on a line toggles a breakpoint too.)

Here is a program that adds up the digits of a number. Line numbers matter for the rest of this section, so the table below gives the ones we will use.

```cpp
#include <iostream>

int main() {
  int n = 1234;
  int total = 0;
  while (n > 0) {
    int digit = n % 10;
    total += digit;
    n /= 10;
  }
  std::cout << "digit sum = " << total << "\n";
  return 0;
}
```

```output
digit sum = 10
```

| Line | Code |
| --- | --- |
| 7 | `int digit = n % 10;` |
| 8 | `total += digit;` |
| 9 | `n /= 10;` |

Put a breakpoint on line 8 and start the debugger. The program runs at normal speed until it is about to execute line 8, then pauses and highlights that line. **The highlighted line has not run yet.** Everything you see reflects the program's state just before that line.

The **Continue** button (F5) resumes the program at full speed. It runs until the next time a breakpoint is reached, or until the program ends. Because line 8 is inside a loop, you pause once per iteration:

| Pause | `n` | `digit` | `total` |
| --- | --- | --- | --- |
| 1st | 1234 | 4 | 0 |
| 2nd | 123 | 3 | 4 |
| 3rd | 12 | 2 | 7 |
| 4th | 1 | 1 | 9 |

On the first pause `digit` is already 4 but `total` is still 0, because `total += digit;` is the line you are paused on. After the fourth Continue there are no more breakpoint hits, so the program finishes and prints `digit sum = 10`.

A breakpoint on a line that never executes never pauses. That is useful information in itself: if you expected a branch to run and the debugger sails past, the branch is not being taken. If you click on a blank line or a comment, the debugger usually moves the breakpoint to the next line that has code, or draws it grey to show it could not be placed.

## The Variables panel

While the program is paused, the **Variables** panel in the Run and Debug sidebar lists the local variables and parameters of the function you are paused in. Each entry shows the current value. A `std::vector` or `std::string` has an arrow you can expand to see its elements. Hovering over a variable in the editor shows the same value, and values that changed since the previous pause are normally highlighted so they stand out.

Two details trip people up.

The panel shows state **before** the highlighted line runs, as the table above demonstrated. When you want to know what a line did, step past it and look again.

The panel also lists variables whose declarations have not run yet. They exist in the function's scope, but nothing has been stored in them, so they show leftover bits from earlier use of that memory: a number like -317895392 that changes from run to run. Do not read meaning into it.

The **Watch** panel lets you type your own expressions, such as `total / 2` or `n % 10`, and recomputes them at every pause. Use it for a value that is not a plain variable. Stick to simple arithmetic on variables; expressions that call functions can fail or change your program's state.

## Stepping through code

Continue skips ahead to the next breakpoint. To move a line at a time, use the three stepping commands. Each runs a little of your program and then pauses again.

| Command | Shortcut | What it does |
| --- | --- | --- |
| **Step Over** | F10 | Runs the current line completely. If the line calls a function, the whole call runs without pausing inside it. Pauses on the next line of the current function. |
| **Step Into** | F11 | If the current line calls one of your functions, pauses on that function's first line. If there is no call, it behaves like Step Over. |
| **Step Out** | Shift+F11 | Runs until the current function returns, then pauses back in the caller. |

On a laptop keyboard you may need to hold the Fn key for the F-keys; the buttons on the debug toolbar do the same thing.

Here is a program with three functions. Its lines are numbered from the `#include`, which is line 1.

```cpp
#include <iostream>

int Halve(int n) {
  int half = n / 2;
  return half;
}

int Describe(int value) {
  int smaller = Halve(value);
  int gap = value - smaller;
  return gap;
}

int main() {
  int start = 9;
  int result = Describe(start);
  std::cout << "result = " << result << "\n";
  return 0;
}
```

```output
result = 5
```

Set a breakpoint on line 16, `int result = Describe(start);`, and start the debugger. This table shows each command and where the debugger pauses afterwards:

| Command | Paused at | In function | Variables panel |
| --- | --- | --- | --- |
| (reach breakpoint) | line 16 | `main` | `start` = 9, `result` = junk |
| Step Into | line 9 | `Describe` | `value` = 9, `smaller` = junk, `gap` = junk |
| Step Into | line 4 | `Halve` | `n` = 9, `half` = junk |
| Step Over | line 5 | `Halve` | `n` = 9, `half` = 4 |
| Step Out | line 9 | `Describe` | `value` = 9, `smaller` = junk, `gap` = junk |
| Step Over | line 10 | `Describe` | `value` = 9, `smaller` = 4, `gap` = junk |
| Step Over | line 11 | `Describe` | `value` = 9, `smaller` = 4, `gap` = 5 |
| Step Out | line 16 | `main` | `start` = 9, `result` = junk |
| Step Over | line 17 | `main` | `start` = 9, `result` = 5 |

The Step Out rows are the surprising ones. After Halve finishes, the debugger pauses on line 9 again, and `smaller` still holds junk. The call has returned, but storing its result into `smaller` is the rest of line 9, and that remainder has not run. One more Step Over finishes the line. The same thing happens when `Describe` returns to line 16.

In practice: use Step Over by default, Step Into when you suspect the function being called, and Step Out when you realize the bug is not in the function you are in.

!!! tip "Stepping into code that is not yours"
    On a line that calls a library function, such as `std::cout <<` or `std::vector::at`, Step Into either skips the call or opens the library's source file, depending on your setup. If you land somewhere that is not your code, press Step Out.

Stepping through a loop revisits the `for` or `while` header on each pass. Some debuggers also pause on the closing brace of the loop body. Both are normal.

## The call stack

When `main` calls `Describe` and `Describe` calls `Halve`, all three calls are active at once. Each active call has its own **frame**: its own copy of the parameters and local variables. The **call stack** is the list of active frames, with the running function on top and `main` at the bottom.

The **Call Stack** panel shows that list. At line 4 of the session above it looks like this:

```text
Halve(n=9)          line 4    <- running now (top of the stack)
Describe(value=9)   line 9    <- waiting for Halve to return
main                line 16   <- waiting for Describe to return
```

Every frame except the top one shows the line of the call it is waiting on. Click a frame and the editor jumps to that line while the Variables panel switches to that frame's variables. This matters when the same function appears more than once. A recursive function has one frame per active call, each with its own `n`:

```cpp
#include <iostream>

int Factorial(int n) {
  if (n <= 1) {
    return 1;
  }
  return n * Factorial(n - 1);
}

int main() {
  std::cout << Factorial(3) << "\n";
  return 0;
}
```

```output
6
```

With a breakpoint on the `return 1;` line, the program pauses with this stack:

```text
Factorial(n=1)
Factorial(n=2)
Factorial(n=3)
main
```

Three separate `n` variables exist right now, and clicking each frame shows its own. Below `main` you may see a few extra frames from the system that starts your program. Ignore them.

The call stack answers "how did we get here?" If a function runs with a bad argument, the frame just below it is the caller that passed it.

## A debugging routine

Stepping through every line of a program is slow. A reliable routine is faster:

1. Run the program on a small input where you know the right answer.
2. Pick a line and decide what a variable should hold when execution reaches it.
3. Put a breakpoint on that line, start the debugger, and compare the Variables panel with your expectation.
4. If it matches, the bug is later: Continue to a later breakpoint, or step forward. If it does not match, the bug is earlier: move your breakpoint up.
5. When you find the first line whose result is wrong, fix it, save, rebuild, and rerun the same input.

As an example, suppose the digit-sum program is changed to `while (n > 10)` and prints `digit sum = 9` for 1234 instead of 10. Expectation: the loop should run four times. A breakpoint on line 8 pauses only three times. After the third pause the program finishes with `n` equal to 1, so the loop condition rejected `n = 1`. The condition should be `n > 0`.

!!! warning "Common mistake: stepping through a huge loop line by line"
    A loop that runs 1,000 times does not need 1,000 presses of Step Over. Put a breakpoint after the loop and Continue, or right-click the breakpoint to make it conditional (for example, pause only when `n == 12`).

Other habits worth building: remember the breakpoint pauses before the line, compare against the value you expect rather than the value you suspect the code produces, and remove breakpoints once the bug is fixed so the next run does not stop unexpectedly.

## Recap

- A debugger runs your compiled executable and can pause it. Compile with `-g`, save your files, and rebuild before you debug, or you will debug an old program.
- A **breakpoint** pauses the program just before its line runs. The highlighted line has not executed yet.
- **Continue** runs until the next breakpoint hit or the end of the program. A breakpoint inside a loop pauses on every pass.
- The **Variables** panel shows the locals and parameters of the current frame, as they are before the highlighted line runs. Variables not yet initialized show junk. **Watch** evaluates expressions you type.
- **Step Over** runs one line without entering calls. **Step Into** enters a call on the current line. **Step Out** finishes the current function and returns to its caller, usually landing on the call line before it finishes.
- The **call stack** lists the active function calls, top frame first and `main` last. Clicking a frame shows that frame's variables.
- Debug by comparing what you expect at a line with what the panel shows, and look for the first line where they disagree.
