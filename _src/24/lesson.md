---
summary: Programs fail in four distinct ways, at compile time, link time, run time, and in their logic. Learn to recognize each one, fix it, and write code that defends itself.
---

## Where errors come from

Every program you write will contain errors, and the designer of C++ has guessed that avoiding, finding, and correcting them is 95% or more of the effort of serious software development. Getting good at this is not a side skill. It is most of the job.

Errors do not come from nowhere. The ones you cause yourself fall into a few families, and each family has a different cure:

| Source | The thought behind it | Defense |
| --- | --- | --- |
| **Poor specification** | "What is this supposed to do?" | Before writing code, write down the inputs, the outputs, and the edge cases (empty, zero, negative, duplicates), each with an example. If you cannot say what the right answer is, you cannot write the code that produces it. |
| **Incomplete programs** | "I'll finish that part tomorrow." | Make unfinished code loud. A half-written function that quietly returns `0` looks finished. One that throws `std::logic_error("not implemented")` does not. |
| **Unexpected arguments** | "But `sqrt` isn't supposed to be called with -1." | Check the function's preconditions before doing any work. |
| **Unexpected input** | "But the user was supposed to type a number." | Validate everything that comes from outside the program. |
| **Code that does not do what you meant** | "So fix it." | Test, then debug. This lesson names the kinds of failure; later lessons add the tools. |

## Defensive programming

**Defensive programming** means writing code that anticipates what can go wrong and guards against it, instead of assuming the best. Two ideas carry most of it.

A **precondition** is a condition that must be true when a function is called for it to work: `total` must be positive before you divide by it. A **postcondition** is a guarantee about what the function returns: a percentage must come out between 0 and 100. A defensive function checks its preconditions *first*, before it does anything else, and may check its postcondition before returning.

```cpp
#include <iostream>
#include <stdexcept>

int PercentComplete(int done, int total) {
  if (total <= 0 || done < 0 || done > total) {   // precondition
    throw std::invalid_argument("need total > 0 and 0 <= done <= total");
  }
  int percent = 100 * done / total;
  if (percent < 0 || percent > 100) {             // postcondition
    throw std::logic_error("percent out of range");
  }
  return percent;
}

int main() {
  std::cout << PercentComplete(3, 8) << "\n";
  try {
    std::cout << PercentComplete(5, 0) << "\n";
  } catch (const std::invalid_argument& e) {
    std::cout << "error: " << e.what() << "\n";
  }
  return 0;
}
```

```output
37
error: need total > 0 and 0 <= done <= total
```

The first call is fine: 300 / 8 is 37 in integer arithmetic. The second call violates a precondition, so the function throws before dividing, and `main` decides what to do about it (see the previous lesson for why the function throws instead of printing). The postcondition check can never fire if the preconditions hold; it exists to catch a bug in the function itself, such as a later edit to the formula.

The second idea is to **validate everything that comes from outside** your code, because you cannot control it. External data arrives through:

- command-line arguments,
- user input at run time,
- the arguments other code passes to your functions,
- data files, and
- configuration.

Here is a program that treats keyboard input as untrusted:

```cpp
#include <iostream>

int main() {
  int age = 0;
  std::cin >> age;
  if (std::cin.fail() || age < 0 || age > 150) {
    std::cout << "error: age must be a whole number from 0 to 150\n";
    return 1;
  }
  std::cout << "age in ten years: " << age + 10 << "\n";
  return 0;
}
```

```input
25
```

```output
age in ten years: 35
```

If the user types `abc`, the read fails and `std::cin.fail()` is true. If they type `200`, the range check catches it. Either way the program prints a reasonable message and returns 1, the conventional "something went wrong" status. In this course, a good program produces correct results for all legal inputs, gives a reasonable error message for illegal ones, and is allowed to stop once it finds an error (unless the problem says otherwise). You do not need to defend against broken hardware or a broken operating system.

## Four kinds of errors

To fix an error, first work out what kind it is, because the kind tells you where to look. You can tell almost entirely from *when* it shows up in the journey from source code to a finished run:

```text
 .cc files  --compiler-->  .o files  --linker-->  executable  --run-->  results
             compile-time              link-time                 run-time and logic
```

| Kind | Found by | What you see | Does an executable exist? |
| --- | --- | --- | --- |
| **Compile-time** | the compiler, one file at a time | an `error:` with a file name and line number | no |
| **Link-time** | the linker, after every file compiled | an `undefined reference` or `multiple definition` message | no |
| **Run-time** | the computer, a library, or your own checks | a crash, an exception message, or a non-zero exit status | yes, but it stops early |
| **Logic** | nobody, unless you test | wrong output and no complaint at all | yes, and it runs to the end |

The first two are caught before the program ever runs, which makes them the easiest to deal with. Logic errors are the hardest, because nothing tells you they happened.

## Compile-time errors

The compiler reports two kinds of compile-time error. A **syntax error** breaks the grammar of C++: a missing semicolon, an unmatched bracket, a malformed expression. A **type error** applies an operation to something that does not support it. In this course, using a name that was never declared is also classed as a type error, because the syntax is fine and the compiler simply does not know what the name means.

```cpp bad
#include <iostream>

int main() {
  int total = 2 + 3
  std::cout << total << "\n";
  return 0;
}
```

```console
$ clang++ -std=c++20 -c total.cc
total.cc:4:20: error: expected ';' at end of declaration
    4 |   int total = 2 + 3
      |                    ^
      |                    ;
```

The message gives the file, the line, the column, and often the fix. Type errors read similarly:

```cpp bad
double d = 3.14;
d = d % 10;       // % is not defined for double
```

```console
total.cc:5:9: error: invalid operands to binary expression ('double' and 'int')
    5 |   d = d % 10;
      |       ~ ^ ~~
```

Fix compile-time errors with these habits:

**Fix the first error first.** One mistake can confuse the compiler about everything after it, so later errors are often side effects. Fix the first, recompile, and repeat until none remain.

**Look around the reported line, not only at it.** For unterminated strings, unmatched parentheses, and missing closing braces, the compiler cannot tell anything is wrong until it reaches code that no longer makes sense. In this program the missing brace is on line 6, but the compiler complains on line 7:

```cpp bad
#include <iostream>

int main() {
  int a = 1;
  if (a > 0) {
    std::cout << "positive\n";
  else {
    std::cout << "not positive\n";
  }
  return 0;
}
```

```console
cond.cc:7:3: error: expected expression
    7 |   else {
      |   ^
cond.cc:11:2: error: expected '}'
   11 | }
      |  ^
cond.cc:3:12: note: to match this '{'
```

When an error message makes no sense, run down this checklist around that line. Is every string literal closed with its `"`? Is every `{` matched by a `}` and every `(` by a `)`? Is every statement ended with a `;`? Is every name declared before it is used, spelled and capitalized exactly the same (`count` is not `Count`), with the right `#include`?

**Treat warnings as errors.** A warning is code the compiler accepts but suspects. Compiling with `-Wall -Wextra -Werror` (as in the command-line lessons) turns each warning into an error so you cannot ignore it. A classic is writing `if (x = 5)` when you meant `==`: legal, almost certainly wrong, and flagged by the warning.

## Link-time errors

The compiler checks each source file on its own and assumes that functions you *declared* exist somewhere. The **linker** later combines the compiled `.o` files and checks that assumption. There are two failures you will meet.

An **undefined reference** means a function was declared and called but no definition was ever linked in. The usual cause is leaving a source file out of the compile command. Each of these files compiles on its own; the failure appears only when they are linked:

```console
$ clang++ -std=c++20 -c main.cc        # fine: main.cc only needs the declaration
$ clang++ main.o -o app                # twice.cc was never compiled
/usr/bin/ld: main.o: in function `main':
main.cc:(.text+0x1c): undefined reference to `Twice(int)'
clang: error: linker command failed with exit code 1 (use -v to see invocation)
$ clang++ -std=c++20 main.cc twice.cc -o app
$ ./app
42
```

The fix is to give the compiler every source file that contains a definition. The same message appears when a function is *defined* but with a different signature than the declaration. If the header says `int Twice(int x);` and the source file defines `int Twice(double x)`, those are two different functions, and the one `main` calls has no definition. On macOS the wording differs (`Undefined symbols for architecture arm64`) but the meaning is the same.

A **multiple definition** error means the same function is defined in more than one place in the program, which breaks C++'s One Definition Rule: every function may be declared many times but defined exactly once. The usual cause in this course is writing `#include "twice.cc"`, which pastes the definition into a second file:

```console
/usr/bin/ld: twice.o: in function `Twice(int)':
twice.cc:(.text+0x0): multiple definition of `Twice(int)'; dup.o:dup.cc:(.text+0x0): first defined here
clang: error: linker command failed with exit code 1 (use -v to see invocation)
```

The fix is to `#include` headers (which only declare) and compile the `.cc` files separately. Notice that a function defined twice *within one file* is caught earlier, as a compile-time error. Only definitions that are spread across files reach the linker.

## Run-time errors

A **run-time error** happens after the program has compiled, linked, and started, and then runs into something it cannot continue past. The useful way to organize them is by who noticed.

**Detected by the computer.** Some operations are illegal at the machine level. Integer division by zero is the standard example:

```cpp
int Ratio(int numerator, int denominator) {
  return numerator / denominator;   // undefined behavior if denominator is 0
}
```

On many machines the processor traps the division and the operating system kills the program:

```text
Floating point exception (core dumped)
```

(The name is historical; the division was an integer one.) Do not rely on this. C++ does not promise that division by zero stops the program. On some processors it silently yields a meaningless number, and the compiler is allowed to assume it never happens. Out-of-range access with `v[i]` is the same story: it may crash, or it may quietly read garbage. Compiling with `-fsanitize=address,undefined` makes the program stop at the exact bad line, which is why the course's tools use it.

**Detected by a library.** The standard library checks some conditions and reports them with an exception, as the previous lesson showed. `v.at(i)` throws `std::out_of_range`, and `std::stoi` throws on text with no digits. If you catch the exception, you decide what happens:

```cpp
#include <iostream>
#include <stdexcept>
#include <vector>

int main() {
  std::vector<int> values = {1, 2, 3};
  try {
    std::cout << values.at(3) << "\n";
  } catch (const std::out_of_range&) {
    std::cout << "index 3 is out of range\n";
  }
  return 0;
}
```

```output
index 3 is out of range
```

If you do not, the program terminates with a message naming the exception type, and its exit status is non-zero.

**Detected by your own code.** These are the checks you write: an `if` that returns 1 from `main` for a local error such as bad keyboard input, or a `throw` for an error in a function that cannot decide what to do next. This is defensive programming, and it is the only category where you control what the error message says.

## Logic errors

A **logic error** is a mistake in what you told the program to do. The program compiles, links, and runs to the end; it just does the wrong thing. Neither the compiler nor the run-time system can notice, because from their point of view you asked for exactly this.

```cpp
#include <iostream>

double Average(double a, double b) {
  return a + b / 2;
}

int main() {
  std::cout << Average(4, 8) << "\n";
  return 0;
}
```

```output
8
```

The average of 4 and 8 is 6. The output is 8 because `/` binds tighter than `+`, so the function computed `a + (b / 2)`. The fix is parentheses: `(a + b) / 2`.

The next one is subtler. It is meant to find the highest of a list of elevations, in metres relative to ground level:

```cpp
#include <iostream>
#include <vector>

int main() {
  std::vector<int> elevations = {-20, -30, -33};
  int highest = 0;
  for (int e : elevations) {
    if (e > highest) {
      highest = e;
    }
  }
  std::cout << "highest: " << highest << "\n";
  return 0;
}
```

```output
highest: 0
```

The right answer is -20. The program starts with `highest = 0`, which is bigger than every value in this list, so no element ever replaces it. A starting value for a running maximum (or minimum) must come from the data itself: start with the first element, and handle the empty list separately because there is no first element to use.

Other logic errors you will meet again and again:

- off-by-one errors, such as looping with `<=` instead of `<`, or starting at index 1 instead of 0;
- integer division where you wanted a fraction (`7 / 2` is `3`, even when stored in a `double`);
- `=` where you meant `==`;
- a loop that forgets to handle the last group of items, or a counter that is never reset;
- code that works for typical input and breaks for an empty one, a single element, or all-equal values.

Logic errors are found by testing, not by reading error messages. The method is the same every time: pick a small input, work out the correct answer by hand *first*, run the program, and compare. When they differ, print the intermediate values (or step through with the debugger) to find the first place where the program's state is different from what you worked out. Then check the boundary cases: empty, one element, negative numbers, and the largest values the problem allows.

## Recap

- Errors come from unclear specifications, unfinished code, unexpected arguments, unexpected input, and code that does not do what was meant. Each has a defense.
- **Defensive programming** checks **preconditions** (what must be true on entry) before doing any work, may check **postconditions** (what the result must satisfy) before returning, and validates all data from outside the program.
- **Compile-time** errors are syntax and type errors found by the compiler. Fix the first one first, look near the reported line, and treat warnings as errors.
- **Link-time** errors come from the linker. An **undefined reference** means a declared function has no definition linked in (compile every needed `.cc` file, and match signatures). A **multiple definition** means a function is defined more than once (never `#include` a `.cc` file).
- **Run-time** errors are detected by the computer, by a library (often by throwing an exception), or by your own checks. Do not rely on the hardware to catch undefined behavior such as division by zero.
- **Logic** errors produce wrong results without any complaint. You find them by testing against answers you worked out by hand and by checking boundary cases.
- To classify an error, ask when it appears: no executable means compile or link time; a crash or non-zero exit means run time; clean exit with wrong output means a logic error.
