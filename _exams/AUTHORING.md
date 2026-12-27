# Writing the practice tests

Each `<N>.toml` is one practice test for the CS 128 proficiency exam: 16 multiple-choice questions (2.5 points each) and 3 free-response questions (20 points each). `exams.py` checks the files and builds the pages.

Read `_quiz/AUTHORING.md` first. Its rules for good questions, and its `code` and `verify` fields, apply here too. The differences:

- A test has `title`, `focus` and `minutes` at the top.
- There is no `after` or `recall`. Each question has `topics`, a list of keys from `TOPICS` in `exams.py`, and usually `lesson`, the number of the folder in `_src/` to go back to.
- Together the tests must cover every key in `TOPICS`. The checker fails if one is missing.
- The page shows the options in a fixed mixed order, so do not refer to "the first option".

A free-response question is a `[[frq]]` table. It always has a `rubric` with 4 lines, worth 5 points each.

- With `kind` = `function`, `program` or `files` it is a coding exercise, with the same fields as `[[code]]` in `_quiz/`.
- With `kind = "written"` it has `prompt`, `answer` (the model answer, in Markdown) and sometimes `code`, whose lines are numbered on the page. The checker does not run the code in these.

Do not use real exam or quiz questions, and do not repeat questions from the lessons.

    .venv/bin/python exams.py check 3
    .venv/bin/python exams.py coverage
