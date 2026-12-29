/* Review: rounds of seven from everything you have met so far, oldest due first. */
(function () {
  "use strict";
  var S = window.CS128, el = S.el, main = document.querySelector("[data-review]"), ROUND = 7;

  function home() {
    var seen = S.seen(), due = S.due(), mastered = seen.filter(S.mastered).length;
    var missed = seen.filter(function (k) { return !S.get("q", k).last; });
    var weeks = {};
    seen.forEach(function (k) { var w = S.byN[k.slice(0, 2)].week; (weeks[w] = weeks[w] || []).push(k); });
    if (!seen.length) {
      main.replaceChildren(el("h1", {text: "Review"}), el("div", {"class": "card"},
        el("p", {text: "Nothing to review yet. Questions you answer in the lessons, objectives and unlimited MCQ come back here: missed ones straight away, the rest after 1, 3, 7, 16 and 35 days."}),
        el("div", {"class": "actions"}, el("a", {"class": "btn primary", href: "index.html", text: "Go to the lessons"}))));
      return;
    }
    var pick = el("select", {"aria-label": "Week or objectives"}, Object.keys(weeks).map(function (w) { return el("option", {value: w, text: S.weekName(w) + " (" + weeks[w].length + ")"}); }));
    main.replaceChildren(
      el("h1", {text: "Review"}),
      el("div", {"class": "card"},
        el("p", {"class": "big", text: String(due.length)}),
        el("p", {text: due.length ? "due now, in rounds of " + ROUND + "." : "due now. You are caught up; the next one is due " + when(seen) + "."}),
        el("div", {"class": "actions"},
          el("button", {type: "button", "class": "primary", disabled: !due.length, text: "Start review", on: {click: function () { round(S.due(), "due"); }}}),
          el("button", {type: "button", text: "Practice anything you have seen", on: {click: function () { round(S.shuffle(seen), "any"); }}}))),
      el("div", {"class": "mastery"},
        el("div", {"class": "mbar"}, el("i", {"class": "m", style: "width:" + 100 * mastered / seen.length + "%"}), el("i", {"class": "l", style: "width:" + 100 * (seen.length - mastered) / seen.length + "%"})),
        el("p", {"class": "muted", text: mastered + " mastered (right twice), " + (seen.length - mastered) + " still learning, " + seen.length + " met so far."})),
      el("div", {"class": "card"}, el("h2", {text: "Choose what to practice"}),
        el("div", {"class": "actions"}, pick, el("button", {type: "button", text: "Practice these", on: {click: function () { round(S.shuffle(weeks[pick.value]), "week"); }}}),
          el("button", {type: "button", disabled: !missed.length, text: "Only my last misses (" + missed.length + ")", on: {click: function () { round(S.shuffle(missed), "missed"); }}}))));
  }
  function when(seen) {
    var next = Math.min.apply(null, seen.map(function (k) { return S.get("q", k).due; }));
    var days = Math.round((new Date(next).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 86400000);
    return days <= 0 ? "later today" : days === 1 ? "tomorrow" : "in " + days + " days";
  }
  function round(keys, mode) {
    var now = keys.slice(0, ROUND), rest = keys.slice(ROUND);
    S.load(now).then(function () {
      var box = el("div", {});
      main.replaceChildren(el("div", {"class": "row-top"}, el("h1", {text: "Review"}), el("button", {type: "button", text: "Stop", on: {click: home}})), box);
      S.drill(box, {keys: S.shuffle(now), lesson: true, focus: true, done: function (r) {
        var more = mode === "due" ? S.due().filter(function (k) { return now.indexOf(k) === -1; }) : rest;
        box.replaceChildren(el("div", {"class": "card end"},
          el("p", {"class": "big", text: r.right + " / " + r.total}), el("p", {text: "right first time."}),
          r.missed.length ? S.missedList(r.missed) : null,
          el("div", {"class": "actions"},
            more.length ? el("button", {type: "button", "class": "primary", text: "Next round (" + more.length + " left)", on: {click: function () { round(more, mode); }}}) : null,
            el("button", {type: "button", "class": more.length ? "" : "primary", text: "Done", on: {click: home}}))));
      }});
    });
  }
  S.ready.then(home);
})();
