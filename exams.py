#!/usr/bin/env python3
"""Load, check and build the practice tests in _exams/<N>.toml.

    .venv/bin/python exams.py check          check every test
    .venv/bin/python exams.py check 3 5      check tests 3 and 5
    .venv/bin/python exams.py solutions      only run the model solutions (works with any compiler)
    .venv/bin/python exams.py coverage       which test asks about which official topic

The format is in _exams/AUTHORING.md. `build.py` calls build_all() to write the pages.
"""
from __future__ import annotations

import random
import re
import statistics
import sys
import tomllib
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import quiz

ROOT = Path(__file__).resolve().parent
EXAMS = ROOT / "_exams"
MCQ_POINTS, FRQ_POINTS = 2.5, 20            # 16 x 2.5 + 3 x 20 = 100
MCQS, PASS = 16, 80                         # a B- on the course's scale is 80

# The topic list on the course's proficiency exam page (Spring 2023, the last one published),
# shortened, in its order. Together the tests must cover every line: check() fails otherwise.
TOPICS = {
    "shell": "Command line: basic bash commands",
    "git": "Version control with git",
    "make": "Build systems with make",
    "clang": "The Clang C++ compiler",
    "gdb": "Debugging with GDB",
    "valgrind": "Valgrind",
    "sanitizers": "AddressSanitizer and MemorySanitizer",
    "catch2": "Unit testing with Catch2",
    "solve": "Breaking down a problem and writing the program",
    "trace": "Reading iterative and recursive code: tracing it and finding bugs",
    "tdd": "Behavior-driven design and test-driven development",
    "types": "How primitive types are represented",
    "text-io": "Character-based input and output",
    "binary-io": "Binary input and output",
    "states": "Stream states and recovering from bad input",
    "classes": "Objects, classes and encapsulation",
    "inheritance": "Inheritance and polymorphism",
    "templates": "Function templates and class templates",
    "lifetime": "Regions of memory and object lifetimes",
    "rules": "The rules of zero, three and five",
    "leaks": "Memory leaks and dangling pointers",
    "vectors": "Implementing vectors",
    "lists": "Implementing linked lists",
    "trees": "Binary trees, and trees with any number of children",
    "bst": "Implementing a binary search tree",
    "graphs": "Graph terms, adjacency lists and adjacency matrices",
    "search": "Exploring a graph",
    "functional": "Functional programming",
    "sql": "Database schemas and SQLite",
    "factory": "Design pattern: factory",
    "iterator": "Design pattern: iterator, for lists and trees",
    "mediator": "Design pattern: mediator",
    "observer": "Design pattern: observer",
    "strategy": "Design pattern: strategy",
    "smart": "unique_ptr, shared_ptr and weak_ptr",
    "naive-smart": "Writing a naive smart pointer",
    "structures-smart": "Data structures built with smart pointers",
}

MCQ_KEYS = (quiz.ALLOWED["mcq"] - {"after", "recall"}) | {"topics", "lesson"}
CODE_KEYS = (quiz.ALLOWED["code"] - {"after"}) | {"topics", "lesson", "rubric"}
WRITTEN_KEYS = {"id", "topics", "lesson", "title", "kind", "prompt", "code", "answer", "rubric"}


def numbers():
    return sorted(int(p.stem) for p in EXAMS.glob("*.toml"))


def load(n):
    data = tomllib.loads((EXAMS / f"{n}.toml").read_text(encoding="utf-8"))
    for q in data["mcq"] + data["frq"]:
        for k in ("code", "given", "starter", "solution"):
            if k in q:
                q[k] = q[k].strip("\n")
    return data


def options(q):
    """The options in the order the page shows them: mixed, but the same on every build."""
    opts = [(q["right"], True)] + [(w, False) for w in q["wrong"]]
    random.Random("cs128 " + q["id"]).shuffle(opts)
    return opts


def exercises():
    """What the local server needs to check the programming questions."""
    keep = ("kind", "given", "tests", "leaks", "save_as")
    return {f"t{n}.{q['id']}": {k: q[k] for k in keep if k in q}
            for n in numbers() for q in load(n)["frq"] if q["kind"] != "written"}


# ------------------------------------------------------------------ checks

def structure(data):
    errs, seen, longest = [], set(), 0
    if set(data) != {"title", "focus", "minutes", "mcq", "frq"}:
        errs.append(f"top level needs title, focus, minutes, mcq and frq, not {sorted(data)}")
    if len(data["mcq"]) != MCQS:
        errs.append(f"{len(data['mcq'])} multiple-choice questions; the points need {MCQS}")
    if len(data["frq"]) != 3:
        errs.append(f"{len(data['frq'])} free-response questions; the points need 3")
    for q in data["mcq"] + data["frq"]:
        tag, mcq = q.get("id", "?"), "right" in q
        allowed = MCQ_KEYS if mcq else WRITTEN_KEYS if q.get("kind") == "written" else CODE_KEYS
        if set(q) - allowed:
            errs.append(f"{tag}: unknown keys {sorted(set(q) - allowed)}")
        if tag in seen:
            errs.append(f"{tag}: duplicate id")
        seen.add(tag)
        if not q.get("topics") or set(q["topics"]) - set(TOPICS):
            errs.append(f"{tag}: topics must come from TOPICS, not {q.get('topics')}")
        text = " ".join([q.get("ask", ""), q.get("prompt", "")] + [s for o in ([q["right"], *q["wrong"]] if mcq else []) for s in o])
        errs += [f"{tag}: contains {b!r}" for b in quiz.BANNED if b in text.lower()]
        if "—" in text:
            errs.append(f"{tag}: em dash; use a comma, colon or full stop")
        if not mcq:
            if len(q.get("rubric", [])) != 4:
                errs.append(f"{tag}: the rubric needs 4 lines, worth {FRQ_POINTS // 4} points each")
            need = ("title", "prompt", "answer") if q["kind"] == "written" else ("title", "prompt", "starter", "solution", "hint", "takeaway", "tests")
            errs += [f"{tag}: missing {k}" for k in need if not q.get(k)]
            continue
        opts = [q["right"], *q["wrong"]]
        if len(opts) != 4 or any(len(o) != 2 for o in opts):
            errs.append(f"{tag}: needs one right and three wrong options, each [text, why]")
            continue
        if len({re.sub(r"\s+", " ", o[0]).strip().lower() for o in opts}) != 4:
            errs.append(f"{tag}: two options are the same")
        for o in opts:
            if len(o[1]) < 25 or quiz.FILLER_WHY.match(o[1]):
                errs.append(f"{tag}: the why for {o[0]!r} is too thin or starts with filler")
        lens = [len(quiz.plain(o[0])) for o in opts]
        if lens[0] > max(lens[1:]) * 1.12 and lens[0] - max(lens[1:]) > 4:
            longest += 1
            if lens[0] > 1.5 * statistics.median(lens[1:]) and lens[0] > 30:
                errs.append(f"{tag}: the right option is much longer than the others ({lens})")
    if longest > len(data["mcq"]) / 3:
        errs.append(f"the right option is the longest in {longest} questions; even them out")
    return errs


def uncovered():
    asked = {t for n in numbers() for q in load(n)["mcq"] + load(n)["frq"] for t in q["topics"]}
    return [t for t in TOPICS if t not in asked]


def check(nums):
    bad = 0
    with ThreadPoolExecutor(max_workers=6) as pool:
        for n in nums:
            data = load(n)
            errs = structure(data)
            jobs = [(q["id"], pool.submit(quiz.verify_item, "mcq", q)) for q in data["mcq"]]
            jobs += [(q["id"], pool.submit(quiz.verify_code, q)) for q in data["frq"] if q["kind"] != "written"]
            errs += [f"{tag}: {e}" for tag, job in jobs for e in job.result()]
            ran = sum(q.get("verify", "none") != "none" for q in data["mcq"])
            bad += bool(errs)
            print(f"{'FAIL' if errs else 'PASS'}  test {n}  {data['title']}  ({len(data['mcq'])} MCQ, {ran} of them "
                  f"run through the compiler; {len(data['frq'])} FRQ)")
            for e in errs:
                print("  - " + e.replace("\n", "\n    "))
            sys.stdout.flush()
    missing = uncovered()
    print(f"\n{len(nums) - bad}/{len(nums)} tests pass. Official topics covered: {len(TOPICS) - len(missing)}/{len(TOPICS)}"
          + (f". Missing: {', '.join(missing)}" if missing else ""))
    return 1 if bad or missing else 0


def solutions():
    todo = [(n, q) for n in numbers() for q in load(n)["frq"] if q["kind"] not in ("written", "files")]
    with ThreadPoolExecutor(max_workers=4) as pool:
        done = list(pool.map(lambda x: quiz.runner.check_exercise(x[1], x[1]["solution"]), todo))
    failed = [(n, q["id"], r) for (n, q), r in zip(todo, done) if not r["passed"]]
    for n, qid, r in failed:
        print(f"FAIL  test {n} {qid}: {r['log'][:500]} {[t for t in r['tests'] if not t['ok']]}")
    print(f"{len(todo) - len(failed)}/{len(todo)} solutions pass.")
    return 1 if failed else 0


def coverage():
    """{topic: {test: how many questions}}"""
    out = {t: {} for t in TOPICS}
    for n in numbers():
        data = load(n)
        for q in data["mcq"] + data["frq"]:
            for t in q["topics"]:
                out[t][n] = out[t].get(n, 0) + 1
    return out


# ------------------------------------------------------------------- pages

def topic_list(q):
    return "; ".join(TOPICS[t] for t in q["topics"])


def build_test(n, last):
    import build as B
    import pages as P
    data = load(n)
    bank = {"n": n, "minutes": data["minutes"], "mcqPoints": MCQ_POINTS, "frqPoints": FRQ_POINTS, "pass": PASS,
            "topics": TOPICS, "items": {}, "frq": {}, "code": {}}

    def about(q):
        """What the results need: topics, and the lesson to go back to."""
        out = {"topics": q["topics"]}
        if q.get("lesson"):
            out["lesson"] = {"href": f"lessons/{B.slug(q['lesson'])}.html", "title": B.TITLES[q["lesson"]]}
        return out

    body = ""
    for i, q in enumerate(data["mcq"], 1):
        opts, lang = options(q), q.get("lang", "cpp")
        words = q["ask"] + " ".join(o[0] for o, _ in opts)
        code = P.code_lines(q["code"], lang, bool(re.search(r"\blines? \d", words, re.I))) if q.get("code") else ""
        rows = "".join(f'<label><input type="radio" name="{q["id"]}" value="{k}"><span>{P.option(o[0])}</span></label>'
                       for k, (o, _) in enumerate(opts))
        body += (f'<section class="card tq" id="q-{q["id"]}" data-mcq="{q["id"]}"><p class="tag">Question {i} of {MCQS}</p>'
                 f'<div class="ask">{P.md(q["ask"])}</div>{code}<fieldset class="choices"><legend>Answers</legend>{rows}</fieldset></section>\n')
        bank["items"][q["id"]] = {"right": next(k for k, (_, ok) in enumerate(opts) if ok),
                                  "why": [P.inline(o[1]) for o, _ in opts], **about(q)}
        if q.get("verify", "none") != "none":
            bank["items"][q["id"]]["run"] = q["code"].replace(quiz.BLANK, quiz.plain(q["right"][0]))
    frqs = ""
    for i, q in enumerate(data["frq"], 1):
        bank["frq"][q["id"]] = {"title": q["title"], "rubric": [P.inline(r) for r in q["rubric"]], **about(q)}
        if q["kind"] == "written":
            bank["frq"][q["id"]]["answer"] = P.md(q["answer"])
            code = P.code_lines(q["code"], "cpp", True) if q.get("code") else ""
            inner = (f'<div class="card"><p class="tag">Written answer</p><h3>{P.esc(q["title"])}</h3><div class="prose">{P.md(q["prompt"])}</div>{code}'
                     f'<textarea rows="14" data-written="{q["id"]}" aria-label="Your answer to {P.esc(q["title"])}" placeholder="Type your answer, or write it on paper" spellcheck="false"></textarea></div>')
        else:
            bank["code"][q["id"]] = P.exercise_data(q)
            inner = f'<div class="exercise" data-exercise="t{n}.{q["id"]}"></div>'
        frqs += (f'<section class="frq" id="f-{q["id"]}" data-frq="{q["id"]}"><h3 class="frq-n">Free response {i} of 3 <span>{FRQ_POINTS} points</span></h3>{inner}'
                 f'<div data-grade hidden></div></section>\n')
    P.BANK.mkdir(parents=True, exist_ok=True)
    (P.BANK / f"t{n}.js").write_text(f'CS128.addBank("t{n}",{P.js(bank)});\n')
    following = (f'<a class="next" href="practice-test-{n + 1}.html"><span>Next</span><strong>Test {n + 1}</strong></a>'
                 if n < last else '<a class="next" href="practice-tests.html"><span>Back to</span><strong>All tests</strong></a>')
    page = P.head(f"Practice Test {n}: {data['title']} | CS 128 Proficiency Exam", "", f"CS 128 proficiency exam practice test {n}. {data['focus']}",
                  f"practice-test-{n}.html") + f"""<body class="mock testing" data-test="{n}">
{P.topbar("", "tests")}
<main class="narrow">
  <header>
    <p class="eyebrow">Practice test {n} of {last}</p>
    <h1>{P.esc(data["title"])}</h1>
    <p class="lede">{P.esc(data["focus"])}</p>
  </header>
  <section class="rules" data-rules>
    <p><strong>{data["minutes"]} minutes, 100 points.</strong> {MCQS} multiple-choice questions with one attempt each, worth {MCQ_POINTS} points apiece, then 3 free-response questions worth {FRQ_POINTS} each. You can run the tests on your code as often as you like. Answers and explanations appear when you finish.</p>
    <div class="actions"><button class="primary" type="button" data-start>Start the timer</button></div><p class="muted">The timer is optional. Your answers are saved as you go.</p>
  </section>
  <section data-results hidden></section>
  <h2>Multiple choice</h2>
{body}
  <h2>Free response</h2>
{frqs}
  <section class="finish" data-finish-box><div class="actions"><button class="primary" type="button" data-finish>Finish and grade</button><span class="muted" data-left></span></div></section>
  <nav class="pager" aria-label="Other tests"><a href="practice-tests.html"><span>All</span><strong>Practice tests</strong></a>{following}</nav>
</main>
<div class="clock" data-clock hidden><span data-time></span><span data-answered></span></div>
{P.scripts("", f"bank/t{n}.js", "test.js")}
</body>
</html>
"""
    (ROOT / f"practice-test-{n}.html").write_text(page)


def build_all():
    import pages as P
    nums = numbers()
    for n in nums:
        build_test(n, nums[-1])
    rows = "".join(
        f'<a class="row" href="practice-test-{n}.html" data-test-row="{n}"><span class="num">{n}</span><span class="what"><strong>{P.esc(d["title"])}</strong>'
        f'<span>{P.esc(d["focus"])}</span></span><span class="muted" data-best>{d["minutes"]} minutes</span></a>'
        for n in nums for d in [load(n)])
    table = "".join(f"<tr><td>{P.esc(TOPICS[t])}</td>" + "".join(f"<td>{tests.get(n, '')}</td>" for n in nums) + "</tr>"
                    for t, tests in coverage().items())
    page = P.head("CS 128 Proficiency Exam Practice Tests | UIUC", "",
                  "Seven free practice tests for the CS 128 proficiency exam at UIUC, with multiple-choice and free-response questions on every published topic.",
                  "practice-tests.html") + f"""<body class="mocks">
{P.topbar("", "tests")}
<main class="narrow">
  <h1>Seven practice tests</h1>
  <p class="lede">Together they cover every topic on the course's published list for the CS 128 proficiency exam. Take them in order: six on parts of the course, then a full mock exam. For single coding problems without a timer, use the <a href="quiz-practice.html">quiz practice</a>.</p>
  <section class="week">{rows}</section>
  <article class="prose">
    <h2>How they work</h2>
    <p>Each test has {MCQS} multiple-choice questions and 3 free-response questions, most of which ask you to write a program. The real exam also gives one attempt at multiple choice and unlimited attempts at programming. The number of questions and the points are this site's own choice, because the course does not publish them.</p>
    <p>A score of {PASS} is marked as a pass, since the exam asks for at least a B-. These are not real exam questions, so take the score as a guide to what to study and not as a prediction.</p>
    <p>The compiler checks your programming answers, and full marks are automatic when every test passes. If yours falls short, compare it with the solution and mark it yourself with the rubric. You do the same for written answers. On the web version, that also goes for the Makefile question in Test 1, which needs a terminal.</p>
    <h2>What each test covers</h2>
    <p>The numbers say how many questions touch the topic. One question can count for several.</p>
    <div class="table-wrap"><table class="cover"><thead><tr><th>Topic</th>{"".join(f"<th>Test {n}</th>" for n in nums)}</tr></thead><tbody>{table}</tbody></table></div>
    <p class="muted">The list is the one on the course's <a href="https://cs128.org/2022a/proficiency-exam-information-277">exam information page</a>, last written for Spring 2023. VS Code is on it too. You use that when you solve the problems at the end of each lesson.</p>
  </article>
</main>
{P.scripts("", "tests.js")}
</body>
</html>
"""
    (ROOT / "practice-tests.html").write_text(page)


def main(argv):
    if argv[:1] == ["check"]:
        return check([int(a) for a in argv[1:]] or numbers())
    if argv == ["solutions"]:
        return solutions()
    if argv == ["coverage"]:
        for t, tests in coverage().items():
            print(f"{TOPICS[t]:70} " + "  ".join(f"T{n}:{c}" for n, c in tests.items()))
        return 0
    print(__doc__)
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
