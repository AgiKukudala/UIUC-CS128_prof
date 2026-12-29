# Recreated Fall 2026 machine problems

Each `<N>.toml` recreates one machine problem of the course for practice. `fall.py` checks the files and builds the pages. The original problems of this site are in `_mps/`.

- **Write everything anew.** Explain the task in your own words, with your own examples, starter code and tests. Take only the names of classes and functions from the course, and never its text, files, comments, diagrams or test data.
- **Never add a solution,** to a page or to the repository, because the course gives out some of these problems again. `fall.py` refuses a file that has one. Your own can go in `_fall2026/solutions/<N>.cc`. Git ignores that folder, and `fall.py check` tests the file if it is there.
- `when` says when the problem was assigned, and `unsure` names the rules that could not be confirmed. If two finished solutions disagree, say so there, and write no test that depends on it.
- The other fields are those of `_mps/AUTHORING.md`, without `solution`. Each part of the spec needs a test, and every test starts with a comment that names its part.

    .venv/bin/python fall.py check 3
