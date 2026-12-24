---
summary: The extraction operator splits input on whitespace and type, every stream tracks its own good, eof, fail, and bad state, and checking that state after each read is how a program detects malformed input.
---

## Why input needs checking

Suppose a program reads a quantity and a price from a file and multiplies them. Someone saves the file with `ten` where the quantity should be. The read does not crash and it does not print a warning. It quietly stores `0` in the variable, every later read quietly does nothing, and the program prints a total that is wrong. The bug is in the data, but the symptom shows up somewhere else entirely.

Input comes from outside your program, so you cannot assume it is well formed. C++ gives you a way to find out whether each read worked: every stream remembers its own state. This lesson covers how the extraction operator actually splits its input, what the stream states are and what each one means for the next read, how formatted reads go wrong, and how to turn those failures into clear errors. The next lesson covers recovering from them.

## Streams you can test with

Everything in this lesson works the same for `std::cin`, `std::ifstream`, and a third kind of stream that is perfect for experiments: `std::istringstream`, from `<sstream>`. It is an input stream that reads from a `std::string` you hand it, so a program can contain its own input.

A function that reads data should not care where the data comes from. Declare its parameter as `std::istream&` and it will accept all of them. The parameter is a reference because streams cannot be copied, and it is not `const` because reading changes the stream's position and state.

```cpp
#include <fstream>
#include <iostream>
#include <sstream>

int SumAll(std::istream& is) {
  int total = 0;
  int value = 0;
  while (is >> value) {
    total += value;
  }
  return total;
}

int main() {
  std::istringstream text("10 20 30");
  std::cout << SumAll(text) << "\n";

  {
    std::ofstream out("nums.txt");
    out << "1 2\n3\n";
  }
  std::ifstream file("nums.txt");
  std::cout << SumAll(file) << "\n";
}
```

```output
60
6
```

The same function summed a string and a file. It would also sum `std::cin`.

The matching output stream is `std::ostringstream`. You insert into it with `<<` as you would with `std::cout`, and `str()` returns everything it collected as a `std::string`. It is handy for building error messages:

```cpp
#include <iostream>
#include <sstream>

int main() {
  std::ostringstream message;
  message << "line " << 3 << ": expected " << 2 << " fields";
  std::cout << message.str() << "\n";
}
```

```output
line 3: expected 2 fields
```

## How `>>` splits input

You met the rules of the extraction operator in the first I/O lesson. In short: it skips leading whitespace, reads characters while they can belong to the target type, and stops at the first one that cannot, leaving it in the stream. Whitespace is the delimiter between values because a number stops at a space and a `std::string` stops there too.

That last point causes trouble for text. A `std::string` read takes **one word**, never a phrase, and the next read starts in the middle of the phrase:

```cpp
#include <iostream>
#include <sstream>
#include <string>

int main() {
  std::istringstream a("Ada Lovelace 1815");
  std::string name;
  int year = -1;
  a >> name >> year;
  std::cout << "name=" << name << " year=" << year << " fail=" << a.fail() << "\n";

  std::istringstream b("Ada Lovelace,1815");
  std::string full_name;
  int year2 = -1;
  std::getline(b, full_name, ',');
  b >> year2;
  std::cout << "full_name=" << full_name << " year=" << year2 << " fail=" << b.fail() << "\n";
}
```

```output
name=Ada year=0 fail=1
full_name=Ada Lovelace year=1815 fail=0
```

In the first stream, `name` receives `Ada`. The next read expects an integer and finds `Lovelace`, so it fails and `year` becomes 0. The program carries on as if nothing were wrong. The second stream uses `std::getline` with a third argument, the **delimiter**: it reads everything up to (and consumes, but does not store) the first comma, spaces included. Then `>>` reads the year.

You now have three ways to read text:

| Call | Reads | Stops at |
| --- | --- | --- |
| `is >> word` | one word | whitespace |
| `std::getline(is, line)` | a whole line | the newline (consumed, not stored) |
| `std::getline(is, field, ',')` | one field | the delimiter you name (consumed, not stored) |

When a name or phrase may contain spaces, the format must tell you where it ends: a delimiter, or the end of the line. Without that, no reader can know.

The leftover-newline hazard from the first I/O lesson is another consequence of the whitespace rules. After `>>` reads a number, the newline that followed it is still in the stream, and a `std::getline` that comes next reads an empty line. The next lesson shows how to discard it.

## Stream state

Every stream carries four status flags, and the stream's member functions report them.

| Flag | Test | Meaning |
| --- | --- | --- |
| (none set) | `good()` | Everything is fine. The next read will be attempted. |
| `eofbit` | `eof()` | A read tried to go past the last character. There is nothing more to read. |
| `failbit` | `fail()` | A read could not produce a value, either because the characters did not fit the type or because nothing was left. Also true when `badbit` is set. |
| `badbit` | `bad()` | The stream itself is broken, for example a hardware or operating-system error. |

Here is a stream going through its states as the text runs out. The helper prints all four tests:

```cpp
#include <iostream>
#include <sstream>

void PrintState(std::istream& is) {
  std::cout << "good=" << is.good() << " eof=" << is.eof() << " fail=" << is.fail()
            << " bad=" << is.bad() << "\n";
}

int main() {
  std::istringstream in("10 20");
  int a = 0;
  int b = 0;
  int c = 0;
  in >> a;
  PrintState(in);
  in >> b;
  PrintState(in);
  in >> c;
  PrintState(in);
  std::cout << a << " " << b << " " << c << "\n";
}
```

```output
good=1 eof=0 fail=0 bad=0
good=0 eof=1 fail=0 bad=0
good=0 eof=1 fail=1 bad=0
10 20 0
```

The second line is the one to study. Reading `20` succeeded, so `b` holds 20 and `fail()` is false. But to know that the number had ended, the operator had to look for another character and found the end of the text, so `eof` is set. A successful read can leave a stream not `good`.

What each state means for your next input operation:

- **good.** Read away.
- **eof only.** The last read worked and its value is valid. Use it. The next read will fail, because there is nothing left.
- **fail.** The last read did not produce a value, so do not use the variable. The stream also refuses every later read until the failure flag is cleared (next lesson), and the characters that caused the failure are still in the stream.
- **bad.** Treat it as unrecoverable. Report an error and stop reading from that stream.

You will almost never see `badbit` while experimenting. To watch what it does, this program sets it by hand:

```cpp
#include <iostream>
#include <sstream>

int main() {
  std::istringstream in("5");
  in.setstate(std::ios::badbit);
  int v = -1;
  in >> v;
  std::cout << "v=" << v << " fail=" << in.fail() << " bad=" << in.bad() << "\n";
}
```

```output
v=-1 fail=1 bad=1
```

The read did nothing at all, and `fail()` is true even though only `badbit` was set. That is why `fail()` is the one test you need after a read: it answers "did I get a value?" for every kind of problem. A stream also converts to a `bool`, so `if (is)` means `!is.fail()` and `if (!is)` means `is.fail()`. The expression `is >> x` evaluates to the stream, which is why `while (is >> x)` works as a read-and-test loop.

!!! warning "Common mistake: looping on `eof()`"
    `eof()` becomes true only after a read has run into the end, not when the last value has been read. If the file ends with a newline, the loop below makes one more trip than there is data, and the failed read leaves `x` unchanged:

    ```cpp
    #include <iostream>
    #include <sstream>

    int main() {
      std::istringstream with_newline("1 2 3\n");
      int x = 0;
      int sum = 0;
      while (!with_newline.eof()) {
        with_newline >> x;
        sum += x;
      }
      std::cout << "sum = " << sum << "\n";

      std::istringstream without_newline("1 2 3");
      sum = 0;
      while (!without_newline.eof()) {
        without_newline >> x;
        sum += x;
      }
      std::cout << "sum = " << sum << "\n";
    }
    ```

    ```output
    sum = 9
    sum = 6
    ```

    The first sum counts the 3 twice. The second is right only because that text has no trailing newline, so the read of `3` hits the end. A loop whose answer depends on the last byte of the file is a bug. Test the read itself with `while (is >> x)`, or check `fail()` right after each read.

## Examples of format read errors

A **formatted read** converts text to a typed value, and it can fail in several ways. This program reads one `int` from different texts, starting each time with `value` set to `-1`, and prints what became of it and of the stream:

```cpp
#include <iostream>
#include <sstream>
#include <string>

void ReadIntFrom(std::string label, std::string text) {
  std::istringstream in(text);
  int value = -1;
  in >> value;
  std::cout << label << " -> value=" << value << " good=" << in.good() << " eof=" << in.eof()
            << " fail=" << in.fail() << "\n";
}

int main() {
  ReadIntFrom("\"42\"", "42");
  ReadIntFrom("\"42 \"", "42 ");
  ReadIntFrom("\"abc\"", "abc");
  ReadIntFrom("\"12abc\"", "12abc");
  ReadIntFrom("\"3.75\"", "3.75");
  ReadIntFrom("\"99999999999\"", "99999999999");
  ReadIntFrom("\"-\"", "-");
  ReadIntFrom("\"\"", "");
  ReadIntFrom("\"   \"", "   ");
}
```

```output
"42" -> value=42 good=0 eof=1 fail=0
"42 " -> value=42 good=1 eof=0 fail=0
"abc" -> value=0 good=0 eof=0 fail=1
"12abc" -> value=12 good=1 eof=0 fail=0
"3.75" -> value=3 good=1 eof=0 fail=0
"99999999999" -> value=2147483647 good=0 eof=1 fail=1
"-" -> value=0 good=0 eof=1 fail=1
"" -> value=-1 good=0 eof=1 fail=1
"   " -> value=-1 good=0 eof=1 fail=1
```

Several lessons are packed in those lines:

- **Wrong type.** `abc` fails and `value` becomes `0`. The `a` is not consumed; it is still in the stream.
- **A prefix that fits succeeds.** `12abc` reads as 12 and the stream is `good`. `3.75` reads as 3 and leaves `.75` behind. Success means a valid prefix was found, not that the whole token was a valid integer. The leftover characters will break the next read, or be silently ignored if there is none.
- **Overflow fails.** The number is too large for an `int`, so `fail()` is true, and the variable holds the largest `int` rather than anything meaningful.
- **Nothing there fails.** An empty or all-whitespace stream fails with `eof` set, and the variable is not touched at all.
- **The variable is not reliable after a failure.** It might be `0`, the maximum value, or its old value. Never use it. This is why you test the stream first.

Missing and extra data are format errors too. A record that ends early (`ada` with no number after it) fails at the second read. A record with a stray extra field does not fail at all unless the extra field happens to confuse the following read.

## Validating as you read

The rule is the one you already know: check the stream after every read and before you use the value. What remains is deciding what a failure means and how to report it. For a function that loads data, throwing an exception with a message that names the problem is the usual answer, since the caller usually cannot continue without the data.

This loader reads `name points` pairs from a file. It throws for an unopenable file, a malformed record, and a file with no records at all:

```cpp
#include <fstream>
#include <iostream>
#include <stdexcept>
#include <string>
#include <vector>

struct Entry {
  std::string name;
  int points;
};

std::vector<Entry> LoadEntries(std::string path) {
  std::ifstream ifs(path);
  if (!ifs.is_open()) {
    throw std::runtime_error("cannot open " + path);
  }
  std::vector<Entry> entries;
  while (true) {
    std::string name;
    if (!(ifs >> name)) {
      break;  // nothing left: a clean end of the data
    }
    int points = 0;
    if (!(ifs >> points)) {
      throw std::runtime_error("bad record for " + name);
    }
    entries.push_back(Entry{name, points});
  }
  if (entries.empty()) {
    throw std::runtime_error("no records in " + path);
  }
  return entries;
}

void TryLoad(std::string path) {
  try {
    std::vector<Entry> entries = LoadEntries(path);
    std::cout << path << ": " << entries.size() << " records\n";
  } catch (const std::runtime_error& e) {
    std::cout << path << ": error: " << e.what() << "\n";
  }
}

void WriteFile(std::string path, std::string text) {
  std::ofstream out(path);
  out << text;
}

int main() {
  WriteFile("good.txt", "ada 90\nalan 85\n");
  WriteFile("badtype.txt", "ada 90\nalan eighty\n");
  WriteFile("short.txt", "ada 90\ngrace");
  WriteFile("empty.txt", "");
  WriteFile("extra.txt", "ada 90 91 77\nalan 85\n");
  TryLoad("good.txt");
  TryLoad("badtype.txt");
  TryLoad("short.txt");
  TryLoad("empty.txt");
  TryLoad("missing.txt");
  TryLoad("extra.txt");
}
```

```output
good.txt: 2 records
badtype.txt: error: bad record for alan
short.txt: error: bad record for grace
empty.txt: error: no records in empty.txt
missing.txt: error: cannot open missing.txt
extra.txt: 3 records
```

Two details make the loop correct. First, reading the name is the test for "no more data": a `std::string` read fails only when the input is exhausted, so a failure there is a clean end. Second, a failure while reading `points` is always an error, because by then a record has started. `short.txt` ends after `grace`, and the missing number is caught.

The last line is a warning. `extra.txt` has `ada 90 91 77` on its first line, with two values too many. The loader happily reads `91` as the name of a record with `77` points, and reports three valid records. Reading with `>>` alone cannot see line boundaries, because a newline is just whitespace. When a line is the unit of data, read lines.

## One line at a time

The fix is to read each line with `std::getline`, then parse that line with its own `std::istringstream`. A failed read now affects only that line's temporary stream, and you can see when a line has too many or too few fields.

```cpp
#include <iostream>
#include <sstream>
#include <stdexcept>
#include <string>
#include <vector>

struct Entry {
  std::string name;
  int points;
};

std::vector<Entry> ParseEntries(std::istream& is) {
  std::vector<Entry> entries;
  std::string line;
  int line_number = 0;
  while (std::getline(is, line)) {
    ++line_number;
    std::istringstream fields(line);
    std::string name;
    if (!(fields >> name)) {
      continue;  // blank line
    }
    int points = 0;
    if (!(fields >> points)) {
      throw std::runtime_error("line " + std::to_string(line_number) + ": expected points");
    }
    std::string extra;
    if (fields >> extra) {
      throw std::runtime_error("line " + std::to_string(line_number) + ": unexpected '" + extra + "'");
    }
    if (points < 0) {
      throw std::runtime_error("line " + std::to_string(line_number) + ": negative points");
    }
    entries.push_back(Entry{name, points});
  }
  return entries;
}

int main() {
  std::vector<std::string> texts = {
      "ada 90\nalan 85\n",
      "ada 90\n\nalan 85\n",
      "ada 90 91 77\nalan 85\n",
      "ada 90\nalan\n",
      "ada 90\nalan -5\n",
  };
  for (std::string text : texts) {
    std::istringstream in(text);
    try {
      std::vector<Entry> entries = ParseEntries(in);
      std::cout << entries.size() << " records\n";
    } catch (const std::runtime_error& e) {
      std::cout << "error: " << e.what() << "\n";
    }
  }
}
```

```output
2 records
2 records
error: line 1: unexpected '91'
error: line 2: expected points
error: line 2: negative points
```

The trick for catching extra data is `if (fields >> extra)`. After the expected fields have been read, a successful read of one more token means something was left over. A failure there, which is the normal case, means the line held exactly what the format allows. The function also reports line numbers (`std::to_string` turns the integer into text for the message), which is what makes an error message useful to whoever has to fix the file, and it checks meaning (non-negative points) as well as syntax.

Notice that `ParseEntries` takes an `std::istream&`. It does not know or care whether the lines came from a file, a string, or the keyboard, which is why this program could test it with plain strings.

## Recap

- `>>` skips whitespace, reads the longest prefix that fits the target type, and stops. A `std::string` read takes one word. Use `std::getline(is, line)` for a line and `std::getline(is, field, delim)` for a delimited field.
- `std::istringstream` reads from a string and `std::ostringstream` builds one with `str()`. A function that reads should take `std::istream&` so it works with any of them.
- A stream has four states: `good()` (nothing wrong), `eof()` (a read ran into the end), `fail()` (the last read produced no value), `bad()` (the stream is broken). `fail()` is also true when `bad()` is.
- A successful read can set `eof`. Do not loop on `eof()`. Loop on the read itself: `while (is >> x)`.
- A failed stream refuses all further reads, and the offending characters stay in it. The variable you tried to fill is unreliable: do not use it.
- A prefix that fits is a success. `12abc` reads as 12 and `3.75` reads as 3, so leftovers are your problem to detect.
- Check the stream after every read, before using the value. A failed first field means a clean end of data; a failure later in a record means the record is malformed.
- When lines are the unit of data, read with `std::getline` and parse each line with its own `std::istringstream`. Reading one more token (`fields >> extra`) detects extra fields.
- Validate meaning as well as format, and throw an exception whose message says what was wrong and where.
