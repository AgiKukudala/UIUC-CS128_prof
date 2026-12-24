#!/usr/bin/env python3
"""Load and check the questions in _quiz/<NN>.toml.

    .venv/bin/python quiz.py check 26 5      check lessons 26 and 5 (raw lesson numbers)
    .venv/bin/python quiz.py check           check every lesson
    .venv/bin/python quiz.py solutions       only run every exercise's solution (works with any compiler)
    .venv/bin/python quiz.py dump 26         print the questions compactly, for review

The format and the rules for good questions are in _quiz/AUTHORING.md.
"""
from __future__ import annotations

import re
import statistics
import sys
import tempfile
import os
import tomllib
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import build
import runner

ROOT = Path(__file__).resolve().parent
QUIZ = ROOT / "_quiz"
BLANK = "____"
BANNED = ["all of the above", "none of the above", "both a and b", "all of these", "none of these",
          "in this lesson", "in the lesson", "the example above", "as shown above", "shown above",
          "the previous question", "the previous example", "earlier in the lesson", "the tutorial",
          "the reading", "the section"]
FILLER_WHY = re.compile(r"^(correct|right|yes|exactly|incorrect|wrong|no)[.!,]", re.I)
ALLOWED = {
    "mcq": {"id", "after", "recall", "ask", "code", "lang", "verify", "stdin", "prints", "right",
            "wrong", "error_line", "error_has", "sanitizer_has"},
    "type": {"id", "after", "recall", "ask", "code", "lang", "verify", "stdin", "prints", "answers", "why"},
    "code": {"id", "after", "title", "kind", "prompt", "given", "starter", "solution", "hint",
             "takeaway", "leaks", "save_as", "tests", "starter_broken", "lang"},
}


def headings(n):
    """[(level, text)] for the lesson's ## and ### headings, in order (code fences ignored)."""
    _, body = build.front_matter((build.src_dir(n) / "lesson.md").read_text())
    body, _ = build.extract_blocks(body)
    return [(len(m.group(1)), m.group(2).strip())
            for m in re.finditer(r"^(#{2,3})\s+(.+?)\s*$", body, re.M)]


def load(n):
    path = QUIZ / f"{n:02d}.toml"
    data = tomllib.loads(path.read_text(encoding="utf-8"))
    extra = set(data) - {"mcq", "type", "code"}
    if extra:
        raise ValueError(f"unknown top-level tables: {sorted(extra)}")
    for t in ("mcq", "type", "code"):
        data.setdefault(t, [])
        for q in data[t]:
            for k, v in list(q.items()):
                if isinstance(v, str) and k in ("code", "given", "starter", "solution"):
                    q[k] = v.strip("\n")
    return data


def plain(s):
    """Option text as the program would print it: drop inline-code backticks."""
    s = s.strip("\n")
    m = re.fullmatch(r"`+([^`]*)`+", s.strip())
    return m.group(1) if m else s


def compile_only(source):
    with tempfile.TemporaryDirectory(prefix="cs128q-") as d:
        return runner.compile_cpp(os.path.realpath(d), source, "p", sanitize=False)


def verify_item(kind, q):
    """Compile/run the code in an mcq or type question. Returns a list of problems."""
    code, mode = q.get("code"), q.get("verify")
    if not code or q.get("lang", "cpp") != "cpp":
        if mode and mode != "none":
            return [f"verify = \"{mode}\" needs C++ in `code`"]
        return []
    if mode is None:
        return ["has C++ code but no `verify` (use output, fill, compiles, error, sanitizer, leak or none)"]
    if mode == "none":
        return []
    answers = [plain(q["right"][0])] if kind == "mcq" else [plain(a) for a in q["answers"]]
    stdin = q.get("stdin", "")
    if mode == "fill":
        if BLANK not in code:
            return [f"verify = \"fill\" needs {BLANK} in the code"]
        if "prints" not in q:
            return ["verify = \"fill\" needs `prints` (what the finished program prints)"]
        errs = []
        for a in answers:
            r = runner.run_free(code.replace(BLANK, a), stdin, prelude=True)
            if not r["compiled"]:
                errs.append(f"right answer `{a}` does not compile: {r['log'][:400]}")
            elif r["note"] or runner.norm(r["run"]["out"]) != runner.norm(q["prints"]):
                errs.append(f"right answer `{a}` prints {r['run']['out']!r} {r['note']}, expected {q['prints']!r}")
        for w in q.get("wrong", []) if kind == "mcq" else []:
            r = runner.run_free(code.replace(BLANK, plain(w[0])), stdin, prelude=True)
            if r["compiled"] and not r["note"] and runner.norm(r["run"]["out"]) == runner.norm(q["prints"]):
                errs.append(f"wrong option `{plain(w[0])}` ALSO works, so it is a second right answer")
        return errs
    if BLANK in code:
        return [f"code has {BLANK}; use verify = \"fill\""]
    source = runner.whole_program(code)
    if mode == "compiles":
        r = compile_only(source)
        return [] if r["ok"] else [f"code does not compile: {r['log'][:500]}"]
    if mode == "error":
        r = compile_only(source)
        if r["ok"]:
            return ["verify = \"error\" but the code compiles"]
        errs = []
        lines = [int(x) for x in re.findall(r"^your code:(\d+):\d+: error", r["log"], re.M)]
        if q.get("error_line") and q["error_line"] not in lines:
            errs.append(f"error_line = {q['error_line']} but the compiler reports line(s) {lines}: {r['log'][:300]}")
        if q.get("error_has") and q["error_has"] not in r["log"]:
            errs.append(f"compiler message does not contain {q['error_has']!r}: {r['log'][:400]}")
        return errs
    if mode == "output":
        r = runner.run_free(code, stdin, prelude=True)
        if not r["compiled"]:
            return [f"code does not compile: {r['log'][:500]}"]
        if r["note"]:
            return [f"program did not run cleanly: {r['note']}"]
        got = runner.norm(r["run"]["out"])
        want = runner.norm(q["prints"]) if "prints" in q else runner.norm(answers[0])
        errs = []
        if got != want:
            errs.append(f"program prints {got!r}, but the right answer says {want!r}")
        if kind == "mcq" and "prints" not in q:
            for w in q["wrong"]:
                if runner.norm(plain(w[0])) == got:
                    errs.append(f"wrong option {w[0]!r} is what the program prints")
        return errs
    if mode == "sanitizer":
        r = runner.run_free(code, stdin, prelude=True)
        if not r["compiled"]:
            return [f"code does not compile: {r['log'][:500]}"]
        err = r["run"]["err"]
        if not re.search(r"AddressSanitizer|runtime error|Assertion '.*' failed", err):
            return ["verify = \"sanitizer\" but no memory or undefined-behaviour error was reported: "
                    f"exit {r['run']['code']} {r['run']['signal']}, output {r['run']['out'][:100]!r}, errors {err[:400]!r}"]
        if q.get("sanitizer_has") and q["sanitizer_has"] not in err:
            return [f"sanitizer report does not contain {q['sanitizer_has']!r}: {err[:400]}"]
        return []
    if mode == "leak":
        with tempfile.TemporaryDirectory(prefix="cs128q-") as d:
            d = os.path.realpath(d)
            src = source + runner.LEAK_COUNTER + \
                "static struct AtEnd { long before = g_live_blocks; " \
                "~AtEnd() { if (g_live_blocks > before) std::_Exit(77); } } at_end;\n"
            r = runner.compile_cpp(d, src, "p", sanitize=False)
            if not r["ok"]:
                return [f"code does not compile (leak mode needs `int main()`): {r['log'][:400]}"]
            return [] if runner.execute(d, ["./p"])["code"] == 77 else ["verify = \"leak\" but nothing leaks"]
    return [f"unknown verify mode {mode!r}"]


def verify_code(q):
    errs = []
    r = runner.check_exercise(q, q["solution"], strict=q["kind"] != "files")
    if not r["compiled"]:
        return [f"solution does not compile cleanly (warnings count): {r['log'][:700]}"]
    for i, t in enumerate(r["tests"], 1):
        if not t["ok"]:
            errs.append(f"solution fails test {i}: expected {t['expect']!r}, got {t['got']!r} {t['note']} {t['err'][:200]}")
    r = runner.check_exercise(q, q["starter"])
    if r["compiled"] and r["passed"]:
        errs.append("the starter already passes every test")
    if not r["compiled"] and not q.get("starter_broken"):
        errs.append("starter does not compile; make it compile (return a placeholder) or, if fixing it is the "
                    f"task, set starter_broken = true. {r['log'][:300]}")
    return errs


def structure(n, data):
    """Everything that can be checked without compiling. Returns (errors, warnings)."""
    errs, warns = [], []
    heads = headings(n)
    names = [t for _, t in heads]
    seen = set()
    for t in ("mcq", "type", "code"):
        for q in data[t]:
            qid = q.get("id", "?")
            tag = f"{t} {qid}"
            unknown = set(q) - ALLOWED[t]
            if unknown:
                errs.append(f"{tag}: unknown keys {sorted(unknown)}")
            if not re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", qid):
                errs.append(f"{tag}: id must be kebab-case")
            if qid in seen:
                errs.append(f"{tag}: duplicate id")
            seen.add(qid)
            if q.get("recall"):
                if "after" in q:
                    errs.append(f"{tag}: recall questions have no `after`")
            elif q.get("after") not in names:
                errs.append(f"{tag}: after = {q.get('after')!r} is not a heading. Headings: {names}")
            elif names.count(q["after"]) > 1:
                errs.append(f"{tag}: heading {q['after']!r} appears twice in the lesson")
            elif q["after"] == "Recap":
                errs.append(f"{tag}: do not put questions after Recap; use recall = true")
            text = " ".join(str(q.get(k, "")) for k in ("ask", "prompt", "why")) + " " + \
                " ".join(" ".join(o) for o in ([q["right"]] if "right" in q else []) + q.get("wrong", []))
            for b in BANNED:
                if b in text.lower():
                    errs.append(f"{tag}: contains {b!r}; the question must stand on its own")
            if "—" in text:
                warns.append(f"{tag}: em dash; use a comma, colon or full stop")
    long_right = 0
    for q in data["mcq"]:
        tag = f"mcq {q.get('id')}"
        if not q.get("ask") or "right" not in q or "wrong" not in q:
            errs.append(f"{tag}: needs ask, right and wrong")
            continue
        opts = [q["right"], *q["wrong"]]
        if any(not isinstance(o, list) or len(o) != 2 for o in opts):
            errs.append(f"{tag}: each option is [text, why]")
            continue
        if len(q["wrong"]) not in (2, 3):
            errs.append(f"{tag}: needs 3 wrong options (2 only when a third would be silly)")
        texts = [re.sub(r"\s+", " ", o[0]).strip().lower() for o in opts]
        if len(set(texts)) != len(texts):
            errs.append(f"{tag}: two options are the same")
        for o in opts:
            if len(o[1].strip()) < 25:
                errs.append(f"{tag}: the why for {o[0]!r} is too thin")
            if FILLER_WHY.match(o[1].strip()):
                errs.append(f"{tag}: the why for {o[0]!r} starts with filler ({o[1][:20]!r}); explain the mechanism")
        lens = [len(plain(o[0])) for o in opts]
        if lens[0] > max(lens[1:]) * 1.12 and lens[0] - max(lens[1:]) > 4:
            long_right += 1
            if lens[0] > 1.5 * statistics.median(lens[1:]) and lens[0] > 30:
                errs.append(f"{tag}: the right option is much longer than the others ({lens}); a reader can guess it")
        if q.get("code") and len(q["code"].split("\n")) > 22:
            warns.append(f"{tag}: {len(q['code'].splitlines())} lines of code; trim it")
    m = len(data["mcq"])
    if m >= 6 and long_right / m > 0.34:
        errs.append(f"the right option is the longest in {long_right} of {m} questions; even them out")
    for q in data["type"]:
        if not q.get("ask") or not q.get("answers") or len(q.get("why", "")) < 25:
            errs.append(f"type {q.get('id')}: needs ask, answers and a real why")
    for q in data["code"]:
        tag = f"code {q.get('id')}"
        for k in ("title", "kind", "prompt", "starter", "solution", "hint", "takeaway", "tests"):
            if not q.get(k):
                errs.append(f"{tag}: missing {k}")
        if q.get("kind") not in ("function", "program", "files"):
            errs.append(f"{tag}: kind must be function, program or files")
        if q.get("kind") == "files" and not q.get("save_as"):
            errs.append(f"{tag}: kind = \"files\" needs save_as")
        if len(q.get("tests", [])) < 2 and q.get("kind") != "files":
            errs.append(f"{tag}: needs at least two tests")
        for t in q.get("tests", []):
            if "expect" not in t or (q.get("kind") in ("function", "files") and "run" not in t):
                errs.append(f"{tag}: each test needs run and expect (program: stdin/args and expect)")
    inline = [q for q in data["mcq"] if not q.get("recall")]
    recall = [q for q in data["mcq"] if q.get("recall")]
    if len(inline) < 7:
        errs.append(f"only {len(inline)} inline MCQs; write 7 to 10")
    if len(recall) < 4:
        errs.append(f"only {len(recall)} recall MCQs; write 4 or 5")
    if not data["type"]:
        errs.append("write at least one [[type]] question")
    if not data["code"]:
        errs.append("write at least one [[code]] exercise")
    # every main section between the opener and the recap should be checked at least once
    main, cover = None, {}
    for lvl, text in heads:
        if lvl == 2:
            main = text
            cover[main] = 0
        cover[main] += sum(1 for t in ("mcq", "type", "code") for q in data[t] if q.get("after") == text)
    keys = list(cover)
    for k in keys[1:-1]:
        if not cover[k]:
            errs.append(f"section {k!r} has no question after it")
    return errs, warns


def check(n, pool):
    try:
        data = load(n)
    except FileNotFoundError:
        return [f"_quiz/{n:02d}.toml does not exist"], [], {}
    except (tomllib.TOMLDecodeError, ValueError) as ex:
        return [f"cannot parse: {ex}"], [], {}
    errs, warns = structure(n, data)
    if any("needs ask" in e or "missing" in e or "each option" in e or "each test" in e or "kind must" in e for e in errs):
        return errs, warns, {}
    jobs = [(f"mcq {q['id']}", pool.submit(verify_item, "mcq", q)) for q in data["mcq"]]
    jobs += [(f"type {q['id']}", pool.submit(verify_item, "type", q)) for q in data["type"]]
    jobs += [(f"code {q['id']}", pool.submit(verify_code, q)) for q in data["code"]]
    for tag, job in jobs:
        errs += [f"{tag}: {e}" for e in job.result()]
    ran = sum(1 for t in ("mcq", "type") for q in data[t] if q.get("verify", "none") != "none")
    return errs, warns, {"mcq": len(data["mcq"]), "recall": sum(1 for q in data["mcq"] if q.get("recall")),
                         "type": len(data["type"]), "code": len(data["code"]), "ran": ran}


def dump(n):
    data = load(n)
    print(f"\n######## {n:02d} {build.TITLES[n]}")
    for q in data["mcq"]:
        print(f"\n[{q['id']}] ({'recall' if q.get('recall') else q['after']}) {q.get('verify', '-')}\n{q['ask'].strip()}")
        if q.get("code"):
            print("  | " + q["code"].replace("\n", "\n  | "))
        print("  + " + q["right"][0].strip().replace("\n", " ⏎ ") + "   << " + q["right"][1].strip())
        for w in q["wrong"]:
            print("  - " + w[0].strip().replace("\n", " ⏎ ") + "   << " + w[1].strip())
    for q in data["type"]:
        print(f"\n[type {q['id']}] ({q.get('after', 'recall')}) {q['ask'].strip()}")
        if q.get("code"):
            print("  | " + q["code"].replace("\n", "\n  | "))
        print(f"  = {q['answers']}   << {q['why'].strip()}")
    for q in data["code"]:
        print(f"\n[code {q['id']}] ({q['after']}) {q['title']}: {q['prompt'].strip()}")
        print("  | " + q["solution"].replace("\n", "\n  | "))


def main(argv):
    if not argv or argv[0] not in ("check", "dump", "solutions"):
        print(__doc__)
        return 2
    nums = [int(a) for a in argv[1:]] or [n for n in build.ORDER if (QUIZ / f"{n:02d}.toml").exists()]
    if argv[0] == "dump":
        for n in nums:
            dump(n)
        return 0
    if argv[0] == "solutions":
        print(f"{runner.compiler_version()}; memory checks: {runner.MEMORY_CHECKS}")
        todo = [(n, q) for n in nums for q in load(n)["code"] if q["kind"] != "files"]
        with ThreadPoolExecutor(max_workers=4) as pool:
            done = list(pool.map(lambda x: runner.check_exercise(x[1], x[1]["solution"]), todo))
        failed = [(n, q["id"], r) for (n, q), r in zip(todo, done) if not r["passed"]]
        for n, qid, r in failed:
            print(f"FAIL  {n:02d} {qid}: {r['log'][:500]} {[t for t in r['tests'] if not t['ok']]}")
        print(f"{len(todo) - len(failed)}/{len(todo)} solutions pass.")
        return 1 if failed else 0
    bad, tot = 0, {}
    with ThreadPoolExecutor(max_workers=6) as pool:
        for n in nums:
            errs, warns, st = check(n, pool)
            for k, v in st.items():
                tot[k] = tot.get(k, 0) + v
            if errs:
                bad += 1
                print(f"FAIL  {n:02d}  {build.TITLES[n]}")
                for e in errs:
                    print("  - " + e.replace("\n", "\n    "))
                if os.environ.get("GITHUB_ACTIONS"):      # show it on the run's summary page too
                    print("::error::" + f"{n:02d}: {' // '.join(errs)}"[:3000].replace("%", "%25").replace("\n", "%0A"))
            else:
                print(f"PASS  {n:02d}  {build.TITLES[n]}  ({st['mcq']} MCQ incl. {st['recall']} recall, "
                      f"{st['type']} typed, {st['code']} code; {st['ran']} questions run through the compiler)")
            for w in warns:
                print("  ~ " + w)
            sys.stdout.flush()
    print(f"\n{len(nums) - bad}/{len(nums)} lessons pass. {tot}")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
