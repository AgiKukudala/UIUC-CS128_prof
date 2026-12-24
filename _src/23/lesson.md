---
summary: Exceptions let a function report an error it cannot handle, so the code that called it can decide what to do. Covers throw, try and catch, stack unwinding, and rethrowing.
---

## Why exceptions

Suppose you write a function that computes a speed from a distance and a time:

```cpp
double Speed(double distance, double hours) {
  return distance / hours;
}
```

What should it do when `hours` is zero or negative? You have a few options, and none of them is good enough.

**Return the answer anyway.** The caller gets garbage and may never notice. Worse, some bad inputs produce plausible answers:

```cpp
#include <iostream>

double Speed(double distance, double hours) {
  return distance / hours;
}

int main() {
  std::cout << Speed(100, 2) << "\n";
  std::cout << Speed(-100, -2) << "\n";
  return 0;
}
```

```output
50
50
```

Two negative inputs multiply out to a positive speed, so the caller cannot detect the mistake by looking at the result.

**Return a special value** such as `-1`. The caller has to remember to check it, and nothing forces them to. If they forget, `-1` flows into the next calculation as if it were real data. A special value also cannot say *what* went wrong.

**Handle it inside the function**, by printing a message or ending the program. But the function does not know what its caller wants. A game might want to ask the player again, a batch job might want to skip the record, and a test might want to confirm that the error happens. The function was written once and is used in many places.

This is the real difficulty. The code that **detects** a problem (the function) and the code that knows **what to do** about it (the caller) are different pieces of code, written by different people at different times. Think of the authors of `std::vector`: they can detect an out-of-range index, but they cannot know what your program should do about it. You know what to do, but you cannot detect the problem, because the check lives inside their code.

C++ separates the two jobs:

- **Error reporting** is the act of announcing that something went wrong. The function that notices the problem does it.
- **Error handling** is deciding the response: recover, retry, use a default, or stop. The code that has enough context does it.

**Exceptions** are the language feature that connects them. The function reports by *throwing* an exception object, and some caller up the chain handles it by *catching* it. Exceptions work for almost any kind of error, and they cannot be ignored by accident: an exception nobody handles terminates the program.

Exceptions are for **non-local** errors, where the code that detects the problem is not the code that can fix it. A **local** error, such as a user typing a negative number that your `main` is checking right there, needs only an `if`.

## Throwing an exception

To report an error, use a `throw` statement with an **exception object**. The standard library supplies ready-made exception types in the `<stdexcept>` header. Each is created with a message string:

```cpp
#include <stdexcept>

double Speed(double distance, double hours) {
  if (distance < 0 || hours <= 0) {
    throw std::invalid_argument("distance must be >= 0 and hours > 0");
  }
  return distance / hours;
}
```

Choose the type that describes the problem:

| Type | Use it when |
| --- | --- |
| `std::invalid_argument` | an argument has a value the function cannot accept |
| `std::out_of_range` | an index or value falls outside the allowed range |
| `std::runtime_error` | something fails while the program runs and the cause is not a bad argument (for example, not enough funds) |
| `std::logic_error` | the code's own logic has been violated |

When a `throw` executes, the function stops on the spot. The statements after it do not run and no value is returned. Control goes to whichever caller is prepared to handle the exception, which is the topic of the next section. Because the check comes first in `Speed`, the division never happens for bad input.

## Catching an exception

To handle an exception, wrap the code that might throw in a **try block** and follow it with a **catch block** (also called a handler) that names the type to catch:

```cpp
#include <iostream>
#include <stdexcept>

double Speed(double distance, double hours) {
  if (distance < 0 || hours <= 0) {
    throw std::invalid_argument("distance must be >= 0 and hours > 0");
  }
  return distance / hours;
}

int main() {
  try {
    std::cout << "before\n";
    double speed = Speed(-100, -2);
    std::cout << "speed: " << speed << "\n";
  } catch (const std::invalid_argument& e) {
    std::cout << "caught: " << e.what() << "\n";
  }
  std::cout << "after\n";
  return 0;
}
```

```output
before
caught: distance must be >= 0 and hours > 0
after
```

The program prints `before` and calls `Speed`, which throws. The rest of the try block is skipped, which is why `speed:` never appears. Control jumps to the catch block, which prints the message, and then the program continues with the first statement after the whole try-catch.

Read the catch line like a parameter list. `std::invalid_argument` is the type of exception this handler accepts. The name `e` refers to the exception object that was thrown, and `e.what()` returns the message the thrower supplied. Always write the type as `const std::invalid_argument&`: the `&` means `e` is the thrown object itself rather than a copy, and `const` promises you will only read it. (References are covered properly in a later lesson; for now treat this as the standard spelling.) If you do not need the object, leave out its name: `catch (const std::invalid_argument&)`.

!!! warning "Common mistake: a variable declared inside try is gone afterwards"
    A try block is a scope, like any other braces. If you declare `double speed` inside it, you cannot use `speed` after the closing brace. Declare the variable before the `try`, give it a safe starting value, and assign to it inside:

    ```cpp
    double speed = 0.0;
    try {
      speed = Speed(distance, hours);
    } catch (const std::invalid_argument&) {
      speed = 0.0;   // the handler decides: fall back to zero
    }
    // speed is usable here
    ```

The handler is where *you* make the decision. This one uses a default value. Another program might ask the user again or give up. The thrower never had to know.

!!! tip "Where do error messages go?"
    Real programs print diagnostics to `std::cerr`, the error stream, so they do not mix with normal output. The examples here use `std::cout` so that the output is visible next to each program.

## Stack unwinding

The function that throws is often not the one the try block calls directly. Consider a chain: `main` calls `Middle`, which calls `Inner`, which throws.

```cpp
#include <iostream>
#include <stdexcept>

void Inner(int n) {
  std::cout << "Inner start\n";
  if (n < 0) {
    throw std::out_of_range("negative");
  }
  std::cout << "Inner end\n";
}

void Middle(int n) {
  std::cout << "Middle start\n";
  Inner(n);
  std::cout << "Middle end\n";
}

int main() {
  try {
    Middle(1);
    Middle(-1);
    Middle(2);
  } catch (const std::out_of_range& e) {
    std::cout << "caught: " << e.what() << "\n";
  }
  std::cout << "done\n";
  return 0;
}
```

```output
Middle start
Inner start
Inner end
Middle end
Middle start
Inner start
caught: negative
done
```

The first call, `Middle(1)`, runs normally. In the second call, `Inner` throws, so `Inner end` and `Middle end` never print. `Middle(2)` is never called at all, because the throw jumped out of the whole try block.

`Middle` has no try block, so it cannot handle the exception. The runtime therefore abandons `Middle` too and moves on to `main`, where the try block has a matching handler. This process is called **stack unwinding**: the runtime leaves functions one at a time, innermost first, and destroys their local variables as it goes, until it finds a handler that matches.

```text
main     try { Middle(-1); }  catch (out_of_range)   <- handler found: control resumes here
Middle   Inner(n);                                   <- no handler: leave this function
Inner    throw std::out_of_range(...)                <- thrown here
```

Only handlers that are **active on the current call path** are considered. A try block in some unrelated function does not matter.

If unwinding reaches the top of `main` without finding a matching handler, the program terminates. The failure is not silent, which is the point:

```cpp
#include <iostream>
#include <vector>

int main() {
  std::vector<int> values = {1, 2, 3};
  std::cout << values.at(3) << "\n";   // out_of_range, and nobody catches it
  return 0;
}
```

```text
terminate called after throwing an instance of 'std::out_of_range'
  what():  vector::_M_range_check: __n (which is 3) >= this->size() (which is 3)
Aborted (core dumped)
```

The exact wording of that message depends on your compiler and operating system. What does not vary: the program ends abnormally and reports a non-zero exit status.

## Several handlers

One try block can have several catch blocks. The runtime checks them from top to bottom and runs the **first** one that matches. Only one handler runs.

What counts as a match? The standard exception types form a family tree, and a handler for a type also catches everything below it in the tree.

```text
std::exception
  std::logic_error
    std::invalid_argument
    std::out_of_range
  std::runtime_error
```

`std::exception` is the base of all of them, and `what()` is defined there, which is why every standard exception has it. A handler for `std::logic_error` catches both `std::invalid_argument` and `std::out_of_range`, because each of those *is a* `std::logic_error`. This makes order matter: put the specific handlers first and the general ones last.

```cpp
#include <iostream>
#include <stdexcept>

void Fail(int code) {
  if (code == 1) {
    throw std::invalid_argument("bad argument");
  }
  if (code == 2) {
    throw std::out_of_range("bad index");
  }
  if (code == 3) {
    throw std::runtime_error("disk full");
  }
}

int main() {
  for (int code = 0; code <= 3; ++code) {
    try {
      Fail(code);
      std::cout << code << ": ok\n";
    } catch (const std::invalid_argument& e) {
      std::cout << code << ": invalid_argument (" << e.what() << ")\n";
    } catch (const std::logic_error& e) {
      std::cout << code << ": other logic_error (" << e.what() << ")\n";
    } catch (const std::exception& e) {
      std::cout << code << ": exception (" << e.what() << ")\n";
    }
  }
  return 0;
}
```

```output
0: ok
1: invalid_argument (bad argument)
2: other logic_error (bad index)
3: exception (disk full)
```

Code 1 matches the first handler. Code 2 is an `out_of_range`, which is not an `invalid_argument` but is a `logic_error`, so it reaches the second handler. Code 3 is a `runtime_error`, which is neither, so only the `std::exception` handler catches it. If you swapped the first two handlers, code 1 would be caught by the `logic_error` handler and the specific one would never run. Clang warns about this ("will be caught by earlier handler").

Writing `catch (const std::exception& e)` is the usual way to say "any standard exception, and I want its message". There is also a handler that catches literally anything, including non-standard exceptions: `catch (...)`. It cannot tell you what was thrown, so use it sparingly, and it must come last.

## Rethrowing and adding context

When a handler runs, ask: *do I have enough information here to decide how to respond?*

If yes, handle it. If not, you have two ways to pass the problem on. The simplest is to not catch it at all and let it unwind further. If you want to do something first, such as logging, catch it and then use a bare `throw;` to rethrow the **same** exception. You can also throw a **different** exception from a handler to add context.

```cpp
#include <iostream>
#include <stdexcept>
#include <string>

void Step(int n) {
  if (n > 2) {
    throw std::runtime_error("n too big");
  }
}

void Process(int n) {
  try {
    Step(n);
  } catch (const std::runtime_error& e) {
    std::cout << "Process: step failed (" << e.what() << "), passing it on\n";
    throw;
  }
}

void Wrap(int n) {
  try {
    Process(n);
  } catch (const std::runtime_error& e) {
    throw std::runtime_error(std::string("while wrapping ") + std::to_string(n) + ": " + e.what());
  }
}

int main() {
  try {
    Wrap(1);
    Wrap(5);
  } catch (const std::runtime_error& e) {
    std::cout << "main: " << e.what() << "\n";
  }
  return 0;
}
```

```output
Process: step failed (n too big), passing it on
main: while wrapping 5: n too big
```

`Wrap(1)` succeeds and prints nothing. For `Wrap(5)`, `Step` throws, `Process` prints and then rethrows with `throw;`, and `Wrap` catches that same exception and throws a new one whose message names the value that failed. `main` finally handles it. (`std::to_string` converts a number to a `std::string`.)

Notice that `Process` did not recover from anything; it only added a log line. That is a good use of rethrow. A handler that catches an exception and does nothing, `catch (...) {}`, is a bug magnet: it throws away the only evidence that something went wrong.

## Exceptions from library functions

The standard library reports errors by throwing, too. Two you will use constantly:

- `std::vector::at(i)` throws `std::out_of_range` if `i` is not a valid index. Plain `v[i]` does no check at all; an invalid index there is undefined behavior, not an exception.
- `std::stoi(text)` converts a `std::string` to an `int`. It throws `std::invalid_argument` if there are no digits to convert and `std::out_of_range` if the value does not fit in an `int`.

```cpp
#include <iostream>
#include <stdexcept>
#include <string>
#include <vector>

int main() {
  std::vector<int> scores = {90, 85, 77};
  try {
    std::cout << scores.at(1) << "\n";
    std::cout << scores.at(3) << "\n";
  } catch (const std::out_of_range&) {
    std::cout << "no such index\n";
  }

  std::vector<std::string> words = {"42", "-7", "abc", "99999999999", "12abc"};
  for (const std::string& word : words) {
    try {
      int n = std::stoi(word);
      std::cout << word << " -> " << n << "\n";
    } catch (const std::invalid_argument&) {
      std::cout << word << " -> not a number\n";
    } catch (const std::out_of_range&) {
      std::cout << word << " -> too large for int\n";
    }
  }
  return 0;
}
```

```output
85
no such index
42 -> 42
-7 -> -7
abc -> not a number
99999999999 -> too large for int
12abc -> 12
```

Notice the try block *inside* the loop. A bad word is handled and the loop moves on to the next one. Had the try block surrounded the loop, the first bad word would have ended it.

Also notice the last line. `std::stoi` converts as many characters as it can from the front of the string and silently ignores the rest, so `"12abc"` gives `12`. If your program must reject such input, you have to check the characters yourself before or after converting.

## When not to use exceptions

Exceptions separate reporting from handling. If one function does both, the exception is pointless:

```cpp
double Speed(double distance, double hours) {
  double speed = 0.0;
  try {
    if (hours <= 0) {
      throw std::invalid_argument("hours must be positive");
    }
    speed = distance / hours;
  } catch (const std::invalid_argument&) {
    speed = 0.0;   // throws, then immediately catches its own exception
  }
  return speed;
}
```

This is slower and more confusing than an `if`/`else`, and worse, it decides on behalf of every caller that bad input means a speed of zero. If the function cannot decide, it should throw and leave the catching to its caller. If it can decide, it should use an ordinary `if`.

Likewise, do not use exceptions for ordinary outcomes that a caller routinely expects, such as "this search found nothing". Return a value that says so. Reserve exceptions for conditions where the function cannot do what it promised.

## Recap

- **Error reporting** (noticing a problem and announcing it) and **error handling** (deciding what to do) are different jobs, usually done by different code. Exceptions separate them.
- `throw std::some_error("message");` reports an error. The function stops immediately and control goes to the nearest matching handler up the call chain.
- Standard exception types live in `<stdexcept>`: `std::invalid_argument`, `std::out_of_range`, `std::runtime_error`, and `std::logic_error`, all derived from `std::exception`.
- Put code that may throw in a `try` block, and handle it with `catch (const Type& e)`. `e.what()` returns the message. The rest of the try block is skipped, and execution continues after the last catch block.
- An exception that no handler catches ends the program abnormally.
- The runtime searches by **stack unwinding**: it leaves functions one by one, innermost first, until a handler matches.
- Handlers are checked in order and the first match wins. A handler for a type also catches types derived from it, so list specific handlers first. `catch (...)` catches anything and goes last.
- Ask whether you have enough information to handle the error. If not, let it propagate, or use `throw;` to rethrow, or throw a new exception that adds context.
- `std::vector::at` and `std::stoi` report errors with exceptions. `std::stoi("12abc")` returns `12` without complaint.
- Do not throw and catch within the same function to handle a local error; use an `if`. Do not use `catch (...) {}` to hide problems.
