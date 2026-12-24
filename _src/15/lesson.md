---
summary: Compiling by hand with clang++ turns your .cc files into an executable; this lesson covers the course's project layout, every flag in the compile command, and how to run the result.
---

## Why you compile by hand

Until now a button has probably built and run your code for you. Behind that button is a command typed into a terminal, and from here on you will type it yourself. Knowing exactly what it says matters for three reasons: when a build fails, the message refers to pieces of that command; when a program misbehaves, you need to know which flags are protecting you; and every build tool you meet later (`make`, test runners, continuous integration) is a program that types a command like this on your behalf.

## What a compiler does

Your processor cannot read C++. It executes **machine code**: long sequences of numbered instructions that are specific to one kind of processor. C++ is a **compiled language**, which means a program called a **compiler** translates all of your source code into machine code ahead of time, and the result is a file you run directly.

The compiler also checks your work. It reads the entire program, rejects code that breaks the rules of the language, and only if everything is acceptable does it write the output file, the **executable**. Three consequences follow:

- The executable can run without the compiler or your source files being present.
- An executable is built for one kind of processor and operating system. A program compiled on a Mac will not run inside the course's Linux container; you recompile on each platform.
- The executable is a snapshot. If you edit the source, the executable does not change until you compile again.

In this course the compiler is **`clang++`**, the C++ compiler from the Clang/LLVM project. Inside, it runs several stages (preprocessing, compiling, assembling, linking), which a later lesson opens up. For now treat it as one step: source files in, executable out.

## Your first compile

Take a single file, `hello.cc`:

```cpp
#include <iostream>

int main() {
  std::cout << "Howdy, World!\n";
  return 0;
}
```

```output
Howdy, World!
```

Compile it and run it:

```console
$ ls
hello.cc
$ clang++ -std=c++20 hello.cc -o hello
$ ls
hello  hello.cc
$ ./hello
Howdy, World!
```

The compile command has three parts: the compiler's name, the options, and the source file. `-o hello` (the **output** option) names the executable that gets created; the word right after `-o` is the file to write. If you leave `-o` out, `clang++` writes the executable to a file named `a.out` in the working directory.

Notice the `./` in `./hello`. When you type a bare name like `ls`, the shell searches a fixed list of system directories for a program with that name. The working directory is not on that list, so `hello` alone gives `command not found`. Writing `./hello` is a relative path (from the last lesson, `.` is the working directory) and tells the shell to run exactly that file.

## The project layout

Real programs are split across several files. The course organizes every project the same way:

```console
project/
├── includes/
│   └── greet.hpp
├── src/
│   ├── driver.cc
│   └── greet.cc
└── bin/
```

| Directory | Holds | Example |
| --- | --- | --- |
| `includes/` | **Header files** (`.hpp`): declarations that say what functions and types exist | `greet.hpp` |
| `src/` | **Source files** (`.cc`): definitions that implement them, and `main` | `greet.cc`, `driver.cc` |
| `bin/` | **Executables** that the compiler produces | (empty until you compile) |

`driver.cc` holds `main()`, the entry point where the program starts. It exercises the code in the other files. The other source files implement the functions their matching header declares.

```cpp nocheck
// includes/greet.hpp
#ifndef GREET_HPP
#define GREET_HPP

#include <string>

// Returns a greeting for the given name.
std::string Greeting(const std::string& name);

#endif
```

```cpp nocheck
// src/greet.cc
#include "greet.hpp"

std::string Greeting(const std::string& name) {
  return "Howdy, " + name + "!";
}
```

```cpp nocheck
// src/driver.cc
#include <iostream>

#include "greet.hpp"

int main() {
  std::cout << Greeting("Ana") << "\n";
  return 0;
}
```

Keeping the three kinds of file apart means `bin/` can be wiped and rebuilt without touching your work, and everyone's project looks the same.

## The compile command

You always compile from the **project root**, the top-level directory that contains `includes/`, `src/`, and `bin/`. Every path in the command is written relative to that directory. For the project above, the course command is:

```sh
clang++ \
  -std=c++20 \
  -I ./includes \
  -Wall \
  -Wextra \
  -Werror \
  -pedantic \
  -fsanitize=address \
  -g \
  -o ./bin/exec \
  ./src/driver.cc \
  ./src/greet.cc
```

The backslash at the end of each line tells the shell the command continues on the next line. It is one long command typed across several lines for readability. Each piece has a job:

| Piece | What it does |
| --- | --- |
| `clang++` | The compiler. Everything after it is an argument that configures it. |
| `-std=c++20` | Compile as C++20. Without it, the compiler picks its own default version, which can differ from machine to machine. |
| `-I ./includes` | Add `./includes` to the directories searched when a source file says `#include "greet.hpp"`. The path is read from the directory where you run the command. |
| `-Wall` | Turn on a large set of common warnings (for example, a variable that is never used). |
| `-Wextra` | Turn on more warnings that `-Wall` leaves out (for example, a function parameter that is never used). |
| `-Werror` | Treat every warning as an error. The build stops instead of printing a warning you might ignore. |
| `-pedantic` | Warn about code that is not strictly standard C++ but that the compiler would otherwise accept as an extension. |
| `-fsanitize=address` | Add run-time checks (AddressSanitizer) that catch memory bugs such as reading past the end of an array; the program stops with a report instead of carrying on with corrupt data. |
| `-g` | Store debugging information in the executable, so debuggers and sanitizer reports can name files and line numbers. |
| `-o ./bin/exec` | Write the executable to `./bin/exec`. |
| `./src/driver.cc ./src/greet.cc` | The source files to compile. |

A few details are worth slowing down on.

**Warnings versus errors.** A **warning** is the compiler saying "this is legal but probably a mistake"; the build still succeeds. With `-Werror` every warning becomes an error and no executable is produced. Suppose line 4 of `driver.cc` declared `int count = 3;` and nothing ever used it. Here is `-Wall -Werror` catching it:

```console
$ clang++ -std=c++20 -Wall -Werror -o ./bin/exec ./src/driver.cc
./src/driver.cc:4:7: error: unused variable 'count' [-Werror,-Wunused-variable]
```

Which flag enables which warning matters. `-Wall` catches the unused variable but not an unused function parameter; that one needs `-Wextra`. And a construct such as the GNU-only `case 1 ... 5:` range in a `switch` compiles silently under normal flags and is reported only when `-pedantic` is on.

**You list every source file.** The compiler does not go looking for `.cc` files. Each one that belongs to the program must appear on the command line. Header files are never listed: they are pulled in by `#include`, and `-I` tells the compiler where to look.

**`-o` takes the next word as the file to write.** Be careful with it:

!!! warning "Common mistake: pointing -o at a source file"
    `clang++ -std=c++20 -o ./src/driver.cc ./src/driver.cc` compiles `driver.cc` and writes the executable *over* `driver.cc`, destroying your source. If `-o` is followed by the wrong word, you lose that file. The word after `-o` should always be something under `bin/`.

**Optimization.** The course command passes no `-O` flag, so the compiler does little optimization. Flags such as `-O2` ask for faster code and are not needed here.

## Running your program

After a successful compile, `./bin/exec` exists. Run it from the project root by its relative path:

```console
$ ./bin/exec
Howdy, Ana!
```

Every command that finishes leaves behind an **exit status**: 0 means success and any other number means failure. The shell stores it in `$?`, and `echo $?` prints the status of the most recent command:

```console
$ clang++ -std=c++20 -I ./includes -o ./bin/exec ./src/driver.cc ./src/greet.cc
$ echo $?
0
```

If the compile had failed, `echo $?` would print a nonzero number (clang++ uses 1).

Two operators let you combine commands on one line. `a && b` runs `b` only if `a` succeeded. `a ; b` runs `b` no matter what happened. For a build-and-run line you almost always want `&&`:

```console
$ clang++ -std=c++20 -I ./includes -o ./bin/exec ./src/driver.cc ./src/greet.cc && ./bin/exec
Howdy, Ana!
```

!!! warning "Common mistake: running a stale executable"
    A failed compile does not delete the executable from your last successful build. If you type `clang++ ... ; ./bin/exec`, a compile error scrolls past and then the **old** program runs, so your new code seems to have no effect. Use `&&`, or read the compiler's output before you run anything.

## When the command fails

Most build failures come from a handful of causes. The exact wording differs between compilers and operating systems, but the shape of the message is a good clue:

| What you see | What it means | Fix |
| --- | --- | --- |
| `fatal error: 'greet.hpp' file not found` | The compiler cannot find a header. `-I` is missing or wrong, or you are in the wrong directory. | Add `-I ./includes` and run from the project root. |
| `error: no such file or directory: './src/driver.cc'` | A source path does not exist relative to the working directory. | Check `pwd`; go to the project root. |
| `error: unused variable 'count' [-Werror,-Wunused-variable]` | A warning was promoted to an error by `-Werror`. | Fix the code the message points at. |
| `undefined reference to 'Greeting(...)'` (on macOS, `Undefined symbols for architecture`) | The program uses a function whose definition is in a source file you did not list. | Add that `.cc` file to the command. |
| `cannot open output file ./bin/exec` | The `bin/` directory does not exist. `-o` will not create directories. | `mkdir bin`. |
| `hello: command not found` | The shell did not search the working directory. | Run `./hello`. |
| `No such file or directory` when you run `./bin/exec` | The executable was never built. | Look at the compile output; it probably failed. |

Another trap is listing two files that each define `main`. A program has exactly one entry point, so `driver.cc` and a second file with its own `main()` cannot go into the same executable.

When the compiler prints several messages, read the **first** one. Later messages are often consequences of it.

## Recap

- C++ is **compiled**: a compiler translates all your source into machine code, producing an **executable** you run directly. Editing the source does not change an existing executable until you recompile.
- An executable is specific to a processor and operating system.
- The course project has `includes/` (`.hpp` headers), `src/` (`.cc` sources, with `main()` in `driver.cc`), and `bin/` (executables). Compile from the project root.
- The course command is `clang++ -std=c++20 -I ./includes -Wall -Wextra -Werror -pedantic -fsanitize=address -g -o ./bin/exec ./src/driver.cc ./src/greet.cc`.
- `-std` picks the language version, `-I` adds a header search directory, `-Wall -Wextra -pedantic` turn on warnings, `-Werror` makes warnings fatal, `-fsanitize=address` adds memory-bug checks, `-g` adds debug information, and `-o` names the output. Without `-o` the output is `a.out`.
- List every `.cc` file explicitly; never list headers.
- Run a program in the working directory with a path, such as `./bin/exec`. `echo $?` shows the exit status (0 is success). `&&` runs the next command only if the first succeeded.
- A failed compile leaves the previous executable in place, so never run it blindly.
