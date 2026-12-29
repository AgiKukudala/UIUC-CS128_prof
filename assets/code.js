/* Everything that compiles: Run buttons, exercises, VS Code problems. */
(function () {
  "use strict";
  var S = window.CS128, el = S.el;

  // Compiler messages -> marks in the editor. Lines look like "your code:3:12: error: ..."
  function parse(log) {
    var out = [], re = /^(?:your code|main\.cpp):(\d+):(\d+): (?:fatal )?(error|warning): (.+)$/gm, m;
    while ((m = re.exec(log))) out.push({line: +m[1], col: +m[2], severity: m[3], message: m[4]});
    return out;
  }
  function out(label, text, cls) {
    return el("div", {"class": "out " + (cls || "")}, el("span", {"class": "tag", text: label}), el("pre", {text: text}));
  }
  function runResult(d) {
    var box = el("div", {"class": "result"});
    if (!d.compiled) {
      box.appendChild(out("Does not compile", d.log, "bad"));
      return box;
    }
    var r = d.run;
    box.appendChild(out("Output", r.out || "(nothing printed)", r.out ? "" : "empty"));
    if (d.note) box.appendChild(el("p", {"class": "note bad", text: d.note}));
    var err = r.err.replace(/^.*\n?={5,}\n/, "");
    if (d.note && r.err) box.appendChild(el("details", {}, el("summary", {text: "Full report"}), el("pre", {text: err.slice(0, 5000)})));
    else if (r.err) box.appendChild(out("std::cerr", r.err));
    if (d.log) box.appendChild(out("Compiler warnings", d.log, "warn"));
    return box;
  }
  function failure(e) { return el("div", {"class": "result"}, el("p", {"class": "note bad", text: e.message})); }

  function busy(btn, on, label) {
    btn.disabled = on;
    if (on) { btn.dataset.label = btn.innerHTML; btn.textContent = label || "Compiling…"; }
    else btn.innerHTML = btn.dataset.label;
  }

  // ---- an editor with a Run button -------------------------------------------
  // opts: code, stdin, args, prelude, auto, close, tall
  S.runner = function (parent, opts) {
    var result = el("div", {"aria-live": "polite"}), holder = el("div", {"class": "editor" + (opts.tall ? " tall" : "")});
    var stdin = el("textarea", {rows: "2", "aria-label": "Input for std::cin", placeholder: "Typed input for std::cin"});
    var args = el("input", {type: "text", "aria-label": "Command-line arguments", placeholder: "Command-line arguments", spellcheck: "false"});
    stdin.value = opts.stdin || ""; args.value = opts.args || "";
    var run = el("button", {type: "button", "class": "primary", html: "Run" + S.runKeys, on: {click: go}});
    var wantsIn = opts.inputs || /\b(cin|getline|argv)\b/.test(opts.code);
    var box = el("div", {"class": "runner"}, holder,
      wantsIn ? el("div", {"class": "inputs"}, stdin, args) : null,
      el("div", {"class": "actions"}, run, opts.close ? el("button", {type: "button", text: "Close", on: {click: function () { box.remove(); opts.close(); }}}) : null),
      result);
    parent.appendChild(box);
    var ed = window.CS128Editor({parent: holder, doc: opts.code, lang: "cpp", onRun: go, onChange: opts.onChange});
    function go() {
      if (run.disabled) return;
      busy(run, true);
      S.api("/api/run", {code: ed.get(), stdin: stdin.value, args: args.value, prelude: !!opts.prelude}).then(function (d) {
        ed.setErrors(parse(d.log));
        result.replaceChildren(runResult(d));
      }, function (e) { result.replaceChildren(failure(e)); }).then(function () { busy(run, false); });
    }
    if (opts.auto) go();
    return {editor: ed, node: box, run: go};
  };
  S.runInline = function (card, code, opts) {
    S.runner(card, {code: code + "\n", stdin: opts.stdin, prelude: opts.prelude, auto: true});
  };

  // Run buttons on the programs in the reading
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-run]");
    if (!b) return;
    var block = b.closest(".code"), code = block.querySelector("pre").innerText.replace(/\n+$/, "") + "\n";
    b.hidden = true;
    var spot = el("div", {});
    block.after(spot);
    var next = spot.nextElementSibling;                  // the lesson shows this program's input, if any
    var given = next && next.classList.contains("io-input") ? next.querySelector("pre").innerText : "";
    S.runner(spot, {code: code, stdin: given, auto: true, close: function () { spot.remove(); b.hidden = false; b.focus(); }});
  });

  // ---- test results -------------------------------------------------------------
  function testRow(t, i, spec) {
    var bad = !t.ok;
    var call = spec && (spec.run || [spec.args && spec.args.length ? "arguments: " + spec.args.join(" ") : "", spec.stdin ? "input: " + spec.stdin : ""].filter(Boolean).join("\n"));
    var row = el("details", {"class": "test " + (bad ? "bad" : "ok")},
      el("summary", {}, el("b", {text: (bad ? "✗" : "✓") + " " + (spec ? "Test " : "Example ") + (i + 1)}), el("span", {text: bad ? t.note || "Different output" : ""})),
      call ? el("pre", {"class": "call", text: call}) : null,
      el("div", {"class": "pair"}, out("Expected", t.expect), out("Yours", t.got || "(nothing printed)", bad ? "bad" : "")),
      bad && t.err ? el("details", {}, el("summary", {text: "Full report"}), el("pre", {text: t.err.slice(0, 5000)})) : null);
    return row;
  }
  function showTests(d, specs) {
    var box = el("div", {"class": "result"});
    if (!d.compiled) { box.appendChild(out("Does not compile", d.log, "bad")); return box; }
    var good = d.tests.filter(function (t) { return t.ok; }).length, opened = false;
    box.appendChild(el("p", {"class": "score " + (d.passed ? "ok" : "bad"), text: d.passed ? "All " + S.plural(d.tests.length, "test") + " pass" : good + " of " + d.tests.length + " pass"}));
    d.tests.forEach(function (t, i) {
      var row = testRow(t, i, specs && specs[i]);
      if (!t.ok && !opened) { row.open = true; opened = true; }
      box.appendChild(row);
    });
    if (d.log) box.appendChild(out("Compiler warnings", d.log, "warn"));
    return box;
  }

  // ---- exercises in the reading ----------------------------------------------------
  S.exercise = function (box) {
    var key = box.dataset.exercise, ex = S.bank(key.slice(0, 2)).code[key.slice(3)];
    var rec = Object.assign({tries: 0}, S.get("c", key));
    var alone = box.hasAttribute("data-alone");          // objectives: it counts only if solved without the solution
    var holder = el("div", {"class": "editor"}), result = el("div", {"aria-live": "polite"});
    var run = el("button", {type: "button", "class": "primary", html: "Run tests" + S.runKeys, on: {click: go}});
    var solve = el("button", {type: "button", "class": "solve", text: "Solution", on: {click: showSolution}});
    var status = el("span", {"class": "status"});
    var solution = el("div", {}), offline = S.web && ex.kind === "files", failed = false;
    box.append(
      el("div", {"class": "card-top"}, el("p", {"class": "tag", text: "Write it here"}), status),
      el("h3", {text: ex.title}),
      el("div", {"class": "prose", html: ex.prompt}),
      ex.given ? el("details", {"class": "given", open: ex.given.split("\n").length <= 16}, el("summary", {text: "Already written for you"}), el("div", {html: ex.given})) : "",
      ex.kind !== "files" ? "" : S.web ?
        el("p", {"class": "muted", text: "This one uses the terminal, which the web version does not have. Write your answer and compare it with the solution, or set the site up on your computer to test it."}) :
        el("p", {"class": "muted"}, "Your text is saved as ", el("code", {text: ex.saveAs}), " in an empty folder, then checked."),
      holder,
      el("div", {"class": "actions"}, offline ? null : run,
        el("button", {type: "button", text: "Start over", on: {click: restart}}),
        ex.solution ? solve : null),
      result,
      el("details", {"class": "hint"}, el("summary", {text: "Hint"}), el("div", {"class": "prose", html: ex.hint})),
      el("details", {"class": "tests"}, el("summary", {text: "What the " + S.plural(ex.tests.length, "test") + " check"}),
        ex.tests.map(function (t) {
          var given = [t.args.length ? "arguments: " + t.args.join(" ") : "", t.stdin ? "input: " + t.stdin : ""].filter(Boolean).join("\n");
          return el("div", {"class": "pair"}, out(t.run ? "Runs" : "Given", t.run || given || "(no input)"), out("Expects", t.expect));
        })),
      solution);
    var ed = window.CS128Editor({parent: holder, doc: rec.code || ex.starter, lang: ex.lang, label: "Your code for " + ex.title, onRun: go, onChange: draft});
    var saving;
    function draft(text) {
      clearTimeout(saving);
      saving = setTimeout(function () { rec.code = text === ex.starter ? "" : text; S.put("c", key, rec, true); }, 600);
    }
    function paint() {
      status.textContent = rec.done ? "Solved" : rec.peek ? "Solution opened" : "";
      box.classList.toggle("solved", !!rec.done);
      solve.disabled = (S.live || S.web) && !offline && !failed && !rec.tries && !rec.done;   // without a compiler there is no first try
      solve.title = solve.disabled ? "Opens after your first try" : "";
    }
    function restart() {
      ed.set(ex.starter);
      ed.setErrors([]);
      result.replaceChildren();
      if (!rec.peek) return;
      rec.peek = 0;
      solution.replaceChildren();
      S.put("c", key, rec);
      paint();
    }
    function showSolution() {
      if (alone && !rec.done) { rec.peek = 1; S.put("c", key, rec); paint(); }
      solution.replaceChildren(el("div", {"class": "code"}, el("div", {"class": "code-bar"}, el("span", {"class": "code-lang", text: "One solution"}),
        el("button", {"class": "copy", type: "button", text: "Copy"})), el("pre", {}, el("code", {text: ex.solution}))));
      S.scrollTo(solution, "nearest");
    }
    function go() {
      if (run.disabled || offline) return;
      busy(run, true);
      S.api("/api/check", {id: key, code: ed.get()}).then(function (d) {
        rec.tries++;
        rec.code = ed.get();
        if (d.passed && !rec.peek) rec.done = rec.done || Date.now();
        clearTimeout(saving);
        S.put("c", key, rec);
        ed.setErrors(parse(d.log));
        var view = showTests(d, ex.tests);
        if (d.passed) view.appendChild(el("p", {"class": "note ok"}, el("b", {text: "Keep this: "}), el("span", {html: ex.takeaway})));
        if (d.passed && rec.peek) view.appendChild(el("p", {"class": "note", text: "This works, but you had opened the solution. To finish this problem, press Start over and solve it without looking."}));
        result.replaceChildren(view);
        paint();
      }, function (e) {
        failed = true;
        result.replaceChildren(failure(e));
        paint();
      }).then(function () { busy(run, false); });
    }
    paint();
  };

  // ---- the four problems, done in VS Code ------------------------------------------
  S.vscode = function (box) {
    var key = box.dataset.vs, note = box.querySelector("[data-vs-note]"), res = box.querySelector("[data-vs-result]");
    var open = box.querySelector("[data-vs-open]"), check = box.querySelector("[data-vs-check]");
    if (S.web) { writeHere(); return; }
    open.addEventListener("click", function () {
      busy(open, true, "Opening…");
      S.api("/api/open", {key: key}).then(function (d) {
        note.replaceChildren((d.created ? "Created " : "Opened your file ") , el("code", {text: d.path}), ". Build it with " + (S.mac ? "⇧⌘B." : "Ctrl+Shift+B."));
      }, function (e) { note.textContent = e.message; }).then(function () { busy(open, false); });
    });
    check.addEventListener("click", function () {
      busy(check, true);
      S.api("/api/problem-check", {key: key}).then(function (d) {
        res.replaceChildren(showTests(d));
        if (d.passed) {
          res.firstChild.firstChild.textContent = "Both examples match. Marked as solved.";
          S.put("p", key, {done: 1});
        }
      }, function (e) { res.replaceChildren(failure(e)); }).then(function () { busy(check, false); });
    });

    // A web page cannot create files for VS Code, so the web version has an editor instead.
    function writeHere() {
      var slot = "cs128v2:problem:" + key, ed = null, start = "";
      var over = el("button", {type: "button", text: "Start over", on: {click: function () { ed.set(start); ed.setErrors([]); res.replaceChildren(); }}});
      open.textContent = "Write it here";
      check.innerHTML = "Check my code" + S.runKeys;
      check.hidden = true;
      open.addEventListener("click", function () {
        busy(open, true, "Opening…");
        S.webProblem(key).then(function (p) {
          var saved = null, holder = el("div", {"class": "editor"});
          try { saved = localStorage.getItem(slot); } catch (e) { /* use the starter */ }
          start = p.starter;
          open.before(holder);
          open.hidden = true;
          check.hidden = false;
          check.className = "primary";
          check.after(over);
          note.textContent = "";
          ed = window.CS128Editor({parent: holder, doc: saved || start, lang: "cpp", label: "Your code for this problem", onRun: go,
            onChange: function (t) { try { localStorage.setItem(slot, t === start ? "" : t); } catch (e) { /* not saved */ } }});
        }, function (e) { note.textContent = e.message; }).then(function () { busy(open, false); });
      });
      check.addEventListener("click", go);
      function go() {
        if (check.disabled) return;
        busy(check, true);
        S.api("/api/problem-check", {key: key, code: ed.get()}).then(function (d) {
          ed.setErrors(parse(d.log));
          res.replaceChildren(showTests(d));
          if (d.passed) {
            res.firstChild.firstChild.textContent = "Both examples match. Marked as solved.";
            S.put("p", key, {done: 1});
          }
        }, function (e) { res.replaceChildren(failure(e)); }).then(function () { busy(check, false); });
      }
    }
  };
})();
