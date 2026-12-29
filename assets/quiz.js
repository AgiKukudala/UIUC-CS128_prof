/* Question cards, the checks inside a lesson, and the drill (rounds with misses at the end). */
(function () {
  "use strict";
  var S = window.CS128, el = S.el;
  var active = null;                                     // the card the number keys talk to

  // ---- one question ----------------------------------------------------------
  // opts: label, retry, lesson (show where it is from), next (button text), onAnswer(ok), onNext(),
  // item (a question that is in no bank, see makers/make.js)
  S.card = function (key, opts) {
    var it = opts.item || S.item(key), answered = false, card, foot, buttons = [];
    var lesson = it.from || S.byN[it.n || key.slice(0, 2)];
    card = el("div", {"class": "card", tabindex: "-1", "data-key": key},
      el("div", {"class": "card-top"}, el("p", {"class": "tag" + (opts.retry ? " retry" : ""), text: opts.retry ? "Try again" : opts.label || "Question"}),
        opts.pips || null),
      el("div", {"class": "ask", html: it.ask}),
      it.code ? el("div", {html: it.code}) : null);

    function finish(ok, picked) {
      answered = true;
      S.answer(key, ok);
      var fb = el("div", {"class": "fb " + (ok ? "ok" : "bad"), role: "status"});
      if (it.k === "mcq") {
        var right = it.opts.filter(function (o) { return o.ok; })[0];
        fb.appendChild(el("b", {text: ok ? "Correct" : "Not this one"}));
        if (!ok) {
          fb.appendChild(el("p", {html: picked.why}));
          fb.appendChild(el("p", {"class": "rightwhy", html: "<b>The green one:</b> " + right.why}));
        } else fb.appendChild(el("p", {html: right.why}));
        var others = it.opts.filter(function (o) { return !o.ok && o !== picked; });
        if (others.length) fb.appendChild(el("details", {}, el("summary", {text: ok ? "Why the others are wrong" : "Why the rest are wrong"}),
          el("ul", {}, others.map(function (o) { return el("li", {html: '<span class="was">' + o.h + "</span> " + o.why}); }))));
      } else {
        fb.appendChild(el("b", {text: ok ? "Correct" : "Not quite"}));
        if (!ok) fb.appendChild(el("p", {}, "Answer: ", el("code", {text: it.answers[0]})));
        fb.appendChild(el("p", {html: it.why}));
        if (!ok && picked) fb.appendChild(el("button", {type: "button", "class": "link", text: "My answer means the same thing, count it", on: {click: function (e) {
          S.answer(key, true);
          e.target.replaceWith(el("p", {"class": "muted", text: "Counted as right."}));
          if (opts.onAnswer) opts.onAnswer(true, true);
        }}}));
      }
      card.appendChild(fb);
      foot = el("div", {"class": "actions"},
        el("button", {type: "button", "class": "primary", html: (opts.next || "Next") + " <kbd>↵</kbd>", on: {click: function () { opts.onNext && opts.onNext(); }}}));
      if (it.run && S.runInline) foot.appendChild(el("button", {type: "button", text: "Run this code", on: {click: function (e) {
        e.target.disabled = true;
        S.runInline(card, it.run, {stdin: it.stdin || "", prelude: true});
      }}}));
      if (opts.lesson && it.at) foot.appendChild(el("a", {href: S.link(lesson) + "#" + it.at, text: "Reread this part"}));
      card.appendChild(foot);
      if (opts.onAnswer) opts.onAnswer(ok);
      active = api;
      if (it.k === "type") foot.firstChild.focus({preventScroll: true});
      var box = foot.getBoundingClientRect();
      if (box.bottom > innerHeight - 8) S.scrollTo(foot, "nearest");
    }

    if (it.k === "mcq") {
      var list = el("div", {"class": "choices", role: "group", "aria-label": "Answers"});
      S.shuffle(it.opts).forEach(function (o, i) {
        var b = el("button", {type: "button"}, el("kbd", {text: String(i + 1)}), el("span", {html: o.h}));
        b.addEventListener("click", function () {
          if (answered) return;
          buttons.forEach(function (x) {
            x.b.disabled = true;
            x.b.classList.add(x.o.ok ? "right" : x.o === o ? "wrong" : "dim");
          });
          finish(!!o.ok, o);
        });
        buttons.push({b: b, o: o});
        list.appendChild(b);
      });
      card.appendChild(list);
    } else {
      var input = el("input", {type: "text", "aria-label": "Your answer", placeholder: it.free ? "What it prints" : "Your answer",
        autocomplete: "off", autocapitalize: "off", autocorrect: "off", spellcheck: "false"});
      var form = el("form", {"class": "typed"}, input, el("button", {type: "submit", "class": "primary", text: "Check"}));
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        if (answered || !input.value.trim()) return;
        var got = same(input.value, it.free), ok = it.answers.some(function (a) { return same(a, it.free) === got; });
        input.readOnly = true;
        input.classList.add(ok ? "right" : "wrong");
        form.lastChild.remove();
        finish(ok, input.value);
      });
      card.appendChild(form);
    }
    if (opts.lesson) card.appendChild(el("p", {"class": "from"}, "From ", el("a", {href: S.link(lesson), text: lesson.title})));

    var api = {
      node: card,
      pick: function (i) { if (!answered && buttons[i]) buttons[i].b.click(); },
      next: function () { if (answered && opts.onNext) opts.onNext(); },
      focus: function () { active = api; if (it.k === "type") input.focus({preventScroll: true}); },
    };
    card.addEventListener("pointerdown", function () { active = api; });
    card.addEventListener("pointerenter", function () { active = api; });
    card.addEventListener("focusin", function () { active = api; });
    return api;
  };

  // Typed answers: spacing between symbols and a final semicolon do not matter.
  function same(s, free) {
    s = s.trim().replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, " ");
    if (free) return s;
    return s.replace(/;$/, "").replace(/ ?([^\w\s]) ?/g, "$1").trim();
  }

  document.addEventListener("keydown", function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey || !active || !active.node.isConnected) return;
    var t = e.target;
    if (t.closest && t.closest("input:not([readonly]), textarea, select, [contenteditable], .cm-editor")) return;
    var r = active.node.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight) return;      // not on screen: leave the keys alone
    if (/^[1-4]$/.test(e.key)) { active.pick(+e.key - 1); e.preventDefault(); }
    else if (e.key === "Enter" && !(t.closest && t.closest("button, a, summary"))) { active.next(); e.preventDefault(); }
  });

  function pips(marks, at) {
    var p = el("span", {"class": "pips", "aria-label": "Question " + (at + 1) + " of " + marks.length});
    marks.forEach(function (m, i) { p.appendChild(el("i", {"class": (m === 1 ? "ok" : m === 0 ? "bad" : "") + (i === at ? " now" : "")})); });
    return p;
  }

  // ---- checks between sections -------------------------------------------------
  S.deck = function (box) {
    var keys = box.dataset.deck.split(" ").filter(Boolean);
    var marks, at;
    function show(first) {
      var card = S.card(keys[at], {
        label: keys.length > 1 ? "Check " + (at + 1) + " of " + keys.length : "Check yourself",
        pips: keys.length > 1 ? pips(marks, at) : null,
        next: at + 1 < keys.length ? "Next question" : "Keep reading",
        onAnswer: function (ok) { marks[at] = ok ? 1 : 0; },
        onNext: function () {
          at++;
          if (at < keys.length) { show(); return; }
          summary();
          var n = box.nextElementSibling;
          if (n) S.scrollTo(n);
        },
      });
      box.replaceChildren(card.node);
      if (!first) { card.focus(); var r = box.getBoundingClientRect(); if (r.top < 60 || r.top > innerHeight * .6) S.scrollTo(box); }
    }
    function start(all) {
      marks = keys.map(function (k) { var q = S.get("q", k); return !all && q ? q.last : null; });
      at = Math.max(0, marks.indexOf(null));
      show(true);
    }
    function summary() {
      var right = keys.filter(function (k) { return (S.get("q", k) || {}).last; }).length;
      box.replaceChildren(el("div", {"class": "deck-done"},
        pips(keys.map(function (k) { return (S.get("q", k) || {}).last; }), -1),
        el("span", {text: right === keys.length ? (keys.length === 1 ? "Checked" : (keys.length === 2 ? "Both" : "All " + keys.length) + " right") :
          right + " of " + keys.length + " right. The rest come back in the drill."}),
        el("button", {type: "button", "class": "link", text: "Try again", on: {click: function () { start(true); }}})));
    }
    if (keys.every(function (k) { return S.get("q", k); })) summary(); else start();
  };

  // ---- drill: a round, then the misses once more ---------------------------------
  // opts: keys, lesson (show sources), done(result, box)
  S.drill = function (box, opts) {
    var queue = opts.keys.map(function (k) { return {k: k}; });
    var total = queue.length, marks = queue.map(function () { return null; }), missed = [], i = 0;
    function show(first) {
      var q = queue[i];
      var card = S.card(q.k, {
        label: q.retry ? "" : (i + 1) + " of " + total,
        retry: q.retry, pips: pips(marks, q.retry ? q.slot : i), lesson: opts.lesson,
        next: i + 1 < queue.length ? "Next question" : "Finish",
        onAnswer: function (ok, fixed) {
          if (q.retry) { if (ok) marks[q.slot] = 1; return; }
          marks[i] = ok ? 1 : 0;
          if (!ok) { missed.push(q.k); queue.push({k: q.k, retry: true, slot: i}); }
          else if (fixed) { missed.pop(); queue.pop(); }
          var btn = card.node.querySelector(".actions .primary");
          if (btn) btn.firstChild.textContent = (i + 1 < queue.length ? "Next question" : "Finish") + " ";
        },
        onNext: function () {
          i++;
          if (i < queue.length) show();
          else opts.done({total: total, right: total - missed.length, missed: missed}, box);
        },
      });
      box.replaceChildren(card.node);
      if (!first) { card.focus(); var r = box.getBoundingClientRect(); if (r.top < 60 || r.top > innerHeight * .5) S.scrollTo(box); }
      else if (opts.focus) card.focus();
    }
    show(true);
  };

  S.missedList = function (keys) {
    return el("ul", {"class": "missed"}, keys.map(function (k) {
      var it = S.item(k), l = S.byN[k.slice(0, 2)];
      return el("li", {}, el("div", {html: it.ask}),
        el("a", {href: S.link(l) + (it.at ? "#" + it.at : ""), text: "Reread: " + (it.sec ? it.sec.replace(/`/g, "") : l.title)}));
    }));
  };
})();
