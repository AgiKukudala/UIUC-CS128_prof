#!/usr/bin/env python3
"""Load, check and build the course objectives in _objectives/<N>.toml.

    .venv/bin/python objectives.py check         check every objective
    .venv/bin/python objectives.py check 3 5     check objectives 3 and 5
    .venv/bin/python objectives.py solutions     only run the model solutions (works with any compiler)

The format is in _objectives/AUTHORING.md. `build.py` calls build_all() to write the pages.
"""
from __future__ import annotations

import re
import statistics
import sys
import tomllib
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import quiz

ROOT = Path(__file__).resolve().parent
OBJ = ROOT / "_objectives"
LEVELS = ("easy", "medium", "hard")
TOP = {"slug", "title", "goal", "lessons", "order", "notes", "set", "mcq", "type", "code"}
SET_KEYS = {"id", "title", "level", "skill", "intro", "items"}
KEYS = {"mcq": quiz.ALLOWED["mcq"] - {"after", "recall"}, "type": quiz.ALLOWED["type"] - {"after", "recall"},
        "code": (quiz.ALLOWED["code"] - {"after"}) | {"level", "skill"}}


def numbers():
    return sorted(int(p.stem) for p in OBJ.glob("*.toml"))


def load(n):
    data = tomllib.loads((OBJ / f"{n}.toml").read_text(encoding="utf-8"))
    for kind in ("set", "mcq", "type", "code"):
        for q in data.setdefault(kind, []):
            for k in ("code", "given", "starter", "solution"):
                if k in q:
                    q[k] = q[k].strip("\n")
    return data


def problems(data):
    """The problems in page order: a coding exercise, or a set of questions."""
    by = {q["id"]: q for q in data["set"] + data["code"]}
    return [by[i] for i in data["order"]]


def exercises():
    """What the local server needs to check the coding problems."""
    keep = ("kind", "given", "tests", "leaks", "save_as")
    return {f"o{n}.{q['id']}": {k: q[k] for k in keep if k in q} for n in numbers() for q in load(n)["code"]}


# ------------------------------------------------------------------ checks

def structure(data):
    errs, seen = [], set()
    if set(data) - TOP:
        errs.append(f"unknown top-level keys {sorted(set(data) - TOP)}")
    errs += [f"missing {k}" for k in ("slug", "title", "goal", "lessons", "order") if not data.get(k)]
    for kind in ("set", "mcq", "type", "code"):
        for q in data[kind]:
            tag, allowed = q.get("id", "?"), SET_KEYS if kind == "set" else KEYS[kind]
            if not re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", tag):
                errs.append(f"{tag}: id must be kebab-case")
            if tag in seen:
                errs.append(f"{tag}: duplicate id")
            seen.add(tag)
            if set(q) - allowed:
                errs.append(f"{tag}: unknown keys {sorted(set(q) - allowed)}")
            text = " ".join(str(q.get(k, "")) for k in ("ask", "prompt", "why", "intro", "hint", "takeaway")) + " " + \
                " ".join(" ".join(o) for o in ([q["right"]] if "right" in q else []) + q.get("wrong", []))
            errs += [f"{tag}: contains {b!r}" for b in quiz.BANNED if b in text.lower()]
            if "—" in text:
                errs.append(f"{tag}: em dash; use a comma, colon or full stop")
    parts = [p["id"] for p in data["set"] + data["code"]]
    if sorted(data["order"]) != sorted(parts):
        errs.append(f"order must list every set and code problem once: {sorted(set(parts) ^ set(data['order']))}")
    items = [i for s in data["set"] for i in s["items"]]
    asked = [q["id"] for q in data["mcq"] + data["type"]]
    if sorted(items) != sorted(asked):
        errs.append(f"every question belongs to exactly one set: {sorted(set(items) ^ set(asked))}")
    rank = [LEVELS.index(p["level"]) if p.get("level") in LEVELS else -1 for p in data["set"] + data["code"]]
    if -1 in rank:
        errs.append("every problem needs a level: easy, medium or hard")
    elif not errs and (r := [LEVELS.index(p["level"]) for p in problems(data)]) != sorted(r):
        errs.append("order must go from easy to hard")
    elif not {0, 1, 2} <= set(rank):
        errs.append("needs at least one easy, one medium and one hard problem")
    longest = 0
    for q in data["mcq"]:
        opts = [q["right"], *q["wrong"]]
        if len(opts) not in (3, 4) or any(len(o) != 2 for o in opts):
            errs.append(f"{q['id']}: needs one right and three wrong options, each [text, why]")
            continue
        if len({re.sub(r"\s+", " ", o[0]).strip().lower() for o in opts}) != len(opts):
            errs.append(f"{q['id']}: two options are the same")
        errs += [f"{q['id']}: the why for {o[0]!r} is too thin or starts with filler" for o in opts
                 if len(o[1]) < 25 or quiz.FILLER_WHY.match(o[1])]
        lens = [len(quiz.plain(o[0])) for o in opts]
        if lens[0] > max(lens[1:]) * 1.12 and lens[0] - max(lens[1:]) > 4:
            longest += 1
            if lens[0] > 1.5 * statistics.median(lens[1:]) and lens[0] > 30:
                errs.append(f"{q['id']}: the right option is much longer than the others ({lens})")
    if data["mcq"] and longest > max(1, len(data["mcq"]) / 3):
        errs.append(f"the right option is the longest in {longest} of {len(data['mcq'])} questions; even them out")
    for q in data["code"]:
        errs += [f"{q['id']}: missing {k}" for k in ("title", "skill", "kind", "prompt", "starter", "solution", "hint", "takeaway", "tests") if not q.get(k)]
    return errs


def check(nums):
    bad = 0
    with ThreadPoolExecutor(max_workers=6) as pool:
        for n in nums:
            data = load(n)
            errs = structure(data)
            jobs = [(q["id"], pool.submit(quiz.verify_item, k, q)) for k in ("mcq", "type") for q in data[k]]
            jobs += [(q["id"], pool.submit(quiz.verify_code, q)) for q in data["code"]]
            errs += [f"{tag}: {e}" for tag, job in jobs for e in job.result()]
            bad += bool(errs)
            print(f"{'FAIL' if errs else 'PASS'}  objective {n}  {data['title']}  ({len(data['order'])} problems: "
                  f"{len(data['code'])} coding, {len(data['set'])} sets with {len(data['mcq']) + len(data['type'])} questions)")
            for e in errs:
                print("  - " + e.replace("\n", "\n    "))
            sys.stdout.flush()
    print(f"\n{len(nums) - bad}/{len(nums)} objectives pass.")
    return 1 if bad else 0


def solutions():
    todo = [(n, q) for n in numbers() for q in load(n)["code"] if q["kind"] != "files"]
    with ThreadPoolExecutor(max_workers=4) as pool:
        done = list(pool.map(lambda x: quiz.runner.check_exercise(x[1], x[1]["solution"]), todo))
    failed = [(n, q["id"], r) for (n, q), r in zip(todo, done) if not r["passed"]]
    for n, qid, r in failed:
        print(f"FAIL  objective {n} {qid}: {r['log'][:500]} {[t for t in r['tests'] if not t['ok']]}")
    print(f"{len(todo) - len(failed)}/{len(todo)} solutions pass.")
    return 1 if failed else 0


# ------------------------------------------------------------------- pages

def href(data):
    return f"objective-{data['slug']}.html"


def manifest():
    """What every page needs to know: the questions, for Review, and the problems, for progress."""
    out = []
    for n in numbers():
        d = load(n)
        out.append({"n": f"o{n}", "title": d["title"], "href": href(d), "week": "objectives",
                    "q": [q["id"] for q in d["mcq"] + d["type"]], "c": [q["id"] for q in d["code"]],
                    "parts": [{"id": p["id"], **({"q": p["items"]} if "items" in p else {})} for p in problems(d)]})
    return out


def level(p):
    return f'<span class="level {p["level"]}">{p["level"].capitalize()}</span>'


def build_one(n, nums):
    import build as B
    import pages as P
    data, last = load(n), nums[-1]
    parts, key = problems(data), f"o{n}"
    items = P.question_data(data, {})
    for it in items.values():
        if data.get("notes"):
            it["at"], it["sec"] = "notes", f"the notes on {data['title']}"
    bank = {"n": key, "title": data["title"], "items": items, "code": {q["id"]: P.exercise_data(q) for q in data["code"]}}
    P.BANK.mkdir(parents=True, exist_ok=True)
    (P.BANK / f"{key}.js").write_text(f'CS128.addBank("{key}",{P.js(bank)});\n')
    plan = "".join(f'<a class="row" href="#{p["id"]}" data-part="{p["id"]}"><span class="num">{i}</span><span class="what"><strong>{P.title_html(p["title"])}</strong>'
                   f'<span>{P.inline(p["skill"])}</span></span>{level(p)}</a>' for i, p in enumerate(parts, 1))
    reread = ", ".join(f'<a href="lessons/{B.slug(k)}.html">{P.title_html(B.TITLES[k])}</a>' for k in data["lessons"])
    notes = f'<article class="prose" id="notes"><h2>Short notes</h2>{P.md(data["notes"])}</article>' if data.get("notes") else ""
    body = ""
    for i, p in enumerate(parts, 1):
        if "items" in p:
            inner = (f'<h3>{P.title_html(p["title"])}</h3><div class="prose">{P.md(p["intro"])}</div>'
                     f'<div data-set="{" ".join(f"{key}.{q}" for q in p["items"])}"></div>')
        else:
            inner = f'<div class="exercise" data-exercise="{key}.{p["id"]}" data-alone></div>'
        body += f'<section class="goal-part" id="{p["id"]}"><p class="goal-n"><strong>Problem {i}</strong>{level(p)}</p>{inner}</section>\n'
    near = {m: load(m) for m in (n - 1, n + 1) if m in nums}
    prev = f'<a href="{href(near[n - 1])}"><span>Previous</span><strong>{P.esc(near[n - 1]["title"])}</strong></a>' if n - 1 in near else \
        '<a href="objectives.html"><span>All</span><strong>Objectives</strong></a>'
    following = f'<a class="next" href="{href(near[n + 1])}"><span>Next</span><strong>{P.esc(near[n + 1]["title"])}</strong></a>' if n + 1 in near else \
        '<a class="next" href="objectives.html"><span>Back to</span><strong>All objectives</strong></a>'
    page = P.head(f"{data['title']}: practice for CS 128 objective {n} | UIUC", "", f"{len(parts)} C++ practice problems, from easy to hard, for this CS 128 objective: {data['goal']}.",
                  href(data)) + f"""<body class="goal mocks" data-objective="{key}">
{P.topbar("", "objectives")}
<main class="narrow">
  <header>
    <p class="eyebrow">Objective {n} of {last}</p>
    <h1>{P.esc(data["title"])}</h1>
    <p class="lede">{P.esc(data["goal"])}.</p>
  </header>
  <p class="muted">Reread first if you need to: {reread}.</p>
  <section class="plan"><p class="goal-n"><strong data-progress>{len(parts)} problems</strong></p><span class="line"><i data-line style="width:0"></i></span>{plan}</section>
  {notes}
{body}
  <nav class="pager" aria-label="Other objectives">{prev}{following}</nav>
</main>
{P.scripts("", f"bank/{key}.js", "objective.js")}
</body>
</html>
"""
    (ROOT / href(data)).write_text(page)


def build_all():
    import pages as P
    nums = numbers()
    all_data = {n: load(n) for n in nums}
    keep = {href(d) for d in all_data.values()}
    for f in ROOT.glob("objective-*.html"):
        if f.name not in keep:
            f.unlink()
    for n in nums:
        build_one(n, nums)
    total = sum(len(d["order"]) for d in all_data.values())
    rows = "".join(
        f'<a class="row" href="{href(d)}" data-goal="o{n}"><span class="num">{n}</span><span class="what"><strong>{P.esc(d["title"])}</strong>'
        f'<span>{P.esc(d["goal"])}</span></span><span class="muted" data-best>{len(d["order"])} problems</span></a>' for n, d in all_data.items())
    table = ""
    for n, d in all_data.items():
        count = [sum(p["level"] == lv for p in problems(d)) for lv in LEVELS]
        table += f"<tr><td>{P.esc(d['title'])}</td>" + "".join(f"<td>{c}</td>" for c in [*count, sum(count)]) + "</tr>"
    page = P.head("CS 128 Objectives: practice problems for each one | UIUC", "",
                  f"{total} C++ practice problems for the seven learning objectives of CS 128 at UIUC, from easy to hard, checked in your browser.",
                  "objectives.html") + f"""<body class="goals mocks">
{P.topbar("", "objectives")}
<main class="narrow">
  <h1>The seven objectives</h1>
  <p class="lede">What you should be able to do at the end of CS 128, and {total} problems to get you there.</p>
  <section class="today-goal" data-next></section>
  <section class="week">{rows}</section>
  <article class="prose">
    <h2>When a problem counts</h2>
    <ul>
      <li><strong>Coding problems</strong> count when every test passes and you did not open the solution. If you did open it, read it, press <strong>Start over</strong>, and solve the problem without looking.</li>
      <li><strong>Question sets</strong> count when you have answered every question right. The questions then come back in <a href="review.html">Review</a> after 1, 3, 7, 16 and 35 days.</li>
    </ul>
    <p>Try each problem before you open the hint. If a hard one stops you, note what was missing, reread that lesson, and come back the next day.</p>
    <h2>Why the numbers differ</h2>
    <p>Each objective has one problem for every separate skill it needs, then harder ones that combine them. Algorithms has the most, because each technique is a skill of its own.</p>
    <div class="table-wrap"><table class="cover"><thead><tr><th>Objective</th><th>Easy</th><th>Medium</th><th>Hard</th><th>All</th></tr></thead><tbody>{table}</tbody></table></div>
  </article>
</main>
{P.scripts("", "objectives.js")}
</body>
</html>
"""
    (ROOT / "objectives.html").write_text(page)


def main(argv):
    if argv[:1] == ["check"]:
        return check([int(a) for a in argv[1:]] or numbers())
    if argv == ["solutions"]:
        return solutions()
    print(__doc__)
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
