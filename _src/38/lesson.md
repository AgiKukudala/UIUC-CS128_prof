---
summary: Local variables get automatic storage in a function's stack frame, sized at compile time and destroyed at the closing brace, which makes the stack fast and also limits what it can do.
---

## Why this matters

Last lesson showed what a function call does to the stack: a frame holding the return address, the parameters, and the local variables is pushed when the function is called and popped when it returns. That arrangement is cheap and tidy. It is also rigid, and you will run into the rigidity quickly.

Suppose you want a function to build a result and hand it back to the caller. Suppose you want an array whose length is only known once the program is running. Suppose you want an object that is created in one function and is still there after that function has finished. Each of these runs into the same machinery: the frame's size is fixed, and the frame disappears on return.

This lesson looks at how variables get their memory on the stack, what rules follow from that, what goes wrong when a program breaks the rules, and which tools are available for the cases the stack cannot handle.

## Three kinds of memory

Every object in a C++ program lives in one of three places, and which one decides how long it lasts.

| | Stack | Free store (heap) | Static memory |
| --- | --- | --- | --- |
| What lives there | Parameters and local variables | Objects the program creates on request | Global variables, `static` variables, string literals |
| Created | When the declaration runs, inside a frame pushed at the call | When your code asks for it | Before `main` starts (globals), or the first time execution reaches the declaration (`static` locals) |
| Destroyed | When execution leaves the enclosing block | When your code releases it | When the program ends |
| Size fixed at | Compile time | Can be chosen at run time | Compile time |
| Managed by | The compiler, automatically | You, explicitly (next lessons) | The compiler |

The stack holds **automatic** variables: ones the compiler creates and destroys for you as execution enters and leaves their block. This is the default for any variable you declare in a function. The free store is for objects that must outlive the function that makes them. The next three lessons teach how to use it. For now, think of it as "where objects go when they must outlive a function."

Static memory holds objects that exist for the whole run. A local variable declared with the keyword `static` is the clearest way to see the difference from an automatic one:

```cpp
#include <iostream>

int NextId() {
  static int last = 0;   // one copy for the whole run, in static memory
  int fresh = 0;         // a new variable in the frame of every call
  last = last + 1;
  fresh = fresh + 1;
  std::cout << "last = " << last << ", fresh = " << fresh << "\n";
  return last;
}

int main() {
  NextId();
  NextId();
  NextId();
  return 0;
}
```

```output
last = 1, fresh = 1
last = 2, fresh = 1
last = 3, fresh = 1
```

`fresh` is created at the start of every call and thrown away at the end, so it is 1 every time. `last` is created once, the first time the call reaches its declaration. The `= 0` initialization runs only that one time, and the value survives from call to call because the variable does not live in any frame. Static variables that you do not initialize start at zero; automatic ones start with whatever bytes happen to be there.

The name `last` is visible only inside `NextId`. Where a variable can be *named* and how long it *lives* are separate questions, and the rest of the lesson depends on keeping them apart.

## How locals get their space

When a function is compiled, the compiler goes through its parameters and local variables and decides where each will sit inside the frame. Take a function with two locals:

```cpp nocheck
void Layout() {
  int count = 0;
  double average = 0.0;
  // ...
}
```

One possible layout of those locals, measured from the stack pointer, looks like this:

```text
  SP --> +----------------------+  offset 0
         | count     (4 bytes)  |
         +----------------------+  offset 4
         | padding   (4 bytes)  |  unused: keeps average aligned
         +----------------------+  offset 8
         | average   (8 bytes)  |
         +----------------------+  offset 16
```

An `int` takes four bytes and a `double` eight on most systems. A `double` usually has to start at an address divisible by eight, a rule called **alignment**, so the compiler leaves a gap. Real compilers may also reorder variables, or keep some of them in CPU registers instead of memory. You should never depend on a particular layout. What you can depend on is the principle behind every such layout: the compiler picks it while compiling, so each variable sits at a fixed offset from SP, and the total size of the frame is a constant.

That is why stack allocation is fast. A call does not search for free memory. It moves SP by the frame's size, and every parameter and local has its place at once. A return moves SP back. The space for a variable is reserved by the call, though the variable itself only starts existing when its declaration runs and it is initialized.

Because every call of a function uses the same layout, two calls of the same function have identical frames at different addresses. Each call gets its own fresh set of variables, which is why a recursive function can have many `n`s alive at once.

## Sizes fixed at compile time

The fixed layout has a consequence you have already met in the Arrays lesson: the size of a local array must be a **compile-time constant**, a value the compiler can work out while it compiles.

```cpp
const int kSlots = 4;
int scores[kSlots];       // fine: kSlots is a constant the compiler knows
```

Using a value that only exists at run time is not allowed:

```cpp bad
#include <iostream>

int main() {
  int n = 0;
  std::cin >> n;
  int scores[n];          // n is not known until the program runs
  return 0;
}
```

The reason is the offset arithmetic above. If `scores` could have any length, the compiler could not tell where the variables declared after it start, and it could not tell how far to move SP when the function is called. Every other variable's offset would depend on a number that does not exist yet. Some compilers accept this code as a non-standard extension (the C language calls the feature a variable-length array), but standard C++ does not include it, the extension makes the layout more complicated, and code that relies on it is not portable. Our checks reject it.

When the size really is only known at run time, use a `std::vector`:

```cpp
#include <iostream>
#include <vector>

int main() {
  int n = 0;
  std::cin >> n;
  std::vector<int> squares(n);          // length chosen at run time
  int total = 0;
  for (int i = 0; i < n; ++i) {
    squares[i] = i * i;
    total = total + squares[i];
  }
  std::cout << "sum of " << n << " squares = " << total << "\n";
  return 0;
}
```

```input
4
```

```output
sum of 4 squares = 14
```

A `std::vector` fits the rule because the vector object itself has a fixed size, a few fields that sit in the frame like any other variable. The elements are kept somewhere else, in the free store, and that is where a length that is only known at run time becomes possible. The next lessons show how that works.

## Lifetime ends at the brace

A local variable has **automatic storage duration**. It comes into existence when execution reaches its declaration and it is destroyed when execution leaves the block it was declared in, meaning the closing brace of the nearest enclosing `{ }`. A block can be a function body, a loop body, an `if` branch, or a bare pair of braces. A parameter lives for the duration of its call.

The **scope** of a name is the part of the source code where the name can be used. The **lifetime** of an object is the stretch of the program's execution during which it exists. For a local variable the two end at the same brace, but they are not the same thing. A loop body shows the lifetime clearly:

```cpp
#include <iostream>

int main() {
  int outside = 0;
  for (int i = 0; i < 3; ++i) {
    int inside = 0;   // created here, destroyed at the closing brace
    outside = outside + 1;
    inside = inside + 1;
    std::cout << "i = " << i << ", outside = " << outside << ", inside = " << inside << "\n";
  }
  return 0;
}
```

```output
i = 0, outside = 1, inside = 1
i = 1, outside = 2, inside = 1
i = 2, outside = 3, inside = 1
```

Each trip around the loop creates a brand-new `inside` set to 0 and destroys it at the closing brace, so it reads 1 every time. `outside` was declared in the enclosing block, so it lives across all three trips. After the loop, `i` and `inside` are gone and the names cannot even be written.

Scope and lifetime differ when one function calls another. While `Helper` runs, the variable `count` in `Run` is not in scope: `Helper` cannot write its name. But `count` is very much alive, since `Run`'s frame is still on the stack below `Helper`'s.

```cpp
#include <iostream>

void Helper(int* where) {
  *where = *where + 1;
}

int Run() {
  int count = 0;
  Helper(&count);
  Helper(&count);
  return count;
}

int main() {
  std::cout << Run() << "\n";
  return 0;
}
```

```output
2
```

Passing the address of a local *down* to a function you call is always safe. The callee's frame is newer than the caller's, so the object it points to will outlive the callee. The next two sections are about the opposite direction.

!!! note "Declaring a variable with the same name in an inner block"
    An inner block may declare a variable with the same name as one in an outer block. The inner one **shadows** the outer one: inside the block, the name refers to the new object. The two are separate objects. When the inner block ends, the inner variable is destroyed and the name refers to the outer variable again. Shadowing compiles, but it is a reliable source of confusion, so avoid it in your own code.

## What's wrong with Problematic()

Here is the bug that the whole lesson has been heading toward:

```cpp nocheck
int* Problematic() {
  int data = 42;
  return &data;
}
```

`data` is a local variable, so its lifetime ends at the closing brace of the function. The `return` hands the caller the address of an object that is destroyed an instant later. The caller receives a **dangling pointer**: a pointer that holds an address where no object lives anymore. Reading or writing through it is undefined behavior. Last lesson showed the mechanism: the frame is popped, and the next call may reuse the same bytes for something else.

The same bug has other disguises. Returning a reference does exactly the same thing:

```cpp nocheck
int& AlsoProblematic() {
  int data = 42;
  return data;          // a reference to a variable that is about to be destroyed
}
```

A parameter passed **by value** is a local variable too, so a reference to it dangles just the same:

```cpp nocheck
const std::string& Echo(std::string text) {
  return text;          // text is a copy that lives in Echo's frame
}
```

And the lifetime does not have to end with a function. It ends with any closing brace:

```cpp nocheck
int* p = nullptr;
{
  int inner = 7;
  p = &inner;
}                       // inner is destroyed here
std::cout << *p << "\n"; // p dangles: undefined behavior
```

The common rule is that **a pointer or reference must never outlive the object it refers to.** Compilers catch some of these. clang warns about the first two with "address of stack memory associated with local variable 'data' returned", but a warning is not guaranteed in every disguise, and the program compiles anyway unless you treat warnings as errors. The older frame must never end up holding an address into a newer one that has since been popped.

A pointer that leads down into an older frame is safe, because the older frame outlives the newer one:

```text
  +--------------------+
  | Helper             |
  |   where = &count   |----+
  +--------------------+    |
  | Run                |    |
  |   count = 0        |<---+
  +--------------------+
```

A pointer that leads to a frame that has already been popped is not. After `Problematic` returns, `p` in `main` points into space that is no longer reserved:

```text
  (dead: data = 42)  <---------+
                               |
  +--------------------+       |
  | main               |       |
  |   p = &data        |-------+
  +--------------------+
```

## Safe ways to return data

You have several correct options.

**Return by value.** The value is copied out of the frame before the frame disappears, so what the caller gets is its own object. This is the default choice, and it is cheaper than it looks: for objects such as `std::string`, the compiler can usually build the result directly in the caller's variable.

**Write into the caller's variables.** The caller creates variables, passes their addresses (or references), and the function fills them in. The caller's frame outlives the call, so the writes are safe. This is also how to return several results.

**Return a reference or pointer to something that outlives the call**: an object the caller passed in by reference or pointer, a static object, or a string literal, which lives in static memory.

```cpp
#include <iostream>
#include <string>

std::string Greeting(const std::string& name) {
  std::string text = "Hello, " + name + "!";
  return text;                       // a copy goes back; the local dies safely
}

void SplitSeconds(int total, int* minutes, int* seconds) {
  *minutes = total / 60;             // writes into the caller's variables
  *seconds = total % 60;
}

const std::string& Longer(const std::string& a, const std::string& b) {
  return (b.size() > a.size()) ? b : a;   // refers to the caller's strings
}

const char* Label() {
  return "ready";                    // string literals live in static memory
}

int& Counter() {
  static int count = 0;
  count = count + 1;
  return count;                      // static: it survives the return
}

int main() {
  std::cout << Greeting("class") << "\n";

  int minutes = 0;
  int seconds = 0;
  SplitSeconds(125, &minutes, &seconds);
  std::cout << minutes << " min " << seconds << " s\n";

  std::string first = "stack";
  std::string second = "free store";
  std::cout << Longer(first, second) << "\n";

  std::cout << Label() << "\n";

  Counter();
  Counter();
  std::cout << "count = " << Counter() << "\n";
  return 0;
}
```

```output
Hello, class!
2 min 5 s
free store
ready
count = 3
```

Each of these is safe for a reason you can state: the returned value is a copy, or the object returned lives in a caller's frame that is older than the call, or in static memory.

!!! warning "Common mistake: a reference that is only as safe as its source"
    `Longer` returns a reference to one of the caller's strings, which is fine as long as those strings are still alive when the result is used. Temporaries break this: in `const std::string& r = Longer(std::string("ab"), std::string("c"));`, the two temporary strings are destroyed at the end of that statement, and `r` is left dangling. A function that returns a reference is only safe to call with arguments that will outlive the use of the result.

Static state, as in `Counter`, works but costs you: every caller shares the one copy, which makes the function harder to test and reason about. Use it sparingly.

## Limits and what comes next

The stack gives you cheap, automatic allocation, and the price is three limits:

1. **Sizes are fixed at compile time.** A frame has one layout, so local arrays need constant lengths, and you cannot grow a local variable.
2. **Lifetime is tied to the block.** A local object cannot outlive the function (or block) that declared it. Handing out its address is a bug.
3. **The stack is small.** Deep recursion or large locals can overflow it, as the last lesson showed.

Here is how to choose a tool for the common cases:

| You need | Use |
| --- | --- |
| A small value that is only used inside one function | An ordinary local variable |
| To return one value | Return by value |
| To return several values | Out-parameters (pointers or references), or return a `struct` |
| A collection whose length is decided at run time | `std::vector`, whose elements live on the free store |
| State that survives between calls | A `static` local or a constant at file scope, sparingly |
| An object whose lifetime is not tied to one function, or which is too big for the stack | The free store |

The last row is the topic of the next lessons. The free store is memory that is not part of any frame, so nothing pops it when a function returns. You ask for an object there explicitly, and you are responsible for releasing it explicitly. That gives you the flexibility the stack lacks, and a new set of mistakes to avoid.

## Recap

- Objects live in one of three places: the **stack** (automatic variables, tied to a block), the **free store** (objects created and released on request), or **static memory** (globals, `static` variables, string literals, living for the whole run).
- Parameters and locals get their space in the call's frame. The compiler fixes every variable's offset and the frame's total size at compile time, so allocation is just moving the stack pointer.
- Because the layout is fixed, a local array's size must be a compile-time constant. Use `std::vector` when the size is only known at run time.
- A local has **automatic storage duration**: it is created when its declaration runs and destroyed at the closing brace of its block. A loop body makes a new variable on every trip.
- **Scope** is where a name can be used; **lifetime** is when the object exists. A caller's local is alive, but not in scope, while a callee runs.
- Returning (or storing) a pointer or reference to a local, to a by-value parameter, or to a variable in an inner block creates a **dangling** pointer, and using it is undefined behavior.
- Safe ways to get data out: return by value, write into the caller's variables, or return a reference to something that outlives the call (the caller's own object, a `static`, a string literal).
- Pointers into older frames are safe; pointers that outlive their target are not.
- The stack's limits (fixed sizes, block-tied lifetime, small total size) are why the free store exists.
