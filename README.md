# CS 128 study site

An interactive way to learn C++, built around the topics of CS 128 at the University of Illinois. It has 76 lessons that ask you questions while you read, compile your code on the page, and bring questions back later so you remember them.

- **1,069 multiple-choice questions** placed inside the readings. Every option, right or wrong, has its own explanation.
- **155 coding exercises** that compile and run on the page, with tests and sanitizer messages in plain words.
- **Spaced review.** Missed questions return in the drill at the end of the lesson. The rest come back after 1, 3, 7, 16 and 35 days.
- **304 practice problems**, four per lesson, to do in VS Code. The site creates the starter file and checks your answer.

This is an unofficial student project. It is not affiliated with or endorsed by the University of Illinois or the CS 128 staff. The lessons follow the course's topics and order, and some example code follows the course's own examples.

## Start it

You need a Mac with the Xcode command line tools (`xcode-select --install`). There is nothing else to install.

    git clone https://github.com/AgiKukudala/cs128-study-site.git
    cd cs128-study-site
    python3 server.py --open

Or double-click **Start CS128 Site.command**. Keep its window open while you study.

You can also open `index.html` directly on any computer. The readings and questions work, but code cannot run.

## How the compiler works

Your code is compiled by the `clang++` on your own Mac. If a parent folder has a VS Code build task (`.vscode/tasks.json`), the site uses its compiler and flags. Otherwise it uses `-std=c++20 -pedantic-errors -g`.

The server listens on `127.0.0.1` only. Programs run in a macOS sandbox: they can write only to a temporary folder, have no network, and are stopped after six seconds.

## Where your work is kept

- `progress.json`: answers, review dates and exercise code
- `my-problems/`: the files you open in VS Code. The site never overwrites one that exists.

Git ignores both. Copy them to back up or move your progress. To start over, move them out of this folder.

## Change the site

Building needs Python 3.11 or newer:

    python3 -m venv .venv
    .venv/bin/pip install -r requirements.txt

    .venv/bin/python build.py                 rebuild every page
    .venv/bin/python quiz.py check 26         compile and check the questions of a lesson
    .venv/bin/python build.py verify 26       compile and check the lesson's code and four problems

Lessons are in `_src/` and questions in `_quiz/`. The formats are explained in `_src/AUTHORING.md` and `_quiz/AUTHORING.md`. The number is the folder's number, which is not always the position shown on the site: Arrays is folder 26 and lesson 27.

The code editor is [CodeMirror](https://codemirror.net). Its source is in `_editor/`; run `npm install && npm run build` there to rebuild `assets/editor.js`.

## License

MIT, see `LICENSE`. The fonts and the bundled editor keep their own licenses, in `assets/fonts/LICENSES.txt` and `assets/editor-LICENSES.txt`.
