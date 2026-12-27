/* The list of practice tests: best score, or how far you got. */
(function () {
  "use strict";
  var S = window.CS128;
  function paint() {
    document.querySelectorAll("[data-test-row]").forEach(function (row) {
      var r = S.get("ui", "test" + row.dataset.testRow);
      if (!r) return;
      var open = !r.done && Object.keys(r.a || {}).length;
      if (r.best !== undefined || open) row.querySelector("[data-best]").textContent = open ? "In progress" : "Best: " + r.best;
      row.classList.toggle("done", r.best >= 80);
    });
  }
  S.onChange(paint);
  paint();
})();
