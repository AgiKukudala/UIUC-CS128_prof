/* Unlimited MCQ: batches that go on until every question was answered right twice in total. The
   questions come from the lessons (mcq-pool.js) and from makers that write new ones (makers/). */
(function () {
  "use strict";
  var S = window.CS128, el = S.el, box = document.querySelector("[data-mcq]"), M = S.makers;
  var SIZES = [5, 10, 15, 20, 25, 50], MP_SHARE = .8;
  var groups = {}, parts = {mp: [], exam: []}, origin = {};
  S.pool.forEach(function (g) {
    g.made = M.all.filter(function (m) { return m.group === g.id; }).map(function (m) { return "mk." + m.id; });
    g.name = g.part === "mp" ? "MP " + g.id + ": " + g.title : g.title;
    groups[g.id] = g;
    parts[g.part].push(g);
    g.keys.concat(g.made).forEach(function (k) { origin[k] = origin[k] || g; });
  });
  function isMade(k) { return k.slice(0, 3) === "mk."; }
  function record(k) { return S.get("q", k) || {r: 0, w: 0}; }
  function unique(a) { return a.filter(function (k, i) { return a.indexOf(k) === i; }); }
  function keysOf(gs) { return Array.from(new Set([].concat.apply([], gs.map(function (g) { return g.keys.concat(g.made); })))); }

  // ---- what the reader chose, kept in this browser ------------------------------
  var KEY = "cs128v2:mcq", choice = {topic: "mix", size: 10};
  try { Object.assign(choice, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) { /* start fresh */ }
  if (SIZES.indexOf(choice.size) === -1) choice.size = 10;
  if (!groups[choice.topic] && ["mix", "mp", "exam", "missed"].indexOf(choice.topic) === -1) choice.topic = "mix";
  function choose(k, v) {
    choice[k] = v;
    try { localStorage.setItem(KEY, JSON.stringify(choice)); } catch (e) { /* only for this visit */ }
  }
  function topicGroups() {
    return choice.topic === "mp" ? parts.mp : choice.topic === "exam" ? parts.exam : groups[choice.topic] ? [groups[choice.topic]] : S.pool;
  }
  function missed() {
    return keysOf(S.pool).filter(function (k) { var q = record(k); return q.w && !q.last; });
  }

  // ---- dealing a batch ------------------------------------------------------------
  // Topics take turns, so that a batch is spread over them. In each topic, a fixed question and a
  // self-writing one take turns. Questions that are not mastered come first; when none is left, the
  // mastered ones come back, so there is always a next batch.
  var turns = {}, kindTurn = {};
  function nextGroup(gs, name) {
    var t = turns[name] = (turns[name] || []).filter(function (g) { return gs.indexOf(g) !== -1; });
    if (!t.length) t = turns[name] = S.shuffle(gs);
    return t.shift();
  }
  function takeFrom(g, used, fresh) {
    function left(keys) { return keys.filter(function (k) { return !used[k] && (!fresh || !S.mastered(k)); }); }
    var made = kindTurn[g.id] = !(g.id in kindTurn ? kindTurn[g.id] : Math.random() < .5);
    var a = left(made ? g.made : g.keys), b = left(made ? g.keys : g.made), from = a.length ? a : b;
    return from.length ? from[Math.floor(Math.random() * from.length)] : null;
  }
  function deal(gs, n, name, used) {
    var out = [];
    [true, false].forEach(function (fresh) {
      for (var idle = 0; out.length < n && idle < gs.length;) {
        var k = takeFrom(nextGroup(gs, name), used, fresh);
        if (k) { used[k] = 1; out.push(k); idle = 0; } else idle++;
      }
    });
    return out;
  }
  function draw(n) {
    var used = {};
    if (choice.topic === "missed") return S.shuffle(missed()).slice(0, n);
    if (choice.topic !== "mix") return S.shuffle(deal(topicGroups(), n, choice.topic, used));
    var mp = Math.round(n * MP_SHARE);
    return S.shuffle(deal(parts.mp, mp, "mp", used).concat(deal(parts.exam, n - mp, "exam", used)));
  }

  // ---- a batch ----------------------------------------------------------------------
  var batch = [], queue = [], round = 0, roundSize = 0, asked = 0, right = 0, number = 0, visit = 0;
  function open(e) { return e.right < e.need; }
  function begin() {
    var now = ++visit, keys = draw(choice.size);
    if (!keys.length) { nothing(); return; }
    S.load(keys.filter(function (k) { return !isMade(k); })).then(function () {
      if (now !== visit) return;                           // another topic was chosen meanwhile
      number++;
      round = asked = right = 0;
      batch = keys.map(function (k) {
        var had = record(k).r;                             // twice in total; once more if it was mastered already
        return {key: k, right: 0, need: had >= 2 ? 1 : 2 - had, misses: 0, item: null};
      });
      nextRound(null);
      show(true);
    }, function () { box.replaceChildren(bar(), el("div", {"class": "card"}, el("p", {text: "The questions did not load. Check your connection and try again."}), el("div", {"class": "actions"}, button("Try again", begin, "primary")))); });
  }
  function nextRound(last) {
    round++;
    queue = S.shuffle(batch.filter(open));
    if (queue.length > 1 && queue[0] === last) queue.push(queue.shift());
    roundSize = queue.length;
  }
  function button(text, fn, cls) { return el("button", {type: "button", "class": cls || "", text: text, on: {click: fn}}); }

  function show(first) {
    var e = queue.shift(), g = origin[e.key], mine = choice.topic === "mix" || choice.topic === "mp" || choice.topic === "exam" || choice.topic === "missed" ? g : groups[choice.topic];
    e.item = isMade(e.key) ? M.item(e.key.slice(3)) : S.item(e.key);
    if (isMade(e.key) && !e.item.n) e.item.from = {title: g.part === "mp" ? g.name : "the prof exam guide", href: g.href};
    var card = S.card(e.key, {
      item: e.item, lesson: true, label: mine.part === "mp" ? mine.name : "Prof exam: " + mine.title,
      next: "Next question",
      onAnswer: function (ok) {
        asked++;
        if (ok) { right++; e.right++; } else e.misses++;
        var btn = card.node.querySelector(".actions .primary"), done = !batch.some(open);
        btn.firstChild.textContent = (queue.length ? "Next question" : done ? "See the batch" : "Next round") + " ";
        card.node.querySelector(".fb").appendChild(el("p", {"class": "muted", text: !open(e) ? "Done: right twice in total." :
          ok ? "One more right answer and this one is done." : isMade(e.key) ? "This one comes back in the next round, with new numbers." : "This one comes back in the next round."}));
        paint();
      },
      onNext: function () {
        if (!queue.length) {
          if (!batch.some(open)) { finish(); return; }
          nextRound(e);
        }
        show();
      },
    });
    var state = el("div", {"class": "batch"});
    function paint() {
      var n = batch.filter(function (x) { return !open(x); }).length;
      state.replaceChildren(
        el("div", {"class": "mbar", role: "img", "aria-label": n + " of " + batch.length + " questions done"}, el("i", {"class": "m", style: "width:" + 100 * n / batch.length + "%"})),
        el("p", {"class": "muted", text: "Batch " + number + ", round " + round + ": question " + (roundSize - queue.length) + " of " + roundSize + ". Done: " + n + " of " + batch.length + "." + (asked ? " Right: " + right + " of " + asked + "." : "")}));
      total();
    }
    box.replaceChildren(bar(), state, card.node);
    paint();
    if (first !== true) { card.focus(); var y = box.getBoundingClientRect(); if (y.top < 60 || card.node.getBoundingClientRect().top > innerHeight * .6) S.scrollTo(state); }
    else card.focus();
  }

  function finish() {
    var bad = batch.filter(function (e) { return e.misses; }).sort(function (a, b) { return b.misses - a.misses; });
    var go = button("Next batch", begin, "primary");
    box.replaceChildren(bar(), el("div", {"class": "card end", tabindex: "-1"},
      el("p", {"class": "big", text: batch.length + " / " + batch.length}),
      el("p", {text: "Batch done, with " + right + " right in " + S.plural(asked, "answer") + " over " + S.plural(round, "round") + "."}),
      el("div", {"class": "actions"}, go),
      bad.length ? el("div", {}, el("h2", {text: "Missed along the way"}), el("ul", {"class": "missed"}, bad.map(function (e) {
        var l = e.item.from || S.byN[e.item.n || e.key.slice(0, 2)], ok = e.item.opts.filter(function (o) { return o.ok; })[0];
        return el("li", {}, el("div", {html: e.item.ask}), e.item.code ? el("div", {html: e.item.code}) : null,
          el("details", {}, el("summary", {text: "Answer"}), el("div", {html: ok.h}), el("p", {html: ok.why})),
          el("a", {href: S.link(l) + (e.item.at ? "#" + e.item.at : ""), text: "Reread: " + l.title}));
      }))) : null));
    total();
    go.focus({preventScroll: true});
    var r = box.getBoundingClientRect();
    if (r.top < 60) S.scrollTo(box);
  }
  function nothing() {
    box.replaceChildren(bar(), el("div", {"class": "card"}, el("p", {text: "You have no open misses. Every question you got wrong has been answered right since."}),
      el("div", {"class": "actions"}, button("Mixed questions", function () { choose("topic", "mix"); begin(); }, "primary"))));
    total();
  }

  // ---- topic, batch size and progress over the whole topic ----------------------------
  var progress = el("div", {"class": "mastery"});
  function total() {
    var keys = choice.topic === "missed" ? keysOf(S.pool) : keysOf(topicGroups()), n = keys.length;
    var done = keys.filter(S.mastered).length, some = keys.filter(function (k) { var q = record(k); return q.r + q.w > 0; }).length - done;
    progress.replaceChildren(
      el("div", {"class": "mbar", "aria-hidden": "true"}, el("i", {"class": "m", style: "width:" + 100 * done / n + "%"}), el("i", {"class": "l", style: "width:" + 100 * some / n + "%"})),
      el("p", {"class": "muted", text: done + " mastered, " + some + " started, " + (n - done - some) + " new, of " + n.toLocaleString("en-US") + " in " + (choice.topic === "mix" || choice.topic === "missed" ? "all topics" : "this topic") + "."}));
    var o = box.querySelector("option[value=missed]");
    if (o) o.textContent = "My misses (" + missed().length + ")";
  }
  function bar() {
    function option(v, t) { return el("option", {value: v, text: t, selected: String(choice.topic) === v}); }
    var topic = el("select", {id: "mcq-topic", on: {change: function () { choose("topic", topic.value); begin(); }}},
      option("mix", "Mixed: 80% MP topics, 20% prof exam"), option("mp", "All MP topics"), option("exam", "All prof exam topics"), option("missed", "My misses"),
      el("optgroup", {label: "Topics of one MP"}, parts.mp.map(function (g) { return option(g.id, g.name); })),
      el("optgroup", {label: "Prof exam"}, parts.exam.map(function (g) { return option(g.id, g.title); })));
    var size = el("select", {id: "mcq-size", on: {change: function () { choose("size", +size.value); if (!asked) begin(); }}},
      SIZES.map(function (n) { return el("option", {value: n, text: String(n), selected: n === choice.size}); }));
    return el("div", {"class": "mcq-bar"}, el("label", {}, "Topic", topic), el("label", {}, "Batch size", size), progress);
  }
  S.ready.then(begin);
})();
