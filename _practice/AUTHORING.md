# Writing quiz practice

`quiz.toml` holds the coding problems on the quiz practice page, in order. `practice.py` checks the file and builds the page.

Everything in it is original: the story, the names, the starter code and the tests. **Do not copy the course's quizzes, recitations or exams**, and never post a question you saw in a quiz.

- Each problem is a `[[code]]` table with the fields from `_quiz/AUTHORING.md` except `after`, plus `level` (`easy`, `medium` or `hard`) and `skill`, one line that says what it trains. The levels go from easy to hard.
- The starter compiles and fails the tests. Use `leaks = true` when the program manages memory.

`links.toml` lists practice that the course publishes on its own public GitHub accounts. Only link to it. Those repositories have no license, so their code cannot be copied here.

    .venv/bin/python practice.py check
