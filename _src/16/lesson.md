---
summary: Command-line arguments let a program take its input from the command that starts it; main receives them through argc and argv as text that you convert and validate.
---

## Why programs take arguments

Every program you have written so far has its input baked into the source. To change the name it greets or the number it doubles, you edit the code and compile again. Real tools do not work that way. When you run `clang++ -o main main.cc`, the compiler learns which file to read and where to put the result from the words you typed after its name. Those words are **command-line arguments**.

Arguments let one compiled program do many jobs, and they let other programs and scripts run it without a person editing anything. This lesson shows how your program receives its arguments, how to turn them into usable values, and how to respond when someone gets them wrong.

## What the shell passes

The general shape of a command is:

```text
./program_name arg1 arg2 ... argN
```

The **shell** (the program that reads the commands you type) splits the line at whitespace. The first piece is the name of the program, exactly as you typed it, and each later piece is one **argument**. Your program receives the program name as its first argument, so the name counts.

To pass an argument that contains a space, wrap it in quotes. The shell removes the quotes before your program runs, so the program never sees them.

| You type | Your program receives |
| --- | --- |
| `./howdy Student Name` | `./howdy`, `Student`, `Name` (3 arguments) |
| `./howdy "Student Name"` | `./howdy`, `Student Name` (2 arguments) |
| `./howdy 42 3.14` | `./howdy`, `42`, `3.14` (3 arguments) |

Notice the last row: `42` is two characters of text, not a number. The shell has no idea what types are, so every argument arrives as text. Some characters also mean something to the shell itself. An unquoted `*` is replaced by the names of the files in the current directory, so `./calc 6 * 7` would hand your program a list of filenames. Quote anything special: `./calc 6 '*' 7`.

## argc and argv

To receive arguments, `main` uses a longer signature than the `int main()` you have used so far:

```cpp
int main(int argc, char* argv[]) {
  // ...
}
```

The two parameters are conventionally named:

- **`argc`**, the *argument count*: an `int` holding how many arguments there are, **including the program name**. With no arguments, `argc` is 1.
- **`argv`**, the *argument vector*: the arguments themselves. `argv[0]` is the program name, and `argv[1]` through `argv[argc - 1]` are the arguments the user typed.

The spelling `char* argv[]` means "a list of C-style strings". The `*` and `[]` get their full explanation in later lessons on pointers and arrays. For now all you need is that `argv[i]` is argument number `i`, for `i` from 0 to `argc - 1`. For `./howdy Student Name`:

```text
argc = 3

argv[0]  ->  "./howdy"
argv[1]  ->  "Student"
argv[2]  ->  "Name"
```

This program prints whatever it was given:

```cpp
#include <iostream>

int main(int argc, char* argv[]) {
  std::cout << "argc = " << argc << "\n";
  for (int i = 0; i < argc; ++i) {
    std::cout << "argv[" << i << "] = " << argv[i] << "\n";
  }
  return 0;
}
```

Compile it to an executable named `show` and try it:

```console
$ clang++ -std=c++20 -o show show.cc
$ ./show Student Name
argc = 3
argv[0] = ./show
argv[1] = Student
argv[2] = Name
$ ./show "Student Name"
argc = 2
argv[0] = ./show
argv[1] = Student Name
$ ./show
argc = 1
argv[0] = ./show
```

The loop counter is an `int`, not an `unsigned int`, because `argc` is an `int`. Comparing a signed and an unsigned number is a warning, and with `-Wall -Wextra -Werror` a warning is an error.

If your program does not use its arguments, write `int main()` instead. Declaring `argc` or `argv` and then ignoring them is an unused-parameter warning, which `-Werror` also turns into an error.

## Working with std::string

A C-style string is a bare sequence of characters from the C language. It has no `size()`, you cannot join two with `+`, and `==` compares where they live in memory instead of what they say. The `std::string` you already know does all of those things properly. So convert each argument as soon as you read it:

```cpp
std::string name = argv[1];
```

When a program accepts any number of arguments, collect them in a `std::vector<std::string>`. Everything you know about vectors and strings then applies:

```cpp
#include <iostream>
#include <string>
#include <vector>

int main(int argc, char* argv[]) {
  std::vector<std::string> args;
  for (int i = 1; i < argc; ++i) {
    args.push_back(argv[i]);
  }

  std::cout << args.size() << " arguments\n";
  for (const std::string& arg : args) {
    std::cout << "[" << arg << "]\n";
  }
  return 0;
}
```

```output
0 arguments
```

That is the output when the program is run with no arguments. The loop starts at `i = 1` to skip the program name, which is why `args` holds only what the user typed. Start at `i = 0` instead if you want the program name in the vector too. With arguments, the brackets show exactly where each one begins and ends:

```console
$ ./list "Student Name" 42
2 arguments
[Student Name]
[42]
```

!!! warning "Common mistake: comparing argv elements with =="
    `argv[1] == "encrypt"` does not compare text. It compares the memory addresses of two C-style strings and is almost never true. Convert first, then compare:

    ```cpp nocheck
    std::string mode = argv[1];
    if (mode == "encrypt") {
      // ...
    }
    ```

## Converting text to numbers

Because arguments are text, `"12"` and `"30"` are not numbers yet. Joining them gives `"1230"`, not 42. The `<string>` header provides functions that read a number out of text. You need two of them:

- `std::stoi(text)` converts a string to an `int`.
- `std::stod(text)` converts a string to a `double`.

```cpp
#include <iostream>
#include <string>

int main() {
  std::string a = "12";
  std::string b = "30";
  std::cout << a + b << "\n";
  std::cout << std::stoi(a) + std::stoi(b) << "\n";
  std::cout << std::stod("3.5") * 2 << "\n";
  return 0;
}
```

```output
1230
42
7
```

Both functions skip leading spaces, accept a leading sign, and **stop at the first character that does not belong to a number**. They only fail when they cannot find a number at all:

| Call | Result |
| --- | --- |
| `std::stoi("1234")` | `1234` |
| `std::stoi("-7")` | `-7` |
| `std::stoi("12abc")` | `12` (reads `12`, ignores the rest) |
| `std::stoi("abc")` | throws `std::invalid_argument` |
| `std::stoi("99999999999")` | throws `std::out_of_range` (too big for an `int`) |
| `std::stod("3.14")` | `3.14` |
| `std::stod("2e3")` | `2000` |
| `std::stod("3.14abc")` | `3.14` |
| `std::stod("abc")` | throws `std::invalid_argument` |

To **throw** is to stop normal execution and signal an error. If nothing handles it, the program is terminated on the spot. For a program that runs `std::stoi` on its first argument without any protection, a typo looks like this:

```text
$ ./twice abc
libc++abi: terminating due to uncaught exception of type std::invalid_argument: stoi: no conversion
```

The exact message depends on your system. A user typo should not crash your program, so wrap the conversion in a `try` block and put the recovery in a `catch` block. If the code in `try` throws, execution jumps straight to the matching `catch`. (Exceptions get a full lesson later; this pattern is all you need for now.)

```cpp
#include <iostream>
#include <stdexcept>
#include <string>

int main() {
  std::string text = "forty";
  try {
    int n = std::stoi(text);
    std::cout << "parsed " << n << "\n";
  } catch (const std::invalid_argument&) {
    std::cout << "not a number: " << text << "\n";
  } catch (const std::out_of_range&) {
    std::cout << "too big: " << text << "\n";
  }
  return 0;
}
```

```output
not a number: forty
```

`std::stoi("forty")` throws `std::invalid_argument`, so the line that would print `parsed` never runs. Writing `catch (const std::exception&)` catches both kinds of failure at once, which is enough when you do not care which went wrong.

## Checking the arguments

A well-behaved program checks two things before it trusts its arguments:

1. **The count.** Compare `argc` (or the size of your vector) with the number you need. Remember that the program name is included, so a program that wants two real arguments needs `argc == 3`.
2. **The type.** Convert each numeric argument inside `try`, and reject it if the conversion throws.

When a check fails, print a short **usage message** that shows the correct way to run the program, then stop. Convention is to write error text to `std::cerr` (so it stays out of the program's normal output) and to return a **nonzero status** from `main`. A status of 0 means success. The shell keeps the last status in `$?`.

Here is a complete program that follows those rules. Notice that `main` only checks and converts. The real work happens in a small function that takes ordinary values, so it could be called from anywhere, with no command line involved:

```cpp
#include <iostream>
#include <stdexcept>
#include <string>
#include <vector>

void PrintGreetings(const std::string& name, int times) {
  for (int i = 0; i < times; ++i) {
    std::cout << "Hello, " << name << "!\n";
  }
}

int main(int argc, char* argv[]) {
  std::vector<std::string> args;
  for (int i = 0; i < argc; ++i) {
    args.push_back(argv[i]);
  }

  if (args.size() != 3) {
    std::cerr << "Usage: " << args[0] << " NAME TIMES\n";
    return 1;
  }

  int times = 0;
  try {
    times = std::stoi(args[2]);
  } catch (const std::exception&) {
    std::cerr << "TIMES must be a whole number\n";
    return 1;
  }
  if (times < 1) {
    std::cerr << "TIMES must be at least 1\n";
    return 1;
  }

  PrintGreetings(args[1], times);
  return 0;
}
```

```console
$ ./greet world 2
Hello, world!
Hello, world!
$ ./greet "big wide world" 1
Hello, big wide world!
$ ./greet world
Usage: ./greet NAME TIMES
$ echo $?
1
$ ./greet world many
TIMES must be a whole number
$ ./greet world 0
TIMES must be at least 1
```

!!! note "Usage errors in this site's practice problems"
    The practice problems here check a program's standard output and require it to exit with status 0. So in those problems you are asked to print the usage message to `std::cout` and `return 0;`. In your own command-line tools, prefer `std::cerr` and a nonzero status, as above.

!!! warning "Common mistake: trusting stoi to reject bad input"
    `std::stoi` stops at the first character it cannot use, so `./greet world 2x` is accepted and treated as 2, and `3.9` becomes 3. If you need the **whole** argument to be a number, check its characters yourself before converting:

    ```cpp
    bool IsWholeNumber(const std::string& text) {
      if (text.empty()) {
        return false;
      }
      for (char c : text) {
        if (c < '0' || c > '9') {
          return false;
        }
      }
      return true;
    }
    ```

    An argument that passes this check is only digits, so `std::stoi` will not throw `std::invalid_argument` on it. A very long run of digits can still throw `std::out_of_range`, so also limit the length if your program accepts large values.

## Mistakes to avoid

**Reading an argument that is not there.** `argv[1]` only exists when `argc` is at least 2. Using it with no arguments is undefined behavior, and in practice it usually crashes the program, because there is nothing there to read. Check `argc` before you index, always.

**Forgetting that the program name counts.** `./prog hello` has `argc == 2`. If you want exactly one real argument, test `argc != 2`, and read it from `argv[1]`, not `argv[0]`.

**Forgetting the quotes.** `./greet big wide world 3` is five real arguments, not two. If an argument contains spaces, the person running the program has to quote it, and your usage message should show that.

**Mixing signed and unsigned.** `argc` is an `int`, but `args.size()` is unsigned. Compare each only with its own kind (or with a plain literal such as `3`), and use an `int` loop counter when looping up to `argc`.

**Doing the work in `main`.** Parsing arguments is one job and acting on them is another. Keep `main` to checking and converting, and hand ordinary values to a function that does the work. That function is easy to test without a terminal.

## Recap

- Command-line arguments follow the program name: `./program arg1 arg2`. The shell splits on whitespace, and quotes group words into one argument and are removed before your program sees them. Quote special characters such as `*`.
- To receive arguments, write `int main(int argc, char* argv[])`. `argc` counts the arguments **including the program name**, so it is at least 1.
- `argv[0]` is the program name and `argv[1]` to `argv[argc - 1]` are the user's arguments. Check `argc` before indexing.
- Arguments arrive as C-style strings. Convert each to `std::string` immediately, for example by pushing them into a `std::vector<std::string>`.
- Never compare `argv[i]` to a string literal with `==`. Convert to `std::string` first.
- `std::stoi` converts text to an `int` and `std::stod` converts to a `double`. Both stop at the first unusable character and throw `std::invalid_argument` or `std::out_of_range` when they cannot convert.
- Catch those exceptions with `try` and `catch`, and check characters yourself if the whole argument must be a number.
- Validate the count and the types, print a usage message when something is wrong, and return a nonzero status from `main` (the practice problems here use status 0 and standard output instead).
- Use `int main()` when you do not need arguments, and an `int` loop counter when looping to `argc`.
