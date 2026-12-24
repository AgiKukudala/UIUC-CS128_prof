---
summary: Pure virtual functions make a base class an interface, virtual destructors make delete through a base pointer safe, final closes a hierarchy, and is-a decides inheritance versus composition.
---

## Why this matters

Virtual functions let one loop render every kind of `Post`. That solves the main problem, but a hierarchy built only on what you know so far still has three holes.

First, nothing stops someone from writing `Post p("alice");` and putting a plain `Post` in the feed, where it renders as a meaningless placeholder. Second, if you create a `TextPost` with `new` and delete it through a `Post*`, the `TextPost` destructor may never run. Third, a class someone writes next year can derive from yours and quietly change behavior the rest of the system depends on.

This lesson closes each hole with one language feature: pure virtual functions, virtual destructors, and `final`. It also covers a design question that comes up as soon as you have inheritance in your toolbox: when a class should not inherit at all.

## Pure virtual functions and abstract classes

In the previous lesson, `Post::Render` had a default body that returned a placeholder. That default only exists because the language demanded a body. No real post is just "a post": a `TextPost` has text, an `ImagePost` has an image. The base class describes an incomplete idea.

C++ lets you say so directly. Replace the body with `= 0` to declare a **pure virtual function**: the base class declares that the function exists but gives no implementation. A class with at least one pure virtual function is an **abstract class**, and you cannot create objects of it.

```cpp
#include <iostream>
#include <string>
#include <vector>

class Post {
 public:
  explicit Post(const std::string& author) : author_(author) {}
  virtual std::string Render() const = 0;  // pure virtual: no body here
  std::string GetAuthor() const { return author_; }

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

int main() {
  TextPost text("alice", "Hello!");
  ImagePost image("bob", "sunset.jpg");
  std::vector<const Post*> feed = {&text, &image};
  for (const Post* post : feed) {
    std::cout << post->Render() << "\n";
  }
  return 0;
}
```

```output
alice: Hello!
bob shared sunset.jpg
```

`Post` is still a perfectly good type for pointers and references, which is all the feed loop needs. It just cannot be the type of an actual object:

```cpp bad
Post p("alice");   // error: variable type 'Post' is an abstract class

class AudioPost : public Post {   // forgot to override Render
 public:
  explicit AudioPost(const std::string& author) : Post(author) {}
};

AudioPost clip("erin");   // error: variable type 'AudioPost' is an abstract class
```

The second error is the useful one. A derived class must override **every** pure virtual function it inherits. If it misses one, it is abstract too, and the compiler refuses to create objects of it. You cannot forget to implement part of the interface and discover it at run time.

An abstract class is still a real class. It can have a constructor (the derived constructors run it, as before), data members, and ordinary non-virtual functions such as `GetAuthor`. Because you can never create a plain `Post`, you also cannot pass or store one by value, which closes the door on slicing: defining `void Print(Post p)` or pushing a post into a `std::vector<Post>` is a compile error.

When a base class has only pure virtual functions (and no data), it is often called an **interface**: a promise of what every derived class can do, with no opinion on how. Code that takes `Post*` or `Post&` relies on that promise, and there is no meaningless default to run by accident.

## Virtual destructors

Now suppose posts are created at run time, with `new`, and stored as `Post*`. When a post is removed from the feed, it is deleted through that same base pointer. Here is what happens when the destructor is not virtual. The base class here has a default `Render` so that the example is not abstract:

```cpp
#include <iostream>
#include <string>

class Post {
 public:
  ~Post() { std::cout << "~Post\n"; }  // not virtual
  virtual std::string Render() const { return "[Post]"; }
};

class ImagePost : public Post {
 public:
  ImagePost() : pixels_(new int[1000]) {}
  ImagePost(const ImagePost&) = delete;
  ImagePost& operator=(const ImagePost&) = delete;
  ~ImagePost() {
    delete[] pixels_;
    std::cout << "~ImagePost (freed pixels)\n";
  }
  std::string Render() const override { return "[image]"; }

 private:
  int* pixels_;
};

int main() {
  Post* post = new ImagePost;
  std::cout << post->Render() << "\n";
  delete post;  // undefined behavior
  return 0;
}
```

```text
[image]
~Post
```

The output above is typical, but the behavior is **undefined**: the C++ standard says that deleting a derived object through a base pointer whose destructor is not virtual has no guaranteed outcome. The program is free to crash, and on some builds it does. Typically only `~Post` runs. The destructor of `ImagePost` is skipped, and the 1000 `int`s it owned are never freed.

This is static binding again. For a call to a non-virtual function, the static type decides, and the static type here is `Post*`. The fix is the same as for `Render`: make the destructor virtual. Then `delete post` is dispatched on the dynamic type. The `ImagePost` destructor runs first, and when it finishes the base class destructor runs automatically, exactly as in the order you saw earlier (derived part first, base part last). Virtual only guarantees the chain starts at the right class.

```cpp
#include <iostream>
#include <string>
#include <vector>

class Post {
 public:
  virtual ~Post() { std::cout << "~Post\n"; }
  virtual std::string Render() const = 0;
};

class TextPost : public Post {
 public:
  explicit TextPost(const std::string& body) : body_(body) {}
  ~TextPost() override { std::cout << "~TextPost\n"; }
  std::string Render() const override { return body_; }

 private:
  std::string body_;
};

class ImagePost : public Post {
 public:
  ImagePost() : pixels_(new int[1000]) {}
  ImagePost(const ImagePost&) = delete;
  ImagePost& operator=(const ImagePost&) = delete;
  ~ImagePost() override {
    delete[] pixels_;
    std::cout << "~ImagePost\n";
  }
  std::string Render() const override { return "[image]"; }

 private:
  int* pixels_;
};

int main() {
  std::vector<Post*> feed;
  feed.push_back(new TextPost("Hello!"));
  feed.push_back(new ImagePost);

  for (const Post* post : feed) {
    std::cout << post->Render() << "\n";
  }
  for (Post* post : feed) {
    delete post;
  }
  return 0;
}
```

```output
Hello!
[image]
~TextPost
~Post
~ImagePost
~Post
```

For each object the derived destructor runs first and the base destructor second, even though the pointer's static type is `Post*`. Every pointer that came from `new` is deleted exactly once.

When the base class has nothing of its own to clean up, you do not need to write a body. The standard one-line form is:

```cpp
virtual ~Post() = default;
```

`= default` asks the compiler to generate the ordinary destructor, and `virtual` makes it dispatch correctly. Use this line as a habit: **any class that has a virtual function should have a virtual destructor**, because a class with virtual functions is meant to be used through base pointers, and anything used through base pointers will eventually be deleted through one. If the base class does manage a resource itself, the Rule of Three still applies: write a custom virtual destructor, copy constructor, and copy assignment operator, with each derived class delegating to the base as you saw before.

!!! tip "Smart pointers do the deleting for you"
    Writing the `delete` loop by hand is easy to get wrong. A `std::vector<std::unique_ptr<Post>>` deletes every post when the vector is destroyed, and it relies on exactly the same virtual destructor:

    ```cpp
    std::vector<std::unique_ptr<Post>> feed;
    feed.push_back(std::make_unique<TextPost>("Hello!"));
    feed.push_back(std::make_unique<ImagePost>());
    // no delete needed; ~Post is virtual, so each full object is destroyed
    ```

    Without the virtual destructor, a `unique_ptr<Post>` would have the same undefined behavior as a raw `delete`.

!!! warning "Common mistake: a virtual function without a virtual destructor"
    Compilers sometimes warn about a `delete` through a base pointer whose destructor is not virtual, but not reliably. A warning will not appear, for example, when the delete happens inside a smart pointer. Make `virtual ~Base() = default;` part of writing any polymorphic base class, before you write the first derived class.

## The `final` keyword

Sometimes a class or a single function should be the last word. The `final` keyword enforces that at compile time.

Put `final` after a class name to forbid deriving from it, or after a virtual function's signature to forbid overriding it in any further derived class:

```cpp
class TextPost final : public Post {   // nothing may derive from TextPost
 public:
  std::string Render() const override;
};

class ImagePost : public Post {
 public:
  std::string Render() const override final;   // subclasses may not override Render
};
```

Both of these now fail:

```cpp bad
class Meme : public TextPost {};            // error: base 'TextPost' is marked 'final'

class Pinned : public ImagePost {
 public:
  std::string Render() const override;      // error: overrides a 'final' function
};
```

Use `final` when further extension would break assumptions the rest of the code relies on, for example when other code parses what `ImagePost::Render` produces. Do not add it by default. A hierarchy that is meant to be extended should stay open.

## Virtual calls in constructors and destructors

There is one place where dynamic binding does not behave the way the rest of this lesson suggests. While a base class constructor is running, the derived part of the object does not exist yet: its members are not initialized and its constructor has not started. If a virtual call there could reach the derived override, that override might read members that hold garbage. C++ prevents this. Inside a constructor, a virtual call resolves to the version in the class **currently being constructed**. Destructors follow the mirror rule: when the base destructor runs, the derived part has already been destroyed, so calls resolve to the base version.

```cpp
#include <iostream>
#include <string>

class Base {
 public:
  Base() { std::cout << "Base constructor sees: " << Name() << "\n"; }
  virtual ~Base() { std::cout << "Base destructor sees: " << Name() << "\n"; }
  virtual std::string Name() const { return "Base"; }
};

class Derived : public Base {
 public:
  Derived() : label_("Derived") {
    std::cout << "Derived constructor sees: " << Name() << "\n";
  }
  ~Derived() override { std::cout << "Derived destructor sees: " << Name() << "\n"; }
  std::string Name() const override { return label_; }

 private:
  std::string label_;
};

int main() {
  Derived d;
  return 0;
}
```

```output
Base constructor sees: Base
Derived constructor sees: Derived
Derived destructor sees: Derived
Base destructor sees: Base
```

The two inner lines use the derived version because `Derived` is the class being constructed (or destroyed) at that point; the outer two use the base version.

If the function being called is pure virtual, there is no version to fall back on, and the call is undefined behavior. In practice the program usually aborts with a "pure virtual function called" message. The rule of thumb is to avoid calling virtual functions from constructors and destructors, and to call them from ordinary member functions instead.

## Inheritance or composition?

Inheritance models an **is-a** relationship: a `TextPost` is a `Post`. **Composition** models **has-a**: one object holds another as a member. Choosing the wrong one produces code that is awkward to extend and hard to change.

Take a repost, which shows someone else's post to the reposter's followers. Should `RePost` inherit from `Post`? Ask what a `RePost` actually contains. It has no text, image, or video of its own. Everything it shows comes from the post it wraps. If it inherited from `Post` it would also inherit the post's author and like count, and it would be unclear whether they belong to the reposter or to the original. It would still need to store a pointer to the original. The inheritance would add confusion and nothing else. A `RePost` has a `Post`, so it holds a pointer to one:

```cpp
#include <iostream>
#include <string>

class Post {
 public:
  virtual ~Post() = default;
  virtual std::string Render() const = 0;
};

class TextPost : public Post {
 public:
  explicit TextPost(const std::string& body) : body_(body) {}
  std::string Render() const override { return body_; }

 private:
  std::string body_;
};

class ImagePost : public Post {
 public:
  explicit ImagePost(const std::string& url) : url_(url) {}
  std::string Render() const override { return "image " + url_; }

 private:
  std::string url_;
};

class RePost {  // not a Post: it has one
 public:
  RePost(const std::string& reposter, const Post* original)
      : reposter_(reposter), original_(original) {}
  std::string Render() const { return reposter_ + " reposted: " + original_->Render(); }

 private:
  std::string reposter_;
  const Post* original_;  // not owned
};

int main() {
  TextPost text("Hello!");
  ImagePost image("sunset.jpg");
  RePost first("carol", &text);
  RePost second("dave", &image);
  std::cout << first.Render() << "\n";
  std::cout << second.Render() << "\n";
  return 0;
}
```

```output
carol reposted: Hello!
dave reposted: image sunset.jpg
```

`RePost` does not need to know what kind of post it wraps. It calls `original_->Render()` and gets the right behavior through dynamic binding, so composition and polymorphism work together.

The test to apply is substitutability: can the derived object stand in anywhere a base object is expected, with its own independent content, without surprising the code that uses the base? A `TextPost` can sit in a feed beside every other post. A `RePost` cannot, because its content is not its own.

Reusing code is not a reason to inherit. A stack that wants a `std::vector<int>` does not want every vector operation:

```cpp
// Poor fit: a Stack is not a kind of vector, but inheriting makes it look like one.
// Callers could use insert(), erase(), and operator[] and break the stack discipline.
class Stack : public std::vector<int> {};

// Better: a Stack has a vector and exposes only what a stack allows.
class Stack {
 public:
  void Push(int value) { items_.push_back(value); }
  int Pop() {
    int top = items_.back();
    items_.pop_back();
    return top;
  }

 private:
  std::vector<int> items_;
};
```

If no real hierarchical relationship exists among the concepts in your problem, piling on inheritance and virtual functions will not improve the code. Prefer composition unless the is-a relationship is clear and you need to treat the types polymorphically. Inheritance ties the derived class to the base class in a way that is hard to undo later, while composition keeps the two classes independent.

## Recap

- A **pure virtual function** (`virtual std::string Render() const = 0;`) has no implementation in the base class. A class with one or more is **abstract** and cannot be instantiated, passed by value, or stored in a `std::vector` by value.
- A derived class must override **every** pure virtual function it inherits, or it is abstract too. Pointers and references to an abstract class are fine and are how polymorphic code uses it.
- Deleting a derived object through a base pointer is **undefined behavior** unless the base destructor is virtual. Typically only the base destructor runs, and the derived class's resources leak.
- With `virtual ~Base() = default;`, `delete` is dispatched on the dynamic type: the derived destructor runs first, then the base destructor automatically. Give every polymorphic base class a virtual destructor.
- `final` on a class forbids deriving from it. `final` on a virtual function forbids overriding it further. Use it when extension would break what the rest of the code relies on.
- During construction and destruction, virtual calls resolve to the version in the class currently being constructed or destroyed. Calling a pure virtual function that way is undefined behavior. Avoid virtual calls in constructors and destructors.
- **Inheritance** models is-a, and **composition** models has-a. Use inheritance when the derived object can stand in for the base everywhere. Use composition (a member, often a pointer or reference to a polymorphic type) when you wrap or reuse another object.
