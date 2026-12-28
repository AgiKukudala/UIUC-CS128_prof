/* One objective: its problems in order, and which of them are done. */
(function () {
  "use strict";
  var S = window.CS128, el = S.el, o = S.byN[document.body.dataset.objective];

  function paint() {
    var done = 0;
    o.parts.forEach(function (p) {
      var ok = S.partDone(o, p), row = document.querySelector('[data-part="' + p.id + '"]');
      done += ok;
      row.classList.toggle("done", ok);
      row.setAttribute("aria-label", row.innerText.replace(/\s+/g, " ") + (ok ? ", done" : ""));
    });
    document.querySelector("[data-progress]").textContent = done === o.parts.length ? "All " + done + " problems done" : done + " of " + o.parts.length + " problems done";
    document.querySelector("[data-line]").style.width = 100 * done / o.parts.length + "%";
  }

  // A set of questions: misses come once more at the end, and the set is done when all have been right.
  function set(box) {
    var keys = box.dataset.set.split(" ");
    function left() { return keys.filter(function (k) { return !(S.get("q", k) || {}).r; }); }
    function round(ks, focus) { S.drill(box, {keys: ks, focus: focus, done: function () { summary(true); }}); }
    function summary(focus) {
      var rest = left(), right = keys.length - rest.length;
      var again = el("button", {type: "button", "class": rest.length ? "primary" : "link", text: rest.length ? "Answer the rest" : "Do it again",
        on: {click: function () { round(rest.length ? rest : keys, true); }}});
      box.replaceChildren(el("div", {"class": "deck-done"}, el("span", {text: rest.length ? right + " of " + keys.length + " answered right so far." :
        "All " + keys.length + " answered right. They come back in Review."}), again));
      if (focus) again.focus({preventScroll: true});
    }
    if (keys.some(function (k) { return S.get("q", k); })) summary(); else round(keys, false);
  }

  S.ready.then(function () {
    document.querySelectorAll("[data-exercise]").forEach(function (box) { S.exercise(box); });
    document.querySelectorAll("[data-set]").forEach(set);
    S.onChange(paint);
    paint();
    if (location.hash) { var at = document.getElementById(location.hash.slice(1)); if (at) at.scrollIntoView(); }   // the editors moved it
  });
})();
