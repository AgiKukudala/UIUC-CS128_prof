---
summary: A build is a pipeline of preprocessing, compiling, assembling, and linking; knowing what each stage does tells you where an error comes from and how to compile files separately.
---

## Why the stages matter

Consider two failed builds. In the first, the compiler prints `error: expected ';' at end of declaration` and points at line 6 of `driver.cc`. In the second, it prints `undefined reference to 'Add(int, int)'` and points at no line at all. Typing the same fix for both, "look near the top of the file", will not work: the first is a mistake in one file's text, and the second is a mistake in which files you handed to the compiler.

Those two messages come from different **stages** of the build. Once you know the stages and what each one is responsible for, an error message tells you where to look before you read a word of it. The stages also explain a useful trick: you can compile files one at a time and rebuild only the ones you changed.

## Compiled, interpreted, and hybrid languages

Languages differ in when and how your source text becomes something the processor can run.

| Kind | How it runs | Examples | Trade-off |
| --- | --- | --- | --- |
| **Compiled** | A compiler translates all of the source into machine code ahead of time; the processor runs that code directly. | C++, Rust | Fast programs, but each kind of processor needs its own build, and you recompile after every change. |
| **Interpreted** | An **interpreter** program reads the source and carries it out while the program runs. There is no separate compile step to run. | Python, shell scripts | Easy to change and run on any machine with the interpreter, but slower, since translation happens during execution. |
| **Hybrid** | Source is compiled to **bytecode**, a portable intermediate form, and a virtual machine then interprets that bytecode on each machine. | Java | Portable like interpreted code, faster than reading raw source. |

The lines blur in practice, because many interpreters compile pieces on the fly, but the contrast is real in daily use. With C++ you build first, and the build rejects the whole program if any part is invalid, so a mistake on the last line stops it before the first line ever runs. With an interpreted language, many mistakes, such as a misspelled variable name, only surface when the interpreter reaches that line, so everything before it has already happened.

## Three levels of code

Source code passes through representations that get closer to the hardware.

**Machine code** is what the processor executes: numbers that encode instructions such as "add these two registers". A **register** is a tiny storage cell inside the processor. Machine code is different for each processor family, which is why a compiled program is not portable between, say, an ARM laptop and an x86 server.

**Assembly language** is machine code written with readable names instead of numbers. One assembly instruction corresponds to one machine instruction, and a program called an **assembler** converts between them. The C++ statement `wage = rate * hours;` needs several instructions. This sketch is illustrative, not a real instruction set:

```text
load   r1, rate        ; copy rate from memory into register r1
load   r2, hours       ; copy hours into register r2
mul    r3, r1, r2      ; r3 = r1 * r2
store  r3, wage        ; copy r3 back to memory
```

**High-level languages** like C++ let you write that statement in one line and leave the translation to the compiler. You never need to write or read assembly in this course. You only need to know that it exists as a stage.

## The compilation pipeline

When you run `clang++`, each source file travels through four stages on its own, and only the last stage looks at more than one file:

```text
driver.cc ─► preprocess ─► compile ─► assemble ─► driver.o ─┐
              (-E)          (-S)       (-c)                  ├─► link ─► executable
calc.cc   ─► preprocess ─► compile ─► assemble ─► calc.o   ─┘
```

We will follow a small project through them:

```cpp nocheck
// includes/calc.hpp
#ifndef CALC_HPP
#define CALC_HPP

// Returns the sum of x and y.
int Add(int x, int y);

#endif
```

```cpp nocheck
// src/calc.cc
#include "calc.hpp"

int Add(int x, int y) {
  return x + y;
}
```

```cpp nocheck
// src/driver.cc
#include <iostream>

#include "calc.hpp"

int main() {
  std::cout << Add(11, 7) << "\n";
  return 0;
}
```

### Stage 1: preprocessing

The **preprocessor** handles every line that begins with `#`. For `#include`, it replaces the line with the full contents of the named file. It also removes comments and evaluates header guards (`#ifndef`/`#define`/`#endif`). The result is a single, larger text file called a **translation unit**: one source file with all of its headers pasted in.

The `-E` option stops after this stage and prints the translation unit to the terminal. The extra `-P` option leaves out bookkeeping lines that start with `#`:

```console
$ clang++ -std=c++20 -I ./includes -E -P ./src/calc.cc
int Add(int x, int y);

int Add(int x, int y) {
  return x + y;
}
```

The declaration from `calc.hpp` now sits above the definition; the comment and the guard lines are gone. Pasting the header is what gives the compiler its knowledge of `Add`: for `driver.cc`, the pasted declaration is the only way the compiler learns that `Add` takes two `int`s and returns an `int`. (Run the same command on `driver.cc` and you will see many thousands of lines, because `<iostream>` is a header too.)

The header guard exists because a header can arrive twice in one translation unit through different includes. The first copy defines `CALC_HPP`, so the second copy is skipped.

### Stage 2: compilation

The **compiler** proper reads the translation unit and checks it against the rules of C++. It looks for syntax errors and type errors (more below), applies optimizations, and writes **assembly code** for your processor. `-S` stops here and writes `calc.s`. The assembly for `Add` is machine-specific; on one ARM machine, the body looks like this (yours will differ):

```text
_Z3Addii:
        sub     sp, sp, #16
        str     w0, [sp, #12]
        str     w1, [sp, #8]
        ldr     w8, [sp, #12]
        ldr     w9, [sp, #8]
        add     w0, w8, w9
        add     sp, sp, #16
        ret
```

The name `_Z3Addii` is a **mangled** name: it encodes the function name and its parameter types, which is how two overloads of `Add` get two different names. When a linker error mentions `Add(int, int)`, it has translated that name back for you.

### Stage 3: assembly

The **assembler** converts the assembly into real machine code and writes an **object file** (`.o`). This is unrelated to objects in the object-oriented sense: it is one translation unit's worth of machine code. `-c` stops here, writing `calc.o` next to where you ran the command (or wherever `-o` says).

An object file is not runnable. Two things are in it: the functions it **defines**, and the functions it **uses but does not define**. `driver.o` defines `main` and uses `Add`. `calc.o` defines `Add`. Each object file has a hole where `driver.o` calls `Add`.

### Stage 4: linking

The **linker** takes all the object files, plus the pieces of the standard library they use, and joins them into one executable. For every "uses" it finds the matching "defines" and fills in the hole. This is the only stage that sees more than one file. The stage flags are summarized here:

| Option | Stops after | You get |
| --- | --- | --- |
| `-E` | preprocessing | the translation unit, printed to the terminal |
| `-S` | compilation | an assembly file, `name.s` |
| `-c` | assembly | an object file, `name.o` |
| none | linking | the executable (`a.out`, or whatever `-o` names) |

Running without any of them performs all four stages and keeps only the executable; the intermediate files are temporary.

## Errors from the compiler

The compiler stage rejects code, and then the build stops. The message begins with `file:line:column`, so you know where to look.

A **syntax error** breaks the grammar of the language: a missing semicolon, an unmatched brace or parenthesis, a misspelled keyword.

Suppose line 4 of a `driver.cc` read `const int sum = Add(11, 7)` with no semicolon:

```console
$ clang++ -std=c++20 -I ./includes -c ./src/driver.cc
./src/driver.cc:4:29: error: expected ';' at end of declaration
    4 |   const int sum = Add(11, 7)
      |                             ^
      |                             ;
```

The compiler usually reports the spot where it noticed the problem, which can be the end of the previous line. A **type error** is grammatically fine but combines things that do not fit: an argument of the wrong type, a method that does not exist on that type, or a name the compiler was never told about.

If instead line 4 read `const int sum = Add(11, "seven");`:

```console
./src/driver.cc:4:19: error: no matching function for call to 'Add'
    4 |   const int sum = Add(11, "seven");
      |                   ^~~
./includes/calc.hpp:5:5: note: candidate function not viable: no known conversion from 'const char[6]' to 'int' for 2nd argument
```

```console
./src/other.cc:5:9: error: no member named 'PushBack' in 'std::string'
    5 |   howdy.PushBack('!');
      |   ~~~~~ ^
```

The first error is a call that matches no declaration of `Add`; the second is a typo (`push_back` is the real name). If you use a function without including the header that declares it, you get `use of undeclared identifier`, because the preprocessor never pasted the declaration in. The exact wording varies between compiler versions, but each message names the file, the line, and what the compiler expected.

When several errors appear, fix the first and recompile. Later messages are often fallout from the first.

## Errors from the linker

If every file compiles, the linker runs, and its errors look different. They mention symbols and object files, not source lines, because by now the compiler's view of the source is gone. A link error leaves you with no executable.

An **undefined reference** means something is used but nowhere defined. The usual cause is forgetting to pass a source file that holds the definition:

```console
$ clang++ -std=c++20 -I ./includes ./src/driver.cc -o ./bin/exec
/usr/bin/ld: /tmp/driver-313dbb.o: in function `main':
driver.cc:(.text+0x1c): undefined reference to `Add(int, int)'
clang: error: linker command failed with exit code 1 (use -v to see invocation)
```

`driver.cc` compiled, because the declaration in `calc.hpp` was enough. The linker then looked for a definition of `Add` and found none. The fix is to also pass `./src/calc.cc`. On macOS the same problem reads `Undefined symbols for architecture arm64`. Note that a function that is declared but never called does not cause this error; only a use that needs the definition does.

A **multiple definition** error means the same thing is defined more than once. The One Definition Rule (**ODR**) of C++ says each function must be defined exactly once in the whole program, though it can be declared as many times as you like. The classic way to break it is to `#include` a source file:

```cpp nocheck
#include "calc.cc"   // do not do this!
```

Now the definition of `Add` is pasted into `driver.cc`'s translation unit, and `calc.cc` is compiled as well, so both `driver.o` and `calc.o` define `Add`:

```console
/usr/bin/ld: calc.o: in function `Add(int, int)':   (output abridged)
calc.cc:(.text+0x0): multiple definition of `Add(int, int)'; driver.o:driver.cc:(.text+0x0): first defined here
clang: error: linker command failed with exit code 1 (use -v to see invocation)
```

On macOS this reads `duplicate symbol 'Add(int, int)'`. The same error appears if you write a normal function definition in a header: every source file that includes the header gets its own copy. Headers hold declarations; sources hold definitions. Always `#include` headers, never `.cc` files.

| Stage | Error | Typical message | Typical cause |
| --- | --- | --- | --- |
| Compile | Syntax | `expected ';'` | Mistyped text in one file |
| Compile | Type | `no matching function for call to 'Add'` | Wrong argument, missing member, missing header |
| Link | Undefined reference | `undefined reference to 'Add(int, int)'` | A source file was not passed to the compiler |
| Link | Multiple definition | `multiple definition of 'Add(int, int)'` | A definition appears in two places |

## Separate compilation

Because each source file goes through the first three stages independently, you can run those stages and the linker as separate commands. Compile each `.cc` to an object file with `-c`, then link the object files:

```console
$ clang++ -std=c++20 -I ./includes -c ./src/calc.cc -o ./obj/calc.o
$ clang++ -std=c++20 -I ./includes -c ./src/driver.cc -o ./obj/driver.o
$ clang++ ./obj/driver.o ./obj/calc.o -o ./bin/exec
$ ./bin/exec
18
```

Two details: the `obj/` directory must already exist, because `-o` does not create directories, and the link command lists object files instead of sources, so it needs no `-I` and does no parsing.

The payoff comes when you edit one file. Suppose you change only `driver.cc`. `calc.o` is still correct, so you recompile `driver.cc` and relink, reusing the old object file. The compile command accepts a mix of source files and object files, and it compiles only the sources:

```console
$ clang++ -std=c++20 -I ./includes ./src/driver.cc ./obj/calc.o -o ./bin/exec
```

!!! warning "Common mistake: a stale object file"
    An object file is a snapshot of one source file and the headers it included at that moment. If you edit `calc.cc` but forget to recompile it, the build happily links the old `calc.o` and your change has no effect. If you edit a **header**, every source file that includes it has a stale object file, not just one. Whenever a header changes, recompile every source that includes it.

Keeping track of which objects are stale on a large project is tedious and error-prone, and automating it is exactly what build tools do. You will meet one, `make`, in an upcoming lesson. For now the habit to carry is: the stages are real, errors belong to a stage, and a build needs every source (or its fresh object file) exactly once.

## Recap

- **Compiled** languages like C++ are translated to machine code ahead of time; **interpreted** languages are executed by an interpreter at run time; **hybrid** languages compile to bytecode that a virtual machine interprets.
- A source file goes through **preprocessing** (`-E`), **compilation** to assembly (`-S`), and **assembly** to an object file (`-c`), each independently. **Linking** joins the object files and libraries into one executable.
- The preprocessor pastes `#include`d headers in, strips comments, and applies header guards, producing a **translation unit**.
- Compile-time errors stop the build before any object file exists: **syntax errors** (broken grammar) and **type errors** (mismatched or unknown types, members, names). They report `file:line:column`.
- Link-time errors need all the object files: **undefined reference** (a used function has no definition, usually a missing source file) and **multiple definition** (an ODR violation, such as `#include "calc.cc"`).
- Declarations can appear many times; a definition must appear once in the whole program. Include headers, never source files.
- Compile files separately with `-c ... -o obj/name.o`, then link with `clang++ obj/a.o obj/b.o -o bin/exec`. Pass `.cc` files to recompile them and `.o` files to reuse them.
- After editing a source file, recompile it; after editing a header, recompile every source that includes it.
