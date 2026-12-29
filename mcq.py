#!/usr/bin/env python3
"""The Unlimited MCQ page: which questions belong to it, the page itself, and the check of the makers.

    .venv/bin/python mcq.py check                 make 40 questions with every maker and prove the answers
    .venv/bin/python mcq.py check bst-remove 200  only makers with this in their name, 200 questions each
    .venv/bin/python mcq.py show bst-remove       print three questions of a maker, to read them (all makers: one each)
    .venv/bin/python mcq.py count                 how many questions each topic has

Four of five questions are about topics of the Fall 2026 MPs. The rest is what the proficiency exam asks
beyond them. The questions come from two places:
  - _quiz/*.toml: every question of the lessons that an MP needs, and of the other lessons the ones for the
    exam: the recall questions, which are about the most important ideas, and a few more
  - assets/makers/*.js: makers that write a new question every time
"check" needs Node.js, to run the makers. The site itself does not.
"""
from __future__ import annotations

import json
import os
import re
import sqlite3
import subprocess
import sys
import tempfile
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import build
import fall
import quiz
import runner

ROOT = Path(__file__).resolve().parent
PAGE = "unlimited-mcq.html"
MAKERS = ["make", "mp1-4", "mp5-7", "mp8-10", "exam"]            # in assets/makers, in this order
SHARE = 80                                                        # percent about the topics of the MPs

# The lessons behind each MP. A lesson can serve several.
MPS = {
    1: [2, 5, 6, 7, 8, 10, 23],
    2: [9, 10, 12, 13, 17],
    3: [3, 11, 27, 31, 32],
    4: [4, 11, 13, 26, 27],
    5: [25, 26, 38, 39, 41, 47, 48, 52],
    6: [40, 42, 47, 48, 55, 56],
    7: [41, 43, 44, 45],
    8: [9, 46, 47, 48],
    9: [33, 34, 35, 36, 73, 74, 75, 76],
    10: [37, 49, 50, 51, 72, 79],
}
EXAM = {
    "tools": ("Command line, make and git", [14, 15, 16, 20, 21, 22]),
    "tests": ("Testing and debugging", [18, 24, 28, 29, 30, 53, 54]),
    "oop": ("Inheritance and polymorphism", [62, 63, 64, 65]),
    "iter": ("Iterators", [58, 59, 60, 61, 66]),
    "graphs": ("Graphs", [67, 68, 69, 70, 71]),
    "modern": ("Lambdas, moves and patterns", [19, 77, 78, 80]),
    "data": ("SQL and binary data", []),
}


# ------------------------------------------------------------------ the pool

def makers():
    """[(id, group)] for every make(...) in assets/makers."""
    out = []
    for f in MAKERS[1:]:
        text = (ROOT / "assets" / "makers" / f"{f}.js").read_text(encoding="utf-8")
        out += [(m[1], m[2].strip('"')) for m in re.finditer(r'^  make\("([a-z0-9-]+)", (\d+|"\w+"),', text, re.M)]
    return out


def pool():
    """The topics in the order of the menu, each with the keys of its fixed questions."""
    made = makers()
    out = [{"id": str(n), "part": "mp", "title": fall.load(n)["title"], "href": fall.href(n, fall.load(n)),
            "keys": [f"{k:02d}.{q['id']}" for k in ls for q in quiz.load(k)["mcq"]]} for n, ls in MPS.items()]
    mp = len({k for g in out for k in g["keys"]}) + sum(1 for _, g in made if g.isdigit())
    room = round(mp * (100 - SHARE) / SHARE) - sum(1 for _, g in made if not g.isdigit())
    lessons = [(g, n, quiz.load(n)["mcq"]) for g, (_, ls) in EXAM.items() for n in ls]
    chosen = {(n, q["id"]) for _, n, qs in lessons for q in qs if q.get("recall")}
    depth = 0
    while len(chosen) < room and depth < 12:                       # then one more of each lesson, from the back
        for _, n, qs in lessons:
            rest = [q["id"] for q in reversed(qs) if not q.get("recall")]
            if depth < len(rest) and len(chosen) < room:
                chosen.add((n, rest[depth]))
        depth += 1
    for g, (title, ls) in EXAM.items():
        out.append({"id": g, "part": "exam", "title": title, "href": "proficiency-exam.html",
                    "keys": [f"{n:02d}.{q['id']}" for h, n, qs in lessons if h == g for q in qs if (n, q["id"]) in chosen]})
    return out


def counts():
    """(fixed, makers) for the MPs and for the exam."""
    made, groups = makers(), pool()
    fixed = {p: len({k for g in groups if g["part"] == p for k in g["keys"]}) for p in ("mp", "exam")}
    mk = {"mp": sum(1 for _, g in made if g.isdigit()), "exam": sum(1 for _, g in made if not g.isdigit())}
    return fixed, mk


# ------------------------------------------------------------------ the page

def build_all():
    import pages as P
    (ROOT / "assets" / "mcq-pool.js").write_text("CS128.pool=" + P.js(pool()) + ";\n", encoding="utf-8")
    fixed, made = counts()
    scripts = "\n".join(f'<script src="assets/{s}"></script>' for s in
                        ["manifest.js", "core.js", "quiz.js", "editor.js", "code.js", "mcq-pool.js", *(f"makers/{m}.js" for m in MAKERS), "mcq.js"])
    page = P.head("Unlimited CS 128 Multiple-Choice Questions | UIUC", "",
                  "Free C++ multiple-choice practice for CS 128 at UIUC that never runs out: the topics of the machine problems and of the proficiency exam.",
                  PAGE) + f"""<body class="mcq">
{P.topbar("", "mcq")}
<main class="narrow">
  <h1>Unlimited MCQ</h1>
  <p class="lede">Questions that never run out. Every mixed batch is {SHARE}% about the topics of the <a href="{fall.PAGE}">Fall 2026 MPs</a>, and the rest is what you also need for the <a href="proficiency-exam.html">prof exam</a>.</p>
  <div data-mcq><p class="muted">Loading the questions.</p></div>
  <article class="prose">
    <h2>How it works</h2>
    <p>A batch goes on until you have answered each question correctly twice in total. The two do not have to be in a row, and a miss takes nothing away.</p>
    <p>{fixed["mp"] + fixed["exam"]:,} questions are fixed. Another {made["mp"] + made["exam"]} write themselves: they come back with new numbers and often with different code, so you have to work out the answer every time. In a mixed batch, about half of the questions are of this kind.</p>
    <p>The {7 * 16} questions in the <a href="practice-tests.html">practice tests</a> are not used here, so that those stay a real test. The fixed questions you answer also come back in your <a href="review.html">review</a>.</p>
  </article>
</main>
{scripts}
</body>
</html>
"""
    (ROOT / PAGE).write_text(page, encoding="utf-8")


# ------------------------------------------------------------------ checking

SAMPLE = r"""
const fs = require("fs"), vm = require("vm"), [dir, files, want, n] = JSON.parse(process.argv[1]);
globalThis.window = {};
for (const f of files) vm.runInThisContext(fs.readFileSync(`${dir}/${f}.js`, "utf8"), {filename: f + ".js"});
const M = window.CS128.makers, out = [];
for (const m of M.all) if (!want || m.id.includes(want)) for (let seed = 0; seed < n; seed++)
  out.push({id: m.id, group: m.group, lesson: m.n, seed, ...M.draw(m.id, seed)});
fs.writeSync(1, "");
process.stdout.write(JSON.stringify(out));
"""


def samples(want, n):
    arg = json.dumps([str(ROOT / "assets" / "makers"), MAKERS, want, n])
    r = subprocess.run(["node", "-e", SAMPLE, arg], capture_output=True, text=True, timeout=120)
    if r.returncode:
        raise SystemExit(r.stderr)
    return json.loads(r.stdout)


def wording(q):
    """Problems with the text of one question."""
    errs, opts = [], [q["right"], *q["no"]]
    text = " ".join([q.get("ask", "")] + [s for o in opts for s in o])
    errs += [f"contains {b!r}" for b in quiz.BANNED if b in text.lower()]
    errs += [f"contains {b!r}" for b in ("undefined", "NaN", "[object", "—", "Infinity") if b in re.sub(r"undefined behavior|cannot find|\"undefined", "", text)]
    errs += [f"the reason for {o[0]!r} is too thin" for o in opts if len(o[1].strip()) < 25]
    errs += [f"odd number of backticks: {s!r}" for s in [q.get("ask", ""), *(s for o in opts for s in o)] if s.count("`") % 2]
    errs += [f"the reason for {o[0]!r} starts with filler" for o in opts if quiz.FILLER_WHY.match(o[1])]
    if len((q.get("code") or "").split("\n")) > 34:
        errs.append(f"{len(q['code'].splitlines())} lines of code")
    return errs


def body(code):
    """A program as something that fits into a namespace, with Main_ in place of main."""
    if re.search(r"\bint main\(", code):
        code = re.sub(r"\bint main\((.*?)\)", r"void Main_(\1)", code)
    else:
        code = f"void Main_() {{\n{code}\n}}"
    return code


def many(jobs, leaks):
    """Compile many programs as one and return what each prints (or how many blocks it leaks)."""
    parts = [runner.PRELUDE, "#include <tuple>", "#include <cstdint>", runner.LEAK_COUNTER if leaks else ""]
    calls = []
    for i, (code, stdin, args) in enumerate(jobs):
        parts.append(f'namespace q{i} {{\n#line 1 "q{i}"\n{body(code)}\n}}')
        argv = ["./program", *args]
        given = f"static char a{i}[][80] = {{{', '.join(json.dumps(a) for a in argv)}}}; char* v{i}[] = {{{', '.join(f'a{i}[{k}]' for k in range(len(argv)))}, nullptr}}; "
        call = f"{given}q{i}::Main_({len(argv)}, v{i});" if args else f"q{i}::Main_();"
        calls.append(f"  {{ std::istringstream in({json.dumps(stdin)}); std::ostringstream out; std::cin.clear(); std::cin.rdbuf(in.rdbuf()); auto* old = std::cout.rdbuf(out.rdbuf());"
                     + (" long before = g_live_blocks; long lost = 0;" if leaks else "") + f" {{ {call} }}"
                     + (" lost = g_live_blocks - before;" if leaks else "") + " std::cout.rdbuf(old); "
                     + f'std::cout << "\\x1e" << {i} << "\\x1f" << ' + ("lost" if leaks else "out.str()") + " << std::flush; }")
    parts.append("int main() {\n" + "\n".join(calls) + "\n}")
    with runner.temp_folder() as d:
        d = os.path.realpath(d)
        built = runner.compile_cpp(d, "\n".join(parts), "p", sanitize=not leaks)
        if not built["ok"]:
            return None, built["log"][:1500]
        r = runner.execute(d, ["./p"])
    got = dict(part.split("\x1f", 1) for part in r["out"].split("\x1e")[1:])
    return got, r["err"][:1500]


def check_batch(batch, leaks=False):
    errs = []
    got, note = many([(j["code"], j["stdin"], j["args"]) for j in batch], leaks)
    if got is None or len(got) < len(batch) or note:
        if len(batch) == 1:
            return [f"{batch[0]['tag']}: {note or 'stopped early'}\n{batch[0]['code']}"]
        half = len(batch) // 2                                    # find the one that breaks it
        return check_batch(batch[:half], leaks) or check_batch(batch[half:], leaks) or [f"{batch[0]['tag']}...: only fails together: {note}"]
    for i, j in enumerate(batch):
        if runner.norm(got[str(i)]) != runner.norm(j["want"]):
            errs.append(f"{j['tag']}: prints {got[str(i)]!r}, but the answer says {j['want']!r}\n{j['code']}")
    return errs


def check_single(q, tag):
    c, errs = q["check"], []
    if "asan" in c:
        r = runner.run_free(c["code"], prelude=True)
        if not r["compiled"] or c["asan"] not in r["run"]["err"]:
            errs.append(f"{tag}: AddressSanitizer does not report {c['asan']}: {r['log'][:300] or r['run']['err'][:300]}")
    elif "error" in c:
        if quiz.compile_only(runner.whole_program(c["error"]))["ok"]:
            errs.append(f"{tag}: the line that should fail compiles\n{c['error']}")
        for code in c["fine"]:
            r = quiz.compile_only(runner.whole_program(code))
            if not r["ok"]:
                errs.append(f"{tag}: a line that should compile does not: {r['log'][:400]}\n{code}")
    elif "sh" in c:
        with tempfile.TemporaryDirectory(prefix="cs128m-") as d:
            env = {"PATH": os.environ["PATH"], "HOME": d, "LC_ALL": "C", "TMPDIR": d, "GIT_CONFIG_NOSYSTEM": "1",
                   **{f"GIT_{w}_{k}": v for w in ("AUTHOR", "COMMITTER") for k, v in (("NAME", "a"), ("EMAIL", "a@example.com"))}}
            work = Path(d) / "work"
            work.mkdir()
            r = subprocess.run(["bash", "-c", c["sh"]], cwd=work, env=env, capture_output=True, text=True, timeout=60)
        if r.stdout.strip() != c["prints"].strip():
            errs.append(f"{tag}: the shell prints {r.stdout.strip()!r}, but the answer says {c['prints']!r}\n{r.stderr[:300]}\n{c['sh']}")
    elif "sql" in c:
        db = sqlite3.connect(":memory:")
        for s in c["sql"]:
            db.execute(s)
        got = ", ".join(" ".join(map(str, row)) for row in db.execute(c["query"]))
        if got != c["prints"]:
            errs.append(f"{tag}: the query returns {got!r}, but the answer says {c['prints']!r}")
    return errs


def check(want="", n=40):
    began = time.time()
    qs = samples(want, n)
    errs, plain, leaky, single, unproved = [], [], [], [], set()
    for q in qs:
        tag, c = f"{q['id']} #{q['seed']}", q.get("check") or {}
        errs += [f"{tag}: {e}" for e in wording(q)]
        job = {"tag": tag, "stdin": q.get("stdin", ""), "args": q.get("args") or []}
        if "leaks" in c:
            leaky.append({**job, "code": c["code"], "want": str(c["leaks"])})
        elif {"asan", "error", "sh", "sql"} & set(c):
            if q["seed"] < (n if "sql" in c else max(6, n // 5)):  # these need a run of their own
                single.append((q, tag))
        elif "code" in c:
            plain.append({**job, "code": c["code"], "want": c["prints"]})
        elif q.get("prints"):
            plain.append({**job, "code": q["code"], "want": q["right"][0]})
        else:
            unproved.add(q["id"])
    size = 60
    with ThreadPoolExecutor(max(2, (os.cpu_count() or 4) - 2)) as ex:
        jobs = [ex.submit(check_batch, plain[i:i + size]) for i in range(0, len(plain), size)]
        jobs += [ex.submit(check_batch, leaky[i:i + size], True) for i in range(0, len(leaky), size)]
        jobs += [ex.submit(check_single, q, tag) for q, tag in single]
        for j in jobs:
            errs += j.result()
    for i in sorted(unproved):
        errs.append(f"{i}: nothing proves the answer")
    longest = {}
    for q in qs:
        lens = [len(o[0]) for o in [q["right"], *q["no"]]]
        longest.setdefault(q["id"], []).append(lens[0] > 1.35 * max(lens[1:]) and lens[0] - max(lens[1:]) > 8)
    errs += [f"{i}: the right answer is much longer than the others in {sum(v)} of {len(v)}" for i, v in longest.items() if len(v) >= 20 and sum(v) > len(v) / 2]     # fewer say nothing
    seen = {}
    for e in errs:                                                # at most two reports for each maker
        k = re.split(r"[ :]", e)[0]
        seen[k] = seen.get(k, 0) + 1
        if seen[k] <= 2:
            print("FAIL ", e, "\n")
    print(f"{len(longest)} makers, {len(qs)} questions, {len(plain) + len(leaky) + len(single)} answers proved by running them: "
          f"{len(errs)} problems in {len(seen)} makers ({time.time() - began:.0f} s)")
    return 1 if errs else 0


def show(want):
    for q in samples(want, 3 if want else 1):
        print(f"\n[{q['id']} #{q['seed']}] MP or area {q['group']}, lesson {q['lesson'] or '-'}\n{q.get('ask', 'What does this print?')}")
        if q.get("code"):
            print("  | " + q["code"].replace("\n", "\n  | "))
        for mark, o in zip("+---", [q["right"], *q["no"]]):
            print(f"  {mark} {o[0]}   << {o[1]}")


def count():
    made = makers()
    for g in pool():
        print(f"{g['part']:5}{g['id']:8}{g['title']:34}{len(g['keys']):4} fixed {sum(1 for _, x in made if x == g['id']):4} makers")
    fixed, mk = counts()
    mp, ex = fixed["mp"] + mk["mp"], fixed["exam"] + mk["exam"]
    print(f"MPs {mp} ({fixed['mp']} + {mk['mp']}), exam {ex} ({fixed['exam']} + {mk['exam']}): {100 * mp / (mp + ex):.1f}% about the MPs")


def main(argv):
    if argv[:1] == ["check"]:
        return check(next((a for a in argv[1:] if not a.isdigit()), ""), next((int(a) for a in argv[1:] if a.isdigit()), 40))
    if argv[:1] == ["show"]:
        return show(argv[1] if len(argv) > 1 else "")
    if argv == ["count"]:
        return count()
    print(__doc__)
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
