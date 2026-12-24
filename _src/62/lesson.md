---
summary: Inheritance lets a derived class reuse and extend a base class. You will write one, control access to inherited members, forward constructor arguments, and use a derived object through its base.
---

## Why inheritance matters

Picture a social platform with text posts and image posts. Every post has an author, a posting time, and a like count. A text post adds a body. An image post adds an image URL. If you write each as a standalone class, the shared parts get written twice:

```text
TextPost                    ImagePost
--------                    ---------
author_                     author_
time_posted_                time_posted_
likes_                      likes_
GetAuthor()                 GetAuthor()
GetTimePosted()             GetTimePosted()
Like()                      Like()
body_                       image_url_
GetBody()                   GetImageUrl()
```

Everything above `body_` and `image_url_` is identical. When the platform adds a share count, you edit every class. When you fix a bug in `Like()`, you fix it in every class, and if you miss one, two kinds of post behave differently for no reason. Each new kind of post, such as a video or a poll, adds another copy.

You could avoid the copies with one giant `Post` class that holds every field (`body_`, `image_url_`, `video_url_`, ...). That trades duplication for nonsense: a text post carries an empty URL, and `text_post.GetImageUrl()` compiles and returns an empty string even though a text post has no image.

**Inheritance** is the third option. You write the shared members once in a general class and let specialized classes build on it, adding only what is different about them.

## The is-a relationship

The class that holds the shared members is the **base class**. A class that builds on it is a **derived class**. Here `Post` is the base, and `TextPost` and `ImagePost` are derived:

```text
          Post
 (author, time posted, likes)
        /            \
   TextPost        ImagePost
    (body)        (image URL)
```

Other languages say parent and child, or superclass and subclass. This course says base and derived, and so does C++.

Inheritance models an **is-a relationship**: a `TextPost` *is a* `Post`. Anything true of every post is true of a text post, and the text post then adds its own details. Use this sentence as a test. "A `TextPost` is a `Post`" is sensible, so inheritance fits. "A `Post` is an author" is not sensible. A post *has an* author, and that relationship, called **composition**, is expressed by storing the author as a data member. A `Car` has an `Engine`; it is not an engine.

## Writing a derived class

A derived class names its base after a colon:

```cpp
#include <iostream>
#include <string>

class Post {
 public:
  Post(const std::string& author, const std::string& time_posted)
      : author_(author), time_posted_(time_posted) {}
  const std::string& GetAuthor() const { return author_; }
  const std::string& GetTimePosted() const { return time_posted_; }
  int GetLikes() const { return likes_; }
  void Like() { ++likes_; }

 private:
  std::string author_;
  std::string time_posted_;
  int likes_ = 0;
};

class TextPost : public Post {
 public:
  TextPost(const std::string& author, const std::string& time_posted,
           const std::string& body)
      : Post(author, time_posted), body_(body) {}
  const std::string& GetBody() const { return body_; }

 private:
  std::string body_;
};

int main() {
  TextPost post("alice", "09:00", "Hello, world!");
  post.Like();
  post.Like();
  std::cout << post.GetAuthor() << " (" << post.GetLikes()
            << " likes): " << post.GetBody() << "\n";
  return 0;
}
```

```output
alice (2 likes): Hello, world!
```

`class TextPost : public Post` declares that `TextPost` inherits publicly from `Post`. `TextPost` never declares `GetAuthor` or `Like`, yet `post.GetAuthor()` and `post.Like()` work, because every public member of `Post` is part of `TextPost`'s interface. Calling an inherited function looks exactly like calling one the class declared itself.

A `TextPost` object contains a complete `Post` inside it, called the **base subobject**, with the derived members laid out after it:

```text
TextPost object
+--------------------------------+
|  Post subobject                |
|    author_      "alice"        |
|    time_posted_ "09:00"        |
|    likes_       2              |
+--------------------------------+
|  body_          "Hello, world!"|
+--------------------------------+
```

!!! warning "Common mistake: leaving out `public`"
    For a `class`, inheritance is **private** unless you say otherwise, so `class TextPost : Post` compiles but hides everything `Post` offers from outside code:

    ```cpp bad
    class TextPost : Post {   // missing "public"
     public:
      TextPost() : Post("alice", "09:00") {}
    };

    int main() {
      TextPost post;
      post.Like();                 // error: 'Like' is a private member
      Post& base_view = post;      // error: cannot cast to its private base class
      return 0;
    }
    ```

    Public inheritance is the only kind this course uses. Always write `: public Base`.

### What a derived class does not get

Constructors, the destructor, and assignment operators are not inherited. Each class has its own, because only that class knows what its own members need. `TextPost` cannot be built from just an author and a time, because that would leave `body_` unset. This is why `TextPost` defines a constructor of its own, and the section on construction below shows how it passes work down to `Post`.

Private data members are inherited in the sense that they exist inside the object, but the derived class cannot name them:

```cpp bad
class Shouty : public Post {
 public:
  Shouty() : Post("alice", "09:00") {}
  void GoViral() { likes_ = 1000; }   // error: 'likes_' is a private member of 'Post'
};
```

That is deliberate. `Post` keeps its own data consistent through its own interface, and a derived class is a client of that interface like any other. If `Post` later changes how it stores likes, `TextPost` does not break.

## Access: public, protected, private

There is a third access level between public and private. A **protected** member is accessible inside the class itself and inside any class derived from it, but not to outside code.

| Declared as | The class itself | A derived class | Outside code |
| --- | --- | --- | --- |
| `public` | yes | yes | yes |
| `protected` | yes | yes | no |
| `private` | yes | no | no |

Suppose a promoted post starts with a boost of likes. `Post` can offer a protected function that derived classes may call but the rest of the program may not:

```cpp
#include <iostream>
#include <string>

class Post {
 public:
  explicit Post(const std::string& author) : author_(author) {}
  const std::string& GetAuthor() const { return author_; }
  int GetLikes() const { return likes_; }

 protected:
  void SetLikes(int likes) { likes_ = likes < 0 ? 0 : likes; }

 private:
  std::string author_;
  int likes_ = 0;
};

class PromotedPost : public Post {
 public:
  PromotedPost(const std::string& author, int boost) : Post(author) {
    SetLikes(boost);
  }
};

int main() {
  PromotedPost promo("alice", 50);
  PromotedPost broken("bob", -3);
  std::cout << promo.GetLikes() << " " << broken.GetLikes() << "\n";
  return 0;
}
```

```output
50 0
```

`PromotedPost` calls `SetLikes` as if it were its own, and `Post` still enforces that likes never go negative. Code in `main` cannot call `promo.SetLikes(5)`; the compiler rejects it.

!!! tip "Keep data private, share through protected functions"
    Making a *data member* protected is tempting and usually a mistake. Every derived class can then read and write it directly, so a change to how `Post` stores likes breaks every derived class, and any of them can violate `Post`'s rules (for example, by writing `likes_ = -5`). A protected function, like `SetLikes` above, gives derived classes the access they need while `Post` stays in charge of its own data. Use protected sparingly.

## Adding and redefining functions

A derived class can add functions that use what it inherited, through the base's public (or protected) interface. It can also **redefine** an inherited function by declaring one with the same name. When you call that name on a derived object, the derived version is found first. The base version is still reachable by writing the base's name and `::` in front:

```cpp
#include <iostream>
#include <string>

class Post {
 public:
  explicit Post(const std::string& author) : author_(author) {}
  void Like() { ++likes_; }
  std::string Summary() const {
    return author_ + " (" + std::to_string(likes_) + " likes)";
  }

 private:
  std::string author_;
  int likes_ = 0;
};

class TextPost : public Post {
 public:
  TextPost(const std::string& author, const std::string& body)
      : Post(author), body_(body) {}
  std::string Summary() const { return Post::Summary() + ": " + body_; }

 private:
  std::string body_;
};

int main() {
  TextPost post("alice", "Hello, world!");
  post.Like();
  std::cout << post.Summary() << "\n";
  std::cout << post.Post::Summary() << "\n";
  return 0;
}
```

```output
alice (1 likes): Hello, world!
alice (1 likes)
```

`TextPost::Summary` builds on the base version instead of copying its logic: it calls `Post::Summary()` and appends the body. Without the `Post::` prefix, the call would be to `TextPost::Summary` itself, which would recurse forever. From outside, `post.Post::Summary()` reaches the hidden base version directly.

A redefined name **hides** every base function with that name, including overloads with different parameters. If `TextPost` declared `Summary(int max_length)`, then `post.Summary()` would no longer compile unless you also redeclared the no-argument version. A function called through a base reference or pointer is chosen by the reference's type, not the object's real type, so `Post& ref = post; ref.Summary()` would run `Post`'s version. Changing that is the subject of the next two lessons.

## Construction and destruction

A `TextPost` contains a `Post`, so the `Post` portion must exist before `TextPost` can build anything on it. Construction therefore runs **base first, then derived**. Destruction mirrors it exactly: **derived first, then base**.

You choose how the base portion is built by naming the base in the **member initializer list**, the same place you initialize data members. In the first program, `Post(author, time_posted)` in `TextPost`'s initializer list passes arguments up to `Post`'s constructor. If you leave the base out of the list, the compiler runs the base's default constructor.

!!! warning "Common mistake: a base with no default constructor"
    If every `Post` constructor requires arguments, a derived constructor that does not forward them cannot compile, because the compiler has no way to build the `Post` subobject:

    ```cpp bad
    class TextPost : public Post {
     public:
      TextPost(const std::string& body) : body_(body) {}
      // error: constructor for 'TextPost' must explicitly initialize the
      // base class 'Post' which does not have a default constructor
     private:
      std::string body_;
    };
    ```

To see the full order, give each class a constructor and destructor that print, and add a data member that announces itself too:

```cpp
#include <iostream>

class Stamp {
 public:
  Stamp() { std::cout << "Stamp()\n"; }
  ~Stamp() { std::cout << "~Stamp()\n"; }
};

class Post {
 public:
  Post() { std::cout << "Post()\n"; }
  ~Post() { std::cout << "~Post()\n"; }
};

class TextPost : public Post {
 public:
  TextPost() { std::cout << "TextPost()\n"; }
  ~TextPost() { std::cout << "~TextPost()\n"; }

 private:
  Stamp stamp_;
};

int main() {
  std::cout << "enter scope\n";
  {
    TextPost post;
    std::cout << "in scope\n";
  }
  std::cout << "left scope\n";
  return 0;
}
```

```output
enter scope
Post()
Stamp()
TextPost()
in scope
~TextPost()
~Stamp()
~Post()
left scope
```

Construction runs the base constructor, then constructs the derived class's data members in the order they are declared, then runs the derived constructor's body. Destruction runs the same steps in reverse: the derived destructor's body, then the data members, then the base destructor. You never call the base destructor yourself; the compiler adds that call after your destructor body.

Base-first matters because the derived constructor body may call inherited functions, such as `Like()`, and those must find an initialized `likes_`.

The rule holds at any depth, and each constructor names only its **direct** base:

```cpp
#include <iostream>
#include <string>

class Post {
 public:
  explicit Post(const std::string& author) {
    std::cout << "Post(" << author << ")\n";
  }
};

class ImagePost : public Post {
 public:
  ImagePost(const std::string& author, const std::string& url) : Post(author) {
    std::cout << "ImagePost(" << url << ")\n";
  }
};

class BannerPost : public ImagePost {
 public:
  BannerPost(const std::string& author, const std::string& url, int width)
      : ImagePost(author, url) {
    std::cout << "BannerPost(" << width << ")\n";
  }
};

int main() {
  BannerPost banner("alice", "sunset.jpg", 800);
  return 0;
}
```

```output
Post(alice)
ImagePost(sunset.jpg)
BannerPost(800)
```

`BannerPost` passes its arguments to `ImagePost`, which passes the author on to `Post`. `BannerPost` cannot skip a level and name `Post` directly. Destruction would print the three names in the opposite order.

Data members of the derived class are initialized in the order they are *declared*, not the order you list them in the initializer list, and always after the base subobject is complete.

## Upcasting and the base interface

Because a `TextPost` is a `Post`, you can use it wherever a `Post` is expected. Binding a base reference or pointer to a derived object is called **upcasting**, and it needs no special syntax:

```cpp
#include <iostream>
#include <string>

class Post {
 public:
  explicit Post(const std::string& author) : author_(author) {}
  const std::string& GetAuthor() const { return author_; }
  int GetLikes() const { return likes_; }
  void Like() { ++likes_; }

 private:
  std::string author_;
  int likes_ = 0;
};

class TextPost : public Post {
 public:
  TextPost(const std::string& author, const std::string& body)
      : Post(author), body_(body) {}
  const std::string& GetBody() const { return body_; }

 private:
  std::string body_;
};

class ImagePost : public Post {
 public:
  ImagePost(const std::string& author, const std::string& url)
      : Post(author), url_(url) {}
  const std::string& GetUrl() const { return url_; }

 private:
  std::string url_;
};

void PrintLikes(const Post& post) {
  std::cout << post.GetAuthor() << ": " << post.GetLikes() << " likes\n";
}

int main() {
  TextPost text("alice", "Hello");
  ImagePost image("bob", "sunset.jpg");
  text.Like();
  image.Like();
  image.Like();

  PrintLikes(text);
  PrintLikes(image);

  Post& view = image;
  Post* ptr = &text;
  std::cout << view.GetAuthor() << " " << ptr->GetAuthor() << "\n";
  return 0;
}
```

```output
alice: 1 likes
bob: 2 likes
bob alice
```

`PrintLikes` takes a `const Post&`, so it accepts a `TextPost`, an `ImagePost`, and any post type you add later, without change. Through the reference it sees only what `Post` declares: the compiler decides which members you may use from the type of the reference. The object itself is untouched. An upcast narrows the *view*, not the object:

```text
ImagePost object                    Post& view = image;
+----------------------+
| Post subobject       |  <------   view sees only this part
|   author_, likes_    |
+----------------------+
| url_                 |            still there, not reachable through view
+----------------------+
```

```cpp bad
Post& view = image;
view.GetUrl();                    // error: no member named 'GetUrl' in 'Post'

Post& base_ref = text;
TextPost& again = base_ref;       // error: a Post is not necessarily a TextPost
```

The conversion only goes up. Every `TextPost` is a `Post`, but a `Post&` might refer to an `ImagePost`, so the compiler refuses to go back down on its own.

!!! danger "Do not delete a derived object through a base pointer"
    Keep base pointers and references as views of objects that live elsewhere, such as local variables, as in the program above. Calling `delete` on a derived object through a `Post*` is undefined behavior with the classes in this lesson, because the base pointer does not know the object's real type. The next lessons explain why and how to make it safe.

### Two benefits, one mechanism

Public inheritance gives you two separate things. **Implementation inheritance** means the derived class reuses the base's code: `TextPost` got `Like()` without writing it, and a fix to `Like()` reaches every derived class. **Interface inheritance** means code written against the base works with every derived class: `PrintLikes` knows only about `Post`. The first saves you from duplicating code, and the second lets other code ignore which kind of post it was handed.

## Recap

- **Inheritance** puts shared members in a **base class** and lets **derived classes** add to them, so shared code is written once.
- Use inheritance for an **is-a** relationship (`TextPost` is a `Post`). Use a data member for **has-a**.
- Write `class Derived : public Base`. Without `public`, a `class` inherits privately and breaks the is-a relationship.
- A derived object contains a complete **base subobject** plus the derived members.
- Constructors, destructors, and assignment operators are not inherited. Private base members exist in the object but are not accessible to derived code.
- `public` is open to everyone, `protected` to the class and its derived classes, `private` to the class alone. Prefer private data with protected functions over protected data.
- A derived class can add functions and redefine inherited ones. `Base::Function()` calls the base version.
- Construction runs base, then derived data members in declaration order, then the derived body. Destruction runs in exactly the reverse order.
- Forward arguments to the base in the initializer list. If the base is omitted, its default constructor runs. A constructor names only its direct base.
- A derived object converts implicitly to a base reference or pointer (**upcasting**). Through it you see only the base's members, and nothing about the object changes.
- Do not `delete` a derived object through a base pointer yet.
