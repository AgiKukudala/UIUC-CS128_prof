---
summary: Function template definitions must live in headers so the compiler can see them at each instantiation, and templates can take several type parameters, some deduced and some explicit.
---

## Separate compilation, recapped

In part 1 you saw that a function template is a recipe, that the compiler **instantiates** it once for each type you use, and that it checks operations on `T` only at that point. This lesson answers two follow-up questions. Where do template definitions go in a project with several files? And what do you do when one type parameter is not enough?

Start with how ordinary functions are split across files. A **translation unit** is one source file after its `#include`s have been pasted in; the compiler translates each translation unit into an **object file** on its own, without looking at the others. The **linker** then joins the object files into one program and connects each call to the code it should run.

Here is the usual layout, with the declaration in the header and the definition in a source file:

```cpp nocheck
// square.hpp
#ifndef SQUARE_HPP_
#define SQUARE_HPP_

int Square(int n);   // declaration only

#endif
```

```cpp nocheck
// square.cc
#include "square.hpp"

int Square(int n) {  // definition
  return n * n;
}
```

```cpp nocheck
// main.cc
#include <iostream>

#include "square.hpp"

int main() {
  std::cout << Square(5) << "\n";
  return 0;
}
```

```console
$ clang++ -std=c++20 -c square.cc
$ clang++ -std=c++20 -c main.cc
$ clang++ square.o main.o -o app
$ ./app
25
```

While compiling `main.cc`, the compiler knows only the declaration of `Square`. That is enough to check the call and emit "call `Square`, address to be filled in later." The linker fills it in, because `square.o` really does contain compiled machine code for `Square`. This division of labor is what lets you recompile one file without touching the rest.

## Where the linker error comes from

Now organize a function template the same way, with the declaration in the header and the definition in the source file:

```cpp nocheck
// smaller.hpp
#ifndef SMALLER_HPP_
#define SMALLER_HPP_

template <typename T>
T Smaller(const T& a, const T& b);   // declaration only

#endif
```

```cpp nocheck
// smaller.cc
#include "smaller.hpp"

template <typename T>
T Smaller(const T& a, const T& b) {  // definition
  return b < a ? b : a;
}
```

```cpp nocheck
// main.cc
#include <iostream>

#include "smaller.hpp"

int main() {
  std::cout << Smaller(3, 8) << "\n";
  return 0;
}
```

Build it the same way:

```console
$ clang++ -std=c++20 -c smaller.cc
$ clang++ -std=c++20 -c main.cc
$ clang++ smaller.o main.o -o app
```

The first two commands finish without a word. The third fails, and the error comes from the **linker**, not the compiler: it reports an undefined symbol and names `Smaller<int>` along with its parameter types. The exact wording depends on your platform. Follow what happened step by step:

1. **Compiling `main.cc`.** The compiler sees the declaration of `Smaller` and deduces `T = int` from the call. It cannot generate `Smaller<int>`, because it has no body to instantiate. It does what it does for any declared function: it emits a call and trusts the linker to find the definition.
2. **Compiling `smaller.cc`.** The compiler sees the full template definition, but nothing in this file calls `Smaller` with a concrete type. No instantiation is triggered, so no machine code is generated. `smaller.o` contains nothing for `Smaller<int>`.
3. **Linking.** `main.o` needs `Smaller<int>`. No object file contains it. Link error.

```text
 main.cc      sees:  declaration only      -->  main.o      needs Smaller<int>, has no body for it
 smaller.cc   sees:  the template body     -->  smaller.o   no one asked for any T, so it has nothing
                                               link:       nobody provides Smaller<int>  =>  error
```

The compiler can only instantiate a template where it can see the whole definition. A declaration is not enough, and the definition sitting in a different file does not help, because each translation unit is compiled alone.

!!! warning "Common mistake: hunting for the error in the wrong file"
    Both compile steps succeed, so nothing points at a syntax mistake. The problem is not in `smaller.cc`'s code at all; it is that the definition is in the wrong place. If you see an undefined symbol for something with `<...>` in its name, check whether a template's definition is in a `.cc` file.

## Definitions go in headers

The fix is to move the whole definition into the header and delete `smaller.cc`:

```cpp nocheck
// smaller.hpp
#ifndef SMALLER_HPP_
#define SMALLER_HPP_

template <typename T>
T Smaller(const T& a, const T& b) {
  return b < a ? b : a;
}

#endif
```

```console
$ clang++ -std=c++20 -c main.cc
$ clang++ main.o -o app
$ ./app
3
```

Now when `main.cc` includes the header, the compiler sees the entire template, instantiates `Smaller<int>` right there, and puts the generated code into `main.o`. Nothing is left for the linker to find elsewhere.

You might worry about what happens if two source files both include this header and both call `Smaller` on `int`. Each translation unit generates its own copy of `Smaller<int>`, and the linker is allowed to keep one and discard the rest. Templates have a special exemption for this. An ordinary function defined in a header gets no such exemption: include it from two source files and the linker reports a duplicate symbol. That is why ordinary functions are split between header and source, and templates are not.

| | In the `.hpp` file | In the `.cc` file |
| --- | --- | --- |
| Ordinary function | declaration | definition |
| Function template | the complete definition | nothing: there is no `.cc` file for it |

Keep the include guard (`#ifndef` / `#define` / `#endif`). It still protects each translation unit from seeing the same definition twice.

!!! note "Two exceptions, and why this course ignores them"
    A template used only inside the one source file that defines it works fine, which makes that file's private helpers easy. And you can force instantiations to exist in `smaller.cc` with an **explicit instantiation**, a line such as `template int Smaller<int>(const int&, const int&);`. Then linking succeeds for `int`, but for no other type, and you must list each type by hand. In this course, put template definitions in the header and move on.

## Multiple type parameters

Sometimes one placeholder is not enough. List more than one, separated by commas, just as you do with function parameters. Here is `Convert`, which takes a value of one type and returns it as another:

```cpp
#include <iostream>

template <typename To, typename From>
To Convert(const From& value) {
  return static_cast<To>(value);
}

int main() {
  double score = 91.7;

  int whole = Convert<int>(score);
  char letter = Convert<char>(66);

  std::cout << whole << " " << letter << " " << Convert<int, double>(score) << "\n";
  std::cout << Convert<double>(7) / 2 << " " << 7 / 2 << "\n";
  return 0;
}
```

```output
91 B 91
3.5 3
```

`Convert<int>(score)` converts `91.7` to `91` by dropping the fraction. `Convert<char>(66)` turns the number 66 into the character `'B'`. The last line shows why you would want this: converting `7` to a `double` first makes the division produce `3.5`, while `7 / 2` is integer division and gives `3`.

Each parameter is a separate placeholder, so `To` and `From` can be the same type or different types. And each use of the template with a distinct combination, `Convert<int, double>` and `Convert<char, int>` for example, is a distinct instantiation.

## What can be deduced

Look at where each type parameter appears in `Convert`:

- `From` appears in the parameter list (`const From& value`). The compiler can read it off the argument: pass a `double` and `From` is `double`.
- `To` appears only in the return type. No argument says anything about it, so the compiler cannot deduce it. You must provide it.

```cpp bad
double score = 91.7;
int whole = Convert(score);   // From is deduced as double, but To cannot be deduced
```

The compiler reports that it could not infer the template argument `To`. Note that it does not guess from the type of the variable being assigned to, because the return type is never used for deduction.

When you write explicit arguments, they are matched to the template parameters **left to right**, in the order of the template header. `Convert<int>(score)` sets `To = int` and leaves `From` to be deduced. `Convert<int, double>(score)` sets both. You can stop the list early but never skip a parameter.

That is why `To` comes first in the header. Reverse the order and the convenient call stops working:

```cpp bad
template <typename From, typename To>
To ConvertBackwards(const From& value) {
  return static_cast<To>(value);
}

double score = 91.7;
int whole = ConvertBackwards<int>(score);   // int would set From, and To is still unknown
```

The rule of thumb for ordering: put the parameters that cannot be deduced first, and the ones the compiler can figure out last.

| Where the type parameter appears | Can the compiler deduce it? |
| --- | --- |
| In a function parameter type: `const From&`, `std::vector<T>`, `std::pair<A, B>` | yes |
| Only in the return type, or only inside the body | no, provide it |
| Nowhere in the signature, as in `T Zero()` | no, provide it: `Zero<int>()` |

Deduction also sees through nested templates. Here both `A` and `B` are deduced from the `std::pair<A, B>` inside a `std::vector`:

```cpp
#include <iostream>
#include <string>
#include <utility>
#include <vector>

template <typename A, typename B>
std::vector<A> Firsts(const std::vector<std::pair<A, B>>& pairs) {
  std::vector<A> result;
  for (const auto& entry : pairs) {
    result.push_back(entry.first);
  }
  return result;
}

int main() {
  std::vector<std::pair<int, std::string>> ids = {{1, "one"}, {2, "two"}};
  std::vector<std::pair<std::string, double>> constants = {{"pi", 3.14}, {"e", 2.72}};

  std::vector<int> a = Firsts(ids);
  std::vector<std::string> b = Firsts(constants);

  std::cout << a.size() << " " << a[0] << " " << a[1] << "\n";
  std::cout << b.size() << " " << b[0] << " " << b[1] << "\n";
  return 0;
}
```

```output
2 1 2
2 pi e
```

One template, two different pairs of types. `B` is deduced even though the function body never uses it; it is part of the argument's type.

### Parameters that must agree

If the same type parameter appears in more than one function parameter, the rule from part 1 applies: every argument must deduce the same type. Here `K` appears twice, once inside the map and once in `key`:

```cpp
#include <iostream>
#include <map>
#include <string>

template <typename K, typename V>
bool Contains(const std::map<K, V>& table, const K& key) {
  return table.count(key) > 0;
}

int main() {
  std::map<std::string, int> ages = {{"ann", 31}, {"bo", 24}};

  std::cout << (Contains(ages, std::string("ann")) ? "yes" : "no") << "\n";
  std::cout << (Contains<std::string, int>(ages, "cy") ? "yes" : "no") << "\n";
  return 0;
}
```

```output
yes
no
```

The first call deduces `K = std::string` from both arguments. The second names both types explicitly, so the literal `"cy"` is simply converted to a `std::string`. The call people try first fails:

```cpp bad
Contains(ages, "ann");   // the map says K = std::string; the literal says K = char[4]
```

Fix it by wrapping the literal in `std::string(...)` or by giving the types explicitly, as above.

## Overloading with templates

A template can share a name with an ordinary function. Overload resolution picks the best match for the arguments; if a template and a non-template match equally well, the **non-template wins**.

```cpp
#include <iostream>
#include <string>

template <typename T>
std::string Describe(const T&) {
  return "template";
}

std::string Describe(int) {
  return "plain int";
}

int main() {
  std::cout << Describe(5) << "\n";
  std::cout << Describe(2.5) << "\n";
  std::cout << Describe(std::string("hi")) << "\n";
  std::cout << Describe<int>(5) << "\n";
  return 0;
}
```

```output
plain int
template
template
template
```

`Describe(5)` matches both exactly, so the plain function wins the tie. `Describe(2.5)` matches the template exactly with `T = double`, but would need a `double` to `int` conversion for the plain function, so the template is the better match. This surprises people who expect `Describe(int)` to catch every number. Writing `Describe<int>(5)` names the template explicitly, which takes the plain function out of the running.

Use this when one type needs different behavior from the generic version, such as a plain overload for text that the generic template would handle badly.

## Recap

- Each source file is compiled alone. The linker connects calls to definitions afterward.
- A function template can be instantiated only where the compiler sees its full definition. If the definition is in a `.cc` file, the calling file cannot generate the function body, the `.cc` file has no reason to, and the **linker** reports an undefined symbol such as `Smaller<int>`.
- Put function template definitions in the header, include guard and all. There is no `.cc` file for a template. Two source files may each instantiate it; the linker keeps one copy.
- A template may have several type parameters: `template <typename To, typename From>`.
- A parameter that appears in a function parameter type can be deduced, including through nested types like `std::vector<std::pair<A, B>>`. A parameter that appears only in the return type or the body must be given explicitly.
- Explicit arguments fill the parameters left to right and the rest are deduced, so put the parameters that must be explicit first.
- A parameter used in several function parameters needs every argument to agree, or you must name it explicitly.
- When a non-template function and a template match equally well, the non-template wins; a better exact match for the template beats a conversion for the plain function.
