---
summary: Loops repeat a block of code while a condition holds; learn while, do-while, and for, and use break and continue to change a loop's flow.
---

## Why loops matter

Suppose you want to print the numbers 1 through 5. Five output statements will do it. Printing 1 through 1,000 that way is absurd, and printing 1 through *n*, where *n* is only known when the program runs, is impossible. Many real tasks share this shape: keep asking until the user types something valid, keep halving a value until it is small enough, add up every number in a range.

An **iteration statement**, usually just called a **loop**, repeats a block of code. The repeated block is the loop's **body**, and one pass through the body is one **iteration**. After each iteration the loop tests a **condition**, a boolean expression, to decide whether to go around again.

C++ gives you three loops: `while`, `do`-`while`, and `for`. Any of them can do the job of any other. They differ in two things: where the condition is checked, and where the bookkeeping (setting up, updating) is written. Learning to pick the one that reads most naturally is half of this lesson. The other half is `break` and `continue`, which let you leave a loop early or skip part of an iteration.

## The while loop

A **while loop** checks its condition *before* every iteration, including the first:

```cpp
while (condition) {
  // body
}
```

If the condition is `true`, the body runs and then the condition is checked again. If it is `false`, the loop ends and execution continues after the closing brace. Because the check comes first, a `while` loop may run **zero times**: if the condition is already false, the body is skipped entirely.

Every well-behaved loop has three parts: something that **sets up** the state before the loop, a **condition** that depends on that state, and an **update** inside the body that moves the state toward making the condition false. Here a balance doubles each year until it reaches 1,000:

```cpp
#include <iostream>

int main() {
  int balance = 100;
  int years = 0;
  while (balance < 1000) {
    balance = balance * 2;
    years = years + 1;
    std::cout << "year " << years << ": " << balance << "\n";
  }
  std::cout << "reached " << balance << " after " << years << " years\n";
  return 0;
}
```

```output
year 1: 200
year 2: 400
year 3: 800
year 4: 1600
reached 1600 after 4 years
```

Tracing the condition by hand is the best way to understand any loop. Before each iteration `balance < 1000` is checked against the current value:

| Check number | `balance` | `balance < 1000` | What happens |
| --- | --- | --- | --- |
| 1 | 100 | true | body runs, balance becomes 200 |
| 2 | 200 | true | body runs, balance becomes 400 |
| 3 | 400 | true | body runs, balance becomes 800 |
| 4 | 800 | true | body runs, balance becomes 1600 |
| 5 | 1600 | false | loop ends |

The body ran four times but the condition was evaluated five times. If `balance` had started at 5,000, the first check would already be false, the body would never run, and the program would report 0 years.

Use a `while` loop when you cannot say in advance how many iterations you need, and the loop is driven by something changing: a value converging, a counter running out, data being consumed.

!!! warning "Common mistake: a loop that never ends"
    If nothing in the body changes what the condition depends on, the condition never becomes false:

    ```cpp
    int count = 0;
    while (count < 5) {
      std::cout << count << "\n";   // forgot ++count: prints 0 forever
    }
    ```

    This is an **infinite loop**. It compiles and runs happily. If you start one by accident, press Ctrl-C in the terminal to stop the program. A stray semicolon causes the same thing, because it makes the loop body empty: `while (count < 5);` spins on the condition and nothing ever changes `count`.

## The do-while loop

A **do-while loop** runs its body first and checks the condition afterward:

```cpp
do {
  // body
} while (condition);
```

The body is guaranteed to run **at least once**, even when the condition is false from the start. Note the semicolon after the closing parenthesis: unlike a `while` loop, a `do`-`while` statement needs it.

The classic use is asking for input and validating it. You cannot know whether the input is acceptable until you have read it, so you must read first and test second:

```cpp
#include <iostream>

int main() {
  int x = -1;
  do {
    std::cout << "Enter a positive number:\n";
    std::cin >> x;
  } while (x <= 0);
  std::cout << "You entered " << x << "\n";
  return 0;
}
```

```input
-4
0
7
```

```output
Enter a positive number:
Enter a positive number:
Enter a positive number:
You entered 7
```

Here `std::cin >> x` reads the next whitespace-separated integer from standard input into `x`; a later lesson covers input in full. The `input` block shows the three lines the user types; typed input is not echoed in the output below it. The prompt appears three times: `-4` and `0` fail `x <= 0`, and `7` finally passes.

The variable `x` is declared **before** the loop. A variable declared inside the braces belongs to the body, and the body's scope has ended by the time the condition is evaluated:

```cpp bad
do {
  int x = 0;          // x only exists inside the braces
  std::cin >> x;
} while (x <= 0);     // error: use of undeclared identifier 'x'
```

## The for loop

Counting through a range is so common that C++ has a loop with the bookkeeping built into its header. A **for loop** has three parts separated by semicolons:

```cpp
for (initialization; condition; step) {
  // body
}
```

The parts run in a fixed order:

1. The **initialization** runs once, before anything else.
2. The **condition** is checked. If it is false, the loop ends.
3. The **body** runs.
4. The **step** runs, then execution jumps back to step 2.

This `for` loop prints the squares of 1 through 5:

```cpp
#include <iostream>

int main() {
  for (int i = 1; i <= 5; ++i) {
    std::cout << i << " squared is " << i * i << "\n";
  }
  return 0;
}
```

```output
1 squared is 1
2 squared is 4
3 squared is 9
4 squared is 16
5 squared is 25
```

It is exactly the same loop you could write with `while`, with the three pieces gathered in one place so you can see the whole counting scheme at a glance:

```cpp
int i = 1;            // initialization
while (i <= 5) {      // condition
  std::cout << i << " squared is " << i * i << "\n";
  ++i;                // step
}
```

The control variable declared in the initialization (`i` above) is **scoped to the loop**: it exists only for the loop and disappears afterward. Using it past the closing brace is a compile error. You can modify it in the body, but doing so makes the loop hard to read; a reader assumes only the step changes it.

The step is not limited to `++i`. A `for` loop can count down or skip:

```cpp
#include <iostream>

int main() {
  for (int i = 10; i > 0; i -= 3) {
    std::cout << i << " ";
  }
  std::cout << "\n";
  return 0;
}
```

```output
10 7 4 1 
```

### Counting correctly

Two details decide how many times a counting loop runs: where it starts and whether the condition uses `<` or `<=`.

| Loop header | Values of `i` | Iterations |
| --- | --- | --- |
| `for (int i = 0; i < 5; ++i)` | 0, 1, 2, 3, 4 | 5 |
| `for (int i = 0; i <= 5; ++i)` | 0, 1, 2, 3, 4, 5 | 6 |
| `for (int i = 1; i <= 5; ++i)` | 1, 2, 3, 4, 5 | 5 |

Getting this wrong by one is the famous **off-by-one error**. When a loop runs one time too many or too few, check the boundary first.

!!! warning "Common mistake: counting down with an unsigned variable"
    An `unsigned int` can never be negative; subtracting 1 from 0 wraps around to a huge positive number. So this loop never ends, because `i >= 0` is always true:

    ```cpp
    for (unsigned int i = 3; i >= 0; --i) {   // i >= 0 is always true
      std::cout << i << "\n";
    }
    ```

    Use a plain `int` for loop counters unless you have a reason not to. Mixing a signed counter with an unsigned bound (`i < kLimit` where `kLimit` is `unsigned`) draws a warning when you compile with `-Wall -Wextra`, so keep the two types the same.

### Loops inside loops

A loop's body can contain another loop. The inner loop runs to completion on every iteration of the outer one:

```cpp
#include <iostream>

int main() {
  for (int row = 1; row <= 3; ++row) {
    for (int col = 1; col <= row; ++col) {
      std::cout << "*";
    }
    std::cout << "\n";
  }
  return 0;
}
```

```output
*
**
***
```

For `row == 1` the inner loop prints one star, for `row == 2` two, and for `row == 3` three. The newline belongs to the outer loop, so it prints once per row.

## Accumulating a result

Most loops exist to build up an answer: a sum, a count, a largest value. The pattern is always the same. Declare the **accumulator** before the loop with its starting value, then update it inside the body.

```cpp
#include <iostream>

int main() {
  int sum = 0;
  for (int i = 1; i <= 10; ++i) {
    sum += i;
  }
  std::cout << "sum = " << sum << "\n";
  return 0;
}
```

```output
sum = 55
```

`sum` starts at 0 because adding to 0 changes nothing. If you declared `int sum = 0;` *inside* the body, you would get a fresh `sum` set to 0 on every iteration, and the total would be lost each time. A counter works the same way: start at 0 and `++count` each time something qualifies.

## Choosing a loop

| | `while` | `do`-`while` | `for` |
| --- | --- | --- | --- |
| Condition checked | before each iteration | after each iteration | before each iteration |
| Fewest iterations | 0 | 1 | 0 |
| Where setup and update live | before the loop and in the body | before the loop and in the body | in the header |
| Reach for it when | the count is unknown and a state change ends the loop | you must act once before you can test (prompt, then validate) | you are counting through a known range |

## Loop control: break and continue

Two statements change the normal flow of any of the three loops.

**`break`** ends the loop immediately. Execution continues with the first statement after the loop. This finds the first number whose square is greater than 50 and stops there:

```cpp
#include <iostream>

int main() {
  for (int i = 1; i <= 100; ++i) {
    if (i * i > 50) {
      std::cout << "first square over 50: " << i << " (" << i * i << ")\n";
      break;
    }
  }
  return 0;
}
```

```output
first square over 50: 8 (64)
```

Without `break`, the loop would keep going to 100 and print a line for every later number. A common pattern pairs `break` with `while (true)`, a loop that is infinite on purpose and ends from inside. This one adds up numbers until it reads a 0, called a **sentinel** value because it signals the end of the data:

```cpp
#include <iostream>

int main() {
  int total = 0;
  while (true) {
    int value = 0;
    std::cin >> value;
    if (value == 0) {
      break;
    }
    total += value;
  }
  std::cout << "total = " << total << "\n";
  return 0;
}
```

```input
5
12
-2
0
```

```output
total = 15
```

**`continue`** ends only the *current iteration* and moves on to the next one. The rest of the body is skipped. This prints 1 through 10 except the multiples of 3:

```cpp
#include <iostream>

int main() {
  for (int i = 1; i <= 10; ++i) {
    if (i % 3 == 0) {
      continue;
    }
    std::cout << i << " ";
  }
  std::cout << "\n";
  return 0;
}
```

```output
1 2 4 5 7 8 10 
```

When `i` is 3, 6, or 9, `continue` skips the `std::cout` line. In a `for` loop it still runs the step (`++i`) before the next check. Where `continue` jumps depends on the kind of loop:

| Loop | `continue` jumps to |
| --- | --- |
| `for` | the step, then the condition |
| `while` | the condition |
| `do`-`while` | the condition |

That table hides a trap. In a `while` loop, `continue` skips everything left in the body, including an update you wrote at the bottom:

```cpp
int i = 0;
while (i < 10) {
  if (i % 3 == 0) {
    continue;       // jumps to the condition; ++i below never runs for i == 0
  }
  std::cout << i << " ";
  ++i;
}
```

At `i == 0` the `continue` fires, `i` never changes, and the loop spins forever. Put the update before the `continue`, or use a `for` loop:

```cpp
#include <iostream>

int main() {
  int i = 0;
  while (i < 10) {
    ++i;
    if (i % 3 == 0) {
      continue;
    }
    std::cout << i << " ";
  }
  std::cout << "\n";
  return 0;
}
```

```output
1 2 4 5 7 8 10 
```

Finally, `break` and `continue` affect only the **innermost** loop that contains them. Here `break` ends the inner loop once `col` passes `row`, but the outer loop carries on with the next row:

```cpp
#include <iostream>

int main() {
  for (int row = 1; row <= 3; ++row) {
    for (int col = 1; col <= 5; ++col) {
      if (col > row) {
        break;
      }
      std::cout << col;
    }
    std::cout << "\n";
  }
  return 0;
}
```

```output
1
12
123
```

!!! tip "Use break and continue sparingly"
    If a loop's condition can express when to stop, put it in the condition: a reader looks there first. Reach for `break` when the stopping point is found in the middle of the body (a search that has found its answer), and for `continue` when skipping makes the body simpler than wrapping everything in an `if`.

## Mistakes to watch for

**Off-by-one boundaries.** Decide whether the last value should be included, then choose `<` or `<=` to match. Trace the first and last iteration by hand.

**Updating nothing.** Every `while` loop needs something in its body that moves the condition toward false. If the program hangs, suspect this first.

**`=` where you meant `==`.** `while (x = 5)` assigns 5 to `x` and is always true. Compilers usually warn; read the warnings.

**An accumulator declared in the wrong place.** Variables you need after the loop (or between iterations) must be declared before it.

**Expecting a `while` loop to run at least once.** If the condition starts false, the body is skipped. If you need one guaranteed pass, use `do`-`while`.

## Recap

- A **loop** repeats its body while a condition is true. One pass is an **iteration**.
- `while (condition) { ... }` checks the condition before each iteration and may run zero times.
- `do { ... } while (condition);` runs the body first, so it runs at least once; it ends with a semicolon, and variables used in the condition must be declared outside the loop.
- `for (init; condition; step) { ... }` gathers setup, test, and update in one header. The init runs once; the step runs after each body.
- A `for` loop's control variable is scoped to the loop. Prefer `int` counters: an `unsigned` counter that counts down while testing `i >= 0` never ends.
- Choose `while` when the number of iterations depends on changing state, `do`-`while` to act before testing, and `for` to count through a range.
- The **accumulator** pattern: declare the result before the loop with its starting value, update it in the body.
- `break` leaves the innermost loop immediately; `continue` skips to the next iteration of the innermost loop. In a `while` loop, `continue` also skips any update left in the body.
- Trace loops by hand, and check boundaries to avoid off-by-one errors and infinite loops.
