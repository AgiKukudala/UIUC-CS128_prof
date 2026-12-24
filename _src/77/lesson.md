---
summary: A lambda is a small unnamed function written where you need it. Paired with the standard algorithms, it lets you hand a decision to library code instead of rewriting the loop.
---

## Why pass behavior around

Take a `std::vector<int>` of quiz scores and two small jobs: count the scores above 60, and find the first score below 40. Both are loops with the same skeleton: walk the elements, ask one small question about each, and update something. Only the question changes.

```cpp
#include <iostream>
#include <vector>

int main() {
  std::vector<int> scores = {72, 35, 88, 60, 41, 95};

  int above = 0;
  for (int s : scores) {
    if (s > 60) {
      ++above;
    }
  }

  int first_low = -1;
  for (int s : scores) {
    if (s < 40) {
      first_low = s;
      break;
    }
  }

  std::cout << above << " above 60, first low = " << first_low << "\n";
  return 0;
}
```

```output
3 above 60, first low = 35
```

The score 60 is not above 60, so the count is 3 (72, 88, 95). The first score under 40 is 35.

The standard library already contains the loop skeleton: `std::find` from the iterators lesson takes two iterators and walks the range. What the library cannot know is your question, "above 60" or "below 40". So you pass the question in, as a small function the algorithm calls on each element.

That idea comes from **functional programming**, a style where functions are ordinary values: you can store them in variables, pass them to other functions, and return them from functions. A function that takes another function is called a **higher-order function**, and every algorithm in this lesson is one. C++ lets you write the small function right where you need it, as a **lambda**.

## Anatomy of a lambda

A **lambda expression** creates a function without giving it a name. It has up to four parts:

```text
[capture list](parameters) -> return_type { body }
 ^               ^             ^              ^
 outside names   inputs, like  optional,      what it does
 it may use      a function's  usually left
                               out
```

Here are three lambdas, the last one called on the spot:

```cpp
#include <iostream>

int main() {
  auto square = [](int x) { return x * x; };
  auto add = [](int a, int b) -> int { return a + b; };

  std::cout << square(7) << "\n";
  std::cout << add(2, 3) << "\n";
  std::cout << [](int x) { return x + 1; }(41) << "\n";
  return 0;
}
```

```output
49
5
42
```

The parts work like this:

- `[]` is the capture list. It is empty here, so the body can only use its parameters and its own locals. The next section covers what goes inside.
- `(int x)` is the parameter list, written as for a function.
- `-> int` is the return type. You normally leave it out and the compiler deduces it from the `return` statement.
- `{ ... }` is the body.

A lambda expression produces an **object**, called a **closure**, and you call it with the same `name(arguments)` syntax as a function. Every lambda expression has its own unique type, and you cannot write that type down. That is why a variable holding one is declared with `auto`, and, like any declaration, it ends with a semicolon.

The deduced return type comes from the `return` statements, and they must all agree. If they do not, say which type you mean with `-> type`:

```cpp bad
auto pick = [](int n) {
  if (n > 0) {
    return n;     // int
  }
  return 0.5;     // error: double does not match the earlier int
};
```

Writing `[](int n) -> double { ... }` fixes it, because both returns then convert to `double`.

Unlike an ordinary function, a lambda can be written inside another function, in the middle of a call. That makes it a good fit for the one-use questions you pass to algorithms.

## Captures

A lambda body can see its own parameters and locals. It cannot see the local variables of the function around it unless you list them in the capture list:

```cpp bad
int main() {
  int limit = 60;
  auto above = [](int s) { return s > limit; };  // error: limit is not captured
  return above(70);
}
```

A name in the capture list is **captured**, and there are two ways to do it. Capturing **by value** (`[limit]`) copies the variable into the closure at the moment the lambda is created. Capturing **by reference** (`[&limit]`) makes the lambda refer to the original variable.

```cpp
#include <iostream>

int main() {
  int limit = 60;
  auto by_value = [limit](int s) { return s > limit; };
  auto by_ref = [&limit](int s) { return s > limit; };

  limit = 90;  // changes after both lambdas were created

  std::cout << std::boolalpha << by_value(70) << " " << by_ref(70) << "\n";
  return 0;
}
```

```output
true false
```

`by_value` kept a private copy of 60 from the moment it was created, so 70 is above its limit. `by_ref` reads the real `limit`, which is 90 by the time it runs, so 70 is not.

| Capture list | What the body can use |
| --- | --- |
| `[]` | nothing from outside |
| `[x]` | `x`, as a copy |
| `[&x]` | `x` itself |
| `[x, &y]` | `x` as a copy and `y` itself |
| `[=]` | every outside variable the body uses, each as a copy |
| `[&]` | every outside variable the body uses, each by reference |

Name your captures explicitly when you can. `[=]` and `[&]` save typing but hide which variables the lambda depends on.

A value captured by copy is read-only inside the lambda. Assigning to it is a compile error unless you add the keyword `mutable` after the parameter list. Even then you change only the lambda's own copy, and that copy keeps its value from one call to the next:

```cpp
#include <iostream>

int main() {
  int count = 0;
  auto bump = [count]() mutable {
    ++count;
    return count;
  };

  std::cout << bump() << " " << bump() << " " << bump() << "\n";
  std::cout << "outside: " << count << "\n";
  return 0;
}
```

```output
1 2 3
outside: 0
```

The closure object owns its copy of `count`, so the three calls see 1, 2, 3. The variable in `main` was only the source of the first value and never changes.

!!! warning "Common mistake: capturing by value when you meant by reference"
    If a lambda is supposed to change or report a variable that lives outside it, that variable needs `&`. `[total]() mutable { total += 5; }` compiles, runs, and quietly changes a copy that nobody reads. When the outside variable stays the same after your lambda ran, check the capture list first.

### Dangling reference captures

A reference capture does not keep the variable alive. If the lambda outlives the variable it refers to, the reference **dangles**, exactly like a pointer to a local variable you returned from a function:

```cpp
auto MakeBadBonus() {
  int bonus = 10;
  return [&bonus](int x) { return x + bonus; };  // bonus is destroyed at the closing brace
}

auto MakeGoodBonus() {
  int bonus = 10;
  return [bonus](int x) { return x + bonus; };   // the lambda carries its own copy
}
```

(Writing `auto` as the return type tells the compiler to deduce it from the lambda, whose type you cannot name.)

Calling the lambda from `MakeBadBonus` reads a variable that no longer exists, which is undefined behavior: it may give a plausible number, a garbage number, or crash. Clang warns about this obvious case, but it cannot catch every one. The lambda from `MakeGoodBonus` holds its own copy and is safe. The rule of thumb: **a lambda that will be stored, returned, or called after the current function ends must capture by value.**

## Passing functions around

### A template parameter

Because each lambda has its own unnamed type, a parameter that accepts any callable is a template parameter. You already know function templates; the type to deduce here is "whatever this callable is":

```cpp
#include <iostream>

template <typename Func>
int ApplyTwice(Func f, int x) {
  return f(f(x));
}

int main() {
  int step = 3;
  std::cout << ApplyTwice([](int n) { return n * 2; }, 5) << "\n";
  std::cout << ApplyTwice([step](int n) { return n + step; }, 5) << "\n";
  return 0;
}
```

```output
20
11
```

The first call doubles 5 twice. The second adds the captured `step` of 3 twice. The compiler builds one copy of `ApplyTwice` per lambda type, and since it knows exactly which function will be called, it can usually inline the call.

The standard algorithms are declared the same way, with one template parameter for the iterators and one for the callable. The generic `Find` from the iterators lesson becomes a working `count_if` if you replace `*first == value` with `pred(*first)` and count the matches.

An ordinary function name can be passed anywhere a lambda can. There is also an older style, a function-pointer parameter such as `int (*f)(int)`. It accepts plain functions and lambdas with an empty capture list, but it rejects a lambda that captures anything, because a bare function pointer has nowhere to keep the captured values. A template parameter has no such limit, which is why the library uses one.

### `std::function`

Sometimes you must name the type: to keep different callables in one `std::vector`, to store one in a struct, or to return one from a function that picks it at run time. For that, `<functional>` provides **`std::function`**, a wrapper that can hold any callable with a given signature. The signature goes in the angle brackets as `ReturnType(ParameterTypes)`:

```cpp
#include <functional>
#include <iostream>
#include <vector>

int main() {
  std::vector<std::function<int(int)>> steps;
  steps.push_back([](int x) { return x + 1; });
  steps.push_back([](int x) { return x * 10; });
  int offset = 4;
  steps.push_back([offset](int x) { return x - offset; });

  int value = 2;
  for (const auto& step : steps) {
    value = step(value);
  }
  std::cout << value << "\n";
  return 0;
}
```

```output
26
```

The three lambdas have three different types, but `std::function<int(int)>` lets them share one vector. The value goes 2, 3, 30, 26.

That flexibility has a cost: a `std::function` calls through a layer of indirection and may allocate memory for what it holds. Use a template parameter when a function only needs to call what it receives, and `std::function` when you have to store or return the callable.

### Predicates

A **predicate** is a callable that answers a yes-or-no question by returning `bool`. A **unary** predicate takes one element (`[](int s) { return s > 60; }`). A **binary** predicate takes two and compares them, which is the shape of the sort comparator you will meet shortly.

Treat a predicate as a pure question: the same answer for the same input, and no changes to anything. Algorithms take the callable by value and may copy it, so a predicate that counts its own calls or edits the container gives confusing results.

## Searching and counting

The algorithms in this section and the next three are declared in `<algorithm>`, except where noted. Each takes a half-open range `[first, last)` as two iterators, followed by the callable.

| Algorithm | What it does |
| --- | --- |
| `std::count_if(first, last, pred)` | returns how many elements satisfy `pred` |
| `std::find_if(first, last, pred)` | returns an iterator to the first one that does, or `last` |
| `std::all_of(first, last, pred)` | true if every element does |
| `std::any_of(first, last, pred)` | true if at least one does |
| `std::none_of(first, last, pred)` | true if none does |
| `std::for_each(first, last, fn)` | calls `fn` on every element |

```cpp
#include <algorithm>
#include <iostream>
#include <vector>

bool IsEven(int n) { return n % 2 == 0; }

int main() {
  std::vector<int> scores = {72, 35, 88, 60, 41, 95};

  int above = std::count_if(scores.begin(), scores.end(),
                            [](int s) { return s > 60; });
  int evens = std::count_if(scores.begin(), scores.end(), IsEven);
  auto low = std::find_if(scores.begin(), scores.end(),
                          [](int s) { return s < 40; });
  bool all_pass = std::all_of(scores.begin(), scores.end(),
                              [](int s) { return s >= 35; });
  bool any_perfect = std::any_of(scores.begin(), scores.end(),
                                 [](int s) { return s == 100; });

  std::cout << above << " " << evens << "\n";
  if (low != scores.end()) {
    std::cout << "first low: " << *low << " at index " << (low - scores.begin()) << "\n";
  }
  std::cout << std::boolalpha << all_pass << " " << any_perfect << "\n";
  return 0;
}
```

```output
3 3
first low: 35 at index 1
true false
```

The first line holds the scores above 60 (3) and the even scores (72, 88, 60). `find_if` returns a position, so the program compares it with `end()` before dereferencing it. Every score is at least 35, so `all_of` is true. Nobody scored 100, so `any_of` is false.

!!! warning "Common mistake: dereferencing the result of find_if"
    When nothing matches, `find_if` returns `last`, the one-past-the-end position, and `*last` is undefined behavior. Write `*std::find_if(...)` only when you are certain a match exists. Otherwise store the iterator and compare it with `end()` first.

`all_of`, `any_of`, and `none_of` stop as soon as the answer is known: `all_of` at the first element that fails, `any_of` at the first that passes, as a loop with `break` would. On an empty range `all_of` is `true` (no element breaks the rule), `any_of` is `false`, and `none_of` is `true`.

`std::for_each` calls a function on every element for its effect rather than a result. It is where by-reference captures are at home, since the lambda runs right away while everything it names is alive:

```cpp
#include <algorithm>
#include <iostream>
#include <string>
#include <vector>

int main() {
  std::vector<std::string> names = {"Ana", "Bo", "Cy"};
  std::string joined;
  std::for_each(names.begin(), names.end(),
                [&joined](const std::string& n) { joined += n + ";"; });
  std::cout << joined << "\n";
  return 0;
}
```

```output
Ana;Bo;Cy;
```

For a plain walk over a container, a range-based `for` usually reads better. `for_each` earns its place when you already have a named function to apply.

## Transforming and summing

`std::transform(first, last, out, fn)` applies `fn` to each element in `[first, last)` and writes the results starting at the output iterator `out`. The destination needs room for every result, and there are two safe ways to arrange that: pre-size it so `out.begin()` has space, or pass **`std::back_inserter(out)`** from `<iterator>`, an output iterator that calls `push_back` on each write.

```cpp
#include <algorithm>
#include <iostream>
#include <iterator>
#include <vector>

int main() {
  auto show = [](const std::vector<int>& v) {
    for (int x : v) {
      std::cout << x << " ";
    }
    std::cout << "\n";
  };

  std::vector<int> celsius = {0, 25, 100};

  std::vector<int> fahrenheit;
  std::transform(celsius.begin(), celsius.end(), std::back_inserter(fahrenheit),
                 [](int c) { return c * 9 / 5 + 32; });

  std::vector<int> doubled(celsius.size());
  std::transform(celsius.begin(), celsius.end(), doubled.begin(),
                 [](int c) { return c * 2; });

  std::transform(celsius.begin(), celsius.end(), celsius.begin(),
                 [](int c) { return c + 1; });

  show(fahrenheit);
  show(doubled);
  show(celsius);
  return 0;
}
```

```output
32 77 212
0 50 200
1 26 101
```

The first call grows an empty vector one push at a time. The second fills a vector that already has three slots. The third writes back into its own input.

!!! danger "Writing into an empty vector"
    `std::transform(in.begin(), in.end(), out.begin(), fn)` with an empty `out` is undefined behavior. An iterator is not a promise that space exists. `out.begin()` of an empty vector points at nothing, and `transform` writes through it. Either size `out` first or use `std::back_inserter(out)`.

`std::accumulate(first, last, init)` lives in `<numeric>`, not `<algorithm>`. It starts from `init`, adds each element in order, and returns the total. Its result has the **type of `init`**, and every partial sum is converted to that type along the way. With a fourth argument, a binary callable `op(total_so_far, element)`, it can combine in any way you like.

```cpp
#include <iostream>
#include <numeric>
#include <string>
#include <vector>

int main() {
  std::vector<double> prices = {1.5, 2.5, 3.25};
  std::vector<std::string> words = {"tea", "cocoa", "water"};

  auto truncated = std::accumulate(prices.begin(), prices.end(), 0);
  auto exact = std::accumulate(prices.begin(), prices.end(), 0.0);
  int letters = std::accumulate(words.begin(), words.end(), 0,
                                [](int total, const std::string& w) {
                                  return total + static_cast<int>(w.size());
                                });

  std::cout << truncated << " " << exact << " " << letters << "\n";
  return 0;
}
```

```output
6 7.25 13
```

With `0` as the start, every partial sum is stored as an `int`: 0 + 1.5 becomes 1, then 1 + 2.5 becomes 3, then 3 + 3.25 becomes 6. With `0.0` nothing is lost and the sum is 7.25. The last call adds up the letters (3 + 5 + 5).

!!! warning "Common mistake: an integer start value for doubles"
    `std::accumulate(v.begin(), v.end(), 0)` on a `std::vector<double>` compiles without a warning and returns an `int` with the fractions lost. Start from `0.0` when the elements are `double`.

Functional languages have names for these. `std::transform` is **map**, applying a function to every element. Keeping the elements that satisfy a predicate is **filter**, which the removal algorithms below perform. `std::accumulate` is **fold** (also called reduce), collapsing a sequence into one value.

## Sorting with a comparator

`std::sort(first, last)` orders a range using `<`. To choose a different order, pass a **comparator**: a binary predicate `comp(a, b)` that returns `true` when `a` must come **before** `b`. As the iterators lesson explained, `std::sort` needs random access iterators, so it works on a `std::vector` but not on a `std::list`.

```cpp
#include <algorithm>
#include <functional>
#include <iostream>
#include <string>
#include <vector>

struct Runner {
  std::string name;
  int seconds;
};

int main() {
  std::vector<Runner> field = {{"Ivy", 312}, {"Omar", 287}, {"Lena", 312}, {"Kai", 265}};

  std::sort(field.begin(), field.end(), [](const Runner& a, const Runner& b) {
    if (a.seconds != b.seconds) {
      return a.seconds < b.seconds;
    }
    return a.name < b.name;
  });

  for (const Runner& r : field) {
    std::cout << r.name << " " << r.seconds << "\n";
  }

  std::vector<int> v = {4, 9, 1, 7};
  std::sort(v.begin(), v.end(), std::greater<int>());
  for (int x : v) {
    std::cout << x << " ";
  }
  std::cout << "\n";
  return 0;
}
```

```output
Kai 265
Omar 287
Ivy 312
Lena 312
9 7 4 1
```

The comparator takes `const Runner&` parameters so no `Runner` is copied on each comparison. It orders by time, and when two times are equal it falls back to the name, which puts Ivy before Lena. The second sort uses `std::greater<int>()` from `<functional>`, a ready-made comparator meaning "`a > b`", to order the integers from largest to smallest.

`std::sort` is not **stable**: elements that compare as equal may end up in any order. Use `std::stable_sort` if ties must keep their order, or add a tie-breaker as above.

### Why `<` and not `<=`

A comparator must be a **strict ordering**: `comp(x, x)` has to be `false` for every `x`. For two equal elements neither goes before the other, so the answer to "does `a` go before `b`?" must be no in both directions. A comparator written with `<=` answers yes in both:

```cpp nocheck
// Compiles, but is undefined behavior as soon as the data has duplicates:
std::vector<int> v = {3, 1, 3, 2, 3};
std::sort(v.begin(), v.end(), [](int a, int b) { return a <= b; });
```

The compiler accepts this and the program may even seem to work. The language only promises results for a valid ordering, so with a bad comparator the sort may leave the data unsorted, run past the end of the range, or crash on the day the input contains a repeated value.

The same trap is a comparator that returns a number. `return a - b;` is how some languages write a comparison, but in C++ the result converts to `bool`, and every nonzero difference becomes `true`, so `comp(3, 5)` and `comp(5, 3)` are both true. Write `a < b`, or `a > b` for the reverse order.

## Removing elements

To delete the elements that satisfy a predicate, you might reach for `std::remove_if(first, last, pred)`. It does not delete anything. Algorithms receive iterators, not the container, so they cannot change its size. `remove_if` slides the elements you want to keep to the front, in their original order, and returns an iterator to the end of the kept part. What sits after that point is unspecified. You finish the job by calling the container's `erase` on the leftover tail:

```cpp
#include <algorithm>
#include <iostream>
#include <vector>

int main() {
  std::vector<int> v = {5, 12, 7, 20, 3, 18};

  auto new_end = std::remove_if(v.begin(), v.end(), [](int x) { return x < 10; });
  std::cout << "size after remove_if: " << v.size() << "\n";
  std::cout << "kept: " << (new_end - v.begin()) << "\n";

  v.erase(new_end, v.end());
  std::cout << "size after erase: " << v.size() << "\n";
  for (int x : v) {
    std::cout << x << " ";
  }
  std::cout << "\n";
  return 0;
}
```

```output
size after remove_if: 6
kept: 3
size after erase: 3
12 20 18
```

The vector is still six elements long after `remove_if`; only the erase makes it shorter. The one-line form `v.erase(std::remove_if(v.begin(), v.end(), pred), v.end());` is the **erase-remove idiom**, common in existing C++. C++20 added `std::erase_if(v, pred)`, which does both steps in one call.

!!! warning "Common mistake: remove_if without erase"
    Calling `std::remove_if` and ignoring its result leaves the container the same size, with the unwanted values shuffled into the tail. Many compilers warn that the return value is discarded. Always do something with the returned iterator, normally pass it to `erase`.

This is also the safe way to remove many elements. Erasing one element at a time inside a loop is easy to get wrong, because each erase invalidates the iterators at and after that position, and it shifts the remaining elements once per removal. (`std::list` has its own member `remove_if` that erases for you, since unlinking a node shifts nothing.)

## Algorithm or plain loop?

An algorithm call names what the code does: `std::count_if` says "counting" before you read the lambda. There is no index to start in the wrong place, no `<=` to mistype, and the same call works on every container. Algorithms stop early where a loop with `break` would, and they are no faster than a hand-written loop, because both do the same work.

A named lambda can be reused with several algorithms, and the call sites then read like a sentence:

```cpp
#include <algorithm>
#include <iostream>
#include <string>
#include <vector>

struct Parcel {
  std::string label;
  int minutes_late;
};

int main() {
  std::vector<Parcel> parcels = {{"A12", 0}, {"B07", 25}, {"C33", 5}, {"D41", 40}};
  int grace = 10;

  auto is_late = [grace](const Parcel& p) { return p.minutes_late > grace; };

  int late_count = std::count_if(parcels.begin(), parcels.end(), is_late);
  auto first = std::find_if(parcels.begin(), parcels.end(), is_late);

  std::cout << late_count << " late, first: " << first->label << "\n";
  return 0;
}
```

```output
2 late, first: B07
```

A plain loop is the better tool when the body carries state from one element to the next, or must stop and report several things at once. A running balance that has to report where it first went negative is an example:

```cpp
#include <iostream>
#include <vector>

int main() {
  std::vector<int> changes = {50, -20, -40, 30, -60};
  int balance = 0;
  int overdrawn_at = -1;
  for (int i = 0; i < static_cast<int>(changes.size()); ++i) {
    balance += changes[i];
    if (balance < 0) {
      overdrawn_at = i;
      break;
    }
  }
  std::cout << "overdrawn at index " << overdrawn_at << " with balance " << balance << "\n";
  return 0;
}
```

```output
overdrawn at index 2 with balance -10
```

An algorithm version would need a lambda that updates `balance` as it goes, which breaks the rule that predicates only answer questions. A loop says it directly. Prefer a loop, too, when the lambda would grow past a few lines.

| You need to... | Reach for | Header |
| --- | --- | --- |
| count, find, or test elements by a rule | `count_if`, `find_if`, `all_of`, `any_of`, `none_of` | `<algorithm>` |
| do something with every element | `for_each` | `<algorithm>` |
| compute a new value for each element | `transform` | `<algorithm>` |
| combine all elements into one value | `accumulate` | `<numeric>` |
| put elements in an order | `sort`, `stable_sort` | `<algorithm>` |
| delete elements by a rule | `remove_if` then `erase` | `<algorithm>` |
| name the type of any callable, or use `std::greater` | `std::function` | `<functional>` |
| append results with `transform` | `std::back_inserter` | `<iterator>` |

## Recap

- A **lambda** `[captures](parameters) -> return_type { body }` is an unnamed function written in place. It makes a closure object of its own unnamed type, so you store it with `auto`. Every `return` must have the same type.
- `[x]` copies `x` when the lambda is created, `[&x]` refers to the original, and `[=]` and `[&]` capture everything used. A copy is read-only unless the lambda is `mutable`, and even then only the lambda's own copy changes.
- A by-reference capture does not keep its variable alive. A lambda that is stored, returned, or called later must capture by value, or the reference dangles.
- A function takes any callable through a **template parameter**. A function-pointer parameter rejects capturing lambdas. `std::function<R(Args)>` from `<functional>` stores or returns callables of different types, at some run-time cost.
- A **predicate** returns `bool` and should only answer a question. A binary predicate is a comparator.
- `count_if`, `find_if`, `all_of`, `any_of`, `none_of`, and `for_each` are in `<algorithm>`. `find_if` returns `last` when nothing matches, so check before dereferencing. `all_of` and `none_of` are true on an empty range; `any_of` is false.
- `transform` needs room in its output: pre-size the destination or use `std::back_inserter` (`<iterator>`). `accumulate` (`<numeric>`) returns the type of its start value, so use `0.0` for doubles.
- `std::sort` takes a comparator meaning "a goes before b", and it must be a strict ordering: `<`, never `<=`, never `a - b`. It is not stable; `stable_sort` is.
- `remove_if` only moves the kept elements forward and returns the new end. Call `erase(new_end, end)` to shrink the container, or use `std::erase_if` in C++20.
- Choose an algorithm when its name states your intent. Choose a loop when the body carries state, needs several results, or would need a lambda with side effects.
