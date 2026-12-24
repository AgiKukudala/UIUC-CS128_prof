---
summary: A stream is a sequence of characters flowing into or out of your program; std::cout and std::cin handle the terminal, std::ifstream and std::ofstream handle files, and formatted reads parse structured data such as CSV.
---

## Why input and output matter

Every program you have written so far has its data baked into the source code. To try different numbers you edit the file and recompile. Real programs do not work that way. They ask the person at the keyboard for values, read data files that someone else produced, and write results somewhere you can look at them after the program has exited.

C++ uses one model for all of this: the **stream**. Once you know how a stream behaves, reading from a keyboard, reading from a file, and printing to the terminal are the same few operations applied to different places. This lesson covers those operations, and ends by using them to parse a comma-separated data file.

## Streams

A **stream** is a sequence of characters that flows into or out of your program, processed one character at a time. Your code does not care whether the characters come from a keyboard, a file, or another program. It reads from or writes to a stream object and the library handles the rest.

| Stream | Direction | Connected to | Header |
| --- | --- | --- | --- |
| `std::cout` | output | the terminal (**standard output**, stdout) | `<iostream>` |
| `std::cerr` | output | the terminal (**standard error**, stderr) | `<iostream>` |
| `std::cin` | input | the keyboard (**standard input**, stdin) | `<iostream>` |
| `std::ofstream` | output | a file you name | `<fstream>` |
| `std::ifstream` | input | a file you name | `<fstream>` |

Two operators move characters. The **insertion operator** `<<` sends a value into an output stream. The **extraction operator** `>>` pulls characters out of an input stream and converts them into a variable. The arrows show which way the data flows:

```text
std::cout << value;     value  ──►  stream
std::cin  >> variable;  stream ──►  variable
```

Use `std::cerr` for error messages. It is a separate stream from `std::cout`, so when someone redirects your program's normal output to a file, the error messages still appear on the terminal.

The shell can also swap what stdin and stdout are connected to without any change to your program. `./prog < data.txt` makes `std::cin` read from `data.txt`, `./prog > out.txt` sends `std::cout` to `out.txt`, and `a | b` connects the output of `a` to the input of `b`.

## Writing with `std::cout`

Insertion operators chain left to right, so one statement can print many pieces. Strings, characters, integers, and floating-point numbers all work:

```cpp
#include <iostream>
#include <string>

int main() {
  const std::string course = "CS 128";
  int students = 240;
  double ratio = 0.25;
  std::cout << course << " has " << students << " students, ratio " << ratio << '\n';
}
```

```output
CS 128 has 240 students, ratio 0.25
```

`'\n'` ends a line. `std::endl` also ends the line but additionally **flushes** the stream, forcing buffered characters out immediately. Flushing is slow, so use `'\n'` unless you specifically need the flush.

A few things surprise people:

- A `bool` prints as `1` or `0`, not `true` or `false`.
- A `double` prints with at most six significant digits, and a whole-number `double` prints without a decimal point. `4.0` prints as `4`.
- Containers such as `std::vector`, `std::map`, and `std::set` cannot be inserted into a stream directly. You write a loop and insert the elements one at a time.

```cpp bad
#include <iostream>
#include <vector>

int main() {
  std::vector<int> scores{90, 85};
  std::cout << scores << "\n";  // error: no operator<< for std::vector
  return 0;
}
```

### Formatting numbers

When you need a fixed number of decimal places, include `<iomanip>` and insert two **manipulators**: `std::fixed` (always show a decimal point, never scientific notation) and `std::setprecision(n)` (with `std::fixed`, the number of digits after the point).

```cpp
#include <iomanip>
#include <iostream>

int main() {
  double gpa = 4.0;
  double price = 3.5;
  std::cout << gpa << " " << price << "\n";

  std::cout << std::fixed << std::setprecision(2);
  std::cout << gpa << " " << price << "\n";
}
```

```output
4 3.5
4.00 3.50
```

Manipulators change the stream itself, so the two-decimal setting stays in effect for every later number sent to `std::cout`.

## Reading with `std::cin`

`std::cin >> variable` reads characters from standard input and converts them to the type of `variable`. Here is a program that reads two words:

```cpp
#include <iostream>
#include <string>

int main() {
  std::cout << "Enter first and last name: ";
  std::string first;
  std::string last;
  std::cin >> first >> last;
  std::cout << "Hello, " << last << ", " << first << "\n";
}
```

```input
Ada Lovelace
```

```output
Enter first and last name: Hello, Lovelace, Ada
```

At a real terminal you would see the prompt, type the name yourself, and see it on the screen before the greeting appears, like this:

```console
$ ./greet
Enter first and last name: Ada Lovelace
Hello, Lovelace, Ada
```

In the output block above, the typed name is missing because it came from the input block, not from a keyboard. The program printed exactly the same characters in both cases.

### How `>>` decides where a value ends

Every extraction follows the same three steps:

1. Skip any **whitespace** (spaces, tabs, newlines) at the front of the stream.
2. Read characters for as long as they can belong to the target type.
3. Stop at the first character that cannot belong, and leave that character in the stream for the next read.

What "can belong" depends on the type of the variable:

| Target type | Characters it accepts |
| --- | --- |
| `int` | an optional sign, then digits |
| `double` | digits, at most one `.`, and an optional exponent |
| `char` | exactly one non-whitespace character |
| `std::string` | any non-whitespace characters, up to the next whitespace |

So whitespace separates values, but the target type also separates values. The input need not contain any whitespace at all:

```cpp
#include <iostream>

int main() {
  int hours = 0;
  char colon = '\0';
  int minutes = 0;
  std::cin >> hours >> colon >> minutes;
  std::cout << hours << " hours, " << minutes << " minutes\n";
}
```

```input
9:05
```

```output
9 hours, 5 minutes
```

The first read takes `9` and stops at `:` because a colon is not a digit. That colon is still in the stream, so the `char` read takes it and throws it away (the variable is only there to absorb the delimiter). The last read takes `05` and stores the number 5; an `int` does not remember leading zeros.

Because spaces and newlines are all just whitespace to `>>`, `7 1.25 cat` on one line and the same three values on three separate lines read identically.

!!! warning "Common mistake: assuming the format instead of knowing it"
    `>>` has no way to ask what you meant. If the program expects an integer and the user types `abc`, the read fails and the variable is not set to anything useful. You must know the format of your input in advance, and you must say in your prompt or documentation what that format is. The next section shows how to notice a failed read; a later lesson covers recovering from one.

### Reading until the input ends

Often you do not know how many values are coming. Check the stream after each read: the stream remembers whether the last operation succeeded, and `fail()` returns `true` if it did not. A read fails when the next characters do not match the type, and also when the input has run out.

```cpp
#include <iostream>

int main() {
  int total = 0;
  int value = 0;
  while (true) {
    std::cin >> value;
    if (std::cin.fail()) {
      break;
    }
    total += value;
  }
  std::cout << "total = " << total << "\n";
}
```

```input
4 8 15
16 23 42
```

```output
total = 108
```

Check `fail()` immediately after the read and before you use the value. If you add `value` to the total first, a failed read adds garbage.

You will see this loop written more compactly in other people's code. `std::cin >> value` is an expression whose result is the stream itself, which is also why `std::cin >> a >> b` chains. A stream used as a condition is `true` when the last read succeeded, so `while (std::cin >> value) { total += value; }` does exactly what the longer version does.

## Reading from files

An `std::ifstream` (input file stream) is a stream bound to a file. Include `<fstream>`, then construct the stream with the file's name. After that you read from it with exactly the operators you used on `std::cin`.

The program below first writes a small data file, so that the example is self-contained, and then reads it back:

```cpp
#include <fstream>
#include <iostream>
#include <string>

int main() {
  {
    std::ofstream out("note.txt");
    out << "hello from a file\n";
  }

  std::ifstream in("note.txt");
  std::string word;
  in >> word;
  std::cout << "first word: " << word << "\n";
}
```

```output
first word: hello
```

The inner braces end the scope of `out`, and a file stream closes its file when its variable goes out of scope. That detail matters in the writing section below.

Relative file names are resolved against the directory the program is **run from**, not the directory that holds the source code. A common reason a file "does not exist" is running the program from the wrong place.

### Checking that the file opened

Opening can fail: the file may not exist, or you may lack permission. A stream that failed to open does not crash anything. It silently fails every read. Call `is_open()` right after constructing the stream:

```cpp
std::ifstream ifs("input.txt");
if (!ifs.is_open()) {
  std::cerr << "Could not open input.txt\n";
  return 1;
}
```

Returning a nonzero value from `main` tells the shell that the program failed.

### Reading a whole line

Files often start with a header line that you want to skip. The function `std::getline(stream, text)` reads characters from `stream` into the string `text` up to the next newline. The newline is removed from the stream but is not stored in `text`. The function changes `text` itself; how a function can change its arguments is covered in a later lesson, and for now you only need to know that it does.

```cpp
std::string header;
std::getline(ifs, header);   // read and discard the first line
```

`std::getline` also returns the stream, so `while (std::getline(ifs, line))` reads every line of a file one by one, stopping at the end.

Prefer `>>` for structured data, because it converts values for you. Use `std::getline` when you want the raw text of a line.

!!! warning "Common mistake: mixing `>>` and `std::getline`"
    After `std::cin >> age`, the newline you typed after the number is still in the stream. A following `std::getline` reads from that point to the newline, and gets an empty string:

    ```cpp
    #include <iostream>
    #include <string>

    int main() {
      int age = 0;
      std::cin >> age;
      std::string line;
      std::getline(std::cin, line);
      std::cout << "age=" << age << " line=[" << line << "]\n";
    }
    ```

    ```input
    21
    hello world
    ```

    ```output
    age=21 line=[]
    ```

    The line `hello world` has not been read at all. Until you learn how to discard the leftover newline, avoid switching between `>>` and `std::getline` on the same stream.

## Parsing CSV records

A **CSV** (comma-separated values) file stores one record per line, with fields separated by commas. Here is the plan for reading one:

1. Open the file and check it opened.
2. Discard the header line, if there is one.
3. Loop: read one whole record with a chain of `>>` reads, using `char` variables to absorb the commas, and stop when a read fails.

```cpp
#include <fstream>
#include <iostream>
#include <string>

int main() {
  {
    std::ofstream out("temps.csv");
    out << "day, high, low\n";
    out << "1, 21.5, 12.5\n";
    out << "2, 19.0, 10.5\n";
    out << "3, 24.0, 15.0\n";
  }

  std::ifstream ifs("temps.csv");
  if (!ifs.is_open()) {
    std::cerr << "Could not open temps.csv\n";
    return 1;
  }

  std::string header;
  std::getline(ifs, header);

  double high_sum = 0.0;
  int days = 0;
  while (true) {
    int day = 0;
    double high = 0.0;
    double low = 0.0;
    char comma = '\0';
    ifs >> day >> comma >> high >> comma >> low;
    if (ifs.fail()) {
      break;
    }
    high_sum += high;
    ++days;
    std::cout << "day " << day << ": " << low << " to " << high << "\n";
  }
  std::cout << days << " days, average high " << high_sum / days << "\n";
}
```

```output
day 1: 12.5 to 21.5
day 2: 10.5 to 19
day 3: 15 to 24
3 days, average high 21.5
```

Follow one record through. `ifs >> day` reads `1` and stops at the comma. `ifs >> comma` reads that comma. `ifs >> high` skips the space after the comma and reads `21.5`, and so on. When the file runs out, the read of `day` fails, `fail()` is `true`, and the loop ends before the half-filled variables are used. Notice that `19.0` printed as `19`, which is the default `double` formatting from earlier.

This code trusts the file. It never checks that `comma` really holds a comma, so a line using semicolons would be misread. Checking input like that is the subject of a later lesson.

### Text fields

`>>` into a `std::string` stops at whitespace, so it cannot read a field that contains spaces, and it will not stop at a comma either. When the text field is the last one on the line, read the numeric fields with `>>` and then take the rest of the line with `std::getline`:

```cpp
#include <fstream>
#include <iostream>
#include <string>

int main() {
  {
    std::ofstream out("people.csv");
    out << "7,91,Ada Lovelace\n";
    out << "12,84,Alan Turing\n";
  }

  std::ifstream ifs("people.csv");
  while (true) {
    int id = 0;
    int score = 0;
    char comma = '\0';
    std::string name;
    ifs >> id >> comma >> score >> comma;
    std::getline(ifs, name);
    if (ifs.fail()) {
      break;
    }
    std::cout << name << " (#" << id << ") scored " << score << "\n";
  }
}
```

```output
Ada Lovelace (#7) scored 91
Alan Turing (#12) scored 84
```

After the second comma is read, everything left on the line, spaces included, belongs to `name`. The file has no space after the commas on purpose: `std::getline` keeps every character it reads, so a space after the last comma would become the first character of the name.

## Writing to files

An `std::ofstream` (output file stream) is bound to a file you want to write. Everything you know about `std::cout` applies: use `<<`, chain values, and use manipulators such as `std::fixed`. The target is the only difference.

```cpp
#include <fstream>
#include <string>
#include <vector>

struct Student {
  std::string name;
  int uin;
  double gpa;
};

int main() {
  std::vector<Student> students;
  students.push_back(Student{"Jack", 1234, 3.23});
  students.push_back(Student{"Jill", 5678, 3.67});

  std::ofstream ofs("grades.csv");
  ofs << "Name,UIN,GPA\n";
  for (std::size_t i = 0; i < students.size(); ++i) {
    ofs << students[i].name << ',' << students[i].uin << ',' << students[i].gpa << '\n';
  }
}
```

After this program runs, `grades.csv` holds:

```text
Name,UIN,GPA
Jack,1234,3.23
Jill,5678,3.67
```

### Overwrite or append

By default, opening a file for writing **truncates** it: if the file already exists, its contents are erased the moment the stream is constructed, before you have written anything. To keep the existing contents and add to the end instead, pass the append flag as a second argument:

```cpp
std::ofstream ofs("log.txt", std::ios::app);   // append mode
```

This program shows the difference. The helper `PrintFile` reads a file back and prints its lines:

```cpp
#include <fstream>
#include <iostream>
#include <string>

void PrintFile(std::string name) {
  std::ifstream in(name);
  std::string line;
  while (std::getline(in, line)) {
    std::cout << line << "\n";
  }
}

int main() {
  {
    std::ofstream out("log.txt");
    out << "run 1\n";
  }
  {
    std::ofstream out("log.txt", std::ios::app);
    out << "run 2\n";
  }
  PrintFile("log.txt");

  std::cout << "--- reopened without append ---\n";
  {
    std::ofstream out("log.txt");
    out << "run 3\n";
  }
  PrintFile("log.txt");
}
```

```output
run 1
run 2
--- reopened without append ---
run 3
```

Truncation is silent and permanent, so be careful with file names. A program that "just writes a report" and is given the name of an existing data file destroys that data.

### Closing and flushing

An output stream **buffers**: the characters you insert wait in memory and are handed to the operating system in larger batches. They are guaranteed to reach the file once the stream is **closed** (or **flushed**). A file stream closes itself when it goes out of scope, and you can close it earlier by calling `out.close()`.

!!! warning "Common mistake: reading a file you are still writing"
    If one function writes a file and then opens it for reading while the `std::ofstream` variable is still alive, the reader may see an incomplete file, because the last lines are still in the buffer. Close the writer first, by calling `close()` or by putting the writer in its own block, as the examples in this lesson do.

## Recap

- A **stream** is a sequence of characters. `std::cin` and `std::cout` are the terminal; `std::ifstream` and `std::ofstream` (from `<fstream>`) are files; `std::cerr` is a separate stream for error messages.
- `<<` inserts into an output stream and chains left to right. `'\n'` ends a line; `std::endl` also flushes and is rarely needed. Containers must be printed with a loop.
- A `double` prints with six significant digits and no trailing `.0`. Use `std::fixed` and `std::setprecision(n)` from `<iomanip>` for a fixed number of decimals.
- `>>` skips leading whitespace, reads characters that fit the target type, and stops at the first character that does not, leaving it in the stream. A `std::string` read stops at whitespace.
- You must know the input format in advance. After a read, `fail()` tells you whether it worked, and it is `true` both for a bad format and for the end of the input. Check it before using the value.
- `while (stream >> value)` is shorthand for read, test, and use.
- After constructing a file stream, check `is_open()`. Relative paths are relative to where the program runs.
- `std::getline(stream, text)` reads a whole line and discards the newline. Do not mix it with `>>` on one stream until you know how to discard the leftover newline.
- For CSV, read `>> field >> comma >> field` with a `char` to absorb each comma, and loop until a read fails. Discard a header line with `std::getline`.
- Opening an `std::ofstream` truncates the file. Pass `std::ios::app` to append. Close a writer (or end its scope) before reading the same file.
