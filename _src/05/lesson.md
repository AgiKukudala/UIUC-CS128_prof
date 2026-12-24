---
summary: Selection statements let a program choose which code to run; learn if, else, and else if, how to write readable conditions with De Morgan's laws, and when switch and fall-through apply.
---

## Why programs need to choose

Every program you have written so far runs the same statements in the same order every time. Real programs react. A checkout page charges shipping only on small orders, a thermostat starts the heater only when the room is cold, and a ticket kiosk charges a different price to a child and to an adult. Each of these needs the program to look at a value while it runs and pick what to do.

**Selection** statements make that choice. A selection statement evaluates a **condition**, an expression that is true or false, and runs different code depending on the answer. C++ has two: `if` (with its `else` forms) and `switch`. This lesson covers both, shows how to write conditions that a reader can follow, and explains the main trap in `switch`: forgetting where a case ends.

## The if statement

An `if` statement runs a block of code only when its condition is true:

```cpp
if (condition) {
  // runs only when condition is true
}
```

When the condition is true, the block runs. When it is false, the block is skipped and the program continues after the closing brace. Most conditions use the relational and equality operators (`<`, `<=`, `>`, `>=`, `==`, `!=`), which produce a `bool`, often combined with `&&`, `||`, and `!`.

```cpp
#include <iostream>

int main() {
  int days_late = 3;
  int fee_cents = 0;
  if (days_late > 0) {
    fee_cents = 25 * days_late;
  }
  std::cout << "fee: " << fee_cents << " cents\n";
  return 0;
}
```

```output
fee: 75 cents
```

Because `days_late` is 3, the condition `days_late > 0` is true, and the fee is set to 75. With `days_late` at 0 the body would be skipped and the program would print `fee: 0 cents`.

A condition can be any expression that converts to `bool`. As you saw with type conversions, a number is `false` when it is 0 and `true` otherwise, so `if (count)` compiles. Prefer `if (count != 0)`, which says what you mean.

The course follows the Google C++ style for `if`:

- Always use curly braces, even around a single statement.
- Put one space between `if` and the opening parenthesis, and one space before the opening brace.
- Put no spaces just inside the parentheses.
- End the line after the opening brace, and put the closing brace on its own line.

!!! warning "Common mistake: = instead of =="
    A single `=` assigns. It does not compare. The assignment `x = 5` is an expression whose value is 5, which converts to `true`, so the condition is always true and `x` is overwritten:

    ```cpp
    #include <iostream>

    int main() {
      int x = 0;
      if (x = 5) {
        std::cout << "taken, x is " << x << "\n";
      }
      return 0;
    }
    ```

    ```output
    taken, x is 5
    ```

    Compilers usually warn about this. Read the warning when you see it.

A stray semicolon causes a similar bug. In `if (x > 5);` the semicolon is an empty statement that becomes the whole body of the `if`. The block after it is not controlled by the condition at all and runs every time.

## else and else if

An `else` block runs when the condition is false. Exactly one of the two blocks runs.

To choose among more than two outcomes, chain conditions with `else if`. C++ tests them from top to bottom, runs the block of the **first** true condition, and skips everything after it. A final `else` with no condition catches everything that was left over:

```cpp
#include <iostream>

int main() {
  int age = 70;
  int price = 0;
  if (age < 13) {
    price = 5;
  } else if (age >= 65) {
    price = 7;
  } else {
    price = 12;
  }
  std::cout << "price: " << price << "\n";
  return 0;
}
```

```output
price: 7
```

`age < 13` is false, so the chain moves on. `age >= 65` is true, so `price` becomes 7, and the final `else` never gets a turn.

If you leave off the braces, an `else` attaches to the nearest `if` above it, which is often not the one the indentation suggests. Always using braces removes that problem entirely.

!!! warning "Common mistake: branches in the wrong order"
    Because the first true condition wins, a chain whose conditions overlap must test the most specific one first. In this program the second branch can never run, since any score of at least 90 is also at least 70:

    ```cpp
    #include <iostream>

    int main() {
      int score = 95;
      if (score >= 70) {
        std::cout << "pass\n";
      } else if (score >= 90) {
        std::cout << "distinction\n";
      }
      return 0;
    }
    ```

    ```output
    pass
    ```

    Swap the two branches, testing `score >= 90` first, and the program prints `distinction`.

## Writing readable conditions

A condition that is correct but hard to read is a bug waiting to happen. A few habits keep conditions clear.

**Name the pieces.** When a condition mixes several ideas, store each idea in a `bool` variable with a descriptive name, and combine the names:

```cpp
#include <iostream>

int main() {
  int age = 15;
  bool has_id = false;
  bool has_guardian = true;
  bool is_late_show = false;

  bool is_adult_with_id = age >= 18 && has_id;
  bool is_teen_with_guardian = age >= 13 && has_guardian && !is_late_show;

  if (is_adult_with_id || is_teen_with_guardian) {
    std::cout << "admit\n";
  } else {
    std::cout << "turn away\n";
  }
  return 0;
}
```

```output
admit
```

The `if` line now reads like the rule it implements. Once you have learned functions, you can move a named condition into a function with a descriptive name, which does the same job with even less clutter at the call site.

**Do not compare a `bool` with `true` or `false`.** Write `if (is_open)` rather than `if (is_open == true)`, and `if (!is_open)` rather than `if (is_open == false)`. A comparison already produces a `bool`, so you can store it directly: `bool is_even = n % 2 == 0;` needs no `if` around it.

**Keep nesting shallow.** If an inner `if` is the only thing inside an outer `if`, combine them with `&&`. `if (has_ticket && seat_free)` is easier to read than two nested blocks, and you can reach for nesting only when something has to happen between the two checks.

**Order chains deliberately.** When the conditions in a chain cannot overlap, put the common case first so readers meet it first. When they can overlap, the order decides which block runs, so put the narrowest condition first.

**Separate branches for different actions, one condition for the same action.** If three situations need three different responses, use three branches. If they all trigger the same response, join them with `||` into one condition (naming the parts if it gets long) instead of copying the body into three branches.

## De Morgan's laws

Sometimes you know the rule for when something is allowed and need the opposite: when it is rejected. **De Morgan's laws** tell you how to negate a combined condition:

```text
!(A || B)   is the same as   !A && !B
!(A && B)   is the same as   !A || !B
```

To negate a combined condition, negate each part and swap `&&` with `||`. This truth table confirms the two laws for every combination of values:

| A | B | `!(A && B)` | `!A || !B` | `!(A || B)` | `!A && !B` |
| --- | --- | --- | --- | --- | --- |
| true | true | false | false | false | false |
| true | false | true | true | false | false |
| false | true | true | true | false | false |
| false | false | true | true | true | true |

In words: a package ships only if it is light **and** small. It does not ship when it is not light **or** not small, because failing either requirement is enough.

Negating a comparison replaces it with its opposite. These pairs are the ones to know:

| Condition | Its negation |
| --- | --- |
| `x < y` | `x >= y` |
| `x <= y` | `x > y` |
| `x == y` | `x != y` |

Putting both together simplifies a range check. A percentage is valid when `p >= 0 && p <= 100`. The invalid case is the negation:

```cpp
#include <iostream>

int main() {
  int percent = 150;
  std::cout << std::boolalpha;
  std::cout << !(percent >= 0 && percent <= 100) << "\n";
  std::cout << (percent < 0 || percent > 100) << "\n";
  return 0;
}
```

```output
true
true
```

Both lines agree, and the second is easier to read: no outer negation and no double thinking about "not within the range".

!!! warning "Common mistake: forgetting to flip && and ||"
    `!(a && b)` is not `!a && !b`. Pushing the `!` inside without swapping the operator changes the meaning. With `a` true and `b` false:

    ```cpp
    #include <iostream>

    int main() {
      bool a = true;
      bool b = false;
      std::cout << std::boolalpha;
      std::cout << !(a && b) << "\n";
      std::cout << (!a && !b) << "\n";
      std::cout << (!a || !b) << "\n";
      return 0;
    }
    ```

    ```output
    true
    false
    true
    ```

    The first and third lines match, as De Morgan's law promises. The second does not.

Often you do not need to negate at all. If you only need to run code when a condition fails, an `else` branch already does that.

## The switch statement

When you choose among many outcomes by comparing a single value with several constants, an `else if` chain repeats the variable's name on every line. A **switch** statement names it once:

```cpp
switch (expression) {
  case value1: {
    // runs when expression equals value1
    break;
  }
  case value2: {
    // runs when expression equals value2
    break;
  }
  default: {
    // runs when expression matches none of the cases
    break;
  }
}
```

The `expression` after `switch` is evaluated once. Control jumps to the `case` label whose value equals it. The `break` statement ends the switch and moves on to whatever follows the closing brace. The `default` label is optional and catches everything that matches no case; include it unless you have a reason not to.

```cpp
#include <iostream>

int main() {
  char light = 'Y';
  switch (light) {
    case 'R': {
      std::cout << "stop\n";
      break;
    }
    case 'Y': {
      std::cout << "slow down\n";
      break;
    }
    case 'G': {
      std::cout << "go\n";
      break;
    }
    default: {
      std::cout << "broken light\n";
      break;
    }
  }
  return 0;
}
```

```output
slow down
```

`light` holds `'Y'`, so control jumps to `case 'Y'`, prints `slow down`, and `break` leaves the switch. If `light` held `'X'`, no label would match and the `default` block would run.

A few rules constrain what a switch can do:

- The expression must be an integer type, a `char`, a `bool`, or an enumeration. You cannot switch on a `double` or a `std::string`.
- Each case label must be a constant known at compile time: a literal, or a `constexpr` constant. An ordinary variable is not allowed.
- A switch only tests **equality**. It cannot test a range such as `score >= 90`, so ranges belong in `if`.
- Put each case body in braces. A declaration inside a case without braces can be jumped over by a later label, which is an error.

```cpp bad
int main() {
  int n = 1;
  int limit = 3;
  switch (n) {
    case limit:               // error: case value must be a constant
      break;
    case 1:
      int doubled = n * 2;    // error: later case labels jump past this initialization
      break;
    case 2:
      break;
  }
  return 0;
}
```

Use this table to decide between the two forms:

| | `if` / `else if` | `switch` |
| --- | --- | --- |
| What it can test | Any condition: ranges, combinations, any type | Equality of one integer, `char`, `bool`, or enumeration value against constants |
| Reads best when | The conditions have different shapes | One variable takes many distinct values |
| Cases run together by accident | Never | Yes, if you forget `break` |

## Fall-through

The `break` is what ends a case. Without it, execution does not stop at the end of the matching case. It continues into the statements of the **next** case, whether or not that label matches, and carries on until it meets a `break` or the end of the switch. This is **fall-through**.

!!! warning "Common mistake: a missing break"
    Here the first case lacks a `break`, so a choice of 1 runs two cases:

    ```cpp
    #include <iostream>

    int main() {
      int choice = 1;
      switch (choice) {
        case 1: {
          std::cout << "start\n";
        }
        case 2: {
          std::cout << "options\n";
          break;
        }
        default: {
          std::cout << "unknown\n";
          break;
        }
      }
      return 0;
    }
    ```

    ```output
    start
    options
    ```

    The output has a line for case 2 even though `choice` is 1.

Fall-through is occasionally exactly what you want. The first useful form lets several labels share one body. Stack the labels with nothing between them:

```cpp
#include <iostream>

int main() {
  char letter = 'e';
  switch (letter) {
    case 'a':
    case 'e':
    case 'i':
    case 'o':
    case 'u': {
      std::cout << "vowel\n";
      break;
    }
    default: {
      std::cout << "not a vowel\n";
      break;
    }
  }
  return 0;
}
```

```output
vowel
```

The second form is cumulative behavior, where each level does its own work and then also does everything the next level down does. Here a higher access level includes the abilities of the lower ones:

```cpp
#include <iostream>

int main() {
  int role = 2;
  switch (role) {
    case 3: {
      std::cout << "delete\n";
      [[fallthrough]];
    }
    case 2: {
      std::cout << "edit\n";
      [[fallthrough]];
    }
    case 1: {
      std::cout << "view\n";
      break;
    }
    default: {
      std::cout << "no access\n";
      break;
    }
  }
  return 0;
}
```

```output
edit
view
```

A role of 2 enters at `case 2`, prints `edit`, falls into `case 1`, prints `view`, and stops at that `break`. A role of 3 would print all three lines. The attribute `[[fallthrough]];` marks the fall-through as deliberate, so a reader (and a compiler that checks for missing breaks) knows it is not a mistake. Whenever you fall through on purpose, mark it this way or with a comment.

## Recap

- **Selection** statements run code depending on a condition. `if` runs a block when the condition is true; `else` runs when it is false; `else if` chains test conditions top to bottom, and the first true one wins.
- Always use braces. Use `==` to compare, not `=`, and no semicolon directly after the condition.
- When conditions in a chain overlap, put the narrowest one first.
- Keep conditions readable: name the pieces with `bool` variables, never compare to `true` or `false`, and keep nesting shallow.
- **De Morgan's laws:** `!(A && B)` is `!A || !B`, and `!(A || B)` is `!A && !B`. Negate each part and swap the operator. Negating `<` gives `>=`, not `>`.
- A **switch** compares one integer, `char`, `bool`, or enumeration value for equality with compile-time constants. It cannot test ranges, strings, or `double`s.
- A `break` ends a case. Without it, execution **falls through** into the next case, whether or not its label matches.
- Fall-through is useful for stacking labels over one body and for cumulative levels. Mark an intentional one with `[[fallthrough]];`.
- Add a `default` case, and put each case body in braces.
