/* The list of objectives: how far you are in each, and the next problem to do. */
(function () {
  "use strict";
  var S = window.CS128, el = S.el, box = document.querySelector("[data-next]");
  function paint() {
    var next = null, all = 0, total = 0;
    S.objectives.forEach(function (o) {
      var open = o.parts.filter(function (p) { return !S.partDone(o, p); }), done = o.parts.length - open.length;
      var row = document.querySelector('[data-goal="' + o.n + '"]');
      all += done;
      total += o.parts.length;
      if (!next && open.length) next = {o: o, part: open[0]};
      row.classList.toggle("done", !open.length);
      if (done) row.querySelector("[data-best]").textContent = done + " of " + o.parts.length + " done";
    });
    box.replaceChildren(el("p", {"class": "eyebrow", text: all + " of " + total + " problems done"}),
      el("h2", {text: next ? "Next: " + next.o.title : "You have done every problem"}),
      el("div", {"class": "actions"}, next ? el("a", {"class": "btn primary", href: next.o.href + "#" + next.part.id, text: all ? "Continue" : "Start with the first problem"}) :
        el("a", {"class": "btn primary", href: "review.html", text: "Keep it fresh in Review"})));
  }
  S.onChange(paint);
  paint();
})();
