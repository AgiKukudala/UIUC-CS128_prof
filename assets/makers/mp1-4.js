/* Makers for the topics of MPs 1 to 4: characters, strings, loops, functions, exceptions, files,
   maps, number types, classes, grids and tables of costs. */
(function () {
  "use strict";
  const {make, range, sum, chr, list, sp, nth} = window.CS128.makers;
  const raw = String.raw;

  // ================================================================ MP 1: Hawaiian Words
  make("char-math", 1, 2, r => {
    const c = r.pick([..."bcdefgh"]), k = r.int(2, 6), n = c.charCodeAt(0) + k, off = n - 97;
    return {
      code: `char c = '${c}';\nc = c + ${k};\nstd::cout << c << " " << c - 'a';`,
      prints: [`${chr(n)} ${off}`, `A \`char\` is a small number, so adding ${k} moves ${k} letters on, to \`${chr(n)}\`. \`c - 'a'\` is an \`int\`, and \`${chr(n)}\` is ${off} letters after \`a\`.`],
      no: [
        [`${n} ${off}`, `\`c\` is still a \`char\` after the assignment, and \`std::cout\` shows a \`char\` as a letter, not as its number ${n}.`],
        [`${chr(n)} ${off + 1}`, `This counts from 1. \`'a' - 'a'\` is 0, so \`${chr(n)}\` gives ${off}.`],
        [`${chr(n)} ${chr(97 + off)}`, "Subtracting two `char` values gives an `int`, so the second value prints as a number."],
      ],
    };
  });

  make("tolower-int", 1, 10, r => {
    const c = r.pick([..."BDFGHKMPRT"]), n = c.charCodeAt(0), low = c.toLowerCase(), both = r.chance();
    const a = "std::tolower(c)", b = "static_cast<char>(std::tolower(c))";
    return {
      code: `char c = '${c}';\nstd::cout << ${both ? a : b} << " " << ${both ? b : a};`,
      prints: [both ? `${n + 32} ${low}` : `${low} ${n + 32}`, `\`std::tolower\` returns an \`int\`, so printing it directly shows the number of \`${low}\`, which is ${n + 32}. The cast turns it back into a letter.`],
      no: [
        [`${low} ${low}`, "This forgets that `std::tolower` returns an `int`. Without a cast, `std::cout` shows a number."],
        [both ? `${n} ${low}` : `${low} ${n}`, `${n} is the number of the capital \`${c}\`. The result of \`std::tolower\` is the small letter, which is 32 higher.`],
        [both ? `${c} ${low}` : `${low} ${c}`, `\`c\` itself does not change, but it is not what gets printed. The value printed is what \`std::tolower\` returns.`],
      ],
    };
  });

  make("or-trap", 1, 5, r => {
    const w = r.pick(["banana", "kahele", "aloha", "keiki", "makani", "pahele", "hawane", "lanakila", "kapena"]);
    const [x, y] = r.take([..."aeio"], 2), bug = r.chance(.6);
    const both = [...w].filter(c => c === x || c === y).length, one = [...w].filter(c => c === x).length;
    const vowels = [...w].filter(c => "aeiou".includes(c)).length;
    const right = bug ? w.length : both;
    return {
      code: `int n = 0;\nfor (char c : std::string("${w}")) {\n  if (c == '${x}' || ${bug ? "" : "c == "}'${y}') {\n    ++n;\n  }\n}\nstd::cout << n;`,
      prints: [String(right), bug ? `\`'${y}'\` stands alone after \`||\`. It is a character that is not zero, so it counts as true, and the condition holds for all ${w.length} letters.`
        : `Both sides compare \`c\`, so the loop counts every \`${x}\` and every \`${y}\` in the word: ${both}.`],
      no: [
        bug ? [String(both), `That is the number of \`${x}\` and \`${y}\`. The code would have to say \`c == '${x}' || c == '${y}'\` for it.`]
          : [String(w.length), `Every letter would count if the right side were only \`'${y}'\`. Here it compares \`c\` again.`],
        [String(one), `This counts only the letter \`${x}\`. The part after \`||\` matters too.`],
        [String(vowels), "This counts all vowels, but the condition names only two letters."],
        [String(w.length - both), "This counts the letters that do not match. `||` is true when at least one side is true."],
        ["0", "The condition is true for some letters, so `n` goes up."],
      ],
    };
  });

  make("pair-skip", 1, 6, r => {
    const v = r.pick([..."aeou"]), w = range(1, r.int(2, 3)).map(() => v.repeat(r.int(1, 4))).join(r.pick(["h", "k", "l"])), skip = r.chance(.65);
    const count = s => { let n = 0; for (let i = 0; i + 1 < w.length; i++) if (w[i] === w[i + 1]) { n++; if (s) i++; } return n; };
    const all = [...w].filter(c => c === v).length;
    if (w.length > 9) return null;
    return {
      code: `std::string s = "${w}";\nint pairs = 0;\nfor (size_t i = 0; i + 1 < s.size(); ++i) {\n  if (s[i] == s[i + 1]) {\n    ++pairs;\n${skip ? "    ++i;\n" : ""}  }\n}\nstd::cout << pairs;`,
      prints: [String(count(skip)), skip ? `After a pair, the extra \`++i\` jumps over its second letter, so no letter is used twice. That leaves ${count(true)}.`
        : `Nothing skips the second letter of a pair, so it can also start the next one. Every position with an equal neighbor counts: ${count(false)}.`],
      no: [
        [String(count(!skip)), skip ? "This lets one letter belong to two pairs. The `++i` inside the `if` prevents that." : "This moves on by two letters after a pair. The code has no extra `++i`, so the pairs may overlap."],
        [String(all), "This counts letters. The loop counts places where two equal letters stand next to each other."],
        [String(count(skip) + 1), "The loop stops when `i + 1` reaches the size, so the last letter is never compared with something behind it."],
        [String(w.length - 1), "That is how many neighbors are compared at most, not how many are equal."],
      ],
    };
  });

  make("join-hyphens", 1, 10, r => {
    const p = r.take(["ah", "loh", "keh", "nee", "hoo", "pah", "wah", "mee"], r.int(3, 4)), k = r.int(0, 3);
    const out = [p.join("-"), p.join("-") + "-", p.join("-"), p.map((x, i) => x + (i > 0 ? "-" : "")).join("")][k];
    const body = [
      "  out += parts[i];\n  if (i + 1 < parts.size()) {\n    out += \"-\";\n  }",
      "  out += parts[i];\n  out += \"-\";",
      "  if (i > 0) {\n    out += \"-\";\n  }\n  out += parts[i];",
      "  out += parts[i];\n  if (i > 0) {\n    out += \"-\";\n  }"][k];
    const why = ["The hyphen is added only if another part follows, so there is none at the end.",
      "Nothing checks for the last part, so a hyphen follows it as well.",
      "The hyphen comes before every part except the first one, which puts it exactly between the parts.",
      "The hyphen comes after a part, and only the first part is left out. So the first two parts touch, and there is one at the end."][k];
    return {
      code: `std::vector<std::string> parts = {${p.map(x => `"${x}"`).join(", ")}};\nstd::string out;\nfor (size_t i = 0; i < parts.size(); ++i) {\n${body}\n}\nstd::cout << out;`,
      prints: [out, why],
      no: r.mix([
        [p.join("-"), "This has a hyphen exactly between the parts. Follow the condition for the first and the last value of `i`."],
        [p.join("-") + "-", "A hyphen after the last part needs code that adds one there too. Check what happens when `i` is the last index."],
        [p.map((x, i) => x + (i > 0 ? "-" : "")).join(""), "This leaves out the hyphen after the first part. Check the condition when `i` is 0."],
        ["-" + p.join("-"), "A hyphen in front needs code that adds one before the first part."],
        [p.join(""), "The hyphens do get added: the condition is true for most values of `i`."],
      ]),
    };
  });

  make("else-if", 1, 5, r => {
    const cuts = r.take(range(2, 9), 3).map(x => x * 10), v = Math.max(...cuts) + r.int(1, 9), words = r.pick([["mild", "warm", "hot"], ["slow", "quick", "fast"], ["low", "mid", "high"]]);
    const chain = r.chance(.6), best = cuts.indexOf(Math.max(...cuts));
    if (chain && best === 0) return null;
    const out = chain ? words[0] : sp(words);
    const test = i => `if (n > ${cuts[i]}) {\n  std::cout << "${words[i]}${chain ? "" : " "}";\n}`;
    return {
      code: `int n = ${v};\n` + (chain ? `${test(0)} else ${test(1)} else ${test(2)} else {\n  std::cout << "none";\n}` : range(0, 2).map(test).join("\n")),
      prints: [out, chain ? `The tests run from top to bottom, and ${v} > ${cuts[0]} is already true. Everything after the first true test is skipped.` : `These are three separate \`if\` statements, not a chain. Each one is tested, and all three are true for ${v}.`],
      no: [
        chain ? [sp(words), "All three tests are true, but `else` means that later tests only run when the earlier ones were false."] : [words[0], "Only `else if` would stop after the first match. These statements do not know about each other."],
        [words[best === 0 ? 1 : best], `C++ does not look for the closest limit. It goes through the tests in the order they are written.`],
        [words[2] === words[best] ? words[1] : words[2], "Being last gives a test no priority."],
        ["none", `${v} passes these tests, so something does get printed.`],
      ],
    };
  });

  make("short-circuit", 1, 5, r => {
    const a = r.int(1, 9), b = r.int(1, 9), x = r.int(1, 9), y = r.int(1, 10), and = r.chance();
    const left = a > x, skip = and ? !left : left, b2 = skip ? b : b + 1;
    const res = skip ? !and : b + 1 > y, other = b + 1 > y, word = t => t ? "yes" : "no";
    return {
      code: `int a = ${a};\nint b = ${b};\nif (a > ${x} ${and ? "&&" : "||"} ++b > ${y}) {\n  std::cout << "yes ";\n} else {\n  std::cout << "no ";\n}\nstd::cout << b;`,
      prints: [`${word(res)} ${b2}`, skip ? `\`a > ${x}\` is ${left}, which already settles \`${and ? "&&" : "||"}\`. The right side never runs, so \`b\` stays ${b}.`
        : `\`a > ${x}\` is ${left}, so \`${and ? "&&" : "||"}\` still needs the right side. \`++b\` makes \`b\` ${b + 1}, and \`${b + 1} > ${y}\` is ${other}.`],
      no: [
        [`${word(res)} ${skip ? b + 1 : b}`, skip ? "The right side of the condition is skipped, and its `++b` with it." : "The right side does run here, and `++b` changes the variable for good."],
        [`${word(!res)} ${b2}`, `Work out the left side first: \`${a} > ${x}\` is ${left}. Then ask what \`${and ? "&&" : "||"}\` still needs.`],
        [`${word(!res)} ${skip ? b + 1 : b}`, `Both parts are off. \`${a} > ${x}\` is ${left}, which decides whether \`++b\` runs at all.`],
      ],
    };
  });

  make("default-args", 1, 7, r => {
    const [n, each, fee, e2, f2] = [r.int(2, 5), r.int(3, 6), r.int(1, 2), r.int(7, 9), r.int(3, 5)];
    const f = (a, b, c) => a * b + c, shape = r.int(0, 1);
    const calls = shape ? [`Cost(${n})`, `Cost(${n}, ${e2})`] : [`Cost(${n}, ${e2})`, `Cost(${n}, ${e2}, ${f2})`];
    const v = shape ? [f(n, each, fee), f(n, e2, fee)] : [f(n, e2, fee), f(n, e2, f2)];
    const last = shape ? [v[0], f(n, each, e2)] : [f(n, each, e2), v[1]];
    return {
      code: `int Cost(int n, int each = ${each}, int fee = ${fee}) {\n  return n * each + fee;\n}\n\nint main() {\n  std::cout << ${calls[0]} << " " << ${calls[1]};\n}`,
      prints: [sp(v), `Arguments fill the parameters from the left, and the defaults cover the rest. So the second argument ${e2} is always \`each\`, and a missing \`fee\` is ${fee}.`],
      no: [
        [sp(last), `This gives the second argument to \`fee\`. Arguments cannot skip a parameter: ${e2} goes to \`each\`.`],
        shape ? [sp([n, n * e2]), "A missing argument does not become 0 or 1. The parameter gets the default from the function header."] : [sp([n * e2, v[1]]), `A missing \`fee\` is not 0. It gets its default, ${fee}.`],
        [sp([f(n, each, fee), f(n, each, fee)]), "The defaults are only used for arguments that are missing. An argument that is given wins."],
        [sp([v[1], v[0]]), "The calls print in the order they are written, from left to right."],
      ],
    };
  });

  make("by-value", 1, 7, r => {
    const x = r.int(3, 9), k = r.int(2, 5), m = r.int(2, 3), first = r.chance();
    const keep = first ? "  Bump(x);\n  int y = Scale(x);" : "  int y = Scale(x);\n  Bump(x);";
    return {
      code: `void Bump(int n) {\n  n += ${k};\n}\n\nint Scale(int n) {\n  n *= ${m};\n  return n;\n}\n\nint main() {\n  int x = ${x};\n${keep}\n  std::cout << x << " " << y;\n}`,
      prints: [`${x} ${x * m}`, `Both functions work on their own copy, so \`x\` stays ${x}. \`Scale\` returns its result, and only that reaches \`y\`.`],
      no: [
        [first ? `${x + k} ${(x + k) * m}` : `${x + k} ${x * m}`, "`Bump` changes its parameter `n`, which is a copy. For `x` to change, the parameter would have to be a reference."],
        [first ? `${(x + k) * m} ${(x + k) * m}` : `${x * m + k} ${x * m}`, "This treats both parameters as if they were `x` itself. They are copies."],
        [`${x * m} ${x * m}`, "`n *= " + m + "` changes the copy inside `Scale`. The variable `x` in `main` is not touched."],
      ],
    };
  });

  make("compose", 1, 7, r => {
    const [a, b, c, x] = [r.int(2, 4), r.int(1, 5), r.int(2, 6), r.int(3, 8)];
    const f = v => v * a + b, g = v => v - c;
    return {
      code: `int Grow(int x) {\n  return x * ${a} + ${b};\n}\nint Trim(int x) {\n  return x - ${c};\n}\n\nint main() {\n  std::cout << Grow(Trim(${x})) << " " << Trim(Grow(${x}));\n}`,
      prints: [`${f(g(x))} ${g(f(x))}`, `The inner call runs first, and its result is the argument of the outer one. \`Trim(${x})\` is ${g(x)}, so \`Grow\` gets ${g(x)}. In the second case \`Trim\` gets ${f(x)}.`],
      no: [
        [`${g(f(x))} ${f(g(x))}`, "This runs the outer function first. The argument has to be worked out before the call."],
        [`${f(g(x))} ${f(g(x))}`, "The order matters: multiplying and then subtracting is not the same as subtracting first."],
        [`${(g(x) + b) * a} ${g((x + b) * a)}`, `\`x * ${a} + ${b}\` multiplies first and then adds. This adds first.`],
        [`${g(f(x))} ${g(f(x))}`, "The order matters: in the first case `Trim` runs before `Grow`."],
      ],
    };
  });

  make("overload-pick", 1, 8, r => {
    const kinds = [
      ["7", "int", "double", "A whole number without a decimal point is an `int`."],
      ["7.5", "double", "int", "`7.5` is a `double`, and an exact match always wins."],
      ["9 / 2", "int", "double", "Dividing two `int` values gives an `int`, here 4."],
      ["9 / 2.0", "double", "int", "One `double` is enough to make the whole division a `double`."],
      ["'k'", "char", "string", "Single quotes make one `char`, not a string."],
      ["'k' + 1", "int", "char", "Arithmetic turns a `char` into an `int`, so the sum is an `int`."],
      ["std::string(\"k\")", "string", "char", "A `std::string` with one letter is still a string."],
    ];
    const q = r.take(kinds, 3), right = q.map(k => k[1]);
    return {
      code: `void Show(int) { std::cout << "int "; }\nvoid Show(double) { std::cout << "double "; }\nvoid Show(char) { std::cout << "char "; }\nvoid Show(const std::string&) { std::cout << "string "; }\n\nint main() {\n${q.map(k => `  Show(${k[0]});`).join("\n")}\n}`,
      prints: [sp(right), "The compiler looks at the type of each argument and picks the overload that matches it exactly. " + q.map(k => k[3])[0]],
      no: q.map((k, i) => [sp(right.map((w, j) => i === j ? k[2] : w)), `Look at \`${k[0]}\` again. ${k[3]}`]),
    };
  });

  make("substr", 1, 10, r => {
    const w = r.pick(["keyboards", "algorithm", "blueprint", "clipboard", "importance", "wavelength", "household", "farmhouse"]);
    const p = r.int(2, 3), n = r.int(3, 4);
    return {
      code: `std::string s = "${w}";\nstd::cout << s.substr(${p}, ${n});`,
      prints: [w.substr(p, n), `\`substr(${p}, ${n})\` starts at index ${p}, which is \`${w[p]}\`, and takes ${n} characters.`],
      no: [
        [w.slice(p, n), `The second number is a length, not an end position. ${n} characters are taken.`],
        [w.substr(p - 1, n), `Indices start at 0, so index ${p} is the ${nth(p + 1)} character.`],
        [w.slice(p, n + 1), `This stops at index ${n}. The second number of \`substr\` says how many characters to take.`],
        [w.substr(p, n + 1), `This has one character too many. The length is exactly ${n}.`],
      ],
    };
  });

  make("find-text", 1, 10, r => {
    const [w, t] = r.pick([["banana", "an"], ["mississippi", "ss"], ["lomilomi", "lo"], ["wikiwiki", "ki"], ["cocoa", "co"], ["honolulu", "lu"], ["kukui", "ku"]]);
    const a = w.indexOf(t), b = w.indexOf(t, a + 1), miss = r.pick(["z", "x", "q"]);
    return {
      code: `std::string s = "${w}";\nsize_t first = s.find("${t}");\nstd::cout << first << " " << s.find("${t}", first + 1);\nif (s.find('${miss}') == std::string::npos) {\n  std::cout << " no ${miss}";\n}`,
      prints: [`${a} ${b} no ${miss}`, `\`find\` returns the index where the match starts, counted from 0. With a second argument it starts looking there, so it finds the next match at ${b}. A search without a match returns \`npos\`.`],
      no: [
        [`${a + 1} ${b + 1} no ${miss}`, "Positions in a string start at 0, not at 1."],
        [`${a} ${b}`, `The word has no \`${miss}\`, so \`find\` returns \`npos\` and the last part does print.`],
        [`${a} ${a} no ${miss}`, `The second search starts at index ${a + 1}, behind the start of the first match, so it cannot find that one again.`],
        [`${b} ${a} no ${miss}`, "`find` searches from left to right, so the first match comes first."],
      ],
    };
  });

  const TREE = {exception: null, logic_error: "exception", runtime_error: "exception", invalid_argument: "logic_error", out_of_range: "logic_error"};
  const isA = (t, base) => { while (t) { if (t === base) return true; t = TREE[t]; } return false; };
  make("catch-which", 1, 23, r => {
    const thrown = r.pick(["invalid_argument", "out_of_range", "runtime_error"]);
    const first = r.pick(["invalid_argument", "out_of_range", "runtime_error"]), second = r.pick(["logic_error", "runtime_error"]);
    if (first === second) return null;
    const hs = [first, second, "exception"], hit = hs.findIndex(h => isA(thrown, h)), L = ["A", "B", "C"];
    const all = hs.map((h, i) => isA(thrown, h) ? L[i] : "").join("");
    return {
      code: `try {\n  throw std::${thrown}("bad word");\n${hs.map((h, i) => `} catch (const std::${h}& e) {\n  std::cout << "${L[i]}";`).join("\n")}\n}\nstd::cout << "D";`,
      prints: [L[hit] + "D", `The handlers are tried from top to bottom, and the first one that fits runs. \`std::${thrown}\` ${hs[hit] === thrown ? "has a handler of its own" : `is a kind of \`std::${hs[hit]}\``}. Afterwards the program goes on behind the last handler.`],
      no: [
        [all + "D", "At most one handler of a `try` runs, even if later ones would fit as well."],
        [L[hit], "Once the exception is caught, the program continues normally after the handlers, so `D` prints."],
        [(hit === 2 ? "A" : "C") + "D", hit === 2 ? `\`std::${first}\` is not a base class of \`std::${thrown}\`, so that handler does not fit.` : "`std::exception` fits everything, but it comes last, and an earlier handler already fits."],
        [(hit === 1 ? "A" : "B") + "D", hit === 0 ? "The first handler already fits, so the second is never reached." : `That handler is for a type that \`std::${thrown}\` does not belong to.`],
        ["D", "An exception does not skip the handlers: it goes to the first one that fits."],
      ],
    };
  });

  make("unwind", 1, 23, r => {
    const good = 2 * r.int(2, 9), bad = 2 * r.int(2, 9) + 1, h = good / 2;
    return {
      code: `int Half(int n) {\n  std::cout << "[";\n  if (n % 2 != 0) {\n    throw std::invalid_argument("odd");\n  }\n  std::cout << "]";\n  return n / 2;\n}\n\nint main() {\n  try {\n    std::cout << Half(${good});\n    std::cout << Half(${bad});\n    std::cout << " end";\n  } catch (const std::invalid_argument& e) {\n    std::cout << " " << e.what();\n  }\n}`,
      prints: [`[]${h}[ odd`, `\`Half(${good})\` finishes normally. In \`Half(${bad})\` the \`throw\` leaves the function at once, so there is no \`]\`, no result, and the rest of the \`try\` is skipped.`],
      no: [
        [`[]${h}[ odd end`, "After a handler, the program does not go back into the `try`. The line that prints `end` is skipped for good."],
        [`[]${h}[] odd`, "`throw` leaves the function immediately, so the statement that prints `]` never runs."],
        [`[]${h}[]${(bad - 1) / 2} odd`, "A function that throws returns nothing. No value reaches `std::cout`."],
        ["[ odd", "What was printed before the exception stays on the screen."],
      ],
    };
  });

  make("for-sum", 1, 6, r => {
    const a = r.int(1, 4), s = r.int(2, 3), k = r.int(3, 4), b = a + s * k, eq = r.chance();
    const run = (end, step) => { const v = []; for (let i = a; end ? i <= b : i < b; i += step) v.push(i); return v; };
    const v = run(eq, s);
    return {
      code: `int total = 0;\nfor (int i = ${a}; i ${eq ? "<=" : "<"} ${b}; i += ${s}) {\n  total += i;\n}\nstd::cout << total;`,
      prints: [String(sum(v)), `\`i\` takes the values ${list(v)}. ${eq ? `\`<=\` lets ${b} in` : `${b} itself is not below ${b}, so it is left out`}. The sum is ${sum(v)}.`],
      no: [
        [String(sum(run(!eq, s))), eq ? `This leaves out ${b}, but \`i <= ${b}\` is still true for it.` : `This includes ${b}, but \`i < ${b}\` is false for it.`],
        [String(sum(run(eq, 1))), `This steps by 1. The loop adds ${s} to \`i\` each time.`],
        [String(v.length), "This is how often the loop runs. The body adds the value of `i`, not 1."],
        [String(sum(v) - a), `This misses the first value. The loop starts with \`i\` equal to ${a}.`],
      ],
    };
  });

  make("break-continue", 1, 6, r => {
    const n = r.int(10, 12), a = r.int(2, 4), b = r.int(6, 9), v = [], noBreak = [], swapped = [];
    for (let i = 1; i <= n; i++) { if (i % a === 0) continue; if (i > b) break; v.push(i); }
    for (let i = 1; i <= n; i++) { if (i % a !== 0) noBreak.push(i); }
    for (let i = 1; i <= n; i++) { if (i % a === 0) break; swapped.push(i); }
    const plain = range(1, b);
    return {
      code: `for (int i = 1; i <= ${n}; ++i) {\n  if (i % ${a} == 0) {\n    continue;\n  }\n  if (i > ${b}) {\n    break;\n  }\n  std::cout << i << " ";\n}`,
      prints: [sp(v), `\`continue\` skips the rest of the body for every multiple of ${a}. \`break\` ends the loop at the first other number above ${b}.`],
      no: [
        [sp(noBreak), `\`break\` ends the whole loop at the first number above ${b} that reaches it.`],
        [sp(swapped), "`continue` skips one round. Only `break` would end the loop at the first multiple."],
        [sp(plain), `This prints the multiples of ${a} too. \`continue\` jumps past the \`std::cout\` line.`],
        [sp(plain.filter(i => i % a === 0)), "This is the reverse: the multiples are the ones that are skipped."],
      ],
    };
  });

  // ================================================================ MP 2: DNA Forensics
  const NAMES = ["Nia", "Omar", "Lena", "Ravi", "Tess", "Hugo", "Iris", "Milo"];
  make("cin-tokens", 2, 17, r => {
    const a = r.int(2, 9), d = r.pick([25, 5, 75]), b = r.int(12, 40), L = r.pick([..."xkmq"]);
    if (r.chance()) return {
      ask: `The user types \`${a}.${d}\`. What does this print?`, stdin: `${a}.${d}\n`,
      code: "int whole = 0;\ndouble rest = 0;\nstd::cin >> whole >> rest;\nstd::cout << whole << \" \" << rest;",
      prints: [`${a} 0.${d}`, `Reading an \`int\` stops at the first character that cannot be part of one, which is the dot. The next \`>>\` starts right there and reads \`.${d}\`.`],
      no: [
        [`${a}.${d} 0`, "An `int` cannot hold a fraction. `>>` stops before the dot."],
        [`${a} 0`, `The characters behind the ${a} are not lost. They stay in the stream for the next \`>>\`.`],
        [`${a} ${d}`, `The dot is still in the stream, so the second read sees \`.${d}\` and not \`${d}\`.`],
      ],
    };
    return {
      ask: `The user types \`${b}${L} ${a}\`. What does this print?`, stdin: `${b}${L} ${a}\n`,
      code: "int n = 0;\nchar c = '-';\nint m = 0;\nstd::cin >> n >> c >> m;\nstd::cout << m << c << n;",
      prints: [`${a}${L}${b}`, `The first \`>>\` reads digits and stops at \`${L}\`. The second reads that one character. The third skips the space and reads ${a}.`],
      no: [
        [`0-${b}`, `\`${b}${L}\` does not break the first read. It takes the digits and leaves \`${L}\` for the next one.`],
        [`${b}${L}${a}`, "The variables print in the order of the last line: `m`, `c`, `n`."],
        [`0${L}${b}`, "`>>` skips spaces before it reads a number, so the last read works."],
      ],
    };
  });

  make("comma-split", 2, 35, r => {
    const n = r.pick(NAMES), a = r.int(2, 9), b = r.int(2, 9), k = r.int(0, 2);
    const row = [`${n},${a},${b}`, `${n},,${b}`, `${n},${a},`][k], count = k === 2 ? 2 : 3, last = k === 2 ? a : b;
    const why = ["Every comma ends a cell, and the end of the text ends the last one.", "Between the two commas is an empty cell. `std::getline` still returns it, as an empty string.",
      "The comma ends the second cell. Nothing is left after it, so the next `std::getline` fails and the loop ends."][k];
    return {
      code: `std::istringstream row("${row}");\nstd::string cell;\nstd::string last;\nint cells = 0;\nwhile (std::getline(row, cell, ',')) {\n  ++cells;\n  last = cell;\n}\nstd::cout << cells << " " << last;`,
      prints: [`${count} ${last}`, why],
      no: [
        [`${k === 1 ? 2 : k === 2 ? 3 : 2} ${last}`, k === 1 ? "An empty cell counts too: `std::getline` succeeds and stores an empty string." : k === 2 ? "There is no empty cell after a comma at the very end, because no characters are left to read." : "Two commas separate three cells, not two."],
        [`1 ${row}`, "The third argument makes `std::getline` stop at each comma, not at the end of the line."],
        [`${count} ${n}`, "`last` is overwritten in every round, so it ends up with the final cell."],
        [`${count + 1} ${last}`, "The last call finds nothing and fails, so its round of the loop does not happen."],
      ],
    };
  });

  make("count-keys", 2, 12, r => {
    const w = range(1, r.int(6, 8)).map(() => r.pick([..."tgca"])).join("");
    const seen = [...new Set(w)], n = c => [...w].filter(x => x === c).length, sorted = [...seen].sort();
    const show = ks => ks.map(c => c + n(c)).join(" ");
    return {
      code: `std::map<char, int> count;\nfor (char c : std::string("${w}")) {\n  ++count[c];\n}\nfor (const auto& entry : count) {\n  std::cout << entry.first << entry.second << " ";\n}`,
      prints: [show(sorted), "`++count[c]` creates a missing key with 0 and then adds 1. A `std::map` always goes through its keys in sorted order."],
      no: [
        [show(seen), "This is the order in which the letters first appear. A `std::map` does not remember that: it sorts its keys."],
        [show([...sorted].sort((a, b) => n(b) - n(a))), "The entries are sorted by key, not by count."],
        [sorted.map(c => c + "1").join(" "), "A letter that comes back finds its old entry, and `++` raises the count."],
        [sorted.map(c => c + (n(c) - 1)).join(" "), "A new key starts at 0, but `++` raises it to 1 straight away."],
      ],
    };
  });

  make("map-brackets", 2, 12, r => {
    const [a, b, c] = r.take(NAMES, 3), x = r.int(2, 9), y = r.int(2, 9), look = r.chance(.6);
    const test = look ? `ages["${c}"] == 0` : `ages.count("${c}") == 0`;
    return {
      code: `std::map<std::string, int> ages;\nages["${a}"] = ${x};\nages["${b}"] = ${y};\nif (${test}) {\n  std::cout << "missing ";\n}\nstd::cout << ages.size();`,
      prints: [`missing ${look ? 3 : 2}`, look ? `Asking with brackets creates the key if it is missing, with the value 0. The test is true, and the map has grown to 3.` : "`count` only looks. It returns 0 for a missing key and adds nothing, so the size stays 2."],
      no: [
        [`missing ${look ? 2 : 3}`, look ? "Brackets are not a harmless question: `ages[...]` inserts a missing key." : "Only brackets insert a missing key. `count` leaves the map as it is."],
        [look ? "3" : "2", look ? "A new `int` value in a map starts at 0, so the test is true and the word prints." : "The key is not there, so `count` returns 0 and the word prints."],
        [look ? "2" : "3", "The test is true, because the key was not in the map before."],
      ],
    };
  });

  make("set-insert", 2, 12, r => {
    const base = r.take(range(2, 9), 3), v = r.mix([...base, base[0], r.pick(base)]), n = 3, lo = Math.min(...base);
    if (v[0] === lo) return null;
    return {
      code: `std::set<int> s;\nfor (int x : std::vector<int>{${list(v)}}) {\n  s.insert(x);\n}\nstd::cout << s.size() << " " << *s.begin();`,
      prints: [`${n} ${lo}`, `A set keeps each value once, so ${v.length} insertions leave ${n} elements. It is sorted, so \`begin()\` is the smallest.`],
      no: [
        [`${v.length} ${lo}`, "Inserting a value that is already there changes nothing."],
        [`${n} ${v[0]}`, "A set does not remember the order of insertion. Its first element is the smallest."],
        [`${v.length} ${v[0]}`, "This is how a vector would behave. A set sorts its values and drops repeats."],
      ],
    };
  });

  make("longest-run", 2, 0, r => {
    const unit = r.pick(["GATA", "CCT", "AGA", "TTC"]), a = r.int(1, 2), b = r.int(2, 3), gap = r.pick(["C", "G", "CG"]);
    if (gap[0] === unit[0]) return null;
    const runs = r.mix([a, b]), s = unit.repeat(runs[0]) + gap + unit.repeat(runs[1]) + r.pick(["C", "GG", ""]);
    let best = 0, run = 0, total = 0;
    for (let i = 0; i < s.length;) if (s.startsWith(unit, i)) { run++; total++; best = Math.max(best, run); i += unit.length; } else { run = 0; i++; }
    return {
      ask: `How long is the longest unbroken run of \`${unit}\` in this strand, counted in repeats? Scan from left to right, and use no letter twice.`,
      code: s, lang: "text",
      is: [String(best), `The run is broken by the letters between the two blocks. The blocks have ${runs[0]} and ${runs[1]} repeats, so the longest is ${best}.`],
      no: [
        [String(total), "This adds the two blocks together. The letters between them break the run, so the count starts again."],
        [String(best * unit.length), "This is the length in letters. A run is counted in repeats of the whole sequence."],
        [String(Math.min(...runs)), "This is the shorter block. The longest run counts, wherever it is."],
        [String(total + 1), "This counts matches that share letters or lie in different blocks."],
        [String(best + 1), "Count the repeats that directly follow each other once more."],
      ],
      check: {code: `std::string s = "${s}";\nstd::string u = "${unit}";\nint best = 0;\nint run = 0;\nfor (size_t i = 0; i < s.size();) {\n  bool hit = s.compare(i, u.size(), u) == 0;\n  run = hit ? run + 1 : 0;\n  best = std::max(best, run);\n  i += hit ? u.size() : 1;\n}\nstd::cout << best;`, prints: String(best)},
    };
  });

  make("first-over", 2, 13, r => {
    const v = r.mix(range(1, 9)).slice(0, 5), t = r.int(3, 7), i = v.findIndex(x => x > t), j = v.findLastIndex(x => x > t), top = 10 + r.int(0, 5);
    if (i < 1 || i === j) return null;
    return {
      code: `int FirstOver(const std::vector<int>& v, int limit) {\n  for (size_t i = 0; i < v.size(); ++i) {\n    if (v[i] > limit) {\n      return i;\n    }\n  }\n  return -1;\n}\n\nint main() {\n  std::vector<int> v = {${list(v)}};\n  std::cout << FirstOver(v, ${t}) << " " << FirstOver(v, ${top});\n}`,
      prints: [`${i} -1`, `\`return\` leaves the function at the first value above ${t}, which is ${v[i]} at index ${i}. No value is above ${top}, so the loop ends and the last line returns -1.`],
      no: [
        [`${v[i]} -1`, "The function returns the index `i`, not the value `v[i]`."],
        [`${j} -1`, "The loop does not go on after a match. `return` ends the function at once."],
        [`${i + 1} -1`, "This counts from 1. The first element has index 0."],
        [`${i} 5`, "If nothing matches, the function returns -1, not the size."],
      ],
    };
  });

  make("stoi", 2, 10, r => {
    const a = r.int(12, 48), b = r.int(3, 9), swap = r.chance();
    const x = "s + t", y = "std::stoi(s) + std::stoi(t)";
    return {
      code: `std::string s = "${a}";\nstd::string t = "${b}";\nstd::cout << ${swap ? y : x} << " " << ${swap ? x : y};`,
      prints: [swap ? `${a + b} ${a}${b}` : `${a}${b} ${a + b}`, "`+` on two strings joins them. `std::stoi` turns the text into an `int` first, and then `+` adds."],
      no: [
        [`${a + b} ${a + b}`, "Strings that contain digits are still text. `+` joins them."],
        [`${a}${b} ${a}${b}`, "`std::stoi` returns an `int`, so that `+` is an addition."],
        [swap ? `${a}${b} ${a + b}` : `${a + b} ${a}${b}`, "This has the two results the wrong way round. Only the part with `std::stoi` calculates."],
      ],
    };
  });

  make("header-row", 2, 17, r => {
    const p = r.take(NAMES, r.int(2, 4)), n = p.map(() => r.int(2, 9)), skip = r.chance(.6), rows = p.length + (skip ? 0 : 1), end = `${p.at(-1)},${n.at(-1)}`;
    return {
      code: `std::istringstream file("name,count\\n${p.map((x, i) => `${x},${n[i]}\\n`).join("")}");\nstd::string line;\n${skip ? "std::getline(file, line);\n" : ""}int rows = 0;\nstd::string last;\nwhile (std::getline(file, line)) {\n  ++rows;\n  last = line;\n}\nstd::cout << rows << " " << last;`,
      prints: [`${rows} ${end}`, skip ? "The first `std::getline` uses up the header, so the loop only sees the rows below it." : "Nothing reads the header before the loop, so it counts as a row as well."],
      no: [
        [`${skip ? rows + 1 : rows - 1} ${end}`, skip ? "The header was already read before the loop started." : "No line skips the header here. The loop starts with it."],
        [`${skip ? rows + 2 : rows + 1} ${end}`, "The line break at the end does not start another row: the next `std::getline` finds nothing and fails."],
        [`${rows} ${p[0]},${n[0]}`, "`last` is replaced in every round, so it holds the final row."],
        [`${rows} name,count`, "`last` is replaced in every round, so it holds the final row."],
      ],
    };
  });

  make("vector-start", 2, 10, r => {
    const n = r.int(2, 5), k = r.int(6, 9), round = r.chance(.6);
    return {
      code: `std::vector<int> v${round ? `(${n})` : `{${n}}`};\nv.push_back(${k});\nstd::cout << v.size() << " " << v[0] << " " << v.back();`,
      prints: [round ? `${n + 1} 0 ${k}` : `2 ${n} ${k}`, round ? `Round brackets give the size: ${n} elements, all 0. \`push_back\` adds one more behind them.` : `Braces list the elements, so the vector starts with one element, ${n}. \`push_back\` adds a second.`],
      no: [
        round ? [`2 ${n} ${k}`, `That would be \`v{${n}}\`. Round brackets set the number of elements, not their value.`] : [`${n + 1} 0 ${k}`, `That would be \`v(${n})\`. Braces list the elements themselves.`],
        [round ? `1 ${k} ${k}` : `1 ${n} ${n}`, round ? `The vector is not empty at the start. It already has ${n} zeros, and they stay in front.` : "`push_back` always adds an element at the end."],
        [round ? `${n} 0 ${k}` : `1 ${k} ${k}`, "`push_back` does not overwrite an element. It makes the vector one longer."],
      ],
    };
  });

  make("running-total", 2, 10, r => {
    const v = range(1, 4).map(() => r.int(1, 6)), up = r.chance(.6), a = [...v], b = [...v];
    for (let i = 1; i < 4; i++) a[i] += a[i - 1];
    for (let i = 3; i > 0; i--) b[i] += b[i - 1];
    const right = up ? a : b;
    return {
      code: `int v[4] = {${list(v)}};\nfor (int i = ${up ? 1 : 3}; i ${up ? "< 4; ++i" : "> 0; --i"}) {\n  v[i] += v[i - 1];\n}\nfor (int x : v) {\n  std::cout << x << " ";\n}`,
      prints: [sp(right), up ? "Each step uses the element on the left, which has already been changed. So the sums build up." : "The loop goes from the back to the front. The element on the left has not changed yet, so each sum uses two original values."],
      no: [
        [sp(up ? b : a), up ? "This adds the original neighbor. By the time the loop reaches `v[i]`, `v[i - 1]` is already a sum." : "The sums would build up if the loop ran from front to back. Here the left neighbor is still the original."],
        [sp(v), "`+=` changes the elements of the array itself."],
        [sp(v.map((x, i) => i < 3 ? x + v[i + 1] : x)), "This adds the element on the right. `v[i - 1]` is the one on the left."],
      ],
    };
  });

  make("nested-count", 2, 6, r => {
    const n = r.int(3, 9), k = r.int(0, 2), s = ["int j = 0; j < i", "int j = i; j < n", "int j = 0; j <= i"][k];
    const v = [n * (n - 1) / 2, n * (n + 1) / 2, n * (n + 1) / 2][k], other = [n * (n + 1) / 2, n * (n - 1) / 2, n * (n - 1) / 2][k];
    const per = [range(0, n - 1), range(1, n).reverse(), range(1, n)][k];
    return {
      code: `int n = ${n};\nint count = 0;\nfor (int i = 0; i < n; ++i) {\n  for (${s}; ++j) {\n    ++count;\n  }\n}\nstd::cout << count;`,
      prints: [String(v), `The inner loop depends on \`i\`. It runs ${list(per)} times, which adds up to ${v}.`],
      no: [
        [String(n * n), `The inner loop does not run ${n} times in every round. Its limits depend on \`i\`.`],
        [String(other), "This is off by one in each round. Work out how often the inner loop runs when `i` is 0."],
        [String(2 * n), "The inner loop runs again for every `i`, so its rounds add up over all rounds of the outer loop."],
        [String(n), "This counts only the rounds of the outer loop."],
      ],
    };
  });

  // ================================================================ MP 3: Mountain Paths
  make("int-division", 3, 3, r => {
    const n = r.pick([2, 4, 5]), t = r.int(11, 49);
    if (t % n === 0) return null;
    const i = Math.floor(t / n), d = t / n;
    return {
      code: `int total = ${t};\nint n = ${n};\ndouble a = total / n;\ndouble b = static_cast<double>(total) / n;\nstd::cout << a << " " << b;`,
      prints: [`${i} ${d}`, `\`total / n\` divides two \`int\` values, so the fraction is gone before the result is stored in \`a\`. The cast makes one side a \`double\`, and then the division keeps it.`],
      no: [
        [`${d} ${d}`, "The type of `a` does not change how the division is done. Both operands are `int`, so it drops the fraction."],
        [`${i} ${i}`, "The cast applies to `total` before the division, so the second division works with a `double`."],
        [`${Math.round(d) === i ? i + 1 : Math.round(d)} ${d}`, "Integer division never rounds up. It drops the fraction."],
        [`${d} ${i}`, "This is the wrong way round. The line with the cast is the one that keeps the fraction."],
      ],
    };
  });

  make("truncate", 3, 3, r => {
    const a = r.int(2, 6), b = r.int(2, 6), x = r.int(6, 9), y = r.int(5, 9);
    if (x + y <= 10) return null;
    const s = a + b + 1, both = a + b, f = ((a * 10 + x + b * 10 + y) / 10).toString();
    return {
      code: `int a = ${a}.${x};\nint b = ${b}.${y};\nint c = ${a}.${x} + ${b}.${y};\nstd::cout << a + b << " " << c;`,
      prints: [`${both} ${s}`, `Storing a \`double\` in an \`int\` drops the fraction. \`a\` and \`b\` each lose theirs, so their sum is ${both}. \`c\` gets the sum ${f} first and drops the fraction only once.`],
      no: [
        [`${s} ${s}`, `\`a\` is ${a} and \`b\` is ${b}. Their fractions were gone before the addition.`],
        [`${a + 1 + b + 1} ${Math.round(+f)}`, "Converting to `int` does not round. It cuts off everything after the point."],
        [`${f} ${f}`, "The variables are `int`, so none of them can hold a fraction."],
        [`${both} ${both}`, `In the third line the addition happens with \`double\` values. ${f} becomes ${s}.`],
      ],
    };
  });

  make("scale-order", 3, 3, r => {
    const lo = r.int(1, 4) * 10, w = r.pick([20, 40, 50]), part = r.int(1, 9) * w / 10, hi = lo + w, e = lo + part;
    const p = Math.floor(100 * part / w);
    return {
      code: `int low = ${lo};\nint high = ${hi};\nint e = ${e};\nstd::cout << (e - low) / (high - low) * 100 << " "\n          << 100 * (e - low) / (high - low);`,
      prints: [`0 ${p}`, `The first line computes ${part} / ${w} with whole numbers, which is 0, and 0 * 100 is 0. The second multiplies first, so ${100 * part} / ${w} is ${p}.`],
      no: [
        [`${p} ${p}`, "In algebra both are the same. With `int`, a division in the middle loses its fraction."],
        ["0 0", `The second expression multiplies by 100 before it divides, so the value is large enough to survive: ${100 * part} / ${w}.`],
        [`${part / w} ${p}`, "Both sides of the division are `int`, so the result cannot be a fraction."],
        [`100 ${p}`, `${part} / ${w} does not round up to 1. Whole-number division drops the fraction and gives 0.`],
      ],
    };
  });

  const grid = (r, h, w) => { const v = r.mix(range(1, 9)); let k = 0; return range(1, h).map(() => range(1, w).map(() => v[k++ % 9])); };
  const lit = g => "{" + g.map(x => `{${list(x)}}`).join(", ") + "}";
  make("grid-index", 3, 11, r => {
    const g = grid(r, 3, 3), [a, b] = r.take([0, 1, 2], 2), c = 3 - a - b;
    const right = [g[a][b], g[c][a]];
    return {
      code: `std::vector<std::vector<int>> map = {\n    {${list(g[0])}},\n    {${list(g[1])}},\n    {${list(g[2])}}};\nstd::cout << map[${a}][${b}] << " " << map[${c}][${a}];`,
      prints: [sp(right), `The first index is the row and the second is the column, both counted from 0. Row ${a}, column ${b} holds ${right[0]}.`],
      no: [
        [sp([g[b][a], g[a][c]]), "This swaps the indices. The row always comes first."],
        [sp([g[(a + 2) % 3][(b + 2) % 3], g[(c + 2) % 3][(a + 2) % 3]]), "Rows and columns start at 0, not at 1."],
        [sp([right[0], g[a][c]]), `In \`map[${c}][${a}]\`, the row is ${c} and the column is ${a}.`],
        [sp([g[b][a], right[1]]), `In \`map[${a}][${b}]\`, the row is ${a} and the column is ${b}.`],
      ],
    };
  });

  make("grid-walk", 3, 11, r => {
    const g = grid(r, 3, 3), k = r.int(0, 2), n = r.int(0, 3);
    const walk = [i => g[i][k], i => g[k][i], i => g[i][i], i => g[i][2 - i]], text = [`map[i][${k}]`, `map[${k}][i]`, "map[i][i]", "map[i][2 - i]"];
    const name = [`column ${k}`, `row ${k}`, "the diagonal from the top left", "the diagonal from the top right"], v = f => range(0, 2).map(f);
    return {
      code: `std::vector<std::vector<int>> map = {\n    {${list(g[0])}},\n    {${list(g[1])}},\n    {${list(g[2])}}};\nint sum = 0;\nfor (int i = 0; i < 3; ++i) {\n  sum += ${text[n]};\n}\nstd::cout << sum;`,
      prints: [String(sum(v(walk[n]))), `\`${text[n]}\` walks along ${name[n]}: ${v(walk[n]).join(" + ")}.`],
      no: r.mix([0, 1, 2, 3].filter(m => m !== n)).map(m => [String(sum(v(walk[m]))), `This is ${name[m]}, which would be \`${text[m]}\`. The first index is the row.`])
        .concat([[String(sum(g.flat())), "One loop visits three squares, not all nine."]]),
    };
  });

  make("greedy-path", 3, 0, r => {
    const g = range(0, 2).map(() => range(0, 3).map(() => r.int(10, 39))), s = 1;
    const go = pick => { let row = s, out = [s]; for (let c = 1; c < 4; c++) { row = pick(row, c); out.push(row); } return out; };
    const near = row => [row, row + 1, row - 1].filter(x => x >= 0 && x < 3);
    const best = (row, c, cost) => { let b = null; for (const x of near(row)) if (b === null || cost(x) < cost(b)) b = x; return b; };
    const right = go((row, c) => best(row, c, x => Math.abs(g[x][c] - g[row][c - 1])));
    const low = go((row, c) => best(row, c, x => g[x][c])), signed = go((row, c) => best(row, c, x => g[x][c] - g[row][c - 1]));
    const far = go((row, c) => range(0, 2).reduce((b, x) => Math.abs(g[x][c] - g[row][c - 1]) < Math.abs(g[b][c] - g[row][c - 1]) ? x : b, row));
    const ties = right.slice(1).some((x, i) => near(right[i]).some(y => y !== x && Math.abs(g[y][i + 1] - g[right[i]][i]) === Math.abs(g[x][i + 1] - g[right[i]][i])));
    if (ties || new Set(right).size < 2) return null;
    const flat = [s, s, s, s];
    return {
      ask: "A path starts in row 1, on the left. In each step it goes to the next column: straight ahead, up one row or down one row. It takes the square whose elevation differs least from the current one. Which rows does it visit?",
      code: g.map((x, i) => `row ${i}:  ${x.join("  ")}`).join("\n"), lang: "text",
      is: [list(right), `The path always compares with the square it stands on. From ${g[1][0]}, the closest neighbor in the next column is ${g[right[1]][1]} in row ${right[1]}, and it goes on from there.`],
      no: [
        [list(low), "This takes the lowest square each time. The path wants the smallest change, up or down, and not the lowest ground."],
        [list(far), "This looks at the whole next column. A path can only move by one row at a time."],
        [list(flat), "Going straight only wins if its difference is the smallest, or in a tie."],
        [list(right.map((x, i) => i === 3 ? (x + 1) % 3 : x)), "The last step is wrong. Compare the elevations with the third square of the path, not with the start."],
        [list(right.map((x, i) => i === 2 ? (x === 1 ? 2 : 1) : x)), "The second step is wrong. Compare with the square where the path stands now."],
      ],
      check: {code: `int g[3][4] = ${lit(g)};\nint row = 1;\nstd::cout << row;\nfor (int c = 1; c < 4; ++c) {\n  int best = row;\n  for (int x = 0; x < 3; ++x) {\n    if (std::abs(x - row) <= 1 && std::abs(g[x][c] - g[row][c - 1]) < std::abs(g[best][c] - g[row][c - 1])) {\n      best = x;\n    }\n  }\n  row = best;\n  std::cout << ", " << row;\n}`, prints: list(right)},
    };
  });

  make("class-state", 3, 31, r => {
    const cap = r.int(8, 12), ops = range(1, 4).map(() => r.pick([["Add", r.int(3, 7)], ["Add", r.int(3, 7)], ["Use", r.int(2, 9)]]));
    const run = (clampAdd, refuse) => { let v = 0; for (const [o, n] of ops) { if (o === "Add") v = clampAdd ? Math.min(cap, v + n) : v + n; else if (n <= v) v -= n; else if (!refuse) v = Math.max(0, v - n); } return v; };
    const no = (() => { let v = 0; for (const [o, n] of ops) v += o === "Add" ? n : -n; return v; })();
    const v = run(true, true);
    if (new Set([v, run(false, true), run(true, false), no]).size < 3) return null;
    return {
      code: `class Tank {\n public:\n  void Add(int n) { level_ = std::min(${cap}, level_ + n); }\n  void Use(int n) {\n    if (n <= level_) {\n      level_ -= n;\n    }\n  }\n  int Level() const { return level_; }\n\n private:\n  int level_ = 0;\n};\n\nint main() {\n  Tank t;\n${ops.map(([o, n]) => `  t.${o}(${n});`).join("\n")}\n  std::cout << t.Level();\n}`,
      prints: [String(v), `The object keeps its level between the calls. \`Add\` never goes above ${cap}, and \`Use\` does nothing if there is not enough. That leaves ${v}.`],
      no: [
        [String(run(false, true)), `\`Add\` stops at ${cap}. What does not fit is lost.`],
        [String(no), "This adds and subtracts everything. Check the limit in `Add` and the condition in `Use`."],
        [String(run(true, false)), "If there is not enough, `Use` skips the subtraction. It does not empty the tank."],
        [String(ops.at(-1)[1]), "The level does not start again with each call. The private variable keeps its value."],
        [String(cap), `The tank holds at most ${cap}, but the calls do not leave it full.`],
      ],
    };
  });

  make("which-constructor", 3, 32, r => {
    const [a, b, c, d, e] = r.take(range(2, 9), 5), shapes = r.mix([["Color x;", [a, b], "no arguments"], [`Color x(${c});`, [c, c], "one argument"], [`Color x(${d}, ${e});`, [d, e], "two arguments"]]).slice(0, 2);
    const names = ["p", "q"], out = shapes.map(s => s[1].join("/"));
    return {
      code: `class Color {\n public:\n  Color() : dark_(${a}), light_(${b}) {}\n  Color(int v) : dark_(v), light_(v) {}\n  Color(int dark, int light) : dark_(dark), light_(light) {}\n  void Show() const { std::cout << dark_ << "/" << light_ << " "; }\n\n private:\n  int dark_;\n  int light_;\n};\n\nint main() {\n${shapes.map((s, i) => "  " + s[0].replace(" x", " " + names[i])).join("\n")}\n  p.Show();\n  q.Show();\n}`,
      prints: [sp(out), `The arguments decide which constructor runs. \`p\` has ${shapes[0][2]} and \`q\` has ${shapes[1][2]}.`],
      no: [
        [sp([out[0], `${a}/${b}`]), "The constructor without arguments only runs when none are given."],
        [sp([`${a}/${b}`, out[1]]), "The constructor without arguments only runs when none are given."],
        [sp([out[1], out[0]]), "The objects print in the order of the last two lines: first `p`, then `q`."],
        [sp([`${c}/${b}`, out[1]]), "The constructor with one parameter gives the same value to both members."],
        [sp([out[0], `${d}/${b}`]), "Only one constructor runs, so nothing is filled in from another one."],
        [sp([out[0], `${out[1].split("/")[1]}/${out[1].split("/")[0]}`]), "The members get the values in the order of the parameters: first `dark_`, then `light_`."],
        [sp(["0/0", out[1]]), "Members do not start at 0 by themselves here. The constructor sets them."],
      ],
    };
  });

  make("best-start", 3, 6, r => {
    const v = r.take(range(2, 20), 4).map(x => -x), zero = r.chance(.6), max = Math.max(...v), min = Math.min(...v);
    if (v[0] === max || v[3] === max) return null;
    return {
      code: `std::vector<int> depths = {${list(v)}};\nint top = ${zero ? "0" : "depths[0]"};\nfor (int d : depths) {\n  if (d > top) {\n    top = d;\n  }\n}\nstd::cout << top;`,
      prints: [String(zero ? 0 : max), zero ? "Every value is below 0, so the test is never true and `top` keeps its starting value. That is why a search should start with a real element." : `The search starts with a real element, so it works for negative numbers too. The largest is ${max}.`],
      no: [
        zero ? [String(max), "This is the largest value, but `top` starts at 0, and none of the values is above 0."] : ["0", "0 is not in the list, and `top` starts with the first element."],
        [String(min), `${min} is the smallest value. For negative numbers, the one closest to 0 is the largest.`],
        [String(v[3]), "`top` changes only when the test is true, not in every round."],
        [String(v[0]), zero ? "`top` starts at 0 and not with the first element." : "A later element is larger than the first one."],
      ],
    };
  });

  make("const-method", 3, 31, r => {
    const cls = r.pick([["Map", "width"], ["Grid", "height"], ["Path", "length"]]), f = r.int(0, 1), n = r.int(3, 9);
    const Cap = cls[1][0].toUpperCase() + cls[1].slice(1), v = cls[0].toLowerCase();
    const methods = f ? [`int ${Cap}() const { return ${cls[1]}_; }`, `void Double() { ${cls[1]}_ *= 2; }`] : [`int ${Cap}() { return ${cls[1]}_; }`, `void Double() { ${cls[1]}_ *= 2; }`];
    const bad = f ? `b.Double();` : `std::cout << b.${Cap}();`;
    const opts = [["a.Double();", "`a` is not `const`, so it accepts every method."], [`std::cout << a.${Cap}();`, "`a` is not `const`, so it accepts every method."],
      [`${cls[0]} c = b;`, "Copying only reads `b`, so a `const` object can be copied."], [f ? `std::cout << b.${Cap}();` : "b.Double();", ""]];
    const prog = s => `class ${cls[0]} {\n public:\n  ${methods.join("\n  ")}\n\n private:\n  int ${cls[1]}_ = ${n};\n};\n\nint main() {\n  ${cls[0]} a;\n  const ${cls[0]} b;\n  ${s}\n}`;
    const no = f ? [opts[0], opts[1], opts[2], [opts[3][0], `\`${Cap}\` is marked \`const\`, so a \`const\` object can call it.`]] : [opts[0], opts[1], opts[2]];
    if (f === 0) return {
      ask: `\`a\` is a normal \`${cls[0]}\` and \`b\` is a \`const ${cls[0]}\`. Which line does not compile?`,
      code: `class ${cls[0]} {\n public:\n  ${methods[0]}\n\n private:\n  int ${cls[1]}_ = ${n};\n};`,
      is: [`\`${bad}\``, `\`${Cap}\` only reads, but it is not marked \`const\`. The compiler refuses to call it on a \`const\` object.`],
      no: [[`\`std::cout << a.${Cap}();\``, opts[1][1]], [`\`${cls[0]} c = b;\``, opts[2][1]], [`\`const ${cls[0]}& d = a;\``, "A `const` reference to a normal object is fine. It only promises not to change it."]],
      check: {error: prog(bad), fine: [prog(`std::cout << a.${Cap}();`), prog(`${cls[0]} c = b;`), prog(`const ${cls[0]}& d = a;`)]},
    };
    return {
      ask: `\`a\` is a normal \`${cls[0]}\` and \`b\` is a \`const ${cls[0]}\`. Which line does not compile?`,
      code: `class ${cls[0]} {\n public:\n  ${methods.join("\n  ")}\n\n private:\n  int ${cls[1]}_ = ${n};\n};`,
      is: [`\`${bad}\``, "`Double` changes the object, and it is not marked `const`. A `const` object can only call methods that promise to change nothing."],
      no: r.mix(no).map(o => [`\`${o[0]}\``, o[1]]),
      check: {error: prog(bad), fine: no.map(o => prog(o[0]))},
    };
  });

  make("reference-trace", 3, 27, r => {
    const [a, b] = r.take(range(2, 9), 2), k = r.int(1, 5);
    return {
      code: `int a = ${a};\nint b = ${b};\nint& r = a;\nr = b;\nr += ${k};\nstd::cout << a << " " << b << " " << r;`,
      prints: [sp([b + k, b, b + k]), `\`r\` is another name for \`a\`, for good. \`r = b\` copies ${b} into \`a\`, and \`r += ${k}\` raises \`a\` to ${b + k}. \`b\` never changes.`],
      no: [
        [sp([a, b + k, b + k]), "A reference cannot be moved to another variable. `r = b` copies a value into `a`."],
        [sp([a, b, b + k]), "`r` is not a variable of its own. Whatever happens to `r` happens to `a`."],
        [sp([b + k, b + k, b + k]), "`a` gets the value of `b`, but the two are not connected afterwards."],
        [sp([a + k, b, a + k]), "This skips the line `r = b`, which replaces the value of `a`."],
      ],
    };
  });

  make("vector-param", 3, 27, r => {
    const n = r.int(2, 4), k = r.int(5, 9), v = range(1, n), ref = r.take([0, 1], 1)[0];
    const f = ["std::vector<int> v", "std::vector<int>& v"], names = ["Copy", "Direct"];
    const order = r.mix([0, 1]), size = n + 1;
    return {
      code: `void ${names[0]}(${f[0]}) {\n  v.push_back(${k});\n  v[0] = 0;\n}\nvoid ${names[1]}(${f[1]}) {\n  v.push_back(${k});\n}\n\nint main() {\n  std::vector<int> v = {${list(v)}};\n${order.map(i => `  ${names[i]}(v);`).join("\n")}\n  std::cout << v.size() << " " << v[0];\n}`,
      prints: [`${size} 1`, "`Copy` works on its own copy, which disappears when it returns. Only `Direct` has a reference, so only its `push_back` reaches the vector in `main`."],
      no: [
        [`${n + 2} 0`, "`Copy` has no `&`, so it changes a copy and not the vector of the caller."],
        [`${n} 1`, "`Direct` takes a reference, so its `push_back` changes the caller's vector."],
        [`${size} 0`, "The line `v[0] = 0` is in `Copy`, which only changes its own copy."],
      ],
    };
  });

  // ================================================================ MP 4: Seam Carving
  make("wrap-around", 4, 4, r => {
    const w = r.int(4, 12), c = r.pick([0, 0, w - 1]), safe = r.chance(.65);
    const left = safe ? (c - 1 + w) % w : (c - 1) % w, right = (c + 1) % w;
    return {
      code: `int width = ${w};\nint col = ${c};\nstd::cout << ${safe ? "(col - 1 + width) % width" : "(col - 1) % width"} << " "\n          << (col + 1) % width;`,
      prints: [`${left} ${right}`, c === 0 ? (safe ? `Adding the width first keeps the number positive: ${w - 1} % ${w} is ${w - 1}, the last column.` : "In C++, the remainder of a negative number is negative: -1 % " + w + " is -1. That is why the width is usually added first.")
        : `The last column is ${w - 1}, and one step further wraps around to 0.`],
      no: [
        [`${safe && c === 0 ? -1 : (c - 1 + w) % w} ${right}`, safe ? "Adding the width before `%` avoids a negative result." : `In Python this would be ${w - 1}. In C++ the remainder has the sign of the left side, so it is -1.`],
        [`${left} ${c + 1}`, `\`%\` keeps the result below ${w}, so it wraps around at the edge.`],
        [`${w} ${right}`, `The columns go from 0 to ${w - 1}. A remainder of \`% ${w}\` is never ${w}.`],
        [`0 ${right}`, "Work out the part in brackets first, then the remainder."],
        [`${left} ${right + 1}`, "Columns count from 0, so there is nothing to add."],
      ],
    };
  });

  make("unsigned-wrap", 4, 3, r => {
    const n = r.int(2, 6), k = n + r.int(1, 3), big = 4294967296 - (k - n);
    const less = r.chance();
    return {
      code: less ? `std::vector<int> v = {${list(range(1, n))}};\nif (v.size() - ${k} > 0) {\n  std::cout << "more ";\n} else {\n  std::cout << "fewer ";\n}\nstd::cout << static_cast<int>(v.size()) - ${k};`
        : `unsigned int n = ${n};\nunsigned int k = ${k};\nstd::cout << n - k << " " << static_cast<int>(n) - static_cast<int>(k);`,
      prints: [less ? `more ${n - k}` : `${big} ${n - k}`, less ? `\`size()\` is unsigned, and an unsigned number cannot be negative. ${n} - ${k} wraps around to a huge value, so the test is true. With the cast, the result is ${n - k}.`
        : `An unsigned number cannot be negative, so ${n} - ${k} wraps around to a huge value. As \`int\`, the result is ${n - k}.`],
      no: less ? [
        [`fewer ${n - k}`, "This would be true for `int`. `size()` returns an unsigned type, and there the subtraction wraps around."],
        [`more ${k - n}`, `The cast makes the size an \`int\`, so ${n} - ${k} is negative.`],
        ["fewer 0", "The subtraction does not stop at 0. An unsigned number wraps around, and an `int` goes below 0."],
      ] : [
        [`${n - k} ${n - k}`, "The type is `unsigned int`, which has no negative values."],
        [`0 ${n - k}`, "Unsigned numbers do not stop at 0. They wrap around to the largest value."],
        [`${k - n} ${n - k}`, "The sign is not simply dropped. The value wraps around from 0 to the largest number."],
      ],
    };
  });

  make("edge-energy", 4, 0, r => {
    const w = r.int(4, 5), v = r.take(range(1, 9), w), c = r.pick([0, w - 1, 1]);
    const L = v[(c - 1 + w) % w], R = v[(c + 1) % w], e = (L - R) ** 2, inner = c === 0 ? v[1] : c === w - 1 ? v[w - 2] : v[2];
    return {
      ask: `One row of a picture has these red values, and it wraps around at the edges. The energy from left and right is the difference of the two neighbors, squared. What is it at column ${c}?`,
      code: v.join("  "), lang: "text",
      is: [String(e), `The neighbors of column ${c} are ${L} on the left and ${R} on the right${c === 1 ? "" : ", because the row wraps around"}. (${L} - ${R})² is ${e}.`],
      no: [
        [String((v[c] - inner) ** 2), `This uses the pixel itself, ${v[c]}. The energy compares its two neighbors.`],
        [String(Math.abs(L - R)), "This is the difference without the square."],
        c === 1 ? [String((v[0] - v[1]) ** 2), "Columns count from 0, so column 1 is the second value."] : [String(inner ** 2), "A missing neighbor does not count as 0. The row wraps around to the other end."],
        [String(L * L - R * R < 0 ? R * R - L * L : L * L - R * R), "This squares both values first. The difference comes first, then the square."],
        [String((v[c] - L) ** 2), `This compares the pixel with one neighbor. The energy compares the two neighbors with each other.`],
      ],
      check: {code: `int v[${w}] = {${list(v)}};\nint d = v[(${c} + ${w - 1}) % ${w}] - v[(${c} + 1) % ${w}];\nstd::cout << d * d;`, prints: String(e)},
    };
  });

  make("cost-cell", 4, 0, r => {
    const w = 5, below = r.take(range(3, 19), w), c = r.pick([0, 0, 1, 2, 3, w - 1]), e = r.int(2, 9);
    const near = [c - 1, c, c + 1].filter(x => x >= 0 && x < w).map(x => below[x]), v = e + Math.min(...near), all = e + Math.min(...below);
    if (Math.min(...near) === below[c]) return null;
    return {
      ask: `A seam can move from one row to the next by at most one column. The totals of the row below are shown here. A pixel in column ${c} has an energy of ${e}. What is its own total?`,
      code: `column:  ${range(0, w - 1).map(x => String(x).padStart(2)).join("  ")}\nbelow:   ${below.map(x => String(x).padStart(2)).join("  ")}`, lang: "text",
      is: [String(v), `From column ${c}, the seam reaches ${near.length === 2 ? "two" : "three"} totals: ${list(near)}. The smallest is ${Math.min(...near)}, plus the energy ${e}.`],
      no: [
        [String(all), "This takes the smallest total of the whole row. The seam cannot jump that far."],
        [String(e + below[c]), "This only looks straight down. The diagonal neighbors are allowed too."],
        [String(Math.min(...near)), `This is the cheapest total below. The energy of the pixel itself, ${e}, still has to be added.`],
        [String(e + sum(near)), "The seam uses one pixel per row, so only the smallest total counts and not the sum."],
        [String(e + Math.max(...near)), "This takes the largest total. The cheapest seam uses the smallest."],
      ],
      check: {code: `int b[5] = {${list(below)}};\nint best = b[${c}];\nif (${c} > 0) { best = std::min(best, b[${Math.max(0, c - 1)}]); }\nif (${c} < 4) { best = std::min(best, b[${Math.min(4, c + 1)}]); }\nstd::cout << best + ${e};`, prints: String(v)},
    };
  });

  make("array-shift", 4, 26, r => {
    const v = r.take(range(1, 9), 5), k = r.int(0, 2);
    const L = [...v.slice(1), v[4]], same = v.map(() => v[0]), R = [v[0], ...v.slice(0, 4)];
    const right = [L, same, R][k], loop = ["int i = 0; i < 4; ++i", "int i = 1; i < 5; ++i", "int i = 4; i > 0; --i"][k], body = k ? "a[i] = a[i - 1];" : "a[i] = a[i + 1];";
    const why = ["Every element moves one place to the left. The last one stays, because nothing comes after it, so it is there twice.",
      `The first round copies ${v[0]} into \`a[1]\`. The next round reads \`a[1]\`, which is already ${v[0]}. So the first value spreads through the array.`,
      "The loop starts at the back, so each element is read before it is overwritten. Everything moves one place to the right."][k];
    return {
      code: `int a[5] = {${list(v)}};\nfor (${loop}) {\n  ${body}\n}\nfor (int x : a) {\n  std::cout << x << " ";\n}`,
      prints: [sp(right), why],
      no: [
        k === 1 ? [sp(R), "This would need a loop from the back to the front. From the front, each step reads a value that was just overwritten."] : [sp(same), "No value is overwritten before it is read, so it does not spread. Follow the first two rounds."],
        k === 0 ? [sp([...v.slice(1), v[0]]), "Nothing brings the first element back. It was overwritten in the first round."] : [sp(L), `\`${body}\` copies from the left neighbor, so the elements move to the right.`],
        [sp(k === 0 ? [...v.slice(1), 0] : [0, ...v.slice(0, 4)]), "No line puts a 0 anywhere. The place at the edge keeps its old value."],
        [sp(k === 0 ? R : [v[4], ...v.slice(0, 4)]), k === 0 ? "`a[i] = a[i + 1]` copies from the right, so the elements move to the left." : "Nothing carries the last element around to the front."],
      ],
    };
  });

  make("swap-variants", 4, 27, r => {
    const [a, b] = r.take(range(2, 9), 2), k = r.int(0, 4);
    const F = [
      ["int x, int y", "int t = x;\n  x = y;\n  y = t;", "a, b", [a, b], "The parameters are copies, so swapping them does not reach `a` and `b`."],
      ["int& x, int& y", "int t = x;\n  x = y;\n  y = t;", "a, b", [b, a], "`x` and `y` are other names for `a` and `b`, and `t` saves the first value. So the two really trade places."],
      ["int* x, int* y", "int t = *x;\n  *x = *y;\n  *y = t;", "&a, &b", [b, a], "The `*` goes to the variables behind the pointers, so `a` and `b` trade places."],
      ["int* x, int* y", "int* t = x;\n  x = y;\n  y = t;", "&a, &b", [a, b], "Without `*`, this only swaps the two pointers inside the function. `a` and `b` are not touched."],
      ["int& x, int& y", "x = y;\n  y = x;", "a, b", [b, b], "The first line overwrites `x`, so its old value is lost. The second line copies the same value back."],
    ][k];
    return {
      code: `void Mix(${F[0]}) {\n  ${F[1]}\n}\n\nint main() {\n  int a = ${a};\n  int b = ${b};\n  Mix(${F[2]});\n  std::cout << a << " " << b;\n}`,
      prints: [sp(F[3]), F[4]],
      no: [
        [sp([a, b]), "The function does change the variables of the caller. Look at the type of the parameters."],
        [sp([b, a]), "For a real swap, the function needs access to the variables and a copy of the first value."],
        [sp([b, b]), "This happens when the first value is overwritten before it is saved."],
        [sp([a, a]), "The first line gives `x` the value of `y`, not the other way round."],
      ].map((o, i) => k === 0 || k === 3 ? [o, [o[0], i === 1 ? F[4] : i === 2 || i === 3 ? "Neither variable changes, since the function works on its own copies." : o[1]]][1] : o),
    };
  });

  make("precedence", 4, 4, r => {
    const [a, b, c] = [r.int(5, 20), r.int(7, 25), r.int(2, 5)], d = r.int(2, 5), k = r.int(0, 2), q = (x, y) => Math.trunc(x / y);
    const F = [
      ["a - b / c * d", a - q(b, c) * d, `\`/\` and \`*\` go from left to right: ${b} / ${c} is ${q(b, c)}, times ${d} is ${q(b, c) * d}. The subtraction comes last.`,
        [a - q(b, c * d), "`*` does not come before `/`. They have the same rank and go from left to right."], [q(a - b, c) * d, "`-` has a lower rank, so it waits for `/` and `*`."], [Math.trunc(a - b / c * d), `${b} / ${c} drops its fraction at once, before the multiplication.`], [a - q(b * d, c), "The division comes first, because it is further left."]],
      ["a + b % c * d", a + b % c * d, `\`%\` ranks with \`*\` and \`/\`, from left to right: ${b} % ${c} is ${b % c}, times ${d} is ${b % c * d}. The addition comes last.`,
        [a + b % (c * d), "`*` does not come before `%`. They have the same rank and go from left to right."], [(a + b) % c * d, "`+` has a lower rank, so it waits."], [a + q(b, c) * d, "`%` gives the remainder, not the quotient."], [(a + b % c) * d, "`+` has a lower rank than `*`, so the multiplication comes first."]],
      ["(a + b) / c - d", q(a + b, c) - d, `The brackets come first: ${a + b}. Divided by ${c}, without the fraction, that is ${q(a + b, c)}. The subtraction comes last.`,
        [a + q(b, c) - d, "The brackets force the addition to come first."], [q(a + b, c - d || 9), "The division ranks above the subtraction."], [Math.ceil((a + b) / c) - d, "Whole-number division drops the fraction. It does not round up."], [q(a + b, c) + d, "The last step is a subtraction."]],
    ][k];
    return {
      code: `int a = ${a};\nint b = ${b};\nint c = ${c};\nint d = ${d};\nstd::cout << ${F[0]};`,
      prints: [String(F[1]), F[2]], no: F.slice(3).map(w => [String(w[0]), w[1]]),
    };
  });

  make("increments", 4, 4, r => {
    const n = r.int(2, 30), post = r.chance();
    const a = post ? n : n + 1, b = post ? n + 2 : n + 1, end = n + 2;
    return {
      code: `int n = ${n};\nint a = ${post ? "n++" : "++n"};\nint b = ${post ? "++n" : "n++"};\nstd::cout << a << " " << b << " " << n;`,
      prints: [sp([a, b, end]), `\`n++\` gives the old value and \`++n\` the new one. Both add 1 to \`n\`, so it ends at ${end}.`],
      no: [
        [sp([n + 1, n + 2, end]), "This reads both as `++n`. `n++` hands out the value from before the addition."],
        [sp([n, n + 1, end]), "This reads both as `n++`. `++n` adds first and then hands out the new value."],
        [sp([a, b, n + 1]), "Both lines add 1 to `n`, also the one with `n++`."],
        [sp([post ? n + 1 : n, post ? n + 1 : n + 2, end]), "This has the two forms the wrong way round."],
      ],
    };
  });

  make("tie-break", 4, 10, r => {
    const lo = r.int(1, 4), v = r.mix([lo, lo, r.int(5, 7), r.int(8, 9), r.int(5, 9)]), eq = r.chance();
    const a = v.indexOf(lo), b = v.lastIndexOf(lo);
    if (a === 0 && eq === false && r.chance(.7)) return null;
    return {
      code: `std::vector<int> cost = {${list(v)}};\nsize_t best = 0;\nfor (size_t i = 1; i < cost.size(); ++i) {\n  if (cost[i] ${eq ? "<=" : "<"} cost[best]) {\n    best = i;\n  }\n}\nstd::cout << best;`,
      prints: [String(eq ? b : a), eq ? `\`<=\` also replaces the best on a tie, so the last ${lo} wins, at index ${b}.` : `\`<\` keeps the earlier one on a tie, so the first ${lo} wins, at index ${a}.`],
      no: [
        [String(eq ? a : b), eq ? "With `<=`, an equal value further right takes over." : "With `<`, an equal value does not replace the one found first."],
        [String(lo), "`best` is an index, not the value at that index."],
        [String((eq ? b : a) + 1), "This counts from 1. The first element has index 0."],
        [String(v.indexOf(Math.max(...v))), "This is the largest value. The test looks for smaller ones."],
      ],
    };
  });
})();
