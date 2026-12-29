/* Makers for the topics of MPs 8 to 10: doubly linked lists, objects that own objects, operators,
   streams, binary search trees, templates, recursion and shared ownership. */
(function () {
  "use strict";
  const {make, range, sum, chr, list, sp} = window.CS128.makers;

  // ================================================================ MP 8: Battleship With a Blast
  const D = "struct Node {\n  int value;\n  Node* prev = nullptr;\n  Node* next = nullptr;\n};";
  const both = (v, body) => `${D}\n\nint main() {\n${(`Node n[${v.length}];\nfor (int i = 0; i < ${v.length}; ++i) {\n  n[i].value = std::vector<int>{${list(v)}}[i];\n  n[i].prev = i > 0 ? &n[i - 1] : nullptr;\n  n[i].next = i + 1 < ${v.length} ? &n[i + 1] : nullptr;\n}\nNode* head = &n[0];\nNode* tail = &n[${v.length - 1}];\n(void)head;\n(void)tail;\n` + body).split("\n").map(l => "  " + l).join("\n")}\n}`;

  make("center-index", 8, 4, r => {
    const n = r.int(4, 15), cut = r.int(1, 3), m = n - cut;
    const c = x => Math.trunc((x - 1) / 2);
    if (c(n) === c(m)) return null;
    return {
      code: `int length = ${n};\nstd::cout << (length - 1) / 2 << " ";\nlength -= ${cut};\nstd::cout << (length - 1) / 2;`,
      prints: [`${c(n)} ${c(m)}`, `The brackets come first: ${n - 1} / 2 is ${c(n)}, without a fraction. With a length of ${m}, it is ${m - 1} / 2.`],
      no: [
        [`${c(n)} ${c(n)}`, "The second line calculates again with the new length. A center moves when a ship gets shorter."],
        [`${Math.trunc(n / 2)} ${Math.trunc(m / 2)}`, "This forgets the - 1. For an even length, it picks the other one of the two middle places."],
        [`${(n - 1) / 2} ${(m - 1) / 2}`, "Dividing two `int` values drops the fraction."],
        [`${n} ${m}`, `Without the brackets this would be nearly right: \`length - 1 / 2\`. Here the subtraction comes first.`],
        [`${c(n) + 1} ${c(m) + 1}`, "Positions count from 0 at the bow."],
      ],
    };
  });

  make("dll-steps", 8, 46, r => {
    const v = r.take(range(1, 9), 6), s = r.int(2, 3), E = r.take([["next->next->prev", 1], ["prev->prev->next", -1], ["next->prev->prev", -1], ["prev->next->next", 1], ["next->next", 2], ["prev->prev", -2]], 2);
    const val = e => v[s + e[1]], steps = e => e[0].split("->").length;
    return {
      ask: `\`p\` points to the node ${v[s]} in the doubly linked list \`${sp(v)}\`. What does this print?`,
      code: E.map((e, i) => `std::cout << p->${e[0]}->value${i ? "" : ' << " "'};`).join("\n"),
      is: [`\`${val(E[0])} ${val(E[1])}\``, `Every \`next\` goes one node to the right and every \`prev\` one to the left. A step forward and a step back cancel out.`],
      no: [
        [`\`${v[s + Math.sign(E[0][1]) * steps(E[0])] ?? v[0]} ${val(E[1])}\``, "This counts every arrow in the same direction. `prev` goes back."],
        [`\`${v[s - E[0][1]]} ${v[s - E[1][1]] ?? v[5]}\``, "This has the directions the wrong way round. `next` goes toward the tail."],
        [`\`${v[s]} ${val(E[1])}\``, "The steps of the first expression do not bring you back to `p`."],
        [`\`${val(E[0])} ${v[s]}\``, "The steps of the second expression do not bring you back to `p`."],
      ],
      check: {code: both(v, `Node* p = &n[${s}];\n${E.map((e, i) => `std::cout << p->${e[0]}->value${i ? "" : ' << " "'};`).join("\n")}`), prints: `${val(E[0])} ${val(E[1])}`},
    };
  });

  make("dll-remove", 8, 46, r => {
    const v = r.take(range(1, 9), 5), s = r.int(1, 3), k = r.int(0, 2), cut = v.filter((_, i) => i !== s);
    const A = "p->prev->next = p->next;", B = "p->next->prev = p->prev;", body = [A, B, `${A}\n${B}`][k];
    const f = k === 1 ? v : cut, b = [...(k === 0 ? v : cut)].reverse(), back = x => [...x].reverse(), out = (x, y) => `${sp(x)} | ${sp(y)}`;
    return {
      ask: `\`p\` points to the node ${v[s]} in the doubly linked list \`${sp(v)}\`. After this code, the list is printed from head to tail with \`next\`, and then from tail to head with \`prev\`. What do you see?`,
      code: body,
      is: [`\`${out(f, b)}\``, ["Only the arrow that goes forward was changed. Going backward, the node is still there, so the list is broken.", "Only the arrow that goes backward was changed. Going forward, the node is still there, so the list is broken.", "Both neighbors now skip the node, so it is gone in both directions."][k]],
      no: r.mix([[cut, back(cut), "For this, both neighbors have to be changed: one `next` and one `prev`."], [cut, back(v), "Look at which arrow the code changes. The `prev` of the next node decides what you see going backward."], [v, back(cut), "Look at which arrow the code changes. The `next` of the previous node decides what you see going forward."], [v, back(v), "The code does change an arrow in a neighbor of `p`, so the node disappears in at least one direction."]])
        .map(o => [`\`${out(o[0], o[1])}\``, o[2]]),
      check: {code: both(v, `Node* p = &n[${s}];\n${body}\nfor (Node* c = head; c != nullptr; c = c->next) {\n  std::cout << c->value << " ";\n}\nstd::cout << "| ";\nfor (Node* c = tail; c != nullptr; c = c->prev) {\n  std::cout << c->value << " ";\n}`), prints: out(f, b)},
    };
  });

  make("dll-insert", 8, 46, r => {
    const [a, b, x] = r.take(range(1, 9), 3), miss = r.int(0, 3);
    const L = ["n->prev = p;", "n->next = p->next;", "p->next->prev = n;", "p->next = n;"];
    const early = ["p->next = n;", "n->prev = p;", "n->next = p->next;", "n->next->prev = n;"];
    const why = ["the new node does not know its left neighbor", "the new node does not know its right neighbor", "the right neighbor still points back to `p`", "`p` still skips the new node"];
    const shown = L.filter((_, i) => i !== miss);
    return {
      ask: `A new node \`n\` goes between \`p\` (value ${a}) and the node after it (value ${b}). One line is missing at the end. Which one?`,
      code: `Node* n = new Node{${x}};\nNode* after = p->next;\n${shown.join("\n").replace("p->next->prev", "after->prev").replace("n->next = p->next", "n->next = after")}\n____`,
      is: ["`" + ["n->prev = p;", "n->next = after;", "after->prev = n;", "p->next = n;"][miss] + "`", `Four arrows have to change: two in the new node and one in each neighbor. Without this line, ${why[miss]}.`],
      no: [["n->prev = p;", "The code already does this."], ["n->next = after;", "The code already does this."], ["after->prev = n;", "The code already does this."], ["p->next = n;", "The code already does this."]].filter((_, i) => i !== miss).map(o => ["`" + o[0] + "`", o[1]]),
      check: {code: `${D}\n\nint main() {\n  Node l{${a}};\n  Node m{${b}};\n  l.next = &m;\n  m.prev = &l;\n  Node* p = &l;\n  Node* n = new Node{${x}};\n  Node* after = p->next;\n  n->prev = p;\n  n->next = after;\n  after->prev = n;\n  p->next = n;\n  std::cout << l.next->next->value << m.prev->prev->value;\n  delete n;\n}`, prints: `${b}${a}`},
    };
  });

  make("struct-copy", 8, 9, r => {
    const [a, b, c, d] = r.take(range(1, 9), 4), [T, x, y] = r.pick([["Square", "row", "col"], ["Shot", "row", "col"], ["Cell", "id", "hits"]]), ref = r.chance(.35);
    const right = ref ? [c, d, c, d] : [a, d, c, b];
    return {
      code: `struct ${T} {\n  int ${x};\n  int ${y};\n};\n\nint main() {\n  ${T} a{${a}, ${b}};\n  ${T}${ref ? "&" : ""} b = a;\n  b.${x} = ${c};\n  a.${y} = ${d};\n  std::cout << a.${x} << " " << a.${y} << " " << b.${x} << " " << b.${y};\n}`,
      prints: [sp(right), ref ? "`b` is a reference, so it is another name for `a`. Both changes go to the same object." : "`b` is a copy with its own members. A change to one of them does not show in the other."],
      no: [
        [sp(ref ? [a, d, c, b] : [c, d, c, d]), ref ? "The `&` means that no copy is made." : "`=` copies a struct. The two variables are not connected afterwards."],
        [sp([a, d, c, d]), "The copy is made at the moment of the line with `=`. Later changes to `a` do not reach it."],
        [sp([a, b, c, b]), `The line \`a.${y} = ${d}\` does change \`a\`.`],
        [sp([c, d, c, b]), "Either both changes show in both, or neither does. It depends on whether `b` is a copy."],
      ],
    };
  });

  make("steps-away", 8, 6, r => {
    const h = r.int(4, 5), w = r.int(5, 6), y = r.int(0, h - 1), x = r.int(0, w - 1), k = r.int(1, 2);
    const count = f => { let n = 0; for (let i = 0; i < h; i++) for (let j = 0; j < w; j++) if (f(Math.abs(i - y), Math.abs(j - x))) n++; return n; };
    const v = count((a, b) => a + b <= k);
    return {
      ask: `A board has ${h} rows and ${w} columns. How many squares are at most ${k} ${k > 1 ? "steps" : "step"} away from row ${y}, column ${x}, with steps up, down, left and right? Count the square itself.`,
      is: [String(v), `A square is ${k} or fewer steps away if its row distance and its column distance add up to at most ${k}. Squares off the board do not count.`],
      no: [
        [String(count((a, b) => a <= k && b <= k)), "This counts a full square block. A diagonal step takes two steps, so the corners are too far away."],
        [String(k === 1 ? 5 : 13), "This is the number in the middle of a large board. Here some of the squares are off the board."],
        [String(v - 1), "The square itself is 0 steps away, so it counts."],
        [String(v + 1), "Check the edges: rows and columns start at 0."],
        [String(count((a, b) => (a === 0 || b === 0) && a + b <= k)), "This counts only straight lines. Going one step up and one step left is allowed too."],
      ],
      check: {code: `int n = 0;\nfor (int i = 0; i < ${h}; ++i) {\n  for (int j = 0; j < ${w}; ++j) {\n    if (std::abs(i - ${y}) + std::abs(j - ${x}) <= ${k}) {\n      ++n;\n    }\n  }\n}\nstd::cout << n;`, prints: String(v)},
    };
  });

  make("copied-pointer", 8, 47, r => {
    const [a, b, c] = r.take(range(1, 9), 3), i = r.int(0, 1), fix = r.chance(.4);
    const v = [a, b], A = fix ? v[i] : c, B = fix ? c : v[i];
    return {
      code: `struct Ship {\n  int parts[2];\n  int* center;\n};\n\nint main() {\n  Ship a{{${a}, ${b}}, nullptr};\n  a.center = &a.parts[${i}];\n  Ship b = a;\n${fix ? `  b.center = &b.parts[${i}];\n` : ""}  *b.center = ${c};\n  std::cout << a.parts[${i}] << " " << b.parts[${i}];\n}`,
      prints: [`${A} ${B}`, fix ? "After the copy, `b.center` is pointed at the part that belongs to `b`. So the change stays in `b`." : "The array is copied, but the pointer still holds an address inside `a`. So writing through `b.center` changes `a`."],
      no: [
        [`${B} ${A}`, fix ? "This is what happens if the pointer is only copied. Here it is set again." : "The pointer in `b` was copied from `a`, so it does not point into `b`."],
        [`${c} ${c}`, "The two ships have separate arrays, so only one of them changes."],
        [`${v[i]} ${v[i]}`, "Writing through the pointer changes the array that it points into."],
      ],
    };
  });

  make("strong-check", 8, 23, r => {
    const cap = r.int(3, 5), good = r.int(1, cap), bad = cap + r.int(1, 4), late = r.chance();
    const add = late ? `  total += n;\n  if (n > ${cap}) {\n    throw std::invalid_argument("too long");\n  }` : `  if (n > ${cap}) {\n    throw std::invalid_argument("too long");\n  }\n  total += n;`;
    return {
      code: `int total = 0;\nvoid Place(int n) {\n${add}\n}\n\nint main() {\n  for (int n : {${good}, ${bad}, ${good}}) {\n    try {\n      Place(n);\n    } catch (const std::invalid_argument& e) {\n      std::cout << "no ";\n    }\n  }\n  std::cout << total;\n}`,
      prints: [`no ${late ? 2 * good + bad : 2 * good}`, late ? `\`total\` has already changed when the exception is thrown, and throwing does not undo it. That is why checks belong first.` : `The check comes first, so a refused call changes nothing. The two valid calls add ${good} each.`],
      no: [
        [`no ${late ? 2 * good : 2 * good + bad}`, late ? "An exception does not take back what already happened. The addition comes before the check." : "The `throw` leaves the function before the addition."],
        [`no ${good + (late ? bad : 0)}`, "The `try` is inside the loop, so the loop goes on after the exception."],
        [`${2 * good + bad}`, `${bad} is above ${cap}, so one call does throw, and the handler prints.`],
        [`no 0`, "The valid calls keep their effect."],
      ],
    };
  });

  // ================================================================ MP 9: Order Book
  make("operator-less", 9, 33, r => {
    const P = range(1, 3).map(() => [r.int(1, 3), r.int(1, 5)]), pairs = [[0, 1], [1, 2], [2, 0]], names = "abc";
    if (new Set(P.map(p => p[0])).size !== 2) return null;
    const lt = (x, y) => x[0] !== y[0] ? x[0] < y[0] : x[1] > y[1], out = f => pairs.map(([i, j]) => +f(P[i], P[j])).join("");
    return {
      code: `struct Order {\n  int price;\n  int shares;\n};\nbool operator<(const Order& a, const Order& b) {\n  if (a.price != b.price) {\n    return a.price < b.price;\n  }\n  return a.shares > b.shares;\n}\n\nint main() {\n${P.map((p, i) => `  Order ${names[i]}{${p[0]}, ${p[1]}};`).join("\n")}\n  std::cout << (a < b) << (b < c) << (c < a);\n}`,
      prints: [out(lt), "The price decides. Only if the prices are equal, the shares do, and there the comparison is turned around: more shares come first. `true` prints as 1."],
      no: [
        [out((x, y) => x[0] !== y[0] ? x[0] < y[0] : x[1] < y[1]), "In a tie, the operator uses `>`, so the order with more shares counts as smaller."],
        [out((x, y) => x[0] < y[0]), "Equal prices do not end the comparison. The last line then looks at the shares."],
        [out((x, y) => x[1] > y[1]), "The shares only matter if the prices are the same."],
        [out((x, y) => !lt(x, y)), "`true` prints as 1 and `false` as 0."],
        [out((x, y) => x[0] <= y[0]), "`<` is false for two orders that are equal in what is compared."],
      ],
    };
  });

  make("operator-plus", 9, 33, r => {
    const t = range(1, 3).map(() => [r.int(1, 3), r.int(25, 55)]), m = sum(t.map(x => x[1])), h = sum(t.map(x => x[0]));
    const f = (a, b) => `${a}:${b}`;
    return {
      code: `struct Time {\n  int h;\n  int m;\n};\nTime operator+(const Time& a, const Time& b) {\n  int m = a.m + b.m;\n  return Time{a.h + b.h + m / 60, m % 60};\n}\nstd::ostream& operator<<(std::ostream& os, const Time& t) {\n  return os << t.h << ":" << t.m;\n}\n\nint main() {\n  std::cout << Time{${list(t[0])}} + Time{${list(t[1])}} + Time{${list(t[2])}};\n}`,
      prints: [f(h + Math.trunc(m / 60), m % 60), `The first \`+\` makes a new \`Time\`, and the second adds the third value to it. ${m} minutes in total are ${Math.trunc(m / 60)} h and ${m % 60} min.`],
      no: [
        [f(h, m), "Each `+` moves full hours over: `m / 60` goes to the hours, and `m % 60` stays."],
        [f(h, m % 60), "The full hours do not disappear. `m / 60` is added to the hours."],
        [f(t[0][0] + t[1][0] + Math.trunc((t[0][1] + t[1][1]) / 60), (t[0][1] + t[1][1]) % 60), "The third value is added as well, to the result of the first `+`."],
        [f(h + 1, m % 100), "An hour has 60 minutes, and the operator divides by 60."],
        [f(h + Math.trunc(m / 60) + 1, m % 60), "Only full hours move over."],
      ],
    };
  });

  make("chain-return", 9, 34, r => {
    const s = r.int(1, 9), a = r.int(2, 6), b = r.int(2, 6), ref = r.chance();
    if (a === b) return null;
    return {
      code: `class Score {\n public:\n  Score(int v) : v_(v) {}\n  Score${ref ? "&" : ""} operator+=(int n) {\n    v_ += n;\n    return *this;\n  }\n  int Value() const { return v_; }\n\n private:\n  int v_;\n};\n\nint main() {\n  Score s(${s});\n  (s += ${a}) += ${b};\n  std::cout << s.Value();\n}`,
      prints: [String(s + a + (ref ? b : 0)), ref ? "The operator returns a reference to `s`, so the second `+=` works on `s` as well." : `The return type has no \`&\`, so the first \`+=\` hands out a copy. The second one adds ${b} to that copy, which is then thrown away.`],
      no: [
        [String(s + a + (ref ? 0 : b)), ref ? "The return type is a reference, so no copy is involved." : "This would need the return type `Score&`. Here the second `+=` changes a copy."],
        [String(s + b), "The first `+=` always works on `s` itself."],
        [String(s), "`+=` changes the object it is called on."],
        [String(a + b), `The object starts with ${s}, not with 0.`],
      ],
    };
  });

  make("class-increment", 9, 34, r => {
    const n = r.int(1, 30), post = r.chance();
    const x = post ? n : n + 1, y = post ? n + 2 : n + 1;
    return {
      code: `class Id {\n public:\n  Id(int v) : v_(v) {}\n  Id& operator++() {\n    ++v_;\n    return *this;\n  }\n  Id operator++(int) {\n    Id old = *this;\n    ++v_;\n    return old;\n  }\n  int Get() const { return v_; }\n\n private:\n  int v_;\n};\n\nint main() {\n  Id a(${n});\n  Id b = ${post ? "a++" : "++a"};\n  Id c = ${post ? "++a" : "a++"};\n  std::cout << a.Get() << " " << b.Get() << " " << c.Get();\n}`,
      prints: [sp([n + 2, x, y]), "The version with the `int` parameter is `a++`: it returns a copy from before the change. `++a` returns the object after it. Both raise `a`."],
      no: [
        [sp([n + 2, post ? n + 1 : n, post ? n + 1 : n + 2]), "This has the two versions the wrong way round. The unused `int` marks `a++`."],
        [sp([n + 2, n + 1, n + 2]), "This reads both as `++a`. `a++` returns the old value."],
        [sp([n + 2, n, n + 1]), "This reads both as `a++`. `++a` returns the new value."],
        [sp([n + 1, x, y]), "Both versions raise `a`, so it goes up twice."],
      ],
    };
  });

  // ---- trees -------------------------------------------------------------------
  const add = (t, v) => { if (!t) return {v, l: null, r: null}; if (v < t.v) t.l = add(t.l, v); else t.r = add(t.r, v); return t; };
  const tree = vs => vs.reduce(add, null);
  const pre = t => t ? [t.v, ...pre(t.l), ...pre(t.r)] : [], ino = t => t ? [...ino(t.l), t.v, ...ino(t.r)] : [], post = t => t ? [...post(t.l), ...post(t.r), t.v] : [];
  const level = t => { const q = [t], out = []; while (q.length) { const x = q.shift(); if (x) { out.push(x.v); q.push(x.l, x.r); } } return out; };
  const height = t => t ? 1 + Math.max(height(t.l), height(t.r)) : -1;
  const leaves = t => t ? (t.l || t.r ? leaves(t.l) + leaves(t.r) : 1) : 0;
  const path = (t, k) => { const p = []; while (t) { p.push(t.v); if (k === t.v) break; t = k < t.v ? t.l : t.r; } return p; };
  const drop = (t, k, how) => {
    if (!t) return t;
    if (k < t.v) t.l = drop(t.l, k, how); else if (k > t.v) t.r = drop(t.r, k, how);
    else if (!t.l) return t.r; else if (!t.r) return t.l;
    else if (how === "succ") { let s = t.r; while (s.l) s = s.l; t.v = s.v; t.r = drop(t.r, s.v, how); }
    else { let s = t.l; while (s.r) s = s.r; t.v = s.v; t.l = drop(t.l, s.v, how); }
    return t;
  };
  const keys = (r, n) => r.take(range(1, 19), n).map(x => x * 5);
  const TREE = `struct Node {\n  int value;\n  Node* left = nullptr;\n  Node* right = nullptr;\n};\nvoid Insert(Node*& n, int v) {\n  if (n == nullptr) {\n    n = new Node{v};\n  } else {\n    Insert(v < n->value ? n->left : n->right, v);\n  }\n}\nvoid Free(Node* n) {\n  if (n != nullptr) {\n    Free(n->left);\n    Free(n->right);\n    delete n;\n  }\n}\n`;
  const prog = (vs, fns, body) => `${TREE}${fns}\nint main() {\n  Node* root = nullptr;\n  for (int v : {${list(vs)}}) {\n    Insert(root, v);\n  }\n${body.split("\n").map(l => "  " + l).join("\n")}\n  Free(root);\n}`;

  make("bst-attach", 9, 73, r => {
    const vs = keys(r, 6), k = r.int(3, 96);
    if (k % 5 === 0) return null;
    const t = tree(vs), p = path(t, k), at = p.at(-1), side = k < at ? "left" : "right", s = [...vs].sort((a, b) => a - b), below = s.filter(x => x < k).at(-1), above = s.find(x => x > k);
    const other = below === at ? above : below;
    if (p.length < 3) return null;
    return {
      ask: `These values go into an empty binary search tree, in this order: \`${sp(vs)}\`. Where does ${k} go if it is inserted next?`,
      is: [`It becomes the ${side} child of ${at}`, `Start at the root and compare at each node: ${p.join(", ")}. At ${at}, the ${side} side is empty, so the new node goes there.`],
      no: [
        [`It becomes the ${side === "left" ? "right" : "left"} child of ${at}`, `${k} is ${k < at ? "smaller" : "larger"} than ${at}, so it belongs on the other side.`],
        other !== undefined ? [`It becomes the ${k < other ? "left" : "right"} child of ${other}`, `${other} is close in value, but that place is already taken. The search goes on below it.`] : null,
        [`It becomes the ${k < p[p.length - 2] ? "left" : "right"} child of ${p[p.length - 2]}`, "That place already holds a node. A new value always goes to an empty place."],
        [`It becomes the ${k < vs.at(-1) ? "left" : "right"} child of ${vs.at(-1)}`, "The last value inserted has no special role. The search starts at the root."],
        [`It becomes the ${k < vs[0] ? "left" : "right"} child of ${vs[0]}`, "The root is only the start of the search. That place already holds a node."],
        [`It becomes the new root, above ${vs[0]}`, "Inserting never moves nodes that are already there."],
      ],
      check: {code: prog([...vs, k], "", `Node* p = nullptr;\nNode* c = root;\nwhile (c->value != ${k}) {\n  p = c;\n  c = ${k} < c->value ? c->left : c->right;\n}\nstd::cout << (p->left == c ? "left " : "right ") << p->value;`), prints: `${side} ${at}`},
    };
  });

  make("bst-same-shape", 9, 73, r => {
    const vs = keys(r, 5), t = sp(pre(tree(vs))), others = r.mix(range(1, 60).map(() => r.mix(vs))).filter(o => sp(o) !== sp(vs));
    const good = others.find(o => sp(pre(tree(o))) === t), bad = others.filter(o => sp(pre(tree(o))) !== t);
    if (!good || height(tree(vs)) > 3) return null;
    const same = bad.filter(o => o[0] === vs[0]), pickBad = [...same.slice(0, 2), ...bad.filter(o => o[0] !== vs[0])].slice(0, 5);
    return {
      ask: `Inserting \`${sp(vs)}\` into an empty binary search tree gives a certain shape. Which other order gives exactly the same tree?`,
      is: [`\`${sp(good)}\``, "The first value is the root, and each node must be inserted before the nodes below it. Otherwise the order does not matter."],
      no: pickBad.map(o => [`\`${sp(o)}\``, o[0] === vs[0] ? "The root is right, but some node goes in before the one that should be above it, so they trade places." : `The first value becomes the root, so this tree has ${o[0]} at the top instead of ${vs[0]}.`]),
      check: {code: prog(vs, "void Pre(const Node* n) {\n  if (n != nullptr) {\n    std::cout << n->value << \" \";\n    Pre(n->left);\n    Pre(n->right);\n  }\n}\n", `Pre(root);\nNode* two = nullptr;\nfor (int v : {${list(good)}}) {\n  Insert(two, v);\n}\nstd::cout << "| ";\nPre(two);\nFree(two);`), prints: `${t} | ${t}`},
    };
  });

  make("bst-measure", 10, 72, r => {
    const vs = keys(r, r.int(5, 7)), t = tree(vs), h = height(t), l = leaves(t), H = r.chance(.6), n = vs.length;
    const right = H ? h : l;
    return {
      ask: `These values go into an empty binary search tree, in this order: \`${sp(vs)}\`. ${H ? "What is the height of the tree? Count the edges on the longest way down." : "How many leaves does the tree have?"}`,
      is: [String(right), H ? `The longest way down is through ${list(range(0, 20).map(() => 0).slice(0, 0).concat((() => { let x = t, p = []; while (x) { p.push(x.v); x = height(x.l) >= height(x.r) ? x.l : x.r; } return p; })()))}. That is ${h} edge${h === 1 ? "" : "s"}.` : `A leaf has no children. Draw the tree: ${l} of the ${n} nodes ${l === 1 ? "has" : "have"} nothing below them.`],
      no: H ? [
        [String(h + 1), "This counts the nodes on the way. There is one edge less than nodes."],
        [String(n - 1), "That would be the height if every node had only one child."],
        [String(h - 1), "Draw the tree value by value. One branch goes down further than this."],
        [String(Math.floor(Math.log2(n))), "This is the best possible height. The order of insertion decides the real one."],
        [String(n), "This is the number of nodes."],
      ] : [
        [String(l + 1), "A node with one child is not a leaf."], [String(n - l), "This counts the nodes that do have children."], [String(Math.ceil(n / 2)), "Only a perfectly filled tree has this many leaves. Draw this one."], [String(h + 1), "This counts the levels of the tree."], ["1", "A tree with several branches has more than one leaf."], [String(l + 2), "Draw the tree value by value and mark the nodes without children."],
      ],
      check: {code: prog(vs, H ? "int F(const Node* n) {\n  return n == nullptr ? -1 : 1 + std::max(F(n->left), F(n->right));\n}\n" : "int F(const Node* n) {\n  if (n == nullptr) {\n    return 0;\n  }\n  return n->left == nullptr && n->right == nullptr ? 1 : F(n->left) + F(n->right);\n}\n", "std::cout << F(root);"), prints: String(right)},
    };
  });

  make("bst-search", 9, 74, r => {
    const vs = keys(r, 7), t = tree(vs), hit = r.chance(.6), k = hit ? r.pick(vs.slice(3)) : r.int(2, 97), p = path(t, k);
    if (!hit && k % 5 === 0 || p.length < 3) return null;
    const s = ino(t), upTo = a => { const i = a.indexOf(k); return i < 0 ? a.filter(x => x < k) : a.slice(0, i + 1); };
    return {
      ask: `A binary search tree was built by inserting \`${sp(vs)}\` in this order. Which values does a search for ${k} compare with, in order?`,
      is: [`\`${sp(p)}\``, `At each node, the search goes left for a smaller value and right for a larger one. ${hit ? "It stops when it finds the value." : `${k} is not in the tree, so it ends at an empty place.`}`],
      no: [
        [`\`${sp(upTo(s))}\``, "This goes through the values in sorted order. A search skips one side of the tree at each node."],
        [`\`${sp(hit ? upTo(pre(t)) : pre(t))}\``, "This visits whole subtrees. A search never comes back from a side it has chosen."],
        [`\`${sp(hit ? vs.slice(0, vs.indexOf(k) + 1) : vs)}\``, "This is the order of insertion, which the tree does not remember."],
        [`\`${sp(p.slice(1))}\``, "The search starts at the root, so the root is the first comparison."],
        [`\`${sp(hit ? upTo(level(t)) : level(t))}\``, "This goes through the tree level by level. A search visits only one node per level."],
      ],
      check: {code: prog(vs, "", `for (Node* c = root; c != nullptr; c = ${k} < c->value ? c->left : c->right) {\n  std::cout << c->value << " ";\n  if (c->value == ${k}) {\n    break;\n  }\n}`), prints: sp(p)},
    };
  });

  make("bst-traversal", 9, 74, r => {
    const vs = keys(r, 6), t = tree(vs), k = r.int(0, 2), all = [["preorder", pre(t), "the node itself, then the left subtree, then the right one"], ["inorder", ino(t), "the left subtree, then the node itself, then the right one"], ["postorder", post(t), "the left subtree, then the right one, and the node itself last"]];
    if (height(t) > 4 || height(t) < 2) return null;
    const line = ['std::cout << n->value << " ";', "F(n->left);", "F(n->right);"], body = [[0, 1, 2], [1, 0, 2], [1, 2, 0]][k].map(i => "    " + line[i]).join("\n");
    return {
      ask: `A binary search tree was built by inserting \`${sp(vs)}\` in this order. In which order does ${/^[aeiou]/.test(all[k][0]) ? "an" : "a"} ${all[k][0]} traversal visit the values?`,
      is: [`\`${sp(all[k][1])}\``, `${all[k][0][0].toUpperCase() + all[k][0].slice(1)} visits ${all[k][2]}.${k === 1 ? " In a search tree, that gives sorted order." : ""}`],
      no: [...[0, 1, 2].filter(i => i !== k).map(i => [`\`${sp(all[i][1])}\``, `This is ${all[i][0]}: ${all[i][2]}.`]), [`\`${sp(level(t))}\``, "This goes level by level, which is a breadth-first traversal."], [`\`${sp(vs)}\``, "This is the order of insertion. A traversal follows the shape of the tree."], [`\`${sp([...all[k][1]].reverse())}\``, "The left subtree comes before the right one."]],
      check: {code: prog(vs, `void F(const Node* n) {\n  if (n != nullptr) {\n${body}\n  }\n}\n`, "F(root);"), prints: sp(all[k][1])},
    };
  });

  make("bst-remove", 9, 75, r => {
    const vs = keys(r, 7), t0 = tree(vs), find = (t, k) => { while (t.v !== k) t = k < t.v ? t.l : t.r; return t; };
    const two = vs.filter(k => { const n = find(t0, k); return n.l && n.r; });
    if (!two.length) return null;
    const k = r.pick(two), node = find(t0, k), right = pre(drop(tree(vs), k, "succ")), pred = pre(drop(tree(vs), k, "pred")), child = (() => { const t = tree(vs), n = find(t, k), c = n.r, l = n.l; let s = c; while (s.l) s = s.l; s.l = l; n.v = c.v; n.l = c.l; n.r = c.r; return pre(t); })();
    let s = node.r; while (s.l) s = s.l;
    const again = vs.filter(x => x !== k);
    return {
      ask: `A binary search tree was built by inserting \`${sp(vs)}\` in this order. ${k} is removed, and its inorder successor takes its place. What is the preorder of the new tree?`,
      is: [`\`${sp(right)}\``, `${k} has two children. Its successor is the smallest value in its right subtree, ${s.v}, which moves up into its place.`],
      no: [
        [`\`${sp(pred)}\``, "This uses the largest value of the left subtree. That would keep the tree sorted too, but the question asks for the successor."],
        [`\`${sp(child)}\``, "This moves the right child up. It is not always the smallest value on that side, so the left subtree has to be hung up elsewhere."],
        [`\`${sp(pre(tree(again)))}\``, "This builds the tree again without the value. Removing a node leaves the others where they are."],
        [`\`${sp(pre(t0).filter(x => x !== k))}\``, "This only crosses out the value in the old preorder. The successor also changes its place."],
        [`\`${sp([...again].sort((a, b) => a - b))}\``, "This is the inorder of the new tree. Preorder starts with the root."],
      ],
      check: {code: prog(vs, "void Pre(const Node* n) {\n  if (n != nullptr) {\n    std::cout << n->value << \" \";\n    Pre(n->left);\n    Pre(n->right);\n  }\n}\n", `Node* n = root;\nwhile (n->value != ${k}) {\n  n = ${k} < n->value ? n->left : n->right;\n}\nNode** link = &n->right;\nwhile ((*link)->left != nullptr) {\n  link = &(*link)->left;\n}\nNode* s = *link;\nn->value = s->value;\n*link = s->right;\ndelete s;\nPre(root);`), prints: sp(right)},
    };
  });

  make("bst-free-order", 9, 76, r => {
    const vs = keys(r, 5), t = tree(vs), k = r.int(0, 1);
    if (height(t) > 3) return null;
    const fn = k ? `void Clear(Node* n) {\n  if (n == nullptr) {\n    return;\n  }\n  Clear(n->left);\n  Clear(n->right);\n  std::cout << n->value << " ";\n  delete n;\n}` : `Node* Copy(const Node* n) {\n  if (n == nullptr) {\n    return nullptr;\n  }\n  std::cout << n->value << " ";\n  Node* c = new Node{n->value};\n  c->left = Copy(n->left);\n  c->right = Copy(n->right);\n  return c;\n}`;
    const right = k ? post(t) : pre(t);
    return {
      ask: `The tree was built by inserting \`${sp(vs)}\` in this order. What does \`${k ? "Clear" : "Copy"}(root)\` print?`, code: fn,
      is: [`\`${sp(right)}\``, k ? "Both subtrees are deleted before the node itself. That is necessary, because the node holds the only way to them." : "The new node is made first, and then its two subtrees are copied, the left one before the right one."],
      no: [
        [`\`${sp(k ? pre(t) : post(t))}\``, k ? "The print comes after both calls, so a node prints after everything below it." : "The print comes before the two calls, so a node prints before everything below it."],
        [`\`${sp(ino(t))}\``, "This would need the print between the two calls."],
        [`\`${sp(level(t))}\``, "The function finishes the whole left side before it starts with the right side. It does not go level by level."],
        [`\`${sp(vs)}\``, "The tree does not remember the order of insertion."],
      ],
      check: {code: k ? `${TREE.replace(/void Free[\s\S]*$/, "")}${fn}\n\nint main() {\n  Node* root = nullptr;\n  for (int v : {${list(vs)}}) {\n    Insert(root, v);\n  }\n  Clear(root);\n}` : prog(vs, fn + "\n", "Free(Copy(root));"), prints: sp(right)},
    };
  });

  make("parent-steps", 9, 75, r => {
    const vs = keys(r, 7), t = tree(vs), up = new Map(), at = new Map();
    (function go(n, p) { if (n) { at.set(n.v, n); up.set(n.v, p); go(n.l, n); go(n.r, n); } })(t, null);
    const start = r.pick(vs), step = {parent: n => up.get(n.v), left: n => n.l, right: n => n.r}, other = {left: "right", right: "left"};
    const go = names => { let n = at.get(start); for (const s of names) { n = n && step[s](n); } return n && n.v; };
    const names = ["parent", r.pick(["left", "right", "parent"]), r.pick(["left", "right"])], v = go(names);
    if (v == null) return null;
    const swap = go(names.map(s => other[s] || s)), short = go(names.slice(0, 2)), first = go(names.slice(1));
    return {
      ask: `A binary search tree with parent pointers was built by inserting \`${sp(vs)}\` in this order. \`n\` points to the node ${start}. What is \`n->${names.join("->")}->value\`?`,
      is: [String(v), `Go step by step: from ${start} the way leads to ${range(1, 3).map(i => go(names.slice(0, i))).join(", then ")}.`],
      no: [swap != null ? [String(swap), "This has left and right the wrong way round. Smaller values are on the left."] : null, short != null ? [String(short), "One step is missing at the end."] : null, first != null ? [String(first), "The way starts with one step up, to the parent."] : null,
        [String(start), "The way does not lead back to the start."], [String(vs[0]), "This is the root. The way does not end there."], ...r.mix(vs).map(x => [String(x), "Draw the tree and follow the arrows one at a time."])],
      check: {code: `struct Node {\n  int value;\n  Node* parent = nullptr;\n  Node* left = nullptr;\n  Node* right = nullptr;\n};\n\nint main() {\n  std::vector<int> vs = {${list(vs)}};\n  std::vector<Node> t(vs.size());\n  Node* n = nullptr;\n  for (size_t i = 0; i < vs.size(); ++i) {\n    t[i].value = vs[i];\n    if (vs[i] == ${start}) {\n      n = &t[i];\n    }\n    Node* p = i > 0 ? &t[0] : nullptr;\n    while (p != nullptr) {\n      Node*& c = vs[i] < p->value ? p->left : p->right;\n      if (c == nullptr) {\n        c = &t[i];\n        t[i].parent = p;\n        break;\n      }\n      p = c;\n    }\n  }\n  std::cout << n->${names.join("->")}->value;\n}`, prints: String(v)},
    };
  });

  make("match-orders", 9, 0, r => {
    const p = r.take(range(41, 49), 3).sort((a, b) => a - b), s = [r.int(2, 6), r.int(2, 6), r.int(2, 6)], want = r.int(5, 12), limit = r.pick([p[1], p[1] + 1, p[2]]);
    const run = (order, cap, lim) => { let left = cap, out = []; for (const i of order) { if (lim && p[i] > limit) continue; const n = Math.min(left, s[i]); if (n > 0) { out.push(`${n} at $${p[i]}`); left -= n; } } return [out, left]; };
    const [t, rest] = run([0, 1, 2], want, true), say = o => list(o) || "no trade";
    if (t.length < 2 || p[1] > limit) return null;
    const shown = r.mix([0, 1, 2]);
    return {
      ask: `These sell orders are waiting. Now a buy order comes in for ${want} shares at up to $${limit}. Which trades happen?`,
      code: shown.map(i => `sell ${String(s[i]).padStart(2)} shares at $${p[i]}`).join("\n"), lang: "text",
      is: [say(t), `The cheapest seller comes first, and each trade uses the price of the order that was waiting. ${rest ? `${rest} ${rest > 1 ? "shares stay" : "share stays"} open.` : "Then the buyer has all the shares."}`],
      no: [
        [say(t.map(x => x.replace(/\$\d+/, "$" + limit))), "The price of a trade is that of the waiting order, not the most the buyer would pay."],
        [say(run([2, 1, 0], want, true)[0]), "The best offer for a buyer is the lowest price, so that one is matched first."],
        [say(run([0, 1, 2], want, false)[0]), `The buyer pays at most $${limit}. More expensive orders keep waiting.`],
        [say(t.slice(0, 1)), "One trade is not the end. As long as the buyer still needs shares and a price fits, the matching goes on."],
        [say(run([0, 1, 2], 99, true)[0]), `The buyer wants only ${want} shares. The last trade can be smaller than the waiting order.`],
        [say(run(shown, want, true)[0]), "The orders are matched by price, not in the order of this list."],
      ],
      check: {code: `std::map<int, int> asks = {${p.map((x, i) => `{${x}, ${s[i]}}`).join(", ")}};\nint want = ${want};\nstd::string sep;\nfor (const auto& ask : asks) {\n  if (ask.first > ${limit} || want == 0) {\n    break;\n  }\n  int n = std::min(want, ask.second);\n  std::cout << sep << n << " at $" << ask.first;\n  sep = ", ";\n  want -= n;\n}`, prints: say(t)},
    };
  });

  // ---- streams -----------------------------------------------------------------
  make("read-until", 9, 35, r => {
    const v = range(1, 4).map(() => r.int(1, 9)), i = r.int(1, 3), bad = r.pick(["x", "BUY", "-", "n/a"]), t = [...v.slice(0, i), bad, ...v.slice(i)], S = sum(v.slice(0, i));
    return {
      code: `std::istringstream in("${sp(t)}");\nint n = 0;\nint total = 0;\nwhile (in >> n) {\n  total += n;\n}\nstd::cout << total << " " << in.eof();`,
      prints: [`${S} 0`, `\`in >> n\` fails at \`${bad}\`, which ends the loop. The stream stopped in the middle and never reached the end, so \`eof()\` is false.`],
      no: [
        [`${sum(v)} 1`, `\`>>\` does not skip what it cannot read. The loop ends at \`${bad}\`, and the numbers behind it stay in the stream.`],
        [`${S} 1`, "The loop ended because of a bad token, not because the input was used up."],
        [`${sum(v)} 0`, "The numbers behind the bad token are never read."],
        [`${S - v[i - 1]} 0`, "The number before the bad token was read normally and added."],
      ],
    };
  });

  make("failed-read", 9, 35, r => {
    const a = r.int(10, 60), w = r.pick(["ab", "north", "$5", "x9"]), y = r.int(2, 9);
    return {
      code: `std::istringstream in("${a} ${w}");\nint a = 1;\nint b = ${y};\nin >> a >> b;\nstd::cout << a << " " << b << " " << in.fail();`,
      prints: [`${a} 0 1`, `The first read works. The second finds no digit, so it fails: it sets \`b\` to 0 and the stream remembers the failure.`],
      no: [
        [`${a} ${y} 1`, "A failed read of a number does not leave the variable alone. It stores 0."],
        [`${a} 0 0`, "The second read failed, so `fail()` is true, which prints as 1."],
        [`1 ${y} 1`, "The first read happens before the failure, so `a` has its new value."],
        [`${a} ${y} 0`, `\`${w}\` is not a number, so the second read fails.`],
      ],
    };
  });

  make("clear-ignore", 9, 36, r => {
    const w = r.pick(["abc", "ten", "??", "no"]), a = r.int(10, 60), y = r.int(2, 9), k = r.int(0, 2);
    const mid = ["", "in.clear();\n", "in.clear();\nin.ignore(100, ' ');\n"][k], right = [y, 0, a][k];
    const why = ["The stream is still in the failed state, so the second read does nothing at all. It does not even touch `b`.", `\`clear()\` resets the state, but \`${w}\` is still in the stream. The second read fails at the same place and stores 0.`, `\`clear()\` makes the stream usable again, and \`ignore\` skips everything up to the space. Then ${a} can be read.`][k];
    return {
      code: `std::istringstream in("${w} ${a}");\nint a = 0;\nint b = ${y};\nin >> a;\n${mid}in >> b;\nstd::cout << b;`,
      prints: [String(right), why],
      no: [
        [String(k === 0 ? 0 : y), k === 0 ? "A read that is tried stores 0 when it fails. Here the stream was already failed, so nothing is tried." : "After `clear()`, the read is tried, and it stores something: the number, or 0 if it fails."],
        [String(k === 2 ? 0 : a), k === 2 ? "`ignore` removed the bad characters, so nothing is in the way any more." : `\`${w}\` is still at the front of the stream. A failed read removes nothing.`],
        [String(a + 1), "The number is read as it is, if it is read at all."],
        ["1", "`b` is a number read from the stream, not its state."],
      ],
    };
  });

  make("getline-rest", 9, 35, r => {
    const n = r.int(2, 9), [x, y] = r.pick([["blue", "whale"], ["north", "gate"], ["sell", "corn"], ["order", "book"]]), k = r.int(0, 2);
    const read = ["std::getline(in, s);", "in.ignore(100, '\\n');\nstd::getline(in, s);", "in >> s;"][k], right = ["", `${x} ${y}`, x][k];
    const why = [`\`>>\` stops right behind the ${n} and leaves the line break in the stream. \`std::getline\` reads up to that line break, and that is nothing.`, "`ignore` removes the rest of the first line, so `std::getline` gets the whole second line.", "`>>` skips the line break and reads one word, up to the next space."][k];
    return {
      code: `std::istringstream in("${n}\\n${x} ${y}\\n");\nint n = 0;\nstd::string s;\nin >> n;\n${read}\nstd::cout << n << "[" << s << "]";`,
      prints: [`${n}[${right}]`, why],
      no: r.mix([[`${n}[]`, "The string is only empty if the line break behind the number is still in the way."], [`${n}[${x} ${y}]`, k === 0 ? "The line break behind the number is still there, and `std::getline` stops at it." : "`>>` reads only one word."], [`${n}[${x}]`, "`std::getline` reads whole lines, with their spaces."]]).concat([[`${n}[${y}]`, "The first word comes first."]]),
    };
  });

  // ================================================================ MP 10: Cords
  make("use-count", 10, 79, r => {
    const k = r.int(0, 3), v = r.int(2, 9);
    const P = [
      ["auto b = a;\n{\n  auto c = b;\n  std::cout << a.use_count() << \" \";\n}\nstd::cout << a.use_count();", [3, 2], "Inside the block, `a`, `b` and `c` share the object. `c` is destroyed at the brace, so two owners are left."],
      ["auto b = a;\nb.reset();\nstd::cout << a.use_count() << \" \" << (b == nullptr);", [1, 1], "`b.reset()` lets go of the object, and `b` is empty then. `a` is the only owner left."],
      ["auto b = a;\nauto c = std::make_shared<int>(" + v + ");\nb = c;\nstd::cout << a.use_count() << \" \" << c.use_count();", [1, 2], "The assignment makes `b` leave the first object and join the second one. The numbers behind the pointers are equal, but they are two objects."],
      ["std::vector<std::shared_ptr<int>> all(2, a);\nstd::cout << a.use_count() << \" \";\nall.pop_back();\nstd::cout << a.use_count();", [3, 2], "The vector holds two more owners. `pop_back` destroys one of them."],
    ][k];
    const right = P[1];
    return {
      code: `auto a = std::make_shared<int>(${v});\n${P[0]}`, prints: [sp(right), P[2]],
      no: [
        [sp([right[0], right[0]]), k === 1 || k === 2 ? "The two parts are about different things. Count the owners of each object." : "An owner that is destroyed no longer counts."],
        [sp([right[0] + 1, right[1]]), "Count the shared pointers that hold this object at the moment of the print."],
        [sp([right[0] - 1, right[1] - 1]), "The first owner, `a`, counts too."],
        [sp([right[1], right[0]]), "Follow the owners from line to line. The count changes with each copy, assignment and destruction."],
        [sp([2, 2]), "Follow the owners from line to line. The count changes with each copy, assignment and destruction."],
      ],
    };
  });

  make("counted-owner", 10, 79, r => {
    const [x, y] = r.take(["p", "q", "r", "s"], 2), k = r.int(0, 2);
    const body = ["  Owner a('" + x + "');\n  {\n    Owner b(a);\n  }\n  std::cout << \"end \";", "  Owner a('" + x + "');\n  Owner b('" + y + "');\n  b = a;\n  std::cout << \"end \";", "  Owner a('" + x + "');\n  Owner b('" + y + "');\n  {\n    Owner c(b);\n    a = c;\n  }\n  std::cout << \"end \";"][k];
    const right = [["end", "~" + x], ["~" + y, "end", "~" + x], ["~" + x, "end", "~" + y]][k];
    const why = [`At the end of the block, \`b\` lowers the counter from 2 to 1, so nothing is deleted yet. \`a\` is the last owner.`, `\`b = a\` makes \`b\` let go of its old object. Nobody else owns that one, so it is deleted at once.`, `\`a = c\` makes \`a\` let go of \`${x}\`, which nobody else owns. The other object is deleted when its last owner goes.`][k];
    return {
      ask: "The class shares one object between all copies and deletes it with the last owner. What does this print?",
      code: `struct Thing {\n  char c;\n  ~Thing() { std::cout << "~" << c << " "; }\n};\nclass Owner {\n public:\n  Owner(char c) : thing_(new Thing{c}), count_(new int(1)) {}\n  Owner(const Owner& o) : thing_(o.thing_), count_(o.count_) { ++*count_; }\n  Owner& operator=(const Owner& o);  // drops the old object, then joins\n  ~Owner() { Drop(); }\n  void Drop();  // --*count_, and deletes both at 0\n private:\n  Thing* thing_;\n  int* count_;\n};\n\nint main() {\n${body}\n}`,
      is: ["`" + sp(right) + "`", why],
      no: [
        [["~" + x, "end", "~" + x], ["end", "~" + x, "~" + y], ["end", "~" + y, "~" + x]][k], [["~" + x, "end"], ["end", "~" + y, "~" + x], ["end", "~" + x, "~" + y]][k], [["end"], ["end", "~" + x], ["~" + x, "~" + y, "end"]][k], [["end", "~" + x, "~" + x], ["~" + x, "end", "~" + y], ["~" + y, "end", "~" + x]][k],
      ].map((o, i) => ["`" + sp(o) + "`", [k ? "An object is deleted at the moment its last owner lets go, not at the end of `main`." : "`b` is not the last owner, so its destructor only lowers the counter.", k ? "An object is deleted at the moment its last owner lets go, not at the end of `main`." : "`a` still owns the object when the block ends.", k === 2 ? "`b` still owns its object after the block." : "When the last owner is destroyed, the object is deleted too.", "Follow the counter of each object separately."][i]]),
      check: {code: `struct Thing {\n  char c;\n  ~Thing() { std::cout << "~" << c << " "; }\n};\nclass Owner {\n public:\n  Owner(char c) : thing_(new Thing{c}), count_(new int(1)) {}\n  Owner(const Owner& o) : thing_(o.thing_), count_(o.count_) { ++*count_; }\n  Owner& operator=(const Owner& o) {\n    if (this != &o) {\n      Drop();\n      thing_ = o.thing_;\n      count_ = o.count_;\n      ++*count_;\n    }\n    return *this;\n  }\n  ~Owner() { Drop(); }\n  void Drop() {\n    if (--*count_ == 0) {\n      delete thing_;\n      delete count_;\n    }\n  }\n private:\n  Thing* thing_;\n  int* count_;\n};\n\nint main() {\n${body}\n}`, prints: sp(right)},
    };
  });

  make("unique-move", 10, 79, r => {
    const v = r.int(2, 9), k = r.int(1, 5);
    return {
      code: `auto p = std::make_unique<int>(${v});\nauto q = std::move(p);\n*q += ${k};\nstd::cout << (p == nullptr) << " " << *q;`,
      prints: [`1 ${v + k}`, "A `std::unique_ptr` has one owner. Moving hands the object to `q` and leaves `p` null. The object itself stays where it is."],
      no: [
        [`0 ${v + k}`, "`p` cannot keep the object, because only one `std::unique_ptr` may own it."],
        [`1 ${v}`, "`q` owns the same `int`, and the third line changes it."],
        [`0 ${v}`, "After the move, `p` is null, and `q` can change the object."],
        [`1 ${k}`, "The object keeps its value during the move."],
      ],
    };
  });

  make("template-types", 10, 49, r => {
    const kinds = [["7 / 2", "6", "7", "`7 / 2` is an `int`, 3. `T` is `int`, so the result is 6."], ["3.5", "7", "6", "`T` is `double` here, so nothing is cut off."], ["std::string(\"ab\")", "abab", "ab", "For strings, `+` joins them."], ["true + 1", "4", "2", "`true + 1` is an `int` with the value 2."], ["1.25", "2.5", "2", "`T` is `double` here, so the fraction stays."], ["9 / 2.0", "9", "8", "One `double` makes the division exact: 4.5. Twice that is 9."]];
    const q = r.take(kinds, 3);
    return {
      code: `template <typename T>\nT Twice(T x) {\n  return x + x;\n}\n\nint main() {\n${q.map(k => `  std::cout << Twice(${k[0]}) << " ";`).join("\n")}\n}`,
      prints: [sp(q.map(k => k[1])), "The compiler works out `T` from each argument and makes a separate function for each type. " + q[0][3]],
      no: q.map((k, i) => [sp(q.map((x, j) => i === j ? x[2] : x[1])), `Look at \`Twice(${k[0]})\` again. ${k[3]}`]),
    };
  });

  make("deduce-conflict", 10, 49, r => {
    const a = r.int(2, 9), b = r.int(1, 8) + ".5", c = r.int(2, 9);
    const T = "template <typename T>\nT Larger(T a, T b) {\n  return a > b ? a : b;\n}\n", bad = r.pick([`Larger(${a}, ${b})`, `Larger(${b}, ${a})`]);
    const good = r.mix([[`Larger<double>(${a}, ${b})`, "The type is given, so nothing has to be worked out, and the `int` is converted."], [`Larger(${a}, ${c})`, "Both arguments are `int`, so `T` is `int`."], [`Larger('a', 'b')`, "Both arguments are `char`, so `T` is `char`."], [`Larger(${a} + ${b}, ${b})`, "`int` plus `double` is a `double`, so both arguments have the same type."], [`Larger(${a}, static_cast<int>(${b}))`, "The cast makes both arguments `int`."]]).slice(0, 3);
    return {
      ask: "Which call does not compile?", code: T.trim(),
      is: [`\`${bad}\``, "Both parameters have the same `T`, but one argument says `int` and the other says `double`. The compiler does not convert while it works out `T`."],
      no: good.map(g => [`\`${g[0]}\``, g[1]]),
      check: {error: `${T}\nint main() {\n  std::cout << ${bad};\n}`, fine: good.map(g => `${T}\nint main() {\n  std::cout << ${g[0]};\n}`)},
    };
  });

  make("template-class", 10, 51, r => {
    const [x, y] = r.pick([["int", "double"], ["char", "int"], ["int", "std::string"], ["double", "char"]]), n = r.int(1, 3), m = r.int(1, 3);
    if (n === m) return null;
    let i = 0; const mk = (t, k) => range(1, k).map(() => `Tally<${t}> ${chr(97 + i++)};`), lines = r.mix([...mk(x, n), ...mk(y, m)]);
    return {
      code: `template <typename T>\nclass Tally {\n public:\n  Tally() { ++made; }\n  static int made;  // one for the whole class\n};\ntemplate <typename T>\nint Tally<T>::made = 0;\n\nint main() {\n${lines.map(l => "  " + l).join("\n")}\n  std::cout << Tally<${x}>::made << " " << Tally<${y}>::made;\n}`,
      prints: [`${n} ${m}`, `\`Tally<${x}>\` and \`Tally<${y}>\` are two different classes made from one template. Each has its own counter.`],
      no: [
        [`${n + m} ${n + m}`, "The two types do not share the counter. Every instantiation is a class of its own."],
        ["1 1", "A `static` member belongs to the class, so all objects of the same type raise the same counter."],
        [`${m} ${n}`, "This has the two types the wrong way round."],
        ["0 0", "The constructor raises the counter for every object."],
      ],
    };
  });

  make("recursion-print", 10, 37, r => {
    const st = r.int(1, 2), n = st * r.int(3, 4), k = r.int(0, 2), up = range(1, n / st).map(x => x * st), down = [...up].reverse();
    const P = '  std::cout << n << " ";\n', C = `  Walk(n - ${st});\n`, body = [P + C, C + P, P + C + P][k];
    const right = [down, up, [...down, ...up]][k];
    return {
      code: `void Walk(int n) {\n  if (n == 0) {\n    return;\n  }\n${body}}\n\nint main() {\n  Walk(${n});\n}`,
      prints: [sp(right), ["Each call prints first and then calls the next one, so the numbers go down.", "Each call waits for the next one before it prints. So the last call prints first, and the numbers go up.", "The first print happens on the way down and the second on the way back up."][k]],
      no: [
        [sp(k === 1 ? down : up), k === 1 ? "The print comes after the call, so it has to wait until the inner call is done." : "The first print comes before the call, so the largest number is printed first."],
        [sp([...right, 0]), "For 0, the function returns before it prints."],
        [sp(k === 2 ? down : [...down, ...up]), k === 2 ? "After the inner call returns, the function goes on with its second print." : "Every call prints only once."],
        [sp(k === 2 ? [...down, ...down] : [n]), "Every call has its own `n`, which is still the same after the inner call returns."],
      ],
    };
  });

  make("recursion-value", 10, 37, r => {
    const k = r.int(0, 2), n = r.int(4, 6), b = r.int(1, 3);
    const text = ["n + F(n - 1)", "2 * F(n - 1) + 1", "F(n - 1) + F(n - 2)"][k];
    const f = x => x <= 1 ? b : k === 0 ? x + f(x - 1) : k === 1 ? 2 * f(x - 1) + 1 : f(x - 1) + f(x - 2), zero = (() => { const g = x => x <= 0 ? b : k === 0 ? x + g(x - 1) : k === 1 ? 2 * g(x - 1) + 1 : g(x - 1) + g(x - 2); return g(n); })();
    return {
      code: `int F(int n) {\n  if (n <= 1) {\n    return ${b};\n  }\n  return ${text};\n}\n\nint main() {\n  std::cout << F(${n});\n}`,
      prints: [String(f(n)), `Build it up from the base case: ${range(1, n).map(i => `F(${i}) = ${f(i)}`).join(", ")}.`],
      no: [
        [String(f(n - 1)), `This is F(${n - 1}). The outer call still has to do its own step.`],
        [String(f(n + 1)), `This is F(${n + 1}), one step too many.`],
        [String(zero), "The base case is already reached at 1, not at 0."],
        [String(b), "The base case gives the value of the smallest call. The calls above it still work with that value."],
        [String(f(n) + b), "The base case is counted once too often."],
      ],
    };
  });

  make("tree-text", 10, 72, r => {
    const p = r.take(["da", "ko", "mi", "re", "su", "ta", "lo", "ne"], 4), shape = r.int(0, 2), swap = r.chance(.5);
    const T = [[[p[0], p[1]], [p[2], p[3]]], [[[p[0], p[1]], p[2]], p[3]], [p[0], [p[1], [p[2], p[3]]]]][shape];
    const draw = t => typeof t === "string" ? `"${t}"` : `Join(${draw(t[0])}, ${draw(t[1])})`;
    const f = (t, s) => typeof t === "string" ? t : s ? f(t[1], s) + f(t[0], s) : f(t[0], s) + f(t[1], s);
    const top = t => typeof t === "string" ? t : f(t[1]) + f(t[0]);
    return {
      ask: `\`Join\` makes a node with two children, and a text is a leaf. What does \`Text\` return for the tree \`${draw(T)}\`?`,
      code: `std::string Text(const Node* n) {\n  if (n->left == nullptr) {\n    return n->text;  // a leaf\n  }\n  return ${swap ? "Text(n->right) + Text(n->left)" : "Text(n->left) + Text(n->right)"};\n}`,
      is: [`\`${f(T, swap)}\``, swap ? "Every node puts its right child first, at every level. So all four leaves come out in reverse order, but each text stays as it is." : "Every node puts the text of its left child before that of the right one. So the leaves come out from left to right."],
      no: [
        [`\`${f(T, !swap)}\``, swap ? "The right child comes first in this function." : "The left child comes first in this function."],
        [`\`${top(T)}\``, "The order applies at every level of the tree, not only at the top."],
        [`\`${[...f(T, false)].reverse().join("")}\``, "The letters inside a leaf do not change their order."],
        [`\`${p[0]}${p[3]}\``, "The recursion reaches every leaf, not only the outer ones."],
        [`\`${p[1] + p[0] + p[2] + p[3]}\``, "Follow one node at a time: each has a left and a right part."],
      ],
      check: {code: `struct Node {\n  std::string text;\n  Node* left = nullptr;\n  Node* right = nullptr;\n};\nstd::list<Node> all;\nNode* Leaf(const std::string& s) {\n  all.push_back(Node{s});\n  return &all.back();\n}\nNode* Join(Node* a, Node* b) {\n  all.push_back(Node{"", a, b});\n  return &all.back();\n}\nstd::string Text(const Node* n) {\n  if (n->left == nullptr) {\n    return n->text;\n  }\n  return ${swap ? "Text(n->right) + Text(n->left)" : "Text(n->left) + Text(n->right)"};\n}\n\nint main() {\n  std::cout << Text(${draw(T).replace(/"(\w+)"/g, 'Leaf("$1")')});\n}`, prints: f(T, swap)},
    };
  });

  make("split-range", 10, 0, r => {
    const L = r.int(4, 8), R = r.int(4, 8), lo = r.int(1, L - 1), hi = L + r.int(1, R - 1), say = (a, b, c, d) => `left ${a} to ${b}, right ${c} to ${d}`;
    return {
      ask: `A cord joins a left child with ${L} letters and a right child with ${R}. You want the letters from ${lo} up to, but not including, ${hi}. Which range do you need from each child, written the same way?`,
      is: [say(lo, L, 0, hi - L), `The left child has the positions 0 to ${L - 1}, so its part goes from ${lo} to its end, ${L}. Position ${L} of the cord is position 0 of the right child, so ${hi} becomes ${hi - L}.`],
      no: [
        [say(lo, L, L, hi), `The right child counts from 0 again. Its positions are ${L} smaller than those of the whole cord.`],
        [say(lo, L - 1, 0, hi - L), `The end is not included, so ${L - 1} would lose the last letter of the left child.`],
        [say(0, L, 0, hi - L), `The left part starts at ${lo}, not at the beginning.`],
        [say(lo, L, 0, hi), `The end has to be shifted too: ${hi} counts from the start of the whole cord.`],
        [say(lo, L, 1, hi - L + 1), "The first letter of the right child has position 0."],
      ],
      check: {code: `std::string l(${L}, 'l');\nstd::string r(${R}, 'r');\nstd::string all = l + r;\nstd::string a = all.substr(${lo}, ${hi} - ${lo});\nstd::string b = l.substr(${lo}, ${L} - ${lo}) + r.substr(0, ${hi - L});\nstd::cout << (a == b);`, prints: "1"},
    };
  });

  make("weak-pointer", 10, 79, r => {
    const v = r.int(2, 9), more = r.int(0, 2), n = more + 1, gone = +(more === 0);
    return {
      code: `auto a = std::make_shared<int>(${v});\nstd::weak_ptr<int> w = a;\n${["auto b = a;\n", "auto c = a;\n"].slice(0, more).join("")}std::cout << a.use_count() << " ";\na.reset();\nstd::cout << w.expired() << " " << w.use_count();`,
      prints: [`${n} ${gone} ${more}`, more ? `\`w\` does not count as an owner, so there are ${n}. After the reset, ${more} of them still ${more > 1 ? "keep" : "keeps"} the object alive, so \`w\` has not expired.` : "`w` does not count as an owner, so there is only one. After the reset nobody owns the object. It is gone, and `w` has expired."],
      no: [
        [`${n + 1} ${gone} ${more}`, "A `std::weak_ptr` watches an object without owning it, so it does not raise the count."],
        [`${n} ${1 - gone} ${more || 1}`, more ? "Another `std::shared_ptr` is still an owner, so the object lives on." : "A `std::weak_ptr` does not keep the object alive."],
        [`${n + 1} ${gone} ${more + 1}`, "Only `std::shared_ptr` objects are counted. `w` is not one of the owners."],
        [`${n} ${gone} ${n}`, "`a.reset()` gives up one ownership, so the count goes down by 1."],
      ],
    };
  });
})();
