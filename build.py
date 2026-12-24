#!/usr/bin/env python3
"""Build the CS 128 study site, version 2, and verify the lessons.

    .venv/bin/python build.py                 # rebuild every page
    .venv/bin/python build.py verify          # compile and run every tutorial program and solution
    .venv/bin/python build.py verify 25 26    # the same for specific lessons (raw numbers)

The questions have their own checker: see quiz.py. Sources: _src/<NN>/ (lesson text and the four
problems; format in _src/AUTHORING.md) and _quiz/<NN>.toml (questions; _quiz/AUTHORING.md).
"""
from __future__ import annotations

import html
import os
import re
import shlex
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import markdown
from pygments import highlight
from pygments.formatters import HtmlFormatter
from pygments.lexers import TextLexer, get_lexer_by_name
from pygments.util import ClassNotFound

ROOT = Path(__file__).resolve().parent
SRC = ROOT / "_src"

# ---------------------------------------------------------------- course map

WEEKS = [
    (1, "Getting started with C++", "Jan 20 – 23", [57, 1, 2, 3, 4, 5]),
    (2, "Control flow, functions, and containers", "Jan 26 – 30", [6, 7, 8, 9, 10, 11]),
    (3, "Associative containers and the command line", "Feb 2 – 6", [12, 13, 14, 15, 16]),
    (4, "I/O, debugging, and compilation", "Feb 9 – 13", [17, 18, 19, 20, 21]),
    (5, "Git, exceptions, and pointers", "Feb 16 – 20", [22, 23, 24, 25, 26]),
    (6, "References, testing, and classes", "Feb 23 – 27", [27, 28, 29, 30, 31]),
    (7, "Classes, operators, and streams", "Mar 2 – 6", [32, 33, 34, 35, 36]),
    (8, "The stack and the free store", "Mar 9 – 13", [37, 38, 39, 40, 41]),
    (9, "Memory tools and RAII", "Mar 23 – 27", [52, 53, 54, 55, 56]),
    (10, "Copy semantics and templates", "Mar 30 – Apr 3", [47, 48, 49, 50, 51]),
    (11, "Linked data structures", "Apr 6 – 10", [42, 43, 44, 45, 46]),
    (12, "Binary search trees", "Apr 13 – 17", [72, 73, 74, 75, 76]),
    (13, "Graphs", "Apr 20 – 24", [67, 68, 69, 70, 71]),
    (14, "Inheritance and polymorphism", "Apr 27 – May 1", [62, 63, 64, 65, 66]),
    (15, "Iterators", "May 4 – 6", [58, 59, 60, 61]),
    # On the proficiency exam's published topic list, but not in the course's 76 lessons.
    (16, "Proficiency exam extras", "", [77, 78, 79, 80]),
]

TITLES = {
    1: "Howdy, World!", 2: "Objects, types, and values", 3: "Type conversions",
    4: "Expressions and statements", 5: "Selection", 6: "Iteration",
    7: "Introduction to functions", 8: "Function overloading", 9: "structs",
    10: "std::vector and std::string", 11: "Two-dimensional std::vectors",
    12: "std::map and std::set", 13: "Writing functions well",
    14: "Navigating the command line", 15: "Command-line compilation and execution",
    16: "Command-line arguments", 17: "Basic input/output", 18: "Line-by-line debugging",
    19: "Introduction to design patterns", 20: "Compilation and execution in detail",
    21: "Build systems: make", 22: "Version control: git", 23: "Exceptions",
    24: "Software and errors", 25: "Pointers", 26: "Arrays",
    27: "References and argument passing", 28: "Testing and debugging",
    29: "Unit testing with Catch2", 30: "Test-driven development (TDD)",
    31: "Introduction to classes", 32: "Introduction to classes, continued",
    33: "Operator overloading: non-member functions",
    34: "Operator overloading: member functions", 35: "Streams and input validation",
    36: "Streams and input validation, continued", 37: "Functions and the stack",
    38: "Allocation of memory to variables on the stack",
    39: "Dynamic allocation of objects on the free store",
    40: "Dynamic allocation of objects on the free store, continued",
    41: "An implicit contract with the free store manager", 42: "Arrays under the hood",
    43: "Intro to dynamically allocated data structures",
    44: "Singly linked lists (part 1)", 45: "Singly linked lists (part 2)",
    46: "Doubly linked lists", 47: "Copy semantics", 48: "Copy semantics, continued",
    49: "Function templates (part 1)", 50: "Function templates (part 2)",
    51: "Class templates", 52: "Two-dimensional arrays on the free store",
    53: "Tools for testing and debugging memory issues",
    54: "Tools for testing and debugging memory issues, continued",
    55: "RAII and dynamic memory in classes",
    56: "RAII and dynamic memory in classes, continued",
    57: "Playground and question system", 58: "Building a forward iterator",
    59: "Completing the iterator contract", 60: "Forward iterators for trees",
    61: "Bidirectional iterators", 62: "Inheritance", 63: "The derived object",
    64: "Inclusion polymorphism", 65: "Inclusion polymorphism, continued",
    66: "Introduction to iterators", 67: "Introduction to graphs",
    68: "Graph representations", 69: "Abstraction of traversal",
    70: "Introduction to graph algorithms", 71: "More advanced graph algorithms",
    72: "Introduction to binary search trees (BSTs)", 73: "Building a BST",
    74: "BST find and traversals", 75: "BST remove", 76: "BST rule of three",
    77: "Lambdas and standard algorithms", 78: "Move semantics and the rule of five",
    79: "Smart pointers", 80: "Design patterns: strategy, factory, observer, mediator",
}

ORDER = [n for _, _, _, nums in WEEKS for n in nums]          # course order
POSITION = {n: i + 1 for i, n in enumerate(ORDER)}            # 1-based position
WEEK_OF = {n: w for w, _, _, nums in WEEKS for n in nums}
EXTRAS = 16                                                   # the group that is not a course week


def week_name(w: int) -> str:
    return "Extra" if w == EXTRAS else f"Week {w}"


def slug(n: int) -> str:
    s = re.sub(r"[^a-z0-9]+", "-", TITLES[n].lower().replace("std::", "std-")).strip("-")
    return f"{POSITION[n]:02d}-{s}"


def src_dir(n: int) -> Path:
    return SRC / f"{n:02d}"


def authored(n: int) -> bool:
    return (src_dir(n) / "lesson.md").exists()


# ------------------------------------------------------------ markdown layer

FENCE = re.compile(r"^([ \t]*)(`{3,})([^\n`]*)\n(.*?)^\1\2[ \t]*$", re.S | re.M)

LANG_LABEL = {
    "cpp": "C++", "c++": "C++", "c": "C", "sh": "Shell", "bash": "Shell",
    "zsh": "Shell", "console": "Terminal", "make": "Makefile", "makefile": "Makefile",
    "text": "", "": "", "diff": "Diff", "json": "JSON", "cmake": "CMake",
    "gdb": "Debugger", "lldb": "Debugger", "git": "Git",
}
IO_LABEL = {"input": "Input", "stdin": "Input", "output": "Output", "args": "Arguments"}


class Block:
    def __init__(self, info: str, code: str, start: int, end: int):
        parts = info.strip().split()
        self.lang = parts[0].lower() if parts else ""
        self.flags = set(p.lower() for p in parts[1:])
        self.code = code
        self.start, self.end = start, end


def extract_blocks(text: str):
    """Replace fenced code blocks with @@CBn@@ tokens. Returns (text, blocks)."""
    blocks: list[Block] = []

    def repl(m):
        indent, body = m.group(1), m.group(4)
        if indent:
            body = "\n".join(
                line[len(indent):] if line.startswith(indent) else line.lstrip()
                for line in body.split("\n")
            )
        body = body.rstrip("\n")
        blocks.append(Block(m.group(3), body, m.start(), m.end()))
        return f"\n{indent}@@CB{len(blocks) - 1}@@\n"

    return FENCE.sub(repl, text), blocks


def lexer_for(lang: str):
    try:
        return get_lexer_by_name(lang) if lang else TextLexer()
    except ClassNotFound:
        return TextLexer()


def code_html(code: str, lang: str, bad: bool = False) -> str:
    inner = highlight(code, lexer_for(lang), HtmlFormatter(nowrap=True)).rstrip("\n")
    # Complete programs get a Run button; code that is meant to fail gets one that shows the error.
    run = ""
    if lang in ("cpp", "c++") and (bad or re.search(r"\bint\s+main\s*\(", code)):
        run = f'<button class="run" type="button" data-run>{"See the error" if bad else "Run"}</button>'
    label = LANG_LABEL.get(lang, lang)
    tag = '<span class="code-flag">Won\'t compile</span>' if bad else ""
    return (
        f'<div class="code{" bad" if bad else ""}">'
        f'<div class="code-bar"><span class="code-lang">{html.escape(label)}</span>{tag}'
        f'{run}<button class="copy" type="button" aria-label="Copy code">Copy</button></div>'
        f"<pre><code>{inner}</code></pre></div>"
    )


def io_html(code: str, label: str, kind: str) -> str:
    return (
        f'<div class="io-block io-{kind}"><div class="io-label">{label}</div>'
        f"<pre>{html.escape(code) if code else '<span class=\"empty\">(empty)</span>'}</pre></div>"
    )


def block_html(b: Block) -> str:
    if b.lang in IO_LABEL:
        return io_html(b.code, IO_LABEL[b.lang], "output" if b.lang == "output" else "input")
    return code_html(b.code, b.lang, bad="bad" in b.flags)


def render_md(text: str, blocks: list[Block], toc: bool = False):
    exts = ["tables", "admonition", "attr_list", "sane_lists"]
    cfg = {}
    if toc:
        exts.append("toc")
        cfg["toc"] = {"toc_depth": "2-2"}
    md = markdown.Markdown(extensions=exts, extension_configs=cfg)
    out = md.convert(text)

    def sub(m):
        return block_html(blocks[int(m.group(1))])

    out = re.sub(r"<p>\s*@@CB(\d+)@@\s*</p>", sub, out)
    out = re.sub(r"@@CB(\d+)@@", sub, out)
    out = out.replace("<table>", '<div class="table-wrap"><table>').replace("</table>", "</table></div>")
    return (out, md.toc_tokens) if toc else out


def front_matter(text: str):
    meta = {}
    if text.startswith("---"):
        end = text.find("\n---", 3)
        if end != -1:
            for line in text[3:end].strip().splitlines():
                if ":" in line:
                    k, v = line.split(":", 1)
                    v = v.split(" #")[0].strip()
                    if len(v) >= 2 and v[0] == v[-1] and v[0] in "\"'":
                        v = v[1:-1]
                    meta[k.strip().lower()] = v
            text = text[end + 4:].lstrip("\n")
    return meta, text


# ------------------------------------------------------------------ parsing

SECTIONS = ["problem", "input", "expected output", "example 1", "example 2",
            "constraints", "hint", "solution", "driver"]


class Problem:
    def __init__(self, n: int, k: int):
        self.n, self.k = n, k
        self.path = src_dir(n) / f"p{k}.md"
        self.errors: list[str] = []
        raw = self.path.read_text()
        self.meta, body = front_matter(raw)
        body, self.blocks = extract_blocks(body)
        self.sections: dict[str, str] = {}
        cur = None
        for line in body.split("\n"):
            m = re.match(r"^##\s+(.+?)\s*$", line)
            if m:
                cur = m.group(1).strip().lower()
                self.sections[cur] = ""
            elif cur is not None:
                self.sections[cur] += line + "\n"
        self.title = self.meta.get("title", "")
        self.difficulty = self.meta.get("difficulty", "").lower()
        self.kind = self.meta.get("kind", "").lower()

    def sec_blocks(self, name: str):
        ids = [int(i) for i in re.findall(r"@@CB(\d+)@@", self.sections.get(name, ""))]
        return [self.blocks[i] for i in ids]

    def example(self, i: int):
        """Return dict(args, input, output, why) for example i (1 or 2)."""
        name = f"example {i}"
        text = self.sections.get(name, "")
        ex = {"args": None, "input": None, "output": None}
        for b in self.sec_blocks(name):
            key = "input" if b.lang == "stdin" else b.lang
            if key in ex and ex[key] is None:
                ex[key] = b.code
        ex["why"] = re.sub(r"@@CB\d+@@", "", text).strip()
        return ex

    def solution_code(self):
        for b in self.sec_blocks("solution"):
            if b.lang in ("cpp", "c++"):
                return b.code
        return None

    def driver(self):
        bs = self.sec_blocks("driver")
        return bs[0] if bs else None

    def check_structure(self):
        e = self.errors
        if not self.title:
            e.append("front matter: missing title")
        if self.difficulty not in ("easy", "medium", "hard"):
            e.append("front matter: difficulty must be easy | medium | hard")
        if self.kind not in ("function", "program", "concept"):
            e.append("front matter: kind must be function | program | concept")
        for s in SECTIONS[:-1]:
            if not self.sections.get(s, "").strip():
                e.append(f"missing or empty section: ## {s.title()}")
        for i in (1, 2):
            ex = self.example(i)
            if ex["output"] is None:
                e.append(f"example {i}: needs an ```output block")
            if ex["input"] is None and ex["args"] is None:
                e.append(f"example {i}: needs an ```input (or ```args) block")
            if len(ex["why"]) < 15:
                e.append(f"example {i}: add a sentence explaining why the output is right")
        if not re.search(r"^\s*[-*] ", self.sections.get("constraints", ""), re.M):
            e.append("constraints: must be a bullet list")
        if self.kind in ("function", "program") and not self.solution_code():
            e.append("solution: needs a ```cpp block with the complete code")
        d = self.driver()
        if self.kind == "function" and (d is None or d.lang not in ("cpp", "c++")):
            e.append("driver: function problems need a ## Driver section with a ```cpp main()")
        if self.kind == "program" and d is not None:
            e.append("driver: program problems must not have a ## Driver (examples run via stdin)")
        if self.kind == "concept" and d is not None and d.lang not in ("sh", "bash"):
            e.append("driver: concept problems may only use a ```sh driver")
        return not e


# --------------------------------------------------------------- verification

CXX = ["clang++", "-std=c++20", "-pedantic-errors", "-Wall", "-Wextra", "-Werror"]
RUN_ENV = {**os.environ, "MallocNanoZone": "0", "LC_ALL": "C", "TZ": "UTC"}


def norm(s: str) -> str:
    lines = [ln.rstrip() for ln in s.replace("\r\n", "\n").split("\n")]
    while lines and not lines[0]:
        lines.pop(0)
    while lines and not lines[-1]:
        lines.pop()
    return "\n".join(lines)


def clip(s: str, n: int = 2500) -> str:
    s = s.strip()
    return s if len(s) <= n else s[:n] + "\n... (truncated)"


def diff_msg(label: str, want: str, got: str) -> str:
    return f"{label}: output mismatch\n--- page says ---\n{want}\n--- program printed ---\n{got}\n---"


def run_cpp(code: str, runs, sanitize=True, leaks=True, strict=True):
    """Compile `code`, run it once per (argv, stdin) in runs.

    Returns (outputs, error). error is None on success.
    """
    with tempfile.TemporaryDirectory(prefix="cs128v_") as d:
        src = Path(d) / "main.cc"
        src.write_text(code + "\n")
        exe = Path(d) / "main"
        flags = CXX if strict else CXX[:3]
        cmd = flags + ["-g", str(src), "-o", str(exe)]
        if sanitize:
            cmd += ["-fsanitize=address,undefined", "-fno-sanitize-recover=undefined"]
        try:
            r = subprocess.run(cmd, capture_output=True, text=True, timeout=180)
        except subprocess.TimeoutExpired:
            return None, "compile timed out"
        if r.returncode:
            return None, "does not compile:\n" + clip(r.stderr.replace(str(src), "main.cc"))
        outs = []
        for argv, stdin in runs:
            try:
                r = subprocess.run([str(exe)] + argv, input=stdin, capture_output=True,
                                   text=True, timeout=30, cwd=d, env=RUN_ENV)
            except subprocess.TimeoutExpired:
                return None, "program timed out (30s) -- infinite loop or waiting on input?"
            if r.returncode != 0:
                return None, f"program exited with code {r.returncode}:\n" + clip(r.stderr[-2500:])
            outs.append(r.stdout)
        if leaks:
            exe2 = Path(d) / "plain"
            r = subprocess.run(CXX[:3] + ["-g", str(src), "-o", str(exe2)],
                               capture_output=True, text=True, timeout=180)
            if r.returncode == 0:
                for argv, stdin in runs:
                    try:
                        r = subprocess.run(["leaks", "--atExit", "--", str(exe2)] + argv,
                                           input=stdin, capture_output=True, text=True,
                                           timeout=60, cwd=d, env=RUN_ENV)
                    except (subprocess.TimeoutExpired, FileNotFoundError):
                        continue
                    m = re.search(r"(\d+) leaks? for (\d+) total leaked bytes", r.stdout + r.stderr)
                    if m and int(m.group(1)) > 0:
                        detail = "\n".join(
                            ln for ln in (r.stdout + r.stderr).splitlines()
                            if "LEAK" in ln or "leak" in ln)[:1200]
                        return None, f"memory leak: {m.group(0)}\n{detail}"
        return outs, None


def verify_problem(p: Problem) -> list[str]:
    if not p.check_structure():
        return [f"p{p.k}: {m}" for m in p.errors]
    errs = []
    ex = [p.example(1), p.example(2)]
    leaks = p.meta.get("leakcheck", "").lower() != "skip"
    if p.kind == "program":
        runs = []
        for e in ex:
            argv = shlex.split(e["args"]) if e["args"] else []
            runs.append((argv, (e["input"] or "") + "\n"))
        outs, err = run_cpp(p.solution_code(), runs, leaks=leaks)
        if err:
            return [f"p{p.k}: solution {err}"]
        for i, (e, got) in enumerate(zip(ex, outs), 1):
            if norm(e["output"]) != norm(got):
                errs.append(f"p{p.k}: " + diff_msg(f"example {i}", norm(e["output"]), norm(got)))
    elif p.kind == "function":
        code = p.solution_code() + "\n\n// ---------------- driver ----------------\n" + p.driver().code
        outs, err = run_cpp(code, [([], "")], leaks=leaks)
        if err:
            return [f"p{p.k}: solution + driver {err}"]
        errs += compare_split(p, ex, outs[0])
    elif p.kind == "concept" and p.driver() is not None:
        with tempfile.TemporaryDirectory(prefix="cs128v_") as d:
            env = {**RUN_ENV, "HOME": d, "GIT_CONFIG_GLOBAL": "/dev/null",
                   "GIT_CONFIG_NOSYSTEM": "1", "GIT_AUTHOR_NAME": "Student",
                   "GIT_AUTHOR_EMAIL": "student@example.com",
                   "GIT_COMMITTER_NAME": "Student",
                   "GIT_COMMITTER_EMAIL": "student@example.com",
                   "GIT_AUTHOR_DATE": "2026-01-20T12:00:00Z",
                   "GIT_COMMITTER_DATE": "2026-01-20T12:00:00Z"}
            (Path(d) / "driver.sh").write_text(p.driver().code + "\n")
            try:
                r = subprocess.run(["bash", "driver.sh"], capture_output=True, text=True,
                                   timeout=60, cwd=d, env=env)
            except subprocess.TimeoutExpired:
                return [f"p{p.k}: shell driver timed out"]
            if r.returncode != 0:
                return [f"p{p.k}: shell driver exited {r.returncode}:\n{clip(r.stderr)}"]
            errs += compare_split(p, ex, r.stdout)
    return errs


def compare_split(p: Problem, ex, out: str) -> list[str]:
    parts = re.split(r"^===[ \t]*$", out, flags=re.M)
    if len(parts) != 2:
        return [f"p{p.k}: driver must print example 1's output, a line with exactly ===, "
                f"then example 2's output (found {len(parts) - 1} separator lines)"]
    errs = []
    for i, (e, got) in enumerate(zip(ex, parts), 1):
        if norm(e["output"]) != norm(got):
            errs.append(f"p{p.k}: " + diff_msg(f"example {i}", norm(e["output"]), norm(got)))
    return errs


def verify_tutorial(n: int):
    """Check lesson.md. Returns (errors, stats)."""
    path = src_dir(n) / "lesson.md"
    raw = path.read_text()
    meta, body = front_matter(raw)
    errs = []
    if len(meta.get("summary", "")) < 20:
        errs.append("lesson.md: front matter needs a one-sentence summary")
    _, blocks = extract_blocks(body)
    prose = FENCE.sub("", body)
    words = len(re.findall(r"\b[\w'’-]+\b", prose))
    if words < 900:
        errs.append(f"lesson.md: tutorial is only {words} words of prose; aim for 1,200-2,400")
    if len(re.findall(r"^## ", prose, re.M)) < 4:
        errs.append("lesson.md: needs at least four ## sections")
    if re.search(r"^# ", prose, re.M):
        errs.append("lesson.md: do not use a top-level # heading (the page adds the title)")
    if not re.search(r"^## Recap\s*$", prose, re.M):
        errs.append("lesson.md: must end with a '## Recap' section")

    jobs = []
    for i, b in enumerate(blocks):
        if b.lang not in ("cpp", "c++") or b.flags & {"bad", "nocheck"}:
            continue
        if not re.search(r"\bint\s+main\s*\(", b.code):
            continue
        stdin, expect, j = "", None, i + 1
        while j < len(blocks) and not body[blocks[j - 1].end:blocks[j].start].strip():
            if blocks[j].lang in ("input", "stdin"):
                stdin = blocks[j].code + "\n"
            elif blocks[j].lang == "output":
                expect = blocks[j].code
                break
            else:
                break
            j += 1
        jobs.append((i, b, stdin, expect))

    def check(job):
        i, b, stdin, expect = job
        first = b.code.strip().splitlines()[0][:60]
        if expect is None:
            r = subprocess.run(CXX[:3] + ["-fsyntax-only", "-x", "c++", "-"], input=b.code,
                               capture_output=True, text=True, timeout=120)
            if r.returncode:
                return (f"lesson.md: code block #{i + 1} (starts `{first}`) does not compile "
                        f"(tag it ```cpp bad if that is intentional):\n{clip(r.stderr, 1200)}")
            return None
        outs, err = run_cpp(b.code, [([], stdin)], sanitize=False, leaks=False, strict=False)
        if err:
            return f"lesson.md: code block #{i + 1} (starts `{first}`) {err}"
        if norm(outs[0]) != norm(expect):
            return "lesson.md: " + diff_msg(f"code block #{i + 1} (starts `{first}`)",
                                           norm(expect), norm(outs[0]))
        return None

    with ThreadPoolExecutor(max_workers=4) as pool:
        errs += [e for e in pool.map(check, jobs) if e]
    stats = {"words": words, "programs": len(jobs),
             "ran": sum(1 for j in jobs if j[3] is not None)}
    return errs, stats


def verify_lesson(n: int):
    d = src_dir(n)
    if not (d / "lesson.md").exists():
        return [f"{d}/lesson.md does not exist"], {}
    errs, stats = verify_tutorial(n)
    probs = []
    for k in range(1, 5):
        if not (d / f"p{k}.md").exists():
            errs.append(f"p{k}.md does not exist (each lesson needs p1.md .. p4.md)")
        else:
            probs.append(Problem(n, k))
    with ThreadPoolExecutor(max_workers=4) as pool:
        for e in pool.map(verify_problem, probs):
            errs += e
    stats["problems"] = len(probs)
    stats["auto"] = sum(1 for p in probs if p.kind != "concept" or p.driver() is not None)
    return errs, stats


# ------------------------------------------------------------------------ cli

def main(argv):
    if argv and argv[0] == "verify":
        nums = [int(a) for a in argv[1:]] or [n for n in ORDER if authored(n)]
        failed = 0
        totals = {"problems": 0, "auto": 0, "programs": 0, "ran": 0, "words": 0}

        def one(n):
            try:
                return n, verify_lesson(n)
            except Exception as ex:  # malformed source should fail loudly, not crash the run
                return n, ([f"verifier crashed: {type(ex).__name__}: {ex}"], {})

        with ThreadPoolExecutor(max_workers=3 if len(nums) > 1 else 1) as pool:
            for n, (errs, stats) in pool.map(one, nums):
                for k in totals:
                    totals[k] += stats.get(k, 0)
                if errs:
                    failed += 1
                    print(f"\nFAIL  lesson {n:02d}  {TITLES[n]}")
                    for e in errs:
                        print("  - " + e.replace("\n", "\n    "))
                else:
                    print(f"PASS  lesson {n:02d}  {TITLES[n]}  "
                          f"({stats['words']} words; {stats['auto']}/{stats['problems']} problems "
                          f"machine-checked; {stats['programs']} tutorial programs compiled, "
                          f"{stats['ran']} run against stated output)")
                sys.stdout.flush()
        print(f"\n{len(nums) - failed}/{len(nums)} lessons pass. "
              f"{totals['auto']}/{totals['problems']} problems machine-checked; "
              f"{totals['programs']} tutorial programs compiled ({totals['ran']} output-checked).")
        return 1 if failed else 0
    import pages
    built = pages.build_all()
    print(f"built {len(built)} lessons -> {ROOT / 'index.html'}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
