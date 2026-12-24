---
summary: Catch2 is a C++ unit-testing framework. You write TEST_CASEs from REQUIRE and CHECK assertions, share setup with SECTIONs, and run everything from one executable that reports each failure.
---

## Why use a framework

The hand-built tests from the last lesson worked, but every test program needed the same plumbing: a `Check` helper, a `main` that calls each test, printing code, and a way to tell pass from fail. They also lacked things you quickly miss. You cannot run one test by name. A failing check shows only the values you remembered to print. There is no summary, and no exit status that a script can read.

A **testing framework** supplies all of that. It is a library that gives you macros for writing tests and a program that finds, runs, and reports them. This lesson uses **Catch2**. You write **test cases**, each a named group of assertions about your code. A collection of test cases for one piece of code is a **test suite**. Catch2 generates the `main` function, runs every test case, and prints a report.

## Setting up Catch2

Catch2 comes as a single header, `catch.hpp`. A typical project keeps the code under test and the tests apart:

```text
project/
  includes/average.hpp    declares the function under test
  src/average.cc          defines it
  tests/catch.hpp         the Catch2 header
  tests/catch_main.cc     generates main for the test program
  tests/tests.cc          your test cases
```

The function under test in this lesson is `Average`, which returns the mean of a vector as a `double` and throws `std::invalid_argument` if the vector is empty:

```cpp
double Average(const std::vector<int>& values);
```

Exactly one file in the test program asks Catch2 to generate `main`. It defines `CATCH_CONFIG_MAIN` before including the header:

```cpp nocheck
// tests/catch_main.cc
#define CATCH_CONFIG_MAIN
#include "catch.hpp"
```

The header is large, so it is slow to compile. Keeping it in its own file means you compile it once and reuse the object file while you edit `tests.cc`. Your program's own `main` is not part of the test build: there can be only one `main`, and Catch2 supplies this one.

```console
$ clang++ -std=c++20 -c tests/catch_main.cc -o catch_main.o
$ clang++ -std=c++20 -Iincludes -Itests src/average.cc tests/tests.cc catch_main.o -o run_tests
$ ./run_tests
```

!!! note "Catch2 versions"
    This lesson uses the single-header form, `#include "catch.hpp"` with `CATCH_CONFIG_MAIN`, which is Catch2 version 2. Version 3 splits the library: you write `#include <catch2/catch_test_macros.hpp>`, link against `Catch2::Catch2WithMain` instead of defining `CATCH_CONFIG_MAIN`, and spell the floating-point helper `Catch::Approx`. The macros you write inside tests are the same in both.

## Your first test case

A test case is written with the `TEST_CASE` macro. Its first argument is a name, its second is a string of tags, and its body is ordinary C++ containing assertions:

```cpp nocheck
// tests/tests.cc
#include "average.hpp"
#include "catch.hpp"

#include <stdexcept>

TEST_CASE("Average of several values", "[average]") {
  REQUIRE(Average({2, 4, 6}) == 4.0);
  REQUIRE(Average({1, 2}) == 1.5);
}

TEST_CASE("Average of one value is that value", "[average][edge]") {
  REQUIRE(Average({7}) == 7.0);
}

TEST_CASE("Average of an empty vector is an error", "[average][error]") {
  REQUIRE_THROWS_AS(Average({}), std::invalid_argument);
}
```

You never call these test cases. Each `TEST_CASE` registers itself before `main` runs, and Catch2's `main` runs them all. The name should describe a behavior, and every name in the program must be unique. Tags are words in square brackets; a test case can have several, and you use them to run a subset.

When everything passes, the report is short:

```text
===============================================================================
All tests passed (4 assertions in 3 test cases)
```

Suppose `Average` had been written with integer division, so that `Average({1, 2})` returns `1.0`. The report then points at the failure:

```text
-------------------------------------------------------------------------------
Average of several values
-------------------------------------------------------------------------------
tests/tests.cc:6
...............................................................................

tests/tests.cc:8: FAILED:
  REQUIRE( Average({1, 2}) == 1.5 )
with expansion:
  1.0 == 1.5

===============================================================================
test cases: 3 | 2 passed | 1 failed
assertions: 4 | 3 passed | 1 failed
```

Read it from the top: the test case name, the file and line, the assertion exactly as you wrote it, and then the **expansion**, which shows the actual values on each side of the comparison. That is the main advantage over a hand-written check, which only knows what you told it to print. The program also exits with a nonzero status when any assertion fails, so a script can tell.

## REQUIRE and CHECK

Catch2 has a family of assertion macros. Each has a `REQUIRE` form and a `CHECK` form, and the two forms differ only in what a failure does.

| Macro | Passes when | On failure |
| --- | --- | --- |
| `REQUIRE(expr)` | `expr` is true | stops the current test case (or section) |
| `CHECK(expr)` | `expr` is true | records the failure and keeps going |
| `REQUIRE_FALSE(expr)`, `CHECK_FALSE(expr)` | `expr` is false | same as above |
| `REQUIRE_THROWS(expr)` | evaluating `expr` throws anything | same as above |
| `REQUIRE_THROWS_AS(expr, type)` | `expr` throws `type` (or a class derived from it) | same as above |
| `REQUIRE_THROWS_WITH(expr, message)` | `expr` throws and `what()` equals `message` | same as above |
| `REQUIRE_NOTHROW(expr)` | `expr` throws nothing | same as above |

Use `REQUIRE` when the lines after it make no sense if it fails, such as checking the size before indexing. Use `CHECK` for independent facts, so that one run shows every failure instead of only the first:

```cpp nocheck
TEST_CASE("Average is not rounded", "[average]") {
  CHECK(Average({2, 4}) == 4.0);
  CHECK(Average({10}) == 10.0);
  REQUIRE(Average({1, 2}) == 2.0);
  CHECK(Average({3}) == 3.0);
}
```

With the correct `Average`, the first `CHECK` fails (the mean is 3.0) and the run continues. The second `CHECK` passes. The `REQUIRE` fails (the mean is 1.5) and stops the test case, so the last `CHECK` never runs and is not counted. The report lists both failures with their expansions.

Write the comparison directly inside the macro: `REQUIRE(Average(v) == 4.0)`, not `REQUIRE(bool_variable)`. Catch2 takes the expression apart so it can print both sides. The price is that it cannot take apart `&&` or `||`:

```cpp nocheck
REQUIRE(a == 1 && b == 2);      // compile error: chained comparisons are not supported
REQUIRE(a == 1);                // write two assertions instead
REQUIRE(b == 2);
```

### Floating-point values

`0.1 + 0.2` is not exactly `0.3` in binary floating point, so comparing doubles with `==` is fragile. `Approx` compares within a tolerance:

```cpp nocheck
TEST_CASE("floating point", "[float]") {
  CHECK(0.1 + 0.2 == 0.3);                           // fails
  CHECK(0.1 + 0.2 == Approx(0.3));                   // passes
  CHECK(1.0 / 3.0 == Approx(0.3333).margin(0.001));  // passes
  CHECK(1.0 / 3.0 == Approx(0.3333));                // fails
}
```

The first failure prints `0.3 == 0.3`. The two numbers differ in the digits the report does not show, which is exactly why you use `Approx`. The default tolerance of `Approx` is a small fraction of the value, too tight for `0.3333` versus one third, so the last check also fails. `.margin(0.001)` sets an absolute tolerance. Choose a margin that fits the precision the specification promises.

Other types work with `==` as well. Catch2 prints strings with quotes and vectors with their contents, for example `{ 1, 2, 3 } == { 1, 2, 4 }`, which makes a mismatch easy to spot.

## Testing exceptions

Error paths need tests as much as normal paths, and the exception macros make them short:

```cpp nocheck
TEST_CASE("Average rejects an empty vector", "[average][error]") {
  REQUIRE_THROWS(Average({}));
  REQUIRE_THROWS_AS(Average({}), std::invalid_argument);
  REQUIRE_THROWS_WITH(Average({}), "cannot average zero values");
  REQUIRE_NOTHROW(Average({1}));
}
```

Each macro checks something different. `REQUIRE_THROWS` accepts any exception. `REQUIRE_THROWS_AS` checks the type, and `REQUIRE_THROWS_WITH` checks the message text exactly. `REQUIRE_NOTHROW` confirms that valid input does not throw. When the specification names an exception type, test for that type, not for `std::exception`, which would also pass for a different mistake.

When one of these fails, the report says why. Here the function threw `std::out_of_range` but the test expected `std::invalid_argument`, then a function that did not throw at all, then a message with an extra `!`:

```text
  REQUIRE_THROWS_AS( Pick({1}, 5), std::invalid_argument )
due to unexpected exception with message:
  bad index

  REQUIRE_THROWS_AS( NoThrow(5), std::invalid_argument )
because no exception was thrown where one was expected:

  REQUIRE_THROWS_WITH( Pick({1}, 5), "bad index!" )
with expansion:
  "bad index" equals: "bad index!"
```

## Sections

Often several tests need the same starting data. You could copy the setup into each test case, or you could use **sections**. A `SECTION` is a named block inside a test case:

```cpp nocheck
TEST_CASE("vector operations", "[vector]") {
  std::vector<int> values = {1, 2, 3};

  SECTION("push_back grows the vector") {
    values.push_back(4);
    REQUIRE(values.size() == 4);
  }
  SECTION("clear empties the vector") {
    values.clear();
    REQUIRE(values.empty());
  }
  SECTION("the data starts at three elements") {
    REQUIRE(values.size() == 3);
  }
}
```

Catch2 runs the test case once per section, starting at the top each time, and enters only one section on each pass. Code outside the sections therefore runs again for every pass, so each section gets a fresh `values` and never sees another section's changes. The third section passes even though the first two modify the vector.

Code before and after the sections runs on every pass. This trace makes the order visible, using sections that nest:

```cpp nocheck
TEST_CASE("trace", "[trace]") {
  std::cout << "setup\n";
  SECTION("A") { std::cout << "  A\n"; }
  SECTION("B") {
    std::cout << "  B\n";
    SECTION("B1") { std::cout << "    B1\n"; }
    SECTION("B2") { std::cout << "    B2\n"; }
  }
  SECTION("C") { std::cout << "  C\n"; }
  std::cout << "cleanup\n";
}
```

```text
setup
  A
cleanup
setup
  B
    B1
cleanup
setup
  B
    B2
cleanup
setup
  C
cleanup
```

There is one pass per innermost section: A, then B with B1, then B with B2, then C. Each pass runs `setup` first and `cleanup` last. A failed `REQUIRE` stops only the pass it is in; Catch2 still runs the remaining sections afterwards.

## Running and organizing tests

The test program takes command-line arguments that choose what runs:

| Command | What it does |
| --- | --- |
| `./run_tests` | runs every test case |
| `./run_tests "[edge]"` | runs test cases tagged `[edge]` |
| `./run_tests "Average of one value is that value"` | runs the test case with that exact name |
| `./run_tests "~[error]"` | runs everything except test cases tagged `[error]` |
| `./run_tests -l` | lists the test cases and their tags without running them |
| `./run_tests -s` | also shows the assertions that passed |
| `./run_tests -a` | stops after the first failed assertion |

Listing the example suite prints:

```text
All available test cases:
  Average of several values
      [average]
  Average of one value is that value
      [average][edge]
  Average of an empty vector is an error
      [average][error]
3 test cases
```

A few habits keep a suite readable:

- Name each test case for the behavior it checks, so a failure report reads like a broken requirement.
- Test one behavior per test case. Several assertions about that behavior are fine.
- Keep test cases independent. Any one must pass when run alone and in any order.
- Give tests tags that describe their purpose, such as `[edge]` and `[error]`.

!!! warning "Common mistake: setting up Catch2 wrongly"
    Two files that both define `CATCH_CONFIG_MAIN` fail at link time with duplicate symbol errors, and no file defining it fails with undefined symbols. Two test cases with the same name make the program stop at startup with `TEST_CASE( "..." ) already defined`.

## Tests that catch bugs

A test suite is good when it passes on correct code and fails on wrong code. The first half is easy. The second half is the skill. For each assertion, ask which bug it would catch. If you cannot name one, the assertion is probably not earning its place:

```cpp nocheck
REQUIRE(Average({2, 4}) == Average({2, 4}));   // can never fail
REQUIRE(Average({2, 4}) == 3.0);               // fails on a wrong divisor or a wrong sum
```

Take the expected value from the specification, never by running the code and copying what it printed. Otherwise the test just records the bug.

To check your suite, imagine plausible mistakes: an off-by-one boundary, a `<` that should be `<=`, a forgotten case, the wrong exception type. Ask whether some test would fail for each. You can even make the mistake on purpose and confirm that a test fails. The practice problems for this lesson automate that idea with the shape from the last lesson: your test function is handed the implementation to test, and it must return `true` for the correct version and `false` for each faulty one.

Functions that modify their arguments need fresh data for every check, which is what a `SECTION` gives you. If you reuse one vector across checks, an earlier call can leave data behind that makes a later check pass or fail for the wrong reason. Test what the code does as seen from outside, its return values, its changes to arguments, and its exceptions, rather than how it does it internally.

## Recap

- Catch2 is a testing framework. `#define CATCH_CONFIG_MAIN` before including `catch.hpp` in exactly one file makes it generate `main`.
- `TEST_CASE("name", "[tag]")` defines a test case that registers itself. Names must be unique and should describe a behavior.
- `REQUIRE` stops the test case (or section) on failure. `CHECK` records the failure and continues. Both come in `_FALSE` forms and in exception forms.
- `REQUIRE_THROWS`, `REQUIRE_THROWS_AS(expr, type)`, `REQUIRE_THROWS_WITH(expr, message)`, and `REQUIRE_NOTHROW` test error paths. Test for the specific exception type the specification names.
- Write the comparison directly in the macro so the report shows both values. Avoid `&&` and `||` inside it. Use `Approx` for floating-point comparisons.
- `SECTION`s share setup: the test case runs once per innermost section, from the top each time, so sections do not affect one another.
- Run subsets with a tag or name on the command line, and list tests with `-l`.
- Judge a suite by whether it passes on correct code and fails on each plausible bug: ask what mistake each assertion would catch, and take expected values from the specification.
