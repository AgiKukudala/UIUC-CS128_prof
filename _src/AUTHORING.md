# Authoring guide for the CS 128 study site

You are writing lessons for a study site. The reader is a student taking
CS 128 (Introduction to Computer Science II, taught in C++ at Illinois). They learn best by
reading a clear explanation and then immediately solving problems on it. They will read
these pages for long stretches while studying, so every lesson has to teach the material
properly on its own and every stated output has to be true.

Each lesson is five Markdown files in `_src/<NN>/`, where `NN` is the lesson's two-digit
folder number:

    _src/NN/lesson.md     the tutorial
    _src/NN/p1.md ... p4.md   four practice problems, easy to hard

A build script turns these into styled HTML, and a verifier compiles and runs the code.
`_src/25/` (Pointers) is a finished lesson. Read all five of its files before you write
anything; match its depth, tone, and format.

## Following the course

The course website sets what each lesson covers and in which order. Use its learning
objectives and headings to decide scope, and teach every objective in your own words.

- Never put any person's name, any due date, or any reference to grading, points, or the
  course autograder into what you write.
- Write **original** practice problems. Do not reuse the course's activities (their names,
  stories, or function names). Problems that practise the same skill with a different task
  are exactly right.

## Where the lesson sits in the course

Lessons are taught in this order (folder number in brackets). Use only C++ features the
student has already met by the time of your lesson, plus what your lesson introduces. For
example, a problem in "Selection" must not need loops, and nothing before "Pointers" may
use pointers. `std::cout` is available from the first lesson; `std::cin` is formally
taught in "Basic input/output" (see the note under *Program problems* below).

Week 1: Playground and question system [57], Howdy, World! [01], Objects, types, and values [02], Type conversions [03], Expressions and statements [04], Selection [05]
Week 2: Iteration [06], Introduction to functions [07], Function overloading [08], structs [09], std::vector and std::string [10], Two-dimensional std::vectors [11]
Week 3: std::map and std::set [12], Writing functions well [13], Navigating the command line [14], Command-line compilation and execution [15], Command-line arguments [16]
Week 4: Basic input/output [17], Line-by-line debugging [18], Introduction to design patterns [19], Compilation and execution in detail [20], Build systems: make [21]
Week 5: Version control: git [22], Exceptions [23], Software and errors [24], Pointers [25], Arrays [26]
Week 6: References and argument passing [27], Testing and debugging [28], Unit testing with Catch2 [29], Test-driven development [30], Introduction to classes [31]
Week 7: Introduction to classes cont. [32], Operator overloading: non-member functions [33], Operator overloading: member functions [34], Streams and input validation [35], Streams and input validation cont. [36]
Week 8: Functions and the stack [37], Allocation of memory to variables on the stack [38], Dynamic allocation of objects on the free store [39], ...free store cont. [40], An implicit contract with the free store manager [41]
Week 9: Two-dimensional arrays on the free store [52], Tools for testing and debugging memory issues [53], ...cont. [54], RAII and dynamic memory in classes [55], ...cont. [56]
Week 10: Copy semantics [47], Copy semantics cont. [48], Function templates part 1 [49], Function templates part 2 [50], Class templates [51]
Week 11: Arrays under the hood [42], Intro to dynamically allocated data structures [43], Singly linked lists part 1 [44], Singly linked lists part 2 [45], Doubly linked lists [46]
Week 12: Introduction to BSTs [72], Building a BST [73], BST find and traversals [74], BST remove [75], BST rule of three [76]
Week 13: Introduction to graphs [67], Graph representations [68], Abstraction of traversal [69], Introduction to graph algorithms [70], More advanced graph algorithms [71]
Week 14: Inheritance [62], The derived object [63], Inclusion polymorphism [64], Inclusion polymorphism cont. [65], Introduction to iterators [66]
Week 15: Building a forward iterator [58], Completing the iterator contract [59], Forward iterators for trees [60], Bidirectional iterators [61]
Proficiency exam extras (after the course): Lambdas and standard algorithms [77], Move semantics and the rule of five [78], Smart pointers [79], Design patterns: strategy, factory, observer, mediator [80]

When a topic is split across a lesson and its "cont." or "part 2", plan both
before writing either, split the material the way the course does, and do not repeat the
same explanation in both. The second lesson can open with two or three sentences of recap.

## lesson.md: the tutorial

```
---
summary: One sentence (15-30 words) saying what the lesson teaches. Shown under the title and on the index.
---

## Why this matters
...
```

No `#` title (the page adds it). Use `##` for main sections and `###` for subsections.
The `##` headings become the page's sidebar navigation, so keep them short (two to six
words) and aim for five to nine of them. The last section must be `## Recap`.

Shape the tutorial like a good textbook chapter:

1. Open with the problem this topic solves, concretely. No "In this lesson we will...".
2. Build up one idea per section. Introduce a term in **bold** the first time and define
   it in that sentence. Follow each idea with a short, complete code example and say in
   plain words what the code does and why the output is what it is.
3. Call out the mistakes people really make with this topic, either inline or in a
   `!!! warning` box, and show what goes wrong.
4. End with `## Recap`: a bullet list of the facts worth remembering.

Length: 1,200 to 2,400 words of prose (code not counted). Big topics can run to 3,000.
The verifier rejects anything under 900.

Writing style: plain, direct, second person ("you"). Short paragraphs. Say the specific
thing; cut filler, hype, and rhetorical questions. Prefer one well-chosen example to three
similar ones. Use a table when comparing things along the same dimensions. Use a
` ```text ` block for a memory diagram or any ASCII drawing (stack frames, linked nodes,
trees); these help a lot in the memory and data-structure lessons. No emoji.

C++ style follows the course (Google style): `PascalCase` functions and types,
`snake_case` variables, `kConstantName` constants, trailing underscore on private data
members (`size_`), two-space indent, braces on every `if`/`else`/loop body, `std::`
written out (never `using namespace std;`), `nullptr` not `NULL`, `'\n'` or `"\n"` over
`std::endl` unless flushing is the point.

### Code blocks in lesson.md

| Fence | Use it for | What the verifier does |
| --- | --- | --- |
| ` ```cpp ` | C++ code | If it contains `int main(`, it must compile with `clang++ -std=c++20 -pedantic-errors` |
| ` ```cpp ` immediately followed by ` ```output ` | A complete program and what it prints | Compiles it, runs it, and requires the output to match exactly |
| ` ```cpp ` then ` ```input ` then ` ```output ` | A program that reads stdin | Same, feeding the input block to stdin |
| ` ```cpp bad ` | Code that is *supposed* to fail to compile | Not compiled; shown with a "Won't compile" badge |
| ` ```cpp nocheck ` | Code that needs headers or files that are not available (Catch2, a multi-file project) | Not compiled |
| ` ```text ` | Diagrams, and sample output that varies from run to run (addresses, garbage values, crash messages) | Nothing |
| ` ```console ` | A terminal session (`$ command` lines followed by output) | Nothing |
| ` ```sh `, ` ```make `, ` ```diff ` | Shell scripts, Makefiles, diffs | Nothing |

Give as many example programs as you can an ` ```output ` block: it is the only way a
stated output is guaranteed true. If a program's behaviour is undefined or depends on the
machine, show it with ` ```text ` and say that the output varies.

Callout boxes use this syntax (the body is indented four spaces; code blocks inside are
indented four spaces too):

```
!!! warning "Common mistake: short title"
    Body text.
```

Types: `note`, `tip`, `warning`, `danger`. Use a few per lesson, not one per section.

## p1.md ... p4.md: the problems

Four problems per lesson, ordered easy to hard (typically easy, medium, medium, hard).
Each must need something the tutorial just taught; a student who skipped the tutorial
should not be able to do them by pattern-matching. Give each a concrete task or small
scenario, not "implement function f".

Every problem file has this exact structure. The `##` headings are parsed by name, so use
these nine names and no other `##` headings (use bold text or `###` inside a section if
you need structure).

````
---
title: Clamp in Place
difficulty: easy            # easy | medium | hard
kind: function              # function | program | concept
---

## Problem
What to write. For kind: function, include the exact signature(s) in a ```cpp block.

## Input
The format and meaning of each input (a bullet per parameter or per input line).

## Expected output
The format and meaning of the output.

## Example 1
```input
...
```
```output
...
```
One or two sentences on why this output is right.

## Example 2
(same three parts; cover an edge case Example 1 does not: empty input, a tie, a duplicate,
a boundary value, an error path)

## Constraints
- Bullet list: value ranges, size limits, what is guaranteed, what is forbidden.

## Hint
A nudge toward the approach that does not give the code away.

## Solution
```cpp
(complete code)
```
A short explanation of the approach and of anything subtle.

## Driver
(kind: function only; never shown on the page)
```cpp
int main() { ... }
```
````

### kind: function

Use this for most lessons from "Introduction to functions" onward: the student writes one
or more functions, a struct, or a class.

- `## Problem` gives the exact signature or class interface in a ` ```cpp ` block.
- Each example's ` ```input ` block shows the setup and call as C++ code, and the
  ` ```output ` block shows what gets printed (see `_src/25/p1.md`).
- `## Solution` holds one ` ```cpp ` block with everything the student would write,
  including its `#include`s. No `main`.
- `## Driver` holds a ` ```cpp ` block with a `main()` that performs exactly the calls
  shown in Example 1, prints exactly Example 1's output, prints a line containing only
  `===`, then does the same for Example 2. The verifier compiles Solution + Driver as one
  file and compares each half of the output with the example's ` ```output ` block. Put
  each example in its own `{ }` scope so names do not collide.

### kind: program

The student writes a whole program that reads standard input and writes standard output.

- Each example's ` ```input ` block is fed to stdin verbatim; the ` ```output ` block must
  match stdout exactly (trailing whitespace is ignored).
- For command-line-argument problems add a ` ```args ` block to the example with the
  arguments on one line (shell quoting); it may be used with or instead of ` ```input `.
- `## Solution` holds one complete program. No `## Driver` section.
- Examples must exit with status 0.
- For lessons taught **before** "Introduction to functions" [07], problems are programs.
  `std::cin` has not been formally taught at that point, so give starter code in
  `## Problem` that declares the variables and reads the input, and say that the student
  writes the rest. Do the same for any lesson before "Basic input/output" [17] whenever
  you choose `kind: program`.

### kind: concept

For lessons that are not about writing C++ (command line, make, git, debuggers, memory
tools, design and testing practice). Keep the same nine sections, but adapt what input and
output mean. Good shapes:

- Input: a directory tree plus a sequence of shell commands. Output: what the last
  command prints.
- Input: a Makefile plus which files changed. Output: the commands `make` runs.
- Input: a short program. Output: what it prints, or which line a tool would flag.
- Input: a sequence of git commands. Output: what `git log --oneline` or `git status
  --short` shows.

`## Solution` is a written answer (it may contain code blocks in any language) that walks
through the reasoning. Whenever the expected output is something a machine can produce,
add a `## Driver` with a ` ```sh ` block: a bash script, run in an empty temporary
directory, that builds the scenario from scratch and prints Example 1's output, a line
containing only `===`, then Example 2's output. The verifier compares these exactly, so
design the scenario to be deterministic (no dates, no commit hashes, sort any listing).
`git`, `make`, and `clang++` are available; git identity and dates are fixed for you.
`valgrind`, `gdb`, and Catch2 are **not** installed, so problems about them cannot have a
driver; get their expected output right by reasoning carefully, and keep it short.

Even in these lessons, prefer `function` or `program` problems wherever the skill can be
exercised in C++ (for example: a memory-tools lesson can ask the student to fix a leaking
function, which the verifier's leak check will confirm).

### What the verifier does with solutions

Solutions (and drivers) are compiled with

    clang++ -std=c++20 -pedantic-errors -Wall -Wextra -Werror

and run under AddressSanitizer and UndefinedBehaviorSanitizer, then run again under the
macOS `leaks` tool. So a solution fails verification if it produces any warning (unused
variable or parameter, signed/unsigned comparison, missing return), reads out of bounds,
uses freed memory, overflows a signed integer, or leaks. Fix the code, not the check. If
you are certain a leak report is a false positive, add `leakcheck: skip` to that problem's
front matter and say so in your final report.

## Verifying

From the `cs128_study/` directory:

    .venv/bin/python build.py verify 26 27 42

Pass only your own lesson numbers. It prints `PASS` or `FAIL` with reasons for each
lesson. Keep fixing and re-running until every one of your lessons passes. When an
example's stated output disagrees with what the program prints, work out which one is
actually right before changing either; do not just paste the program's output over the
example if the program is the thing that is wrong.

Passing the verifier is necessary, not sufficient. Before you finish, reread each lesson
as the student would and check that: the tutorial covers every learning objective on the
course page; each example's explanation matches its input and output; each `## Input`
example shows exactly what the driver runs; the constraints are real and the solution
respects them; and the hard problem is harder than the easy one.

## Boundaries

Only create or edit files inside the `_src/<NN>/` directories for the lessons you were
assigned. Do not edit `build.py`, `assets/`, this guide, or any other lesson's files, and
do not run `build.py` without `verify <your numbers>`; other writers are working in this
tree at the same time. If you think the build script has a bug, describe it in your final
report instead of changing it.
