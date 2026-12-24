"""Compile and run C++ (and small shell/make tasks) for the study site.

Used by server.py (what the site runs) and quiz.py (what checks the questions), so a
question is verified with exactly the compiler and flags you get in the browser.

The compiler and its flags are read from the VS Code build task in ../.vscode/tasks.json
(the folder VS Code opens for CS 128). Standard library only; works on Python 3.9+.
"""
from __future__ import annotations

import json
import os
import re
import signal
import subprocess
import tempfile
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

HERE = Path(__file__).resolve().parent
DEFAULT_CXX = "/usr/bin/clang++"
DEFAULT_FLAGS = ["-std=c++20", "-pedantic-errors", "-g"]
# -Wall quietly turns the "variable length array" error from -pedantic-errors into a warning,
# so it is pinned back to an error: the site must reject exactly what VS Code rejects.
WARN_FLAGS = ["-Wall", "-Wextra", "-Werror=vla-cxx-extension"]
SAN_FLAGS = ["-fsanitize=address,undefined", "-fno-sanitize-recover=undefined",
             "-fno-omit-frame-pointer"]
COMPILE_TIMEOUT = 60
RUN_TIMEOUT = 6
MAX_OUT = 64 * 1024

# Included ahead of the short exercises so a forgotten #include never blocks one of them.
PRELUDE = "\n".join(f"#include <{h}>" for h in (
    "algorithm array cassert cctype cmath cstddef cstdint cstdlib cstring exception fstream "
    "functional iomanip iostream iterator limits list map memory new numeric optional queue set "
    "sstream stack stdexcept string tuple unordered_map unordered_set utility vector").split())


def find_tasks():
    for folder in [HERE, *HERE.parents]:
        f = folder / ".vscode" / "tasks.json"
        if f.is_file():
            return f
    return None


def vscode_build():
    """Return (compiler, flags, where) from the nearest VS Code build task."""
    path = find_tasks()
    if path is not None:
        try:
            tasks = json.loads(path.read_text(encoding="utf-8")).get("tasks", [])
            for t in tasks:
                cmd = t.get("command", "")
                if "clang++" not in cmd and "g++" not in cmd:
                    continue
                flags, skip = [], False
                for a in t.get("args", []):
                    if skip:
                        skip = False
                    elif a == "-o":
                        skip = True
                    elif "${" in a or a in ("-fcolor-diagnostics", "-fansi-escape-codes"):
                        continue
                    elif a.startswith("-"):
                        flags.append(a)
                if os.path.exists(cmd) and flags:
                    return cmd, flags, str(path)
        except (OSError, ValueError, AttributeError):
            pass
    return DEFAULT_CXX, list(DEFAULT_FLAGS), "built-in defaults"


CXX, FLAGS, FLAGS_FROM = vscode_build()


def compiler_version():
    try:
        out = subprocess.run([CXX, "--version"], capture_output=True, text=True, timeout=30).stdout
        return out.splitlines()[0].strip() if out else CXX
    except (OSError, subprocess.SubprocessError):
        return "no C++ compiler found"


def clip(s, n=MAX_OUT):
    return s if len(s) <= n else s[:n] + "\n[output cut here: it was too long]"


def norm(s):
    """Compare output the way the course does: ignore trailing spaces and blank ends."""
    lines = [ln.rstrip() for ln in s.replace("\r\n", "\n").split("\n")]
    while lines and not lines[0]:
        lines.pop(0)
    while lines and not lines[-1]:
        lines.pop()
    return "\n".join(lines)


def run_env(workdir):
    env = {
        "PATH": "/usr/bin:/bin:/usr/sbin:/sbin", "HOME": workdir, "TMPDIR": workdir,
        "LANG": "en_US.UTF-8", "LC_ALL": "C", "TZ": "UTC", "MallocNanoZone": "0",
        "ASAN_OPTIONS": "detect_leaks=0:color=never:alloc_dealloc_mismatch=1", "UBSAN_OPTIONS": "print_stacktrace=0:color=never",
        "GIT_CONFIG_GLOBAL": "/dev/null", "GIT_CONFIG_NOSYSTEM": "1",
        "GIT_AUTHOR_NAME": "Student", "GIT_AUTHOR_EMAIL": "student@example.com",
        "GIT_COMMITTER_NAME": "Student", "GIT_COMMITTER_EMAIL": "student@example.com",
        "GIT_AUTHOR_DATE": "2026-01-20T12:00:00Z", "GIT_COMMITTER_DATE": "2026-01-20T12:00:00Z",
    }
    if os.environ.get("DEVELOPER_DIR"):
        env["DEVELOPER_DIR"] = os.environ["DEVELOPER_DIR"]
    return env


SANDBOX = "/usr/bin/sandbox-exec"


def boxed(workdir, argv):
    """Let a program write only inside its own temporary folder, with no network."""
    if not os.path.exists(SANDBOX):
        return argv
    profile = ('(version 1)(allow default)(deny network*)(deny file-write*)'
               f'(allow file-write* (subpath "{workdir}") (literal "/dev/null") (literal "/dev/tty") '
               '(regex #"/xcrun_db"))')
    return [SANDBOX, "-p", profile, *argv]


def execute(workdir, argv, stdin="", timeout=RUN_TIMEOUT):
    start = time.monotonic()
    try:
        proc = subprocess.Popen(boxed(workdir, argv), cwd=workdir, env=run_env(workdir),
                                stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                                stderr=subprocess.PIPE, start_new_session=True)
    except OSError as ex:
        return {"code": 1, "signal": None, "timeout": False, "out": "", "err": str(ex), "ms": 0}
    timed_out = False
    try:
        out, err = proc.communicate(stdin.encode("utf-8"), timeout=timeout)
    except subprocess.TimeoutExpired:
        timed_out = True
        try:
            os.killpg(proc.pid, signal.SIGKILL)
        except (ProcessLookupError, PermissionError):
            proc.kill()
        out, err = proc.communicate()
    code, sig = proc.returncode, None
    if code is not None and code < 0:
        try:
            sig = signal.Signals(-code).name
        except ValueError:
            sig = f"signal {-code}"
    return {"code": code, "signal": sig, "timeout": timed_out,
            "out": clip(out.decode("utf-8", "replace")), "err": clip(err.decode("utf-8", "replace")),
            "ms": int((time.monotonic() - start) * 1000)}


def compile_cpp(workdir, source, exe, sanitize=True, extra=(), name="main.cpp"):
    path = os.path.join(workdir, name)
    with open(path, "w", encoding="utf-8") as fh:
        fh.write(source if source.endswith("\n") else source + "\n")
    cmd = [CXX, *FLAGS, *WARN_FLAGS, "-fno-color-diagnostics", *(SAN_FLAGS if sanitize else []), *extra,
           name, "-o", exe]
    try:
        r = subprocess.run(cmd, cwd=workdir, env=run_env(workdir), capture_output=True,
                           timeout=COMPILE_TIMEOUT)
    except subprocess.TimeoutExpired:
        return {"ok": False, "log": "The compiler took too long and was stopped."}
    except OSError as ex:
        return {"ok": False, "log": f"Could not start the compiler: {ex}"}
    log = (r.stdout + r.stderr).decode("utf-8", "replace").strip()
    log = re.sub(r"clang\+\+: error: linker command failed.*", "", log)
    return {"ok": r.returncode == 0, "log": clip(tidy_log(log), 12000)}


LINKER = ("Undefined symbols", "duplicate symbol", "ld: ")


def tidy_log(log):
    """Put what stopped the build first, keep the messages about the student's code, and drop
    follow-on noise from the test runner."""
    chunks, cur = [], []
    for ln in log.split("\n"):
        starts = re.match(r"^(your code|given code|test \d+|test runner|leak check|end|main\.cpp|counted\.cpp)"
                          r"(:\d+)?(:\d+)?: (?!note:)", ln)
        if starts or ln.startswith(LINKER):
            if cur:
                chunks.append(cur)
            cur = [ln]
        elif re.match(r"^\d+ (warning|error)s?( and \d+ errors?)? generated", ln):
            continue
        else:
            cur.append(ln)
    if cur:
        chunks.append(cur)
    mine = [c for c in chunks if c[0].startswith("your code")]
    stops = [c for c in chunks if re.search(r": (fatal )?error: ", c[0]) or c[0].startswith(LINKER)]
    first = [c for c in stops if c in mine or c[0].startswith(LINKER)] or stops
    rest = [c for c in (mine or chunks) if c not in stops]
    return "\n".join("\n".join(c) for c in (first + rest)[:6]).strip()


def explain(run):
    """One plain sentence about why a run went wrong, or ''."""
    err = run["err"]
    m = re.search(r"ERROR: AddressSanitizer: ([\w-]+)", err)
    if m:
        kind = m.group(1)
        text = {
            "heap-buffer-overflow": "read or wrote past the end of a block allocated with new",
            "stack-buffer-overflow": "read or wrote past the end of a local array",
            "heap-use-after-free": "used memory after it was deleted",
            "stack-use-after-return": "used a local variable after its function returned",
            "stack-use-after-scope": "used a local variable after its block ended",
            "attempting": "freed the same memory twice, or freed something that was not allocated",
            "SEGV": "followed a null or invalid pointer",
            "stack-overflow": "ran out of stack: usually recursion that never stops",
            "alloc-dealloc-mismatch": "mixed new[] with delete, or new with delete[]",
            "global-buffer-overflow": "read or wrote past the end of a global array",
        }.get(kind, kind)
        if "double-free" in err:
            text = "deleted the same memory twice"
        where = re.search(r"(your code|tests):(\d+)", err)
        return f"The program {text}." + (f" Look at line {where.group(2)} of your code."
                                         if where and where.group(1) == "your code" else "")
    m = re.search(r"(?:your code:(\d+):\d+: )?runtime error: (.+)", err)
    if m:
        return "Undefined behaviour: " + m.group(2).strip() + "." + (
            f" Look at line {m.group(1)} of your code." if m.group(1) else "")
    if run["timeout"]:
        return f"Stopped after {RUN_TIMEOUT} seconds. Look for a loop that never ends, or a read that waits for input."
    if "terminating" in err and "exception" in err:
        what = re.search(r"exception of type ([\w:]+)(?:: (.*))?", err)
        return "An exception was never caught" + (f": {what.group(1)}" if what else "") + "."
    if run["signal"] in ("SIGSEGV", "SIGBUS"):
        return "The program crashed, usually from a bad pointer or index."
    if run["signal"] == "SIGABRT":
        return "The program aborted (an uncaught exception or a failed assert)."
    if run["signal"]:
        return f"The program was stopped by {run['signal']}."
    if run["code"]:
        return f"The program ended with exit code {run['code']}. Zero means success."
    return ""


# ---------------------------------------------------------------- free runs

HAS_MAIN = re.compile(r"\b(?:int|auto)\s+main\s*\(")


# A function, method or template defined at the left margin: the snippet belongs at file scope.
DEFINES = re.compile(r"^(?:template\b|(?!(?:if|for|while|switch|else|do|return|catch|try)\b)"
                     r"[A-Za-z_][\w:<>,*&\s\[\]=+\-!~]*\([^;{}]*\)[^;{}()=]*\{)", re.M)


def whole_program(code):
    """Turn a displayed snippet into a complete program whose line numbers match the display."""
    if HAS_MAIN.search(code):
        return f'{PRELUDE}\n#line 1 "your code"\n{code}\n'
    if DEFINES.search(code):
        return f'{PRELUDE}\n#line 1 "your code"\n{code}\n#line 1 "end"\nint main() {{}}\n'
    return f'{PRELUDE}\nint main() {{\n#line 1 "your code"\n{code}\n#line 1 "end"\nreturn 0;\n}}\n'


def run_free(code, stdin="", args=(), sanitize=True, prelude=False):
    """Compile and run one program exactly as typed (Run buttons on the lesson pages)."""
    with tempfile.TemporaryDirectory(prefix="cs128-") as d:
        d = os.path.realpath(d)
        source = whole_program(code) if prelude or not HAS_MAIN.search(code) \
            else f'#line 1 "your code"\n{code}\n'
        built = compile_cpp(d, source, "program", sanitize=sanitize)
        res = {"compiled": built["ok"], "log": built["log"], "run": None, "note": ""}
        if built["ok"]:
            r = execute(d, ["./program", *args], stdin)
            res["run"], res["note"] = r, explain(r)
        return res


# --------------------------------------------------------------- exercises

LEAK_COUNTER = r"""
#include <cstdlib>
#include <new>
static long g_live_blocks = 0;
void* operator new(std::size_t n) { void* p = std::malloc(n ? n : 1); if (!p) throw std::bad_alloc(); ++g_live_blocks; return p; }
void* operator new[](std::size_t n) { void* p = std::malloc(n ? n : 1); if (!p) throw std::bad_alloc(); ++g_live_blocks; return p; }
void operator delete(void* p) noexcept { if (p) { --g_live_blocks; std::free(p); } }
void operator delete[](void* p) noexcept { if (p) { --g_live_blocks; std::free(p); } }
void operator delete(void* p, std::size_t) noexcept { if (p) { --g_live_blocks; std::free(p); } }
void operator delete[](void* p, std::size_t) noexcept { if (p) { --g_live_blocks; std::free(p); } }
"""


def harness(ex, code, count_leaks=False):
    """Source for a kind=function exercise: given code + your code + one function per test."""
    parts = [PRELUDE]
    if ex.get("given"):
        parts += ['#line 1 "given code"', ex["given"]]
    parts += ['#line 1 "your code"', code]
    if count_leaks:
        parts += ['#line 1 "leak check"', LEAK_COUNTER]
    calls = []
    for i, t in enumerate(ex["tests"], 1):
        parts += [f"static void StudyTest{i}() {{", f'#line 1 "test {i}"', t["run"], "}"]
        if count_leaks:
            calls.append(f"case {i}: {{ long before = g_live_blocks; StudyTest{i}(); "
                         "return g_live_blocks > before ? 77 : 0; }")
        else:
            calls.append(f"case {i}: StudyTest{i}(); return 0;")
    parts += ['#line 1 "test runner"', "int main(int argc, char** argv) {",
              "  switch (argc > 1 ? std::atoi(argv[1]) : 0) {", *("    " + c for c in calls),
              "    default: return 1;", "  }", "}"]
    return "\n".join(parts) + "\n"


def check_exercise(ex, code, strict=False):
    """Run `code` against every test. Returns {compiled, log, tests:[...], passed, note}."""
    kind = ex["kind"]
    out = {"compiled": True, "log": "", "tests": [], "passed": False, "note": ""}
    extra = ["-Werror"] if strict else []
    with tempfile.TemporaryDirectory(prefix="cs128-") as d:
        d = os.path.realpath(d)
        if kind == "files":
            for i, t in enumerate(ex["tests"], 1):
                box = os.path.join(d, f"t{i}")
                os.mkdir(box)
                with open(os.path.join(box, ex["save_as"]), "w", encoding="utf-8") as fh:
                    fh.write(code.rstrip("\n") + "\n")
                r = execute(box, ["/bin/bash", "-c", t["run"]], t.get("stdin", ""), timeout=20)
                out["tests"].append(grade(t, r, use_code=False))
            out["passed"] = all(t["ok"] for t in out["tests"])
            return out

        leaks = kind == "function" and ex.get("leaks")
        if kind == "function":
            source = harness(ex, code)
        elif ex.get("plain"):
            source = f'#line 1 "your code"\n{code}\n'
        else:
            source = whole_program(code)
        with ThreadPoolExecutor(max_workers=2) as pool:
            main_job = pool.submit(compile_cpp, d, source, "program", True, extra)
            leak_job = pool.submit(compile_cpp, d, harness(ex, code, True), "counted", False,
                                   (), "counted.cpp") if leaks else None
            built = main_job.result()
            counted = leak_job.result() if leak_job else None
        out["compiled"], out["log"] = built["ok"], built["log"]
        if not built["ok"]:
            return out

        def one(job):
            i, t = job
            argv = ["./program", str(i)] if kind == "function" else ["./program", *t.get("args", [])]
            res = grade(t, execute(d, argv, t.get("stdin", "")))
            if res["ok"] and counted and counted["ok"]:
                r = execute(d, ["./counted", str(i)])
                if r["code"] == 77:
                    res["ok"], res["leak"] = False, True
                    res["note"] = "The output is right, but memory allocated with new was never deleted."
            return res

        with ThreadPoolExecutor(max_workers=4) as pool:
            out["tests"] = list(pool.map(one, enumerate(ex["tests"], 1)))
        out["passed"] = all(t["ok"] for t in out["tests"])
    return out


def grade(t, r, use_code=True):
    ok = norm(r["out"]) == norm(t["expect"]) and not r["timeout"]
    if use_code and r["code"] != 0:
        ok = False
    note = "" if ok else explain(r)
    return {"ok": ok, "got": clip(r["out"], 6000), "expect": t["expect"], "note": note,
            "err": clip(r["err"], 6000) if not ok else ""}
