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
| **Unlimited MCQ** | Batches that never run out: 814 of the questions above, and 150 that write themselves with new numbers and code each time. 80% are about the topics of the Fall 2026 MPs, and the rest is for the proficiency exam |
| **166 coding exercises** | Compiled and tested right on the page. Nine about the terminal, `make` and Git need the site on your computer |
| **320 practice problems** | Four per lesson, from easy to hard, to solve on the page, in VS Code or on paper |
| **7 practice tests** | For the proficiency exam: 112 more multiple-choice and 21 free-response questions, with a timer, rubrics and a score by topic |
| **9 machine problems** | Larger programs built in parts, from strings and grids to linked lists and binary search trees, with tests for every part. They are original, not the course's own MPs |
| **10 Fall 2026 MPs, recreated** | The semester's machine problems, worked out from finished code and written anew, with new tests. They are unofficial and have no solutions, because the course uses some of them again |
| **Quiz practice** | 10 original coding problems from easy to hard, and links to the practice that the course publishes itself |
| **55 problems by objective** | For each of the course's seven learning objectives, from easy to hard. Seven about the terminal, `make`, Git and headers need the site on your computer |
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

The [proficiency exam guide](https://agikukudala.github.io/UIUC-CS128_prof/proficiency-exam.html) covers the dates and format, matches the course's published topic list to lessons, and has practice questions. The [seven practice tests](https://agikukudala.github.io/UIUC-CS128_prof/practice-tests.html) cover every topic on that list, and the last one is a full mock exam. These are not real exam questions.

## Get started

**In your browser:** open the [study site](https://agikukudala.github.io/UIUC-CS128_prof/). It works on any computer, tablet or phone with nothing to install, and code compiles there too. Nine exercises about the terminal, `make` and Git can only be tested when you run the site on your computer.

You only need the steps below if you want to use your own compiler, work in VS Code, or keep your code on your computer.

**On your Mac, with the compiler:** you need a Mac with Apple's command line tools. If you don't have them, run `xcode-select --install` first.

```bash
git clone https://github.com/AgiKukudala/UIUC-CS128_prof.git
cd UIUC-CS128_prof
python3 server.py --open
```

You can also double-click **Start CS128 Site.command**. Keep its window open while you study.

**To skip that step**, let your Mac keep the site running. It starts when you log in, and the site is always at http://127.0.0.1:8128/:

```bash
python3 server.py --autostart on     # to undo: --autostart off
```

**On Windows, with the compiler:** you need [Python](https://www.python.org/downloads/), [Git](https://git-scm.com/download/win) (its bash runs the shell exercises) and clang. If you don't have clang, run `winget install MartinStorsjo.LLVM-MinGW.UCRT` and open a new terminal.

```powershell
git clone https://github.com/AgiKukudala/UIUC-CS128_prof.git
cd UIUC-CS128_prof
py server.py --open
```

You can also double-click **Start CS128 Site.bat**. The site finds clang or MSYS2's `g++`, but `g++` on Windows cannot check for memory errors, so clang is better.

If Windows says an app was blocked, that is Smart App Control: it can stop programs you have just compiled. Microsoft offers no exception for single apps, only turning it off in Windows Security, which lowers your PC's protection. The lessons and questions work either way.

**On Linux, WSL or a Chromebook, with the compiler:** on a Chromebook, first turn on Linux in Settings. On Ubuntu or Debian:

```bash
sudo apt install clang make git python3
git clone https://github.com/AgiKukudala/UIUC-CS128_prof.git
cd UIUC-CS128_prof
python3 server.py --open
```

On Fedora, use `sudo dnf install clang libasan libubsan make git python3`.

## How a lesson works

1. **Read and answer.** Short checks appear between sections.
2. **Write code on the page.** When a test fails, the site explains what went wrong and points to the line.
3. **Do the drill.** It mixes new questions with the ones you missed.
4. **Solve the four problems.** For the coding ones, write your answer on the page and press **Check my code**. If you run the site on your computer, **Open in VS Code** creates a starter file instead, and **Check my file** runs it against the examples.

![A coding exercise with a failing test and an explanation](docs/exercise.png)

## Your progress

The web version keeps your progress in that browser. When you run the site yourself, answers and exercise code are saved in `progress.json`, and your VS Code files in `my-problems/`. Git ignores both. Copy them to back up or move your work.

## How the compiler works

**On the web version,** your code is sent to [Compiler Explorer](https://godbolt.org/) (godbolt.org) when you press Run, and compiled there with clang as C++20. It is a free public service that this project doesn't run, so don't put anything private in your code. Its [privacy policy](https://godbolt.org/#privacy) says what it keeps. The site asks it not to store your code for debugging.

**When you run the site yourself,** your code is compiled by your own computer's `clang++` as C++20, with extra checks for memory errors. If a parent folder has a VS Code build task, the site uses its compiler and flags.

That copy of the site is only reachable from your computer. Each program is stopped after six seconds. On a Mac it runs in a sandbox with no network access and can write only to a temporary folder. On Windows and Linux there is no such sandbox, so programs run with your own permissions: run only code you trust.

## Contributing

Fixes and better questions are welcome. Lessons are in `_src/` and questions in `_quiz/`, and each folder has an `AUTHORING.md` that explains the format. The exam guide is `_src/proficiency-exam.md`, the practice tests are in `_exams/`, the machine problems in `_mps/`, the recreated Fall 2026 MPs in `_fall2026/`, the quiz practice in `_practice/`, and the problems for the course objectives in `_objectives/`. The questions that write themselves are in `assets/makers/`; the top of `make.js` explains how to add one. You need Python 3.11 or newer:

```bash
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt

.venv/bin/python build.py              # rebuild every page
.venv/bin/python quiz.py check 26      # compile and check a lesson's questions
.venv/bin/python build.py verify 26    # compile and check its code and problems
.venv/bin/python exams.py check 3      # compile and check a practice test
.venv/bin/python mps.py check 3        # compile and check a machine problem
.venv/bin/python fall.py check 3       # compile and check a Fall 2026 MP
.venv/bin/python practice.py check     # compile and check the quiz practice
.venv/bin/python objectives.py check 6 # compile and check an objective's problems
.venv/bin/python mcq.py check          # compile and check the questions that write themselves (needs Node)
```

The number is the lesson's folder in `_src/`, which can differ from its position on the site. For example, Arrays is folder 26 and lesson 27.

The code editor is [CodeMirror](https://codemirror.net). To rebuild it, run `npm install && npm run build` in `_editor/`.

## Disclaimer

This is an unofficial student project. It is not affiliated with or endorsed by the University of Illinois or the CS 128 staff. Lessons follow the course's topics and order, and some example code follows the course's own examples. Use it to study, and follow your course's academic integrity rules for graded work.

## License

[MIT](LICENSE). The fonts and the bundled editor keep their own licenses, listed in `assets/fonts/LICENSES.txt` and `assets/editor-LICENSES.txt`.
