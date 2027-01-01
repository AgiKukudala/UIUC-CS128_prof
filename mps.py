#!/usr/bin/env python3
"""Load, check and build the machine problems in _mps/<N>.toml.

    .venv/bin/python mps.py check         check every machine problem
    .venv/bin/python mps.py check 3       check machine problem 3
    .venv/bin/python mps.py solutions     only run the model solutions (works with any compiler)

The format is in _mps/AUTHORING.md. `build.py` calls build_all() to write the pages.
"""
from __future__ import annotations

import re
import sys
import tomllib
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import quiz

ROOT = Path(__file__).resolve().parent
MPS = ROOT / "_mps"
TOP = {"slug", "title", "summary", "trains", "lessons", "about", "spec", "code"}
OWN = "These are original problems written for this site. They train the same skills as the course's own machine problems, but they are not the course's assignments."


def numbers():
    return sorted(int(p.stem) for p in MPS.glob("*.toml"))


def load(n):
    data = tomllib.loads((MPS / f"{n}.toml").read_text(encoding="utf-8"))
    for q in data["code"]:
        for k in ("given", "starter", "solution"):
            if k in q:
                q[k] = q[k].strip("\n")
    return data


def href(n, data):
    return f"mp-{n}-{data['slug']}.html"


def pages():
    return ["machine-problems.html"] + [href(n, load(n)) for n in numbers()]


def exercises():
    """What the local server needs to check the programs."""
    keep = ("kind", "given", "tests", "leaks")
    return {f"m{n}.{q['id']}": {k: q[k] for k in keep if k in q} for n in numbers() for q in load(n)["code"]}


# ------------------------------------------------------------------ checks

def structure(data):
    if set(data) != TOP or len(data["code"]) != 1:
        return [f"needs exactly these keys, and one [[code]]: {sorted(TOP ^ set(data))}"]
    errs, q = [], data["code"][0]
    if set(q) - (quiz.ALLOWED["code"] - {"after"}):
        errs.append(f"unknown keys {sorted(set(q) - quiz.ALLOWED['code'])}")
    text = " ".join([data["about"], data["spec"], data["summary"], q["prompt"], q["hint"], q["takeaway"]])
    if "—" in text:
        errs.append("em dash; use a comma, colon or full stop")
    parts = set(re.findall(r"^### Part (\d)", data["spec"], re.M))
    tested = {m for t in q["tests"] for m in re.findall(r"^// Part (\d)", t["run"])}
    if parts != tested:
        errs.append(f"the spec has parts {sorted(parts)}, but the tests cover {sorted(tested)}")
    errs += [f"test {i} does not start with the part it belongs to" for i, t in enumerate(q["tests"], 1)
             if not re.match(r"// (Part \d|All parts)", t["run"])]
    return errs


def check(nums):
    bad = 0
    for n in nums:
        data = load(n)
        errs = structure(data) or quiz.verify_code(data["code"][0])
        bad += bool(errs)
        print(f"{'FAIL' if errs else 'PASS'}  machine problem {n}  {data['title']}  ({len(data['code'][0]['tests'])} tests)")
        for e in errs:
            print("  - " + e.replace("\n", "\n    "))
        sys.stdout.flush()
    print(f"\n{len(nums) - bad}/{len(nums)} machine problems pass.")
    return 1 if bad else 0


def solutions():
    todo = [(n, load(n)["code"][0]) for n in numbers()]
    with ThreadPoolExecutor(max_workers=3) as pool:
        done = list(pool.map(lambda x: quiz.runner.check_exercise(x[1], x[1]["solution"]), todo))
    failed = [(n, r) for (n, _), r in zip(todo, done) if not r["passed"]]
    for n, r in failed:
        print(f"FAIL  machine problem {n}: {r['log'][:500]} {[t for t in r['tests'] if not t['ok']]}")
    print(f"{len(todo) - len(failed)}/{len(todo)} solutions pass.")
    return 1 if failed else 0


# ------------------------------------------------------------------- pages

def build_one(n, nums):
    import build as B
    import pages as P
    data = load(n)
    q, key = data["code"][0], f"m{n}"
    P.BANK.mkdir(parents=True, exist_ok=True)
    (P.BANK / f"{key}.js").write_text(f'CS128.addBank("{key}",{P.js({"n": key, "items": {}, "code": {q["id"]: P.exercise_data(q)}})});\n', encoding="utf-8")
    reread = ", ".join(f'<a href="lessons/{B.slug(k)}.html">{P.title_html(B.TITLES[k])}</a>' for k in data["lessons"])

    def link(m, cls, word):
        if m not in nums:
            return f'<a class="{cls}" href="machine-problems.html"><span>All</span><strong>Machine problems</strong></a>'
        d = load(m)
        return f'<a class="{cls}" href="{href(m, d)}"><span>{word}</span><strong>{P.esc(d["title"])}</strong></a>'
    page = P.head(f"{data['title']}: C++ machine problem {n} | CS 128 practice, UIUC", "", f"{data['summary']} A C++ practice project for CS 128 at UIUC, tested in your browser.",
                  href(n, data)) + f"""<body class="mp">
{P.topbar("", "mps")}
<main class="narrow">
  <header>
    <p class="eyebrow">Machine problem {n} of {nums[-1]}</p>
    <h1>{P.esc(data["title"])}</h1>
    <p class="lede">{P.esc(data["summary"])}</p>
  </header>
  <p class="muted"><strong>You practice:</strong> {P.inline(data["trains"])}.<br><strong>Reread first if you need to:</strong> {reread}.</p>
  <article class="prose">{P.md(data["about"])}
  <h2>What to build</h2>
  {P.md(data["spec"])}
  <h2 id="write">Write it</h2></article>
  <div class="exercise" data-exercise="{key}.{q["id"]}"></div>
  <nav class="pager" aria-label="Other machine problems">{link(n - 1, "", "Previous")}{link(n + 1, "next", "Next")}</nav>
</main>
{P.scripts("", f"bank/{key}.js", "mps.js")}
</body>
</html>
"""
    (ROOT / href(n, data)).write_text(page, encoding="utf-8")


def build_all():
    import pages as P
    nums = numbers()
    keep = set(pages())
    for f in ROOT.glob("mp-*.html"):
        if f.name not in keep:
            f.unlink()
    rows = ""
    for n in nums:
        build_one(n, nums)
        d = load(n)
        rows += (f'<a class="row" href="{href(n, d)}" data-mp="m{n}.{d["code"][0]["id"]}"><span class="num">{n}</span><span class="what"><strong>{P.esc(d["title"])}</strong>'
                 f'<span>{P.esc(d["summary"])}</span></span><span class="muted" data-best>{len(d["code"][0]["tests"])} tests</span></a>')
    page = P.head("CS 128 Machine Problems: C++ practice projects | UIUC", "",
                  "Nine original C++ machine problems to practice for CS 128 at UIUC, from strings and grids to linked lists and binary search trees. Write and test your program in the browser.",
                  "machine-problems.html") + f"""<body class="mocks">
{P.topbar("", "mps")}
<main class="narrow">
  <h1>Machine problems</h1>
  <p class="lede">Nine larger programs. The first six follow the order of the course. The last three are extra practice with boards, grids of letters and circular lists. Each one is built in parts, and every part has its own tests.</p>
  <section class="week">{rows}</section>
  <article class="prose">
    <h2>How to work on one</h2>
    <ol>
      <li>Read the whole page once before you write any code.</li>
      <li>Finish the parts in order, and run the tests after every function. The first line of each test names its part.</li>
      <li>Your code is saved as you type, so you can stop and come back.</li>
      <li>If you are stuck, open the hint. It has a note for each part.</li>
    </ol>
    <p class="muted">{OWN}</p>
  </article>
</main>
{P.scripts("", "mps.js")}
</body>
</html>
"""
    (ROOT / "machine-problems.html").write_text(page, encoding="utf-8")


def main(argv):
    if argv[:1] == ["check"]:
        return check([int(a) for a in argv[1:]] or numbers())
    if argv == ["solutions"]:
        return solutions()
    print(__doc__)
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
