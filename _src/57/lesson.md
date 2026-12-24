---
summary: How the edit-compile-run cycle works in a browser playground, how to read compiler error messages, and why automatic checkers demand output that matches down to every space and newline.
---

## Why this matters

You will write hundreds of small programs this semester, and almost none of them will work the first time. What separates a frustrating semester from a productive one is how fast you can go around one loop: change something, run it, read what came back, change something again. A browser playground makes that loop as short as it can be. There is nothing to install, only an editor and a Run button.

Two things trip up beginners in that loop. First, the computer reports your mistakes in a terse technical dialect, the **compiler error message**, and you have to learn to read it. Second, many programs you write will be checked by another program, and a checking program compares text character by character. A response that looks right to a person (`howdy, world!`) is wrong to a machine that expected `Howdy, World!`.

This lesson covers both, plus the small amount of C++ you need to follow along: what `main` is, how `std::cout` prints, and how a program can be split across several files.

## The playground

A **playground** is a code editor embedded in a web page. You type C++, press a button, and the page sends your code to a server that compiles it, runs it, and shows the result underneath. The course playground has these controls:

| Control | What it does |
| --- | --- |
| File tabs above the editor | Each tab is one file of the program, for example a header, a source file, and the file that contains `main` |
| Run | Compiles every file, then runs the program if compilation succeeded, and shows what the compiler said or what the program printed |
| Save | Stores your current text so you can leave and come back to it |
| History | Lists your earlier runs, each with the code that was run and the output it produced |

History is a safety net. When an experiment makes things worse, you can look at the last version that worked and see exactly what it printed.

Two habits make the playground far more useful. Change one thing at a time, so that when the result changes you know why. And before you press Run, say what you expect to see. If the result surprises you, you have found something worth understanding. If it matches, your mental model of the code is working.

## Edit, compile, run

C++ source code is only text, and a computer cannot execute text. A **compiler** is a program that translates source code into machine instructions. The runnable result is called an **executable**. Every press of Run does the same three steps:

1. **Compile.** The compiler reads all your files. If it finds something that breaks the rules of the language, it prints error messages and stops. No executable is produced, so nothing runs.
2. **Run.** If compilation succeeded, the executable starts at the beginning of `main` and runs until `main` ends. Whatever it writes to **standard output** (the text channel that shows up in the output pane) is what you see.
3. **Compare.** You read the result, decide whether it is what you wanted, edit, and go around again.

When something is wrong, it is one of three kinds of wrong, and each looks different:

| What you see | What went wrong | Where to look |
| --- | --- | --- |
| Compiler messages and no output from your program | **Compile error.** The program was never built | The first message |
| Output from your program, but not the output you wanted | **Wrong behavior.** The program is valid C++ that does something other than what you intended | The code's logic, and the exact characters it prints |
| Some output, then a crash message or a stop | **Runtime error.** The program was built and started but failed while running | Later lessons teach you to track these down |

The compiler may also print **warnings**. A warning does not stop the build, but it means the compiler suspects a mistake. Treat every warning as a bug until you have proved otherwise.

## Programs in several files

Real programs are split across files, and the playground's example project is no exception. It has a header, a source file, and a driver file, and each plays a different part:

- A **header** (`.hpp`) holds **declarations**. A declaration tells the compiler that a function exists: its name, what you give it, and what it hands back. A declaration ends with a semicolon and has no body.
- A **source file** (`.cc`) holds **definitions**. A definition is the declaration plus a body in braces: the actual instructions.
- The **driver** is the source file that contains **`main`**, the function where the program starts running. Every program has exactly one `main`.

Here is a tiny project in that style. The function takes a piece of text and returns it with an exclamation mark added.

```cpp nocheck
// includes/tags.hpp
#ifndef TAGS_HPP
#define TAGS_HPP

#include <string>

std::string Exclaim(std::string word);   // declaration: no body, ends with ;

#endif  // TAGS_HPP
```

```cpp nocheck
// src/tags.cc
#include "tags.hpp"

std::string Exclaim(std::string word) {  // definition: has a body
  return word + "!";
}
```

```cpp nocheck
// src/driver.cc
#include <iostream>

#include "tags.hpp"

int main() {
  std::cout << Exclaim("howdy") << "\n";
  return 0;
}
```

The pieces to notice:

- `#include <iostream>` uses angle brackets for a header that ships with C++. `#include "tags.hpp"` uses quotes for a header that belongs to your project (the build is told to look for such headers in `includes/`).
- The three lines `#ifndef`, `#define`, and `#endif` form a **header guard**. They stop the compiler from reading the same header twice if two files both include it.
- In `Exclaim`, the `word` in parentheses is a variable that receives whatever you pass in, `return` hands back the result, and `+` between pieces of text glues them together. Functions get a full lesson later; for now you only need to be able to read and call one.

The build compiles each `.cc` file separately and then links them into one program. `driver.cc` never sees the body of `Exclaim`. It only sees the declaration in the header, and that is enough for the compiler to check that the call is legal. The body is found when the pieces are linked.

You can see why the declaration matters in a single file. A function must be declared before the line that calls it:

```cpp
#include <iostream>
#include <string>

std::string Exclaim(std::string word);   // declaration

int main() {
  std::cout << Exclaim("howdy") << "\n";
  return 0;
}

std::string Exclaim(std::string word) {  // definition
  return word + "!";
}
```

```output
howdy!
```

Delete the declaration and the compiler reaches the call in `main` knowing nothing about a function called `Exclaim`, so it stops with `use of undeclared identifier 'Exclaim'`. The definition below `main` is too late to help, because the compiler reads top to bottom.

## Printing with std::cout

A **statement** is one complete instruction, and in C++ it ends with a semicolon. Most of the statements in this lesson print:

```cpp
#include <iostream>

int main() {
  std::cout << "Open sesame" << "\n";
  std::cout << 2026 << "\n";
  return 0;
}
```

```output
Open sesame
2026
```

`std::cout` is the **standard output stream**: whatever you send into it appears in the output pane. The `<<` operator sends the value on its right into the stream, and you can chain several in one statement. Text in double quotes is a **string literal**: it is printed exactly as written, spaces included, without the quotes. Numbers and variables are printed without quotes.

Statements run from top to bottom, and nothing in the output is added for you. Printing does not move to a new line unless you ask for one:

```cpp
#include <iostream>

int main() {
  std::cout << "one";
  std::cout << "two\n";
  std::cout << "three\n";
  return 0;
}
```

```output
onetwo
three
```

`\n` is an **escape sequence**: a backslash followed by a letter, which stands for one character that is awkward to type. This one is the newline character. You can end a line with either `"\n"` or `std::endl`. Both put the same newline in the output; `std::endl` additionally forces the text to be written out immediately, which you rarely need. The course style prefers `"\n"`, and you will see both.

Four escape sequences come up constantly:

| Write this | You get | Why you need it |
| --- | --- | --- |
| `\n` | a new line | Ends the current line |
| `\"` | a double quote | A bare `"` would end the string literal |
| `\\` | a backslash | A bare `\` would start an escape sequence |
| `\t` | a tab character | Looks like several spaces but is one character |

```cpp
#include <iostream>

int main() {
  std::cout << "She said \"hi\".\n";
  std::cout << "Folder: C:\\temp\n";
  return 0;
}
```

```output
She said "hi".
Folder: C:\temp
```

!!! warning "Common mistake: a single backslash in a path"
    `std::cout << "C:\temp\n";` does not print `C:\temp`. The compiler reads `\t` as a tab, so the output is `C:`, then a tab, then `emp`. Write `"C:\\temp\n"` to print a backslash.

## Reading compiler errors

A compiler message has a fixed shape. Here is what the compiler says about a program whose first print statement is missing its semicolon:

```text
howdy.cc:4:44: error: expected ';' after expression
    4 |   std::cout << "Howdy, World!" << std::endl
      |                                            ^
      |                                            ;
1 error generated.
```

Read it from left to right: the file (`howdy.cc`), the line (4), the column (44), the word `error`, and then a description. Below that the compiler repeats the line of code, marks the spot with `^`, and often suggests a fix. Here it is suggesting a `;` at the end of line 4.

Four rules make these messages manageable:

1. **Fix the first error first.** One mistake often causes several messages, because the compiler gets confused and misreads what follows. Fix the top one, recompile, and many of the others disappear.
2. **Look at the reported line and the line above it.** The compiler reports where it noticed the problem, which is sometimes just after the real one. A missing semicolon is only noticed when the next statement begins.
3. **Read the quoted words in the message.** They name the exact thing the compiler objects to.
4. **Change one thing, then compile again.** New errors can appear once the compiler gets past the old one, and that is progress.

Most first-week errors are one of these:

| Mistake | A typical message (clang) |
| --- | --- |
| Misspelled name: `std::cuot` | `no member named 'cuot' in namespace 'std'` |
| Forgot `#include <iostream>` | `use of undeclared identifier 'std'` |
| Forgot a semicolon | `expected ';' after expression` |
| Forgot a closing quote | `missing terminating '"' character` |
| Called an undeclared function | `use of undeclared identifier 'Exclaim'` |

Other compilers word these differently and different versions of the same compiler change details. Learn what each kind of message means rather than memorizing the words.

An unclosed quote shows how one mistake can produce more than one message. For `std::cout << "Howdy, World!;` the compiler prints:

```text
howdy.cc:4:16: warning: missing terminating '"' character [-Winvalid-pp-token]
    4 |   std::cout << "Howdy, World!;
      |                ^
howdy.cc:4:16: error: expected expression
1 warning and 1 error generated.
```

The first message is only a warning, yet it points at the real cause: the string literal never ends. The error that follows is a consequence. Reading from the top and fixing the cause cleared both.

## Matching output exactly

When a checking program decides whether your output is right, it does not judge meaning. It compares the text your program printed with the text it expected. Every character counts, and an invisible character counts as much as a visible one.

Suppose the expected output is the single line `Howdy, World!`. Each of these differs, and a strict checker rejects every one:

```text
expected:   |Howdy, World!|
case:       |howdy, world!|
space:      |Howdy,World!|
double:     |Howdy,  World!|
punct:      |Howdy, World|
```

Many checkers ignore trailing spaces at the end of a line and blank lines at the very end of the output. Never count on it. The mistakes that most often cause a mismatch are:

- Different capitalization or punctuation from what was requested.
- A missing or extra space, usually between a label and a value.
- A missing or extra blank line in the middle of the output.
- Extra text you added to be helpful, such as a prompt like `Enter a name:`, a label, or a leftover debugging message.
- A tab where the expected output has spaces.

Trailing spaces and tabs cannot be seen on screen. A good trick is to print visible markers around the text while debugging:

```cpp
#include <iostream>

int main() {
  std::cout << "[" << "Howdy, World! " << "]\n";
  return 0;
}
```

```output
[Howdy, World! ]
```

The brackets make the space before `]` obvious. Once the text is right, remove the markers.

!!! tip "Treat the expected output as the specification"
    When a problem shows expected output, copy its words, punctuation, and spacing exactly. Do not fix what looks like a typo, and do not improve the wording. The checker has no opinion about your improvements.

## Answer boxes

Not every question asks you to write code. The question system uses a few kinds of answer box, and each compares your answer in its own way:

- **Multiple choice.** Pick one option. Read all of them before choosing, and when the question is about code, work out the answer yourself before you look at the options.
- **Fill in the blank.** A blank is often labelled with the kind of value it expects, such as `integer`. A box labelled `integer` wants digits like `128`, not the words "one hundred twenty-eight". That label is your first encounter with the idea that every value has a **type**, which the next lessons develop.
- **String input.** You type a word or phrase, and it is compared to the expected answer. Assume capitalization and spaces matter unless the instructions say otherwise.

Whichever kind it is, the system usually keeps a history of your answers along with feedback. When an answer is rejected, compare what you typed to what was asked for, character by character, before you change anything. Most rejected answers differ from the right one by a single letter, space, or digit, which is the same lesson as the one about program output.

## Recap

- A playground edits, compiles, and runs C++ in the browser. File tabs show the program's files, Run builds and runs it, and History shows earlier attempts.
- Each run is **compile**, then **run**. A compile error means no program was built and nothing ran. Wrong output means the program ran but did something other than you intended.
- Warnings do not stop the build, but treat them as bugs.
- A **declaration** (in a header) says a function exists. A **definition** (in a source file) is its body. A function must be declared before it is called. Execution starts at `main`.
- `std::cout << value;` prints a value. A string literal prints exactly as written. Nothing is added for you, so end lines with `"\n"` or `std::endl`.
- Escape sequences: `\n` new line, `\"` quote, `\\` backslash, `\t` tab. A lone backslash starts an escape sequence.
- A compiler message reads `file:line:column: error: description`. Fix the first error first, look at the line above, and recompile after each change.
- A checker compares text character by character: case, spaces, punctuation, and blank lines all count. Do not add prompts, labels, or debug output that were not asked for.
- Answer boxes follow the same rule of precision. A blank may expect a typed value such as an integer, and typed answers are usually compared exactly.
