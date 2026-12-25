/* The compiler for the web version. There is no server here, so code is compiled and run by
   Compiler Explorer (godbolt.org), a free public service. The checks and messages are the same
   as in runner.py, which does this job when the site runs on your own computer. */
(function () {
  "use strict";
  var S = window.CS128;
  var SERVICE = "https://godbolt.org/api/compiler/", COMPILERS = ["clang2018", "clang_trunk"];
  var FLAGS = "-std=c++20 -pedantic-errors -g -Wall -Wextra -Werror=vla-cxx-extension";
  var CHECKS = " -fsanitize=address,undefined -fno-sanitize-recover=undefined -fno-omit-frame-pointer -D_GLIBCXX_ASSERTIONS";
  var RUN_SECONDS = 6;
  var DOWN = "The online compiler did not answer. Check your connection and try again in a moment.";

  var PRELUDE = ("algorithm array cassert cctype cmath cstddef cstdint cstdlib cstring exception fstream " +
    "functional iomanip iostream iterator limits list map memory new numeric optional queue set " +
    "sstream stack stdexcept string tuple type_traits unordered_map unordered_set utility vector")
    .split(" ").map(function (h) { return "#include <" + h + ">"; }).join("\n");

  // Ahead of every program: the options runner.py sets from outside. The asm names keep these
  // helpers from clashing with a name in the student's code.
  var QUIET = '__attribute__((no_sanitize("address", "undefined")))';
  var SETUP = [
    '#line 1 "setup"',
    'extern "C" ' + QUIET + ' const char* __asan_default_options() { return "detect_leaks=0:color=never:alloc_dealloc_mismatch=1"; }',
    'extern "C" ' + QUIET + ' const char* __ubsan_default_options() { return "print_stacktrace=0:color=never"; }',
    'extern "C" unsigned cs128_alarm(unsigned) __asm__("alarm");'].join("\n");
  var TIMER = "[[maybe_unused]] static const unsigned cs128_timer = cs128_alarm(" + RUN_SECONDS + ");";

  var LEAK_COUNTER = [
    "#include <cstdlib>", "#include <new>",
    "static long g_live_blocks = 0;",
    "void* operator new(std::size_t n) { void* p = std::malloc(n ? n : 1); if (!p) throw std::bad_alloc(); ++g_live_blocks; return p; }",
    "void* operator new[](std::size_t n) { void* p = std::malloc(n ? n : 1); if (!p) throw std::bad_alloc(); ++g_live_blocks; return p; }",
    "void operator delete(void* p) noexcept { if (p) { --g_live_blocks; std::free(p); } }",
    "void operator delete[](void* p) noexcept { if (p) { --g_live_blocks; std::free(p); } }",
    "void operator delete(void* p, std::size_t) noexcept { if (p) { --g_live_blocks; std::free(p); } }",
    "void operator delete[](void* p, std::size_t) noexcept { if (p) { --g_live_blocks; std::free(p); } }"].join("\n");

  // ---- the service -----------------------------------------------------------
  var running = 0, queue = [];
  function next() {                                        // at most three requests at a time
    if (running >= 3 || !queue.length) return;
    running++;
    queue.shift()().then(function () { running--; next(); });
  }
  function post(body, which) {
    return fetch(SERVICE + COMPILERS[which] + "/compile", {
      method: "POST", headers: {"Content-Type": "application/json", "Accept": "application/json"}, body: body,
    }).then(function (r) {
      if (r.status === 404 && which + 1 < COMPILERS.length) return post(body, which + 1);    // that version was retired
      if (r.status === 429) throw new Error("The online compiler is busy. Try again in a minute.");
      if (!r.ok) throw new Error(DOWN);
      return r.json();
    }, function () { throw new Error(DOWN); });
  }
  function text(lines) {
    return (lines || []).map(function (l) { return l.text; }).join("\n")
      .replace(/\x1b\[[0-9;]*[A-Za-z]/g, "").replace(/\/app\//g, "")
      .replace(/^\/\S*\/ld: (?:\/tmp\/[^\s:]*\.o: )?/gm, "ld: ");
  }
  // Compile one program and run it once. Gives {ok, log, run}, with run as in runner.py.
  function build(source, o) {
    var body = JSON.stringify({
      source: source, lang: "c++", allowStoreCodeDebug: false,
      options: {
        userArguments: FLAGS + (o.checks === false ? "" : CHECKS), tools: [], libraries: [],
        compilerOptions: {executorRequest: true}, filters: {execute: true},
        executeParameters: {args: o.args || [], stdin: o.stdin || ""},
      },
    });
    return new Promise(function (ok, no) {
      queue.push(function () { return post(body, 0).then(ok, no); });
      next();
    }).then(function (d) {
      var b = d.buildResult || {}, log = text(b.stderr) + "\n" + text(b.stdout);
      if (b.timedOut) return {ok: false, log: "The compiler took too long and was stopped."};
      if (!d.didExecute && b.code === 0) throw new Error(DOWN);
      log = tidyLog(log.replace(/clang[\w+-]*: error: linker command failed.*/g, "").trim());
      if (!d.didExecute) return {ok: false, log: log || "The program could not be built."};
      var err = text(d.stderr), sig = /^Program terminated with signal:? (SIG[A-Z]+).*$/m.exec(err);
      return {ok: true, log: log, cut: d.truncated, run: {
        out: text(d.stdout), code: d.code, signal: sig ? sig[1] : null, ms: d.execTime || 0,
        timeout: !!d.timedOut || !!sig && sig[1] === "SIGALRM",
        err: err.replace(/^Killed - execution timed out.*$/m, "").replace(/\n?^Program terminated with signal.*$/m, "").replace(/^\n+/, ""),
      }};
    });
  }

  // ---- messages, as in runner.py -----------------------------------------------
  function norm(s) {
    return s.replace(/\r\n/g, "\n").split("\n").map(function (l) { return l.replace(/\s+$/, ""); }).join("\n").replace(/^\n+|\n+$/g, "");
  }
  function clip(s, n) { return s.length <= n ? s : s.slice(0, n) + "\n[output cut here: it was too long]"; }

  function tidyLog(log) {
    var chunks = [], cur = [];
    log.split("\n").forEach(function (ln) {
      if (/^(your code|given code|test \d+|test runner|leak check|setup|end)(:\d+)?(:\d+)?: (?!note:)/.test(ln) || /^ld: /.test(ln)) {
        if (cur.length) chunks.push(cur);
        cur = [ln];
      } else if (!/^\d+ (warning|error)s?( and \d+ errors?)? generated/.test(ln)) cur.push(ln);
    });
    if (cur.length) chunks.push(cur);
    var mine = chunks.filter(function (c) { return c[0].indexOf("your code") === 0; });
    var linker = function (c) { return c[0].indexOf("ld: ") === 0; };
    var stops = chunks.filter(function (c) { return /: (fatal )?error: /.test(c[0]) || linker(c); });
    var first = stops.filter(function (c) { return mine.indexOf(c) !== -1 || linker(c); });
    if (!first.length) first = stops;
    var rest = (mine.length ? mine : chunks).filter(function (c) { return stops.indexOf(c) === -1; });
    return clip(first.concat(rest).slice(0, 6).map(function (c) { return c.join("\n"); }).join("\n").trim(), 12000);
  }

  var ASAN = {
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
  };
  function explain(r) {
    var m = /ERROR: AddressSanitizer: ([\w-]+)/.exec(r.err), at;
    if (m) {
      at = /your code:(\d+)/.exec(r.err);
      return "The program " + (r.err.indexOf("double-free") !== -1 ? "deleted the same memory twice" : ASAN[m[1]] || m[1]) + "." +
        (at ? " Look at line " + at[1] + " of your code." : "");
    }
    m = /(?:your code:(\d+):\d+: )?runtime error: (.+)/.exec(r.err);
    if (m) return "Undefined behaviour: " + m[2].trim() + "." + (m[1] ? " Look at line " + m[1] + " of your code." : "");
    if (/Assertion '__n < (?:this->)?size\(\)' failed/.test(r.err)) return "The program used an index that is out of range.";
    if (r.timeout) return "Stopped after " + RUN_SECONDS + " seconds. Look for a loop that never ends, or a read that waits for input.";
    m = /terminate called after throwing an instance of '([^']+)'/.exec(r.err);
    if (m) return "An exception was never caught: " + m[1] + ".";
    if (r.signal === "SIGSEGV" || r.signal === "SIGBUS") return "The program crashed, usually from a bad pointer or index.";
    if (r.signal === "SIGABRT") return "The program aborted (an uncaught exception or a failed assert).";
    if (r.signal) return "The program was stopped by " + r.signal + ".";
    if (r.code) return "The program ended with exit code " + r.code + ". Zero means success.";
    return "";
  }
  function grade(t, r) {
    var ok = norm(r.out) === norm(t.expect) && !r.timeout && r.code === 0;
    return {ok: ok, got: clip(r.out, 6000), expect: t.expect, note: ok ? "" : explain(r), err: ok ? "" : clip(r.err, 6000)};
  }

  // ---- whole programs ------------------------------------------------------------
  var HAS_MAIN = /\b(?:int|auto)\s+main\s*\(/;
  var DEFINES = /^(?:template\b|(?!(?:if|for|while|switch|else|do|return|catch|try)\b)[A-Za-z_][\w:<>,*&\s\[\]=+\-!~]*\([^;{}]*\)[^;{}()=]*\{)/m;
  function program(code, prelude) {
    var top = SETUP + "\n" + TIMER + "\n", mine = '#line 1 "your code"\n' + code + "\n";
    if (HAS_MAIN.test(code)) return top + (prelude ? PRELUDE + "\n" : "") + mine;
    if (DEFINES.test(code)) return top + PRELUDE + "\n" + mine + '#line 1 "end"\nint main() {}\n';
    return top + PRELUDE + "\nint main() {\n" + mine + '#line 1 "end"\nreturn 0;\n}\n';
  }
  function words(line) {                                   // split arguments as a shell would
    var out = [], re = /\s*((?:[^\s"'\\]|\\.|"(?:[^"\\]|\\.)*"|'[^']*')+)/g, m;
    if (/^(?:[^"'\\]|\\.|"(?:[^"\\]|\\.)*"|'[^']*')*$/.test(line) === false) throw new Error("The arguments have an unmatched quote.");
    while ((m = re.exec(line))) {
      out.push(m[1].replace(/"((?:[^"\\]|\\.)*)"|'([^']*)'|\\(.)/g, function (all, two, one, ch) {
        return two !== undefined ? two.replace(/\\(["\\$`])/g, "$1") : one !== undefined ? one : ch;
      }));
    }
    return out;
  }
  function run(body) {
    return build(program(body.code, body.prelude), {args: words(body.args || ""), stdin: body.stdin}).then(function (b) {
      return {compiled: b.ok, log: b.log, run: b.run || null, note: b.run ? explain(b.run) : ""};
    });
  }

  // ---- exercises -------------------------------------------------------------------
  // All the tests of a function go into one program. Each runs in its own process, so a crash
  // in one does not stop the others.
  var MARK = /\n?@@cs128 (\d+) (\d+)\n?/;
  function harness(ex, code, counting) {
    var parts = [SETUP, PRELUDE], n = ex.tests.length;
    if (ex.given) parts.push('#line 1 "given code"', ex.given);
    parts.push('#line 1 "your code"', code);
    if (counting) parts.push('#line 1 "leak check"', LEAK_COUNTER);
    ex.tests.forEach(function (t, i) {
      parts.push("static void StudyTest" + (i + 1) + "() {", '#line 1 "test ' + (i + 1) + '"', t.run, "}");
    });
    parts.push('#line 1 "test runner"',
      'extern "C" int cs128_fork() __asm__("fork");',
      'extern "C" int cs128_wait(int, int*, int) __asm__("waitpid");',
      "int main() {",
      "  void (*tests[])() = {" + ex.tests.map(function (t, i) { return "StudyTest" + (i + 1); }).join(", ") + "};",
      "  unsigned seconds = " + RUN_SECONDS + ";",
      "  for (int i = 0; i < " + n + "; ++i) {",
      "    int child = cs128_fork();",
      "    if (child == 0) {",
      "      cs128_alarm(seconds);",
      counting ? "      long before = g_live_blocks; tests[i](); std::exit(g_live_blocks > before ? 77 : 0);" : "      tests[i](); std::exit(0);",
      "    }",
      "    int status = 0;",
      "    cs128_wait(child, &status, 0);",
      "    if ((status & 127) == 14) seconds = 2;",           // one endless loop is enough to wait for
      '    std::cout << "\\n@@cs128 " << i << " " << status << "\\n" << std::flush;',
      '    std::cerr << "\\n@@cs128 " << i << " " << status << "\\n" << std::flush;',
      "  }", "}");
    return parts.join("\n") + "\n";
  }
  var SIGNALS = {4: "SIGILL", 6: "SIGABRT", 7: "SIGBUS", 8: "SIGFPE", 9: "SIGKILL", 11: "SIGSEGV", 14: "SIGALRM"};
  function split(b, n) {                                   // the shared output -> one run per test
    var outs = b.run.out.split(MARK), errs = b.run.err.split(MARK), runs = [];
    for (var i = 0; i < n; i++) {
      var status = +outs[i * 3 + 2], sig = status & 127;
      runs.push(outs[i * 3 + 2] === undefined ? null : {
        out: outs[i * 3], err: (errs[i * 3] || "").replace(/^\n+/, ""), code: sig ? 128 + sig : (status >> 8) & 255,
        signal: sig ? SIGNALS[sig] || "signal " + sig : null, timeout: sig === 14,
      });
    }
    return runs;
  }
  function checkFunction(ex, code) {
    return Promise.all([build(harness(ex, code), {}), ex.leaks ? build(harness(ex, code, true), {checks: false}) : null]).then(function (r) {
      var b = r[0], leaks = r[1] && r[1].ok ? split(r[1], ex.tests.length) : [];
      if (!b.ok) return {compiled: false, log: b.log, tests: [], passed: false};
      var tests = split(b, ex.tests.length).map(function (one, i) {
        if (!one) return {ok: false, got: "", expect: ex.tests[i].expect, err: "", note: "Not run, because the program printed too much or ran too long."};
        var t = grade(ex.tests[i], one);
        if (t.ok && leaks[i] && leaks[i].code === 77) {
          t.ok = false;
          t.leak = true;
          t.note = "The output is right, but memory allocated with new was never deleted.";
        }
        return t;
      });
      return result(b.log, tests);
    });
  }
  function checkProgram(tests, code, plain) {
    var source = plain ? SETUP + "\n" + TIMER + '\n#line 1 "your code"\n' + code + "\n" : program(code, true);
    var one = function (t) { return build(source, {args: t.args, stdin: t.stdin}); };
    return one(tests[0]).then(function (b) {               // later tests reuse the compiled program
      if (!b.ok) return {compiled: false, log: b.log, tests: [], passed: false};
      return Promise.all(tests.slice(1).map(one)).then(function (more) {
        return result(b.log, [b].concat(more).map(function (x, i) {
          if (!x.ok) throw new Error(DOWN);
          return grade(tests[i], x.run);
        }));
      });
    });
  }
  function result(log, tests) {
    return {compiled: true, log: log, tests: tests, passed: tests.every(function (t) { return t.ok; })};
  }

  var files = {};
  function data(name) {
    files[name] = files[name] || fetch(S.base + "_data/" + name).then(function (r) {
      if (!r.ok) throw new Error();
      return r.json();
    }).catch(function () { delete files[name]; throw new Error("The tests did not load. Check your connection and try again."); });
    return files[name];
  }
  function check(body) {
    return data("exercises.json").then(function (all) {
      var ex = all[body.id];
      return ex.kind === "function" ? checkFunction(ex, body.code) : checkProgram(ex.tests, body.code);
    });
  }
  S.webProblem = function (key) { return data("problems.json").then(function (all) { return all[key]; }); };
  function problemCheck(body) {
    return S.webProblem(body.key).then(function (p) {
      if (p.kind === "program") {
        return checkProgram(p.examples.map(function (e) {
          return {args: words(e.args), stdin: (e.stdin || "") + "\n", expect: e.expect};
        }), body.code, true);
      }
      var both = p.examples[0].expect + "\n===\n" + p.examples[1].expect;
      return checkProgram([{expect: both}], body.code, true).then(function (d) {
        if (!d.compiled) return d;
        var t = d.tests[0], parts = t.got.split(/^===[ \t]*$/m);         // one run prints both examples
        return {compiled: true, log: d.log, passed: t.ok, tests: p.examples.map(function (e, i) {
          var here = parts.length > i;
          return {ok: here && norm(parts[i]) === norm(e.expect) && (t.ok || !t.note), got: here ? parts[i] : "",
                  expect: e.expect, note: parts.length > i + 1 || t.ok ? "" : t.note, err: t.err};
        })};
      });
    });
  }

  S.webApi = function (path, body) {
    var job = {"/api/run": run, "/api/check": check, "/api/problem-check": problemCheck}[path];
    return Promise.resolve().then(function () { return job(body); });
  };
})();
