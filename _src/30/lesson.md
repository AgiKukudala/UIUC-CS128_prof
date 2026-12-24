---
summary: Test-driven development writes a failing test first, makes it pass with the simplest code, then cleans up. Learn the red-green-refactor cycle, coverage levels, and why early automated tests beat debugging afterward.
---

## Why test first

Most beginners check a function like this: write it, call it on a few inputs, print the results, and look at them.

```cpp
std::cout << Plural("apple", 1) << "\n";
std::cout << Plural("apple", 2) << "\n";
std::cout << Plural("berry", 2) << "\n";
```

Each of those lines asks you to remember what the right answer is and to notice a wrong one. That works for three lines. It does not work for thirty, and it does not survive the next edit: after you change the function, you must read every line of output again, and by the fifth time you stop reading closely. A manual input and output check depends on your attention, and attention is the one thing that runs out.

A **unit test** moves the judgment into code. You write down the expected answer once, and a program compares it with the actual answer every time:

```cpp
if (Plural("berry", 2) != "berries") {
  std::cout << "FAIL: berry\n";
}
```

Now the check is silent unless something is wrong, takes a fraction of a second, and runs identically after every change. You can run hundreds of them after each edit. That is what it means for unit tests to automate verification: the computer does the repetitive comparing, and you only look at the failures.

**Test-driven development**, or **TDD**, takes this one step further by changing the order. You write the test before the code it tests. A test written first is a precise statement of what the code is supposed to do, written while you are thinking about the problem rather than about your solution. It also guarantees that no code exists without a test that asked for it.

## Red, green, refactor

TDD works in a short repeating loop called the **red-green-refactor cycle**:

1. **Red.** Write one small test for behavior that does not exist yet, and run it. It must fail. Failing tests are "red" in most test runners.
2. **Green.** Write the simplest code that makes every test pass, including the new one. "Simplest" is meant literally: do not write the general solution you can already see, only enough for the tests you have.
3. **Refactor.** With all tests green, clean up the code and the tests. Remove duplication, improve names, split functions. Behavior must not change, and you rerun the tests after each small edit to prove it.

Then you pick the next behavior and go around again. A cycle takes minutes, not hours.

A few rules make the loop work:

- **Watch the test fail first.** A test that has never failed might not be testing anything. It must fail, and for the reason you expect, such as a wrong value and not a typo.
- **Take small steps.** If a step turns the bar red and you cannot see why, the step was too big. Undo it and take a smaller one.
- **Run all the tests every time.** The new test tells you the new feature works. The old tests tell you you did not break anything.
- **Never refactor on red.** Get to green first. Refactoring with a failing test makes it impossible to tell whether you changed behavior.

## A worked cycle

Suppose you need `Plural(noun, count)`, which returns the noun to use with a count: `apple` for 1, `apples` for 2, `berries` for 2 berries, and so on. The programs below keep their tests in a table and use a tiny runner as a stand-in for a testing framework, so that you can see real output.

**Red.** Start with the two simplest behaviors, and a stub that compiles but does nothing useful:

```cpp
#include <iostream>
#include <string>
#include <vector>

struct Case {
  std::string noun;
  int count;
  std::string expected;
};

std::string Plural(const std::string& noun, int) {
  return noun;
}

int main() {
  const std::vector<Case> cases = {
      {"apple", 1, "apple"},
      {"apple", 2, "apples"},
  };
  int failed = 0;
  for (const Case& c : cases) {
    std::string actual = Plural(c.noun, c.count);
    if (actual != c.expected) {
      std::cout << "FAIL Plural(\"" << c.noun << "\", " << c.count << "): expected \""
                << c.expected << "\", got \"" << actual << "\"\n";
      ++failed;
    }
  }
  std::cout << failed << " of " << cases.size() << " checks failed\n";
  return 0;
}
```

```output
FAIL Plural("apple", 2): expected "apples", got "apple"
1 of 2 checks failed
```

The first test passes by accident, because the stub returns the noun unchanged. The second is red, and it fails for the right reason: the code returns the noun and the test wanted an `s`.

**Green.** Write only what the tests demand:

```cpp
std::string Plural(const std::string& noun, int count) {
  if (count == 1) {
    return noun;
  }
  return noun + "s";
}
```

Both tests pass. Next, add two tests: `("toy", 2, "toys")` and `("berry", 2, "berries")`. The first passes already. The second is red, because the code returns `berrys`. The tempting fix is the obvious one: a noun that ends in `y` loses it and gets `ies`.

```cpp
#include <iostream>
#include <string>
#include <vector>

struct Case {
  std::string noun;
  int count;
  std::string expected;
};

std::string Plural(const std::string& noun, int count) {
  if (count == 1) {
    return noun;
  }
  if (noun.back() == 'y') {
    return noun.substr(0, noun.size() - 1) + "ies";
  }
  return noun + "s";
}

int main() {
  const std::vector<Case> cases = {
      {"apple", 1, "apple"},
      {"apple", 2, "apples"},
      {"toy", 2, "toys"},
      {"berry", 2, "berries"},
  };
  int failed = 0;
  for (const Case& c : cases) {
    std::string actual = Plural(c.noun, c.count);
    if (actual != c.expected) {
      std::cout << "FAIL Plural(\"" << c.noun << "\", " << c.count << "): expected \""
                << c.expected << "\", got \"" << actual << "\"\n";
      ++failed;
    }
  }
  std::cout << failed << " of " << cases.size() << " checks failed\n";
  return 0;
}
```

```output
FAIL Plural("toy", 2): expected "toys", got "toies"
1 of 4 checks failed
```

The berry test is green now, and the older toy test, which had been passing, is red. The fix for one case broke another, and the suite reported it in the same second. In a program checked by eye, `toies` could sit unnoticed for days. The failure also points at the code you just changed. The refined rule is that only a consonant followed by `y` becomes `ies`.

Add two more tests, `("bus", 2, "buses")` and `("box", 2, "boxes")`, watch them fail, and add the `s` and `x` rule. Every test is green again, but the conditions in `Plural` have become a pile of detail.

**Refactor.** Name the ideas. The behavior stays exactly the same, and the tests prove it:

```cpp
#include <iostream>
#include <string>
#include <vector>

struct Case {
  std::string noun;
  int count;
  std::string expected;
};

bool IsVowel(char c) {
  return c == 'a' || c == 'e' || c == 'i' || c == 'o' || c == 'u';
}

bool EndsInConsonantY(const std::string& noun) {
  return noun.size() >= 2 && noun.back() == 'y' && !IsVowel(noun[noun.size() - 2]);
}

bool EndsInSOrX(const std::string& noun) {
  return noun.back() == 's' || noun.back() == 'x';
}

std::string Plural(const std::string& noun, int count) {
  if (count == 1) {
    return noun;
  }
  if (EndsInConsonantY(noun)) {
    return noun.substr(0, noun.size() - 1) + "ies";
  }
  if (EndsInSOrX(noun)) {
    return noun + "es";
  }
  return noun + "s";
}

int main() {
  const std::vector<Case> cases = {
      {"apple", 1, "apple"}, {"apple", 2, "apples"}, {"toy", 2, "toys"},
      {"berry", 2, "berries"}, {"bus", 2, "buses"},  {"box", 2, "boxes"},
  };
  int failed = 0;
  for (const Case& c : cases) {
    std::string actual = Plural(c.noun, c.count);
    if (actual != c.expected) {
      std::cout << "FAIL Plural(\"" << c.noun << "\", " << c.count << "): expected \""
                << c.expected << "\", got \"" << actual << "\"\n";
      ++failed;
    }
  }
  std::cout << failed << " of " << cases.size() << " checks failed\n";
  return 0;
}
```

```output
0 of 6 checks failed
```

With Catch2 from the previous lesson, the same tests read as a list of requirements, one behavior per test case:

```cpp nocheck
TEST_CASE("Plural keeps the noun when the count is 1", "[plural]") {
  REQUIRE(Plural("apple", 1) == "apple");
}

TEST_CASE("Plural adds s to most nouns", "[plural]") {
  REQUIRE(Plural("apple", 2) == "apples");
  REQUIRE(Plural("toy", 2) == "toys");
}

TEST_CASE("Plural turns a consonant plus y into ies", "[plural]") {
  REQUIRE(Plural("berry", 2) == "berries");
}

TEST_CASE("Plural adds es after s and x", "[plural]") {
  REQUIRE(Plural("bus", 2) == "buses");
  REQUIRE(Plural("box", 2) == "boxes");
}
```

## Measuring coverage

After a while you will want to know how much of your code the tests actually exercise. **Coverage** is a measurement of that: the fraction of some kind of code element that ran at least once while the tests ran. There are several levels, from weak to strong:

| Level | An element counts as covered when |
| --- | --- |
| Function | the function was called at least once |
| Statement (line) | the statement or line was executed at least once |
| Branch | each outcome of every decision was taken: both true and false for each `if`, and each loop condition both entering and leaving |
| Condition | each Boolean sub-expression, such as each side of `a && b`, was evaluated as both true and false |

A stronger level is harder to reach and demands more of your tests. Line coverage can hide untested decisions. An `if` without an `else` has no line of its own for the false case, so a test that makes the condition true runs every line while never trying the false case.

Here is a function with a one-character defect. It is supposed to return `"positive"` only for numbers above zero:

```cpp
#include <iostream>
#include <string>
#include <vector>

std::string Describe(int n) {
  std::string result = "not positive";
  if (n >= 0) {
    result = "positive";
  }
  return result;
}

struct Case {
  int n;
  std::string expected;
};

int main() {
  const std::vector<Case> cases = {
      {5, "positive"},
      {-3, "not positive"},
      {0, "not positive"},
  };
  for (const Case& c : cases) {
    std::string actual = Describe(c.n);
    if (actual == c.expected) {
      std::cout << "PASS Describe(" << c.n << ")\n";
    } else {
      std::cout << "FAIL Describe(" << c.n << "): expected \"" << c.expected
                << "\", got \"" << actual << "\"\n";
    }
  }
  return 0;
}
```

```output
PASS Describe(5)
PASS Describe(-3)
FAIL Describe(0): expected "not positive", got "positive"
```

Consider the three tests one at a time:

- **Only `Describe(5)`.** Every line of `Describe` runs: the declaration, the `if`, the assignment, and the `return`. Line coverage is 100%. But the `if` has been true and never false, so branch coverage is one outcome out of two. The suite passes, and the bug is untouched.
- **Add `Describe(-3)`.** Now the condition has been both true and false, so branch coverage is 100%. The suite still passes, and the bug is still there.
- **Add `Describe(0)`.** This is the boundary, and only now does the test fail.

So coverage is a floor, not a guarantee. High coverage tells you what the tests never touched. It cannot tell you that the touched code is right. A test with no assertions raises coverage and proves nothing. Reaching a branch is necessary; checking the result, and checking at the boundaries, is what finds defects. Because TDD only adds code to satisfy a failing test, it tends to produce high coverage as a side effect.

Compilers can measure coverage for you. With Clang, compile with instrumentation, run the program, and ask for a report:

```sh
clang++ -std=c++20 -fprofile-instr-generate -fcoverage-mapping describe.cc -o describe
LLVM_PROFILE_FILE=describe.profraw ./describe
llvm-profdata merge -sparse describe.profraw -o describe.profdata
llvm-cov show ./describe -instr-profile=describe.profdata --show-branches=count
llvm-cov report ./describe -instr-profile=describe.profdata
```

On macOS the two `llvm-` tools may need an `xcrun` prefix. For a run with only the `Describe(5)` test, the `show` output marks each line with how many times it ran, and marks each decision with how often each outcome was taken. This is an abridged sample, and the exact layout varies between versions:

```text
    6|      1|std::string Describe(int n) {
    7|      1|  std::string result = "not positive";
    8|      1|  if (n >= 0) {
  ------------------
  |  Branch (8:7): [True: 1, False: 0]
  ------------------
    9|      1|    result = "positive";
   10|      1|  }
   11|      1|  return result;
   12|      1|}
```

Every line ran once, yet `False: 0` shows that the decision was never false: full line coverage, half the branch coverage.

## TDD versus debugging afterward

The conventional approach is to write a large amount of code, then run it, then debug whatever breaks. TDD turns that around:

| | Write everything, then test and debug | Test-driven development |
| --- | --- | --- |
| First test runs | After most of the code exists | Before the first line of code |
| When something fails | Many changes could be the cause; the search area is large | The failure follows a change of a few lines; the search area is small |
| Old behavior | Re-checked by hand, if at all | Re-checked by the whole suite on every step |
| Changing code later | Risky; nothing tells you what broke | Safe; a red test tells you immediately |
| Where you spend effort | Long debugging sessions at the end | Small amounts of thinking at every step |

Early, automated tests matter because the cost of a defect grows with the distance between making the mistake and discovering it. A bug found a minute after you typed it sits in the last three lines. The same bug found a week later is mixed up with everything written since, and you have forgotten what you were thinking.

TDD does not make debugging disappear. A test will sometimes fail for a reason you cannot see, and then the line-by-line debugger is the right tool, with the failing test as your reproduction. What changes is how often that happens and how small the search is when it does.

## Beyond correctness

Finding bugs is only part of what tests do.

- **Tests are an executable specification.** A well-named test case states a requirement and gives an example of how to call the code. Unlike a comment, it fails when the code and the requirement drift apart.
- **Tests give design feedback.** Writing a test first forces you to decide what the function takes and returns before you write it. Code that is hard to test, because it reads input in the middle of a calculation or depends on a global, is telling you its design is tangled. Small functions with clear inputs and outputs are easy to test and easy to understand.
- **Tests make change safe.** The refactor step is only possible because the suite catches a mistake instantly. The same safety net lets you improve old code or add features without fear.
- **Tests guard against regressions.** Every bug you fix can leave behind the test that found it, so it cannot quietly come back.

TDD also has limits. A test can be wrong, so a green suite means the code agrees with the tests, not that it is right. Tests that check how the code works inside, instead of what it does, break whenever you refactor. And large steps defeat the method: if you write thirty tests before any code, you are back to debugging in bulk.

## Recap

- Unit tests automate verification. You write the expected answer once, and the computer compares it on every run, so correctness no longer depends on someone reading output carefully.
- **Test-driven development** writes the test before the code, so each piece of code exists because a test needed it.
- The cycle is **red** (write a small failing test and watch it fail), **green** (write the simplest code that passes everything), **refactor** (clean up while the tests stay green).
- Take small steps, run all tests every time, and never refactor while a test is red.
- Coverage levels run from function to statement (line) to branch to condition. Higher levels demand more of the tests.
- Full line coverage can leave decisions half-tested. Coverage shows what was never run; it does not prove that what ran is correct, so test boundaries and check results.
- Compared with debugging after the fact, TDD shrinks the search area for each failure, protects old behavior, and catches regressions immediately.
- Tests also act as specification, design feedback, and a safety net for change. They can be wrong, and a green suite is not a proof.
