# Writing a machine problem

Each `<N>.toml` is one larger program that students build in parts. `mps.py` checks the files and builds the pages.

Everything here is original: the story, the names, the starter code and the tests. **Do not copy or closely imitate the course's own machine problems**, which are private, and do not post solutions to them.

- `slug`, `title` and `summary` describe the problem, and `trains` lists the skills in a few words.
- `lessons` lists the lessons to reread, by their folder number in `_src/`.
- `about` is the story, and `spec` the exact rules, both in Markdown. The spec is divided by headings such as `### Part 1: letters`.
- One `[[code]]` table holds the program, with the fields from `_quiz/AUTHORING.md` except `after`. The starter declares everything the tests use, so that it compiles and the finished parts can pass while the others still fail. Use `leaks = true` when the program manages memory.
- Every test starts with a comment that names its part, such as `// Part 2`. Each part needs at least one test.
- The `hint` has one point for each part.

    .venv/bin/python mps.py check 3
