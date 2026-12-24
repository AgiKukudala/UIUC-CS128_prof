---
summary: A four-phase process for solving programming tasks, the difference between syntax and semantics, and a line-by-line tour of your first complete C++ program, Howdy, World!
---

## Why this matters

Ask a friend to make you a sandwich and they will fill in everything you left out: where the bread is, how thick to cut it, which knife to use. A computer fills in nothing. It does exactly what your instructions say, in the order they say it, and when a step is missing it cannot ask what you meant. Programming is writing instructions precise enough for a machine with no common sense to carry out.

Think of a recipe, not an order. "Cook me chicken piccata" is an order. A recipe lists the ingredients, the amounts, and the steps in sequence. Every program you write is a recipe.

Two skills matter from the first day. One is a method for turning a vague task into precise instructions, so you are never staring at an empty editor with no idea where to start. The other is knowing the exact rules of the language you write the instructions in. This lesson gives you a four-phase process for the first, the vocabulary of C++ grammar for the second (syntax, semantics, tokens, expressions, and statements), and then takes apart the smallest useful C++ program piece by piece.

## A four-phase process

Experienced programmers rarely start by typing code. The process below is simple enough to use on every problem in this course:

| Phase | The question it answers | What it produces |
| --- | --- | --- |
| Analysis | What exactly is being asked? | A clear statement of requirements and special cases |
| Design | What is the plan? | Steps in plain words, independent of any language |
| Implementation | Does the code do what the plan says? | Tests, code, and a program that passes the tests |
| Repeat | What did we learn? | A better understanding and a refined solution |

To see them work, take a small task. A bakery sells muffins for 3 dollars each. Write a program that prints what four muffins cost, in exactly this form: `4 muffins cost $12`.

### Analysis

Read the task and ask four questions. What is the problem? What do I know? What process leads from what I know to the answer? Are there special cases or limits?

Here, the output is a single line in a fixed format. You know the quantity (4) and the price (3). The answer comes from multiplying them. There are no special cases yet, because the quantity is always four.

### Design

Sketch the structure of the solution without writing C++. Pen and paper works well. Think about how the program flows, what parts it needs, how they pass information to each other, and whether a library can do some of the work. For the muffins, a few plain sentences are enough:

```text
1. Multiply the quantity (4) by the price (3) to get the total.
2. Print the quantity, the words "muffins cost $", and the total on one line.
```

### Implementation

Implementation has three habits. Write the test cases first: for each input, the exact output you expect. Then write the code. Then run the code against the tests and debug until they agree. Expect to spend a large share of your time on that last step; almost nobody's code is right on the first run.

The test here is one line: `4 muffins cost $12`. A first attempt might read:

```cpp
#include <iostream>

int main() {
  std::cout << "4 muffins cost $" << 4 + 3 << "\n";
  return 0;
}
```

```output
4 muffins cost $7
```

The program compiled and ran without a single complaint, and the output is wrong. The test caught a mistake that the compiler cannot see: the code adds where the design says to multiply. Changing one token fixes it:

```cpp
#include <iostream>

int main() {
  std::cout << "4 muffins cost $" << 4 * 3 << "\n";
  return 0;
}
```

```output
4 muffins cost $12
```

### Repeat

The phases form a loop, not a line. Suppose the bakery now wants the program to handle any number of muffins, and `1 muffin costs $3` for a quantity of one. That sends you back to Analysis with a new special case, then to Design, and so on. Each pass leaves you understanding the problem better. Later lessons give you the tools (variables, input, and decisions) that these new requirements need.

## Syntax and semantics

A sentence in a spoken language can be well-formed and still mean nothing: "The sandwich recited a Tuesday." The words are English and the structure is correct, but nothing sensible is being said. Programming languages work the same way:

- **Syntax** is the set of rules for how a valid program is put together: which words and symbols are allowed, how they are spelled, and where the punctuation goes.
- **Semantics** is what a syntactically valid program means and does when it runs.

The compiler enforces syntax strictly. If a rule is broken, it prints an error and builds nothing. It cannot enforce semantics, because it does not know what you intended. A program can follow every rule of C++ and still crash, produce a wrong value, behave incorrectly, or do something else entirely. The `4 + 3` program above was exactly that.

| | Syntax error | Semantic error |
| --- | --- | --- |
| Found | By the compiler, before the program runs | By you, when you run and test the program |
| Symptom | Error messages and no program | A program that runs but does the wrong thing |
| Example | `std::cout << "hi"` with no semicolon | `4 + 3` where you meant `4 * 3` |

### Tokens

A **token** is the smallest piece of a program that has a meaning of its own, like a word or a punctuation mark in English. Tokens come in a few kinds: keywords such as `int` and `return`, names such as `val` and `main`, literals such as `2` and `"Howdy"`, operators such as `+` and `<<`, and punctuation such as `;`, `(`, and `{`. Change one token and you change the program: `2 + 2` and `2 - 2` differ by a single token.

Take the statement `int val = 2 * 3 + 4;`. It is made of nine tokens:

```text
int   val   =   2   *   3   +   4   ;
```

Spaces and newlines separate tokens but are otherwise ignored, so `2*3+4` means the same as `2 * 3 + 4`. A space inside a token breaks it: `in t` is two tokens, neither of which is `int`. A string literal is one token, so spaces inside the quotes are part of it and are kept.

### Expressions

In English, words combine into phrases. In C++, tokens combine into **expressions**. An expression is a combination of operands (the values) and operators (the actions) that produces a value when it is evaluated. The simplest expression is a single operand; `2 + 2` is an expression that evaluates to 4.

```cpp
#include <iostream>

int main() {
  std::cout << 2 + 2 << "\n";
  std::cout << 2 * 3 + 4 << "\n";
  std::cout << 2 * (3 + 4) << "\n";
  return 0;
}
```

```output
4
10
14
```

The second expression multiplies before it adds, as in ordinary arithmetic, giving `6 + 4`. Parentheses override that order, so the third adds first. A later lesson covers the order of evaluation in full.

### Statements

In English, phrases combine into sentences. In C++, the counterpart is the **statement**: a complete command that the computer can execute. Most statements end with a semicolon, the way an English sentence ends with a period.

```cpp
#include <iostream>

int main() {
  int val = 2 * 3 + 4;
  std::cout << "val is " << val << "\n";
  return 0;
}
```

```output
val is 10
```

The first statement creates a variable named `val` and gives it the value of the expression `2 * 3 + 4`, which is 10. The next lesson covers variables properly. The point here is that a statement contains expressions: the expression produces a value, and the statement does something with it. The statements run one after another, from the top of the function to the bottom.

## Your first program

Programmers traditionally start a new language by printing a greeting. This course uses a regional variation:

```cpp
#include <iostream>

int main() {
  std::cout << "Howdy, World!" << std::endl;
  return 0;
}
```

```output
Howdy, World!
```

Every piece does a specific job:

| Piece | What it is | What it does |
| --- | --- | --- |
| `#include <iostream>` | A preprocessor directive | Before compiling, pastes in the declarations from the standard header `iostream`. That is where `std::cout` comes from. |
| `int main()` | The start of a function definition | Names the function `main`, where every C++ program begins. `int` says it hands back a whole number, and the empty `()` says it takes no input. |
| `{` and `}` | Braces | Enclose the body of the function: the statements that run, in order. |
| `std::cout` | The standard output stream | `std` is the standard library's namespace, `::` means "inside of", and `cout` is the stream connected to the output. |
| `<<` | The insertion operator | Sends the value on its right into the stream on its left. Several can be chained. |
| `"Howdy, World!"` | A string literal | Text, printed exactly as written, without the quotes. |
| `std::endl` | A line ending | Ends the output line and flushes the stream so the text appears right away. |
| `;` | The statement terminator | Marks the end of the statement. |
| `return 0;` | A return statement | Ends `main` and hands 0 back to the operating system. By convention, 0 means the program succeeded. |

Two details are worth knowing. Always write `std::` in front of `cout` and `endl`; this course never uses `using namespace std;`. And C++ lets you leave `return 0;` out of `main` and assumes it, but this course writes it so that the end of the program is explicit.

Statements run in order, so the order you write them is the order of the output:

```cpp
#include <iostream>

int main() {
  std::cout << "Howdy, World!" << std::endl;
  std::cout << "Come on in." << std::endl;
  return 0;
}
```

```output
Howdy, World!
Come on in.
```

Swap the two `std::cout` lines and the output swaps with them.

## From source to output

Your program exists in three forms. The text you type is the **source code**. The compiler translates it into an **executable**, a file of machine instructions. Running the executable starts `main`. Whenever you change the source, you must compile again, because the executable does not update itself.

On your own computer the whole cycle looks like this. The commands are covered in later lessons, and the playground performs both steps when you press Run:

```console
$ clang++ -std=c++20 howdy.cc -o howdy
$ ./howdy
Howdy, World!
```

If the source breaks a syntax rule, the first command prints error messages and stops, and there is no `howdy` to run. The previous lesson showed how to read those messages.

## Breaking it on purpose

The fastest way to learn what each piece does is to break it and read what the compiler says. Try each of these on the program above:

| Change | What you get (clang) |
| --- | --- |
| Delete `#include <iostream>` | `use of undeclared identifier 'std'` |
| Delete the semicolon after `std::endl` | `expected ';' after expression` |
| Write `Std::cout` | `use of undeclared identifier 'Std'; did you mean 'std'?` |
| Write `>>` instead of `<<` | `invalid operands to binary expression`, followed by a long list of notes |
| Write `int Main()` | Not a syntax error: the linker reports that it cannot find `main` |

The third row shows that C++ is **case-sensitive**: `std` and `Std` are different names, and so are `main` and `Main`. The fifth shows that a program with no `main` is rejected even though every statement in it is fine, because there is nowhere to start.

!!! warning "Common mistake: a typo inside a string literal"
    The compiler checks the grammar of your program, not your spelling. This program is perfectly valid, so it compiles, runs, and prints the wrong text:

    ```cpp
    #include <iostream>

    int main() {
      std::cout << "Howdy, Wrold!" << std::endl;
      return 0;
    }
    ```

    The output is `Howdy, Wrold!`. Nothing flags it, because a string literal can contain any characters. Compare your output with the expected output yourself, character by character.

## Recap

- A computer follows instructions exactly and fills in nothing. Write recipes, not orders.
- The process has four phases: **Analysis** (what is asked), **Design** (a plan in plain words, no code), **Implementation** (write tests first, then code, then debug), and **Repeat**.
- **Syntax** is the grammar of the language. **Semantics** is the meaning. The compiler catches syntax errors and cannot catch semantic ones, so you find those by testing.
- A **token** is the smallest meaningful unit: a keyword, a name, a literal, an operator, or punctuation. Whitespace separates tokens but is otherwise ignored, except inside a string literal.
- An **expression** combines operands and operators to produce a value, such as `2 * 3 + 4`, which is 10. A **statement** is a complete command, usually ending in `;`, and statements run in order from top to bottom.
- Every C++ program starts at `main`. `#include <iostream>` makes `std::cout` available, `<<` sends values to it, and `return 0;` reports success.
- C++ is case-sensitive, and the compiler cannot check what a string literal says.
