#!/usr/bin/env python3
"""Load, check and build the quiz practice in _practice/.

    .venv/bin/python practice.py check         check every problem
    .venv/bin/python practice.py solutions     only run the model solutions (works with any compiler)

The format is in _practice/AUTHORING.md. `build.py` calls build_all() to write the page.
"""
from __future__ import annotations

import re
import sys
import tomllib
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import quiz

ROOT = Path(__file__).resolve().parent
SRC = ROOT / "_practice"
PAGE, KEY = "quiz-practice.html", "qp"
LEVELS = {"easy": "Easy", "medium": "Medium", "hard": "Hard"}
ORGS = ("cs128-illinois/", "cs128-classroom/")


def load():
    qs = tomllib.loads((SRC / "quiz.toml").read_text(encoding="utf-8"))["code"]
    for q in qs:
        for k in ("given", "starter", "solution"):
            if k in q:
                q[k] = q[k].strip("\n")
    return qs


def topics():
    return tomllib.loads((SRC / "links.toml").read_text(encoding="utf-8"))["topic"]


def exercises():
    """What the local server needs to check the programs."""
    keep = ("kind", "given", "tests", "leaks")
    return {f"{KEY}.{q['id']}": {k: q[k] for k in keep if k in q} for q in load()}


# ------------------------------------------------------------------ checks

def structure(q):
    unknown = set(q) - (quiz.ALLOWED["code"] - {"after"}) - {"level", "skill"}
    errs = [f"unknown keys {sorted(unknown)}"] if unknown else []
    if q.get("level") not in LEVELS or not q.get("skill"):
        errs.append("needs a level (easy, medium or hard) and a skill")
    if "—" in " ".join(str(q.get(k)) for k in ("title", "skill", "prompt", "hint", "takeaway")):
        errs.append("em dash; use a comma, colon or full stop")
    return errs


def check():
    qs, errs = load(), []
    with ThreadPoolExecutor(max_workers=4) as pool:
        for q, e in zip(qs, pool.map(lambda q: structure(q) or quiz.verify_code(q), qs)):
            print(f"{'FAIL' if e else 'PASS'}  {q['id']}")
            errs += [f"{q['id']}: {x}" for x in e]
    order = [list(LEVELS).index(q["level"]) for q in qs if q.get("level") in LEVELS]
    if order != sorted(order):
        errs.append("the levels do not go from easy to hard")
    if len({q["id"] for q in qs}) != len(qs):
        errs.append("two problems have the same id")
    errs += [f"links.toml: {r} is not one of the course's own accounts" for t in topics() for r, _ in t["repos"] if not r.startswith(ORGS)]
    print("\n".join(["  - " + e for e in errs] + [f"\n{len(qs)} problems, {len(errs)} errors."]))
    return 1 if errs else 0


def solutions():
    qs = load()
    with ThreadPoolExecutor(max_workers=3) as pool:
        done = list(pool.map(lambda q: quiz.runner.check_exercise(q, q["solution"]), qs))
    failed = [(q, r) for q, r in zip(qs, done) if not r["passed"]]
    for q, r in failed:
        print(f"FAIL  {q['id']}: {r['log'][:500]} {[t for t in r['tests'] if not t['ok']]}")
    print(f"{len(qs) - len(failed)}/{len(qs)} solutions pass.")
    return 1 if failed else 0


# -------------------------------------------------------------------- page

def build_all():
    import pages as P
    qs = load()
    P.BANK.mkdir(parents=True, exist_ok=True)
    bank = {"n": KEY, "items": {}, "code": {q["id"]: P.exercise_data(q) for q in qs}}
    (P.BANK / f"{KEY}.js").write_text(f'CS128.addBank("{KEY}",{P.js(bank)});\n', encoding="utf-8")
    rows = "".join(
        f'<a class="row" href="#{q["id"]}" data-mp="{KEY}.{q["id"]}"><span class="num">{i}</span><span class="what"><strong>{P.esc(q["title"])}</strong>'
        f'<span>{P.esc(q["skill"])}</span></span><span class="muted" data-best>{LEVELS[q["level"]]}</span></a>' for i, q in enumerate(qs, 1))
    boxes = "".join(f'<div class="exercise" id="{q["id"]}" data-exercise="{KEY}.{q["id"]}"></div>\n' for q in qs)
    links = "".join(f"<h3>{P.esc(t['name'])}</h3><ul>" + "".join(
        f'<li><a href="https://github.com/{r}">{P.esc(r.split("/")[1])}</a>: {P.esc(what)}</li>' for r, what in t["repos"]) + "</ul>" for t in topics())
    page = P.head("CS 128 Quiz and Exam Practice: C++ coding problems | UIUC", "",
                  "Ten original C++ coding problems to practice for CS 128 quizzes and exams at UIUC, plus links to the course's own public practice. Tested in your browser.",
                  PAGE) + f"""<body class="mocks">
{P.topbar("", "tests")}
<main class="narrow">
  <h1>Quiz and exam practice</h1>
  <p class="lede">Ten short coding problems, from easy to hard. Write each one from scratch, and the compiler checks your answer.</p>
  <section class="week">{rows}</section>
  <article class="prose">
    <h2>How to use them</h2>
    <p>Set yourself 20 to 30 minutes for one problem, and write your own code before you open the hint. If you needed the solution, come back a few days later and solve the problem from the empty starter.</p>
    <p class="muted">These are original problems written for this site. They train skills from the course's recitations, but they are not real quiz or exam questions.</p>
    <h2>The problems</h2>
  </article>
  {boxes}
  <article class="prose">
    <h2 id="official">More practice from the course</h2>
    <p>The course publishes these exercises on GitHub. Download one and work on it in VS Code, as you would in class. The links lead to the course's own pages, and nothing from them is copied here.</p>
    {links}
  </article>
</main>
{P.scripts("", f"bank/{KEY}.js", "mps.js")}
</body>
</html>
"""
    (ROOT / PAGE).write_text(page, encoding="utf-8")


def main(argv):
    if argv == ["check"]:
        return check()
    if argv == ["solutions"]:
        return solutions()
    print(__doc__)
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
