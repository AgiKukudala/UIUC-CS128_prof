# Writing the problems for an objective

Each `<N>.toml` covers one of the course's seven learning objectives. `objectives.py` checks the files and builds the pages.

Read `_quiz/AUTHORING.md` first. Its rules for good questions, and its fields for `[[mcq]]`, `[[type]]` and `[[code]]`, apply here too, except that there is no `after` or `recall`.

At the top of the file:

- `slug` ends the page's address, and `title` is its heading.
- `goal` is the objective in the course's own words.
- `lessons` lists the lessons to reread, by their folder number in `_src/`.
- `order` lists the ids of all problems, from easy to hard.
- `notes` is optional Markdown for what the lessons do not teach.

A problem is one of these. Both have a `level` (`easy`, `medium` or `hard`) and a `skill`, which says in a few words what the problem trains.

- A `[[code]]` exercise.
- A `[[set]]` of 2 to 5 questions, with `title`, `intro` and `items`, the ids of its `[[mcq]]` and `[[type]]` questions. Every question belongs to one set.

How many problems? One for each separate skill the objective needs, then at least one hard problem that combines several. Do not add a second problem for a skill just to fill a level, and do not repeat an exercise from the lessons or practice tests.

    .venv/bin/python objectives.py check 3
