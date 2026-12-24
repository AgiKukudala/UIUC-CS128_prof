---
summary: After a formatted read fails, call clear() to reset the stream's error flags and ignore() to skip the characters that caused the failure, so that reading can continue.
---

## Why a failed stream stays stuck

The last lesson showed how to notice that a read failed: check `fail()` after the read. Noticing is half the job. Sometimes the right response is to throw an exception, but often it is not. A program that reads a thousand records should not discard all of them because record 412 has a typo, and a program that asks the user for a number should ask again instead of quitting.

The obvious fix does not work. Here is a loop that tries to read an integer three times from the text `abc 7`, hoping to get past the bad `abc` to the 7:

```cpp
#include <iostream>
#include <sstream>

int main() {
  std::istringstream in("abc 7");
  int value = 0;
  for (int attempt = 1; attempt <= 3; ++attempt) {
    in >> value;
    if (in.fail()) {
      std::cout << "attempt " << attempt << ": failed\n";
    } else {
      std::cout << "attempt " << attempt << ": got " << value << "\n";
    }
  }
}
```

```output
attempt 1: failed
attempt 2: failed
attempt 3: failed
```

The 7 is never read. Two separate things are wrong, and recovery means fixing both:

1. **The stream is in the fail state.** A stream whose `failbit` is set refuses every read, so attempts 2 and 3 never even looked at the text.
2. **The bad characters are still in the stream.** The failed read did not consume the `a`. Even a stream that accepted reads again would meet the same `abc`.

The loop above stops after three tries only because it was written to. With a real `std::cin`, a loop that retries without fixing both problems spins forever, printing its prompt thousands of times a second.

## `clear()`: reset the flags

`clear()` sets the stream's state back to good, which fixes the first problem and only the first:

```cpp
#include <iostream>
#include <sstream>

int main() {
  std::istringstream in("abc 7");
  int value = 0;
  in >> value;
  std::cout << "after first read: fail=" << in.fail() << "\n";

  in.clear();
  std::cout << "after clear: fail=" << in.fail() << "\n";

  in >> value;
  std::cout << "after retry: fail=" << in.fail() << "\n";

  in.clear();
  char next = '?';
  in >> next;
  std::cout << "next char: " << next << "\n";
}
```

```output
after first read: fail=1
after clear: fail=0
after retry: fail=1
next char: a
```

After `clear()` the stream is willing to read again, but the retry fails at once for a new reason: the `a` is still there. The final lines show it, with a second `clear()` and a `char` read that returns the `a` the integer read refused.

Use `clear()` for the failure caused by a format mismatch. If `bad()` is true, something deeper is broken, and wiping the flags would only hide it. If the failure was the end of the input, `clear()` resets `eofbit` too, but the stream still has no data, so a loop that retries after end-of-file spins forever. Test `eof()` first.

## `ignore()`: discard characters

`ignore(count, delim)` removes characters from an input stream and throws them away. It stops as soon as one of two things happens:

- it has discarded `count` characters, or
- it has discarded the character `delim`. The delimiter is **consumed**, so the next read starts after it.

With no arguments, `ignore()` discards exactly one character. If the input ends first, it stops there.

This program shows each case. After every call, `peek()` reports the next character without removing it:

```cpp
#include <iostream>
#include <sstream>

int main() {
  std::istringstream in("abc,def;ghi\nnext");

  in.ignore(100, ',');                      // discards "abc,"
  std::cout << static_cast<char>(in.peek());

  in.ignore(2, ';');                        // count runs out first: discards "de"
  std::cout << static_cast<char>(in.peek());

  in.ignore(100, '\n');                     // discards "f;ghi\n"
  std::cout << static_cast<char>(in.peek());

  in.ignore();                              // discards one character
  std::cout << static_cast<char>(in.peek()) << "\n";
}
```

```output
dfne
```

The four letters are the characters `peek()` saw: `d`, `f`, `n`, `e`. In the second call, the limit of 2 is reached before any `;` is, so the call stops early with the stream at `f`. That is why a count limit matters: it is a safety net, and also a way to skip a fixed number of characters.

To skip an entire line of any length, you want "no limit". The standard way to write that is the largest count a stream can hold, from `<limits>`:

```cpp
in.ignore(std::numeric_limits<std::streamsize>::max(), '\n');
```

It is long, but it is always written the same way. Read it as "throw away everything up to and including the next newline".

## Clear first, then ignore

Put the two together and you can recover from a failed read. **The order matters.** `ignore()` is an input operation, so on a stream in the fail state it refuses to do anything, exactly as a read does:

```cpp
#include <iostream>
#include <sstream>

int main() {
  std::istringstream wrong("abc\n12");
  int n = 0;
  wrong >> n;
  wrong.ignore(100, '\n');   // does nothing: the stream is still failed
  wrong.clear();
  wrong >> n;
  std::cout << "ignore then clear: n=" << n << " fail=" << wrong.fail() << "\n";

  std::istringstream right("abc\n12");
  right >> n;
  right.clear();
  right.ignore(100, '\n');   // now it can discard "abc\n"
  right >> n;
  std::cout << "clear then ignore: n=" << n << " fail=" << right.fail() << "\n";
}
```

```output
ignore then clear: n=0 fail=1
clear then ignore: n=12 fail=0
```

The recovery recipe has three steps and always in this order:

1. Detect the failure with `fail()`.
2. `clear()` the flags.
3. `ignore(n, delim)` the characters that caused it.

What `n` and `delim` should be depends on your data, and is the subject of the last section.

### Recovering in a record-per-line file

Here is the recipe in a loop. Each line of the input is meant to be a pair of integers, `id value`. A bad line is skipped and counted, and reading carries on.

```cpp
#include <iostream>
#include <limits>
#include <sstream>
#include <vector>

struct Sample {
  int id;
  int value;
};

std::vector<Sample> ReadSamples(std::istream& is, int& skipped) {
  std::vector<Sample> samples;
  skipped = 0;
  while (true) {
    int id = 0;
    int value = 0;
    is >> id >> value;
    if (is.fail()) {
      if (is.eof()) {
        break;  // the data ended; there is nothing to skip
      }
      ++skipped;
      is.clear();
    } else {
      samples.push_back(Sample{id, value});
    }
    is.ignore(std::numeric_limits<std::streamsize>::max(), '\n');
  }
  return samples;
}

int main() {
  std::istringstream in("3 4\nx 5\n6 7 oops\n8 y\n9 10\n");
  int skipped = 0;
  std::vector<Sample> samples = ReadSamples(in, skipped);
  for (std::size_t i = 0; i < samples.size(); ++i) {
    std::cout << "(" << samples[i].id << "," << samples[i].value << ") ";
  }
  std::cout << "\nskipped: " << skipped << "\n";
}
```

```output
(3,4) (6,7) (9,10) 
skipped: 2
```

Follow the four lines of input. `3 4` reads fine. `x 5` fails on the `x`, so the line is counted, `clear()` resets the flags, and the `ignore` after the `if` discards the rest of the line. `6 7 oops` reads fine as `(6,7)`, and the same `ignore` then discards the leftover `oops`, which would otherwise have broken the next read. `8 y` fails on the `y`, the second value, and is skipped.

Three details deserve attention:

- **Check `eof()` before recovering.** A failed read at the end of the data is not an error to skip. The check ends the loop. Without it, `clear()` would let the loop run forever.
- **One `ignore` serves both outcomes.** Whether the line was good or bad, the rest of it is of no interest, so the loop discards it the same way.
- **Nothing is stored from a bad line.** The `x 5` line had a valid 5 on it, but a half-valid record is dropped whole.

A truncated final record, such as a lone `5` at the very end, also looks like the end of the data in this loop. If that matters to your application, check whether the failed read had already stored a value before deciding it was a clean end.

## Re-prompting for input

Interactive programs use the same recipe to ask again. This function keeps prompting until it gets a number in range, and gives up only if the input has ended. It takes the stream as a parameter, so a real program would pass `std::cin`; here it is tested on strings:

```cpp
#include <iostream>
#include <limits>
#include <sstream>

bool ReadInRange(std::istream& is, int lo, int hi, int& result) {
  while (true) {
    std::cout << "Enter a number from " << lo << " to " << hi << ":\n";
    int value = 0;
    is >> value;
    if (is.fail()) {
      if (is.eof()) {
        return false;  // no more input will ever arrive
      }
      std::cout << "That is not a number.\n";
      is.clear();
      is.ignore(std::numeric_limits<std::streamsize>::max(), '\n');
    } else if (value < lo || value > hi) {
      std::cout << value << " is out of range.\n";
    } else {
      result = value;
      return true;
    }
  }
}

int main() {
  std::istringstream typed("abc\n-5\n250\n42\n");
  int n = 0;
  if (ReadInRange(typed, 1, 100, n)) {
    std::cout << "chosen: " << n << "\n";
  }

  std::istringstream ended("abc\n");
  if (!ReadInRange(ended, 1, 100, n)) {
    std::cout << "input ended\n";
  }
}
```

```output
Enter a number from 1 to 100:
That is not a number.
Enter a number from 1 to 100:
-5 is out of range.
Enter a number from 1 to 100:
250 is out of range.
Enter a number from 1 to 100:
chosen: 42
Enter a number from 1 to 100:
That is not a number.
Enter a number from 1 to 100:
input ended
```

Two kinds of invalid input appear here, and they are handled differently. `abc` is a **format** error: the stream fails, so it needs `clear()` and `ignore()`. `-5` and `250` are **range** errors: the read succeeded and the stream is perfectly healthy, so all the function does is ask again. Calling `clear()` after a range error would be harmless but pointless. Leaving it out after a format error is the bug.

!!! danger "Common mistake: forgetting the end of input"
    The second call shows why the `eof()` test is not optional. Once the input is gone, every read fails, `clear()` makes the stream usable again, and the next read fails again immediately. A loop that handles format errors but never tests `eof()` runs forever as soon as someone presses Ctrl-D, or when a file runs out.

## Choosing what to skip

`clear()` is always the same call. The argument to `ignore()` is where you decide, from the format of your data, how much to throw away.

| Situation | Call | What it discards |
| --- | --- | --- |
| One record per line | `ignore(max, '\n')` | the rest of this line |
| Records separated by `;` | `ignore(max, ';')` | the rest of this record |
| A single stray character between values | `ignore()` | one character |
| A field of known width | `ignore(8)` | exactly 8 characters (or fewer at the end) |

Here `max` stands for `std::numeric_limits<std::streamsize>::max()`.

Skipping is a choice with a cost: the characters you discard are gone. In the earlier example, a bad value on a line threw away the good value next to it. Decide whether that is acceptable for your program and, if you skip, report how many records were lost, as `ReadSamples` does with its counter. The other policy, throwing an exception as in the last lesson, is just as valid when a damaged record means the whole file cannot be trusted. Read the objective of the program before choosing between them.

### Discarding the leftover newline

The same tool fixes the hazard from earlier lessons. After `std::cin >> age` the newline that ended the number is still unread, so a following `std::getline` returns an empty line. Discard through the end of that line first:

```cpp
#include <iostream>
#include <limits>
#include <string>

int main() {
  int age = 0;
  std::cin >> age;
  std::cin.ignore(std::numeric_limits<std::streamsize>::max(), '\n');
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
age=21 line=[hello world]
```

A bare `std::cin.ignore()` often works in a quick test, because it throws away exactly the newline. It breaks as soon as the user types a space or another character after the number, so the full "to the newline" form is the safe one.

### An alternative: one line at a time

When your data is one record per line, you can avoid recovering the main stream at all. Read each line with `std::getline` and parse it with its own `std::istringstream`, as in the last lesson. A bad line can only break its own temporary stream, which is thrown away anyway, so `clear()` and `ignore()` are not needed. Use `clear()` and `ignore()` when you are reading straight from the stream, as in the examples above, or when the records are separated by something other than newlines.

## Recap

- After a failed read the stream stays failed: it refuses all reads until its flags are cleared, and the characters that caused the failure are still in it. Recovery has to fix both.
- `clear()` resets the stream's error flags to good. It does not remove any characters. Use it for format failures, and test `eof()` first, because clearing at the end of the input leads to an endless loop.
- `ignore(n, delim)` discards up to `n` characters and stops after discarding `delim`, which it consumes. `ignore()` with no arguments discards one character. Use `std::numeric_limits<std::streamsize>::max()` from `<limits>` for "no limit".
- Call `clear()` before `ignore()`. On a failed stream, `ignore()` does nothing.
- The recipe: check `fail()`, then check `eof()` (stop if true), then `clear()`, then `ignore(...)`, then continue.
- Pick `ignore`'s arguments from the data format: to the newline for one record per line, to the delimiter for delimited records, or a fixed count.
- Skipping loses data. Count what you skip, or throw an exception if damaged data should stop the program.
- A range error is not a stream failure: the stream is fine, so just ask again.
- `std::cin >> n` followed by `ignore(max, '\n')` discards the leftover newline, so a following `std::getline` reads the next line.
