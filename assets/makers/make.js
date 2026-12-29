/* Question makers for the Unlimited MCQ page. Each maker writes a new question every time: it picks
   the numbers and the shape of the code, works out the answer, and works out what a student gets who
   makes a typical mistake. "mcq.py check" compiles many samples of each and compares the real output.

   make(id, group, lesson, function (r) { return question; })
     group    1 to 10 for a Fall 2026 MP, or an exam area from mcq.py
     lesson   the lesson to reread, or 0 for the page of the MP
     r        random choices: int, pick, take, mix, chance
   A question has
     code + prints: [output, why]            "What does this print?"
     or ask + is: [answer, why]              any other question
     no: [[wrong answer, why], ...]          the first three that differ are used, so list extras
     lang, stdin, args                       as in _quiz
     check                                   how to prove an answer that is not the output of `code`
   A maker may return null to try other numbers. Backticks in texts mark code. */
(function () {
  "use strict";
  const S = window.CS128 = window.CS128 || {};
  const all = [], byId = {};

  function dice(next) {
    const r = {
      int: (a, b) => a + Math.floor(next() * (b - a + 1)),
      pick: a => a[Math.floor(next() * a.length)],
      chance: p => next() < (p === undefined ? .5 : p),
      mix: a => {
        a = [...a];
        for (let i = a.length - 1; i > 0; i--) { const j = r.int(0, i); [a[i], a[j]] = [a[j], a[i]]; }
        return a;
      },
      take: (a, n) => r.mix(a).slice(0, n),
    };
    return r;
  }
  function seeded(seed) {
    return () => {
      seed = seed + 0x6D2B79F5 | 0;
      let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  /* "a `int`" becomes "an `int`", since a maker does not know which name it will pick. */
  const article = s => s.replace(/\b([Aa]) (?=`[aeioAEIO])/g, "$1n ");
  const same = s => String(s).split("\n").map(l => l.trimEnd()).join("\n").trim().replace(/`/g, "");

  function draw(id, seed) {
    const r = dice(seed === undefined ? Math.random : seeded(seed));
    for (let i = 0; i < 500; i++) {
      const q = byId[id].fn(r);
      if (!q) continue;
      const right = q.prints || q.is, used = [same(right[0])], no = [];
      for (const w of q.no) {
        if (no.length < 3 && w && !used.includes(same(w[0]))) { used.push(same(w[0])); no.push(w); }
      }
      if (no.length === 3 && used[0]) {
        const tidy = w => [q.prints ? w[0] : article(w[0]), article(w[1])];
        return Object.assign({}, q, {ask: q.ask && article(q.ask), right: tidy(right), no: no.map(tidy)});
      }
    }
    throw new Error(id + " found no question with three different wrong answers");
  }

  const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const text = s => esc(s).replace(/`([^`]+)`/g, "<code>$1</code>");
  const WORDS = {
    k: "auto break case catch class const constexpr continue default delete do else explicit false for friend if namespace new nullptr operator override private public return static static_cast struct switch template this throw true try typename using virtual while",
    kt: "bool char double int size_t unsigned void",
  };
  const KIND = {};
  Object.keys(WORDS).forEach(c => WORDS[c].split(" ").forEach(w => { KIND[w] = c; }));
  function color(code) {
    const token = /(\/\/[^\n]*)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])+')|(#\w+[^\n]*)|\b(\d+(?:\.\d+)?)\b|([A-Za-z_]\w*)/g;
    let out = "", at = 0;
    for (const m of code.matchAll(token)) {
      const c = m[1] ? "c1" : m[2] ? "s" : m[3] ? "cp" : m[4] ? "mi" : KIND[m[5]];
      out += esc(code.slice(at, m.index)) + (c ? `<span class="${c}">${esc(m[0])}</span>` : esc(m[0]));
      at = m.index + m[0].length;
    }
    return out + esc(code.slice(at));
  }
  function block(code, lang, numbered) {
    let h = lang && lang !== "cpp" ? esc(code) : color(code);
    if (numbered) h = h.split("\n").map(l => `<span class="ln">${l}</span>`).join("\n");
    return `<pre class="qcode${numbered ? " numbered" : ""}"><code>${h}</code></pre>`;
  }

  /* What a question card needs (see quiz.js). */
  function item(id) {
    const q = draw(id), plain = !!q.prints;
    const option = s => /\n/.test(s) ? `<pre>${esc(s)}</pre>` : plain ? `<code>${esc(s)}</code>` : text(s);
    const ask = q.ask || "What does this print?", check = q.check || {};
    const run = q.args || q.lang && q.lang !== "cpp" ? "" : check.code || (q.prints || check.leaks !== undefined || check.asan ? q.code : "");
    return {
      k: "mcq", n: byId[id].n, ask: ask.split("\n\n").map(p => `<p>${text(p)}</p>`).join(""),
      code: q.code ? block(q.code, q.lang, /\bline \d/.test(ask)) : "", run, stdin: q.stdin || "",
      opts: [{h: option(q.right[0]), why: text(q.right[1]), ok: 1}, ...q.no.map(w => ({h: option(w[0]), why: text(w[1])}))],
    };
  }

  function make(id, group, lesson, fn) {
    if (byId[id]) throw new Error("two makers are called " + id);
    all.push(byId[id] = {id, group: String(group), n: lesson ? String(lesson).padStart(2, "0") : "", fn});
  }

  // ---- small things the makers share ----------------------------------------
  const range = (a, b) => Array.from({length: b - a + 1}, (_, i) => a + i);
  const sum = a => a.reduce((x, y) => x + y, 0);
  const code = c => String.fromCharCode(c);
  const list = a => a.join(", ");
  const sp = a => a.join(" ");
  const nth = n => n + (n % 10 === 1 && n !== 11 ? "st" : n % 10 === 2 && n !== 12 ? "nd" : n % 10 === 3 && n !== 13 ? "rd" : "th");
  S.makers = {all, byId, draw, item, make, range, sum, chr: code, list, sp, nth};
})();
