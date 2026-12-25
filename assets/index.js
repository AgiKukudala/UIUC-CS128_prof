/* The lesson list: what to do next, and progress per lesson. */
(function () {
  "use strict";
  var S = window.CS128, el = S.el, today = document.querySelector("[data-today]");
  function paint() {
    var due = S.due().length, tot = {q: 0, right: 0, c: 0, code: 0, probs: 0}, next = null, started = false;
    S.lessons.forEach(function (l) {
      var s = S.lessonStats(l), row = document.querySelector('[data-row="' + l.n + '"]');
      tot.q += s.q; tot.right += s.right; tot.c += s.c; tot.code += s.code; tot.probs += s.probs;
      started = started || s.started;
      if (!next && !s.finished) next = l;
      if (!row) return;
      row.classList.toggle("done", s.finished);
      row.querySelector("[data-meter]").replaceChildren(
        bar("Questions", s.right, s.q), bar("Exercises", s.code, s.c), bar(S.web ? "Problems" : "VS Code", s.probs, 4));
    });
    var last = S.get("ui", "last"), resume = last && S.lessons.filter(function (l) { return l.slug === last.slug; })[0];
    if (resume && !S.lessonStats(resume).finished) next = resume;
    today.replaceChildren(
      el("div", {"class": "go"},
        el("p", {"class": "eyebrow", text: started ? "Pick up where you left off" : "Start here"}),
        el("h2", {text: next ? next.title : "Every lesson is done"}),
        el("div", {"class": "actions"},
          next ? el("a", {"class": "btn primary", href: "lessons/" + next.slug + ".html", text: started ? "Continue reading" : "Start lesson 1"}) : null,
          due ? el("a", {"class": "btn", href: "review.html", text: "Review " + S.plural(due, "question")}) : null)),
      el("dl", {"class": "totals"},
        stat(tot.right, tot.q, "questions answered right"), stat(tot.code, tot.c, "exercises solved here"), stat(tot.probs, S.lessons.length * 4, S.web ? "problems solved" : "problems done in VS Code")));
  }
  function stat(a, b, label) {
    return el("div", {role: "presentation"}, el("dt", {text: label}), el("dd", {}, el("b", {text: String(a)}), " / " + b),
      el("span", {"class": "line"}, el("i", {style: "width:" + (b ? 100 * a / b : 0) + "%"})));
  }
  function bar(label, a, b) {
    return el("span", {"class": a === b ? "full" : "", title: label + ": " + a + " of " + b}, el("i", {style: "width:" + (b ? 100 * a / b : 0) + "%"}));
  }
  S.onChange(paint);
  paint();
})();
