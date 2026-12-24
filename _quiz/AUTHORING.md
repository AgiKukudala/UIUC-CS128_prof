# Writing the questions for CS 128 site 2

One student is learning C++ from these lessons. While reading, they answer questions in the
page: multiple choice after every section, a couple of typed answers, and short coding
exercises that compile in the browser. Days later the same questions come back in mixed
review rounds. The four problems at the end of each lesson already exist (`_src/NN/p1.md` to
`p4.md`) and are done separately in VS Code. Do not touch or duplicate those.

**The multiple-choice questions are the most important part of this site.** The student asked
for "the perfect ones". A lesson with 11 excellent questions beats one with 16 decent ones.

You write one file per lesson: `_quiz/NN.toml`, where `NN` matches `_src/NN/`.

Read these three finished files first. They are the standard to match, in tone and in depth:

- `_quiz/26.toml` (arrays: an ordinary C++ lesson)
- `_quiz/05.toml` (selection: an early lesson, before functions, so exercises are whole programs)
- `_quiz/21.toml` (make: a tools lesson, with an exercise that checks a file)

## What each lesson needs

| Part | How many | Where it appears |
| --- | --- | --- |
| `[[mcq]]` with `after` | 7 to 10 | In the reading, right after the named heading's text |
| `[[mcq]]` with `recall = true` | 4 or 5 | In the drill at the end of the tutorial |
| `[[type]]` | 1 or 2 | In the reading: a short typed answer |
| `[[code]]` | 2 (3 if the lesson is code-heavy, 1 is acceptable in a tools lesson) | In the reading: a short exercise with an editor |

Every `##` section except the first and `Recap` needs at least one question after it. Give the
sections that carry the hard ideas two or three. Put the easier question first.

`after` must be the exact heading text, including backticks. It can be a `###` heading. The
question appears just before the next heading, so it may use only what has been taught **up to
that point**. Do not rely on later sections or later lessons. The order of lessons is in
`_src/AUTHORING.md`.

## What makes a question good

1. **It tests understanding, not memory of a sentence.** Ask what code prints, which line is
   wrong, which fix works, which declaration fits a need, what happens if one thing changes. At
   most a third may ask for a definition or a fact, and even those should be put as a situation.
   If the answer can be found by matching words with a sentence in the text, rewrite it.
2. **Every wrong option is a real mistake.** Decide first what students get wrong about this
   idea: off by one, thinking a copy is made, `=` for `==`, integer division, thinking the
   destructor runs earlier, forgetting the null check. Each wrong option is the answer you get
   by making one of those mistakes. If you cannot name the mistake behind an option, replace
   it. No jokes, no obviously silly options, no "all/none of the above".
3. **Each `why` teaches.** For a wrong option, name the mistake and say what is true instead,
   in one to three short sentences. For the right option, explain the mechanism. Never start
   with "Correct", "Right", "Incorrect" or "No,". The student reads the `why` of the option
   they picked and the `why` of the right one, so each must make sense by itself.
4. **Exactly one answer is defensible.** Assume C++20, Apple clang, a 64-bit Mac. Check each
   wrong option by asking "could a careful expert argue for this?". If a program has undefined
   behaviour, never ask what it prints; ask what C++ guarantees.
5. **The answer cannot be guessed from its shape.** Keep all options about the same length and
   the same grammar. The right one must not usually be the longest or the most carefully
   qualified. The checker enforces this, because it is the most common flaw. Trim the right
   option and move the explanation to its `why`; or make the wrong options as specific.
6. **It stands alone.** Questions come back days later without the lesson around them. Show all
   the code needed. Never write "the example above", "in this lesson", or "the previous
   question".
7. **No repeats.** Two questions in a lesson never test the same thing in the same way. Recall
   questions revisit the lesson's most important ideas from a new side: different code, the
   question turned around, or two ideas combined. Do not reuse the lesson's own examples or
   numbers; write new code.
8. **It is short.** One idea per question. Code of 12 lines or fewer where possible, never more
   than 22. Two-space indent, Google style names (`PascalCase` functions, `snake_case`
   variables), braces on every body, no `using namespace std;`.

Write plainly, in second person. No emoji, no em dashes, no hype.

Aim for at least half the questions in a C++ lesson to show code.

## Format: TOML

Always use triple single quotes `'''...'''` for text. Inside them nothing is escaped, so C++ code
and apostrophes can be written as they are. Text is Markdown: use backticks around code.

### Multiple choice

```toml
[[mcq]]
id = "partial-init"               # kebab-case, unique in the file; never change it later
after = "Initializing an array"   # OR recall = true, never both
ask = '''What does this print?'''
code = '''
int a[4] = {5};
std::cout << a[0] << " " << a[3];
'''
verify = "output"
right = ['''`5 0`''', '''why it is right''']
wrong = [
  ['''`5 5`''', '''why someone picks it, and what is true'''],
  ['''`0 5`''', '''...'''],
  ['''`4 0`''', '''...'''],
]
```

Always three wrong options (two only if a third would be silly). The page shuffles them. An
option that spans several lines is shown as a block, so write multi-line output as plain lines
without backticks.

### `code` and `verify`

`code` is shown as is. For C++ you may leave out `#include` lines (the checker adds the common
ones), and you may show either a full program with `int main()` or just statements, which are
wrapped in a `main`. A snippet that only defines functions also works. If a snippet mixes
functions with loose statements, write out `int main()`.

Every C++ `code` needs a `verify`, and the checker then proves the answer:

| `verify` | What the checker does |
| --- | --- |
| `"output"` | Runs it. The right option, without backticks, must be exactly what it prints. If the right option is a sentence instead, give the real output in `prints = '''...'''`. Optional `stdin`. |
| `"fill"` | The code contains `____`. Each option is put in the blank. The right one must compile and print `prints`; every wrong one must fail to compile or print something else. Excellent for "which line completes this". |
| `"compiles"` | It must compile. |
| `"error"` | It must **not** compile. Add `error_line = 4` (line of the shown code) to prove which line is at fault, or `error_has = '''text'''` for part of the message. |
| `"sanitizer"` | Running it must trigger AddressSanitizer or UBSan. Optional `sanitizer_has = "heap-use-after-free"`. |
| `"leak"` | A program with `int main()` that leaks memory from `new`. |
| `"none"` | Not checked. Only for code that cannot compile alone (Catch2, several files) or a rewrite question. Avoid it. |

Prefer `output`, `fill`, `error` and `sanitizer`: they make a wrong answer key impossible.
Do not print addresses, garbage values, or anything that varies between runs. For code that is
not C++, set `lang = "sh"`, `"make"`, `"console"`, `"text"` or `"diff"` and leave out `verify`.

### Typed answer

```toml
[[type]]
id = "zero-all"
after = "Initializing an array"
ask = '''Complete the declaration so that every element starts at 0.'''
code = '''...'''
verify = "fill"          # or "output": the student types what the program prints
prints = "0"
answers = ["{}", "{0}"]  # every answer that should be accepted; spacing is ignored
why = '''...'''
```

Use these for things worth producing from memory: a declaration, an operator, a flag, a
command, a printed result. The answer must be short and unambiguous. List every reasonable
variant.

### Coding exercise

Two to ten lines for the student to write, five minutes at most. It practises the idea the
section just taught, in a small concrete situation. Give them the surrounding pieces ready
made (`given`: helper functions, a struct, the class around the method) so they write only the
part that matters. Good shapes: finish a function, write one method of a given class, fix a bug
that the sanitizer reports, add the missing case.

```toml
[[code]]
id = "fix-reverse"
after = "Mistakes to watch for"
title = "Fix the off-by-one"      # short, about the task
kind = "function"                  # function | program | files
prompt = '''What to write, and exactly what it must do in edge cases.'''
given = '''...'''                  # optional, read-only code placed before the student's code
starter = '''...'''                # what the editor starts with; must compile and must fail a test
solution = '''...'''               # what the finished editor content looks like
hint = '''A nudge, not the code.'''
takeaway = '''One sentence to remember, shown after they pass.'''
leaks = true                       # optional: fail if memory from new is never deleted
[[code.tests]]
run = '''int a[3] = {7, 8, 9};
Reverse(a, 3);
Print(a, 3);'''
expect = "9 8 7"
```

- `kind = "function"`: the student's code defines functions or classes, with no `main`. Each
  test's `run` is C++ statements that print something. Two to five tests, including an edge case.
  Tests are shown to the student, so keep them readable.
- `kind = "program"`: the editor holds a whole program. Tests have `stdin` (or
  `args = ["a", "b"]`) and `expect`. Use it before "Introduction to functions", and give starter
  code that reads the input.
- `kind = "files"`: the student's text is saved as `save_as` (a `Makefile`, or `answer.sh`) in an
  empty folder, then `run` is a bash script whose output must equal `expect`. For command-line
  and git lessons, use `save_as = "answer.sh"` and have the test build a small scenario, run
  `bash answer.sh`, and print the result (sort any listing). git identity and dates are fixed.
  Only bash, make, git, clang++ and standard Unix tools exist, and nothing outside the folder
  can be written. macOS tools are BSD versions.
- If the task is to fix a compile error, add `starter_broken = true`.
- Everything common is included for the student, so they never type `#include` in a
  `function` exercise. All code runs under AddressSanitizer and UBSan.
- The solution must compile without warnings under `-Wall -Wextra`.
- Do not reuse the task of any of the four problems in `_src/NN/p1.md` to `p4.md`. Skim their
  titles and first lines first.

## Check your work

From the site folder:

    .venv/bin/python quiz.py check 27 28

Fix everything it reports. If the checker disagrees with your answer key, find out which is
really right before changing either one. `PASS` is the minimum. Then run
`.venv/bin/python quiz.py dump 27`, reread every question as the student would, and ask:

- Would someone who only skimmed get this right? If so, make it ask for more.
- Is each wrong option something a real student would pick?
- Is there any reading of the question where another option is also right?
- Does each `why` say something true and specific?

Replace the weakest two questions in each lesson.

## Boundaries

Only create `_quiz/NN.toml` for your own lessons. Do not edit any other file: others are working
in this folder at the same time. If a lesson's text contains a mistake, or you think the
checker has a bug, say so in your final report.
