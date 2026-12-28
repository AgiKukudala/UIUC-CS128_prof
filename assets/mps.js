/* Machine problems: the program on a problem's page, and the progress shown in the list. */
(function () {
  "use strict";
  var S = window.CS128;
  function paint() {
    document.querySelectorAll("[data-mp]").forEach(function (row) {
      var r = S.get("c", row.dataset.mp);
      if (!r) return;
      row.classList.toggle("done", !!r.done);
      if (r.done || r.tries || r.code) row.querySelector("[data-best]").textContent = r.done ? "Solved" : "In progress";
    });
  }
  S.ready.then(function () {
    document.querySelectorAll("[data-exercise]").forEach(function (box) { S.exercise(box); });
    S.onChange(paint);
    paint();
  });
})();
