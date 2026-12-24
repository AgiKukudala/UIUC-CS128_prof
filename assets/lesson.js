/* One lesson page: warm-up, checks, exercises, drill, problems, contents marks. */
(function () {
  "use strict";
  var S = window.CS128, el = S.el, n = document.body.dataset.lesson, lesson = S.byN[n];

  document.querySelectorAll("[data-deck]").forEach(S.deck);
  document.querySelectorAll("[data-exercise]").forEach(S.exercise);
  document.querySelectorAll("[data-vs]").forEach(S.vscode);
  S.put("ui", "last", {slug: lesson.slug, title: lesson.title}, true);

  // ---- warm-up: up to three questions that are due, from other lessons -------
  var warm = document.querySelector("[data-warmup]");
  S.ready.then(function () {
    var due = S.shuffle(S.due(n).slice(0, 12)).slice(0, 3);
    if (!due.length) return;
    S.load(due).then(function () {
      warm.hidden = false;
      var box = el("div", {});
      var intro = el("div", {"class": "warm-intro"},
        el("div", {}, el("h2", {text: "Warm up first"}), el("p", {text: S.plural(due.length, "question") + " from earlier lessons, due for another look."})),
        el("button", {type: "button", "class": "primary", text: "Start", on: {click: function () {
          warm.replaceChildren(box);
          S.drill(box, {keys: due, lesson: true, focus: true, done: function (r) {
            warm.replaceChildren(el("p", {"class": "deck-done", text: r.right + " of " + r.total + " right first time. On to the new material."}));
          }});
        }}}));
      warm.replaceChildren(intro);
    }).catch(function () { warm.hidden = true; });
  });

  // ---- drill at the end of the reading -----------------------------------------
  var drill = document.querySelector("[data-drill]");
  function drillIntro() {
    var recall = drill.dataset.drill.split(" ");
    var missed = lesson.q.map(function (id) { return n + "." + id; }).filter(function (k) {
      return recall.indexOf(k) === -1 && S.get("q", k) && !S.get("q", k).last;
    });
    var older = S.shuffle(S.due(n).slice(0, 10)).slice(0, 3);
    var again = recall.every(function (k) { return S.get("q", k); });
    var left = lesson.q.filter(function (id) { return recall.indexOf(n + "." + id) === -1 && !S.get("q", n + "." + id); }).length;
    var parts = [S.plural(recall.length, "question") + (again ? " on this lesson" : " you have not seen")];
    if (missed.length) parts.push(S.plural(missed.length, "miss", "misses"));
    if (older.length) parts.push(older.length + " from earlier lessons");
    drill.replaceChildren(el("div", {"class": "warm-intro"},
      el("div", {}, el("p", {text: parts.join(", ") + "."}),
        left ? el("p", {"class": "muted", text: "You skipped " + S.plural(left, "check") + " in the reading."}) : null),
      el("button", {type: "button", "class": "primary", text: again ? "Drill again" : "Start the drill", on: {click: function () {
        var keys = S.shuffle(recall.concat(missed, older));
        S.load(keys).then(function () {
          S.drill(drill, {keys: keys, focus: true, done: finished});
          S.scrollTo(drill);
        });
      }}})));
  }
  function finished(r) {
    drill.replaceChildren(el("div", {"class": "card end"},
      el("p", {"class": "big", text: r.right + " / " + r.total}),
      el("p", {text: r.missed.length ? "right first time. These need another look, and will be in your next review:" : "right first time. They come back tomorrow to make them stick."}),
      r.missed.length ? S.missedList(r.missed) : null,
      el("div", {"class": "actions"}, el("a", {"class": "btn primary", href: "#problems", text: "Go to the four problems"}),
        el("button", {type: "button", text: "Drill again", on: {click: drillIntro}}))));
  }
  S.ready.then(drillIntro);

  // ---- solved boxes and marks in the contents ------------------------------------
  document.querySelectorAll("[data-solved]").forEach(function (b) {
    b.addEventListener("change", function () { S.put("p", b.dataset.solved, {done: b.checked ? 1 : 0}); });
  });
  function paint() {
    document.querySelectorAll("[data-solved]").forEach(function (b) {
      b.checked = !!(S.get("p", b.dataset.solved) || {}).done;
      b.closest(".problem").classList.toggle("solved", b.checked);
    });
    document.querySelectorAll("[data-pmark]").forEach(function (a) {
      marks(a, [(S.get("p", a.dataset.pmark) || {}).done ? "ok" : ""]);
    });
    document.querySelectorAll("[data-marks]").forEach(function (a) {
      marks(a, a.dataset.marks.split(" ").filter(Boolean).map(function (m) {
        var r = S.get(m[0], m.slice(2));
        return !r ? "" : m[0] === "c" ? (r.done ? "ok" : "") : r.last ? "ok" : "bad";
      }));
    });
  }
  function marks(a, list) {
    var old = a.querySelector(".marks"), m = el("span", {"class": "marks", "aria-hidden": "true"}, list.map(function (c) { return el("i", {"class": c}); }));
    if (old) old.replaceWith(m); else a.appendChild(m);
  }
  S.onChange(paint);
  paint();

  // ---- where you are in the page ---------------------------------------------------
  var links = [].slice.call(document.querySelectorAll(".toc a")), spots = links.map(function (a) { return document.getElementById(decodeURIComponent(a.hash.slice(1))); });
  var waiting = false;
  function where() {
    waiting = false;
    var cur = 0;
    spots.forEach(function (s, i) { if (s && s.getBoundingClientRect().top <= 140) cur = i; });
    links.forEach(function (a, i) { if (i === cur) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current"); });
  }
  addEventListener("scroll", function () { if (!waiting) { waiting = true; requestAnimationFrame(where); } }, {passive: true});
  where();
  if (location.hash) {                                   // cards change the page height, so aim again
    var target = document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (target) target.scrollIntoView();
  }
})();
