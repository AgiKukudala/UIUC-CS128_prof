/* Makers for the topics of MPs 5 to 7: pointers, the free store, copies, arrays that grow, void
   pointers and singly linked lists. */
(function () {
  "use strict";
  const {make, range, sum, chr, list, sp} = window.CS128.makers;

  // ================================================================ MP 5: Seam Carving, Your Own Memory
  make("pointer-trace", 5, 25, r => {
    const [a, b] = r.take(range(2, 9), 2), k = r.int(2, 5), m = r.int(2, 3);
    return {
      code: `int a = ${a};\nint b = ${b};\nint* p = &a;\n*p += ${k};\np = &b;\n*p *= ${m};\nstd::cout << a << " " << b << " " << *p;`,
      prints: [sp([a + k, b * m, b * m]), `First \`p\` points to \`a\`, so \`*p += ${k}\` changes \`a\`. \`p = &b\` only moves the pointer. After that, \`*p\` is \`b\`.`],
      no: [
        [sp([(a + k) * m, b, (a + k) * m]), "`p = &b` moves the pointer, so the multiplication goes to `b` and no longer to `a`."],
        [sp([a, b, b * m]), "`*p` is not a copy. Writing to it changes the variable that `p` points to."],
        [sp([b * m, b * m, b * m]), "`p = &b` changes where `p` points. It does not copy anything into `a`."],
        [sp([a, b * m, b * m]), "`a` was changed while `p` still pointed to it, and it keeps that value."],
      ],
    };
  });

  make("pointer-alias", 5, 25, r => {
    const [a, b, k] = r.take(range(2, 9), 3), value = r.chance();
    const right = value ? [k, b] : [a, k];
    return {
      code: `int a = ${a};\nint b = ${b};\nint* p = &a;\nint* q = &b;\n${value ? "*p = *q;" : "p = q;"}\n*p = ${k};\nstd::cout << a << " " << b;`,
      prints: [sp(right), value ? `\`*p = *q\` copies the value of \`b\` into \`a\`. The pointers stay where they are, so \`*p = ${k}\` writes to \`a\`.` : `\`p = q\` makes \`p\` point to \`b\` too. So \`*p = ${k}\` writes to \`b\`, and \`a\` is left alone.`],
      no: [
        [sp(value ? [a, k] : [k, b]), value ? "With the `*`, the values are copied. The pointers would only move with `p = q`." : "Without the `*`, the pointer itself changes. `p` no longer points to `a`."],
        [sp([k, k]), "Only one variable is written in the last assignment: the one that `p` points to."],
        [sp([a, b]), "Writing through a pointer changes the variable behind it."],
        [sp([b, k]), "This does both: copy the value and move the pointer. The code does only one of them."],
      ],
    };
  });

  make("pointer-types", 5, 25, r => {
    const t = r.pick(["int", "double", "char"]), [n, p, g] = r.pick([["n", "p", "pp"], ["x", "ptr", "handle"], ["v", "cell", "row"]]);
    const val = {int: "4", double: "2.5", char: "'c'"}[t];
    const [e, d, why] = r.pick([
      [`&${n}`, 1, `\`&\` gives the address of a \`${t}\`, and that is a \`${t}*\`.`], [`&${p}`, 2, `\`${p}\` is already a pointer. Its address is a pointer to a pointer.`],
      [`*${g}`, 1, `Following \`${g}\` once leads to \`${p}\`, which is a \`${t}*\`.`], [`**${g}`, 0, `Following \`${g}\` twice leads through \`${p}\` to the \`${t}\` itself.`],
      [`*${p}`, 0, `Following \`${p}\` leads to the \`${t}\` it points to.`], [`&*${p}`, 1, `\`*${p}\` is the \`${t}\`, and \`&\` takes its address again. That is a \`${t}*\`, like \`${p}\` itself.`]]);
    const name = k => t + "*".repeat(k);
    return {
      ask: `What is the type of \`${e}\`?`, code: `${t} ${n} = ${val};\n${t}* ${p} = &${n};\n${t}** ${g} = &${p};`,
      is: [`\`${name(d)}\``, why],
      no: [0, 1, 2, 3].filter(k => k !== d).map(k => [`\`${name(k)}\``, k > d ? "That is one star too many. Every `*` in an expression removes a star from the type, and every `&` adds one." : "That is a star too few. Every `*` in an expression removes a star from the type, and every `&` adds one."]),
      check: {code: `${t} ${n} = ${val};\n${t}* ${p} = &${n};\n${t}** ${g} = &${p};\nstd::cout << std::is_same_v<std::remove_reference_t<decltype((${e}))>, ${name(d)}>;`, prints: "1"},
    };
  });

  make("array-rest", 5, 26, r => {
    const a = r.int(1, 5), b = r.int(2, 6), n = r.int(5, 6), v = [a, b];
    while (v.length < n) v.push(v.at(-1) + v.at(-2));
    return {
      code: `int a[${n}] = {${a}, ${b}};\nstd::cout << a[${n - 1}] << " ";\nfor (int i = 2; i < ${n}; ++i) {\n  a[i] = a[i - 1] + a[i - 2];\n}\nstd::cout << a[${n - 1}];`,
      prints: [`0 ${v[n - 1]}`, `The elements that the list leaves out start at 0. The loop then builds ${list(v)}.`],
      no: [
        [`${b} ${v[n - 1]}`, "The last listed value is not repeated. Missing elements become 0."],
        [`0 ${v[n - 2]}`, `\`a[${n - 1}]\` is the last element, and the loop does reach it: \`i\` goes up to ${n - 1}.`],
        [`0 ${v[n - 1] + v[n - 2]}`, `The loop stops before \`i\` is ${n}, so there is one step less.`],
        [`0 ${a + b}`, "Each round uses the two elements before it, and those are the new values."],
      ],
    };
  });

  make("address-step", 5, 26, r => {
    const [t, s] = r.pick([["char", 1], ["int", 4], ["double", 8]]), n = r.int(6, 9), i = r.int(2, 5), base = r.int(10, 40) * 100;
    return {
      ask: `\`${t} a[${n}]\` starts at address ${base}. At which address does \`a[${i}]\` start?`,
      is: [String(base + i * s), `${i} elements lie before \`a[${i}]\`, and a \`${t}\` takes ${s} byte${s > 1 ? "s" : ""} on this computer. ${base} + ${i} * ${s} is ${base + i * s}.`],
      no: [
        s > 1 ? [String(base + i), `This moves ${i} bytes. An index moves by whole elements of ${s} bytes.`] : [String(base + i * 4), "A `char` takes 1 byte, not 4."],
        [String(base + (i + 1) * s), `This is the address of \`a[${i + 1}]\`. Index 0 is at the start, so ${i} elements lie before index ${i}.`],
        [String(base + (i - 1) * s), `This is the address of \`a[${i - 1}]\`. Indices start at 0.`],
        [String(base + n * s), "This is the end of the whole array."],
        [String(base), "Only `a[0]` starts at the address of the array."],
      ],
      check: {code: `${t} a[${n}] = {};\nstd::cout << ${base} + (reinterpret_cast<char*>(&a[${i}]) - reinterpret_cast<char*>(a));`, prints: String(base + i * s)},
    };
  });

  make("heap-alias", 5, 39, r => {
    const [a, b] = r.take(range(2, 9), 2), k = r.int(1, 5);
    return {
      code: `int* p = new int(${a});\nint* q = p;\n*q += ${k};\np = new int(${b});\nstd::cout << *p << " " << *q;\ndelete p;\ndelete q;`,
      prints: [`${b} ${a + k}`, `\`q\` holds the address of the first block, which now contains ${a + k}. \`p = new int(${b})\` gives \`p\` another block. \`q\` still points to the first one.`],
      no: [
        [`${b} ${b}`, "`q` copied the address that `p` had at that moment. It does not follow `p` later."],
        [`${b} ${a}`, `\`*q += ${k}\` changes the first block, and \`q\` still points to it.`],
        [`${a + k} ${a + k}`, "`p` does get a new block in the fourth line."],
        [`${a} ${a + k}`, "`p` no longer points to the first block when the values print."],
      ],
    };
  });

  make("count-new", 5, 52, r => {
    const h = r.int(3, 6), w = r.int(4, 8), flat = r.chance(.3);
    if (h === w) return null;
    const right = flat ? 1 : h + 1;
    const code = flat ? `int height = ${h};\nint width = ${w};\nint* grid = new int[height * width];`
      : `int height = ${h};\nint width = ${w};\nint** grid = new int*[height];\nfor (int row = 0; row < height; ++row) {\n  grid[row] = new int[width];\n}`;
    return {
      ask: "How many times must the program use `delete[]` to free this grid completely?", code,
      is: [String(right), flat ? "Everything is in one block from a single `new`, so one `delete[]` frees it." : `Every \`new[]\` needs its own \`delete[]\`: ${h} rows and the array of row pointers.`],
      no: [
        flat ? [String(h + 1), "That would be a grid with one block per row. Here a single `new` makes the whole grid."] : [String(h), "This frees the rows, but the array that holds the row pointers is a block too."],
        [String(h * w), "The squares are not separate blocks. `delete[]` frees a whole array at once."],
        flat ? [String(h), "The rows are not separate blocks here. They lie one after another in the same one."] : ["1", "`delete[] grid` frees only the array of pointers. The rows they point to would leak."],
        [String(w + 1), `The number of rows counts, which is ${h}. ${w} is the length of a row.`],
      ],
      check: {code, leaks: right},
    };
  });

  make("flat-index", 5, 52, r => {
    const h = r.int(3, 5), w = r.int(4, 7), y = r.int(1, h - 1), x = r.int(1, w - 2), k = r.int(2, 4);
    if (h === w || x === y) return null;
    return {
      code: `int height = ${h};\nint width = ${w};\nint* grid = new int[height * width];\nfor (int i = 0; i < height * width; ++i) {\n  grid[i] = i * ${k};\n}\nint row = ${y};\nint col = ${x};\nstd::cout << grid[row * width + col];\ndelete[] grid;`,
      prints: [String((y * w + x) * k), `${y} full rows of ${w} come first, then ${x} more square${x > 1 ? "s" : ""}. That is index ${y * w + x}, and the value there is ${k} times as much.`],
      no: [
        [String(y * w + x), `This is the index. The loop stored ${k} times the index in each square.`],
        [String((y * h + x) * k), "This uses the height. To skip a row, you skip as many squares as a row is wide."],
        [String((x * w + y) * k), "This swaps the row and the column."],
        [String((y * w + x + 1) * k), "This counts squares from 1. The first one has index 0."],
      ],
    };
  });

  make("row-pointers", 5, 52, r => {
    const [a, b, k] = r.take(range(2, 9), 3), swap = r.chance();
    const mid = swap ? "int* t = grid[0];\ngrid[0] = grid[1];\ngrid[1] = t;" : "grid[1] = grid[0];";
    const right = swap ? [b, k] : [k, k];
    return {
      code: `int top[2] = {${a}, ${a}};\nint low[2] = {${b}, ${b}};\nint* grid[2] = {top, low};\n${mid}\ngrid[1][0] = ${k};\nstd::cout << grid[0][0] << " " << grid[1][0];`,
      prints: [sp(right), swap ? "Only the two pointers trade places, so row 0 is now `low` and row 1 is `top`. No number moves until the last assignment." : `Both row pointers now lead to \`top\`. A change through one of them shows through the other.`],
      no: [
        swap ? [sp([a, k]), "After the swap, `grid[0]` points to `low`."] : [sp([a, k]), "`grid[1] = grid[0]` copies the address of the row, not its numbers. There is only one row left to look at."],
        swap ? [sp([k, k]), "The two pointers lead to different rows, so only one of them changes."] : [sp([b, k]), "`grid[0]` still points to `top`. Only `grid[1]` was changed."],
        [sp(swap ? [b, a] : [a, b]), `The assignment of ${k} comes after the pointers were changed, and it writes to row 1.`],
        [sp([k, b]), "The last assignment writes to row 1 and not to row 0."],
      ],
    };
  });

  make("scope-shadow", 5, 38, r => {
    const a = r.int(2, 6), b = r.int(7, 9), k = r.int(1, 3), n = r.int(2, 3), inner = r.chance(.6);
    return {
      code: `int n = ${a};\nfor (int i = 0; i < ${n}; ++i) {\n  ${inner ? "int n" : "n"} = ${b};\n  n += ${k};\n}\nn += ${k};\nstd::cout << n;`,
      prints: [String(inner ? a + k : b + 2 * k), inner ? `The \`n\` in the loop is a second variable. It is made again in every round and is gone at the closing brace. The last line of the code sees the outer \`n\`, which is ${a} + ${k}.` : `There is only one \`n\`. Each round sets it to ${b} and adds ${k}, and the line after the loop adds ${k} once more.`],
      no: [
        [String(inner ? b + 2 * k : a + k), inner ? "The word `int` makes a new variable inside the loop. Changes to it do not reach the outer one." : "Without `int`, the loop changes the outer `n`."],
        [String(inner ? b + k : b + k), "One more line changes `n` after the loop."],
        [String(b + (n + 1) * k), `Every round starts with \`n\` set to ${b}, so the additions do not build up.`],
        [String(a + (n + 1) * k), `The rounds do not add to the outer \`n\`: each one sets its \`n\` to ${b} first.`],
        [String(a), "The line after the loop still changes `n`."],
      ],
    };
  });

  make("shallow-copy", 5, 47, r => {
    const a = r.int(2, 5), [k, m] = r.take([6, 7, 8, 9], 2), deep = r.chance();
    const cls = `struct Box {\n  int* v;\n  int tag;\n${deep ? "  Box(int* p, int t) : v(p), tag(t) {}\n  Box(const Box& o) : v(new int(*o.v)), tag(o.tag) {}\n" : ""}};`;
    return {
      code: `${cls}\n\nint main() {\n  Box a${deep ? `(new int(${a}), 1)` : `{new int(${a}), 1}`};\n  Box b = a;\n  *b.v = ${k};\n  b.tag = ${m};\n  std::cout << *a.v << " " << a.tag;\n  delete a.v;\n${deep ? "  delete b.v;\n" : ""}}`,
      prints: [deep ? `${a} 1` : `${k} 1`, deep ? "The copy constructor makes a new `int` for the copy. The two objects share nothing, so `a` keeps its values." : "The copy that the compiler makes copies the pointer, not the number behind it. Both objects point to the same `int`, but each has its own `tag`."],
      no: [
        [deep ? `${k} 1` : `${a} 1`, deep ? "This is what happens without a copy constructor. Here the copy gets a number of its own." : "The class has no copy constructor of its own. The compiler's version copies the address, so there is only one number."],
        [deep ? `${k} ${m}` : `${k} ${m}`, "`tag` is stored in the object itself, so every copy has its own."],
        [`${a} ${m}`, "`tag` is stored in the object itself. Changing it in `b` cannot reach `a`."],
      ],
    };
  });

  make("which-special", 5, 48, r => {
    const kinds = r.mix([["T b = a;", "C", "A"], ["T c(a);", "C", "D"], ["T d;", "D", "C"], ["a = x;", "A", "C"], ["x = a;", "A", "C"]]).slice(0, 3);
    if (new Set(kinds.map(k => k[1])).size < 2) return null;
    const right = "DD" + kinds.map(k => k[1]).join("");
    const why = {"T b = a;": "`T b = a;` makes a new object, so it is the copy constructor, in spite of the `=`.", "T c(a);": "`T c(a);` makes a new object from an old one: the copy constructor.", "T d;": "`T d;` has nothing to copy, so the default constructor runs.", "a = x;": "`a = x;` changes an object that already exists: copy assignment.", "x = a;": "`x = a;` changes an object that already exists: copy assignment."};
    return {
      code: `struct T {\n  T() { std::cout << "D"; }\n  T(const T&) { std::cout << "C"; }\n  T& operator=(const T&) {\n    std::cout << "A";\n    return *this;\n  }\n};\n\nint main() {\n  T a;\n  T x;\n${kinds.map(k => "  " + k[0]).join("\n")}\n}`,
      prints: [right, "Ask whether the object on the left is new. A new one needs a constructor, and an old one is assigned. " + why[kinds[0][0]]],
      no: kinds.map((k, i) => ["DD" + kinds.map((x, j) => i === j ? x[2] : x[1]).join(""), why[k[0]]]).concat([["DDDADA".slice(0, 5), "A new object that is copied from another one does not start with the default constructor."]]),
    };
  });

  make("count-leaks", 5, 40, r => {
    let blocks = 0, made = 0, freed = 0, lines = [];
    const at = {}, dead = new Set(), alloc = p => { at[p] = ++blocks; made++; return `new int(${r.int(1, 9)})`; };
    lines.push(`int* a = ${alloc("a")};`, `int* b = ${alloc("b")};`);
    for (let i = 0; i < 4; i++) {
      const [p, q] = r.mix(["a", "b"]), k = r.int(0, 2);
      if (k === 0) { if (dead.has(at[p])) return null; dead.add(at[p]); freed++; lines.push(`delete ${p};`); }
      else if (k === 1) lines.push(`${p} = ${alloc(p)};`);
      else { if (at[p] === at[q]) return null; at[p] = at[q]; lines.push(`${p} = ${q};`); }
    }
    const right = made - freed, held = new Set(["a", "b"].map(p => at[p]).filter(x => !dead.has(x))).size;
    if (!freed || !lines.some(l => /= [ab];/.test(l))) return null;
    return {
      ask: "How many of the allocated `int` blocks are never deleted?", code: lines.join("\n"),
      is: [String(right), `There are ${made} uses of \`new\` and ${freed} valid use${freed > 1 ? "s" : ""} of \`delete\`. A block does not go away because a pointer moves on to something else.`],
      no: [
        [String(held), "This counts only blocks that a pointer still holds. Blocks that no pointer can reach any more have leaked too."],
        [String(made), "`delete` does free the block that the pointer holds at that moment."],
        ["0", "Pointers that go out of scope do not free anything."],
        [String(right + 1), "Follow each block, not each pointer. Assigning one pointer to another makes no new block."],
        [String(right - 1), "One more block is lost: assigning to a pointer does not free what it held."],
      ].filter(o => +o[0] >= 0),
      check: {code: lines.join("\n"), leaks: right},
    };
  });

  make("memory-verdict", 5, 41, r => {
    const [p, q] = r.pick([["p", "q"], ["row", "other"], ["a", "b"], ["pixels", "copy"]]), n = r.int(3, 9), k = r.int(0, 3), arr = r.chance();
    const New = arr ? `new int[${n}]` : `new int(${n})`, del = arr ? "delete[]" : "delete", use = x => arr ? `${x}[0]` : `*${x}`;
    const V = [
      [`int* ${p} = ${New};\nint* ${q} = ${p};\n${use(q)} = 1;\nstd::cout << ${use(p)};\n${del} ${q};`, "Nothing: every block is freed exactly once", "There is one block with two pointers to it. Either pointer can be used to free it, and it is freed once, after the last use."],
      [`int* ${p} = ${New};\nint* ${q} = ${New};\n${use(q)} = 1;\n${q} = ${p};\n${del} ${q};`, "It leaks memory", `\`${q} = ${p}\` throws away the only address of the second block. Nobody can delete it any more.`],
      [`int* ${p} = ${New};\nint* ${q} = ${p};\n${use(q)} = 1;\n${del} ${p};\n${del} ${q};`, "It deletes the same block twice", `\`${p}\` and \`${q}\` hold the same address, so the second \`${del}\` frees a block that is already gone.`],
      [`int* ${p} = ${New};\nint* ${q} = ${p};\n${use(q)} = 1;\n${del} ${p};\nstd::cout << ${use(q)};`, "It uses memory after deleting it", `\`${del} ${p}\` frees the block, and \`${q}\` still holds its address. Reading through \`${q}\` is undefined behavior.`],
    ];
    const wrong = [`Some block is freed too early, twice or never. Count the blocks and follow each one.`, "Every block made by `new` is freed here. Follow the addresses, not the names.", "No address is deleted a second time. Look at what each pointer holds at that moment.", "Nothing is read or written after its block is freed."];
    return {
      ask: "What is wrong with this code?", code: V[k][0], is: [V[k][1], V[k][2]], no: r.mix([0, 1, 2, 3].filter(i => i !== k)).map(i => [V[i][1], wrong[i]]),
      check: k === 0 ? {code: V[0][0], leaks: 0} : k === 1 ? {code: V[1][0], leaks: 1} : {code: V[k][0], asan: k === 2 ? "attempting double-free" : "heap-use-after-free"},
    };
  });

  // ================================================================ MP 6: Naive Database
  make("void-cast", 6, 40, r => {
    const [t, v] = r.pick([["int", r.int(10, 90)], ["double", r.int(1, 9) + ".5"], ["std::string", '"Savoy"']]);
    const other = {"int": "double", "double": "int", "std::string": "char"}[t];
    return {
      ask: `Which expression reads the value that \`cell\` points to?`, code: `void* cell = new ${t}(${v});`,
      is: [`\`*static_cast<${t}*>(cell)\``, `A \`void*\` does not know what it points to. The cast tells the compiler that a \`${t}\` is there, and then \`*\` can follow the pointer.`],
      no: [
        ["`*cell`", "This does not compile. The compiler does not know the type behind a `void*`, so it cannot follow it."],
        [`\`static_cast<${t}>(cell)\``, `This tries to turn the address itself into a \`${t}\`. The cast has to be to a pointer type.`],
        [`\`*static_cast<${other}*>(cell)\``, `This compiles, but it reads the bytes of a \`${t}\` as a \`${other}\`. The cast has to name the type that was stored.`],
      ],
      check: {code: `void* cell = new ${t}(${v});\nstd::cout << *static_cast<${t}*>(cell);\ndelete static_cast<${t}*>(cell);`, prints: String(v).replace(/"/g, "")},
    };
  });

  make("capacity-growth", 6, 56, r => {
    const c0 = r.int(1, 3), n = r.int(5, 12);
    let cap = c0, copies = 0, late = c0;
    for (let i = 0; i < n; i++) if (i === cap) { copies += i; cap *= 2; }
    while (late <= n) late *= 2;
    return {
      code: `int size = 0;\nint capacity = ${c0};\nint copies = 0;\nfor (int i = 0; i < ${n}; ++i) {\n  if (size == capacity) {\n    copies += size;\n    capacity *= 2;\n  }\n  ++size;\n}\nstd::cout << capacity << " " << copies;`,
      prints: [`${cap} ${copies}`, `The array only grows when it is full and one more element has to go in. The capacity doubles until ${n} elements fit, and each time all the old ones are copied.`],
      no: [
        [`${n} ${copies}`, `The capacity doubles, so it usually ends above the size. It goes from ${c0} to ${cap}.`],
        [`${late !== cap ? late : cap * 2} ${copies}`, "The array does not grow when it becomes full, only when another element has to go in."],
        [`${cap} ${n}`, "`copies` counts the elements that move to a larger array, not the ones that are added."],
        [`${cap} ${cap - c0 || 1}`, "Add up the sizes at the moments when the array was full."],
        [`${cap} ${n * (n - 1) / 2}`, "That would be the number of copies if the array grew by one place every time."],
      ],
    };
  });

  make("shift-moves", 6, 42, r => {
    const n = r.int(6, 12), i = r.int(1, n - 3), insert = r.chance();
    const right = insert ? n - i : n - i - 1;
    return {
      ask: insert ? `An array holds ${n} values and has room for more. You insert a new value at index ${i} and keep the order. How many values have to move?` : `An array holds ${n} values. You delete the one at index ${i} and close the gap. How many values have to move?`,
      is: [String(right), insert ? `The values at index ${i} to ${n - 1} move one place to the right. That is ${n} - ${i}.` : `The values at index ${i + 1} to ${n - 1} move one place to the left. That is ${n} - ${i} - 1.`],
      no: [
        [String(insert ? n - i - 1 : n - i), insert ? `The value that is at index ${i} now has to move as well.` : "The deleted value does not move. Only the ones behind it do."],
        [String(i), "These are the values in front of the index. They stay where they are."],
        [String(n), "Values in front of the index stay where they are."],
        ["1", "The array has no gaps, so every value behind the index has to move by one."],
      ],
      check: {code: insert ? `int moves = 0;\nfor (int k = ${n}; k > ${i}; --k) {\n  ++moves;\n}\nstd::cout << moves;` : `int moves = 0;\nfor (int k = ${i}; k + 1 < ${n}; ++k) {\n  ++moves;\n}\nstd::cout << moves;`, prints: String(right)},
    };
  });

  make("pointer-arithmetic", 6, 42, r => {
    const v = r.take(range(1, 9), 6), s = r.int(1, 2), k = r.int(1, 2), at = s + k;
    const E = r.take([["*p", v[at], "`*p` is the element that `p` points to now."], ["*(p + 1)", v[at + 1], "`p + 1` is the next element, and `*` reads it."], ["*p + 1", v[at] + 1, "`*` binds more tightly than `+`, so this adds 1 to the value."], ["p[-1]", v[at - 1], "`p[-1]` is the element in front of `p`."], ["p - a", at, "Subtracting two pointers gives the number of elements between them."]], 2);
    const wrong = {"*p": v[s], "*(p + 1)": v[at] + 1, "*p + 1": v[at + 1], "p[-1]": v[5], "p - a": at * 4};
    const say = {"*p": `This forgets the line \`p += ${k}\`.`, "*(p + 1)": "The brackets move the pointer first. The value is read after that.", "*p + 1": "Without brackets, the pointer does not move. 1 is added to the value.", "p[-1]": "Negative indices do not count from the end in C++. They go back from the pointer.", "p - a": "The distance is counted in elements, not in bytes."};
    return {
      code: `int a[6] = {${list(v)}};\nint* p = a + ${s};\np += ${k};\nstd::cout << ${E[0][0]} << " " << ${E[1][0]};`,
      prints: [sp([E[0][1], E[1][1]]), `\`p\` ends at \`a[${at}]\`, which is ${v[at]}. ${E[0][2]} ${E[1][2]}`],
      no: [
        [sp([wrong[E[0][0]], E[1][1]]), say[E[0][0]]], [sp([E[0][1], wrong[E[1][0]]]), say[E[1][0]]], [sp([wrong[E[0][0]], wrong[E[1][0]]]), `${say[E[0][0]]} ${say[E[1][0]]}`],
        [sp([E[0][1] + 1, E[1][1]]), "Follow the pointer step by step from `a[0]`."],
      ],
    };
  });

  make("scope-end", 6, 55, r => {
    const [a, b, c] = r.take([..."abcdefgh"], 3), k = r.int(0, 1);
    const U = c => "~" + c;
    const code = k ? `  Tag x('${a}');\n  {\n    Tag y('${b}');\n  }\n  Tag z('${c}');` : `  Tag x('${a}');\n  Tag y('${b}');\n  {\n    Tag z('${c}');\n  }`;
    const right = k ? [a, b, U(b), c, U(c), U(a)] : [a, b, c, U(c), U(b), U(a)];
    return {
      code: `class Tag {\n public:\n  Tag(char c) : c_(c) { std::cout << c_ << " "; }\n  ~Tag() { std::cout << "~" << c_ << " "; }\n\n private:\n  char c_;\n};\n\nint main() {\n${code}\n}`,
      prints: [sp(right), "An object is destroyed at the closing brace of its block. In one block, the last one made goes first."],
      no: [
        [sp(k ? [a, b, U(b), c, U(a), U(c)] : [a, b, c, U(c), U(a), U(b)]), "Objects in the same block are destroyed in reverse order: the last one made goes first."],
        [sp(k ? [a, b, c, U(c), U(b), U(a)] : [a, b, c, U(a), U(b), U(c)]), k ? "The inner block ends before the third object is made, and its object is destroyed there." : "The order is reversed: the last object made is the first one to go."],
        [sp([a, b, c, U(a), U(b), U(c)]), "Destructors do not run in the order of creation, and an inner block ends earlier."],
        [sp([a, b, c]), "Local objects are destroyed automatically, without a `delete`."],
      ],
    };
  });

  make("next-id", 6, 12, r => {
    const words = r.take(["Urbana", "Savoy", "Peoria", "Joliet", "Aurora"], 4), gone = r.int(0, 2), last = r.chance();
    const del = last ? 2 : gone, id = 3;
    return {
      code: `std::map<int, std::string> rows;\nint next_id = 0;\nfor (std::string s : {"${words[0]}", "${words[1]}", "${words[2]}"}) {\n  rows[next_id++] = s;\n}\nrows.erase(${del});\nrows[next_id++] = "${words[3]}";\nstd::cout << rows.size() << " " << rows.rbegin()->first;`,
      ask: "`rbegin()` points to the last entry of a map. What does this print?",
      prints: [`3 ${id}`, `The three rows get the keys 0, 1 and 2. Deleting key ${del} does not change \`next_id\`, so the new row gets key 3. Three entries are left.`],
      no: [
        [`3 ${del}`, "`next_id` only ever goes up. The key of a deleted row is not used again."],
        [`3 2`, "The keys of the other rows do not move up when one is deleted, and the new row gets the next number."],
        [`4 ${id}`, "`erase` removes the entry, so the map has one less."],
        [`4 4`, "The first key is 0, and one entry was erased."],
      ],
    };
  });

  make("deep-copy-news", 6, 48, r => {
    const rows = r.int(2, 5), cols = r.int(2, 4);
    if (rows === cols) return null;
    const right = 1 + rows, cells = 1 + rows + rows * cols, deep = r.chance();
    return {
      ask: deep ? "A table keeps an array of row pointers. Each row is an array of `void*`, and every cell points to a value of its own. How many uses of `new` does a deep copy of this table need?"
        : "A picture keeps an array of row pointers, and each row is an array of pixels. How many uses of `new` does a deep copy of this picture need?",
      code: `rows: ${rows}\ncolumns: ${cols}`, lang: "text",
      is: [String(deep ? cells : right), deep ? `One array of row pointers, ${rows} arrays of cells, and ${rows} * ${cols} values. If the copy shared any of these blocks, a change or a \`delete\` would hit both tables.` : `One array of row pointers and ${rows} rows. The pixels lie inside the row arrays, so they need no blocks of their own.`],
      no: [
        [String(deep ? right : cells), deep ? "This copies the cells as pointers, so both tables would share the values." : "The pixels are not separate blocks. `new Pixel[...]` makes a whole row at once."],
        [String(rows * cols), "The array of row pointers and the row arrays are blocks as well."],
        ["1", "Copying only the outer array copies addresses. Both objects would then share everything below it."],
        [String(rows), "The array that holds the row pointers is a block too."],
        [String(right - 1 + rows * cols), "The array that holds the row pointers is a block too."],
      ],
      check: {code: deep ? `void*** t = new void**[${rows}];\nfor (int i = 0; i < ${rows}; ++i) {\n  t[i] = new void*[${cols}];\n  for (int j = 0; j < ${cols}; ++j) {\n    t[i][j] = new int(j);\n  }\n}` : `int** t = new int*[${rows}];\nfor (int i = 0; i < ${rows}; ++i) {\n  t[i] = new int[${cols}];\n}`, leaks: deep ? cells : right},
    };
  });

  make("count-copies", 6, 48, r => {
    const kinds = {ByValue: 1, ByRef: 0, Twice: 2};
    const calls = range(1, 3).map(() => r.pick(["ByValue", "ByRef", "Twice"])), n = sum(calls.map(c => kinds[c]));
    if (new Set(calls).size < 2) return null;
    const naive = calls.length, vals = calls.filter(c => c !== "ByRef").length;
    return {
      code: `int copies = 0;\nstruct Table {\n  Table() {}\n  Table(const Table&) { ++copies; }\n};\nvoid ByValue(Table t) {}\nvoid ByRef(const Table& t) {}\nvoid Twice(Table t) {\n  Table other = t;\n}\n\nint main() {\n  Table t;\n${calls.map(c => `  ${c}(t);`).join("\n")}\n  std::cout << copies;\n}`,
      prints: [String(n), "A parameter without `&` is a copy, and `Table other = t` makes one more. A reference copies nothing."],
      no: [
        [String(naive), "Not every call makes exactly one copy. `ByRef` makes none, and `Twice` makes two."],
        [String(vals), "`Twice` copies its parameter once more inside."],
        [String(n + calls.filter(c => c === "ByRef").length), "`const Table&` is a reference. Passing it copies nothing."],
        [String(n + 1), "`Table t;` in `main` uses the default constructor, which does not count."],
        ["0", "Passing an object by value runs its copy constructor."],
      ],
    };
  });

  // ================================================================ MP 7: DNA Splicing
  const Node = "struct Node {\n  int value;\n  Node* next;\n};";
  const chain = (v, tail) => `Node n[${v.length}];\nfor (int i = 0; i < ${v.length}; ++i) {\n  n[i].value = std::vector<int>{${list(v)}}[i];\n  n[i].next = i + 1 < ${v.length} ? &n[i + 1] : nullptr;\n}\nNode* head = &n[0];\n${tail}`;
  const full = (v, body) => `${Node}\n\nint main() {\n${chain(v, body).split("\n").map(l => "  " + l).join("\n")}\n}`;
  const show = h => `for (Node* c = ${h}; c != nullptr; c = c->next) {\n  std::cout << c->value << " ";\n}`;

  make("c-string", 7, 26, r => {
    const w = range(1, r.pick([3, 4, 5, 6, 9, 10])).map(() => r.pick([..."acgt"])).join(""), n = w.length;
    return {
      code: `char s[] = "${w}";\nint n = 0;\nwhile (s[n] != '\\0') {\n  ++n;\n}\nstd::cout << n << " " << sizeof(s);`,
      prints: [`${n} ${n + 1}`, `A C-string ends with a null character. The loop stops there after ${n} letters. The array holds that character too, so it is one longer.`],
      no: [
        [`${n} ${n}`, "The array also holds the null character at the end."],
        [`${n + 1} ${n + 1}`, "The loop stops at the null character and does not count it."],
        [`${n} 8`, "`s` is an array here and not a pointer, so `sizeof` gives the size of the whole array."],
        [`${n - 1} ${n}`, "`n` is the index of the null character, which equals the number of letters in front of it."],
      ],
    };
  });

  make("node-wires", 7, 43, r => {
    const [x, y, z] = r.take(range(1, 9), 3), val = {a: x, b: y, c: z}, k = r.int(0, 2);
    const op = ["a.next = b.next;", "b.next = &a;", "c.next = &a;"][k];
    const E = [["a.next->value", "c.next == nullptr"], ["b.next->value", "a.next->next->next->value"], ["c.next->value", "b.next->next->value"]][k];
    const right = [[z, 1], [x, y], [x, x]][k];
    const why = ["`b.next` holds the address of `c`, so `a` now skips `b`. `c` is still the end.", "`b` points back to `a`. From `a` you go to `b`, to `a` and to `b` again.", "The end now points back to the start, so after `c` comes `a`."][k];
    return {
      code: `${Node}\n\nint main() {\n  Node c{${z}, nullptr};\n  Node b{${y}, &c};\n  Node a{${x}, &b};\n  ${op}\n  std::cout << ${E[0]} << " " << ${k ? E[1] : "(" + E[1] + ")"};\n}`,
      prints: [sp(right), why],
      no: [
        [[[y, 1], "This follows the arrow as it was before the assignment. The line in the middle changed it."], [[z, 0], "`c` was made with `nullptr`, and nothing changes its arrow, so the comparison is true."],
          [[y, 0], "`a.next` was changed and now leads to `c`. The arrow of `c` was not changed, so it is still null."], [[x, 1], "`a.next` is the node behind `a`, and not `a` itself."]],
        [[[z, y], "This follows the arrow of `b` as it was before the assignment. The line in the middle changed it."], [[x, z], "`b.next` no longer leads to `c`, so the way from `a` never gets there."],
          [[z, z], "Both parts follow the old arrow from `b` to `c`, but the line in the middle changed it."], [[y, x], "`b.next` is the node behind `b`, and not `b` itself."]],
        [[[z, x], "`c.next` is the node behind `c`, and not `c` itself."], [[x, z], "This stops one step too early. `b.next` is `c`, and one more step leads to `a`."],
          [[y, x], "The new arrow leads from `c` to `a`, the first node, and not to `b`."], [[z, z], "Both parts stop at `c`. Each has one more step to take, along the new arrow."]],
      ][k].map(([o, w]) => [sp(o), w]),
    };
  });

  make("list-build", 7, 44, r => {
    const v = r.take(range(1, 9), 4), ops = v.map(() => r.chance() ? "Front" : "Back");
    if (new Set(ops).size < 2) return null;
    const run = f => v.reduce((l, x, i) => f(ops[i]) ? [x, ...l] : [...l, x], []);
    return {
      ask: "A list starts empty. `PushFront` adds a node at the head, and `PushBack` adds one at the tail. What does the list contain at the end, from head to tail?",
      code: v.map((x, i) => `list.Push${ops[i]}(${x});`).join("\n"),
      is: [sp(run(o => o === "Front")), "`PushFront` puts a value before everything that is already there, and `PushBack` puts it behind."],
      no: [
        [sp(v), "This puts every value at the tail. `PushFront` adds at the other end."],
        [sp([...v].reverse()), "This puts every value at the head. `PushBack` adds at the other end."],
        [sp(run(o => o === "Back")), "This has the two ends the wrong way round."],
        [sp([...v.filter((x, i) => ops[i] === "Front"), ...v.filter((x, i) => ops[i] === "Back")]), "Each `PushFront` goes before the earlier ones, so those values end up in reverse order."],
        [sp([...v.filter((x, i) => ops[i] === "Front").reverse(), ...v.filter((x, i) => ops[i] === "Back").reverse()]), "Each `PushBack` goes behind the earlier ones, so those values keep their order."],
      ],
      check: {code: `std::list<int> l;\n${v.map((x, i) => `l.push_${ops[i].toLowerCase()}(${x});`).join("\n")}\nfor (int x : l) {\n  std::cout << x << " ";\n}`, prints: sp(run(o => o === "Front"))},
    };
  });

  make("list-unlink", 7, 45, r => {
    const v = r.take(range(1, 9), 5), s = r.int(0, 2), k = r.int(0, 1);
    const steps = "p = p->next;\n".repeat(s), op = k ? "Node* q = p->next;\np->next = q->next;\nq->next = head;\nhead = q;" : "p->next = p->next->next;";
    const cut = v.filter((_, i) => i !== s + 1), right = k ? [v[s + 1], ...cut] : cut;
    return {
      ask: `\`head\` is the first node of the list \`${sp(v)}\`. What does the list contain after this code?`,
      code: `Node* p = head;\n${steps}${op}`,
      is: [sp(right), k ? `\`p\` stands on ${v[s]}. The node behind it, ${v[s + 1]}, is taken out and becomes the new head.` : `\`p\` stands on ${v[s]}. Its arrow now jumps over the next node, so ${v[s + 1]} is no longer in the list.`],
      no: [
        [sp(k ? cut : v.filter((_, i) => i !== s)), k ? "The node is not lost. The last two lines put it at the front." : `\`p\` stands on ${v[s]}, and that node stays. The one behind it is skipped.`],
        [sp(k ? [v[s], ...v.filter((_, i) => i !== s)] : v.filter((_, i) => i !== s + 2)), k ? "The node behind `p` moves, not `p` itself." : "Count the steps again. `p` starts on the first node."],
        [sp(k ? [v[s + 1], ...v] : v.slice(0, s + 1)), k ? "The node moves. It is not copied, so it cannot appear twice." : "The rest of the list still hangs on the skipped node's `next`, and `p` takes that arrow over."],
        [sp(v), "Changing `next` in a node does change the list. `p` is a pointer to a real node."],
      ],
      check: {code: full(v, `Node* p = head;\n${steps}${op}\n${show("head")}`), prints: sp(right)},
    };
  });

  make("list-reverse", 7, 45, r => {
    const v = r.take(range(1, 9), 5), k = r.int(1, 3), done = v.slice(0, k).reverse(), rest = v.slice(k), which = r.chance(.6);
    return {
      ask: `\`head\` is the first node of \`${sp(v)}\`. This loop reverses the list. After **${k}** ${k === 1 ? "round" : "rounds"}, what does the list that starts at \`${which ? "prev" : "cur"}\` contain?`.replace(/\*\*/g, ""),
      code: "Node* prev = nullptr;\nNode* cur = head;\nwhile (cur != nullptr) {\n  Node* next = cur->next;\n  cur->next = prev;\n  prev = cur;\n  cur = next;\n}",
      is: [sp(which ? done : rest), which ? "Each round takes the first node of the rest and puts it in front of `prev`. So the finished part grows in reverse order." : "`cur` moves to the next node in every round. The nodes from there on have not been touched yet."],
      no: [
        [sp(which ? rest : done), which ? "This is the part that is still to do, which starts at `cur`." : "This is the finished part, which starts at `prev`."],
        [sp(which ? v.slice(0, k + 1).reverse() : v.slice(k + 1)), `This is one round too many. The first round moves only the node ${v[0]}.`],
        [sp(which ? v.slice(0, k) : [...rest].reverse()), which ? "The arrows of the finished nodes point backward, so the last one moved comes first." : "The rest of the list is not reversed yet."],
        [sp([...v].reverse()), "The whole list is reversed only after the last round."],
        [sp(v), "The arrows of the finished nodes have already been turned around."],
      ],
      check: {code: full(v, `Node* prev = nullptr;\nNode* cur = head;\nfor (int round = 0; round < ${k}; ++round) {\n  Node* next = cur->next;\n  cur->next = prev;\n  prev = cur;\n  cur = next;\n}\n${show(which ? "prev" : "cur")}`), prints: sp(which ? done : rest)},
    };
  });

  make("list-walk", 7, 45, r => {
    const v = r.take(range(1, 9), 5), k = r.int(0, 3);
    const W = [["c != nullptr", "c = c->next", v], ["c->next != nullptr", "c = c->next", v.slice(0, 4)], ["c != nullptr && c->next != nullptr", "c = c->next->next", [v[0], v[2]]], [`c->value != ${v[2]}`, "c = c->next", v.slice(0, 2)]][k];
    const why = ["The loop visits every node and stops when no node is left.", "The loop stops when it stands on the last node, so that one is never printed.", "The loop moves by two nodes. On the last node, `c->next` is null, so it stops before printing it.", `The test comes before the print, so the loop stops at ${v[2]} without printing it.`][k];
    return {
      ask: `\`head\` is the first node of the list \`${sp(v)}\`. What does this print?`,
      code: `Node* c = head;\nwhile (${W[0]}) {\n  std::cout << c->value << " ";\n  ${W[1]};\n}`,
      is: [`\`${sp(W[2])}\``, why],
      no: [
        [`\`${sp(k === 0 ? v.slice(0, 4) : v)}\``, k === 0 ? "The last node is not null, so it still prints. Only the pointer behind it is null." : "The condition ends the loop before all nodes are printed."],
        [`\`${sp(k === 2 ? [v[0], v[2], v[4]] : k === 3 ? v.slice(0, 3) : v.slice(1))}\``, k === 2 ? "On the last node, `c->next` is null, so the condition is false there." : k === 3 ? "The condition is tested before the print, so this value does not appear." : "The first round prints the node at `head` before it moves on."],
        [`\`${sp(k === 2 ? [v[1], v[3]] : [v[0], v[2]])}\``, k === 2 ? "The first round prints the node at `head` before it moves on." : "Each round moves on by one node."],
        [`\`${v[0]}\``, "The loop goes on as long as the condition is true."],
      ],
      check: {code: full(v, `Node* c = head;\nwhile (${W[0]}) {\n  std::cout << c->value << " ";\n  ${W[1]};\n}`), prints: sp(W[2])},
    };
  });

  make("two-walkers", 7, 45, r => {
    const n = r.int(5, 7), v = r.take(range(1, 9), n), k = r.int(1, 3), fast = r.chance(.5);
    let i = 0, j = 0;
    if (fast) { while (j < n && j + 1 < n) { i++; j += 2; } } else { j = k; while (j < n) { i++; j++; } }
    const body = fast ? "Node* slow = head;\nNode* fast = head;\nwhile (fast != nullptr && fast->next != nullptr) {\n  slow = slow->next;\n  fast = fast->next->next;\n}"
      : `Node* slow = head;\nNode* fast = head;\nfor (int i = 0; i < ${k}; ++i) {\n  fast = fast->next;\n}\nwhile (fast != nullptr) {\n  slow = slow->next;\n  fast = fast->next;\n}`;
    return {
      ask: `\`head\` is the first node of the list \`${sp(v)}\`. What is \`slow->value\` after this code?`, code: body,
      is: [String(v[i]), fast ? `\`fast\` moves two nodes for each one of \`slow\`. When it reaches the end, \`slow\` is in the middle, at index ${i}.` : `\`fast\` starts ${k} ahead and keeps that distance. When it runs off the end, \`slow\` is ${k} before the end.`],
      no: [
        [String(v[i - 1]), "This stops one node too early. The loop still runs while `fast` stands on a node" + (fast ? " that has a next one." : ".")],
        [String(v[i + 1] === undefined ? v[0] : v[i + 1]), i + 1 < n ? "This goes one node too far. Move both pointers together, round by round." : "`slow` moves on in every round of the second loop."],
        [String(v[n - 1]), "This is the last node. `slow` stays behind `fast`."],
        [String(v[fast ? 1 : k]), "`slow` moves in every round of the last loop, not just once."],
        [String(v[0]), "`slow` moves in every round of the last loop."],
      ],
      check: {code: full(v, body + "\nstd::cout << slow->value;"), prints: String(v[i])},
    };
  });

  make("splice-nodes", 7, 45, r => {
    const v = r.take(range(1, 9), 7), a = v.slice(0, 4), b = v.slice(4), s = r.int(0, 2), k = r.int(0, 1);
    const right = [...a.slice(0, s + 1), ...b, ...a.slice(s + 1)], lost = [...a.slice(0, s + 1), ...b];
    const body = "Node* p = one;\n" + "p = p->next;\n".repeat(s) + (k ? "Node* rest = p->next;\np->next = two;\nlast->next = rest;" : "p->next = two;");
    const build = `Node n[7];\nfor (int i = 0; i < 7; ++i) {\n  n[i].value = std::vector<int>{${list(v)}}[i];\n  n[i].next = i == 3 || i == 6 ? nullptr : &n[i + 1];\n}\nNode* one = &n[0];\nNode* two = &n[4];\nNode* last = &n[6];\n(void)last;\n`;
    return {
      ask: `\`one\` starts the list \`${sp(a)}\`. \`two\` starts the list \`${sp(b)}\`, and \`last\` is its last node. What does the list that starts at \`one\` contain after this code?`, code: body,
      is: [sp(k ? right : lost), k ? `\`rest\` saves the address of ${a[s + 1]} before the arrow of \`p\` changes. The last node of the second list then points to it.` : `The arrow from ${a[s]} was the only way to ${a[s + 1]}. Overwriting it without saving the address cuts off the rest.`],
      no: [
        [sp(k ? lost : right), k ? "The rest is not lost: `rest` holds its address, and `last` is connected to it." : "Nothing connects the last node of the second list to the rest of the first. Its `next` is still null."],
        [sp([...a, ...b]), `\`p\` stands on ${a[s]}, not on the last node, so the second list goes in there.`],
        [sp([...a.slice(0, s), ...b, ...a.slice(s)]), "`p` itself stays in front. The new nodes come after it."],
        [sp([...a.slice(0, s + 1), b[0], ...a.slice(s + 1)]), "The first node brings its whole list with it, through its `next`."],
      ],
      check: {code: `${Node}\n\nint main() {\n${(build + body + "\n" + show("one")).split("\n").map(l => "  " + l).join("\n")}\n}`, prints: sp(k ? right : lost)},
    };
  });

  make("last-match", 7, 0, r => {
    const p = r.pick(["ag", "ca", "tc", "gat"]), f = () => r.pick(["c", "t", "g", "cc", "tg", "gt"]), n = r.pick(["ttt", "aa", "ccc"]), s = f() + p + f() + p + r.pick(["", f(), f()]);
    const i = s.indexOf(p), j = s.lastIndexOf(p);
    if (s.split(p).length !== 3 || i === j) return null;
    const put = (at, len) => s.slice(0, at) + n + s.slice(at + len);
    return {
      ask: `\`SpliceIn\` replaces the last occurrence of a pattern in a strand of DNA. The strand is \`${s}\`, the pattern is \`${p}\`, and the new part is \`${n}\`. What is the result?`,
      is: [`\`${put(j, p.length)}\``, `The pattern starts at index ${i} and at index ${j}. The last one is cut out, and \`${n}\` takes its place.`],
      no: [
        [`\`${put(i, p.length)}\``, "This replaces the first occurrence. A search that stops at the first match is not enough."],
        [`\`${s.split(p).join(n)}\``, "This replaces every occurrence. The earlier one has to stay."],
        [`\`${put(j, 0)}\``, "The new part goes in, but the pattern itself has to come out."],
        [`\`${s.slice(0, j) + s.slice(j + p.length)}\``, "The pattern is cut out, but the new part is missing."],
        [`\`${s.slice(0, j) + s.slice(j + p.length) + n}\``, "The new part goes into the gap, not to the end."],
      ],
      check: {code: `std::string s = "${s}";\nstd::cout << s.replace(s.rfind("${p}"), ${p.length}, "${n}");`, prints: put(j, p.length)},
    };
  });
})();
