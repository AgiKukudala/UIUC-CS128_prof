---
summary: A design pattern is a named, reusable solution to a recurring coding problem; three small loop patterns, the most-wanted holder, the one-way flag, and the follower, cover many tasks.
---

## Why patterns matter

You have already written this loop several times. Find the largest number in a vector. Decide whether every word in a list is valid. Compare each day's temperature with the day before. The data changes (numbers, words, readings), but the shape of the code stays the same, and each time you rebuild it from memory you risk the same small mistakes: starting a maximum at 0 when every value is negative, forgetting that the first element has no predecessor, resetting a flag you meant to keep.

Writers face the same thing. Novelists rarely invent a plot from nothing. They reach for a familiar shape, such as the hero undone by a flaw or the long journey home, and then adapt it to their story. Programmers do too. A **design pattern** is a named, reusable solution to a problem that keeps coming up. Naming it means you can recognize the problem, recall the solution, and also recall where it goes wrong.

## What a design pattern is

Every design pattern is described by four elements:

| Element | What it tells you |
| --- | --- |
| **Name** | A short handle for the whole idea, so you and other programmers can talk about it in a word or two. |
| **Problem** | The situation the pattern is for, including the context where it applies. |
| **Solution** | An abstract blueprint: the parts involved, how they interact, and what each one is responsible for. |
| **Consequences** | What you gain and what you give up by using the pattern, including its limits and the mistakes it invites. |

The name works as shorthand. Professional programmers use names like Strategy and Factory for patterns that organize whole programs, and saying the name conveys the problem, the solution, and the trade-offs at once. Those larger patterns come much later. This course starts with **micro-design patterns**: small patterns for working through a collection of values.

Two points about the solution element. It is a blueprint, not code to paste. You adapt it to your own types and your own question. And the consequences element is not optional reading: no pattern is universal, and part of using one well is knowing when it does not fit.

## Most-wanted holder

**Problem.** You want the "most wanted" element of a collection: the largest, the smallest, the longest, the earliest, the cheapest.

**Solution.** Create a variable, the **holder**, and initialize it to the first element. Look at every other element. Whenever an element is better than the one in the holder, store it in the holder. After the last element, the holder contains the winner.

```cpp
#include <iostream>
#include <string>
#include <vector>

std::string LongestWord(const std::vector<std::string>& words) {
  std::string most_wanted = words.at(0);
  for (size_t i = 1; i < words.size(); ++i) {
    if (words.at(i).size() > most_wanted.size()) {
      most_wanted = words.at(i);
    }
  }
  return most_wanted;
}

int main() {
  std::vector<std::string> words = {"pear", "banana", "fig", "cherry"};
  std::cout << LongestWord(words) << "\n";
  return 0;
}
```

```output
banana
```

The holder starts as `"pear"` (4 letters). `"banana"` (6) is longer, so it replaces `"pear"`. `"fig"` (3) is not longer. `"cherry"` is also 6 letters, but it is not **longer** than `"banana"`, so the holder keeps `"banana"`.

**Consequences.**

- The collection must not be empty. `words.at(0)` on an empty vector stops your program with an error, so check `words.empty()` first and decide what the function should return in that case.
- The comparison decides ties. With `>`, the first of several equal winners stays in the holder. With `>=`, the last one wins, and the example above would return `"cherry"`.
- Start the holder from a real element, not a made-up value. Initializing a maximum to 0 gives the wrong answer for `{-5, -2, -9}`.
- If you need the element's position rather than the element, hold an **index** instead: `size_t best = 0;` and compare `values.at(i)` with `values.at(best)`.

## One-way flag

**Problem.** You want to know whether a property is true for **every** element of a collection.

**Solution.** Create a `bool` flag and initialize it to `true`. Go through the elements. The first time an element breaks the property, set the flag to `false` and `break`. Never set it back to `true`. After the loop the flag answers the question.

```cpp
#include <iostream>
#include <vector>

bool AllEven(const std::vector<int>& numbers) {
  bool all_even = true;
  for (int number : numbers) {
    if (number % 2 != 0) {
      all_even = false;
      break;
    }
  }
  return all_even;
}

int main() {
  std::cout << std::boolalpha;
  std::cout << AllEven({2, 4, 6}) << "\n";
  std::cout << AllEven({2, 3, 4}) << "\n";
  std::cout << AllEven({}) << "\n";
  return 0;
}
```

```output
true
false
true
```

The flag only ever moves in one direction, which is where the name comes from. Once an element breaks the property, nothing later can repair it.

!!! warning "Common mistake: assigning the flag on every pass"
    It is tempting to write the test as an assignment. This version looks reasonable and gives the wrong answer:

    ```cpp
    bool AllEvenBroken(const std::vector<int>& numbers) {
      bool all_even = true;
      for (int number : numbers) {
        all_even = (number % 2 == 0);   // overwrites an earlier false
      }
      return all_even;
    }
    ```

    For `{2, 3, 4}` the flag becomes `false` at 3 and then `true` again at 4, so the function returns `true`. Only ever assign `false`.

**Consequences.**

- An empty collection leaves the flag `true`. Every element of an empty list is even, in the sense that no element contradicts the claim. That is usually what you want, but check that it is.
- The `break` is an optimization. The flag is already correct without it; the `break` just stops looking once the answer cannot change. In nested loops, `break` leaves only the inner loop, and the flag is still correct.
- The mirror image answers "does **any** element satisfy this?" Start the flag at `false`, set it to `true` on the first match, and break.
- If you need to know **how many** elements break the property, a flag is the wrong tool. Use a counter.

## Follower

**Problem.** You want to compare each element with the one that came just before it: is the sequence in order, did a value drop, did a word repeat.

**Solution.** Keep a variable, the **follower**, that always holds the previous element. Start it as the first element and begin the loop at the second. On each pass, compare the current element with the follower first, and as the **last** step of the loop body assign the current element to the follower, so it is ready for the next pass.

```cpp
#include <iostream>
#include <vector>

bool IsNonDecreasing(const std::vector<int>& values) {
  if (values.empty()) {
    return true;
  }
  int follower = values.at(0);
  bool in_order = true;
  for (size_t i = 1; i < values.size(); ++i) {
    if (values.at(i) < follower) {
      in_order = false;
    }
    follower = values.at(i);
  }
  return in_order;
}

int main() {
  std::cout << std::boolalpha;
  std::cout << IsNonDecreasing({1, 2, 2, 5}) << "\n";
  std::cout << IsNonDecreasing({1, 4, 3, 6}) << "\n";
  std::cout << IsNonDecreasing({}) << "\n";
  std::cout << IsNonDecreasing({7}) << "\n";
  return 0;
}
```

```output
true
false
true
true
```

This function uses two patterns together, a follower and a one-way flag. For `{1, 4, 3, 6}` the loop sees these pairs:

| Pass | `follower` (previous) | `values.at(i)` (current) | Out of order? |
| --- | --- | --- | --- |
| 1 | 1 | 4 | no |
| 2 | 4 | 3 | yes, flag becomes `false` |
| 3 | 3 | 6 | no (flag stays `false`) |

!!! warning "Common mistake: updating the follower too early"
    If the assignment comes before the comparison, you compare each element with itself:

    ```cpp
    bool IsNonDecreasingBroken(const std::vector<int>& values) {
      if (values.empty()) {
        return true;
      }
      int follower = values.at(0);
      bool in_order = true;
      for (size_t i = 1; i < values.size(); ++i) {
        follower = values.at(i);              // too early
        if (values.at(i) < follower) {        // never true
          in_order = false;
        }
      }
      return in_order;
    }
    ```

    This returns `true` for every non-empty vector, including `{1, 4, 3, 6}`.

**Consequences.**

- The collection needs at least one element to start the follower. With exactly one element the loop body never runs, because there are no pairs to compare.
- The assignment `follower = ...` must be the last step of the loop body. If a `continue` or an early branch skips it, the follower falls behind.
- You can get the same effect by comparing `values.at(i)` with `values.at(i - 1)`. The follower still earns its place when you cannot index backward: when you walk a `std::map` or `std::set`, or when you read values one at a time from input.
- Do not write `i < values.size() - 1` to avoid the first element. On an empty vector, `size() - 1` is an unsigned subtraction that wraps around to a huge number. Starting the loop at 1 with a follower avoids the subtraction.

## Choosing and combining patterns

Naming a pattern does three things for you. It gives you a **shared vocabulary**, so "this is a most-wanted holder" tells a reader what the loop is doing before they read it. It **records a best practice**: the version of the loop that has already been debugged, with the edge cases listed. And it forces you to look at the **limits**, because every pattern's consequences are a checklist of questions to ask about your own code.

Before you write a loop over a collection, ask which question you are answering:

| Question | Pattern |
| --- | --- |
| Which element is the biggest, smallest, longest, earliest? | Most-wanted holder |
| Is it true of every element? (or any element?) | One-way flag |
| How does each element compare with the previous one? | Follower |

Then check the consequences: what happens when the collection is empty or has one element, how ties are broken, and what the first iteration should compare against. Many real loops need two patterns at once, as `IsNonDecreasing` did. Reading a loop as a stack of named ideas makes it much easier to write correctly and to debug.

C++ eventually gives you ready-made library versions of some of these loops. Writing them by hand now is how you learn what they do, and the names remain useful long after.

## Recap

- A **design pattern** is a named, reusable solution to a recurring problem. Its four elements are the **name**, the **problem**, the **solution** (an adaptable blueprint), and the **consequences** (trade-offs and limits).
- **Most-wanted holder:** start the holder at the first element, replace it whenever a later element is better. It needs a non-empty collection, and `>` versus `>=` decides ties.
- **One-way flag:** start at `true`, set it to `false` and `break` when an element violates the property, and never set it back. An empty collection leaves it `true`.
- **Follower:** a variable holding the previous element. Compare first, then assign the current element to the follower as the last step of the loop body.
- Check the consequences before using a pattern: empty input, single element, ties, and first-pass behavior.
- Patterns combine. A sortedness check is a follower plus a one-way flag.
