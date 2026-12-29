#!/usr/bin/env python3
"""Load, check and build the recreated Fall 2026 machine problems in _fall2026/<N>.toml.

    .venv/bin/python fall.py check         check every problem
    .venv/bin/python fall.py check 3       check problem 3

The format is in _fall2026/AUTHORING.md. `build.py` calls build_all() to write the pages.
The course uses its machine problems again, so no solutions are published. If you have your own in
_fall2026/solutions/<N>.cc, which git ignores, `check` runs the tests on them too.
"""
from __future__ import annotations

import re
import sys
import tomllib
from pathlib import Path

import quiz

ROOT = Path(__file__).resolve().parent
SRC = ROOT / "_fall2026"
PAGE = "fall-2026-mps.html"
TOP = {"slug", "title", "when", "summary", "trains", "lessons", "about", "spec", "unsure", "code"}
CODE = {"id", "title", "kind", "leaks", "prompt", "given", "starter", "hint", "takeaway", "tests"}
# An unfinished function does not use its parameters yet, and a warning for each would hide the real ones.
QUIET = '#pragma GCC diagnostic ignored "-Wunused-parameter"\n'


def numbers():
    return sorted(int(p.stem) for p in SRC.glob("*.toml"))


def load(n):
    data = tomllib.loads((SRC / f"{n}.toml").read_text(encoding="utf-8"))
    for q in data["code"]:
        for k in ("given", "starter"):
            if k in q:
                q[k] = q[k].strip("\n")
    return data


def key(n):
    return f"f{n:x}"            # two characters, as the page's scripts expect: f1 to fa


def href(n, data):
    return f"fall-2026-mp-{n}-{data['slug']}.html"


def pages():
    return [PAGE] + [href(n, load(n)) for n in numbers()]


def compiled(q):
    """The parts that the compiler needs."""
    return {**{k: q[k] for k in ("kind", "tests", "leaks") if k in q}, "given": QUIET + q.get("given", "")}


def exercises():
    """What the local server and the web version need to check the programs."""
    return {f"{key(n)}.{q['id']}": compiled(q) for n in numbers() for q in load(n)["code"]}


# ------------------------------------------------------------------ checks

def structure(data):
    if set(data) != TOP or len(data["code"]) != 1:
        return [f"needs exactly these keys, and one [[code]]: {sorted(TOP ^ set(data))}"]
    errs, q = [], data["code"][0]
    if "solution" in q:
        errs.append("has a solution, and these are never published")
    if set(q) - CODE or CODE - {"leaks", "given"} - set(q):
        errs.append(f"unknown or missing keys {sorted((set(q) - CODE) | (CODE - {'leaks', 'given'} - set(q)))}")
    if "—" in " ".join([data[k] for k in ("about", "spec", "summary", "unsure")] + [q[k] for k in ("prompt", "hint", "takeaway")]):
        errs.append("em dash; use a comma, colon or full stop")
    parts = set(re.findall(r"^### Part (\d)", data["spec"], re.M))
    tested = {m for t in q["tests"] for m in re.findall(r"^// Part (\d)", t["run"])}
    if not tested <= parts or parts - tested:
        errs.append(f"the spec has parts {sorted(parts)}, but the tests cover {sorted(tested)}")
    return errs


def verify(n, q):
    ex, errs = compiled(q), []
    r = quiz.runner.check_exercise(ex, q["starter"])
    if not r["compiled"]:
        errs.append(f"the starter does not compile: {r['log'][:900]}")
    elif r["passed"]:
        errs.append("the starter already passes every test")
    own = SRC / "solutions" / f"{n}.cc"
    if not own.exists():
        return errs, "no solution here to test with"
    r = quiz.runner.check_exercise(ex, own.read_text(encoding="utf-8"))
    if not r["compiled"]:
        errs.append(f"the solution does not compile: {r['log'][:900]}")
    errs += [f"the solution fails test {i}: expected {t['expect']!r}, got {t['got']!r} {t['note']} {t['err'][:300]}"
             for i, t in enumerate(r["tests"], 1) if not t["ok"]]
    return errs, "solution passes"


def check(nums):
    bad = 0
    for n in nums:
        data = load(n)
        errs, note = structure(data), ""
        if not errs:
            errs, note = verify(n, data["code"][0])
        bad += bool(errs)
        print(f"{'FAIL' if errs else 'PASS'}  Fall 2026 MP {n}  {data['title']}  ({len(data['code'][0]['tests'])} tests{'' if errs else ', ' + note})")
        for e in errs:
            print("  - " + e.replace("\n", "\n    "))
        sys.stdout.flush()
    print(f"\n{len(nums) - bad}/{len(nums)} problems pass.")
    return 1 if bad else 0


# ------------------------------------------------------------------- pages

def build_one(n, nums):
    import build as B
    import pages as P
    data = load(n)
    q, k = data["code"][0], key(n)
    P.BANK.mkdir(parents=True, exist_ok=True)
    (P.BANK / f"{k}.js").write_text(f'CS128.addBank("{k}",{P.js({"n": k, "items": {}, "code": {q["id"]: P.exercise_data(q)}})});\n', encoding="utf-8")
    reread = ", ".join(f'<a href="lessons/{B.slug(m)}.html">{P.title_html(B.TITLES[m])}</a>' for m in data["lessons"])

    def link(m, cls, word):
        if m not in nums:
            return f'<a class="{cls}" href="{PAGE}"><span>All</span><strong>Fall 2026 MPs</strong></a>'
        d = load(m)
        return f'<a class="{cls}" href="{href(m, d)}"><span>{word}</span><strong>{P.esc(d["title"])}</strong></a>'
    page = P.head(f"{data['title']}: Fall 2026 MP {n}, recreated | CS 128 practice, UIUC", "",
                  f"{data['summary']} An unofficial recreation of a CS 128 machine problem, with new tests that run in your browser.",
                  href(n, data)) + f"""<body class="mp">
{P.topbar("", "fall")}
<main class="narrow">
  <header>
    <p class="eyebrow">Fall 2026 MP {n} of {nums[-1]}, recreated</p>
    <h1>{P.esc(data["title"])}</h1>
    <p class="lede">{P.esc(data["summary"])}</p>
  </header>
  <p class="muted"><strong>Assigned around:</strong> {P.esc(data["when"])}.<br><strong>You practice:</strong> {P.inline(data["trains"])}.<br><strong>Reread first if you need to:</strong> {reread}.</p>
  <article class="prose">{P.md(data["about"])}
  <h2>What to build</h2>
  {P.md(data["spec"])}
  <h2>How sure is this?</h2>
  <p>This is not the course's handout. It was worked out from finished code, and the text, examples and tests are new. {P.inline(data["unsure"].strip())}</p>
  <h2 id="write">Write it</h2></article>
  <div class="exercise" data-exercise="{k}.{q["id"]}"></div>
  <nav class="pager" aria-label="Other Fall 2026 MPs">{link(n - 1, "", "Previous")}{link(n + 1, "next", "Next")}</nav>
</main>
{P.scripts("", f"bank/{k}.js", "mps.js")}
</body>
</html>
"""
    (ROOT / href(n, data)).write_text(page, encoding="utf-8")


def build_all():
    import pages as P
    nums, keep, rows = numbers(), set(pages()), ""
    for f in ROOT.glob("fall-2026-mp-*.html"):
        if f.name not in keep:
            f.unlink()
    for n in nums:
        build_one(n, nums)
        d = load(n)
        rows += (f'<a class="row" href="{href(n, d)}" data-mp="{key(n)}.{d["code"][0]["id"]}"><span class="num">{n}</span><span class="what"><strong>{P.esc(d["title"])}</strong>'
                 f'<span>{P.esc(d["summary"])}</span></span><span class="muted" data-best>{len(d["code"][0]["tests"])} tests</span></a>')
    page = P.head("CS 128 Fall 2026 MPs, recreated | UIUC", "",
                  "Unofficial recreations of the ten Fall 2026 machine problems of CS 128 at UIUC, with new wording and new tests. Write your program in the browser.",
                  PAGE) + f"""<body class="mocks">
{P.topbar("", "fall")}
<main class="narrow">
  <h1>Fall 2026 MPs</h1>
  <p class="lede">The ten machine problems of the Fall 2026 semester, recreated for practice, in the order they were assigned.</p>
  <section class="week">{rows}</section>
  <article class="prose">
    <h2>Where these come from</h2>
    <p>These are not the course's handouts. Each problem was worked out from finished code, then written from scratch: the explanations, examples and tests are new. Names of classes and functions match the course, so that the practice carries over. Every page says which rules are uncertain.</p>
    <p>A small first assignment, which only checked that your tools were set up, is left out.</p>
    <h2>Why there are no solutions</h2>
    <p>The course gives out some of these problems again. Every page has hints and tests, but no solution. If one of them is assigned to you right now, follow your course's rules on outside help, and use the <a href="machine-problems.html">original machine problems</a> on this site instead.</p>
    <h2>How to work on one</h2>
    <ol>
      <li>Read the whole page once before you write any code.</li>
      <li>Finish the parts in order, and run the tests after every function. The first line of each test names its part.</li>
      <li>Your code is saved as you type, so you can stop and come back.</li>
    </ol>
  </article>
</main>
{P.scripts("", "mps.js")}
</body>
</html>
"""
    (ROOT / PAGE).write_text(page, encoding="utf-8")


def main(argv):
    if argv[:1] == ["check"]:
        return check([int(a) for a in argv[1:]] or numbers())
    print(__doc__)
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
