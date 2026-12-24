---
summary: A virtual function makes calls through a base pointer or reference run the object's own version, so one loop can handle a mix of derived classes.
---

## Why this matters

A social feed holds text posts, image posts, and video posts. Each kind renders differently, but the feed code should not care which is which. You want to walk a list of posts and say "render yourself" to each one.

Inheritance already gives you half of this. A `TextPost` is a `Post`, so a `Post*` can point to a `TextPost`, an `ImagePost`, or a `VideoPost`, and one `std::vector<Post*>` can hold all three. The other half is the question this lesson answers: if `Post` and `TextPost` both define `Render`, which one runs when you call `Render` through a `Post*`?

By default, the wrong one. Two keywords, `virtual` and `override`, fix it, and the fix is what makes a hierarchy useful instead of just tidy.

## Static type and dynamic type

A pointer or reference to a base class may refer to a derived object (an upcast). That means every such pointer has two types worth keeping apart:

- The **static type** is the type written in the declaration. The compiler knows it, and it never changes.
- The **dynamic type** is the type of the object the pointer or reference actually refers to at this moment. It is known only while the program runs.

```cpp
TextPost text("alice", "Just landed in Chicago!");
Post* ptr = &text;
Post& ref = text;
```

```text
  ptr  ──────►  ┌──────────────────────┐
  (a Post*)     │ Post part            │
                │   author_            │
                ├──────────────────────┤
                │ TextPost part        │
                │   body_              │
                └──────────────────────┘

  static type of *ptr:   Post       (what the declaration says)
  dynamic type of *ptr:  TextPost   (what the object really is)
```

For an ordinary variable such as `TextPost text`, the two types always agree. They can differ only through a pointer or reference to a base class. When you write `ptr->Render()`, the compiler and the running program could each answer "which `Render`?" differently, depending on which of the two types they consult. This choice of function body for a given call is called **binding**.

## The problem: static binding

Without `virtual`, the compiler binds the call using the static type, and it does so while compiling. This is **static binding**. Here is a `TextPost` that redefines `Render`, called three ways:

```cpp
#include <iostream>
#include <string>

class Post {
 public:
  explicit Post(const std::string& author) : author_(author) {}
  std::string GetAuthor() const { return author_; }
  std::string Render() const { return "[Post by " + author_ + "]"; }

 private:
  std::string author_;
};

class TextPost : public Post {
 public:
  TextPost(const std::string& author, const std::string& body)
      : Post(author), body_(body) {}
  std::string Render() const { return GetAuthor() + ": " + body_; }

 private:
  std::string body_;
};

int main() {
  TextPost text("alice", "Just landed in Chicago!");
  Post& ref = text;
  Post* ptr = &text;

  std::cout << text.Render() << "\n";
  std::cout << ref.Render() << "\n";
  std::cout << ptr->Render() << "\n";
  return 0;
}
```

```output
alice: Just landed in Chicago!
[Post by alice]
[Post by alice]
```

`text.Render()` finds `TextPost::Render` because the variable's type is `TextPost`. For `ref.Render()` the compiler sees a `Post&`, looks up `Render` in `Post`, finds `Post::Render`, and emits a call to exactly that function. It never looks at `TextPost`, and nothing changes at run time. The object is a `TextPost`, but the call behaves as if it were a plain `Post`.

Now picture a feed stored as `std::vector<Post*>`. Every element has static type `Post*`, so every post would render as the generic placeholder. The alternative is a chain of `if` statements that checks each post's type and casts it, which defeats the purpose of a shared interface: every new post type means finding and editing every chain.

## `virtual` and dynamic binding

Put `virtual` in front of the function in the base class, and the compiler stops deciding at compile time. A call through a base pointer or reference is bound while the program runs, using the dynamic type. This is **dynamic binding** (also called dynamic dispatch). A function declared this way is a **virtual function**. A derived class **overrides** it by declaring a function with the same name, the same parameter types, and the same `const` qualification.

Only two lines change from the previous program: `virtual` in the base class, and `override` in the derived class (explained below):

```cpp
#include <iostream>
#include <string>

class Post {
 public:
  explicit Post(const std::string& author) : author_(author) {}
  std::string GetAuthor() const { return author_; }
  virtual std::string Render() const { return "[Post by " + author_ + "]"; }

 private:
  std::string author_;
};

class TextPost : public Post {
 public:
  TextPost(const std::string& author, const std::string& body)
      : Post(author), body_(body) {}
  std::string Render() const override { return GetAuthor() + ": " + body_; }

 private:
  std::string body_;
};

int main() {
  TextPost text("alice", "Just landed in Chicago!");
  Post& ref = text;
  Post* ptr = &text;

  std::cout << text.Render() << "\n";
  std::cout << ref.Render() << "\n";
  std::cout << ptr->Render() << "\n";
  return 0;
}
```

```output
alice: Just landed in Chicago!
alice: Just landed in Chicago!
alice: Just landed in Chicago!
```

The calling code is identical. Because `Render` is now virtual, the compiler generates code that checks the object's real type first. Compilers implement this with a hidden table of function pointers for each class that has virtual functions, plus a hidden pointer in every object that refers to its class's table. A virtual call follows that pointer. You do not need the details; what matters is that the decision happens at run time.

!!! warning "Overriding is not overloading"
    Overloading means several functions with the same name and different parameter lists in one scope, and the compiler picks among them at compile time from the argument types. Overriding means a derived class replaces a base class's virtual function (same signature), and the program picks among the versions at run time from the object's type.

### When does dynamic binding happen?

Two conditions must both hold:

1. The function is declared `virtual` in the base class.
2. The call goes through a pointer or a reference.

If you call a function directly on a variable, the compiler knows the exact type and uses static binding, which gives the same answer anyway. `virtual` needs to appear only in the base class. A derived function with a matching signature is virtual automatically, so you do not repeat the keyword.

### Tracing a call

To predict which function runs, follow these steps:

1. Find the static type of the pointer or reference.
2. Look up the function name in that class (or in the nearest base class that declares it). If the function is not virtual, that version runs. Stop.
3. If it is virtual, find the dynamic type.
4. Start at the dynamic type and walk up the hierarchy until you reach the first class that defines the function. That version runs.

Step 4 means a derived class need not override. If it does not, the nearest version above it is used:

```cpp
#include <iostream>
#include <string>

class A {
 public:
  virtual std::string Who() const { return "A"; }
};

class B : public A {
 public:
  std::string Who() const override { return "B"; }
};

class C : public B {};  // no override: inherits B's version

class D : public C {
 public:
  std::string Who() const override { return "D"; }
};

int main() {
  C c;
  D d;
  const A& from_c = c;
  const A& from_d = d;
  const B& also_d = d;
  std::cout << from_c.Who() << " " << from_d.Who() << " " << also_d.Who() << "\n";
  return 0;
}
```

```output
B D D
```

`from_c` has dynamic type `C`. `C` defines nothing, so the search continues up to `B`. Both `from_d` and `also_d` refer to a `D`, so both run `D::Who`, even though their static types differ.

### Calls made inside the base class are dynamic too

When a member function of `Post` calls `Render()`, it is really calling `this->Render()`, where `this` is a pointer to the current object. A pointer is exactly what dynamic binding needs, so if `Render` is virtual, that call is dynamic as well. A derived class can also run the base version on purpose by writing the class name in front, which turns off dynamic binding for that one call:

```cpp
#include <iostream>
#include <string>

class Post {
 public:
  explicit Post(const std::string& author) : author_(author) {}
  virtual std::string Render() const { return "[Post by " + author_ + "]"; }
  void Show() const { std::cout << "> " << Render() << "\n"; }

 private:
  std::string author_;
};

class ImagePost : public Post {
 public:
  ImagePost(const std::string& author, const std::string& url)
      : Post(author), url_(url) {}
  std::string Render() const override { return Post::Render() + " image: " + url_; }

 private:
  std::string url_;
};

int main() {
  ImagePost image("bob", "sunset.jpg");
  Post& ref = image;
  ref.Show();
  return 0;
}
```

```output
> [Post by bob] image: sunset.jpg
```

`Show` is not virtual and is defined only in `Post`, but the `Render()` inside it still reaches `ImagePost::Render`. Inside that override, `Post::Render()` runs the base version once, so the override adds to the base output instead of repeating it. Without the `Post::` prefix, that line would call `Render()` on itself and recurse forever.

## `override`: the compiler's safety net

Writing `override` after the parameter list is optional for the program to work, but you should always write it. It tells the compiler "this function is meant to replace a virtual function of a base class," and the compiler then checks that one exists with a matching signature.

Without `override`, a typo or a missed `const` silently creates a brand new function that the base class knows nothing about. Calls through a base pointer keep running the base version, and nothing explains why. With `override` those mistakes become compile errors:

```cpp bad
class TextPost : public Post {
 public:
  std::string Rendr() const override;  // error: Post has no virtual Rendr
  std::string Render() override;       // error: Post::Render is const, this is not
};
```

| Keyword | Written in | Meaning |
| --- | --- | --- |
| `virtual` | the base class, before the return type | "Calls through a pointer or reference may be resolved at run time." |
| `override` | the derived class, after the parameter list | "I am replacing a base class virtual function; check that I really am." |

## A feed of mixed posts

Now the payoff. Because every derived type shares the `Post` interface, one function can process a mix of types without a single `if`:

```cpp
#include <iostream>
#include <string>
#include <vector>

class Post {
 public:
  explicit Post(const std::string& author) : author_(author) {}
  std::string GetAuthor() const { return author_; }
  virtual std::string Render() const { return "[Post by " + author_ + "]"; }

 private:
  std::string author_;
};

class TextPost : public Post {
 public:
  TextPost(const std::string& author, const std::string& body)
      : Post(author), body_(body) {}
  std::string Render() const override { return GetAuthor() + ": " + body_; }

 private:
  std::string body_;
};

class ImagePost : public Post {
 public:
  ImagePost(const std::string& author, const std::string& url)
      : Post(author), url_(url) {}
  std::string Render() const override { return GetAuthor() + " shared " + url_; }

 private:
  std::string url_;
};

class VideoPost : public Post {
 public:
  VideoPost(const std::string& author, int seconds)
      : Post(author), seconds_(seconds) {}
  std::string Render() const override {
    return GetAuthor() + " posted a " + std::to_string(seconds_) + "-second video";
  }

 private:
  int seconds_;
};

void PrintFeed(const std::vector<Post*>& feed) {
  for (const Post* post : feed) {
    std::cout << post->Render() << "\n";
  }
}

int main() {
  TextPost text("alice", "Hello!");
  ImagePost image("bob", "sunset.jpg");
  VideoPost video("carol", 142);
  Post plain("dave");

  std::vector<Post*> feed = {&text, &image, &video, &plain};
  PrintFeed(feed);
  return 0;
}
```

```output
alice: Hello!
bob shared sunset.jpg
carol posted a 142-second video
[Post by dave]
```

Every element of `feed` has static type `Post*`, and each call picks the version for that element's own type. `PrintFeed` knows about `Post` and nothing else. The last element is a plain `Post`, so it uses the base version, which is exactly what the base class's default is for.

This is the real value of the mechanism. If the platform later adds a `PollPost` class that derives from `Post` and overrides `Render`, you pass one to `PrintFeed` and it just works. You add new code, and you do not edit or retest the loop. A design that is open to new types but closed to changes in existing code scales much better than a pile of type checks.

!!! note "Why the feed points at local variables"
    The pointers above point at local variables, so nothing is ever deleted through a base pointer. A polymorphic base class also needs a virtual destructor before you can safely use `new` and `delete` this way. That is the first topic of the next lesson, so until then keep your hierarchies on the stack.

### Dynamic binding needs a pointer or a reference

If you copy a derived object into a base variable, you get a base object. This is the slicing you saw in the previous lesson, and it now costs you behavior as well as data:

```cpp
#include <iostream>
#include <string>

class Post {
 public:
  explicit Post(const std::string& author) : author_(author) {}
  std::string GetAuthor() const { return author_; }
  virtual std::string Render() const { return "[Post by " + author_ + "]"; }

 private:
  std::string author_;
};

class TextPost : public Post {
 public:
  TextPost(const std::string& author, const std::string& body)
      : Post(author), body_(body) {}
  std::string Render() const override { return GetAuthor() + ": " + body_; }

 private:
  std::string body_;
};

int main() {
  TextPost text("alice", "Hello!");
  Post copy = text;   // slices: copy is a genuine Post
  Post& ref = text;   // no copy: still the TextPost

  std::cout << copy.Render() << "\n";
  std::cout << ref.Render() << "\n";
  return 0;
}
```

```output
[Post by alice]
alice: Hello!
```

`copy` is a genuine `Post` object. Its `body_` is gone, and its static and dynamic types are both `Post`, so no virtual lookup can bring `TextPost::Render` back. For the same reason, a `std::vector<Post>` slices every post you push into it. Store pointers (or, later, smart pointers) when you need polymorphism.

## Downcasting with `dynamic_cast`

Virtual functions handle nearly every case where behavior depends on type. Occasionally you hold a `Post*` and need something that exists only in a derived class, such as `TextPost::GetBody()`. Through a `Post*` you cannot call it, because `Post` has no such function.

Going from a derived type up to a base type is an upcast and is always safe. Going the other way is a **downcast**, and it is only safe if the object really is that derived type. C++ provides `dynamic_cast` to check at run time:

```cpp
#include <iostream>
#include <string>
#include <typeinfo>

class Post {
 public:
  virtual std::string Render() const { return "[Post]"; }
};

class TextPost : public Post {
 public:
  explicit TextPost(const std::string& body) : body_(body) {}
  std::string GetBody() const { return body_; }

 private:
  std::string body_;
};

class ImagePost : public Post {};

void Inspect(const Post* post) {
  const TextPost* text = dynamic_cast<const TextPost*>(post);
  if (text != nullptr) {
    std::cout << "text post, " << text->GetBody().size() << " characters\n";
  } else {
    std::cout << "not a text post\n";
  }
}

int main() {
  TextPost text("Hello!");
  ImagePost image;
  Inspect(&text);
  Inspect(&image);

  const Post& ref = image;
  try {
    const TextPost& as_text = dynamic_cast<const TextPost&>(ref);
    std::cout << as_text.GetBody() << "\n";
  } catch (const std::bad_cast&) {
    std::cout << "reference cast failed\n";
  }
  return 0;
}
```

```output
text post, 6 characters
not a text post
reference cast failed
```

On a pointer, `dynamic_cast<T*>(p)` returns a valid `T*` if the object's dynamic type is `T` (or derived from `T`), and `nullptr` if it is not, so you test the result before using it. A reference cannot be null, so the reference form throws `std::bad_cast` on failure instead.

`dynamic_cast` works only on polymorphic classes, meaning classes with at least one virtual function. The run-time type information it checks is reached through the hidden virtual table, and only classes with virtual functions get one. Casting down from a class with no virtual functions does not compile:

```cpp bad
class Base {};
class Derived : public Base {};

Derived* Down(Base* b) {
  return dynamic_cast<Derived*>(b);  // error: 'Base' is not polymorphic
}
```

!!! tip "Treat `dynamic_cast` as a last resort"
    If you catch yourself writing a chain of `dynamic_cast` checks to decide what to do for each type, the behavior belongs in a virtual function that each derived class overrides. The `PrintFeed` loop above handles every post type without one cast. Use `dynamic_cast` only when a member truly exists in one derived class and cannot sensibly be part of the shared interface.

## Three kinds of polymorphism

**Polymorphism** means "one name, many forms": the same code construct works on several types. C++ offers three kinds, and only one involves inheritance.

| Kind | C++ feature | Decided | Decided by |
| --- | --- | --- | --- |
| **Ad hoc** | function overloading | compile time | the argument types |
| **Parametric** | templates | compile time | the type arguments |
| **Inclusion** | virtual functions and inheritance | run time | the object's dynamic type |

```cpp
// Ad hoc: two unrelated functions share a name; the arguments choose one.
std::string Describe(int n);
std::string Describe(const std::string& s);

// Parametric: one template, instantiated for each type that is used.
template <typename T>
T Larger(T a, T b) { return a > b ? a : b; }

// Inclusion: one call, and the object's own type chooses the function.
std::string Show(const Post& post) { return post.Render(); }
```

The name "inclusion" comes from the fact that every `TextPost` is included in the set of things that count as a `Post`, so code written for `Post` works on all of them. When a course or a book says "polymorphism" without saying which kind, in the context of inheritance it means this one.

## Recap

- A pointer or reference has a **static type** (its declaration, fixed at compile time) and a **dynamic type** (the real object, known at run time). They can differ only through a pointer or reference to a base class.
- Without `virtual`, a call is **statically bound**: the static type picks the function. A `Post&` bound to a `TextPost` runs `Post::Render`.
- Declaring the base function `virtual` makes calls through a pointer or reference **dynamically bound**: the dynamic type picks the function, starting at the object's own class and walking up to the nearest definition.
- Dynamic binding needs both a `virtual` function and a pointer or reference. Calling on a variable directly, or copying a derived object into a base variable (slicing), gives you the base behavior.
- Write `virtual` in the base class and `override` in every derived class that replaces the function. `override` turns typos and signature mismatches into compile errors.
- Inside an override, `Base::Func()` calls the base version once, with no dynamic lookup.
- A `std::vector<Post*>` lets one loop handle every derived type, and new derived types can be added without editing the loop.
- `dynamic_cast<Derived*>(base_ptr)` checks a downcast at run time and gives `nullptr` on a mismatch. The reference form throws `std::bad_cast`. It requires a polymorphic base, and virtual functions are usually the better design.
- Overloading (ad hoc) and templates (parametric) are resolved at compile time. Inclusion polymorphism, through virtual functions, is the one resolved at run time.
