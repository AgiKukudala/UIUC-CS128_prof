/* A blank editor with a compiler. The code is remembered in this browser. */
(function () {
  "use strict";
  var S = window.CS128, KEY = "cs128v2:playground", saved = null;
  try { saved = localStorage.getItem(KEY); } catch (e) { /* use the default */ }
  S.runner(document.querySelector("[data-playground]"), {
    code: saved || "#include <iostream>\n\nint main() {\n  std::cout << \"Hello\\n\";\n  return 0;\n}\n",
    inputs: true, tall: true,
    onChange: function (t) { try { localStorage.setItem(KEY, t); } catch (e) { /* not saved */ } },
  });
  S.ready.then(function () {
    var p = document.querySelector("[data-flags]");
    p.textContent = S.compiler ? S.compiler + ", " + S.flags + (S.checks ? ", plus checks for memory errors." : ". This compiler cannot check for memory errors.") :
      S.web ? "Compiled online by Compiler Explorer with clang++ as C++20, plus checks for memory errors." :
      "Start the site with “Start CS128 Site” to run code here.";
  });
})();
