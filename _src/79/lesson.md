---
summary: Smart pointers put ownership into the type: unique_ptr for one owner, shared_ptr for shared ownership with a use count, and weak_ptr to look at an object without owning it.
---

## Why this matters

You already know the rule for the free store: every `new` needs exactly one matching `delete`, on every path out of the function. The RAII lesson showed the fix, which is to put the `delete` in a destructor so it cannot be skipped. A class that does this for one raw pointer is a **smart pointer**: an object that holds a pointer, behaves like one (`*` and `->` work), and cleans up after itself.

The standard library provides the useful ones in the header `<memory>`. The cleanup is only half of the benefit. The other half is what your choice tells the reader: a raw `Sprite*` says nothing about who must delete the sprite, while a `std::unique_ptr<Sprite>` says that exactly one owner exists, and it is this variable.

This lesson covers the three smart pointers (`unique_ptr`, `shared_ptr` and `weak_ptr`), builds a small one by hand so that nothing is magical, and then uses them for a list, a tree and a graph. It relies on the previous lesson: a move constructor steals what an object holds, and `std::move` marks an object as safe to steal from.

## The ownership question

Here are three function declarations from an imaginary game:

```cpp
Sprite* LoadSprite(const std::string& file);   // must the caller delete the result?
void Draw(Sprite* sprite);                     // does Draw delete it afterwards?
Sprite* FindSprite(const std::string& name);   // points into a shared table
```

All three use `Sprite*`, yet the caller of `LoadSprite` must delete the result, `Draw` must not delete its argument, and the result of `FindSprite` belongs to the table. Nothing in the types says so. It lives in comments and in the programmer's head.

Two terms make the question precise. An **owner** is the code that is responsible for ending an object's life. A **non-owning** pointer reaches an object that somebody else owns and must never delete it. A raw pointer can be either kind, and the compiler cannot tell which. Getting it wrong produces one of three bugs:

| Bug | What happened |
| --- | --- |
| Leak | Nobody deleted the object. A caller treated an owning pointer as borrowed, or an early return skipped the `delete`. |
| Double delete | Two pieces of code both believed they were the owner, and both deleted. |
| Dangling pointer | The owner deleted the object while another pointer to it still existed, and that pointer was used afterwards. |

Copying a raw pointer copies only the address, so two lines are enough to create the last bug:

```cpp
Sprite* a = new Sprite(1);
Sprite* b = a;          // two pointers, still one Sprite
delete a;
std::cout << b->id;     // b dangles: undefined behavior
```

Smart pointers answer the question in the type itself:

| You write | It means |
| --- | --- |
| `std::unique_ptr<Sprite>` | I am the only owner, and I will delete it. |
| `std::shared_ptr<Sprite>` | I am one of several owners. Whoever finishes last deletes it. |
| `std::weak_ptr<Sprite>` | I may look at it, but I do not keep it alive. |
| `Sprite*`, `Sprite&`, `const Sprite&` | I am borrowing it. I never delete it. |

The last row is a change of habit, not a ban. Raw pointers and references stay useful as long as they only borrow.

## One owner: `unique_ptr`

A `std::unique_ptr<T>` owns one `T` on the free store and deletes it in its own destructor. The function `std::make_unique<T>(arguments)` allocates the `T`, passes the arguments to its constructor, and returns the owner, so the word `new` never appears in your code. `*` and `->` reach the object exactly as they do with a raw pointer.

```cpp
#include <iostream>
#include <memory>
#include <string>

struct Sprite {
  Sprite(const std::string& name, int frames) : name(name), frames(frames) {
    std::cout << "make " << name << "\n";
  }
  ~Sprite() { std::cout << "free " << name << "\n"; }

  std::string name;
  int frames;
};

int main() {
  std::unique_ptr<Sprite> hero = std::make_unique<Sprite>("hero", 4);
  std::cout << hero->name << " has " << (*hero).frames << " frames\n";

  hero = std::make_unique<Sprite>("boss", 8);
  std::cout << "now holding " << hero->name << "\n";

  hero.reset();
  std::cout << (hero ? "has a sprite" : "empty") << "\n";
  return 0;
}
```

```output
make hero
hero has 4 frames
make boss
free hero
now holding boss
free boss
empty
```

The program shows three things. First, the assignment builds the boss before it lets go of the hero: the right-hand side is evaluated first, and the assignment then destroys whatever the pointer held before, so `make boss` prints before `free hero`. Second, `reset()` with no argument destroys the object and leaves the `unique_ptr` **empty**, the same state as `nullptr`. An empty smart pointer counts as false in an `if` or `?:` condition. Third, nothing here calls `delete`. A `unique_ptr` that still holds an object when its scope ends frees it there, like any local variable does, and that includes an early `return` or a thrown exception.

In practice a `unique_ptr<Sprite>` with the default deleter is the same size as a `Sprite*`, so the safety costs nothing in memory.

For an array whose length is only known at run time, `std::unique_ptr<int[]> counts = std::make_unique<int[]>(5);` creates five zeroed `int`s, lets you write `counts[2] = 9`, and calls `delete[]` for you. Most of the time a `std::vector` is the better choice, but this form is the right one when you need a bare array.

### Borrowing and giving up ownership

Three member functions touch the raw pointer inside the owner. Mixing them up causes most `unique_ptr` bugs.

| Call | What happens to the owner | What you get |
| --- | --- | --- |
| `p.get()` | Nothing. `p` still owns the object. | A borrowed address, never to be deleted. |
| `p.release()` | `p` becomes empty without deleting anything. | The address, which is now yours to delete. |
| `p.reset()` or `p.reset(q)` | Deletes the held object, then holds nothing (or takes ownership of `q`). | Nothing. |

```cpp
#include <iostream>
#include <memory>
#include <string>

struct Sprite {
  Sprite(const std::string& name, int frames) : name(name), frames(frames) {
    std::cout << "make " << name << "\n";
  }
  ~Sprite() { std::cout << "free " << name << "\n"; }

  std::string name;
  int frames;
};

void Describe(const Sprite* sprite) {
  std::cout << sprite->name << ": " << sprite->frames << " frames\n";
}

int main() {
  std::unique_ptr<Sprite> a = std::make_unique<Sprite>("coin", 2);
  Describe(a.get());

  Sprite* raw = a.release();
  std::cout << (a == nullptr ? "a is empty" : "a is full") << "\n";
  delete raw;

  std::unique_ptr<Sprite> b = std::make_unique<Sprite>("gem", 6);
  b.reset(new Sprite("key", 1));
  std::cout << "b holds " << b->name << "\n";
  return 0;
}
```

```output
make coin
coin: 2 frames
a is empty
free coin
make gem
make key
free gem
b holds key
free key
```

`get()` is how you hand the object to code that only looks at it, as `Describe` does. After `release()` the sprite still exists but `a` no longer owns it, so the program must `delete raw` itself, which is exactly the job you were trying to avoid. `reset(new Sprite(...))` is the one place where `new` still shows up beside a smart pointer. Assigning the result of `make_unique` does the same thing without it.

!!! warning "Common mistake: two owners from one raw pointer"
    ```cpp
    std::unique_ptr<Sprite> a = std::make_unique<Sprite>("coin", 2);
    std::unique_ptr<Sprite> b(a.get());   // compiles, but a and b now both own the sprite
    ```

    `get()` only lends the address, and the `unique_ptr` constructor trusts that any address it receives belongs to it alone. At the end of the scope both destructors delete the same sprite, which is a double delete. Never build a second owner from `get()`. The mirror image is calling `p.release();` and ignoring the result: `p` lets go, nobody deletes, and the object leaks.

### Moving a `unique_ptr`

Because there is exactly one owner, a `unique_ptr` cannot be copied. Its copy constructor and copy assignment are deleted:

```cpp bad
std::unique_ptr<Sprite> a = std::make_unique<Sprite>("a", 1);
std::unique_ptr<Sprite> b = a;   // error: the copy constructor is deleted
```

Ownership can only be **moved**. As a reminder from the last lesson, `std::move(a)` does not move anything by itself. It marks `a` as a source that may be stolen from, so the move constructor is chosen, and that constructor takes the pointer and leaves `nullptr` behind.

```cpp
#include <iostream>
#include <memory>
#include <string>

struct Sprite {
  Sprite(const std::string& name, int frames) : name(name), frames(frames) {
    std::cout << "make " << name << "\n";
  }
  ~Sprite() { std::cout << "free " << name << "\n"; }

  std::string name;
  int frames;
};

int main() {
  std::unique_ptr<Sprite> a = std::make_unique<Sprite>("a", 1);
  std::unique_ptr<Sprite> b = std::move(a);
  std::cout << "a is " << (a ? "full" : "empty") << ", b is " << (b ? "full" : "empty") << "\n";
  return 0;
}
```

```output
make a
a is empty, b is full
free a
```

After the move `b` owns the sprite and `a` is empty. There is one `make` and one `free`, because the sprite was never copied. Most moved-from objects are left in a "valid but unspecified" state. A moved-from `unique_ptr` is different: the standard guarantees it is `nullptr`. Testing it with `if (a)` is safe. Using `a->name` is a null dereference, which is undefined behavior.

### Passing and returning

Now that ownership is part of the type, a function's signature says what the function does with an object:

| Signature | What the caller learns |
| --- | --- |
| `void Draw(const Sprite& sprite)` | `Draw` only borrows. Call it with `*owner`. |
| `void Draw(const Sprite* sprite)` | The same, but the pointer may be null. Call it with `owner.get()`. |
| `void Retire(std::unique_ptr<Sprite> sprite)` | `Retire` takes ownership. The caller must write `std::move(owner)`. |
| `std::unique_ptr<Sprite> Spawn()` | The caller receives ownership of a new sprite. |
| `void Reseat(std::unique_ptr<Sprite>& slot)` | The function may replace what the owner holds. This is rare. |

A function that merely uses an object should take the object, not its owner, so it also works for sprites on the stack or in a vector.

```cpp
#include <iostream>
#include <memory>
#include <string>

struct Sprite {
  Sprite(const std::string& name, int frames) : name(name), frames(frames) {
    std::cout << "make " << name << "\n";
  }
  ~Sprite() { std::cout << "free " << name << "\n"; }

  std::string name;
  int frames;
};

std::unique_ptr<Sprite> Spawn(const std::string& name) {
  std::unique_ptr<Sprite> sprite = std::make_unique<Sprite>(name, 3);
  return sprite;
}

void Inspect(const Sprite& sprite) {
  std::cout << sprite.name << " has " << sprite.frames << " frames\n";
}

void Retire(std::unique_ptr<Sprite> sprite) {
  std::cout << "retiring " << sprite->name << "\n";
}

int main() {
  std::unique_ptr<Sprite> enemy = Spawn("slime");
  Inspect(*enemy);
  Retire(std::move(enemy));
  std::cout << "enemy is " << (enemy ? "full" : "empty") << "\n";
  return 0;
}
```

```output
make slime
slime has 3 frames
retiring slime
free slime
enemy is empty
```

`Retire` takes its parameter by value, so the owner is moved into it, and the sprite is freed when `Retire` is finished. That is why `free slime` prints before the last line of `main`. In `Spawn`, `return sprite;` needs no `std::move`: returning a local variable by name already moves it, or skips the move entirely.

!!! warning "Common mistake: `return std::move(local)`"
    Writing `return std::move(sprite);` does not make anything faster. It can even prevent the compiler from eliding the move, and `clang++ -Wall` warns about it. Return the local by its name.

## Writing a `UniquePtr`

A smart pointer is a small class, and writing one removes the mystery. This version, `UniquePtr<T>`, follows the standard one for a single object. Its member functions are lowercase, like `size()` on a vector, because they imitate the standard interface.

```cpp
#include <iostream>
#include <string>
#include <utility>

template <typename T>
class UniquePtr {
 public:
  UniquePtr() = default;
  explicit UniquePtr(T* ptr) : ptr_(ptr) {}
  ~UniquePtr() { delete ptr_; }

  UniquePtr(const UniquePtr&) = delete;
  UniquePtr& operator=(const UniquePtr&) = delete;

  UniquePtr(UniquePtr&& other) noexcept : ptr_(other.release()) {}
  UniquePtr& operator=(UniquePtr&& other) noexcept {
    reset(other.release());
    return *this;
  }

  T& operator*() const { return *ptr_; }
  T* operator->() const { return ptr_; }
  T* get() const { return ptr_; }
  explicit operator bool() const { return ptr_ != nullptr; }

  T* release() {
    T* old = ptr_;
    ptr_ = nullptr;
    return old;
  }
  void reset(T* ptr = nullptr) {
    T* old = ptr_;
    ptr_ = ptr;
    delete old;
  }

 private:
  T* ptr_ = nullptr;
};

struct Sprite {
  explicit Sprite(const std::string& name) : name(name) { std::cout << "make " << name << "\n"; }
  ~Sprite() { std::cout << "free " << name << "\n"; }
  std::string name;
};

int main() {
  UniquePtr<Sprite> a(new Sprite("a"));
  UniquePtr<Sprite> b = std::move(a);
  std::cout << "a is " << (a ? "full" : "empty") << ", b is " << (b ? "full" : "empty") << "\n";

  b = UniquePtr<Sprite>(new Sprite("c"));
  std::cout << "b holds " << b->name << "\n";

  UniquePtr<Sprite>& alias = b;
  b = std::move(alias);
  std::cout << "after self-move: " << b->name << "\n";

  Sprite* raw = b.release();
  std::cout << "released " << raw->name << "\n";
  delete raw;
  return 0;
}
```

```output
make a
a is empty, b is full
make c
free a
b holds c
after self-move: c
released c
free c
```

Each piece has a reason:

- **One data member.** `ptr_` holds the address and defaults to `nullptr`, so a `UniquePtr` made with no argument is empty. The destructor deletes it, and `delete nullptr` does nothing, so no check is needed.
- **`explicit` constructor.** Without it, `UniquePtr<Sprite> p = new Sprite("x");` would compile, and a raw pointer could silently become an owner. With it, the takeover has to be written out.
- **Deleted copies.** Two copies would both delete the same object.
- **Move constructor.** It takes the other pointer through `release()`, which leaves the source empty. It is `noexcept` so that containers such as `std::vector` can move these objects when they grow.
- **Move assignment.** `reset(other.release())` takes the new pointer first, then deletes the old one. Because `release()` runs before anything is deleted, assigning an object to itself leaves it unchanged, which is why the self-move in the program prints `c`. (The reference `alias` only keeps the compiler from warning about it.)
- **`const` member functions.** `operator*`, `operator->` and `get` are `const`, like a `T* const`: the pointer is fixed, but the object it points to can still be used and changed.
- **`explicit operator bool`.** It makes `if (p)` and `p ? x : y` work but stops `int n = p;` from compiling by accident.

The real `std::unique_ptr` adds custom deleters, the array form and conversion from a derived-class pointer to a base-class pointer. `std::make_unique` forwards any number of arguments to the constructor, which needs variadic templates, a feature beyond this course.

## Shared ownership: `shared_ptr`

Sometimes no single owner exists. Several sprites might draw with one texture, each sprite must keep the texture alive, and whichever sprite goes away last should free it. A `std::shared_ptr<T>` handles this by counting owners.

All the `shared_ptr`s that share an object also share a **control block**, a small object on the free store. It holds the **use count**, the number of `shared_ptr`s that currently own the object.

- Copying a `shared_ptr` adds one to the count.
- Destroying, resetting or reassigning one subtracts one.
- When the count reaches 0, the object is destroyed.

```text
 a ----+
 b ----+--->  [ control block: use count 3 ]  --->  Texture "grass.png"
 c ----+
```

Each `shared_ptr` stores two addresses, one for the object and one for the control block, so it is twice the size of a `unique_ptr`. The count is updated atomically so that copies on different threads stay correct, which costs a little time on every copy. The function `std::make_shared<T>(arguments)` creates the object and its control block in one allocation, and it is the normal way to create the first owner.

```cpp
#include <iostream>
#include <memory>
#include <string>

struct Texture {
  explicit Texture(const std::string& file) : file(file) { std::cout << "load " << file << "\n"; }
  ~Texture() { std::cout << "free " << file << "\n"; }
  std::string file;
};

int main() {
  std::shared_ptr<Texture> a = std::make_shared<Texture>("grass.png");
  std::cout << "count " << a.use_count() << "\n";
  {
    std::shared_ptr<Texture> b = a;
    std::cout << "count " << a.use_count() << "\n";
    std::shared_ptr<Texture> c = b;
    std::cout << "count " << a.use_count() << "\n";
  }
  std::cout << "count " << a.use_count() << "\n";

  std::shared_ptr<Texture> d = std::move(a);
  std::cout << "after move: " << d.use_count() << " " << a.use_count() << "\n";
  d.reset();
  std::cout << "count " << d.use_count() << "\n";
  return 0;
}
```

```output
load grass.png
count 1
count 2
count 3
count 1
after move: 1 0
free grass.png
count 0
```

The count goes up with each copy and back down when `b` and `c` leave their block. Moving `a` into `d` changes no count: ownership simply changes hands, so `d` reports 1 and the empty `a` reports 0. That makes a move cheaper than a copy. When `d.reset()` removes the last owner, the texture is freed.

A naive `SharedPtr` needs only two data members: a `T* ptr_` and an `int* count_` that points at a counter on the free store. Two operations carry the idea:

```cpp
SharedPtr(const SharedPtr& other) : ptr_(other.ptr_), count_(other.count_) {
  if (count_ != nullptr) {
    ++*count_;                                  // one more owner
  }
}

~SharedPtr() {
  if (count_ != nullptr && --*count_ == 0) {    // the last owner is leaving
    delete ptr_;
    delete count_;
  }
}
```

Assignment takes more care, because it must give up the old object, share the new one, and still work when both sides are the same object. The real control block also keeps a second counter for `weak_ptr`, which comes next.

!!! warning "Common mistake: two `shared_ptr`s from one raw pointer"
    ```cpp
    Texture* raw = new Texture("rock.png");
    std::shared_ptr<Texture> p(raw);
    std::shared_ptr<Texture> q(raw);   // a second, separate control block
    ```

    Each constructor creates its own control block with its own count of 1, and neither knows about the other. When both go away, the texture is deleted twice. Make the first owner with `std::make_shared`, and create every other owner by copying a `shared_ptr` that already exists.

A function that only uses the object should still take `const Texture&`. Pass a `shared_ptr` by value only when the function must keep the object alive, for instance by storing it.

## Cycles and `weak_ptr`

A reference count has one blind spot. If two objects hold `shared_ptr`s to each other, each keeps the other alive, and neither count can ever reach 0.

```cpp
#include <iostream>
#include <memory>
#include <string>

struct Team;

struct Player {
  explicit Player(const std::string& name) : name(name) {}
  ~Player() { std::cout << "free player " << name << "\n"; }
  std::string name;
  std::shared_ptr<Team> team;
};

struct Team {
  ~Team() { std::cout << "free team\n"; }
  std::shared_ptr<Player> captain;
};

int main() {
  {
    std::shared_ptr<Team> team = std::make_shared<Team>();
    std::shared_ptr<Player> player = std::make_shared<Player>("Ana");
    team->captain = player;
    player->team = team;
    std::cout << team.use_count() << " " << player.use_count() << "\n";
  }
  std::cout << "scope ended\n";
  return 0;
}
```

```output
2 2
scope ended
```

Each object has two owners: its local variable and the other object's member. When the block ends, the local variables are destroyed and both counts drop to 1. Each object is still owned by the other, so no destructor runs and no `free` line prints. The memory is lost until the program exits. This is a **reference cycle**.

A `std::weak_ptr<T>` breaks the cycle. It refers to an object managed by `shared_ptr`s without being counted as an owner. It cannot be dereferenced directly, because the object may already be gone. Instead, `lock()` returns a `shared_ptr`: a real owner if the object is still alive, and an empty one if it is not. The returned `shared_ptr` keeps the object alive for as long as you use it.

Making `Player::team` a `weak_ptr` fixes the example. The team owns its captain, and the captain merely looks back at the team.

```cpp
#include <iostream>
#include <memory>
#include <string>

struct Team;

struct Player {
  explicit Player(const std::string& name) : name(name) {}
  ~Player() { std::cout << "free player " << name << "\n"; }
  std::string name;
  std::weak_ptr<Team> team;
};

struct Team {
  ~Team() { std::cout << "free team\n"; }
  std::shared_ptr<Player> captain;
};

int main() {
  std::shared_ptr<Player> player = std::make_shared<Player>("Ana");
  {
    std::shared_ptr<Team> team = std::make_shared<Team>();
    team->captain = player;
    player->team = team;
    std::cout << team.use_count() << " " << player.use_count() << "\n";

    if (std::shared_ptr<Team> locked = player->team.lock()) {
      std::cout << "team alive, count " << locked.use_count() << "\n";
    }
  }
  std::cout << "player count " << player.use_count() << "\n";
  std::shared_ptr<Team> locked = player->team.lock();
  std::cout << (locked ? "team alive" : "team is gone") << "\n";
  return 0;
}
```

```output
1 2
team alive, count 2
free team
player count 1
team is gone
free player Ana
```

The team's count is 1 because the weak link is not counted, while the player's is 2 (the local variable and the captain member). While `locked` exists the team's count is 2. At the closing brace the team's last owner leaves, so the team is destroyed, and destroying its `captain` member brings the player's count down to 1. Afterwards `lock()` finds nothing and returns an empty pointer.

!!! warning "Common mistake: checking `expired()` and then using the object"
    `w.expired()` followed by `w.lock()->name` is risky: when several threads share the object, it can disappear between the two calls, and `lock()` then returns an empty pointer that you dereference. Call `lock()` once, keep the result in a `shared_ptr`, and test that.

The rule for cycles: the direction that owns uses `shared_ptr`, and the direction that only observes uses `weak_ptr`. The same tool suits caches, which want to remember an object without keeping it alive.

## Lists, trees and graphs

Data structures made of nodes usually have a clear ownership shape. The list owns its first node, and each node owns the one after it. That chain fits `unique_ptr` exactly. The links that point the other way (to the previous node, or up to the parent) do not own anything, so they stay as raw `Node*`. If a backward link were a `unique_ptr`, a node would have two owners. If it were a `shared_ptr`, it would form a cycle with the forward link.

### A list with `unique_ptr` links

This doubly linked list has `unique_ptr` `next` links, raw `prev` links, and a raw `tail_`:

```text
 owns (unique_ptr):    head_ ====> [10] ====> [20] ====> [30]
 watches (raw):                    [10] <---- [20] <---- [30] <---- tail_
```

Every node has exactly one owner: `head_` for the first, and the previous node's `next` for all the others.

```cpp
#include <iostream>
#include <memory>
#include <stdexcept>
#include <utility>

struct Node {
  explicit Node(int value) : value(value) {}

  int value;
  std::unique_ptr<Node> next;  // owns the node after this one
  Node* prev = nullptr;        // observes the node before this one
};

class List {
 public:
  List() = default;
  ~List();
  List(const List&) = delete;
  List& operator=(const List&) = delete;

  void PushBack(int value);
  int PopFront();
  int PopBack();
  int size() const { return size_; }
  void Print() const;
  void PrintBackward() const;

 private:
  std::unique_ptr<Node> head_;  // owns the first node
  Node* tail_ = nullptr;        // observes the last node
  int size_ = 0;
};

List::~List() {
  while (head_ != nullptr) {
    head_ = std::move(head_->next);
  }
}

void List::PushBack(int value) {
  std::unique_ptr<Node> node = std::make_unique<Node>(value);
  Node* raw = node.get();
  node->prev = tail_;
  if (tail_ == nullptr) {
    head_ = std::move(node);
  } else {
    tail_->next = std::move(node);
  }
  tail_ = raw;
  ++size_;
}

int List::PopFront() {
  if (head_ == nullptr) {
    throw std::out_of_range("PopFront on an empty list");
  }
  std::unique_ptr<Node> old_head = std::move(head_);
  head_ = std::move(old_head->next);
  if (head_ == nullptr) {
    tail_ = nullptr;
  } else {
    head_->prev = nullptr;
  }
  --size_;
  return old_head->value;
}

int List::PopBack() {
  if (tail_ == nullptr) {
    throw std::out_of_range("PopBack on an empty list");
  }
  int value = tail_->value;
  Node* before = tail_->prev;
  if (before == nullptr) {
    head_.reset();
  } else {
    before->next.reset();
  }
  tail_ = before;
  --size_;
  return value;
}

void List::Print() const {
  for (const Node* n = head_.get(); n != nullptr; n = n->next.get()) {
    std::cout << n->value;
    if (n->next != nullptr) {
      std::cout << " <-> ";
    }
  }
  std::cout << "\n";
}

void List::PrintBackward() const {
  for (const Node* n = tail_; n != nullptr; n = n->prev) {
    std::cout << n->value;
    if (n->prev != nullptr) {
      std::cout << " <-> ";
    }
  }
  std::cout << "\n";
}

int main() {
  List list;
  for (int i = 1; i <= 5; ++i) {
    list.PushBack(i * 10);
  }
  list.Print();
  list.PrintBackward();

  std::cout << list.PopFront() << " " << list.PopBack() << "\n";
  list.Print();
  list.PrintBackward();

  List big;
  for (int i = 0; i < 1000000; ++i) {
    big.PushBack(i);
  }
  std::cout << "built " << big.size() << " nodes\n";
  return 0;
}
```

```output
10 <-> 20 <-> 30 <-> 40 <-> 50
50 <-> 40 <-> 30 <-> 20 <-> 10
10 50
20 <-> 30 <-> 40
40 <-> 30 <-> 20
built 1000000 nodes
```

Read `PushBack` slowly, because every line has a job. It makes the node, then copies its address into `raw` with `get()` **before** the node is moved, since the `unique_ptr` is empty afterwards. The new node's `prev` is set to the old tail. Then ownership moves into `head_` (empty list) or into the old tail's `next`, and `tail_` is updated to the saved address.

`PopFront` moves the first node into a local owner, takes over its `next`, clears the new head's `prev`, and lets the local owner free the old node when the function ends. `PopBack` is constant time, which a singly linked list cannot manage: the last node is owned by `before->next` (or by `head_` when it is the only node), so resetting that owner frees it, and `tail_` steps back to `before`.

!!! warning "Common mistake: using a node after moving it"
    ```cpp
    tail_->next = std::move(node);
    tail_ = node.get();             // node is empty now, so tail_ becomes nullptr
    ```

    After `std::move(node)` the `unique_ptr` holds nothing. Save `node.get()` in a raw pointer first, as `PushBack` does.

### When destruction recurses

The destructor of `List` has a loop in it for a reason. Suppose it were left out, so the compiler's version ran. Destroying the list destroys `head_`, which deletes the first node and runs its destructor, which destroys its `next` member, which deletes the second node, and so on. Each node's destructor is still running when the next one starts, so a chain of n nodes puts n destructor calls on the call stack at once.

The stack is small, a few megabytes. A chain of a million nodes overflows it, and the program crashes at the closing brace of the scope that owns the list, even though every line of your code is correct. The exact limit depends on the machine and the compiler settings.

The loop in the destructor avoids the problem. Each pass moves the second node into `head_`. That assignment frees the old first node, but its `next` was already taken, so its destructor has nothing left to destroy and returns immediately. The call depth never grows, which is why the program above can build and destroy a million nodes. The same issue affects a tree that degenerates into one long path. A reasonably balanced tree is shallow and needs no such care.

### Trees and graphs

A tree has the same shape as the list: a node owns its children, and a pointer back up to the parent is a raw observer. A binary search tree uses `std::unique_ptr<TreeNode>` for `left` and `right`. A general tree uses `std::vector<std::unique_ptr<Node>>` for its children. A neat consequence is that insertion can take the empty slot by reference:

```cpp
#include <iostream>
#include <memory>

struct TreeNode {
  explicit TreeNode(int key) : key(key) {}

  int key;
  std::unique_ptr<TreeNode> left;
  std::unique_ptr<TreeNode> right;
};

void Insert(std::unique_ptr<TreeNode>& slot, int key) {
  if (slot == nullptr) {
    slot = std::make_unique<TreeNode>(key);
    return;
  }
  Insert(key < slot->key ? slot->left : slot->right, key);
}

void InOrder(const TreeNode* node) {
  if (node == nullptr) {
    return;
  }
  InOrder(node->left.get());
  std::cout << node->key << " ";
  InOrder(node->right.get());
}

int main() {
  std::unique_ptr<TreeNode> root;
  for (int key : {50, 30, 70, 20, 40}) {
    Insert(root, key);
  }
  InOrder(root.get());
  std::cout << "\n";
  return 0;
}
```

```output
20 30 40 50 70
```

`Insert` takes the owner by non-const reference because it may fill it, so the root, a left child and a right child are all handled by the same code with no special cases. `InOrder` only reads the tree, so it takes a borrowed `const TreeNode*`.

A graph is different. A vertex can be reached by many edges, and cycles are normal, so no vertex has a single parent that could own it. The fix is to choose one owner for all the vertices, a container inside the graph, and to make every edge a raw, non-owning pointer.

```cpp
#include <iostream>
#include <memory>
#include <string>
#include <vector>

struct Vertex {
  explicit Vertex(const std::string& name) : name(name) {}

  std::string name;
  std::vector<Vertex*> neighbors;  // edges only observe; they own nothing
};

class Graph {
 public:
  Vertex* AddVertex(const std::string& name) {
    vertices_.push_back(std::make_unique<Vertex>(name));
    return vertices_.back().get();
  }

  void AddEdge(Vertex* from, Vertex* to) {
    from->neighbors.push_back(to);
    to->neighbors.push_back(from);
  }

 private:
  std::vector<std::unique_ptr<Vertex>> vertices_;  // the one owner of every vertex
};

int main() {
  Graph graph;
  Vertex* a = graph.AddVertex("A");
  Vertex* b = graph.AddVertex("B");
  Vertex* c = graph.AddVertex("C");
  graph.AddEdge(a, b);
  graph.AddEdge(b, c);
  graph.AddEdge(c, a);

  for (const Vertex* v : {a, b, c}) {
    std::cout << v->name << " touches";
    for (const Vertex* n : v->neighbors) {
      std::cout << " " << n->name;
    }
    std::cout << "\n";
  }
  return 0;
}
```

```output
A touches B C
B touches A C
C touches B A
```

Storing each vertex behind a `unique_ptr` has a second benefit. When the outer vector grows, it moves its elements to new memory. If the vector held `Vertex` objects directly, every stored `Vertex*` would dangle after that. Here it moves only the owning pointers, and the vertices themselves stay where they are, so the raw pointers in the edges remain valid.

## Choosing a pointer

Work down this list and stop at the first line that fits:

| Situation | Use |
| --- | --- |
| The object does not need the free store | A local variable, a member, or an element of a `std::vector` |
| One clear owner | `std::unique_ptr` (the default choice) |
| Several parts of the program must keep it alive | `std::shared_ptr` |
| A link that must not keep the target alive, or that might outlive it | `std::weak_ptr` |
| A link up or back, where the target is guaranteed to outlive the link | A raw pointer |
| A function that just uses the object | A reference, or a raw pointer if it may be null |

Start with `unique_ptr`. It is cheaper, and a caller who needs sharing can still get it, because a `unique_ptr` can be moved into a `shared_ptr` (`std::shared_ptr<Sprite> s = Spawn("x");`). The reverse is impossible: a shared owner cannot give the object back to a single owner.

!!! warning "Common mistake: `shared_ptr` everywhere, to be safe"
    It hides who owns what, pays for atomic counting on every copy, and invites cycles. When each object can have one owner, you do not need shared ownership at all.

Two older rules still apply. A bare `new` or `delete` should now be rare in application code: it belongs inside a class such as `UniquePtr`. And a `unique_ptr<Base>` that holds a `Derived` still needs a `virtual` destructor in `Base`, exactly as a raw `Base*` does. Without it, deleting through the base type is undefined behavior.

## Recap

- A raw pointer does not say who must delete the object. Getting it wrong gives a leak, a double delete or a dangling pointer.
- A **smart pointer** is an RAII class in `<memory>` that owns an object and deletes it in its destructor, so the type documents the ownership.
- `std::unique_ptr` is the single owner, created with `std::make_unique<T>(args)`. It cannot be copied, only moved, and a moved-from one is `nullptr`.
- `get()` lends the address and keeps ownership. `release()` gives ownership away without deleting. `reset()` deletes the object and optionally takes a new one. Never make a second owner from `get()`.
- A function taking `std::unique_ptr<T>` by value takes ownership, so the caller writes `std::move`. A function that only uses the object takes `const T&` or `const T*`. Return a local `unique_ptr` by name, never as `std::move(local)`.
- A hand-written `UniquePtr<T>` holds a `T*`, deletes it in the destructor, deletes its copies, and moves through `release()` and `reset()`.
- `std::shared_ptr` shares one object through a control block holding the **use count**. The object dies when the count reaches 0. Create it with `std::make_shared`, never twice from one raw pointer.
- Two `shared_ptr`s that point at each other form a **cycle** and are never freed. `std::weak_ptr` observes without being counted. Call `lock()` once and test the `shared_ptr` it returns.
- In lists, trees and graphs, owning links are `unique_ptr` and backward or sideways links are raw non-owning pointers. A graph keeps all its vertices in one owner.
- Destroying a very long `unique_ptr` chain is recursive and can overflow the stack. Write the destructor as a loop that moves each `next` out first.
- Choose in this order: no free store, then `unique_ptr`, then `shared_ptr`, with `weak_ptr` or a raw pointer for links that do not own.
