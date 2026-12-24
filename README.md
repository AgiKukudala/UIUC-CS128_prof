# CS 128 Study Guide and Proficiency Exam Practice (UIUC)

**[Open the study site](https://agikukudala.github.io/UIUC-CS128_prof/)** · **[Proficiency exam guide](https://agikukudala.github.io/UIUC-CS128_prof/proficiency-exam.html)**

An interactive way to learn C++ that covers every topic in CS 128 at the University of Illinois, with extra lessons for the CS 128 proficiency exam (the prof exam or prof test). You read a short lesson, answer questions as you go, write code that compiles right on the page, and see the material again later so it sticks.

Created with the help of multiple CS 128 students.

![A question inside the Arrays lesson, with an explanation of the wrong answer](docs/question.png)

## What's inside

| | |
| --- | --- |
| **80 lessons** | One for each of the course's 76 lessons, in the same order, and four more on proficiency exam topics |
| **1,130 multiple-choice questions** | Placed inside the readings, with an explanation for every option, right or wrong |
| **166 coding exercises** | Compiled and tested on the page when you run the site on a Mac |
| **320 practice problems** | Four per lesson, from easy to hard, to solve in VS Code or on paper |
| **Spaced review** | Missed questions return at the end of the lesson, and the rest come back after 1, 3, 7, 16 and 35 days |

## Topics

| Week | Topics |
| --- | --- |
| 1 | First programs, types and values, conversions, expressions, selection |
| 2 | Iteration, functions, overloading, structs, vectors and strings, 2D vectors |
| 3 | Maps and sets, writing good functions, the command line |
| 4 | Input and output, debugging, design patterns, compilation, `make` |
| 5 | Git, exceptions, software errors, pointers, arrays |
| 6 | References, testing, Catch2, test-driven development, classes |
| 7 | More on classes, operator overloading, streams and input validation |
| 8 | The stack and the free store, dynamic allocation |
| 9 | 2D arrays on the free store, memory tools, RAII |
| 10 | Copy semantics, function templates, class templates |
| 11 | Arrays under the hood, singly and doubly linked lists |
| 12 | Binary search trees |
| 13 | Graphs, traversal, graph algorithms |
| 14 | Inheritance, polymorphism, introduction to iterators |
| 15 | Building iterators for lists and trees |
| Extra | Lambdas and standard algorithms, move semantics and the rule of five, smart pointers, design patterns |

## Taking the proficiency exam?

The [proficiency exam guide](https://agikukudala.github.io/UIUC-CS128_prof/proficiency-exam.html) covers the dates and format, matches the course's published topic list to lessons, and has practice questions. It also lists the few topics this site doesn't cover. These are not real exam questions.

## Get started

**In your browser:** open the [study site](https://agikukudala.github.io/UIUC-CS128_prof/). The lessons and questions work on any computer or phone, but code won't compile there.

**On your Mac, with the compiler:** you need a Mac with Apple's command line tools. If you don't have them, run `xcode-select --install` first.

```bash
git clone https://github.com/AgiKukudala/UIUC-CS128_prof.git
cd UIUC-CS128_prof
python3 server.py --open
```

You can also double-click **Start CS128 Site.command**. Keep its window open while you study.

## How a lesson works

1. **Read and answer.** Short checks appear between sections.
2. **Write code on the page.** When a test fails, the site explains what went wrong and points to the line.
3. **Do the drill.** It mixes new questions with the ones you missed.
4. **Solve the four problems.** For the coding ones, **Open in VS Code** creates a starter file, and **Check my file** runs it against the examples.

![A coding exercise with a failing test and an explanation](docs/exercise.png)

## Your progress

Everything you do stays on your computer. The web version keeps your progress in that browser. When you run the site yourself, answers and exercise code are saved in `progress.json`, and your VS Code files in `my-problems/`. Git ignores both. Copy them to back up or move your work.

## How the compiler works

Your code is compiled by your own Mac's `clang++` as C++20, with extra checks for memory errors. If a parent folder has a VS Code build task, the site uses its compiler and flags.

The site is only reachable from your computer. Each program runs in a sandbox with no network access. It can write only to a temporary folder and is stopped after six seconds.

## Contributing

Fixes and better questions are welcome. Lessons are in `_src/` and questions in `_quiz/`, and each folder has an `AUTHORING.md` that explains the format. The exam guide is `_src/proficiency-exam.md`. You need Python 3.11 or newer:

```bash
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt

.venv/bin/python build.py              # rebuild every page
.venv/bin/python quiz.py check 26      # compile and check a lesson's questions
.venv/bin/python build.py verify 26    # compile and check its code and problems
```

The number is the lesson's folder in `_src/`, which can differ from its position on the site. For example, Arrays is folder 26 and lesson 27.

The code editor is [CodeMirror](https://codemirror.net). To rebuild it, run `npm install && npm run build` in `_editor/`.

## Disclaimer

This is an unofficial student project. It is not affiliated with or endorsed by the University of Illinois or the CS 128 staff. Lessons follow the course's topics and order, and some example code follows the course's own examples. Use it to study, and follow your course's academic integrity rules for graded work.

## License

[MIT](LICENSE). The fonts and the bundled editor keep their own licenses, listed in `assets/fonts/LICENSES.txt` and `assets/editor-LICENSES.txt`.
