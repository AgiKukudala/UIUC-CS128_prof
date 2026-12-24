---
summary: Testing finds where a program misbehaves and debugging finds why. Learn to write code that is easy to debug, check it informally, choose test cases, and recognize the levels of formal testing.
---

## Why this matters

You write a function, run it on the example from the assignment, and it prints the right answer. Then it fails on an input you never tried. This program is that story in miniature:

```cpp
#include <iostream>
#include <vector>

int Largest(const std::vector<int>& values) {
  int largest = 0;
  for (int value : values) {
    if (value > largest) {
      largest = value;
    }
  }
  return largest;
}

int main() {
  std::cout << Largest({3, 9, 4}) << "\n";
  std::cout << Largest({-8, -2, -5}) << "\n";
  return 0;
}
```

```output
9
0
```

The first line is right. The second is wrong: the largest of -8, -2, and -5 is -2. The function "worked" only for the input you happened to try.

Two separate skills turn code like this into code you can trust. One is finding inputs on which the program misbehaves. The other is working out why. This lesson covers both, plus how to write and organize code so that bugs have fewer places to hide.

## Testing versus debugging

**Testing** is the proactive half. You run the code on chosen inputs and compare the actual behavior with the expected behavior. A test that disagrees with your expectation has detected a **failure**, but it says nothing about the cause. The cause is the **defect** (also called a **bug**): the mistake in the code that produces the failure.

**Debugging** is the reactive half. It starts after a test has failed and ends when you understand the defect and have corrected it.

| | Testing | Debugging |
| --- | --- | --- |
| When | Before you trust the code, and again after every change | After a test (or a user) reports a failure |
| Question | Does the code do what the specification says, including on awkward inputs? | Why did this input produce this wrong result, and what has to change? |
| Result | A pass or fail verdict, ideally with a small failing input | A diagnosis and a fix |
| Works from | The specification | The code and its state while it runs |

For `Largest`, the test is the call with -8, -2, and -5: expected -2, actual 0. Debugging is the reasoning that follows. `largest` starts at 0, and no negative value is greater than 0, so the `if` never fires and the function returns the starting value. The cause is the initial value, so that is what you change:

```cpp
#include <iostream>
#include <stdexcept>
#include <vector>

int Largest(const std::vector<int>& values) {
  if (values.empty()) {
    throw std::invalid_argument("no values");
  }
  int largest = values[0];
  for (int value : values) {
    if (value > largest) {
      largest = value;
    }
  }
  return largest;
}

int main() {
  std::cout << Largest({3, 9, 4}) << "\n";
  std::cout << Largest({-8, -2, -5}) << "\n";
  try {
    Largest({});
  } catch (const std::invalid_argument& e) {
    std::cout << "error: " << e.what() << "\n";
  }
  return 0;
}
```

```output
9
-2
error: no values
```

The fix also deals with a case nobody reported. The old code returned 0 for an empty vector, as if 0 were one of the elements. Debugging means asking about the cause, not only the symptom, and then testing again.

## What to do and not to do

### Habits that waste time

Beginners often fall into this loop:

```text
while (the program does not appear to work)
  look at the code for "something"
  change it so it "looks" better
```

Both steps feel like progress and neither is.

- **Looking for "something"** has no strategy. You hope to spot the error by chance. Bugs often show up far from the line that caused them, so aimless reading tends to pass right over the real cause and wastes time you could spend on a systematic approach.
- **Changing code to make it look better** means renaming variables, reordering statements, or reformatting. None of that fixes a logic error. It can also introduce new bugs, and it gives you a false sense of progress.

Here is `Largest` after a round of tidying: better names, a different comparison order. It reads nicely, and the bug is still there:

```cpp
#include <iostream>
#include <vector>

int Largest(const std::vector<int>& values) {
  int best = 0;
  for (int candidate : values) {
    if (best < candidate) {
      best = candidate;
    }
  }
  return best;
}

int main() {
  std::cout << Largest({-8, -2, -5}) << "\n";
  return 0;
}
```

```output
0
```

Changing `>` to `>=` "just in case" is the same habit in a smaller form. Every edit should come from a specific hypothesis about the cause. If an edit does not help, undo it, so your changes do not pile up.

### Writing code that is easy to debug

You will often be reading your own code at the end of a long evening, looking for a bug. Write it so that bugs are easy to see.

- **Self-documenting code.** Structure the code so that its flow shows its purpose, using descriptive names and straightforward logic.
- **Meaningful names.** `unpaid_fines` tells you what it holds; `f` does not. A well-named variable that is misused looks wrong.
- **Comments for the why.** Comment the non-obvious: an unusual algorithm, or the reason you chose one approach over another. Do not narrate what the code plainly says.
- **Small functions.** A function that does one well-defined job is easy to test and easy to reason about.
- **No tangles.** Dense code with deeply nested control flow is called **spaghetti code**, and it is hard to debug because you cannot follow it. Prefer the simple version.
- **Library facilities.** The standard library is far more heavily tested than anything you write this week. When a bug appears, it is more likely in your code than in `std::vector`.

Compare the two versions below. They compute the same thing, but only one invites you to check it:

```cpp
bool CanRent(int a, bool l, int f, bool c) { return l && f == 0 && (a >= 21 || (a >= 18 && c)); }
```

```cpp
#include <iostream>

bool CanRent(int age, bool has_license, int unpaid_fines, bool has_cosigner) {
  if (!has_license || unpaid_fines > 0) {
    return false;
  }
  bool is_adult = age >= 21;
  bool is_young_adult = age >= 18 && age < 21;
  return is_adult || (is_young_adult && has_cosigner);
}

int main() {
  std::cout << std::boolalpha;
  std::cout << CanRent(25, true, 0, false) << "\n";
  std::cout << CanRent(19, true, 0, false) << "\n";
  std::cout << CanRent(19, true, 0, true) << "\n";
  return 0;
}
```

```output
true
false
true
```

### Questions that catch common bugs

When you write or debug code, pay special attention to the **end cases**: the beginning and end of loops, vectors, and other containers. Ask:

- Did I initialize every variable, and is the starting value sensible?
- Did the function receive the right arguments, and return the right value?
- Did I handle the first element? The last element? The empty case?
- Did I actually open the file, read the input, and write the output?

## Informal testing

**Informal testing** means running the program yourself on inputs you choose and judging the results by eye. Every program starts here, and it is the right way to explore. Its weakness is that nothing is recorded: you cannot repeat it exactly after your next change, and when you are tired you skip the awkward inputs.

Informal testing works best when you are systematic:

- **Pretend to be the computer.** Walk through the code one statement at a time and write down the state after each. Better still, let the line-by-line debugger do the stepping and watch the variables for you.
- **Check the state at each step against your expectation.** The first place where reality and expectation disagree is where to look.
- **Work forward from a place you know is right**, or **backward from the bad output** or bad state. If you cannot see the bug, you are probably looking in the wrong place; do not just guess.
- **When you find a bug, ask whether fixing it solves the whole problem.** Sometimes two defects are producing one symptom.

There is basically one way for things to work and many ways for them to fail, which is why this process is messy. The more people depend on your program, the more each of those failures costs.

### Assertions

An **assertion** states something that must be true at a given point and checks it while the program runs. C++ inherits the `assert` macro from C, in the `<cassert>` header. If the condition is false, the program stops and reports where.

```cpp
#include <cassert>
#include <iostream>

int main() {
  int x = 10;
  assert(x > 5);
  std::cout << "after first assert\n";
  assert(x < 5);
  std::cout << "never printed\n";
  return 0;
}
```

```text
after first assert
Assertion failed: (x < 5), function main, file demo.cc, line 8.
```

The first assertion is true, so execution continues. The second is false, so the program aborts with the failed expression, the function, the file, and the line number. The exact wording depends on your compiler and operating system; on Linux it reads like `demo: demo.cc:8: int main(): Assertion 'x < 5' failed.`

A useful property of `assert` is that you can switch every assertion off for the final version of a program by compiling with `-DNDEBUG`. The macro then expands to nothing, and the condition is **not evaluated at all**:

```cpp
#define NDEBUG
#include <cassert>
#include <iostream>

int main() {
  int calls = 0;
  assert(false);
  assert(++calls > 0);
  std::cout << "calls = " << calls << "\n";
  return 0;
}
```

```output
calls = 0
```

Here `#define NDEBUG` in the source has the same effect as the compiler flag. Neither assertion ran, so `calls` is still 0, and the failing `assert(false)` did nothing.

!!! warning "Common mistake: side effects inside assert"
    Because `-DNDEBUG` removes the whole expression, anything the expression does vanishes from the release build. `assert(++calls > 0)` increments `calls` in a debug build and does not in a release build, so the two builds behave differently. Keep assertion conditions free of side effects.

### Asserts versus exceptions

Both mechanisms deal with "this should not be happening", but they are for different situations.

| | `assert` | Exception |
| --- | --- | --- |
| Meant for | Mistakes in your own code: an assumption that must hold if the program is correct | Problems a correct program can still meet: bad user input, a missing file, a bad argument from the caller |
| When it fires | The program stops and reports the location | Control moves to a `catch`, which can recover or report |
| In a release build | Removed by `-DNDEBUG` | Always active |
| Who deals with it | You, by fixing the code | The caller, by deciding what to do |

The rule of thumb: if a correct program could still hit the condition, throw. If the condition can only be false because your own code is wrong, assert.

```cpp
#include <cassert>
#include <iostream>
#include <stdexcept>

int ToMinutes(int seconds) {
  if (seconds < 0) {
    throw std::invalid_argument("seconds must not be negative");
  }
  int minutes = seconds / 60;
  assert(minutes * 60 <= seconds);
  return minutes;
}

int main() {
  std::cout << ToMinutes(150) << "\n";
  try {
    ToMinutes(-5);
  } catch (const std::invalid_argument& e) {
    std::cout << "error: " << e.what() << "\n";
  }
  return 0;
}
```

```output
2
error: seconds must not be negative
```

A negative argument is the caller's problem and can happen in a correct program, so it throws. The `assert` is a sanity check on the function's own arithmetic. If it ever fires, the bug is inside `ToMinutes`.

## Formal testing

**Formal testing** is structured: the test cases and their expected results are decided in advance, written down as code, and run by a tool, so anyone can repeat them at any time. A formal test has three parts: set up an input, call the code, and compare the actual result with the expected one.

Here is the smallest useful version in plain C++. `LargestTestsPass` takes the function under test as a parameter, so the same checks can run against any version of it. The parameter's type `LargestFn` is a name for "a function that takes a `const std::vector<int>&` and returns an `int`"; you pass a function by writing its name without parentheses, and you call it through the parameter like any other function.

```cpp
#include <iostream>
#include <string>
#include <vector>

using LargestFn = int (*)(const std::vector<int>&);

int LargestFixed(const std::vector<int>& values) {
  int largest = values[0];
  for (int value : values) {
    if (value > largest) {
      largest = value;
    }
  }
  return largest;
}

int LargestBuggy(const std::vector<int>& values) {
  int largest = 0;
  for (int value : values) {
    if (value > largest) {
      largest = value;
    }
  }
  return largest;
}

bool Check(const std::string& name, int actual, int expected) {
  if (actual == expected) {
    return true;
  }
  std::cout << "FAIL " << name << ": expected " << expected << ", got " << actual << "\n";
  return false;
}

bool LargestTestsPass(LargestFn largest) {
  bool all_passed = true;
  all_passed = Check("mixed values", largest({3, 9, 4}), 9) && all_passed;
  all_passed = Check("all negative", largest({-8, -2, -5}), -2) && all_passed;
  all_passed = Check("single value", largest({7}), 7) && all_passed;
  return all_passed;
}

int main() {
  std::cout << "fixed version:\n";
  bool fixed_ok = LargestTestsPass(LargestFixed);
  std::cout << "  " << (fixed_ok ? "all tests passed" : "some tests failed") << "\n";

  std::cout << "buggy version:\n";
  bool buggy_ok = LargestTestsPass(LargestBuggy);
  std::cout << "  " << (buggy_ok ? "all tests passed" : "some tests failed") << "\n";
  return 0;
}
```

```output
fixed version:
  all tests passed
buggy version:
FAIL all negative: expected -2, got 0
  some tests failed
```

Writing `Check(...) && all_passed` rather than the reverse makes `Check` run first, so every case runs even after one fails. The point is that these checks live in code. After your next change you rerun them in a second, and the test that failed today is still there next month. Rerunning existing tests after a change to confirm that old behavior still works is called **regression testing**. The next lesson replaces this hand-built machinery with a testing framework, Catch2.

### Levels of testing

Formal tests are written at several levels of granularity:

| Level | What it exercises | Typical question |
| --- | --- | --- |
| Unit | One function or class, in isolation | Does `Largest` return the right value for each input? |
| Component | One part of a larger system, with the other parts decoupled from the test | Does the tokenizer turn this text into the right tokens? |
| Integration | Several components working together | Do the tokenizer and the evaluator agree on what they pass between them? |
| System | The entire program | Does the finished program do what the specification says, start to finish? |

Higher levels need fewer tests, because the lower-level tests have already exercised most of the behavior. In this course you write unit tests, written by programmers for programmers, at the lowest level.

Tests also differ in which paths they take. A **happy path** test checks that the code works under normal conditions with valid input. An **unhappy path** test checks behavior under abnormal, invalid, or error-causing conditions. Unit tests are where most unhappy paths get covered.

**Test coverage** measures how much of your code the tests execute. 100% line coverage means every line ran at least once. It does not mean the code is bug-free, only that no line went untried, and chasing exactly 100% is often impractical. Around 90% or higher is a common goal. A later lesson looks at coverage in detail.

## Choosing test cases

You cannot try every input. `Largest` alone has billions of possible vectors. The goal is a small set of inputs that would expose the bugs you are likely to have. Three ideas get you most of the way.

**Equivalence classes.** Split the inputs into groups the code should treat the same way, then test one representative from each group. Take a ticket price that depends on age:

| Group | Ages | Expected |
| --- | --- | --- |
| Invalid | below 0 | error |
| Child | 0 to 12 | 800 cents |
| Adult | 13 to 64 | 1500 cents |
| Senior | 65 and up | 1000 cents |

**Boundaries.** Bugs cluster where one group ends and the next begins, because that is where `<` gets confused with `<=`. Test the last value of each group and the first value of the next one: -1, 0, 12, 13, 64, and 65.

**Structural end cases.** For anything that works on a container, try empty, one element, the first and last elements, duplicates, and all-equal or all-negative contents.

```cpp
#include <initializer_list>
#include <iostream>
#include <stdexcept>

int TicketCents(int age) {
  if (age < 0) {
    throw std::invalid_argument("age must not be negative");
  }
  if (age <= 12) {
    return 800;
  }
  if (age <= 64) {
    return 1500;
  }
  return 1000;
}

int main() {
  for (int age : {-1, 0, 12, 13, 30, 64, 65}) {
    std::cout << "age " << age << ": ";
    try {
      std::cout << TicketCents(age) << "\n";
    } catch (const std::invalid_argument&) {
      std::cout << "error\n";
    }
  }
  return 0;
}
```

```output
age -1: error
age 0: 800
age 12: 800
age 13: 1500
age 30: 1500
age 64: 1500
age 65: 1000
```

Each probe has a purpose. Age 30 alone would pass even if `age <= 12` were mistyped as `age < 12`. Only age 12 would reveal it. Also test every `throw` in your function: an error path that has never been run is just as likely to be wrong as any other code.

## A debugging routine

When a test fails, work through these steps instead of poking at the code.

1. **Reproduce it.** Find a reliable, small input that fails, and keep it. It becomes a test.
2. **State expected versus actual.** Say precisely what you expected and what happened.
3. **Locate where the state goes wrong.** Work forward from a place you know is right and backward from the bad output, narrowing the gap with prints or breakpoints. If you wrote a formal test, run that failing test under the line-by-line debugger with a breakpoint at its start, then step through the code. For an informal test, put the first breakpoint on a place you know is correct.
4. **Form a hypothesis.** "I think `largest` starts too high, so after the first loop iteration it should still be 0." Then check it.
5. **Fix the cause with one change.** Not the symptom, and not three things at once.
6. **Retest.** Run the failing case first, then all your earlier tests. If the output did not change, your fix missed, or a second defect is involved. Keep diagnosing.
7. **Look around.** Could the same mistake be elsewhere? Add the failing input to your tests so it cannot come back unnoticed.

Most defects fall into a few categories, and knowing them tells you where to look first:

| Category | Typical symptom | Example |
| --- | --- | --- |
| Initialization | Wrong result on first use; fails on all-negative or empty input | `int largest = 0;` |
| Iteration | The first or last element is skipped, or the loop runs one time too many or too few | `i < values.size() - 1` |
| Selection | The wrong branch near a boundary: `<` versus `<=`, `&&` versus `||` | `if (age < 12)` |
| References | A change never reaches the caller, because the function worked on a copy | `void Add(std::vector<int> v)` |

The last category surprises people the first time:

```cpp
#include <iostream>
#include <string>
#include <vector>

void AddNameByValue(std::vector<std::string> names, const std::string& name) {
  names.push_back(name);
}

void AddNameByReference(std::vector<std::string>& names, const std::string& name) {
  names.push_back(name);
}

int main() {
  std::vector<std::string> names;
  AddNameByValue(names, "Ada");
  std::cout << "by value:     " << names.size() << "\n";
  AddNameByReference(names, "Ada");
  std::cout << "by reference: " << names.size() << "\n";
  return 0;
}
```

```output
by value:     0
by reference: 1
```

The by-value version compiles, runs, and adds "Ada" to a copy that disappears when the function returns. Nothing crashes, so only a test that checks the result notices.

## Recap

- **Testing** finds failures by comparing actual with expected behavior. **Debugging** finds and fixes the defect that causes a failure. Testing comes first; debugging is its follow-up.
- Aimless reading, cosmetic edits, and "just in case" changes do not fix bugs. Change code only to test a specific hypothesis, one change at a time.
- Make bugs easy to see: descriptive names, small single-purpose functions, simple control flow, comments that explain why, and library code where you can.
- Check the end cases first: initialization, the first element, the last element, and the empty case.
- Informal testing means running and inspecting by hand. Work forward from known-good state or backward from bad output, and use `assert` for assumptions that must hold.
- `assert` is for programmer mistakes and is removed by `-DNDEBUG`, so its condition must have no side effects. Throw exceptions for conditions a correct program can still meet.
- Formal tests fix inputs and expected results in code so they can be rerun. Rerunning them after every change is regression testing.
- The levels are unit, component, integration, and system. Unit tests are the lowest level. Coverage measures what the tests ran, not whether the code is right.
- Choose test cases by equivalence class, boundary, and end case, and test every error path.
- Debug in order: reproduce, compare expected with actual, locate, hypothesize, fix one thing, retest everything.
