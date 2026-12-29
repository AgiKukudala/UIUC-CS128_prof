/* Makers for what the proficiency exam asks beyond the MPs: tools, testing, polymorphism, iterators,
   graphs, functional C++, moves, design patterns, SQL and binary data. */
(function () {
  "use strict";
  const {make, range, sum, chr, list, sp} = window.CS128.makers;

  // ================================================================ command line, compiling, make, git
  make("cd-path", "tools", 14, r => {
    const root = ["home", "ada"], tree = {cs128: ["mp1", "labs", "notes"], music: ["live", "jazz"]}, top = r.pick(Object.keys(tree)), sub = r.take(tree[top], 2);
    const steps = r.pick([[`cd ../${sub[1]}`], ["cd ..", `cd ${sub[1]}`], ["cd ../..", `cd ${top}/${sub[1]}`], ["cd ../..", `cd ./${top}`], ["cd ~", `cd ${top}`], ["cd ..", "cd .."], [`cd ../${sub[1]}`, "cd .."], [`cd ../../${top}`, `cd ${sub[1]}`]]);
    const go = up => { let p = [...root, top, sub[0]]; for (const s of steps) for (const x of s.slice(3).split("/")) { if (x === "~") p = [...root]; else if (x === "..") { if (up) p.pop(); } else if (x !== ".") p.push(x); } return "/" + p.join("/"); };
    const right = go(true), start = "/" + [...root, top, sub[0]].join("/");
    return {
      ask: `You are in \`${start}\`. What does \`pwd\` print after these commands?`, code: steps.join("\n"), lang: "sh",
      is: [`\`${right}\``, "`..` is the folder above, `.` is the current one, and `~` is your home folder, here `/home/ada`. Each `cd` starts from where the last one ended."],
      no: [
        [`\`${go(false)}\``, "Each `..` goes up one folder before the rest of the path is followed."],
        [`\`${right.split("/").slice(0, -1).join("/")}\``, "This is one folder too far up."],
        [`\`${start}\``, "The commands do lead to another folder. Follow them one by one."],
        [`\`/${steps.at(-1).slice(3).replace(/^(\.\.?\/|~)+/, "").replace(/^\.+$/, "")}\``, "A path that does not start with `/` is followed from the current folder, not from the top."],
        [`\`${right}/${sub[0]}\``, "Going up leaves the last folder, so its name disappears from the path."],
        ["`/home`", "That is one level above your home folder. Count the `..` again."],
      ],
      check: {sh: `R=$(pwd -P)\nmkdir -p ${Object.keys(tree).flatMap(t => tree[t].map(s => `"$R/home/ada/${t}/${s}"`)).join(" ")}\nHOME="$R/home/ada"\ncd "$R${start}"\n${steps.join("\n")}\npwd -P | sed "s|^$R||"`, prints: right},
    };
  });

  make("argv-parts", "tools", 16, r => {
    const words = r.pick([["fall", "2026"], ["blue", "whale"], ["big", "ten"]]), n = r.int(3, 40), file = r.pick(["out.txt", "log.txt", "map.dat"]), q = r.chance(.65);
    const args = q ? ["-n", String(n), words.join(" "), file] : ["-n", String(n), ...words, file], cmd = `./report -n ${n} ${q ? `"${words.join(" ")}"` : words.join(" ")} ${file}`;
    const k = r.int(2, 4), all = ["./report", ...args];
    if (!all[k + 1]) return null;
    return {
      ask: `The program is started with \`${cmd}\`. What does it print?`, args,
      code: `int main(int argc, char* argv[]) {\n  std::cout << argc << " " << argv[${k}];\n}`,
      prints: [`${all.length} ${all[k]}`, `\`argv[0]\` is the program itself, so it counts too. ${q ? "The quotes keep the two words together as one argument." : "Without quotes, every space separates two arguments."}`],
      no: [
        [`${all.length - 1} ${all[k]}`, "`argc` includes the name of the program."],
        [`${all.length} ${all[k + 1]}`, "`argv[0]` is the program, so `argv[1]` is the first argument behind it."],
        [`${q ? all.length + 1 : all.length - 1} ${all[k]}`, q ? "The quotes make one argument out of the two words." : "The two words are not in quotes, so they are two arguments."],
        [`${all.length} ${all[k - 1]}`, "Count from 0, starting with the program itself."],
      ],
    };
  });

  make("argv-text", "tools", 16, r => {
    const a = r.int(11, 49), b = r.int(2, 9);
    return {
      ask: `The program is started with \`./add ${a} ${b}\`. What does it print?`, args: [String(a), String(b)],
      code: "int main(int argc, char* argv[]) {\n  std::string a = argv[1];\n  std::string b = argv[2];\n  std::cout << a + b << \" \" << std::stoi(a) + std::stoi(b);\n}",
      prints: [`${a}${b} ${a + b}`, "Arguments always arrive as text. `+` joins two strings, and only `std::stoi` turns them into numbers that can be added."],
      no: [[`${a + b} ${a + b}`, "The arguments look like numbers, but they are strings, so the first `+` joins them."], [`${a}${b} ${a}${b}`, "`std::stoi` returns an `int`, so the second `+` adds."], [`./add${a} ${a + b}`, "`argv[0]` is the program. The code uses `argv[1]` and `argv[2]`."]],
    };
  });

  make("build-stage", "tools", 20, r => {
    const [f, k] = r.pick([["Twice", 2], ["Triple", 3], ["Tenfold", 10]]), n = r.int(3, 9), s = r.int(0, 3);
    const head = `int ${f}(int n);`, def = `int ${f}(int n) { return n * ${k}; }`;
    const files = [
      [["main.cc", `#include <iostream>\n#include "calc.h"\nint main() { std::cout << ${f}(${n}); }`], ["calc.h", head], ["calc.cc", `#include "calc.h"\n${def}`]],
      [["main.cc", `#include <iostream>\nint main() { std::cout << ${f}(${n}); }`], ["calc.h", head], ["calc.cc", `#include "calc.h"\n${def}`]],
      [["main.cc", `#include <iostream>\n#include "calc.h"\nint main() { std::cout << ${f}(${n}); }`], ["calc.h", head], ["calc.cc", `#include "calc.h"\nint ${f}(double n) { return n * ${k}; }`]],
      [["main.cc", `#include <iostream>\n#include "calc.h"\nint main() { std::cout << ${f}(${n}); }`], ["calc.h", def], ["calc.cc", `#include "calc.h"`]],
    ][s];
    const O = [`It builds, and the program prints ${n * k}`, `The compiler does not know \`${f}\` in \`main.cc\``, `The linker cannot find a definition of \`${f}(int)\``, `The linker finds \`${f}(int)\` defined twice`];
    const why = ["`main.cc` sees the declaration in the header, and the linker finds one definition in `calc.cc`.", "`main.cc` does not include the header, so the name is used without a declaration. Each file is compiled on its own.", "The header promises a function that takes an `int`, but `calc.cc` defines another one, for `double`. That is an overload, so the promised one is missing.", "The header contains the whole function, and both source files include it. So each object file has a copy."];
    const not = ["Something is missing or there twice. Go through the files the way the compiler and the linker do.", "`main.cc` does have a declaration, or it would not get as far as the linker.", "There is a definition with exactly this parameter type.", "Only one object file contains the definition."];
    return {
      ask: "What happens when you run `clang++ main.cc calc.cc -o calc`?", code: files.map(x => `// ${x[0]}\n${x[1]}`).join("\n\n"),
      is: [O[s], why[s]], no: r.mix([0, 1, 2, 3].filter(i => i !== s)).map(i => [O[i], s === 1 && i > 1 ? "The build does not get to the linker. The compiler already stops at `main.cc`." : not[i]]),
      check: {sh: files.map(x => `cat > ${x[0]} <<'END'\n${x[1]}\nEND`).join("\n") + `\nif clang++ -std=c++20 main.cc calc.cc -o calc 2> err; then echo "0 $(./calc)"\nelif grep -qi "undeclared\\|not declared" err; then echo 1\nelif grep -qi "duplicate symbol\\|multiple definition" err; then echo 3\nelif grep -qi "undefined" err; then echo 2\nelse cat err; fi`, prints: s ? String(s) : `0 ${n * k}`},
    };
  });

  make("make-rebuild", "tools", 21, r => {
    const [a, b] = r.pick([["shapes", "color"], ["tree", "node"], ["bank", "money"], ["parser", "token"]]), dep = {"main.o": ["main.cc", a + ".h"], [a + ".o"]: [a + ".cc", a + ".h"], [b + ".o"]: [b + ".cc", b + ".h"]};
    if (r.chance()) dep[a + ".o"].push(b + ".h");
    if (r.chance()) dep["main.o"].push(b + ".h");
    const edit = r.pick([a + ".h", b + ".h", b + ".h", a + ".cc", b + ".cc", "main.cc"]), objs = Object.keys(dep), hit = objs.filter(o => dep[o].includes(edit));
    const right = [...hit, "app"], same = edit.replace(/\..*/, "") + ".o";
    const mk = say => `app: ${objs.join(" ")}\n\t${say ? "@echo app; touch app" : `clang++ ${objs.join(" ")} -o app`}\n` + objs.map(o => `${o}: ${dep[o].join(" ")}\n\t${say ? `@echo ${o}; touch ${o}` : `clang++ -c ${dep[o][0]}`}`).join("\n");
    return {
      ask: `Everything is up to date. You change \`${edit}\` and run \`make\`. Which targets are built again?`, code: mk(false), lang: "make",
      is: [list(right), `\`make\` rebuilds every target that depends on a newer file. ${list(hit)} ${hit.length > 1 ? "list" : "lists"} \`${edit}\`, and \`app\` depends on ${hit.length > 1 ? "them" : "it"}.`],
      no: [
        [list([...objs, "app"]), "`make` skips a target if none of its dependencies changed. That is what it is for."],
        [list(hit), "`app` depends on the object files, so it is linked again after they change."],
        ["app", `\`app\` does not list \`${edit}\` directly. The object files that use it have to be compiled first.`],
        [list([dep[same] ? same : "main.o", "app"]), `Every target that lists \`${edit}\` is rebuilt, whatever its name is.`],
        [list([...objs.filter(o => !hit.includes(o)), "app"]), `These object files do not list \`${edit}\`.`],
        ["Nothing", "The changed file is newer than the targets that depend on it."],
      ],
      check: {sh: `cat > Makefile <<'END'\n${mk(true)}\nEND\ntouch -t 202601010101 ${[...new Set(Object.values(dep).flat())].join(" ")}\ntouch -t 202601010102 ${objs.join(" ")}\ntouch -t 202601010103 app\ntouch ${edit}\nmake | sort | tr '\\n' ' '`, prints: sp([...right].sort())},
    };
  });

  make("git-commit", "tools", 22, r => {
    const [a, b] = r.take(["main.cc", "list.cc", "tree.cc", "util.h"], 2), c = r.pick(["notes.txt", "test.cc", "todo.md"]), k = r.int(0, 3);
    const E = [
      [[`edit ${a}`, `edit ${b}`, `git add ${a}`, 'git commit -m "Update"'], [a], `Only \`${a}\` was staged. The change in \`${b}\` stays in your folder.`],
      [[`edit ${a}`, `git add ${a}`, `create ${c}`, 'git commit -m "Update"'], [a], `\`${c}\` is new and was never added, so git does not track it yet.`],
      [[`edit ${a}`, `create ${c}`, `git add ${a} ${c}`, `edit ${b}`, 'git commit -m "Update"'], [a, c], `The staged files go into the commit, also the new one. \`${b}\` was changed but not added.`],
      [[`edit ${a}`, `edit ${b}`, "git add .", `create ${c}`, 'git commit -m "Update"'], [a, b], `\`git add .\` stages what is there at that moment. \`${c}\` was created later.`]][k];
    const name = s => [...s].sort().join(", ");
    return {
      ask: `\`${a}\` and \`${b}\` are already in the repository. Which files does the new commit change?`, code: E[0].map(x => x.startsWith("git") ? x : "# " + x).join("\n"), lang: "sh",
      is: [name(E[1]), `A commit takes what is staged with \`git add\`. ${E[2]}`],
      no: [
        [name([a, b, c]), "A commit does not take everything that changed. Only staged changes go in."], [name([a, b]), "Being tracked is not enough. A change has to be staged with `git add`."], [name([a]), "More than this one file was staged."],
        [name([a, c]), `Check when \`${c}\` was created and whether it was staged.`], [name([b]), "This is what was not staged."], [name([b, c]), "This is what was not staged."], [name([c]), "Look at which files `git add` was given."],
      ],
      check: {sh: `git init -q .\necho 1 > ${a}\necho 1 > ${b}\ngit add .\ngit commit -q -m first\n${E[0].map(x => x.startsWith("git commit") ? x.replace("commit", "commit -q") : x.startsWith("git") ? x : `echo 2 >> ${x.split(" ")[1]}`).join("\n")}\ngit show --name-only --format= HEAD | sort | tr '\\n' ' '`, prints: sp([...E[1]].sort())},
    };
  });

  // ================================================================ testing and debugging
  make("breakpoint", "tests", 18, r => {
    const s = r.int(1, 5), k = r.int(2, 4), hit = r.int(2, 4), after = r.chance(.4);
    let t = s, before = 0; for (let i = 1; i <= hit; i++) { before = t; t += i * k; }
    return {
      ask: `You set a breakpoint on line ${after ? 5 : 4} and let the program continue until it has stopped there ${hit} times. What is \`total\` at that moment?`,
      code: `int total = ${s};\nfor (int i = 1; i <= 5; ++i) {\n  int step = i * ${k};\n  total += step;\n${after ? "  std::cout << total;\n" : ""}}`,
      is: [String(after ? t : before), after ? `Line 4 has already run in this round, so \`total\` includes ${hit} steps.` : `The debugger stops before it runs the line. So \`total\` includes only the ${hit - 1} step${hit > 2 ? "s" : ""} of the earlier rounds.`],
      no: [
        [String(after ? before : t), after ? "This is the value before line 4 of this round, but the breakpoint is one line further down." : "The addition on line 4 has not happened yet when the debugger stops there."],
        [String(hit * k), "This is the value of `step` in this round."],
        [String(t + (hit + 1) * k), "This is one round too many."],
        [String(s), "The loop has already changed `total` in the earlier rounds."],
      ],
      check: {code: `int total = ${s};\nfor (int i = 1; i <= 5; ++i) {\n  int step = i * ${k};\n${after ? `  total += step;\n  if (i == ${hit}) { std::cout << total; }` : `  if (i == ${hit}) { std::cout << total; }\n  total += step;`}\n}`, prints: String(after ? t : before)},
    };
  });

  make("exposing-input", "tests", 28, r => {
    const [what, n] = r.pick([["Shipping is free for orders of LIMIT dollars or more.", 50], ["Riders must be at least LIMIT inches tall.", 48], ["A group of LIMIT or more people gets a discount.", 12], ["A score of LIMIT or higher passes.", 80]]), lim = n + r.int(-5, 5);
    return {
      ask: `${what.replace("LIMIT", lim)} The function below has a mistake. Which input shows it?`, code: `bool Allowed(int n) {\n  return n > ${lim};\n}`,
      is: [String(lim), `The rule includes ${lim} itself, but \`${lim} > ${lim}\` is false. Mistakes like this sit exactly on the limit, so always test the limit itself.`],
      no: r.mix([[String(lim + 1), "The function gives the right answer here, so the test passes and shows nothing."], [String(lim - 1), "The function correctly says no, so the test passes and shows nothing."], [String(lim * 2), "This is far above the limit, where the function is right."], ["0", "This is far below the limit, where the function is right."]]),
      check: {code: `for (int n : {0, ${lim - 1}, ${lim}, ${lim + 1}, ${lim * 2}}) {\n  if ((n > ${lim}) != (n >= ${lim})) {\n    std::cout << n;\n  }\n}`, prints: String(lim)},
    };
  });

  make("require-check", "tests", 29, r => {
    const n = r.int(4, 9), L = range(1, 5).map(() => [r.pick(["CHECK", "CHECK", "REQUIRE"]), r.pick([[`n > ${r.int(1, n - 1)}`, 1], [`n > ${r.int(n, 12)}`, 0], [`n % 2 == ${n % 2}`, 1], [`n % 2 == ${1 - n % 2}`, 0]])]);
    let fails = 0, stop = false, all = 0;
    for (const [m, [, ok]] of L) { if (!ok) { all++; if (!stop) fails++; if (m === "REQUIRE") stop = true; } }
    if (!stop || all === fails || new Set(L.map(l => l[1][0])).size < 5) return null;
    return {
      ask: "How many failed assertions does Catch2 report for this test case?", code: `TEST_CASE("n") {\n  int n = ${n};\n${L.map(l => `  ${l[0]}(${l[1][0]});`).join("\n")}\n}`,
      is: [String(fails), "A failed `CHECK` is reported and the test goes on. The first failed `REQUIRE` is reported too, but it ends the test case, so the lines below it never run."],
      no: [[String(all), "This counts every false line. After a failed `REQUIRE`, the rest of the test case does not run."], [String(fails - 1), "The `REQUIRE` that ends the test case is a reported failure too."], ["1", "A failed `CHECK` does not end the test case."], [String(all + 1), "Work out each condition. Some of them are true."], [String(L.length), "Work out each condition. Some of them are true."], ["0", "At least one condition is false."]],
      check: {code: `int n = ${n};\nint failed = 0;\ndo {\n${L.map(l => `  if (!(${l[1][0]})) {\n    ++failed;\n${l[0] === "REQUIRE" ? "    break;\n" : ""}  }`).join("\n")}\n} while (false);\nstd::cout << failed;`, prints: String(fails)},
    };
  });

  make("sections", "tests", 29, r => {
    const [a, b, c] = r.take([..."abcxyz"], 3), end = r.chance(.6), three = r.chance(.4), S = three ? [a, b, c] : [a, b], e = end ? "|" : "";
    return {
      ask: "What does this test case print?", code: `TEST_CASE("list") {\n  std::cout << "[";\n${S.map(x => `  SECTION("${x}") { std::cout << "${x}"; }`).join("\n")}\n${end ? '  std::cout << "|";\n' : ""}}`,
      is: [`\`${S.map(x => "[" + x + e).join("")}\``, `Catch2 runs the test case once for every section, each time from the top. So the shared lines run ${S.length} times.`],
      no: [[`\`[${S.join("")}${e}\``, "The blocks do not run one after the other in a single pass. Each one gets a fresh start."], [`\`[${S.map(x => x + e).join("")}\``, "The lines above the `SECTION` blocks run again for each of them."], [`\`[${a}${e}\``, "All sections run, not only the first one."], [`\`${S.map(x => "[" + x).join("")}${end ? "|" : "|"}\``, end ? "The line after the `SECTION` blocks also runs in every pass." : "Nothing prints this at the end."]],
      check: {code: `for (char c : std::string("${S.join("")}")) {\n  std::cout << "[" << c${end ? ' << "|"' : ""};\n}`, prints: S.map(x => "[" + x + e).join("")},
    };
  });

  make("asan-report", "tests", 53, r => {
    const n = r.int(4, 9), k = r.int(0, 3), v = r.pick(["a", "data", "row"]);
    const B = [[`int* ${v} = new int[${n}];\n${v}[${n}] = 1;\ndelete[] ${v};`, "heap-buffer-overflow", `The array has the indices 0 to ${n - 1}. Index ${n} is just behind the block on the free store.`], [`int ${v}[${n}] = {};\nint* p = ${v};\nfor (int i = 0; i <= ${n}; ++i) {\n  p[i] = i;\n}`, "stack-buffer-overflow", `The loop also runs for ${n}, which is behind the end. The array is a local variable, so it lives on the stack.`], [`int* ${v} = new int[${n}];\ndelete[] ${v};\nstd::cout << ${v}[${r.int(0, n - 1)}];`, "heap-use-after-free", "The index is fine, but the block has already been returned."], [`int* ${v} = new int[${n}];\nint* other = ${v};\ndelete[] ${v};\ndelete[] other;`, "double-free", "Both pointers hold the same address, so the block is returned twice."]];
    const not = ["No index is outside of a block on the free store.", "The mistake is not in a local array.", "Nothing is read or written after the block is freed.", "Each block is freed only once here."];
    return {
      ask: "Which error does AddressSanitizer report for this code?", code: B[k][0], is: [`\`${B[k][1]}\``, B[k][2]], no: r.mix([0, 1, 2, 3].filter(i => i !== k)).map(i => [`\`${B[i][1]}\``, not[i]]),
      check: {code: B[k][0], asan: B[k][1]},
    };
  });

  // ================================================================ inheritance and polymorphism
  make("ctor-order", "oop", 62, r => {
    const [a, b, c] = r.take([..."ABCDEFGH"], 3), low = x => x.toLowerCase(), k = r.int(0, 2), U = [a, b, c];
    const obj = [`  ${c} x;`, `  ${b} x;`, `  ${a} x;\n  ${b} y;`][k], out = [[a, b, c, low(c), low(b), low(a)], [a, b, low(b), low(a)], [a, a, b, low(b), low(a), low(a)]][k];
    const f = v => v.join("");
    return {
      code: `struct ${a} {\n  ${a}() { std::cout << "${a}"; }\n  ~${a}() { std::cout << "${low(a)}"; }\n};\nstruct ${b} : public ${a} {\n  ${b}() { std::cout << "${b}"; }\n  ~${b}() { std::cout << "${low(b)}"; }\n};\nstruct ${c} : public ${b} {\n  ${c}() { std::cout << "${c}"; }\n  ~${c}() { std::cout << "${low(c)}"; }\n};\n\nint main() {\n${obj}\n}`,
      prints: [f(out), "The base part of an object is built first, and the derived part on top of it. Destruction goes exactly the other way."],
      no: [
        [f([[c, b, a, low(a), low(b), low(c)], [b, a, low(a), low(b)], [a, b, a, low(a), low(b), low(a)]][k]), "The base constructor runs before the body of the derived one, not after it."],
        [f([[a, b, c, low(a), low(b), low(c)], [a, b, low(a), low(b)], [a, a, b, low(a), low(b), low(a)]][k]), "Destructors run in the reverse order of the constructors."],
        [f([[c, low(c)], [b, low(b)], [a, b, low(b), low(a)]][k]), "Every object of a derived class contains a base part, and that has to be built and destroyed as well."],
        [f([[a, b, c], [a, b], [a, a, b]][k]), "The objects are destroyed at the end of `main`."],
      ],
    };
  });

  make("virtual-calls", "oop", 64, r => {
    const [B, D] = r.pick([["Animal", "Dog"], ["Shape", "Circle"], ["Account", "Savings"], ["Piece", "Rook"]]), [f, g] = r.pick([["Name", "Kind"], ["Draw", "Size"], ["Show", "Info"]]);
    const calls = r.take([[`r.${f}()`, `${D[0]}1`, `${B[0]}1`, `\`${f}\` is \`virtual\`, so the real type of the object decides, which is \`${D}\`.`], [`r.${g}()`, `${B[0]}2`, `${D[0]}2`, `\`${g}\` is not \`virtual\`, so the type of the reference decides, which is \`${B}\`.`], [`d.${g}()`, `${D[0]}2`, `${B[0]}2`, `\`d\` is a \`${D}\`, so its own \`${g}\` is called directly.`], [`p->${f}()`, `${D[0]}1`, `${B[0]}1`, `\`${f}\` is \`virtual\`, so the pointer leads to the version of \`${D}\`.`]], 3);
    if (B[0] === D[0]) return null;
    return {
      code: `struct ${B} {\n  virtual void ${f}() const { std::cout << "${B[0]}1 "; }\n  void ${g}() const { std::cout << "${B[0]}2 "; }\n  virtual ~${B}() = default;\n};\nstruct ${D} : public ${B} {\n  void ${f}() const override { std::cout << "${D[0]}1 "; }\n  void ${g}() const { std::cout << "${D[0]}2 "; }\n};\n\nint main() {\n  ${D} d;\n  const ${B}& r = d;\n  const ${B}* p = &d;\n  (void)r;\n  (void)p;\n${calls.map(c => `  ${c[0]};`).join("\n")}\n}`.replace("  (void)r;\n", calls.some(c => c[0][0] === "r") ? "" : "  (void)r;\n").replace("  (void)p;\n", ""),
      prints: [sp(calls.map(c => c[1])), "A `virtual` function follows the real type of the object. Any other function follows the type of the variable, reference or pointer. " + calls[0][3]],
      no: calls.map((c, i) => [sp(calls.map((x, j) => i === j ? x[2] : x[1])), `Look at \`${c[0]}\` again. ${c[3]}`]),
    };
  });

  make("slicing", "oop", 65, r => {
    const [B, D] = r.pick([["Animal", "Cat"], ["Shape", "Square"], ["Item", "Book"], ["Ship", "Ferry"]]), b = B.toLowerCase(), d = D.toLowerCase(), order = r.mix([0, 1, 2]).slice(0, 2);
    const F = [[`void ByValue(${B} x) { std::cout << x.Name() << " "; }`, "ByValue(d);", b], [`void ByRef(const ${B}& x) { std::cout << x.Name() << " "; }`, "ByRef(d);", d], [`void ByPtr(const ${B}* x) { std::cout << x->Name() << " "; }`, "ByPtr(&d);", d]];
    const right = order.map(i => F[i][2]);
    if (!order.includes(0)) return null;
    return {
      code: `struct ${B} {\n  virtual std::string Name() const { return "${b}"; }\n  virtual ~${B}() = default;\n};\nstruct ${D} : public ${B} {\n  std::string Name() const override { return "${d}"; }\n};\n${order.map(i => F[i][0]).join("\n")}\n\nint main() {\n  ${D} d;\n${order.map(i => "  " + F[i][1]).join("\n")}\n}`,
      prints: [sp(right), `\`ByValue\` copies only the \`${B}\` part of the object into its parameter, so the rest is sliced off. A reference or a pointer leads to the whole object.`],
      no: [[sp([d, d]), `The parameter of \`ByValue\` is a \`${B}\` object of its own. \`virtual\` cannot bring back the part that was not copied.`], [sp([b, b]), "Through a reference or a pointer, a `virtual` function finds the real type of the object."], [sp([...right].reverse()), "This has the two calls the wrong way round."]],
    };
  });

  make("abstract-class", "oop", 65, r => {
    const [B, f, g, D, E] = r.pick([["Shape", "Area", "Sides", "Square", "Blob"], ["Player", "Move", "Score", "Robot", "Guest"], ["Sensor", "Read", "Unit", "Heat", "Light"]]), n = r.int(2, 9), swap = r.chance();
    const C = `struct ${B} {\n  virtual int ${f}() const = 0;\n  virtual int ${g}() const = 0;\n  virtual ~${B}() = default;\n};\nstruct ${D} : public ${B} {\n  int ${f}() const override { return ${n}; }\n  int ${g}() const override { return 1; }\n};\nstruct ${E} : public ${B} {\n  int ${swap ? f : g}() const override { return ${n}; }\n};`, P = s => `${C}\n\nint main() {\n  ${D} d;\n  (void)d;\n  ${s}\n}`;
    const no = [[`const ${B}& r = d;`, `A reference to an abstract class is fine. No \`${B}\` object is made.`], [`${B}* p = &d;`, `A pointer to an abstract class is fine. It points to the \`${D}\` that already exists.`], [`${D} copy = d;`, `\`${D}\` overrides both functions, so it can be used for objects.`], [`const ${E}* q = nullptr;`, `This makes a pointer and no \`${E}\` object.`]];
    return {
      ask: `\`d\` is a \`${D}\`. Which line does not compile?`, code: C,
      is: [`\`${E} e;\``, `\`${E}\` does not override \`${swap ? g : f}\`, so it is still abstract, and no object of it can be made.`], no: r.mix(no).slice(0, 3).map(x => [`\`${x[0]}\``, x[1]]),
      check: {error: P(`${E} e;`), fine: no.map(x => P(x[0]))},
    };
  });

  // ================================================================ iterators
  make("iterator-walk", "iter", 66, r => {
    const v = r.take(range(1, 9), 6), a = r.int(0, 1), b = r.int(1, 2), c = r.int(1, 2), i = a + b + 1, j = 6 - c;
    return {
      code: `std::vector<int> v = {${list(v)}};\nauto it = v.begin() + ${a};\nit += ${b};\n++it;\nstd::cout << *it << " " << *(v.end() - ${c}) << " " << it - v.begin();`,
      prints: [sp([v[i], v[j], i]), `\`it\` ends at index ${i}. \`end()\` points behind the last element, so \`end() - ${c}\` is index ${j}.`],
      no: [[sp([v[i - 1], v[j], i - 1]), "`++it` moves one step further after the `+=`."], [sp([v[i], v[j - 1], i]), "`end()` is already one place behind the last element, so `end() - 1` is the last one."], [sp([v[i], v[j], i + 1]), "The distance from `begin()` is the index, which starts at 0."], [sp([v[i], c === 1 ? v[0] : v[j + 1], i]), "Count back from the place behind the last element."]],
    };
  });

  make("star-plus-plus", "iter", 59, r => {
    const v = r.take(range(1, 9), 5), k = r.int(0, 1), E = [["*it++", "*++it"], ["*++it", "*it++"]][k];
    const right = k ? [v[1], v[1], v[2]] : [v[0], v[2], v[2]];
    return {
      code: `std::vector<int> v = {${list(v)}};\nauto it = v.begin();\nint a = ${E[0]};\nint b = ${E[1]};\nstd::cout << a << " " << b << " " << *it;`,
      prints: [sp(right), "`*it++` reads the old place and then moves on. `*++it` moves first and reads the new place. Either way, `it` ends two steps further."],
      no: [[sp([v[0], v[1], v[2]]), "This reads both as `*it++`."], [sp([v[1], v[2], v[2]]), "This reads both as `*++it`."], [sp(k ? [v[0], v[2], v[2]] : [v[1], v[1], v[2]]), "This has the two forms the wrong way round."], [sp([v[0] + 1, v[0] + 2, v[0] + 2]), "`++` moves the iterator. It does not change the number."]],
    };
  });

  make("skipping-iterator", "iter", 58, r => {
    const v = r.take(range(1, 9), 6), k = r.int(2, 3), left = v.filter(x => x % k === 0), rest = v.filter(x => x % k !== 0);
    if (left.length < 2 || rest.length < 2 || v[0] % k === 0) return null;
    return {
      ask: "This iterator moves through an array. What does the loop print?",
      code: `class Iter {\n public:\n  Iter(const int* p, const int* end) : p_(p), end_(end) { Skip(); }\n  int operator*() const { return *p_; }\n  Iter& operator++() {\n    ++p_;\n    Skip();\n    return *this;\n  }\n  bool operator!=(const Iter& o) const { return p_ != o.p_; }\n\n private:\n  void Skip() {\n    while (p_ != end_ && *p_ % ${k} != 0) { ++p_; }\n  }\n  const int* p_;\n  const int* end_;\n};\n\nint main() {\n  int a[6] = {${list(v)}};\n  for (Iter it(a, a + 6); it != Iter(a + 6, a + 6); ++it) {\n    std::cout << *it << " ";\n  }\n}`,
      prints: [sp(left), `\`Skip\` moves on until it stands on a multiple of ${k} or at the end. The constructor calls it too, so even the first value is skipped if it does not fit.`],
      no: [[sp([v[0], ...left]), "The constructor calls `Skip` as well, so the loop does not start at a value that does not fit."], [sp(rest), `\`Skip\` moves on while the value is not a multiple of ${k}. Those are the ones left out.`], [sp(v), "`++` does more than move one place: it calls `Skip` afterwards."], [sp(left.slice(1)), "The loop prints the first fitting value before it moves on."]],
    };
  });

  make("tree-iterator", "iter", 60, r => {
    const vs = r.take(range(1, 19), 7).map(x => x * 5), add = (t, v) => { if (!t) return {v}; if (v < t.v) t.l = add(t.l, v); else t.r = add(t.r, v); return t; }, t = vs.reduce(add, null);
    const st = [], push = n => { while (n) { st.push(n); n = n.l; } }, k = r.int(1, 3);
    push(t); let cur = st.pop(); for (let i = 0; i < k; i++) { push(cur.r); cur = st.pop(); }
    const top = st.map(n => n.v).reverse(), anc = (() => { const p = []; let n = t; while (n.v !== cur.v) { p.push(n.v); n = cur.v < n.v ? n.l : n.r; } return p.reverse(); })(), sorted = [...vs].sort((a, b) => a - b);
    if (top.length < 2) return null;
    return {
      ask: `A binary search tree was built by inserting \`${sp(vs)}\`. An inorder iterator keeps a stack of the nodes that are still waiting, and the current node is not on it. The iterator starts at the smallest value and then moves on ${k} time${k > 1 ? "s" : ""}. What is on the stack, from top to bottom?`,
      is: [sp(top), `The iterator stands on ${cur.v}. The stack holds the nodes above it whose left side it came from, with the next one on top.`],
      no: [[sp([...top].reverse()), "This is the stack from bottom to top. The node that comes next is on top."], [sp([cur.v, ...top]), "The current node was popped from the stack when it became current."], [sp(anc), "Nodes that were left through their right side are finished, so they are no longer on the stack."], [sp(sorted.slice(sorted.indexOf(cur.v) + 1)), "These are all the values that are still to come. The stack holds only the ones on the way, not whole subtrees."], [sp(top.slice(1)), "The next node is still waiting on the stack."], [sp(sorted.slice(0, sorted.indexOf(cur.v))), "These values are done."]],
      check: {code: `struct Node {\n  int v;\n  Node* l = nullptr;\n  Node* r = nullptr;\n};\nvoid Insert(Node*& n, int v) {\n  if (n == nullptr) {\n    n = new Node{v};\n  } else {\n    Insert(v < n->v ? n->l : n->r, v);\n  }\n}\n\nint main() {\n  Node* root = nullptr;\n  for (int v : {${list(vs)}}) {\n    Insert(root, v);\n  }\n  std::stack<Node*> st;\n  auto push = [&st](Node* n) {\n    for (; n != nullptr; n = n->l) {\n      st.push(n);\n    }\n  };\n  push(root);\n  Node* cur = st.top();\n  st.pop();\n  for (int i = 0; i < ${k}; ++i) {\n    push(cur->r);\n    cur = st.top();\n    st.pop();\n  }\n  for (; !st.empty(); st.pop()) {\n    std::cout << st.top()->v << " ";\n  }\n}`, prints: sp(top)},
    };
  });

  // ================================================================ graphs
  const graph = (r, n, extra, directed) => {
    const V = [..."ABCDEFG"].slice(0, n), order = r.mix(V), E = [];
    for (let i = 1; i < n; i++) E.push([order[r.int(0, i - 1)], order[i]]);
    for (let i = 0; i < 30 && extra > 0; i++) { const [a, b] = r.take(V, 2); if (!E.some(e => e.includes(a) && e.includes(b))) { E.push([a, b]); extra--; } }
    const adj = Object.fromEntries(V.map(v => [v, []]));
    for (const [a, b] of r.mix(E)) { adj[a].push(b); if (!directed) adj[b].push(a); }
    return {V, E, adj, text: V.map(v => `${v}: ${adj[v].join(" ") || "-"}`).join("\n"), cpp: `std::map<char, std::vector<char>> g = {${V.map(v => `{'${v}', {${adj[v].map(x => `'${x}'`).join(", ")}}}`).join(", ")}};\n`};
  };
  const bfs = (adj, s) => { const out = [s], dist = {[s]: 0}; for (let i = 0; i < out.length; i++) for (const n of adj[out[i]]) if (!(n in dist)) { dist[n] = dist[out[i]] + 1; out.push(n); } return [out, dist]; };
  const dfs = (adj, s, seen = []) => { if (!seen.includes(s)) { seen.push(s); for (const n of adj[s]) dfs(adj, n, seen); } return seen; };
  const BFS = s => `std::queue<char> q;\nstd::map<char, int> dist;\nq.push('${s}');\ndist['${s}'] = 0;\n`;

  make("bfs-dfs", "graphs", 70, r => {
    const G = graph(r, 6, 2, false), s = r.pick(G.V), wide = r.chance(), b = bfs(G.adj, s)[0], d = dfs(G.adj, s), right = wide ? b : d, rev = Object.fromEntries(G.V.map(v => [v, [...G.adj[v]].reverse()]));
    return {
      ask: `${wide ? "A breadth-first search" : "A recursive depth-first search"} starts at ${s} and takes the neighbors in the order of these lists. In which order does it reach the vertices?`, code: G.text, lang: "text",
      is: [sp(right), wide ? "First come all neighbors of the start, then their neighbors, level by level. A queue keeps the ones that wait." : "The search follows the first new neighbor as far as it goes. It comes back only when a vertex has no new neighbor."],
      no: [[sp(wide ? d : b), wide ? "This goes deep along one path first, which is a depth-first search." : "This visits level by level, which is a breadth-first search."], [sp(wide ? bfs(rev, s)[0] : dfs(rev, s)), "This takes the neighbors from right to left. The question says to use the order of the lists."], [sp([s, ...G.V.filter(v => v !== s)]), "The names do not decide. The neighbor lists do."], [sp([...right.slice(0, 2), ...right.slice(2).reverse()]), "The first step is right. After that, check which vertex comes next."], [sp([...right.slice(0, 3), ...right.slice(3).reverse()]), "The first steps are right. After that, check which vertex comes next."]],
      check: {code: wide ? G.cpp + BFS(s) + `while (!q.empty()) {\n  char v = q.front();\n  q.pop();\n  std::cout << v << " ";\n  for (char n : g[v]) {\n    if (dist.count(n) == 0) {\n      dist[n] = dist[v] + 1;\n      q.push(n);\n    }\n  }\n}` : G.cpp + `std::set<char> seen;\nstd::function<void(char)> visit = [&](char v) {\n  if (!seen.insert(v).second) {\n    return;\n  }\n  std::cout << v << " ";\n  for (char n : g[v]) {\n    visit(n);\n  }\n};\nvisit('${s}');`, prints: sp(right)},
    };
  });

  make("reachable", "graphs", 69, r => {
    const G = graph(r, 6, 1, true), s = r.pick(G.V), right = bfs(G.adj, s)[0].slice(1).sort(), direct = [...G.adj[s]].sort(), und = Object.fromEntries(G.V.map(v => [v, []]));
    if (right.length < 2 || right.length === 5 || direct.length === right.length) return null;
    for (const [a, b] of G.E) { und[a].push(b); und[b].push(a); }
    const inn = G.V.filter(v => v !== s && bfs(G.adj, v)[0].includes(s)), show = a => a.length ? list(a) : "none of them", miss = right.slice(0, -1);
    return {
      ask: `The list behind each vertex shows where its arrows go. Which other vertices can you reach from ${s}?`, code: G.text, lang: "text",
      is: [show(right), "Follow the arrows, then the arrows of the vertices you reach, until nothing new turns up."],
      no: [[show(direct), "These are only the direct neighbors. From them, the way can go on."], [show(G.V.filter(v => v !== s)), "This would be right if the edges had no direction. An arrow works in one direction only."], [show(inn), `These are the vertices that can reach ${s}, which is the other direction.`], [show(miss), "One vertex is missing. Follow the arrows of every vertex you have found."], [show(right.slice(1)), "One vertex is missing. Follow the arrows of every vertex you have found."]],
      check: {code: G.cpp + `std::set<char> seen;\nstd::function<void(char)> visit = [&](char v) {\n  if (seen.insert(v).second) {\n    for (char n : g[v]) {\n      visit(n);\n    }\n  }\n};\nvisit('${s}');\nseen.erase('${s}');\nfor (char c : seen) {\n  std::cout << c << " ";\n}`, prints: sp(right)},
    };
  });

  make("adjacency-matrix", "graphs", 68, r => {
    const V = [..."ABCDE"], G = graph(r, 5, 3, true), m = V.map(a => V.map(b => +G.adj[a].includes(b))), v = r.pick(V), i = V.indexOf(v), out = V.filter((_, j) => m[i][j]), inn = V.filter((_, j) => m[j][i]), k = r.int(0, 2), ones = sum(m.flat());
    if (!out.length || !inn.length || String(out) === String(inn)) return null;
    const text = "    " + sp(V) + "\n" + m.map((x, j) => `${V[j]}   ${sp(x)}`).join("\n"), cpp = `int m[5][5] = {${m.map(x => `{${list(x)}}`).join(", ")}};\n`;
    if (k === 2) return {
      ask: "This is the adjacency matrix of a directed graph. How many edges does the graph have?", code: text, lang: "text",
      is: [String(ones), "Every 1 is one edge, from the vertex of its row to the vertex of its column."],
      no: [[String(ones * 2), "In a directed graph, each edge has one entry."], [String(Math.ceil(ones / 2)), "Halving is right for an undirected graph, where every edge appears twice. This one has directions."], [String(25 - ones), "These are the zeros, which mean that there is no edge."], [String(ones + 1), "Count the ones again, row by row."], ["5", "This is the number of vertices."]],
      check: {code: cpp + "int n = 0;\nfor (auto& row : m) {\n  for (int x : row) {\n    n += x;\n  }\n}\nstd::cout << n;", prints: String(ones)},
    };
    const right = k ? inn : out;
    return {
      ask: `This is the adjacency matrix of a directed graph. An edge goes from the vertex of the row to the vertex of the column. ${k ? `Which vertices have an edge to ${v}?` : `To which vertices does ${v} have an edge?`}`, code: text, lang: "text",
      is: [list(right), k ? `Look down column ${v}. Each 1 is in the row of a vertex with an edge to ${v}.` : `Look along row ${v}. Each 1 is in the column of a vertex that ${v} has an edge to.`],
      no: [[list(k ? out : inn), k ? `This is row ${v}, which has the edges that start at ${v}.` : `This is column ${v}, which has the edges that end at ${v}.`], [list([...new Set([...out, ...inn])].sort()), "This mixes both directions."], [list(V.filter(x => !right.includes(x) && x !== v)) || "none", "These have a 0, which means that there is no edge."], [list(V.filter((_, j) => k ? m[j][(i + 1) % 5] : m[(i + 1) % 5][j])) || "none", `This belongs to the vertex next to ${v} in the table.`]],
      check: {code: cpp + `for (int j = 0; j < 5; ++j) {\n  if (${k ? `m[j][${i}]` : `m[${i}][j]`} == 1) {\n    std::cout << static_cast<char>('A' + j) << " ";\n  }\n}`, prints: sp(right)},
    };
  });

  make("shortest-path", "graphs", 71, r => {
    const G = graph(r, 5, 3, false), W = G.E.map(() => r.int(1, 9)), [s, t] = r.take(G.V, 2), w = (a, b) => W[G.E.findIndex(e => e.includes(a) && e.includes(b))];
    const paths = []; (function go(p, c) { const v = p.at(-1); if (v === t) { paths.push([c, p]); return; } for (const n of G.adj[v]) if (!p.includes(n)) go([...p, n], c + w(v, n)); })([s], 0);
    paths.sort((a, b) => a[0] - b[0]);
    const best = paths[0], few = [...paths].sort((a, b) => a[1].length - b[1].length || a[0] - b[0])[0];
    let v = s, greedy = 0; const seen = [s]; while (v !== t) { const n = G.adj[v].filter(x => !seen.includes(x)).sort((a, b) => w(v, a) - w(v, b))[0]; if (!n) { greedy = null; break; } greedy += w(v, n); seen.push(n); v = n; }
    if (paths.length < 3 || best[0] === few[0]) return null;
    return {
      ask: `What is the lowest total cost of a way from ${s} to ${t}? The edges can be used in both directions.`, code: G.E.map((e, i) => `${e[0]} - ${e[1]}: ${W[i]}`).join("\n"), lang: "text",
      is: [String(best[0]), `The cheapest way is ${best[1].join(" - ")}. Dijkstra's algorithm finds it by always finishing the vertex with the lowest total so far.`],
      no: [[String(few[0]), `This is the way with the fewest edges, ${few[1].join(" - ")}. A longer way can still be cheaper.`], greedy ? [String(greedy), "This always takes the cheapest next edge. That can lead into an expensive corner."] : null, ...paths.slice(1).map(p => [String(p[0]), `This is the cost of ${p[1].join(" - ")}. There is a cheaper way.`]), [String(best[1].length - 1), "This counts the edges. The question asks for the sum of their costs."]],
      check: {code: `std::map<char, std::map<char, int>> g;\n${G.E.map((e, i) => `g['${e[0]}']['${e[1]}'] = g['${e[1]}']['${e[0]}'] = ${W[i]};`).join("\n")}\nstd::map<char, int> best = {{'${s}', 0}};\nfor (int i = 0; i < 5; ++i) {\n  for (auto& a : g) {\n    for (auto& b : a.second) {\n      if (best.count(a.first) == 1 && (best.count(b.first) == 0 || best[a.first] + b.second < best[b.first])) {\n        best[b.first] = best[a.first] + b.second;\n      }\n    }\n  }\n}\nstd::cout << best['${t}'];`, prints: String(best[0])},
    };
  });

  make("spanning-tree", "graphs", 71, r => {
    const G = graph(r, 5, 2, false), W = r.take(range(1, 12), G.E.length), ord = G.E.map((e, i) => i).sort((a, b) => W[a] - W[b]), id = Object.fromEntries(G.V.map((v, i) => [v, i])), used = [];
    for (const i of ord) { const [a, b] = G.E[i]; if (id[a] !== id[b]) { const x = id[a], y = id[b]; for (const v of G.V) if (id[v] === x) id[v] = y; used.push(W[i]); } }
    const right = sum(used), cheap = sum(ord.slice(0, 4).map(i => W[i]));
    return {
      ask: "What is the total cost of a minimum spanning tree of this graph?", code: G.E.map((e, i) => `${e[0]} - ${e[1]}: ${W[i]}`).join("\n"), lang: "text",
      is: [String(right), `Five vertices need four edges. The cheapest set that connects everything without a cycle costs ${used.join(" + ")}.`],
      no: [[String(cheap), "This adds the four cheapest edges, but some of them form a cycle, and a vertex stays unconnected."], [String(sum(W)), "This adds all edges. A tree has no cycles, so some edges are left out."], [String(right + Math.min(...W.filter(x => !used.includes(x)))), "This has one edge too many. Four edges connect five vertices."], [String(right - Math.max(...used)), "This has one edge too few, so a vertex is not connected."], [String(sum(W) - Math.min(...W)), "Leave out the expensive edges, as long as everything stays connected."]],
      check: {code: `std::vector<std::tuple<int, int, int>> e = {${G.E.map((x, i) => `{${W[i]}, ${x[0].charCodeAt(0) - 65}, ${x[1].charCodeAt(0) - 65}}`).join(", ")}};\nstd::set<int> in = {0};\nint total = 0;\nwhile (in.size() < 5) {\n  int best = 100;\n  int add = 0;\n  for (auto& x : e) {\n    bool a = in.count(std::get<1>(x)) == 1;\n    bool b = in.count(std::get<2>(x)) == 1;\n    if (a != b && std::get<0>(x) < best) {\n      best = std::get<0>(x);\n      add = a ? std::get<2>(x) : std::get<1>(x);\n    }\n  }\n  total += best;\n  in.insert(add);\n}\nstd::cout << total;`, prints: String(right)},
    };
  });

  // ================================================================ lambdas, moves, patterns
  make("lambda-capture", "modern", 77, r => {
    const [a, b] = r.take(range(2, 9), 2), x = r.int(2, 5), swap = r.chance(), F = ["[k](int x) { return x * k; }", "[&k](int x) { return x * k; }"];
    const right = swap ? [x * b, x * a] : [x * a, x * b];
    return {
      code: `int k = ${a};\nauto f = ${F[+swap]};\nauto g = ${F[+!swap]};\nk = ${b};\nstd::cout << f(${x}) << " " << g(${x});`,
      prints: [sp(right), `\`[k]\` copies \`k\` when the lambda is made, so that one keeps ${a}. \`[&k]\` refers to the variable and sees ${b}.`],
      no: [[sp([x * a, x * a]), "`[&k]` is a reference, so it sees the change."], [sp([x * b, x * b]), "`[k]` is a copy from the moment the lambda was made. It does not see the change."], [sp([...right].reverse()), "This has the two captures the wrong way round. The `&` marks the reference."]],
    };
  });

  make("algorithms", "modern", 77, r => {
    const v = r.take(range(1, 12), 5), t = r.int(4, 8), s = r.int(1, 9), k = r.int(0, 2), big = v.filter(x => x > t);
    if (big.length < 2 || big.length > 3) return null;
    const P = [
      [`std::cout << std::count_if(v.begin(), v.end(), [](int x) { return x > ${t}; });`, big.length, `The lambda is true for ${list(big)}, so the count is ${big.length}.`, [[sum(big), "`count_if` counts the elements. It does not add them."], [5 - big.length, "These are the elements for which the lambda is false."], [big[0], "`find_if` would lead to the first match. `count_if` returns a number of matches."], [v.length, "Only the elements for which the lambda is true count."]]],
      [`std::cout << std::accumulate(v.begin(), v.end(), ${s});`, sum(v) + s, `The third argument is the starting value, so the result is ${s} + ${v.join(" + ")}.`, [[sum(v), `The sum starts with ${s}, not with 0.`], [sum(v.slice(0, s)), "The third argument is not a number of elements. It is the starting value."], [sum(v.slice(0, -1)) + s, "`end()` is behind the last element, so the last one is included."], [sum(v) * s, "The starting value is added, not multiplied."]]],
      [`std::sort(v.begin(), v.end(), [](int a, int b) { return a > b; });\nstd::cout << v[0] << " " << v[1];`, sp([...v].sort((a, b) => b - a).slice(0, 2)), "The lambda says when `a` comes before `b`: when it is larger. So the vector is sorted from high to low.", [[sp([...v].sort((a, b) => a - b).slice(0, 2)), "`std::sort` goes from low to high only without the third argument."], [sp(v.slice(0, 2)), "`std::sort` changes the vector itself."], [sp([...v].sort((a, b) => b - a).slice(0, 2).reverse()), "The largest value comes first."]]]][k];
    return {code: `std::vector<int> v = {${list(v)}};\n${P[0]}`, prints: [String(P[1]), P[2]], no: P[3].map(x => [String(x[0]), x[1]])};
  });

  make("move-calls", "modern", 78, r => {
    const K = r.take([["T b = a;", "C", "M", "`a` has a name and is still needed, so it is copied."], ["T c = std::move(a);", "M", "C", "`std::move` allows the new object to take over the contents, so the move constructor runs."], ["x = a;", "c", "C", "`x` already exists, so this is copy assignment."], ["x = std::move(a);", "m", "M", "`x` already exists, so this is move assignment."], ["x = T();", "m", "c", "`T()` is a temporary, so its contents can be moved."]], 3);
    return {
      code: `struct T {\n  T() {}\n  T(const T&) { std::cout << "C"; }\n  T(T&&) { std::cout << "M"; }\n  T& operator=(const T&) { std::cout << "c"; return *this; }\n  T& operator=(T&&) { std::cout << "m"; return *this; }\n};\n\nint main() {\n  T a;\n  T x;\n${K.map(k => "  " + k[0]).join("\n")}\n}`,
      prints: [K.map(k => k[1]).join(""), "Capital letters are constructors, for new objects. Small ones are assignments, for objects that exist. A temporary or `std::move` selects the version that moves. " + K[0][3]],
      no: K.map((k, i) => [K.map((x, j) => i === j ? x[2] : x[1]).join(""), `Look at \`${k[0]}\` again. ${k[3]}`]),
    };
  });

  make("observer-list", "modern", 80, r => {
    const [a, b, c] = r.take(["Ann", "Ben", "Cy", "Dee", "Eli"], 3), n = r.int(1, 9), m = r.int(1, 9), k = r.int(0, 1);
    if (n === m) return null;
    const S = k ? [`  s.Attach("${a}");`, `  s.Set(${n});`, `  s.Attach("${b}");`, `  s.Set(${m});`] : [`  s.Attach("${a}");`, `  s.Attach("${b}");`, `  s.Set(${n});`, `  s.Detach("${a}");`, `  s.Set(${m});`];
    const T = k ? [a + n, a + m, b + m] : [a + n, b + n, b + m];
    return {
      code: `class Subject {\n public:\n  void Attach(std::string name) { names_.push_back(name); }\n  void Detach(std::string name) { std::erase(names_, name); }\n  void Set(int v) {\n    for (const std::string& n : names_) {\n      std::cout << n << v << " ";\n    }\n  }\n\n private:\n  std::vector<std::string> names_;\n};\n\nint main() {\n  Subject s;\n${S.join("\n")}\n}`,
      prints: [sp(T), "The subject tells everyone who is on its list at that moment. Observers can join and leave while the program runs."],
      no: [[sp(k ? [a + n, b + n, a + m, b + m] : [a + n, b + n, a + m, b + m]), k ? `\`${b}\` joined after the first change and does not hear about it.` : `\`${a}\` left before the second change.`], [sp(k ? [a + n, b + m] : [a + n, b + m]), "Everyone on the list is told about a change, not just one observer."], [sp(k ? [a + m, b + m] : [b + n, b + m]), "The list counts at the moment of each change, not at the end."], [sp(k ? [a + n, a + m] : [a + n, b + n]), "Both changes are reported, each to the observers of that moment."]],
    };
  });

  make("strategy-factory", "modern", 80, r => {
    const a = r.int(4, 9), b = r.int(2, 3), names = r.mix(["add", "sub", "mul"]), ops = {add: a + b, sub: a - b, mul: a * b}, q = [names[0], names[1], "div"], order = r.mix(q);
    const right = order.map(n => n in ops ? ops[n] : "none");
    return {
      ask: "A factory function chooses a strategy by its name. What does this print?",
      code: `using Op = std::function<int(int, int)>;\nOp MakeOp(const std::string& name) {\n  if (name == "add") { return [](int a, int b) { return a + b; }; }\n  if (name == "sub") { return [](int a, int b) { return a - b; }; }\n  if (name == "mul") { return [](int a, int b) { return a * b; }; }\n  return nullptr;\n}\n\nint main() {\n  for (std::string name : {${order.map(n => `"${n}"`).join(", ")}}) {\n    Op op = MakeOp(name);\n    if (op) {\n      std::cout << op(${a}, ${b}) << " ";\n    } else {\n      std::cout << "none ";\n    }\n  }\n}`,
      prints: [sp(right), "The factory decides which function to return, and the loop uses it without knowing which one it got. An unknown name gives an empty function."],
      no: [[sp(right.filter(x => x !== "none")), "The `else` prints something for the unknown name too."], [sp(order.map(n => n in ops ? ops[n] : Math.trunc(a / b))), "The factory knows no `div`, so it returns `nullptr`."], [sp([...right].reverse()), "The names are handled in the order of the list."], [sp(order.map(n => n === "sub" ? b - a : n === "add" ? a * b : n in ops ? a + b : "none")), "Match each name with its own lambda."]],
    };
  });

  // ================================================================ SQL and data in memory
  const PEOPLE = ["Ada", "Ben", "Cleo", "Dev", "Ema", "Finn", "Gia"], CITIES = ["Urbana", "Savoy", "Peoria"];
  const table = r => r.take(PEOPLE, 5).map(n => [n, r.pick(CITIES), r.int(18, 40)]);
  const drawT = t => ["name    city     age", ...t.map(x => x[0].padEnd(8) + x[1].padEnd(9) + x[2])].join("\n");
  const SQL = t => ["CREATE TABLE people (name TEXT, city TEXT, age INTEGER)", ...t.map(x => `INSERT INTO people VALUES ('${x[0]}', '${x[1]}', ${x[2]})`)];

  make("sql-select", "data", 0, r => {
    const t = table(r), c = r.pick(CITIES), a = r.int(20, 34), f = x => list(x.map(y => y[0]).sort()) || "no rows";
    const right = t.filter(x => x[1] === c && x[2] > a), q = `SELECT name FROM people WHERE city = '${c}' AND age > ${a} ORDER BY name;`;
    if (!right.length || new Set(t.map(x => x[2])).size < 5) return null;
    return {
      ask: `The table \`people\` is shown below. What does this query return?\n\n\`${q}\``, code: drawT(t), lang: "text",
      is: [f(right), `\`WHERE\` keeps the rows for which both conditions are true: the city is ${c}, and the age is above ${a}. \`SELECT name\` then takes only the names.`],
      no: [[f(t.filter(x => x[1] === c || x[2] > a)), "This keeps rows for which one condition is true. `AND` needs both."], [f(t.filter(x => x[1] === c)), "This leaves out the condition on the age."], [f(t.filter(x => x[2] > a)), "This leaves out the condition on the city."], [f(t.filter(x => x[1] === c && x[2] <= a)), "The comparison is the other way round."], [f(t), "`WHERE` removes the rows that do not match."]],
      check: {sql: SQL(t), query: q, prints: f(right)},
    };
  });

  make("sql-group", "data", 0, r => {
    const t = table(r), c = r.pick(CITIES), n = t.filter(x => x[1] === c).length, k = r.int(0, 1), cs = [...new Set(t.map(x => x[1]))].sort(), cnt = x => t.filter(y => y[1] === x).length;
    if (cs.length !== 3 || n < 2) return null;
    const max = x => Math.max(...t.filter(y => y[1] === x).map(y => y[2])), min = x => Math.min(...t.filter(y => y[1] === x).map(y => y[2])), show = f => cs.map(x => `${x} ${f(x)}`).join(", ");
    const q = `SELECT city, ${k ? "MAX(age)" : "COUNT(*)"} FROM people GROUP BY city ORDER BY city;`, right = show(k ? max : cnt);
    return {
      ask: `The table \`people\` is shown below. What does this query return?\n\n\`${q}\``, code: drawT(t), lang: "text",
      is: [right, `\`GROUP BY city\` makes one group per city, and ${k ? "`MAX(age)` finds the highest age" : "`COUNT(*)` counts the rows"} in each group. So there is one result row per city.`],
      no: [[show(k ? min : max), k ? "This is the lowest age of each city." : "`COUNT(*)` counts rows. It does not look at the ages."], [show(k ? cnt : x => sum(t.filter(y => y[1] === x).map(y => y[2]))), k ? "`MAX` looks for the largest value. It does not count rows." : "`SUM(age)` would add the ages. `COUNT(*)` counts rows."], [k ? `${t.find(x => x[2] === Math.max(...t.map(y => y[2])))[1]} ${Math.max(...t.map(x => x[2]))}` : "5", "`GROUP BY` gives one row for every city, not one for the whole table."], [show(() => k ? Math.max(...t.map(x => x[2])) : 1), "Each group is worked out separately from its own rows."]],
      check: {sql: SQL(t), query: q, prints: right},
    };
  });

  make("byte-wrap", "data", 2, r => {
    const a = r.int(200, 250), b = r.int(20, 90), s = r.chance(.4), x = r.int(100, 120), y = r.int(10, 60), sum1 = s ? x + y : a + b;
    if (s ? sum1 < 128 : sum1 < 256) return null;
    const right = s ? sum1 - 256 : sum1 - 256;
    return {
      code: s ? `int8_t n = ${x};\nn = n + ${y};\nstd::cout << static_cast<int>(n);` : `uint8_t n = ${a};\nn = n + ${b};\nstd::cout << static_cast<int>(n);`,
      prints: [String(right), s ? `Eight bits with a sign hold -128 to 127. ${sum1} does not fit, and storing it keeps the last eight bits: ${sum1} - 256 is ${right}.` : `Eight bits without a sign hold 0 to 255. ${sum1} does not fit, so only the last eight bits stay: ${sum1} - 256 is ${right}.`],
      no: [[String(sum1), "The sum is worked out as an `int`, but it is stored in a single byte, which is too small for it."], [s ? "127" : "255", "The value does not stop at the largest number. It wraps around."], [String(s ? sum1 - 128 : right - 1), s ? "A byte has 256 different values, so 256 is taken away." : "0 is one of the 256 values, so 256 is taken away and not 255."], [String(s ? -right : right + 128), "The number wraps around by exactly 256."]],
    };
  });

  make("binary-size", "data", 0, r => {
    const n = r.int(3, 6), v = range(1, n).map(() => r.pick([r.int(1, 9), r.int(10, 99), r.int(100, 999), r.int(1000, 9999)])), digits = sum(v.map(x => String(x).length)), text = r.chance(.35);
    const bin = 4 * n, txt = digits + n;
    if (bin === txt) return null;
    return {
      ask: "An `int` has 4 bytes. How many bytes does this code write?", code: `std::vector<int> v = {${list(v)}};\nstd::ostringstream out;\nfor (int x : v) {\n  ${text ? 'out << x << " ";' : "out.write(reinterpret_cast<const char*>(&x), sizeof(x));"}\n}`,
      is: [String(text ? txt : bin), text ? `\`<<\` writes text: one byte for every digit, ${digits} in total, and ${n} spaces.` : `\`write\` copies the bytes as they are in memory. That is 4 for every \`int\`, however large the number is.`],
      no: [[String(text ? bin : txt), text ? "Text needs one byte per character. Only `write` would copy the 4 bytes of each `int`." : "This is the size as text with spaces. `write` stores the bytes of the `int` and no digits."], [String(digits), text ? "The spaces take a byte each too." : "`write` does not store digits."], [String(n), "Each number needs more than one byte."], [String(8 * n), "An `int` has 4 bytes here, not 8."], [String(bin + n), "`write` adds nothing between the numbers."]],
      check: {code: `std::vector<int> v = {${list(v)}};\nstd::ostringstream out;\nfor (int x : v) {\n  ${text ? 'out << x << " ";' : "out.write(reinterpret_cast<const char*>(&x), sizeof(x));"}\n}\nstd::cout << out.str().size();`, prints: String(text ? txt : bin)},
    };
  });
})();
