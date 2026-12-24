---
summary: Good functions are small, do one thing, work at one level of abstraction, have honest names, take few parameters, avoid side effects, and never repeat code.
---

## Why function quality matters

Imagine a program that works, but all of it lives in one `main` that is 200 lines long. A bug shows up in the average calculation. To find it, you have to read all 200 lines, because nothing says where the averaging starts or stops. To fix it, you have to avoid disturbing the other lines that share its variables. To check the fix, you have to run the entire program and study its output.

Functions solve all three problems. A function gives a piece of logic a **name**, which makes the code readable. It can be **called** from many places, which makes it reusable. And it can be run on its own with chosen inputs, which makes it testable. If you do not know where a bug is, a well-built program lets you narrow it down to one small function.

Having functions is not enough, though. A 150-line function with a vague name is just `main` in disguise. This lesson covers the habits that make a function worth having. They are guidelines drawn from professional practice, not laws of the language: the compiler accepts bad functions happily, and a person has to judge.

## Small functions that do one thing

The Google C++ Style Guide, which this course follows, suggests that a function longer than about 40 lines is a candidate for splitting. In practice, good functions are usually far shorter, often under 15 lines. Two quick signs that a function is too big:

- **Deep nesting.** Loops inside `if`s inside loops. Aim for an indentation depth of one or two.
- **Long blocks.** The body of an `if` or a loop that runs to many lines. A good block is a single line, often a function call, because the called function's name documents what happens.

Size is a symptom. The cause is usually that the function does more than one thing. The **Single Responsibility Principle** (SRP) says each function should have one well-defined job and therefore one reason to change. Compare "compute the average" with "print the average". If you decide the report should look different, you should not have to touch the averaging code. If you decide to ignore the lowest score when averaging, you should not have to touch the printing code. A function that does both has two reasons to change, and every edit risks breaking the other half.

A quick test: describe the function in one sentence without using "and". "Returns the average of the scores" passes. "Computes the average, finds the highest score, and prints a report" does not, and it needs to be split.

## Extracting a function

Here is a program that works but does everything in `main`. It reports on a list of exam scores, and a score of 60 or more counts as passing:

```cpp
#include <iostream>
#include <vector>

int main() {
  std::vector<int> scores = {72, 95, 58, 88, 41, 66};

  int total = 0;
  for (int score : scores) {
    total += score;
  }
  double average =
      static_cast<double>(total) / static_cast<double>(scores.size());

  int highest = scores[0];
  for (int score : scores) {
    if (score > highest) {
      highest = score;
    }
  }

  int passing = 0;
  for (int score : scores) {
    if (score >= 60) {
      ++passing;
    }
  }

  std::cout << "Average: " << average << "\n";
  std::cout << "Highest: " << highest << "\n";
  std::cout << "Passing: " << passing << " of " << scores.size() << "\n";
  return 0;
}
```

```output
Average: 70
Highest: 95
Passing: 4 of 6
```

To refactor (change the structure without changing the behavior), repeat these steps for each chunk of code that does a nameable job:

1. Pick a chunk, such as the loop that adds up the scores.
2. Decide what it needs (the variables it reads become **parameters**) and what it produces (the **return value**).
3. Move it into a function named for what it does.
4. Replace the original chunk with a call, then rebuild and confirm the output is unchanged.

After three extractions, plus one for the passing rule and one for the printing, the program looks like this:

```cpp
#include <iostream>
#include <vector>

const int kPassingScore = 60;

bool IsPassing(int score) {
  return score >= kPassingScore;
}

double Average(const std::vector<int>& scores) {
  int total = 0;
  for (int score : scores) {
    total += score;
  }
  return static_cast<double>(total) / static_cast<double>(scores.size());
}

int Highest(const std::vector<int>& scores) {
  int highest = scores[0];
  for (int score : scores) {
    if (score > highest) {
      highest = score;
    }
  }
  return highest;
}

int CountPassing(const std::vector<int>& scores) {
  int count = 0;
  for (int score : scores) {
    if (IsPassing(score)) {
      ++count;
    }
  }
  return count;
}

void PrintReport(const std::vector<int>& scores) {
  std::cout << "Average: " << Average(scores) << "\n";
  std::cout << "Highest: " << Highest(scores) << "\n";
  std::cout << "Passing: " << CountPassing(scores) << " of " << scores.size()
            << "\n";
}

int main() {
  std::vector<int> scores = {72, 95, 58, 88, 41, 66};
  PrintReport(scores);
  return 0;
}
```

```output
Average: 70
Highest: 95
Passing: 4 of 6
```

The output is identical, and that is the point. The parameter type `const std::vector<int>&` lets a function look at a vector without copying it and promises not to change it; copy that pattern for now and the details will come in a later lesson. Each function is short, `main` is just a few lines, and the rule for "passing" now lives in exactly one place.

The functions also assume the vector is not empty: `Highest` reads `scores[0]`, and `Average` would divide by a size of 0. A function's contract (what it needs from its caller) is part of its design. When a function has such a requirement, state it in a comment, or check for it, so a later reader does not have to guess.

## One level of abstraction

A function should read like a short outline in which every line is a step of about the same size. The **level of abstraction** is how much detail a line shows: "print the report" is high-level, "add `score` to `total`" is low-level. All statements in a function should sit one level below the function's own name. Mixing levels makes a function hard to follow, because the reader keeps changing gears:

```cpp
void PrintReport(const std::vector<int>& scores) {
  std::cout << "Average: " << Average(scores) << "\n";   // high level: a named step
  int count = 0;                                         // low level: loop details
  for (int score : scores) {
    if (score >= 60) {
      ++count;
    }
  }
  std::cout << "Passing: " << count << "\n";
}
```

The first line calls a named step, while the lines after it spell out how counting works. The fix is the one you already saw: move the counting into `CountPassing`, and every line of `PrintReport` becomes a high-level step. Think of a recipe. "Make lasagna" lists "prepare the sauce, make the cheese mixture, assemble, bake". It does not list "blanch the tomatoes" in between; that belongs inside "prepare the sauce". Your program's functions form the same kind of tree:

```text
main
└── PrintReport             what a report contains
    ├── Average             how to average
    ├── Highest             how to find the largest
    └── CountPassing        how to count
        └── IsPassing       the rule for passing
```

You read from the top until you know what you need, and you only open a lower function when you care about its details.

## Naming functions

A function's name is its documentation, and it is the part the caller reads every time. Long, descriptive names are fine; `CountPassing` beats `Cnt`. A few conventions help:

- **Actions get verb phrases:** `PrintReport`, `FindHighest`, `RemoveDuplicates`.
- **Yes/no questions start with `Is` or `Has`:** `IsPassing(score)`, `HasDuplicates(values)`. A call like `if (IsPassing(score))` then reads like a sentence.
- **Use one word for one idea.** If searches are called `Find...` in one place, do not call another one `Get...` or `Locate...`.
- **Avoid empty words** such as `Process`, `Handle`, `DoStuff`, `Data`, or `Check`. They could describe anything, so they describe nothing.
- **The name must tell the truth.** A function called `Average` that also modifies something is lying.

| Weak name | Better name | Why |
| --- | --- | --- |
| `Process(scores)` | `CountPassing(scores)` | Says what is computed |
| `Check(score)` | `IsPassing(score)` | A yes/no question reads as a question |
| `Calc(r)` | `CircleArea(radius)` | Says what, and what the parameter means |
| `GetAverage(scores)` that also prints | `Average(scores)` plus `PrintAverage(scores)` | One name per job |

## Few parameters, no flags

Every parameter is something the reader must understand and every caller must supply in the right order. Fewer is better:

| Parameters | Name | Advice |
| --- | --- | --- |
| 0 | niladic | Ideal, though often impractical |
| 1 | monadic | Common and easy. Usually asks a question about the argument (`IsPassing(score)`) or transforms it (`Average(scores)`) |
| 2 | dyadic | Fine when the two belong together or have a natural order, such as `Power(base, exponent)` |
| 3 | triadic | Needs thought. Each extra parameter multiplies the number of cases to test |
| 4 or more | polyadic | Requires strong justification |

When several parameters travel together, bundle them in a `struct` (which you met earlier). A circle's center is one idea, not two numbers:

```cpp
struct Point {
  double x;
  double y;
};

struct Circle {
  Point center;
  double radius;
};

Circle MakeCircle(double x, double y, double radius);   // three parameters
Circle MakeCircle(Point center, double radius);         // two, and clearer
```

A **flag parameter** is a `bool` that selects between two behaviors. It is a sign that the function does two things. It also makes calls unreadable, because `true` means nothing at the call site. Split the function in two:

```cpp
#include <iostream>
#include <string>

// Before: Greeting("visitor", true)   -- true what?
std::string FormalGreeting(const std::string& name) {
  return "Good evening, " + name + ".";
}

std::string CasualGreeting(const std::string& name) {
  return "Hey, " + name + "!";
}

int main() {
  std::cout << FormalGreeting("visitor") << "\n";
  std::cout << CasualGreeting("visitor") << "\n";
  return 0;
}
```

```output
Good evening, visitor.
Hey, visitor!
```

Each call now says exactly what it does, and each function has one job.

## Side effects

A **side effect** is anything a function does besides computing and returning its result: printing, reading input, or changing a variable that lives outside the function. A function with no side effects depends only on its parameters, so the same arguments always give the same answer. That makes it easy to understand, reuse, and test.

Hidden state breaks that guarantee. This function changes a **global variable**, one declared outside every function, each time it is called:

```cpp
#include <iostream>

int next_ticket = 0;

int TicketNumber(int row) {
  next_ticket = next_ticket + 1;   // side effect: changes state outside the function
  return row * 100 + next_ticket;
}

int main() {
  std::cout << TicketNumber(7) << "\n";
  std::cout << TicketNumber(7) << "\n";
  return 0;
}
```

```output
701
702
```

The same call gave two different answers. To predict `TicketNumber(7)`, you have to know how many times anything has called it before, and a test of it can only pass when run in the right order.

The most common side effect is printing from a function that is supposed to compute:

```cpp
double Average(const std::vector<int>& scores) {
  int total = 0;
  for (int score : scores) {
    total += score;
  }
  double average = static_cast<double>(total) / static_cast<double>(scores.size());
  std::cout << "Average: " << average << "\n";   // surprise!
  return average;
}
```

Anyone who calls this just to get a number also gets text on the screen. The function now has two jobs, and the program can no longer reuse the calculation without the printing. Separate them: `Average` returns a number, and `PrintReport` prints.

This does not mean functions may never print. `PrintReport` exists to print, and its name says so. The rule is that a function should do what its name announces and nothing more. Names like `Print...`, `Save...`, and `Reset...` tell the reader to expect an effect. Names like `Average` and `IsPassing` promise a plain calculation.

## Don't repeat yourself

When the same logic appears in several places, a change must be made in every copy, and it is easy to miss one. This is the **DRY** principle: Don't Repeat Yourself. When you spot copied code, put it in a function.

```cpp
#include <iostream>

const int kMinScore = 0;
const int kMaxScore = 100;

bool IsValidScore(int score) {
  return score >= kMinScore && score <= kMaxScore;
}

void ReportScore(int score) {
  if (IsValidScore(score)) {
    std::cout << score << ": ok\n";
  } else {
    std::cout << score << ": invalid\n";
  }
}

int main() {
  ReportScore(72);
  ReportScore(105);
  ReportScore(-3);
  return 0;
}
```

```output
72: ok
105: invalid
-3: invalid
```

If the maximum score changes to 120, you edit one constant. Without `IsValidScore`, each `score < 0 || score > 100` test scattered through the program would need its own edit, and any copy you missed would silently disagree with the rest.

!!! tip "Do not split for its own sake"
    Splitting is a means to readability, not a goal. A function whose name says no more than its single line (`Add(a, b)` wrapping `a + b`) adds a name to remember and nothing else. Extract a function when the name tells the reader something the code does not, or when the code is used in more than one place.

## Recap

- Functions give code a name (readable), let you reuse it, and let you test it alone. A function with a vague name and 150 lines gives you none of that.
- Keep functions small. About 40 lines is the point where the style guide says to start asking whether to split; most functions should be much shorter, with an indentation depth of one or two and one-line blocks.
- A function does **one thing** (the Single Responsibility Principle). If you cannot describe it without "and", split it by extracting new functions.
- To refactor, extract a chunk into a function, replace the chunk with a call, and confirm the behavior is unchanged.
- Every statement in a function should be at one level of abstraction, one level below the function's name, so the program reads like a top-down outline.
- Name functions with verb phrases (`CountPassing`), use `Is` or `Has` for yes/no questions, be consistent, and avoid empty names like `Process`.
- Prefer few parameters: zero to two is comfortable, three needs thought. Group related values in a `struct`.
- Replace a `bool` flag parameter with two separate functions.
- A function with **no side effects** depends only on its inputs. A function may have side effects, but its name must say so.
- **Don't repeat yourself**: put repeated logic in one function so a change is made in one place.
