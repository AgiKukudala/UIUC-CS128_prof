---
summary: Memory from new is on loan under three rules: give back every block, stop using a block once it is returned, and return only blocks you borrowed. Each broken rule has a name and a symptom.
---

## A contract nobody checks

Stack memory takes care of itself: a variable is created when its scope begins and destroyed when it ends, and you never have to think about it. Free-store memory does not. When you write `new`, you borrow a **block** of memory from the **free store manager**, the part of the runtime that tracks which blocks are handed out and which are available. The block stays on loan until you hand it back with `delete` or `delete[]`.

Using the free store correctly means keeping three promises to that manager. Together they are an **implicit contract**: implicit because the compiler never checks it, and because breaking it usually causes no error at the line where you break it. The damage shows up later, somewhere else, or not at all on the day you test.

| Clause | The rule | Breaking it gives you | Typical symptom |
| --- | --- | --- | --- |
| 1 | Return every block you borrow | A **memory leak** | Memory use grows until the program slows down or dies |
| 2 | Stop using a block once you have returned it | A **dangling pointer** | Garbage values, or a program that works until it suddenly does not |
| 3 | Return only blocks you borrowed, and only once | A **runtime error** | A crash inside `delete`, or a silently corrupted free store |

The rest of the lesson takes the clauses in turn, then shows the habits that keep a program inside the contract.

## Clause 1: return what you borrow

A **memory leak** is a block that was never returned, so it stays allocated for the rest of the program with no way to release it. The most common cause is losing the last pointer to a block. A pointer is an ordinary variable. It disappears when its scope ends and it is overwritten when you assign to it, and in neither case does the block it pointed to go anywhere.

```cpp nocheck
void Forgot() {
  int* p = new int{1};
  std::cout << *p << "\n";
}   // p is destroyed here, the int is not: the block is leaked
```

```cpp nocheck
int* p = new int{1};
p = new int{2};   // the only pointer to the first int was just overwritten
delete p;         // releases the second int; the first can never be released
```

```text
  after   p = new int{1};            after   p = new int{2};

   p [•]-----> [ 1 ]                  p [•]-----> [ 2 ]          [ 1 ]  <- nothing points here,
                                                                          so nobody can delete it
```

Leaks compound inside loops, because every iteration borrows a new block and returns none:

```cpp nocheck
for (int i = 1; i <= 3; i++) {
  int* temp = new int{i * i};
  std::cout << *temp << "\n";
}   // three blocks borrowed, none returned
```

The fix is to return the block before the pointer forgets it:

```cpp
#include <iostream>

int main() {
  for (int i = 1; i <= 3; i++) {
    int* temp = new int{i * i};
    std::cout << *temp << "\n";
    delete temp;             // give the block back before the next iteration
  }

  int* p = new int{1};
  delete p;                  // release the old block first ...
  p = new int{2};            // ... and only then let p point somewhere new
  std::cout << *p << "\n";
  delete p;
  return 0;
}
```

```output
1
4
9
2
```

A leak does not change what your program prints, which is what makes it easy to miss. When a program ends, the operating system takes back all of its memory, so a short program that leaks looks fine. A program that runs for hours, or loops a million times, does not get that mercy.

## Clause 2: stop using what you returned

`delete p;` returns the block, but it does not change `p`. The pointer still holds the old address, and that address now belongs to the free store manager, which may give it to the next `new`. A pointer in this state is **dangling**, and using it is a **use after free**.

```cpp nocheck
int* p = new int{5};
delete p;
std::cout << *p << "\n";   // undefined behavior: the block was returned
*p = 9;                    // worse: this may overwrite whatever now lives there
```

The result is undefined. The program may print 5 because nothing has reused that memory yet, print something else, or crash. The "prints 5" outcome is the dangerous one, because it makes the bug look like it is not there until the code changes and the memory is reused.

Setting the pointer to `nullptr` right after you delete it is a good habit. Dereferencing a null pointer crashes immediately, in the place where the mistake is, instead of reading stale memory quietly. And a null pointer can be tested, so code can ask whether a block exists. But the habit has a limit: it fixes only the pointer you wrote it for.

```cpp nocheck
int* owner = new int{10};
int* alias = owner;            // two pointers, one block
delete owner;
owner = nullptr;               // owner is now safe ...
std::cout << *alias << "\n";   // ... but alias still holds the old address: dangling
```

Other pointers to the same block, including copies handed to other functions or stored in other structs, know nothing about the delete. Keeping track of which pointers refer to a block is your job.

The same clause covers the stack lessons' dangling pointers (the address of a local variable that outlived its frame) and the pointer into a replaced array from the last lesson. Wherever the memory came from, a pointer to something that no longer exists is a dangling pointer.

## Passing a pointer by reference

A function that frees a block should also null the caller's pointer, or the caller is left holding a dangling one. That needs a reference to the pointer, not a copy of it. Compare:

```cpp
#include <iostream>

void ReleaseByCopy(int* p) {
  delete p;
  p = nullptr;      // changes only the function's own copy of the address
}

void ReleaseByReference(int*& p) {
  delete p;
  p = nullptr;      // p is the caller's pointer itself
}

int main() {
  int* a = new int{1};
  ReleaseByReference(a);
  std::cout << "a is null: " << (a == nullptr ? "yes" : "no") << "\n";

  int* b = new int{2};
  ReleaseByCopy(b);
  std::cout << "b is null: " << (b == nullptr ? "yes" : "no") << "\n";
  b = nullptr;      // b dangles; we repair it by hand and never follow it
  return 0;
}
```

```output
a is null: yes
b is null: no
```

Read the parameter type `int*& p` from right to left: `p` is a **reference to a pointer to an `int`**. A reference is another name for an existing object, and here the existing object is a pointer. So inside `ReleaseByReference`, `p` and the caller's `a` are two names for the same pointer variable, and assigning to `p` assigns to `a`. In `ReleaseByCopy`, `p` is a separate pointer that merely holds the same address, so `delete p` returns the block but nulling `p` does not reach `b`. Looking at `b`'s value as the program does is tolerated, but following it is not.

Use `int*&` whenever a function must change which block a caller's pointer refers to: freeing and nulling it, or pointing it at a new block.

## Clause 3: return only what you borrowed

The free store manager keeps a ledger of the blocks it has lent out. `delete` asks it to cross a block off that ledger, and the manager trusts that you only ask for blocks it lent to you, once each. These all break that trust:

```cpp nocheck
int* p = new int{1};
int* q = p;
delete p;
delete q;                     // double delete: the block was already returned

int x = 5;
delete &x;                    // x lives on the stack, not on loan from the free store

int* arr = new int[4]{};
delete (arr + 1);             // an address inside a block is not the block's address
delete[] arr;
```

Passing the wrong form, such as `delete` for a `new[]` block or `free` for a `new` block, belongs to this clause too. In each case you hand the manager an address it did not lend, or lent and already took back. The result is undefined behavior. The usual outcomes are an immediate crash with a message from the allocator such as "pointer being freed was not allocated," or silent damage to the ledger that crashes a later, unrelated `new` or `delete`.

`delete nullptr;` is the one safe repeat, because it asks for nothing. So nulling a pointer after you delete it turns an accidental second `delete p;` into a no-op, for that pointer. It does not help with a second pointer that holds the same address, as in the `p`/`q` example.

## Which clause?

The three clauses each have a signature. Here is one snippet per clause:

```cpp nocheck
// A
void Reset(int*& slot) {
  slot = new int{0};
}

int main() {
  int* counter = new int{7};
  Reset(counter);
  delete counter;
}
```

```cpp nocheck
// B
int* first = new int{4};
int* second = first;
delete first;
first = nullptr;
std::cout << *second << "\n";
```

```cpp nocheck
// C
int* first = new int{4};
int* second = first;
delete first;
delete second;
```

**A is Clause 1.** `Reset` overwrites `counter` with a new block while the 7 is still allocated, and the only pointer to it is gone. The final `delete` returns the new block and leaves the old one leaked. **B is Clause 2.** Nulling `first` does nothing for `second`, which still holds the address of a returned block and is then dereferenced. **C is Clause 3.** Two names, one block, two `delete`s.

## One owner per block

The way to keep the three promises is to decide, for every block, which pointer is its **owner**: the one pointer, in one place in the code, responsible for the single `delete`. Every other pointer to the block is a borrower. A borrower may read and write the block while it exists, but it never deletes it, and it must not be used after the owner has deleted.

A few conventions make ownership visible:

- A function that returns the result of `new` gives ownership to its caller. Say so in a comment: `// caller must delete the result`.
- A function that receives a pointer only to read or modify the object does not own it and never calls `delete` on it.
- When ownership has to move, move it explicitly and null the old owner, so that no two pointers both think they are responsible.

```cpp
#include <iostream>

// Moves ownership of the block from `from` to the caller. `from` ends up null.
int* Take(int*& from) {
  int* block = from;
  from = nullptr;
  return block;
}

// Releases whatever a and b own, exactly once per block. Returns how many
// blocks were released. Both pointers end up null.
int ReleaseTwo(int*& a, int*& b) {
  int released = 0;
  if (a == b) {          // aliases (or both null): count the block only once
    b = nullptr;
  }
  if (a != nullptr) {
    delete a;
    released++;
  }
  a = nullptr;
  if (b != nullptr) {
    delete b;
    released++;
  }
  b = nullptr;
  return released;
}

int main() {
  int* shelf = new int{99};   // shelf owns the block
  int* mine = Take(shelf);    // now mine owns it, and shelf owns nothing
  std::cout << "shelf is null: " << (shelf == nullptr ? "yes" : "no") << "\n";
  std::cout << "mine = " << *mine << "\n";

  int* twin = mine;           // a second pointer to the same block
  std::cout << "released " << ReleaseTwo(mine, twin) << "\n";

  int* x = new int{1};
  int* y = new int{2};
  std::cout << "released " << ReleaseTwo(x, y) << "\n";
  return 0;
}
```

```output
shelf is null: yes
mine = 99
released 1
released 2
```

After `Take`, exactly one pointer owns the block, which is the property that makes a single `delete` possible. `ReleaseTwo` must handle the case where its two arguments are aliases of one block. It checks `a == b` before deleting anything, because after the first `delete`, comparing the pointers would involve a dangling one.

## Cleaning up on every path

A function that borrows a block has to return it on every way out: every `return`, and every exception that can pass through. Code that frees the block only at the bottom leaks as soon as there is a way out above that line.

```cpp nocheck
int Average(const int* values, int count) {   // assumes count > 0
  int* scratch = new int[count];
  int total = 0;
  for (int i = 0; i < count; i++) {
    if (values[i] < 0) {
      return -1;                  // early return: scratch is leaked
    }
    scratch[i] = values[i];
    total += scratch[i];
  }
  delete[] scratch;
  return total / count;
}
```

There are two straightforward remedies. The first is to do every check **before** you borrow, so that the early exits happen while there is nothing to return. The second is to `delete[]` before each `return`. Exceptions need a third tool, because a throw can leave the function from any line that calls something that might throw. You catch whatever is thrown, return the block, and pass the exception on:

```cpp
#include <iostream>
#include <stdexcept>

int CheckedDouble(int value) {
  if (value < 0) {
    throw std::invalid_argument("negative value");
  }
  return value * 2;
}

int SumDoubled(const int* values, int count) {
  int* scratch = new int[count];
  try {
    for (int i = 0; i < count; i++) {
      scratch[i] = CheckedDouble(values[i]);   // may throw
    }
  } catch (...) {
    delete[] scratch;   // return the block before the exception leaves the function
    throw;              // then let the same exception continue upward
  }

  int total = 0;
  for (int i = 0; i < count; i++) {
    total += scratch[i];
  }
  delete[] scratch;
  return total;
}

int main() {
  int good[] = {1, 2, 3};
  int bad[] = {4, -1, 5};

  std::cout << SumDoubled(good, 3) << "\n";
  try {
    SumDoubled(bad, 3);
  } catch (const std::invalid_argument& e) {
    std::cout << "caught: " << e.what() << "\n";
  }
  return 0;
}
```

```output
12
caught: negative value
```

`catch (...)` catches an exception of any type, and a bare `throw;` inside it re-throws that same exception unchanged, so the caller still sees `std::invalid_argument`. The `delete[]` in the handler runs on the way out, so the failing call leaves nothing behind.

Writing this by hand in every function is tedious and easy to get wrong, and the language has a better answer: classes that return their own memory automatically (RAII), which come a few lessons from now, together with tools such as AddressSanitizer and Valgrind that find leaks and bad frees for you. Until then, keeping the contract is a matter of discipline.

## Recap

- Every `new` or `new[]` borrows a block from the free store manager. The three clauses of the implicit contract are: return every block, stop using a block after you return it, and return only blocks you borrowed, once.
- **Clause 1, leak.** A block with no `delete` is leaked, and so is a block whose last pointer was overwritten or went out of scope. Delete before you reassign, before each `return`, and before an exception escapes.
- **Clause 2, dangling pointer.** `delete p;` does not change `p`. Using a pointer after its block is returned is undefined behavior. Set `p = nullptr;` after deleting, knowing that other pointers to the same block still dangle.
- **Clause 3, runtime error.** Do not delete the same block twice, delete a non-`new` object, delete an address inside a block, or mix `delete`, `delete[]`, and `free`. Deleting `nullptr` is harmless.
- `int*& p` is a reference to a pointer. Use it when a function must change the caller's pointer, such as freeing a block and nulling it.
- Give every block one owner. Borrowers never delete. Move ownership explicitly and null the old owner. When two pointers might name the same block, compare them before you delete.
- Check conditions before you allocate where you can, and use `catch (...)` with `delete[]` and `throw;` when a call after the allocation might throw.
