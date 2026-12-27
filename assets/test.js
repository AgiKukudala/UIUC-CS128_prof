/* A practice test: timer, saved answers, grading, and the results by topic. */
(function () {
  "use strict";
  var S = window.CS128, el = S.el;
  var n = document.body.dataset.test, T = S.bank("t" + n), KEY = "test" + n;
  var $ = function (q, box) { return (box || document).querySelector(q); };
  var all = function (q, box) { return [].slice.call((box || document).querySelectorAll(q)); };
  var ids = Object.keys(T.items), frqs = Object.keys(T.frq);
  // a: chosen options, text: written answers, marks: rubric lines, start, done, best
  var rec, saving;
  function save(quiet) { S.put("ui", KEY, rec, quiet); }
  function solved(id) { return !!(T.code[id] && (S.get("c", "t" + n + "." + id) || {}).done); }
  function points(id) {
    if (solved(id)) return T.frqPoints;
    var m = rec.marks[id] || [];
    return m.filter(Boolean).length * T.frqPoints / T.frq[id].rubric.length;
  }
  function right(id) { return rec.a[id] === T.items[id].right; }
  function score() {
    var mcq = ids.filter(right).length * T.mcqPoints, frq = 0;
    frqs.forEach(function (id) { frq += points(id); });
    return {mcq: mcq, frq: frq, total: mcq + frq};
  }
  function answered() { return ids.filter(function (id) { return rec.a[id] !== undefined; }).length; }

  // ---- while the test is running ---------------------------------------------
  function tick() {
    var clock = $("[data-clock]"), running = rec.start && !rec.done;
    clock.hidden = !running;
    $("[data-start]").hidden = !!rec.start;
    if (!running) return;
    var left = Math.round((rec.start + T.minutes * 60000 - Date.now()) / 1000), late = left < 0, s = Math.abs(left);
    var h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, two = function (x) { return (x < 10 ? "0" : "") + x; };
    clock.classList.toggle("late", late);
    $("[data-time]").textContent = (late ? "Over by " : "") + (h ? h + ":" + two(m) : m) + ":" + two(s % 60);
    $("[data-answered]").textContent = answered() + " of " + ids.length + " answered";
  }
  function progress() {
    var open = ids.length - answered();
    $("[data-left]").textContent = rec.done ? "" : open ? S.plural(open, "multiple-choice question") + " without an answer." : "Every multiple-choice question has an answer.";
    tick();
  }

  // ---- after grading -------------------------------------------------------------
  function gradeMcq(id) {
    var card = document.getElementById("q-" + id), it = T.items[id], picked = rec.a[id], ok = right(id);
    all("label", card).forEach(function (l, i) {
      l.classList.add(i === it.right ? "right" : i === picked ? "wrong" : "dim");
      $("input", l).disabled = true;
    });
    var fb = el("div", {"class": "fb " + (ok ? "ok" : "bad"), "data-fb": ""}, el("b", {text: ok ? "Correct" : picked === undefined ? "No answer" : "Not this one"}));
    if (!ok && picked !== undefined) fb.appendChild(el("p", {html: it.why[picked]}));
    fb.appendChild(el("p", {html: (ok ? "" : "<b>The green one:</b> ") + it.why[it.right]}));
    fb.appendChild(el("details", {}, el("summary", {text: "Why the others are wrong"}), el("ul", {}, it.why.map(function (w, i) {
      return i === it.right || i === picked ? null : el("li", {html: '<span class="was">' + $("span", all("label", card)[i]).innerHTML + "</span> " + w});
    }))));
    card.appendChild(fb);
    var more = el("div", {"class": "actions", "data-fb": ""});
    if (it.run && (S.live || S.web)) more.appendChild(el("button", {type: "button", text: "Run this code", on: {click: function (e) {
      e.target.disabled = true;
      S.runInline(fb, it.run, {prelude: true});
    }}}));
    if (it.lesson) more.appendChild(el("a", {href: it.lesson.href, text: "Lesson: " + it.lesson.title}));
    if (more.firstChild) card.appendChild(more);
  }
  function gradeFrq(id) {
    var box = $("[data-grade]", document.getElementById("f-" + id)), f = T.frq[id], done = solved(id);
    var marks = rec.marks[id] = rec.marks[id] || f.rubric.map(function () { return false; });
    var sum = el("b", {});
    function show() { sum.textContent = points(id) + " of " + T.frqPoints + " points"; }
    show();
    box.hidden = false;
    box.replaceChildren(el("div", {"class": "card"},
      el("div", {"class": "card-top"}, el("p", {"class": "tag", text: "Grading"}), sum),
      f.answer ? el("details", {open: true}, el("summary", {text: "Model answer"}), el("div", {"class": "prose", html: f.answer})) :
        el("details", {}, el("summary", {text: "One solution"}), el("div", {"class": "code"}, el("div", {"class": "code-bar"}, el("span", {"class": "code-lang", text: T.code[id].title}),
          el("button", {"class": "copy", type: "button", text: "Copy"})), el("pre", {}, el("code", {text: T.code[id].solution})))),
      el("p", {text: done ? "Your code passes every test, so it gets full points. The rubric shows what the tests look for." :
        "Compare your answer with this one, and tick each line that yours gets right. Each is worth " + T.frqPoints / f.rubric.length + " points."}),
      el("div", {"class": "rubric"}, f.rubric.map(function (r, i) {
        var c = el("input", {type: "checkbox", on: {change: function () { marks[i] = c.checked; keepBest(); save(); show(); results(); }}});
        c.checked = done || !!marks[i];
        c.disabled = done;
        return el("label", {}, c, el("span", {html: r}));
      })),
      f.lesson ? el("a", {href: f.lesson.href, text: "Lesson: " + f.lesson.title}) : null));
  }
  function results() {
    var s = score(), box = $("[data-results]"), pass = s.total >= T.pass, by = {};
    function add(q, got, of) {
      q.topics.forEach(function (t) {
        var b = by[t] = by[t] || {got: 0, of: 0, lessons: {}};
        b.got += got; b.of += of;
        if (q.lesson && got < of) b.lessons[q.lesson.href] = q.lesson.title;
      });
    }
    ids.forEach(function (id) { add(T.items[id], right(id) ? T.mcqPoints : 0, T.mcqPoints); });
    frqs.forEach(function (id) { add(T.frq[id], points(id), T.frqPoints); });
    var weak = Object.keys(by).filter(function (t) { return by[t].got < by[t].of; }).sort(function (a, b) { return by[a].got / by[a].of - by[b].got / by[b].of; });
    var unmarked = frqs.filter(function (id) { return !solved(id) && !(rec.marks[id] || []).some(Boolean); }).length;
    box.hidden = false;
    box.replaceChildren(el("div", {"class": "card"},
      el("p", {"class": "tag", text: "Your score"}),
      el("p", {"class": "big", text: s.total + " / 100"}),
      el("p", {}, el("span", {"class": "score " + (pass ? "ok" : "bad"), text: pass ? "At or above the passing line of " + T.pass + "." : "Below the passing line of " + T.pass + "."}),
        " Multiple choice: " + s.mcq + " of " + ids.length * T.mcqPoints + ". Free response: " + s.frq + " of " + frqs.length * T.frqPoints + "."),
      unmarked ? el("p", {"class": "note bad", text: S.plural(unmarked, "free-response question") + " still at 0. Mark yours with the rubric below the question, and the score updates."}) : null,
      weak.length ? el("div", {}, el("h3", {text: "Study these next"}), el("ul", {"class": "missed"}, weak.map(function (t) {
        var L = by[t].lessons;
        return el("li", {}, el("div", {}, el("strong", {text: T.topics[t]}), " " + by[t].got + " of " + by[t].of + " points"),
          Object.keys(L).map(function (h, i) { return [i ? ", " : "", el("a", {href: h, text: L[h]})]; }).reduce(function (a, b) { return a.concat(b); }, []));
      }))) : el("p", {text: "Nothing missed. Go on to the next test."}),
      el("div", {"class": "actions"}, again())));
  }
  function again() {
    var sure = false, b = el("button", {type: "button", text: "Take it again", on: {click: function () {
      if (!sure) { sure = true; b.textContent = "Clear my answers and code?"; return; }
      frqs.forEach(function (id) { if (T.code[id]) S.put("c", "t" + n + "." + id, {tries: 0}, true); });
      rec = {a: {}, text: {}, marks: {}, best: rec.best};
      save();
      S.flush().then(function () { scrollTo(0, 0); location.reload(); });
    }}});
    return b;
  }
  function keepBest() { rec.best = Math.max(rec.best || 0, score().total); }
  function graded() {
    document.body.classList.remove("testing");
    $("[data-rules]").hidden = $("[data-finish-box]").hidden = true;
    all("[data-written]").forEach(function (t) { t.readOnly = true; });
    ids.forEach(gradeMcq);
    frqs.forEach(gradeFrq);
    results();
    progress();
  }

  // ---- set up ------------------------------------------------------------------------
  S.ready.then(function () {
    rec = Object.assign({a: {}, text: {}, marks: {}}, S.get("ui", KEY));
    all("[data-mcq]").forEach(function (card) {
      var id = card.dataset.mcq;
      all("input", card).forEach(function (r, i) {
        r.checked = rec.a[id] === i;
        r.addEventListener("change", function () { rec.a[id] = i; save(true); progress(); });
      });
    });
    all("[data-written]").forEach(function (t) {
      t.value = rec.text[t.dataset.written] || "";
      t.addEventListener("input", function () {
        rec.text[t.dataset.written] = t.value;
        clearTimeout(saving);
        saving = setTimeout(function () { save(true); }, 500);
      });
    });
    all("[data-exercise]").forEach(function (box) { S.exercise(box); });
    $("[data-start]").addEventListener("click", function () { rec.start = Date.now(); save(true); progress(); });
    var asked = false, finish = $("[data-finish]");
    finish.addEventListener("click", function () {
      var open = ids.length - answered();
      if (open && !asked) { asked = true; finish.textContent = "Grade with " + open + " unanswered?"; return; }
      rec.done = Date.now();
      keepBest();
      save();
      graded();
      S.scrollTo($("[data-results]"));
    });
    S.onChange(function () {                             // code that passes after grading counts too
      if (!rec.done) return;
      var before = rec.best;
      keepBest();
      if (rec.best !== before) save(true);
      frqs.forEach(function (id) { if (T.code[id] && solved(id)) gradeFrq(id); });
      results();
    });
    if (rec.done) graded(); else progress();
    setInterval(tick, 1000);
  });
})();
