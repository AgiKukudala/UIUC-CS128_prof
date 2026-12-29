"""Render the site: lesson pages, index, review, playground, and the question data."""
from __future__ import annotations

import html
import json
import re

import build as B
import exams
import fall
import mcq
import mps
import practice
import objectives
import quiz

ROOT = B.ROOT
ASSETS = ROOT / "assets"
BANK = ASSETS / "bank"
OUT = ROOT / "lessons"


def esc(s):
    return html.escape(s, quote=True)


def title_html(t):
    return re.sub(r"(std::\w+)", r"<code>\1</code>", esc(t))


def md(text):
    body, blocks = B.extract_blocks(text.strip("\n"))
    return B.render_md(body, blocks)


def inline(text):
    out = md(text)
    m = re.fullmatch(r"<p>(.*)</p>", out.strip(), re.S)
    return m.group(1) if m else out


def option(text):
    t = text.strip("\n")
    if "\n" in t:
        return f"<pre>{esc(t)}</pre>"
    return inline(t)


def code_lines(code, lang, numbered):
    """Highlighted code; each line is a span so CSS can number the lines."""
    inner = B.highlight(code, B.lexer_for(lang), B.HtmlFormatter(nowrap=True)).rstrip("\n")
    inner = inner.replace("____", '<span class="blank">____</span>')
    if numbered:
        inner = "\n".join(f'<span class="ln">{ln}</span>' for ln in inner.split("\n"))
    return f'<pre class="qcode{" numbered" if numbered else ""}"><code>{inner}</code></pre>'


def js(obj):
    return json.dumps(obj, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")


# ------------------------------------------------------------ question data

def exercise_data(q):
    """The JSON the page needs for one coding exercise."""
    file = q["save_as"].lower() if q["kind"] == "files" else "main.cpp"
    lang = "cpp" if re.search(r"\.(cpp|cc|hpp|h)$", file) else "make" if file.startswith("makefile") else "sh"
    return {
        "title": q["title"], "kind": q["kind"], "lang": lang, "prompt": md(q["prompt"]),
        "given": code_lines(q["given"], lang, False) if q.get("given") else "",
        "starter": q["starter"].strip("\n") + "\n", "solution": q["solution"].strip("\n") + "\n" if "solution" in q else "",
        "hint": md(q["hint"]), "takeaway": inline(q["takeaway"]), "saveAs": q.get("save_as", ""),
        "tests": [{"run": t.get("run", "").strip("\n"), "stdin": t.get("stdin", ""),
                   "args": t.get("args", []), "expect": t["expect"].strip("\n")} for t in q["tests"]],
    }


def question_data(data, sec_ids):
    """The JSON the page needs for a file's questions."""
    items = {}
    for kind in ("mcq", "type"):
        for q in data[kind]:
            lang = q.get("lang", "cpp")
            words = q["ask"] + " ".join(o[0] for o in ([q["right"]] if "right" in q else []) + q.get("wrong", []))
            it = {"k": kind, "ask": md(q["ask"])}
            if q.get("code"):
                it["code"] = code_lines(q["code"], lang, bool(re.search(r"\blines? \d", words, re.I)))
                if lang == "cpp" and q.get("verify", "none") not in ("none",):
                    ans = quiz.plain(q["right"][0]) if kind == "mcq" else quiz.plain(q["answers"][0])
                    it["run"] = q["code"].replace(quiz.BLANK, ans) if q["verify"] == "fill" else q["code"]
                    if q.get("stdin"):
                        it["stdin"] = q["stdin"]
            if q.get("after"):
                it["sec"] = q["after"]
                it["at"] = sec_ids[q["after"]]
            if kind == "mcq":
                it["opts"] = [{"h": option(o[0]), "why": inline(o[1]), **({"ok": 1} if i == 0 else {})}
                              for i, o in enumerate([q["right"], *q["wrong"]])]
            else:
                it["answers"] = [quiz.plain(a) for a in q["answers"]]
                it["why"] = inline(q["why"])
                it["free"] = q.get("verify") == "output"
            items[q["id"]] = it
    return items


def bank_for(n, data, sec_ids):
    """The JSON the page needs for one lesson's questions and exercises."""
    items = question_data(data, sec_ids)
    code = {q["id"]: exercise_data(q) for q in data["code"]}
    return {"n": n, "title": B.TITLES[n], "slug": B.slug(n), "items": items, "code": code}


# ------------------------------------------------------------------- frame

SITE = "https://agikukudala.github.io/UIUC-CS128_prof/"        # the web version, for search engines
REPO = "https://github.com/AgiKukudala/UIUC-CS128_prof"


def plain_text(s):
    """Markdown or HTML -> one line of plain text, for page descriptions."""
    s = re.sub(r"<[^>]+>", "", inline(s))
    return re.sub(r"\s+", " ", html.unescape(s)).strip()


def clip(s, n=158):
    return s if len(s) <= n else s[:n - 1].rsplit(" ", 1)[0].rstrip(",;:") + "…"


def head(title, base, desc="", path="", index=True):
    url = SITE + path
    tags = [f'<meta name="description" content="{esc(clip(desc))}">'] if desc else []
    if index:
        tags += [f'<link rel="canonical" href="{url}">', '<meta property="og:type" content="website">',
                 f'<meta property="og:title" content="{esc(title)}">', f'<meta property="og:url" content="{url}">',
                 f'<meta property="og:image" content="{SITE}docs/question.png">', '<meta name="twitter:card" content="summary_large_image">']
        tags += [f'<meta property="og:description" content="{esc(clip(desc))}">'] if desc else []
    else:
        tags.append('<meta name="robots" content="noindex">')
    extra = "\n".join(tags)
    return f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="cs128-token" content="__CS128_TOKEN__">
<title>{esc(title)}</title>
{extra}
<script>try{{var r=document.documentElement,g=function(k){{return localStorage.getItem('cs128v2:'+k)}},t=g('theme')||(matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light');r.dataset.theme=t;r.dataset.look=g(t)||''}}catch(e){{}}</script>
<link rel="stylesheet" href="{base}assets/site.css">
</head>
"""


def topbar(base, here):
    def link(href, label, key, extra=""):
        cur = ' aria-current="page"' if key == here else ""
        return f'<a href="{base}{href}"{cur}>{label}{extra}</a>'
    in_tests = ' class="here"' if here in ("tests", "quiz", "fall") else ""
    return f"""<header class="topbar">
  <a class="brand" href="{base}index.html"><strong>CS 128</strong><span>Study site</span></a>
  <nav aria-label="Site">
    {link("index.html", "Lessons", "index")}
    {link("review.html", "Review", "review", '<span class="badge" data-due hidden></span>')}
    {link(mcq.PAGE, "Unlimited MCQ", "mcq")}
    {link("objectives.html", "Objectives", "objectives")}
    {link("playground.html", "Playground", "playground")}
    {link("proficiency-exam.html", "Prof exam", "exam")}
    <details class="drop" data-drop><summary{in_tests}>Tests</summary><div>
      {link("practice-tests.html", "Practice tests", "tests")}
      {link("quiz-practice.html", "Quiz practice", "quiz")}
      {link(fall.PAGE, "Fall 2026 MPs", "fall")}
    </div></details>
    {link("machine-problems.html", "MPs", "mps")}
  </nav>
  <div class="tools">
    <span class="compiler" data-compiler><i></i><span>Compiler</span></span>
    <button class="colors" type="button" data-colors aria-label="Choose the site's colors" title="Colors" hidden><i aria-hidden="true"></i></button>
    <button class="theme" type="button" data-theme-toggle aria-label="Switch between light and dark mode"><i aria-hidden="true"></i></button>
  </div>
</header>
<div class="offline" data-offline hidden></div>
"""


def scripts(base, *more):
    names = ["manifest.js", "core.js", "quiz.js", "editor.js", "code.js", *more]
    return "\n".join(f'<script src="{base}assets/{s}"></script>' for s in names)


# ----------------------------------------------------------------- lessons

def split_tutorial(n, data):
    """Render the tutorial with a marker after each section that has questions."""
    meta, body = B.front_matter((B.src_dir(n) / "lesson.md").read_text())
    body, blocks = B.extract_blocks(body)
    at = {}
    for kind in ("mcq", "type", "code"):
        for q in data[kind]:
            if q.get("after"):
                at.setdefault(q["after"], []).append((kind, q["id"]))
    lines, out, cur, order = body.split("\n"), [], None, []

    def flush():
        if cur in at:
            order.append(cur)
            out.extend(["", f"@@SPOT{len(order) - 1}@@", ""])

    for ln in lines:
        m = re.match(r"^(#{2,3})\s+(.+?)\s*$", ln)
        if m:
            flush()
            cur = m.group(2)
        out.append(ln)
    flush()
    page, toc = B.render_md("\n".join(out), blocks, toc=True)
    ids = [m.group(1) for m in re.finditer(r'<h[23] id="([^"]+)"', page)]
    heads = [t for _, t in quiz.headings(n)]
    if len(ids) != len(heads):
        raise ValueError(f"lesson {n}: {len(ids)} rendered headings, {len(heads)} in the source")
    sec_ids = dict(zip(heads, ids))

    def spot(m):
        items = at[order[int(m.group(1))]]
        qs = [f"{n:02d}.{i}" for k, i in items if k != "code"]
        html_out = f'<section class="deck" data-deck="{" ".join(qs)}" aria-label="Check yourself"></section>' if qs else ""
        for k, i in items:
            if k == "code":
                html_out += f'<section class="exercise" id="ex-{i}" data-exercise="{n:02d}.{i}" aria-label="Exercise"></section>'
        return html_out

    page = re.sub(r"<p>\s*@@SPOT(\d+)@@\s*</p>", spot, page)
    if "@@SPOT" in page:
        raise ValueError(f"lesson {n}: a question marker was not replaced")
    return meta, page, toc, sec_ids, at


def render_problem(p):
    def sec(name):
        return B.render_md(p.sections.get(name, ""), p.blocks)
    key = f"{p.n:02d}-{p.k}"
    examples = ""
    for i in (1, 2):
        ex = p.example(i)
        ins = ""
        if ex["args"] is not None:
            ins += B.io_html(ex["args"], "Arguments", "input")
        if ex["input"] is not None:
            ins += B.io_html(ex["input"], "Input", "input")
        examples += (f'<div class="example"><h4>Example {i}</h4><div class="example-io"><div>{ins}</div>'
                     f'<div>{B.io_html(ex["output"] or "", "Output", "output")}</div></div>'
                     f'<div class="why">{B.render_md(ex["why"], p.blocks)}</div></div>')
    solution = re.sub(r"\n{3,}", "\n\n", p.sections.get("solution", ""))
    if p.kind == "concept":
        tools = '<p class="muted">Work this one out by hand or in a terminal, then compare with the solution.</p>'
    else:
        tools = (f'<div class="vs" data-vs="{key}"><button class="primary" type="button" data-vs-open>Open in VS Code</button>'
                 f'<button type="button" data-vs-check>Check my file</button><p class="muted" data-vs-note></p>'
                 f'<div data-vs-result></div></div>')
    return f"""
<article class="problem" id="problem-{p.k}" data-key="{key}">
  <header><p class="eyebrow">Problem {p.k} <span class="pill {p.difficulty}">{p.difficulty.title()}</span></p>
    <h3>{esc(p.title)}</h3>
    <label class="solved"><input type="checkbox" data-solved="{key}"><span>Solved</span></label></header>
  <div class="prose">{sec("problem")}</div>
  <div class="io-spec"><section><h4>Input</h4><div class="prose">{sec("input")}</div></section>
    <section><h4>Expected output</h4><div class="prose">{sec("expected output")}</div></section></div>
  {examples}
  <h4>Constraints</h4><div class="prose">{sec("constraints")}</div>
  {tools}
  <details><summary>Hint</summary><div class="prose">{sec("hint")}</div></details>
  <details><summary>Solution</summary><div class="prose">{B.render_md(solution, p.blocks)}</div></details>
</article>"""


def build_lesson(n, built):
    data = quiz.load(n)
    meta, tutorial, toc, sec_ids, at = split_tutorial(n, data)
    BANK.mkdir(parents=True, exist_ok=True)
    (BANK / f"{n:02d}.js").write_text(f'CS128.addBank("{n:02d}",{js(bank_for(n, data, sec_ids))});\n')
    probs = [B.Problem(n, k) for k in range(1, 5)]
    pos, idx = B.POSITION[n], built.index(n)
    prev_n = built[idx - 1] if idx else None
    next_n = built[idx + 1] if idx + 1 < len(built) else None

    # contents: each section carries the ids of its questions, for the progress marks
    under, main = {}, None
    for lvl, text in quiz.headings(n):
        if lvl == 2:
            main = text
            under[main] = []
        under[main] += [f"{'c' if k == 'code' else 'q'}:{n:02d}.{i}" for k, i in at.get(text, [])]
    keys = list(under)
    toc_items = "".join(f'<li><a href="#{t["id"]}" data-marks="{" ".join(under[keys[i]])}"><span>{t["name"]}</span></a></li>'
                        for i, t in enumerate(toc))
    recall = [q["id"] for q in data["mcq"] if q.get("recall")] + [q["id"] for q in data["type"] if q.get("recall")]
    prob_items = "".join(f'<li><a href="#problem-{p.k}" data-pmark="{n:02d}-{p.k}"><span>{esc(p.title)}</span></a></li>' for p in probs)

    def pager(m, label, cls):
        return (f'<a class="{cls}" href="{B.slug(m)}.html"><span>{label}</span><strong>{title_html(B.TITLES[m])}</strong></a>'
                if m else "<span></span>")
    concept = sum(p.kind == "concept" for p in probs)
    where = ("These four need no editor: work them out by hand or in a terminal." if concept == 4 else
             "Do these in VS Code. <strong>Open in VS Code</strong> creates the file with the starting code and both "
             "examples, and <strong>Check my file</strong> compiles what you saved and compares the output.")
    on_web = "" if concept == 4 else (' data-web="Write each answer on the page, then check it against both examples. '
                                      'You can also work in VS Code if you set the site up on your computer."')
    page = head(f"{B.TITLES[n]}: C++ lesson and practice | CS 128 UIUC", "../", plain_text(meta.get("summary", "")), f"lessons/{B.slug(n)}.html") + f"""<body class="lesson" data-lesson="{n:02d}">
{topbar("../", "lesson")}
<div class="layout">
  <aside class="toc" aria-label="On this page">
    <p class="tag">Reading</p><ol>{toc_items}</ol>
    <p class="tag">Then</p><ol><li><a href="#drill" data-marks="{" ".join(f"q:{n:02d}.{i}" for i in recall)}"><span>Drill</span></a></li></ol>
    <p class="tag" data-web="Four problems">In VS Code</p><ol>{prob_items}</ol>
  </aside>
  <main>
    <header class="lesson-head">
      <p class="eyebrow">{B.week_name(B.WEEK_OF[n])}, lesson {pos} of {len(B.ORDER)}</p>
      <h1>{title_html(B.TITLES[n])}</h1>
      <p class="lede">{inline(meta.get("summary", ""))}</p>
    </header>
    <section class="warmup" data-warmup hidden></section>
    <article class="prose tutorial">
{tutorial}
    </article>
    <section class="drill-section" id="drill">
      <h2>Drill</h2>
      <p>New questions on what you just read, plus anything you missed on the way and a few from earlier lessons. Misses come back at the end.</p>
      <div data-drill="{" ".join(f"{n:02d}.{i}" for i in recall)}"></div>
    </section>
    <section class="problems" id="problems">
      <h2>Four problems</h2>
      <p{on_web}>{where}</p>
      {"".join(render_problem(p) for p in probs)}
    </section>
    <nav class="pager" aria-label="Previous and next lesson">{pager(prev_n, "Previous", "prev")}{pager(next_n, "Next lesson", "next")}</nav>
  </main>
</div>
{scripts("../", f"bank/{n:02d}.js", "lesson.js")}
</body>
</html>
"""
    (OUT / f"{B.slug(n)}.html").write_text(page)
    return {"n": f"{n:02d}", "pos": pos, "week": B.WEEK_OF[n], "title": B.TITLES[n], "slug": B.slug(n),
            "summary": inline(meta.get("summary", "")),
            "q": [q["id"] for k in ("mcq", "type") for q in data[k]],
            "c": [q["id"] for q in data["code"]]}, probs, data


# ------------------------------------------------------------- VS Code files

NEEDS = {"std::string": "string", "std::vector": "vector", "std::map": "map", "std::set": "set",
         "std::pair": "utility", "std::cout": "iostream", "std::ostream": "iostream", "std::istream": "iostream",
         "std::stringstream": "sstream", "std::istringstream": "sstream", "std::ostringstream": "sstream",
         "std::function": "functional", "std::size_t": "cstddef", "std::queue": "queue", "std::stack": "stack",
         "std::ifstream": "fstream", "std::ofstream": "fstream", "std::invalid_argument": "stdexcept",
         "std::runtime_error": "stdexcept", "std::out_of_range": "stdexcept", "std::unordered_map": "unordered_map",
         "std::list": "list", "std::optional": "optional", "assert(": "cassert", "std::ptrdiff_t": "cstddef",
         "std::forward_iterator_tag": "iterator", "std::bidirectional_iterator_tag": "iterator", "std::size(": "iterator",
         "std::setprecision": "iomanip", "std::exception": "exception", "std::array": "array"}
PROTO = re.compile(r"^((?:template\s*<[^\n]*>\n)?(?!return\b|using\b|typedef\b)(?:[A-Za-z_][\w:<>,*&\s]*?\b)?(?:operator\s*\S+?|(?:\w+::)?~?\w+)\s*"
                   r"\([^;{}]*\)(?:\s*const)?)\s*;[^\n]*$", re.M)


CLASS = re.compile(r"^(?:template[^\n]*\n)?(?:class|struct)\s+(\w+)[^;{]*\{", re.M)


def at_file_scope(code):
    """For each line: is it outside every brace?"""
    out, depth = [], 0
    for line in code.split("\n"):
        out.append(depth == 0)
        depth += line.count("{") - line.count("}")
    return out


def make_stub(blocks):
    """Classes first; each prototype to write becomes an empty function (or Class::Method)."""
    blocks = sorted(blocks, key=lambda b: not CLASS.search(b))
    text = "\n\n".join(blocks)
    squeeze = lambda c: re.sub(r"\s+", " ", re.sub(r"//[^\n]*", "", c)).strip()
    classes = {}
    for m in CLASS.finditer(text):
        depth, i = 0, m.end() - 1
        while i < len(text):
            depth += (text[i] == "{") - (text[i] == "}")
            i += 1
            if depth == 0:
                break
        classes[m.group(1)] = (squeeze(text[m.end():i]), m.group(0).startswith("template"))
    outside = at_file_scope(text)

    def body(m):
        if not outside[text[:m.start()].count("\n")]:
            return m.group(0)
        proto = m.group(1)
        if re.search(r"\w::~?\w+\s*\(", proto):          # Class::Member written as a prototype: give it a body
            return proto + " {\n  // your code here\n}"
        name = re.search(r"(operator\s*\S+?|~?\w+)\s*\(", proto).group(1)
        for cls, (inside, templ) in classes.items():
            if squeeze(proto) + ";" in inside:           # it is a member that the class already declares
                if templ:
                    return f"// Write {cls}<T>::{name} here, or inside the class."
                at = proto.index(name)
                return f"{proto[:at]}{cls}::{proto[at:]} {{\n  // your code here\n}}"
        if re.search(r"^[^\n;]*\b" + re.escape(name) + r"\s*\([^;{}]*\)[^;{}]*\{", text, re.M):
            return ""                                    # a version to repair is already shown
        return proto + " {\n  // your code here\n}"
    done = re.sub(r"\n{3,}", "\n\n", PROTO.sub(body, text)).strip("\n")
    # a type the student has to define: leave a place for it, so the rest of the file makes sense
    protos = " ".join(m.group(1) for m in PROTO.finditer(text))
    names = [w for w in dict.fromkeys(re.findall(r"(?<![:\w])([A-Z][a-z]\w*)\b(?!\s*\()", protos))
             if not re.search(r"\b(?:struct|class|enum|using|typename)\s+(?:class\s+)?" + w + r"\b", text)]
    return "".join(f"struct {w} {{\n  // your members here\n}};\n\n" for w in names) + done


def without_repeats(driver, stub):
    """Drop helpers from the driver that the problem already shows (and the stub already has)."""
    chunks, cur, depth = [], [], 0
    for line in driver.split("\n"):
        cur.append(line)
        depth += line.count("{") - line.count("}")
        if depth == 0 and not line.strip():
            chunks.append(cur); cur = []
    chunks.append(cur)
    keep = [c for c in chunks if "\n".join(c).strip() not in stub or not "\n".join(c).strip()]
    return "\n".join("\n".join(c) for c in keep)


def includes(code):
    return re.findall(r"^\s*#include\s*[<\"][^>\"]+[>\"]", code, re.M)


def starter_file(p):
    """The .cpp file "Open in VS Code" creates."""
    shown = iter(p.sec_blocks("problem"))
    def block(_):
        b = next(shown)                                  # code goes below the comment; short output stays in it
        return "" if b.lang in ("cpp", "c++") or b.code.count("\n") > 14 else "\n" + b.code.strip("\n") + "\n"
    text = re.sub(r"@@CB\d+@@", block, p.sections["problem"]).strip()
    text = re.sub(r"\n{3,}", "\n\n", text)
    note = [f"// {B.TITLES[p.n]}, problem {p.k}: {p.title}", "//"]
    for para in re.sub(r"[`*]{1,2}", "", text).split("\n"):
        while len(para) > 94:
            cut = para.rfind(" ", 0, 94)
            cut = cut if cut > 40 else 94
            note.append("// " + para[:cut])
            para = para[cut:].lstrip()
        note.append(("// " + para).rstrip())
    blocks = [b.code for b in p.sec_blocks("problem") if b.lang in ("cpp", "c++")]
    own = p.path.with_suffix(".starter.cpp")
    if own.exists():                                     # written by hand where the generator falls short
        stub = own.read_text().strip("\n")
    else:
        stub = make_stub([b for b in blocks if "main(" not in b])
    if p.kind == "program":
        starter = next((b for b in blocks if "main(" in b), None) or \
            "#include <iostream>\n\nint main() {\n  // your code here\n\n  return 0;\n}"
        ex = []
        for i in (1, 2):
            e = p.example(i)
            ex.append(f"// Example {i}")
            for name, key in (("arguments", "args"), ("input", "input"), ("output", "output")):
                if e[key] is not None:
                    ex += [f"//   {name}:"] + [f"//     {ln}".rstrip() for ln in e[key].split("\n")]
        return "\n".join(note + ["//"] + ex + ["", starter, ""])
    drv = without_repeats(p.driver().code, stub)
    inc = list(dict.fromkeys(includes(stub) + includes(drv)))
    whole = stub + drv
    inc += [f"#include <{h}>" for h in sorted({h for k, h in NEEDS.items() if k in whole}) if f"#include <{h}>" not in inc]
    strip = lambda c: re.sub(r"^\s*#include[^\n]*\n?", "", c, flags=re.M).strip("\n")
    want = ["// Expected output:"] + [f"//   {ln}".rstrip() for ln in
                                      (p.example(1)["output"] + "\n===\n" + p.example(2)["output"]).split("\n")]
    return "\n".join(note + ["", *sorted(set(inc)), "", strip(stub), "",
                             "// ---------- Runs both examples. You do not need to change anything below. ----------",
                             "", strip(drv), "", *want, ""])


def problem_data(probs):
    out = {}
    for p in probs:
        if p.kind == "concept":
            continue
        ex = [p.example(1), p.example(2)]
        out[f"{p.n:02d}-{p.k}"] = {
            "kind": p.kind, "dir": B.slug(p.n),
            "file": f"p{p.k}-" + re.sub(r"[^a-z0-9]+", "-", p.title.lower()).strip("-") + ".cpp",
            "starter": starter_file(p),
            "examples": [{"args": e["args"] or "", "stdin": e["input"] if p.kind == "program" else "",
                          "expect": e["output"] or ""} for e in ex]}
    return out


# ------------------------------------------------------------- other pages

INDEX_DESC = ("Free, unofficial CS 128 study site for UIUC students: interactive C++ lessons, over 1,000 practice "
              "questions with explanations, and a proficiency exam guide.")
SAMPLES = [(25, "retarget"), (27, "rebind-trap"), (47, "what-is-shared"), (49, "template-by-value"),
           (64, "r-const-mismatch"), (73, "discarded-result")]


def sample_question(n, qid, number):
    """A question as plain HTML with its answer folded away, so it works without scripts."""
    q = next(q for q in quiz.load(n)["mcq"] if q["id"] == qid)
    opts = sorted([q["right"]] + q["wrong"], key=lambda o: o[0])
    items = "".join(f"<li>{option(o[0])}</li>" for o in opts)
    why = "".join(f"<li>{inline(o[0])}: {inline(o[1])}</li>" for o in q["wrong"])
    code = B.code_html(q["code"], q.get("lang", "cpp"))
    return (f'<section class="sample"><p class="eyebrow">Question {number}, from <a href="lessons/{B.slug(n)}.html">{title_html(B.TITLES[n])}</a></p>'
            f'<p><strong>{inline(q["ask"])}</strong></p>{code}<ul class="options">{items}</ul>'
            f'<details><summary>Answer</summary><p><strong>{inline(q["right"][0])}</strong> {inline(q["right"][1])}</p><ul>{why}</ul></details></section>')


def build_exam():
    text = (B.SRC / "proficiency-exam.md").read_text()
    text = re.sub(r"\(lesson:(\d+)\)", lambda m: f"(lessons/{B.slug(int(m.group(1)))}.html)", text)
    lede, rest = text.split("\n\n", 1)
    body = B.render_md(rest, []).replace("<p>@@SAMPLES@@</p>", "\n".join(sample_question(n, i, k) for k, (n, i) in enumerate(SAMPLES, 1)))
    if "@@" in body or "lesson:" in body:
        raise ValueError("proficiency-exam.md: a marker was not replaced")
    (ROOT / "proficiency-exam.html").write_text(
        head("CS 128 Proficiency Exam (Prof Test) Study Guide | UIUC", "",
             "Free study guide for the CS 128 proficiency exam (prof test) at UIUC: dates, format, topic list, C++ lessons for each topic, and practice questions.",
             "proficiency-exam.html") + f"""<body class="exam">
{topbar("", "exam")}
<main class="narrow">
  <h1>CS 128 proficiency exam study guide</h1>
  <p class="lede">{inline(lede)}</p>
  <article class="prose">
{body}
  </article>
</main>
{scripts("")}
</body>
</html>
""")


def build_sitemap(built):
    paths = ["", mcq.PAGE, "proficiency-exam.html", "practice-tests.html", practice.PAGE] + fall.pages() + mps.pages() + [f"practice-test-{n}.html" for n in exams.numbers()] \
        + ["objectives.html"] + [objectives.href(objectives.load(n)) for n in objectives.numbers()] + [f"lessons/{B.slug(n)}.html" for n in built]
    urls = "".join(f"<url><loc>{SITE}{p}</loc></url>\n" for p in paths)
    (ROOT / "sitemap.xml").write_text('<?xml version="1.0" encoding="UTF-8"?>\n'
                                      f'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n{urls}</urlset>\n')
    (ROOT / ".nojekyll").write_text("")                  # serve the files exactly as they are


def build_index(info):
    weeks = ""
    for w, theme, _, nums in B.WEEKS:
        rows = "".join(
            f'<a class="row" href="lessons/{i["slug"]}.html" data-row="{i["n"]}"><span class="num">{i["pos"]}</span>'
            f'<span class="what"><strong>{title_html(i["title"])}</strong><span>{i["summary"]}</span></span>'
            f'<span class="meter" data-meter></span></a>' for n in nums if n in info for i in [info[n]])
        weeks += f'<section class="week" id="week-{w}"><h2><span>{B.week_name(w)}</span>{esc(theme)}</h2>{rows}</section>'
    jump = "".join(f'<a href="#week-{w}">{w if w != B.EXTRAS else "Extra"}</a>' for w, *_ in B.WEEKS)
    page = head("CS 128 Study Guide (UIUC): C++ lessons and practice questions", "", INDEX_DESC) + f"""<body class="index">
{topbar("", "index")}
<main class="wide">
  <h1 class="site-title">CS 128 study guide</h1>
  <p class="intro">Free, unofficial C++ lessons and practice questions for CS 128 at the University of Illinois (UIUC). Taking the prof exam? <a href="proficiency-exam.html">Read the exam guide</a> first, then take the <a href="practice-tests.html">seven practice tests</a>. For short coding problems, use the <a href="quiz-practice.html">quiz practice</a>, and for larger programs, the <a href="machine-problems.html">six machine problems</a> or the <a href="fall-2026-mps.html">recreated Fall 2026 MPs</a>. For multiple choice that never runs out, use the <a href="unlimited-mcq.html">unlimited MCQ</a>. To check yourself against the goals of the course, work through the <a href="objectives.html">problems for each objective</a>.</p>
  <section class="today" data-today></section>
  <nav class="jump" aria-label="Jump to week"><span>Week</span>{jump}</nav>
  {weeks}
</main>
{scripts("", "index.js")}
</body>
</html>
"""
    (ROOT / "index.html").write_text(page)


def build_review():
    (ROOT / "review.html").write_text(head("Review · CS 128", "", index=False) + f"""<body class="review">
{topbar("", "review")}
<main class="narrow" data-review></main>
{scripts("", "review.js")}
</body>
</html>
""")


def build_playground():
    (ROOT / "playground.html").write_text(head("Playground · CS 128", "", index=False) + f"""<body class="playground">
{topbar("", "playground")}
<main class="wide">
  <h1>Playground</h1>
  <p class="muted" data-flags></p>
  <div data-playground></div>
</main>
{scripts("", "playground.js")}
</body>
</html>
""")


def build_all():
    OUT.mkdir(exist_ok=True)
    built = [n for n in B.ORDER if B.authored(n) and (quiz.QUIZ / f"{n:02d}.toml").exists()]
    info, problems, exercises = {}, {}, {}
    for n in built:
        info[n], probs, data = build_lesson(n, built)
        problems.update(problem_data(probs))
        for q in data["code"]:
            exercises[f"{n:02d}.{q['id']}"] = {k: q[k] for k in ("kind", "given", "tests", "leaks", "save_as") if k in q}
    exercises.update(exams.exercises())
    exercises.update(mps.exercises())
    exercises.update(fall.exercises())
    exercises.update(practice.exercises())
    exercises.update(objectives.exercises())
    keep = {f"{B.slug(n)}.html" for n in built}
    for f in OUT.glob("*.html"):
        if f.name not in keep:
            f.unlink()
    (ASSETS / "manifest.js").write_text(
        "window.CS128={lessons:" + js([{k: v for k, v in info[n].items() if k != "summary"} for n in built]) +
        ",objectives:" + js(objectives.manifest()) + "};\n")
    (ROOT / "_data").mkdir(exist_ok=True)
    (ROOT / "_data" / "exercises.json").write_text(json.dumps(exercises, ensure_ascii=False, indent=1))
    (ROOT / "_data" / "problems.json").write_text(json.dumps(problems, ensure_ascii=False, indent=1))
    build_index(info)
    build_review()
    build_playground()
    build_exam()
    exams.build_all()
    mps.build_all()
    fall.build_all()
    mcq.build_all()
    practice.build_all()
    objectives.build_all()
    build_sitemap(built)
    return built
