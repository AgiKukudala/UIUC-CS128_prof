/* Shared by every page: theme, saved progress, the review schedule, and calls to the local server. */
(function () {
  "use strict";
  var S = window.CS128 = window.CS128 || {lessons: []};
  var DAY = 86400000;
  var GAPS = [0, 1, 3, 7, 16, 35];            // days until a question returns, by how often it went well
  var KEY = "cs128v2:state";
  var root = document.documentElement;
  var meta = document.querySelector('meta[name="cs128-token"]');
  var token = meta ? meta.content : "";

  S.base = document.body && document.body.classList.contains("lesson") ? "../" : "";
  S.live = /^http/.test(location.protocol) && token.indexOf("__") !== 0;
  S.web = /^http/.test(location.protocol) && !S.live;   // the copy on the web: web.js compiles there
  var SETUP = "https://github.com/AgiKukudala/UIUC-CS128_prof#get-started";
  S.mac = /Mac|iPhone|iPad/.test(navigator.platform);
  S.runKeys = " <kbd>" + (S.mac ? "⌘↵" : "Ctrl ↵") + "</kbd>";
  S.weekName = function (w) { return w === "objectives" ? "Objectives" : +w === 16 ? "Extra" : "Week " + w; };
  S.link = function (l) { return S.base + (l.href || "lessons/" + l.slug + ".html"); };
  S.byN = {};
  S.lessons.concat(S.objectives || []).forEach(function (l) { S.byN[l.n] = l; });

  // ---- small helpers -------------------------------------------------------
  S.el = function (tag, attrs) {
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === "html") e.innerHTML = attrs[k];
      else if (k === "text") e.textContent = attrs[k];
      else if (k === "on") Object.keys(attrs.on).forEach(function (n) { e.addEventListener(n, attrs.on[n]); });
      else if (attrs[k] !== null && attrs[k] !== undefined && attrs[k] !== false) e.setAttribute(k, attrs[k] === true ? "" : attrs[k]);
    });
    for (var i = 2; i < arguments.length; i++) {
      [].concat(arguments[i]).forEach(function (c) {
        if (c !== null && c !== undefined && c !== false) e.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
      });
    }
    return e;
  };
  S.shuffle = function (a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1)), t = a[i];
      a[i] = a[j]; a[j] = t;
    }
    return a;
  };
  S.plural = function (n, one, many) { return n + " " + (n === 1 ? one : many || one + "s"); };
  S.scrollTo = function (node, block) {
    var calm = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    node.scrollIntoView({behavior: calm ? "auto" : "smooth", block: block || "start"});
  };

  // ---- light and dark --------------------------------------------------------
  // Each mode has three variants, whose colors are in site.css. The first is the default. The
  // script in each page's head applies the saved choice before anything is drawn.
  var LOOKS = {light: ["paper", "white", "sepia"], dark: ["slate", "navy", "black"]};
  var system = matchMedia("(prefers-color-scheme: dark)"), picks = {}, chosen = {};
  function saved(k) { try { return localStorage.getItem("cs128v2:" + k); } catch (e) { return null; } }
  function save(k, v) { chosen[k] = v; try { localStorage.setItem("cs128v2:" + k, v); } catch (e) { /* not saved */ } }
  function paintLook() {
    var mode = saved("theme") || chosen.theme || (system.matches ? "dark" : "light"), look = saved(mode) || chosen[mode];
    root.dataset.theme = mode;
    root.dataset.look = LOOKS[mode].indexOf(look) === -1 ? LOOKS[mode][0] : look;
    if (picks[root.dataset.look]) picks[root.dataset.look].checked = true;
  }
  var toggle = document.querySelector("[data-theme-toggle]"), colors = document.querySelector("[data-colors]");
  if (toggle) toggle.addEventListener("click", function () {
    save("theme", root.dataset.theme === "dark" ? "light" : "dark");
    paintLook();
  });
  if (colors && "popover" in root) {
    document.body.appendChild(S.el("div", {"class": "palette", id: "palette", popover: "auto"}, Object.keys(LOOKS).map(function (mode) {
      return S.el("fieldset", {}, S.el("legend", {text: mode === "light" ? "Light" : "Dark"}), LOOKS[mode].map(function (look) {
        picks[look] = S.el("input", {type: "radio", name: "look", value: look, on: {change: function () {
          save("theme", mode);
          save(mode, look);
          paintLook();
        }}});
        return S.el("label", {}, picks[look], S.el("span", {"class": "swatch", "data-look": look, "aria-hidden": "true", text: "Aa"}),
          look.charAt(0).toUpperCase() + look.slice(1));
      }));
    })));
    colors.setAttribute("popovertarget", "palette");
    colors.hidden = false;
  }
  paintLook();
  // The system can change, and another tab or a page reached with Back may show the old choice.
  system.addEventListener("change", paintLook);
  addEventListener("storage", paintLook);
  addEventListener("pageshow", function (e) { if (e.persisted) paintLook(); });

  // ---- the menu under Tests: close it with Escape, a click elsewhere, or by tabbing out ----
  document.querySelectorAll("[data-drop]").forEach(function (menu) {
    document.addEventListener("click", function (e) { if (!menu.contains(e.target)) menu.open = false; });
    menu.addEventListener("focusout", function (e) { if (e.relatedTarget && !menu.contains(e.relatedTarget)) menu.open = false; });
    menu.addEventListener("keydown", function (e) {
      if (e.key !== "Escape" || !menu.open) return;
      menu.open = false;
      menu.querySelector("summary").focus();
    });
    addEventListener("pageshow", function () { menu.open = false; });
  });

  // ---- progress ------------------------------------------------------------
  // q: questions {r: right, w: wrong, last, box, due, t}   c: exercises {done, tries, code, t}
  // p: VS Code problems {done, t}                          ui: {last: {slug, t}}
  var state = {q: {}, c: {}, p: {}, ui: {}};
  function merge(other) {
    var changed = false;
    ["q", "c", "p", "ui"].forEach(function (g) {
      Object.keys((other && other[g]) || {}).forEach(function (k) {
        var mine = state[g][k];
        if (!mine || (other[g][k].t || 0) > (mine.t || 0)) { state[g][k] = other[g][k]; changed = true; }
      });
    });
    return changed;
  }
  try { merge(JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) { /* start empty */ }

  var listeners = [], dirty = {}, timer = null;
  S.onChange = function (fn) { listeners.push(fn); };
  function changed() { listeners.forEach(function (fn) { fn(); }); }
  function flush() {
    clearTimeout(timer); timer = null;
    var patch = dirty;
    if (!S.live || !Object.keys(patch).length) return Promise.resolve();
    dirty = {};
    return S.api("/api/state", patch, true).catch(function () {
      Object.keys(patch).forEach(function (g) {          // keep it for the next save
        dirty[g] = Object.assign({}, patch[g], dirty[g]);
      });
    });
  }
  S.put = function (group, key, rec, quiet) {
    rec.t = Date.now();
    state[group][key] = rec;
    (dirty[group] = dirty[group] || {})[key] = rec;
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* the server copy still saves */ }
    clearTimeout(timer);
    timer = setTimeout(flush, 400);
    if (!quiet) changed();
  };
  S.flush = flush;                            // save now; resolves when it is done
  S.get = function (group, key) { return state[group][key]; };
  window.addEventListener("pagehide", flush);
  document.addEventListener("visibilitychange", function () { if (document.hidden) flush(); });
  window.addEventListener("storage", function (e) {
    if (e.key !== KEY || !e.newValue) return;
    try { if (merge(JSON.parse(e.newValue))) changed(); } catch (x) { /* ignore */ }
  });

  // One answer. Mastered = two right answers in total; a miss never takes one away.
  // The review date only moves forward when the question was actually due.
  S.answer = function (key, ok) {
    var now = Date.now();
    var q = Object.assign({r: 0, w: 0, box: 0, due: 0}, state.q[key]);
    if (ok) {
      q.r++;
      if (!q.last || now >= q.due) q.box = Math.min(q.box + 1, GAPS.length - 1);
    } else {
      q.w++;
      q.box = 0;
    }
    q.last = ok ? 1 : 0;
    var due = new Date(now + GAPS[q.box] * DAY);
    if (q.box) due.setHours(4, 0, 0, 0);                // "tomorrow" means the morning, not 24 hours
    q.due = due.getTime();
    S.put("q", key, q);
  };
  S.mastered = function (key) { return ((state.q[key] || {}).r || 0) >= 2; };
  S.exists = function (key) {
    var l = S.byN[key.slice(0, 2)];
    return !!l && l.q.indexOf(key.slice(3)) !== -1;
  };
  S.seen = function (filter) {
    return Object.keys(state.q).filter(function (k) { return S.exists(k) && (!filter || filter(k, state.q[k])); });
  };
  S.due = function (exceptLesson) {
    var now = Date.now();
    return S.seen(function (k, q) { return q.due <= now && k.slice(0, 2) !== exceptLesson; })
      .sort(function (a, b) { return state.q[a].due - state.q[b].due; });
  };
  S.lessonStats = function (l) {
    var right = 0, tried = 0, code = 0, probs = 0;
    l.q.forEach(function (id) {
      var q = state.q[l.n + "." + id];
      if (q) { tried++; if (q.r) right++; }
    });
    l.c.forEach(function (id) { if ((state.c[l.n + "." + id] || {}).done) code++; });
    for (var k = 1; k <= 4; k++) if ((state.p[l.n + "-" + k] || {}).done) probs++;
    return {right: right, tried: tried, q: l.q.length, code: code, c: l.c.length, probs: probs,
            started: tried + code + probs > 0,
            finished: right === l.q.length && code === l.c.length && probs === 4};
  };

  // An objective's problem is a coding exercise, or a set of questions that must all be right.
  S.partDone = function (o, part) {
    return part.q ? part.q.every(function (id) { return (state.q[o.n + "." + id] || {}).r; }) : !!(state.c[o.n + "." + part.id] || {}).done;
  };

  // ---- question data -------------------------------------------------------
  var banks = {}, waiting = {};
  S.addBank = function (n, data) { banks[n] = data; };
  S.bank = function (n) { return banks[n]; };
  S.item = function (key) {
    var b = banks[key.slice(0, 2)];
    return b ? b.items[key.slice(3)] : null;
  };
  S.load = function (keys) {
    var ns = keys.map(function (k) { return k.slice(0, 2); }).filter(function (n, i, a) { return a.indexOf(n) === i && !banks[n]; });
    return Promise.all(ns.map(function (n) {
      return waiting[n] = waiting[n] || new Promise(function (ok, no) {
        document.head.appendChild(S.el("script", {src: S.base + "assets/bank/" + n + ".js", on: {load: ok, error: no}}));
      });
    }));
  };

  // ---- the local server ----------------------------------------------------
  S.api = function (path, body, keepalive) {
    if (S.web) return web().then(function () { return S.webApi(path, body); });
    if (!S.live) return Promise.reject(new Error("Start the site with “Start CS128 Site” to run code."));
    function send() {
      return fetch(path, {
        method: body ? "POST" : "GET", keepalive: !!keepalive && JSON.stringify(body).length < 60000,
        headers: {"Content-Type": "application/json", "X-CS128-Token": token},
        body: body ? JSON.stringify(body) : undefined,
      });
    }
    return send().catch(function () {                      // not running: wait a little for it to come back
      var returned = back();
      if (keepalive) throw new Error(DOWN);                // a save waits in "dirty" instead
      return Promise.race([returned, new Promise(function (ok, no) {
        setTimeout(function () { no(new Error(DOWN)); }, 12000);
      })]).then(send).catch(function () { throw new Error(DOWN); });
    }).then(function (r) {
      return r.status === 403 ? renew().then(send) : r;    // it was restarted
    }).then(function (r) {
      return r.json().then(function (d) {
        if (!r.ok) throw new Error(d.error || "The server could not do that.");
        return d;
      });
    });
  };
  var loading = null;
  function web() {                                         // the online compiler, loaded when first needed
    loading = loading || new Promise(function (ok, no) {
      document.head.appendChild(S.el("script", {src: S.base + "assets/web.js", on: {load: ok, error: function () {
        loading = null;
        no(new Error("The compiler did not load. Check your connection and try again."));
      }}}));
    });
    return loading;
  }
  S.webProblem = function (key) { return web().then(function () { return S.webProblem(key); }); };
  var DOWN = "The site's server is not running. Double-click “Start CS128 Site”, and this page will reconnect by itself.";
  // A restarted server has a new token. This page's own HTML carries it.
  function renew() {
    return fetch(location.pathname, {cache: "no-store"}).then(function (r) { return r.text(); }).then(function (t) {
      var m = /name="cs128-token" content="([^"]+)"/.exec(t);
      if (m) token = m[1];
    });
  }
  var returning = null;
  function back() {                                        // resolves when the server answers again
    if (!returning) {
      compiler(false, "Reconnecting…", DOWN);
      returning = new Promise(function (ok) {
        (function knock() {
          fetch("/api/ping").then(function (r) { if (!r.ok) throw r; return renew(); }).then(function () {
            returning = null;
            ok();
            connect();
          }, function () { setTimeout(knock, document.hidden ? 5000 : 1000); });
        })();
      });
    }
    return returning;
  }
  var chip = document.querySelector("[data-compiler]");
  function compiler(on, text, title) {
    if (!chip) return;
    chip.classList.toggle("on", on);
    chip.lastElementChild.textContent = text;
    chip.title = title;
  }
  var off = document.querySelector("[data-offline]");
  function connect() {
    return S.api("/api/state").then(function (d) {
      var v = /version ([\d.]+)/.exec(d.compiler);
      S.flags = d.flags;
      S.compiler = d.compiler;
      S.checks = d.checks;
      compiler(d.compiler.indexOf("no C++") !== 0, (/clang/.test(d.compiler) ? "clang++ " : /^no C/.test(d.compiler) ? "No compiler" : "g++ ") + ((v || /(\d+\.\d+\.\d+)/.exec(d.compiler) || [])[1] || ""), d.compiler + "\n" + d.flags + "" + (d.checks ? "" : "\nThis compiler cannot check for memory errors"));
      var ahead = {};                                   // anything this browser has that the file does not
      ["q", "c", "p", "ui"].forEach(function (g) {
        Object.keys(state[g]).forEach(function (k) {
          var theirs = (d.state[g] || {})[k];
          if (!theirs || (theirs.t || 0) < (state[g][k].t || 0)) (ahead[g] = ahead[g] || {})[k] = state[g][k];
        });
      });
      var fresh = merge(d.state);
      if (Object.keys(ahead).length) { dirty = ahead; flush(); }
      if (fresh) {
        try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* fine */ }
        changed();
      }
    }).catch(function (e) { compiler(false, "Compiler off", e.message); });
  }
  if (S.live) {
    S.ready = connect();
  } else {
    S.ready = Promise.resolve();
    if (S.web) compiler(true, "clang++ online", "Your code is compiled by Compiler Explorer (godbolt.org) when you press Run");
    else compiler(false, "Compiler off", "Opened as a file");
    if (S.web) document.querySelectorAll("[data-web]").forEach(function (n) { n.textContent = n.dataset.web; });
    if (off) {
      off.hidden = false;
      off.innerHTML = S.web ? "Your progress stays in this browser. When you run code, it is sent to " +
        "<a href=\"https://godbolt.org/\">Compiler Explorer</a>, a free service that compiles it. To keep it on your own computer, " +
        "<a href=\"" + SETUP + "\">set the site up there</a>." : "You opened this page as a file, so code cannot run and progress stays in this browser. " +
        "Double-click <strong>Start CS128 Site</strong> in the site folder instead.";
    }
  }

  // ---- due count in the top bar ----------------------------------------------
  function badge() {
    var b = document.querySelector("[data-due]");
    if (!b) return;
    var n = S.due().length;
    b.hidden = !n;
    b.textContent = n;
  }
  S.onChange(badge);
  badge();

  // ---- copy buttons ----------------------------------------------------------
  document.addEventListener("click", function (e) {
    var btn = e.target.closest && e.target.closest(".copy");
    if (!btn) return;
    navigator.clipboard.writeText(btn.closest(".code").querySelector("pre").innerText).then(function () {
      btn.textContent = "Copied";
    }, function () { btn.textContent = S.mac ? "Press ⌘C" : "Press Ctrl C"; });
    setTimeout(function () { btn.textContent = "Copy"; }, 1400);
  });
})();
