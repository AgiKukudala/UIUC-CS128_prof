"""Compile and run C++ (and small shell/make tasks) for the study site.

Used by server.py (what the site runs) and quiz.py (what checks the questions), so a
question is verified with exactly the compiler and flags you get in the browser.

The compiler and its flags are read from the VS Code build task in ../.vscode/tasks.json
(the folder VS Code opens for CS 128), or from this folder's own. If that compiler is not
installed, choose_compiler() finds another: clang++ or g++ on macOS, Linux and Windows. Standard library only; works on Python 3.9+.
"""
from __future__ import annotations

import json
import os
import re
import shutil
import signal
import subprocess
import sys
import tempfile
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

HERE = Path(__file__).resolve().parent
WINDOWS = os.name == "nt"
DEFAULT_FLAGS = ["-std=c++20", "-pedantic-errors", "-g"]
# -Wall quietly turns the "variable length array" error from -pedantic-errors into a warning,
# so it is pinned back to an error: the site must reject exactly what VS Code rejects.
# The flag's name depends on the compiler; choose_compiler() adds the one that works.
WARN_FLAGS = ["-Wall", "-Wextra"]
VLA_FLAGS = ["-Werror=vla-cxx-extension", "-Werror=vla-extension", "-Werror=vla"]
SAN_FLAGS = ["-fsanitize=address,undefined", "-fno-sanitize-recover=undefined",
             "-fno-omit-frame-pointer"]
PDB_FLAGS = ["-gcodeview", "-Wl,--pdb="]     # Windows: without a .pdb file, reports have no line numbers
COMPILE_TIMEOUT = 60
RUN_TIMEOUT = 6
MAX_OUT = 64 * 1024

# Included ahead of the short exercises so a forgotten #include never blocks one of them.
PRELUDE = "\n".join(f"#include <{h}>" for h in (
    "algorithm array cassert cctype cmath cstddef cstdint cstdlib cstring exception fstream "
    "functional iomanip iostream iterator limits list map memory new numeric optional queue set "
    "sstream stack stdexcept string tuple type_traits unordered_map unordered_set utility vector").split())


def find_tasks():
    for folder in [*HERE.parents, HERE]:       # your own course folder comes before this one's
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
                found = shutil.which(cmd)
                if found and flags:
                    return found, flags, str(path)
        except (OSError, ValueError, AttributeError):
            pass
    return None, list(DEFAULT_FLAGS), "built-in defaults"


CXX, FLAGS, FLAGS_FROM = vscode_build()        # choose_compiler(), at the end, settles CXX
MEMORY_CHECKS = True                           # False if this compiler has no sanitizers


def compiler_version():
    try:
        if not CXX:
            return "no C++ compiler found"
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


def temp_folder():
    # Windows can hold on to a program file for a moment after it ends; that must not fail a run.
    extra = {"ignore_cleanup_errors": True} if sys.version_info >= (3, 10) else {}
    return tempfile.TemporaryDirectory(prefix="cs128-", **extra)


def git_folder():
    """Where Git for Windows is installed (it brings bash, for the shell exercises), or None."""
    git = shutil.which("git")
    places = [*Path(git).resolve().parents] if git else []
    for base in ("ProgramFiles", "LOCALAPPDATA"):
        if os.environ.get(base):
            places += [Path(os.environ[base]) / "Git", Path(os.environ[base]) / "Programs" / "Git"]
    return next((p for p in places if (p / "usr" / "bin" / "bash.exe").is_file()), None)


GIT = git_folder() if WINDOWS else None


def run_shell(box, script, stdin):
    if not WINDOWS:
        return execute(box, ["/bin/bash", "-c", script], stdin, timeout=20)
    if GIT is None:
        return {"code": 1, "signal": None, "timeout": False, "out": "", "ms": 0,
                "err": "This exercise needs bash. Install Git for Windows, then restart the site."}
    # A file, not -c, so Windows does not change the quotes. It sits outside the exercise's folder.
    path = box + "-run.sh"
    with open(path, "w", encoding="utf-8", newline="\n") as fh:
        fh.write('if ! command -v make > /dev/null; then make() { mingw32-make "$@"; }; export -f make; fi\n'
                 + script + "\n")
    return execute(box, [str(GIT / "usr" / "bin" / "bash.exe"), path.replace("\\", "/")], stdin, timeout=20)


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
    if WINDOWS:
        folders = [os.path.dirname(CXX)] if CXX else []
        if GIT:
            folders += [str(GIT / "mingw64" / "bin"), str(GIT / "usr" / "bin"), str(GIT / "cmd")]
        if shutil.which("git"):
            folders.append(os.path.dirname(shutil.which("git")))
        root = os.environ.get("SystemRoot", r"C:\Windows")
        env.update(PATH=os.pathsep.join([*folders, os.path.join(root, "System32")]),
                   SystemRoot=root, TEMP=workdir, TMP=workdir, USERPROFILE=workdir)
    if os.environ.get("DEVELOPER_DIR"):
        env["DEVELOPER_DIR"] = os.environ["DEVELOPER_DIR"]
    return env


SANDBOX = "/usr/bin/sandbox-exec"


def boxed(workdir, argv):
    """Let a program write only inside its own temporary folder, with no network.

    Only macOS has this sandbox. Elsewhere programs run with your own permissions.
    """
    if not os.path.exists(SANDBOX):
        return argv
    profile = ('(version 1)(allow default)(deny network*)(deny file-write*)'
               f'(allow file-write* (subpath "{workdir}") (literal "/dev/null") (literal "/dev/tty") '
               '(regex #"/xcrun_db"))')
    return [SANDBOX, "-p", profile, *argv]


# How Windows reports the crashes that are signals elsewhere.
WINDOWS_CRASH = {0xC0000005: "SIGSEGV", 0xC00000FD: "SIGSEGV", 0xC0000409: "SIGABRT",
                 0xC0000094: "SIGFPE", 0xC000001D: "SIGILL"}


BLOCKED = ("Windows Smart App Control blocked this program because it is new and unsigned. "
           "Your code compiled, so this is not a mistake in it.")


def stop_tree(proc):
    """Stop a program and everything it started."""
    if WINDOWS:
        subprocess.run(["taskkill", "/F", "/T", "/PID", str(proc.pid)], capture_output=True)
        proc.kill()
        return
    try:
        os.killpg(proc.pid, signal.SIGKILL)
    except (ProcessLookupError, PermissionError):
        proc.kill()


def execute(workdir, argv, stdin="", timeout=RUN_TIMEOUT):
    start = time.monotonic()
    how = {"start_new_session": True}
    if WINDOWS:
        how = {"creationflags": subprocess.CREATE_NO_WINDOW}
        if argv[0].startswith("./"):     # Windows would look for it in the server's folder
            how["executable"] = os.path.join(workdir, argv[0][2:] + ".exe")
    try:
        proc = subprocess.Popen(boxed(workdir, argv), cwd=workdir, env=run_env(workdir),
                                stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                                stderr=subprocess.PIPE, **how)
    except OSError as ex:
        err = BLOCKED if getattr(ex, "winerror", None) == 4551 else str(ex)
        return {"code": 1, "signal": None, "timeout": False, "out": "", "err": err, "ms": 0}
    timed_out = False
    try:
        out, err = proc.communicate(stdin.encode("utf-8"), timeout=timeout)
    except subprocess.TimeoutExpired:
        timed_out = True
        stop_tree(proc)
        out, err = proc.communicate()
    if WINDOWS:
        out, err = out.replace(b"\r\n", b"\n"), err.replace(b"\r\n", b"\n")
    code, sig = proc.returncode, None
    if WINDOWS:
        sig = None if timed_out else WINDOWS_CRASH.get(code)
    elif code is not None and code < 0:
        try:
            sig = signal.Signals(-code).name
        except ValueError:
            sig = f"signal {-code}"
    return {"code": code, "signal": sig, "timeout": timed_out,
            "out": clip(out.decode("utf-8", "replace")), "err": clip(err.decode("utf-8", "replace")),
            "ms": int((time.monotonic() - start) * 1000)}


INSTALL = "No C++ compiler was found. Install one, then restart the site. " + (
    "In a terminal, run: winget install MartinStorsjo.LLVM-MinGW.UCRT" if WINDOWS else
    "In a terminal, run: xcode-select --install" if sys.platform == "darwin" else
    "On Ubuntu, Debian, WSL or a Chromebook, run: sudo apt install clang make git. "
    "On Fedora, run: sudo dnf install clang libasan libubsan make git")


def compile_cpp(workdir, source, exe, sanitize=True, extra=(), name="main.cpp"):
    if not CXX:
        return {"ok": False, "log": INSTALL}
    path = os.path.join(workdir, name)
    with open(path, "w", encoding="utf-8", newline="\n") as fh:
        fh.write(source if source.endswith("\n") else source + "\n")
    cmd = [CXX, *FLAGS, *WARN_FLAGS, "-fdiagnostics-color=never", *(SAN_FLAGS if sanitize else []), *extra,
           name, "-o", exe + ".exe" if WINDOWS else exe]
    try:
        r = subprocess.run(cmd, cwd=workdir, env=run_env(workdir), capture_output=True,
                           timeout=COMPILE_TIMEOUT)
    except subprocess.TimeoutExpired:
        return {"ok": False, "log": "The compiler took too long and was stopped."}
    except OSError as ex:
        return {"ok": False, "log": f"Could not start the compiler: {ex}"}
    log = (r.stdout + r.stderr).decode("utf-8", "replace").replace("\r\n", "\n").strip()
    log = re.sub(r"clang[\w+-]*: error: linker command failed.*", "", log)
    return {"ok": r.returncode == 0, "log": clip(tidy_log(log), 12000)}


LINKER = ("Undefined symbols", "duplicate symbol", "ld: ", "ld.lld: ", "/usr/bin/ld: ")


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
    if err == BLOCKED:
        return BLOCKED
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
    if re.search(r"Assertion '__n < (?:this->)?size\(\)' failed", err):      # Linux's standard library
        return "The program used an index that is out of range."
    if run["timeout"]:
        return f"Stopped after {RUN_TIMEOUT} seconds. Look for a loop that never ends, or a read that waits for input."
    if "terminating" in err and "exception" in err:
        what = re.search(r"exception of type ([\w:]*\w)(?:: (.*))?", err)
        return "An exception was never caught" + (f": {what.group(1)}" if what else "") + "."
    what = re.search(r"terminate called after throwing an instance of '([^']+)'", err)     # g++
    if what:
        return f"An exception was never caught: {what.group(1)}."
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
    with temp_folder() as d:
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
    with temp_folder() as d:
        d = os.path.realpath(d)
        if kind == "files":
            for i, t in enumerate(ex["tests"], 1):
                box = os.path.join(d, f"t{i}")
                os.mkdir(box)
                with open(os.path.join(box, ex["save_as"]), "w", encoding="utf-8", newline="\n") as fh:
                    fh.write(code.rstrip("\n") + "\n")
                r = run_shell(box, t["run"], t.get("stdin", ""))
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


# --------------------------------------------------------- finding a compiler

def candidates():
    """Compilers worth trying, best first."""
    if os.environ.get("CS128_CXX"):
        return [shutil.which(os.environ["CS128_CXX"]) or os.environ["CS128_CXX"]]
    found = [CXX, "/usr/bin/clang++" if sys.platform == "darwin" else None, shutil.which("clang++")]
    if WINDOWS:            # installed, but perhaps not on PATH in this window
        packages = Path(os.environ.get("LOCALAPPDATA", "")) / "Microsoft" / "WinGet" / "Packages"
        found += sorted(map(str, packages.glob("MartinStorsjo.LLVM-MinGW*/*/bin/clang++.exe")), reverse=True)
    else:                  # Linux often has only a numbered clang, such as clang++-18
        found += [shutil.which(f"clang++-{n}") for n in range(30, 13, -1)]
    found.append(shutil.which("g++"))
    if WINDOWS:            # MSYS2, as the VS Code tutorial installs it
        found += [rf"C:\msys64\{kind}\bin\{cxx}.exe" for kind in ("ucrt64", "clang64", "mingw64")
                  for cxx in ("clang++", "g++")]
    return list(dict.fromkeys(c for c in found if c and os.path.exists(c)))


def works(sanitize):
    """Can the current compiler and flags build and run a small program, without complaints?"""
    with temp_folder() as d:
        d = os.path.realpath(d)
        built = compile_cpp(d, "#include <iostream>\nint main() { std::cout << 42; }", "probe", sanitize)
        return built["ok"] and not built["log"] and execute(d, ["./probe"], timeout=30)["out"] == "42"


def choose_compiler():
    """Settle on a compiler and the flags it accepts, preferring one that can check memory errors."""
    global CXX, SAN_FLAGS, WARN_FLAGS, MEMORY_CHECKS
    base_warn, base_san, plain_choice = WARN_FLAGS, SAN_FLAGS, None
    for cxx in candidates():
        CXX = cxx
        for vla in VLA_FLAGS:
            WARN_FLAGS = [*base_warn, vla]
            if works(sanitize=False):
                break
        else:
            continue
        for more in ([PDB_FLAGS, []] if WINDOWS else [[]]):
            SAN_FLAGS = base_san + more
            if works(sanitize=True):
                return
        plain_choice = plain_choice or (CXX, WARN_FLAGS)
    MEMORY_CHECKS, SAN_FLAGS = False, []
    # If nothing passed the test, keep the first compiler so its own error message is shown.
    CXX, WARN_FLAGS = plain_choice or ((candidates() or [None])[0], base_warn)


choose_compiler()
