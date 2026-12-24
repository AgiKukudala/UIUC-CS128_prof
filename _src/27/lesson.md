---
summary: Function arguments are copied by default; a reference is another name for an existing object, letting a function change or read the caller's data without copying it.
---

## Why argument passing matters

Every function call has to get its arguments into the function, and by default C++ **copies** them. That default causes two problems.

The first is that a function cannot change the caller's variable. Lesson 25 showed one cure: pass the variable's address and write through the pointer. It works, but it makes every use of the parameter look like `*n`.

The second is cost. Copying an `int` is free for all practical purposes. Copying a `std::vector<int>` with a million elements, or a long `std::string`, means allocating memory and duplicating every element, and if a function does that on every call the program slows to a crawl. The function usually only wanted to look at the data.

This lesson covers the three ways to pass an argument, **by value**, **by reference**, and **by address**, and gives you rules for picking one. The new tool is the **reference**.

## Parameters are initialized by copying

Before references, look at what happens when you copy a variable:

```cpp
int a = 10;
int b = a;    // b is a new object, initialized with a copy of a's value
b = 99;       // changes b only; a is still 10
```

Calling a function does the same thing for each parameter. When you write `AddOne(count)` and the parameter is `int n`, the program creates a new object `n` and initializes it from `count`, as if you had written `int n = count;`.

```cpp
#include <iostream>

void AddOne(int n) {   // n starts out as int n = count;
  n = n + 1;
  std::cout << "inside:  " << n << "\n";
}

int main() {
  int count = 5;
  AddOne(count);
  std::cout << "outside: " << count << "\n";
  return 0;
}
```

```output
inside:  6
outside: 5
```

That is **pass by value**: the function works on its own copy, and the caller's variable is safe. There are two other ways to initialize a name from `a`, and each one corresponds to a way of passing arguments:

| Declaration | What `b` is | Parameter form | Name |
| --- | --- | --- | --- |
| `int b = a;` | A new `int` holding a copy of `a`'s value | `void F(int b)` | pass by value |
| `int& b = a;` | Another name for `a` itself | `void F(int& b)` | pass by reference |
| `int* b = &a;` | A new pointer holding `a`'s address | `void F(int* b)` | pass by address |

## References

A **reference** is another name for an object that already exists. You declare one by writing `&` after the type, and you must initialize it in the same statement:

```cpp
#include <iostream>

int main() {
  int a = 1;
  int b = 2;
  int& r = a;          // r is another name for a

  r = 10;              // this is a = 10
  std::cout << "a = " << a << "\n";

  r = b;               // not "make r refer to b": this is a = b
  r = 3;               // a again; b is untouched
  std::cout << "a = " << a << ", b = " << b << "\n";

  std::cout << std::boolalpha << (&r == &a) << "\n";
  return 0;
}
```

```output
a = 10
a = 3, b = 2
true
```

A reference is an **alias**, not a copy and not a new object. Reading `r` reads `a`, and assigning to `r` assigns to `a`. Taking the address of `r` gives the address of `a`, which is why the last line prints `true`. Three rules follow from "another name":

- A reference must be initialized when it is declared. There is no such thing as an unset reference.
- A reference cannot be re-aimed. `r = b` does not make `r` refer to `b`; it copies `b`'s value into the object `r` already names.
- There is no null reference. Unlike a pointer, a reference always names a real object.

An ordinary (non-`const`) reference can only be bound to an existing variable of the matching type. Anything else is an error:

```cpp bad
int main() {
  double d = 1.5;
  int& r1 = 5;     // error: 5 is not a variable you can alias
  int& r2 = d;     // error: d is a double, not an int
  return 0;
}
```

The `&` symbol now has two jobs, just as `*` does. In a declaration after a type, as in `int& r`, it makes a reference. In an expression in front of an object, as in `&a`, it takes an address.

| | Reference `int& r = a;` | Pointer `int* p = &a;` |
| --- | --- | --- |
| Must be initialized | Yes | No (but it should be) |
| Can be re-aimed at another object | No | Yes |
| Can be null | No | Yes, `nullptr` |
| Reach the object with | `r` | `*p` |
| Call site must write `&` | No | Yes |

## Pass by reference

If a parameter is a reference, it is initialized as an alias for the caller's argument. No copy is made, and anything the function does to the parameter happens to the caller's object.

```cpp
#include <iostream>

void SwapByValue(int a, int b) {
  int temp = a;
  a = b;
  b = temp;
}

void SwapByReference(int& a, int& b) {
  int temp = a;
  a = b;
  b = temp;
}

int main() {
  int x = 1;
  int y = 2;

  SwapByValue(x, y);
  std::cout << x << " " << y << "\n";

  SwapByReference(x, y);
  std::cout << x << " " << y << "\n";
  return 0;
}
```

```output
1 2
2 1
```

The two functions have identical bodies. The only difference is the two `&` characters in the parameter list, and it is the difference between swapping private copies and swapping the caller's variables. Note that the call site, `SwapByReference(x, y)`, looks exactly like the by-value call. Nothing there tells a reader that `x` and `y` may change; you have to check the function's signature.

Because a non-`const` reference parameter needs an object to alias, you cannot pass a literal or an expression to it:

```cpp bad
void SwapByReference(int& a, int& b);

int main() {
  int x = 1;
  SwapByReference(x, 3);   // error: 3 is not an object that can be modified
  return 0;
}
```

References also work on whole containers. A function that takes `std::vector<int>& values` edits the caller's vector in place, and the vector is not copied.

### References in range-based loops

The same copy-or-alias choice appears in a range-based `for` loop. The loop variable is a new object initialized from each element, so by default it is a copy:

```cpp
#include <iostream>
#include <vector>

void Print(const std::vector<int>& values) {
  for (int value : values) {
    std::cout << value << " ";
  }
  std::cout << "\n";
}

int main() {
  std::vector<int> values = {1, 2, 3};

  for (int value : values) {
    value = value * 10;      // changes the copy only
  }
  Print(values);

  for (int& value : values) {
    value = value * 10;      // value is an alias for the element
  }
  Print(values);
  return 0;
}
```

```output
1 2 3 
10 20 30 
```

`for (int value : values)` is pass by value, one element at a time. `for (int& value : values)` makes `value` an alias for each element in turn, so assigning to it changes the vector.

## Const references

Passing by reference avoids the copy, but a plain reference parameter lets the function modify the caller's object, and often you only want to look. A **const reference** gives you both: no copy, and the compiler rejects any attempt to change the object through it.

```cpp
#include <iostream>
#include <string>
#include <vector>

int CountLong(const std::vector<std::string>& words, std::size_t min_length) {
  int count = 0;
  for (const std::string& word : words) {   // no copy of any string
    if (word.size() >= min_length) {
      ++count;
    }
  }
  return count;
}

int main() {
  std::vector<std::string> words = {"tea", "coffee", "milk", "lemonade"};
  std::cout << CountLong(words, 5) << "\n";
  return 0;
}
```

```output
2
```

Both `words` and the loop variable `word` are const references. The vector is not copied when the function is called, and no string is copied while the loop runs. `std::size_t` is the unsigned type `size()` returns, so comparing against it avoids a signed/unsigned mismatch.

Trying to change something through a const reference is a compile error, which is the point:

```cpp bad
#include <vector>

void ClearFirst(const std::vector<int>& values) {
  values[0] = 0;   // error: values is a reference to const
}
```

A const reference parameter also accepts things a plain reference cannot: literals, results of expressions, and values that need a conversion. The compiler builds a temporary object, lets the function look at it, and discards it afterward.

```cpp
#include <iostream>
#include <string>

void Shout(const std::string& text) {
  std::cout << text << "!\n";
}

int main() {
  std::string name = "river";
  Shout(name);          // aliases name
  Shout("hello");       // builds a temporary std::string from the literal
  return 0;
}
```

```output
river!
hello!
```

If `Shout` took `std::string&` instead, the second call would not compile.

Functions often combine the two kinds: inputs by const reference, extra results by plain reference. A function can only return one value, so these **output parameters** carry the rest:

```cpp
#include <iostream>
#include <vector>

// Requires values to be non-empty.
void MinMax(const std::vector<int>& values, int& smallest, int& largest) {
  smallest = values[0];
  largest = values[0];
  for (int value : values) {
    if (value < smallest) {
      smallest = value;
    }
    if (value > largest) {
      largest = value;
    }
  }
}

int main() {
  std::vector<int> readings = {4, 9, 2, 7};
  int low = 0;
  int high = 0;
  MinMax(readings, low, high);
  std::cout << low << " " << high << "\n";
  return 0;
}
```

```output
2 9
```

## Pass by address

Lesson 25 already gave you the third option. A pointer parameter is initialized with the address of the caller's object, and the function reaches the object by dereferencing. Strictly speaking the pointer itself is passed by value (the function gets a copy of the address), but the object it points to is the caller's own.

Compared with a reference, passing by address has two practical differences:

- The call site shows the intent. `Update(&score)` visibly hands over the address, so a reader can see that `score` might change. `Update(score)` does not say.
- The pointer can be `nullptr`. That is a nuisance when you need an object, and useful when an output is optional. The function must check before it dereferences.

```cpp
#include <iostream>
#include <stdexcept>

// Returns a / b. If remainder is not nullptr, also stores a % b there.
int Divide(int a, int b, int* remainder) {
  if (b == 0) {
    throw std::invalid_argument("division by zero");
  }
  if (remainder != nullptr) {
    *remainder = a % b;
  }
  return a / b;
}

int main() {
  int rem = 0;
  int q = Divide(17, 5, &rem);
  std::cout << q << " remainder " << rem << "\n";

  std::cout << Divide(17, 5, nullptr) << "\n";
  return 0;
}
```

```output
3 remainder 2
3
```

A caller who does not care about the remainder passes `nullptr`, and the function skips the write. Passing by address and passing a non-`const` reference are two ways to say "this function modifies its argument". Teams usually choose one convention; follow the one in the code you are working on.

## Choosing how to pass

Ask two questions about each parameter: is it cheap to copy, and does the function need to change the caller's object?

| Situation | Parameter | Example |
| --- | --- | --- |
| Small type (`int`, `double`, `char`, `bool`, a pointer), only read | By value | `int Square(int n)` |
| Large type (`std::string`, `std::vector`, `std::map`, a big `struct`), only read | `const` reference | `const std::vector<int>& values` |
| Must change the caller's object | Reference, or pointer | `std::vector<int>& values` |
| Needs its own modifiable copy anyway | By value | `std::string Trimmed(std::string text)` |
| Output that may be skipped, or call site must show `&` | Pointer | `int* remainder` |

Passing a small type by `const` reference is not a win. Copying an `int` costs about the same as passing an address, so by value is simpler and often faster. The last by-value row is worth remembering: if a function would copy its argument into a local variable to modify it, accept it by value and the copy is made for you.

## Mistakes to watch for

**Forgetting the `&`.** If a function should change its argument but the parameter is `int a` and not `int& a`, the code compiles, runs, and changes nothing. `SwapByValue` above is the classic case.

**Looping with a copy.** `for (int value : values)` cannot change the container, and `for (std::string word : words)` copies every string. Write `int&` to modify and `const std::string&` to just read.

**Returning a reference to a local variable.** A reference does not keep its object alive. This function hands back a name for an object that is destroyed as the function returns:

```cpp
const std::string& Greeting() {
  std::string text = "hello";
  return text;   // BUG: text no longer exists when the caller gets this
}
```

Return it by value instead (`std::string Greeting()`). Compilers usually warn about this one.

!!! warning "A const reference only restricts you"
    `const` on a reference promises that *this function* will not change the object through that name. It does not promise that nothing else can. If two parameters refer to the same object, a change through one shows up in the other:

    ```cpp
    #include <iostream>

    void AddTwice(int& target, const int& amount) {
      target += amount;
      target += amount;
    }

    int main() {
      int x = 5;
      int y = 5;
      AddTwice(x, y);
      std::cout << x << "\n";

      int z = 5;
      AddTwice(z, z);   // target and amount are the same object
      std::cout << z << "\n";
      return 0;
    }
    ```

    ```output
    15
    20
    ```

    In the second call, the first `+=` doubles `z`, so `amount` is now 10 and the second `+=` adds 10, not 5. Be careful when a function mixes a plain reference with a `const` reference to the same type.

## Recap

- By default a function **copies** each argument: the parameter is a new object initialized from the argument, so changes to it do not reach the caller.
- A **reference** (`int& r = a;`) is another name for an existing object. It must be initialized, cannot be re-aimed, and cannot be null. Assigning to a reference assigns to the object.
- **Pass by reference** (`void F(int& n)`) makes the parameter an alias for the caller's argument: no copy, and changes are visible to the caller. The call site looks like an ordinary call. It needs an actual object, not a literal.
- A **const reference** (`const std::vector<int>& v`) avoids the copy and forbids modification. It also accepts literals and temporaries.
- **Pass by address** (`void F(int* n)`) hands over a pointer, so the call site shows `&` and the function must handle `nullptr`.
- Pass small types (`int`, `double`, `char`, `bool`, pointers) by value. Pass large read-only objects by `const` reference. Use a plain reference or a pointer when the function must change the caller's object.
- A range-based `for` variable is a copy unless you write `&`.
- Never return a reference or pointer to a local variable.
