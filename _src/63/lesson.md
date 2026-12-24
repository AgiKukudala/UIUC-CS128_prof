---
summary: Copying a derived object by value can slice off its derived part, and a derived class that owns memory must delegate its copy and assignment work to its base.
---

## Why copies need care

Last lesson you saw that a derived object is a base subobject with the derived members laid out after it, and that a base reference or pointer is a narrow window onto the whole object:

```text
ImagePost object
+----------------------+
| Post subobject       |   <-- a Post& or Post* sees this part
|   author_, likes_    |
+----------------------+
| url_                 |
+----------------------+
```

Copying is a different matter. A reference or pointer *looks at* the existing object. A copy builds a **new** one, and the type you copy into decides how much of the original survives. Two questions follow, and this lesson answers both:

- What happens when you copy a derived object into a base-type variable?
- When a derived class owns memory on the free store, how do the destructor, copy constructor, and copy assignment operator work together with the base class's versions?

## Slicing

Writing `Post plain = image;`, where `image` is an `ImagePost`, declares a `Post` and initializes it from the `Post` part of `image`. The constructor that runs is `Post`'s copy constructor. It knows how to copy the data members that `Post` declares and knows nothing about `url_`, so the URL is not copied. `plain` is an ordinary `Post`, and the `ImagePost` data does not exist in it anywhere. This is **object slicing**: copying a derived object into a base-type object keeps only the base portion.

Slicing is not a language bug. You asked for a `Post`, and you got one. The following program shows it happening in four different places, with copy functions that announce themselves:

```cpp
#include <iostream>
#include <string>
#include <vector>

class Post {
 public:
  explicit Post(const std::string& author) : author_(author) {}
  Post(const Post& other) : author_(other.author_) {
    std::cout << "  Post copy constructor\n";
  }
  Post& operator=(const Post& other) {
    author_ = other.author_;
    std::cout << "  Post copy assignment\n";
    return *this;
  }
  const std::string& GetAuthor() const { return author_; }

 private:
  std::string author_;
};

class ImagePost : public Post {
 public:
  ImagePost(const std::string& author, const std::string& url)
      : Post(author), url_(url) {}
  ImagePost(const ImagePost& other) : Post(other), url_(other.url_) {
    std::cout << "  ImagePost copy constructor\n";
  }
  const std::string& GetUrl() const { return url_; }

 private:
  std::string url_;
};

void ShowByValue(Post post) {
  std::cout << "  by value: " << post.GetAuthor() << "\n";
}

void ShowByRef(const Post& post) {
  std::cout << "  by reference: " << post.GetAuthor() << "\n";
}

int main() {
  ImagePost image("bob", "sunset.jpg");

  std::cout << "pass by value:\n";
  ShowByValue(image);

  std::cout << "pass by reference:\n";
  ShowByRef(image);

  std::cout << "push into a vector<Post>:\n";
  std::vector<Post> feed;
  feed.push_back(image);

  std::cout << "initialize a Post:\n";
  Post plain = image;

  std::cout << "assign to a Post:\n";
  Post other("zed");
  other = image;

  std::cout << std::boolalpha;
  std::cout << "Post smaller than ImagePost: "
            << (sizeof(Post) < sizeof(ImagePost)) << "\n";
  std::cout << plain.GetAuthor() << " " << feed[0].GetAuthor() << " "
            << other.GetAuthor() << "\n";
  return 0;
}
```

```output
pass by value:
  Post copy constructor
  by value: bob
pass by reference:
  by reference: bob
push into a vector<Post>:
  Post copy constructor
initialize a Post:
  Post copy constructor
assign to a Post:
  Post copy assignment
Post smaller than ImagePost: true
bob bob bob
```

`ImagePost`'s copy constructor never runs. Every copy goes through `Post`'s, because the destination is always a `Post`. The `ImagePost` argument binds to the `const Post&` parameter of those functions through an upcast, and only the base portion is read. The last lines of output make the loss concrete: a `Post` object is physically smaller than an `ImagePost`, so there is no room in it for `url_`. Passing by reference, in contrast, makes no copy at all, and the `ImagePost` stays whole.

The four cases are:

1. **Passing by value.** A parameter of type `Post` is initialized by copying the argument.
2. **Storing in a container of values.** A `std::vector<Post>` holds `Post` objects. Every push copies the argument into a `Post`, whatever its real type.
3. **Initializing a base variable.** `Post plain = image;` copies the base part.
4. **Assigning to a base variable.** `other = image;` calls `Post`'s assignment operator with the base part of `image`. The URL is not assigned anywhere, because `other` has no place to put it.

!!! warning "Common mistake: slicing happens silently"
    The compiler does not warn about slicing, because the code does exactly what it says: it builds a `Post` from something that is a `Post`. You have to notice it yourself. Take parameters by `const Post&` rather than `Post`. For a collection that must hold different kinds of posts, store pointers to objects that live elsewhere (for example `std::vector<const Post*>`) rather than `Post` values. Copying by value is right only when you really want the base part and nothing else.

## What the compiler generates

If a derived class declares no destructor, copy constructor, or copy assignment operator, the compiler writes all three. The generated versions do the sensible thing in both portions of the object:

- The generated copy constructor calls the base class's copy constructor, then copies each derived data member.
- The generated copy assignment calls the base class's assignment operator, then assigns each derived data member.
- The generated destructor destroys the derived data members, and then the base destructor runs.

You can watch this happen with a `TextPost` that declares none of the three, derived from a `Post` whose copy functions print:

```cpp
#include <iostream>
#include <string>

class Post {
 public:
  explicit Post(const std::string& author) : author_(author) {
    std::cout << "Post(" << author_ << ")\n";
  }
  Post(const Post& rhs) : author_(rhs.author_) {
    std::cout << "Post copy of " << author_ << "\n";
  }
  Post& operator=(const Post& rhs) {
    author_ = rhs.author_;
    std::cout << "Post assign from " << author_ << "\n";
    return *this;
  }
  ~Post() { std::cout << "~Post(" << author_ << ")\n"; }

 private:
  std::string author_;
};

// No destructor, copy constructor, or copy assignment written here.
class TextPost : public Post {
 public:
  TextPost(const std::string& author, const std::string& body)
      : Post(author), body_(body) {}
  const std::string& GetBody() const { return body_; }

 private:
  std::string body_;
};

int main() {
  TextPost a("alice", "first");
  TextPost b("bob", "second");
  std::cout << "-- copy construct\n";
  TextPost c = a;
  std::cout << "-- assign\n";
  b = a;
  std::cout << "-- result: " << b.GetBody() << " " << c.GetBody() << "\n";
  std::cout << "-- end\n";
  return 0;
}
```

```output
Post(alice)
Post(bob)
-- copy construct
Post copy of alice
-- assign
Post assign from alice
-- result: first first
-- end
~Post(alice)
~Post(alice)
~Post(alice)
```

`TextPost` has no copy code of its own, yet copying and assigning it ran `Post`'s copy functions, and the body was copied too. At the end, each `TextPost` destructor ran and then `Post`'s destructor ran (by then all three authors read `alice`). When every data member of the derived class is a value type that copies itself correctly, such as `int`, `std::string`, and `std::vector`, **you write none of the three**, even if the base class owns memory and has its own versions.

## When the defaults are wrong

The generated functions copy pointers as pointers. If the derived class owns memory on the free store through a raw pointer, the copy shares that memory with the original:

```cpp
class Album : public Post {
 public:
  Album(const std::string& author, int count)
      : Post(author), ratings_(new int[count]()) {}
  ~Album() { delete[] ratings_; }

 private:
  int* ratings_;   // owns a free-store array
};

// Album a("alice", 3);
// Album b = a;   // generated copy: b.ratings_ and a.ratings_ hold the same address
```

Both objects now point to one array. When `b` goes out of scope it deletes the array, and then `a` deletes it again. That is a double free. Under AddressSanitizer the report looks like this (the addresses vary); without a sanitizer the program may crash with a different message or keep running on corrupted memory:

```text
ERROR: AddressSanitizer: attempting double-free on 0x602000000950 in thread T0
```

This is the shallow-copy problem from the Rule of Three, and it can appear independently in the base class and in the derived class. Whichever class owns free-store data needs its own destructor, copy constructor, and copy assignment operator, all three together. A base class that owns memory writes its own set. A derived class that adds *another* owned resource writes its own set as well, and then has to connect it to the base's set.

## Rule of Three for derived classes

There is one difference from a stand-alone class, and it is the whole subject of this section. **As soon as you write your own copy constructor or copy assignment operator, the compiler stops delegating to the base class for you.** The base portion is not copied unless you copy it yourself. The three functions delegate in three different ways:

| Function | Who calls the base version | What your derived code does |
| --- | --- | --- |
| Destructor | The compiler, automatically, after your body finishes | Deletes only the derived class's own resources |
| Copy constructor | You, by naming `Base(rhs)` in the initializer list | Deep-copies the derived class's own resources |
| Copy assignment | You, by writing `Base::operator=(rhs)` in the body | Replaces the derived class's own resources with copies |

### Destructor

Write the destructor as if the base class did not exist. It deletes what the derived class allocated. When its body ends, the compiler runs the base destructor, so the base's memory is released with no call from you. This is the derived-first, base-second order from the last lesson.

### Copy constructor

The initializer list names the base class's copy constructor, `Post(rhs)`, and then initializes the derived members with deep copies:

```cpp
ImagePost(const ImagePost& rhs)
    : Post(rhs), url_(new std::string(*rhs.url_)) {}
```

`rhs` is an `ImagePost`, but `Post`'s copy constructor takes a `const Post&`, and the upcast you learned last lesson makes it fit. Nothing is lost here: the base constructor copies the base portion, and the entries after it in the list copy the derived members. The base portion is built first, as always.

### Copy assignment

Assignment is the one you must write out by hand. Call the base class's `operator=` by its qualified name, then deal with the derived members:

```cpp
ImagePost& operator=(const ImagePost& rhs) {
  if (this != &rhs) {
    Post::operator=(rhs);   // assign the base portion
    *url_ = *rhs.url_;      // assign the derived portion
  }
  return *this;
}
```

The `Post::` prefix is required. A bare `operator=(rhs)` inside `ImagePost::operator=` would find `ImagePost`'s own function and call itself forever. The self-assignment check comes first so that `x = x` does not release or overwrite data before it is read.

### All three together

This program gives both `Post` and `ImagePost` an owned `std::string` on the free store (standing in for any resource), and every special function prints a line so that you can see the order:

```cpp
#include <iostream>
#include <string>

class Post {
 public:
  explicit Post(const std::string& author) : author_(new std::string(author)) {
    std::cout << "  Post(" << *author_ << ")\n";
  }
  Post(const Post& rhs) : author_(new std::string(*rhs.author_)) {
    std::cout << "  Post copy of " << *author_ << "\n";
  }
  Post& operator=(const Post& rhs) {
    std::cout << "  Post assign\n";
    if (this != &rhs) {
      *author_ = *rhs.author_;
    }
    return *this;
  }
  ~Post() {
    std::cout << "  ~Post(" << *author_ << ")\n";
    delete author_;
  }
  const std::string& GetAuthor() const { return *author_; }

 private:
  std::string* author_;
};

class ImagePost : public Post {
 public:
  ImagePost(const std::string& author, const std::string& url)
      : Post(author), url_(new std::string(url)) {
    std::cout << "  ImagePost(" << *url_ << ")\n";
  }
  ImagePost(const ImagePost& rhs)
      : Post(rhs), url_(new std::string(*rhs.url_)) {
    std::cout << "  ImagePost copy of " << *url_ << "\n";
  }
  ImagePost& operator=(const ImagePost& rhs) {
    std::cout << "  ImagePost assign\n";
    if (this != &rhs) {
      Post::operator=(rhs);
      *url_ = *rhs.url_;
    }
    return *this;
  }
  ~ImagePost() {
    std::cout << "  ~ImagePost(" << *url_ << ")\n";
    delete url_;
  }
  const std::string& GetUrl() const { return *url_; }

 private:
  std::string* url_;
};

int main() {
  std::cout << "create a and b:\n";
  ImagePost a("alice", "cat.jpg");
  ImagePost b("bob", "dog.jpg");

  std::cout << "copy construct c from a:\n";
  ImagePost c = a;

  std::cout << "assign a to b:\n";
  b = a;
  std::cout << "  b is now " << b.GetAuthor() << " " << b.GetUrl() << "\n";

  std::cout << "end of main:\n";
  return 0;
}
```

```output
create a and b:
  Post(alice)
  ImagePost(cat.jpg)
  Post(bob)
  ImagePost(dog.jpg)
copy construct c from a:
  Post copy of alice
  ImagePost copy of cat.jpg
assign a to b:
  ImagePost assign
  Post assign
  b is now alice cat.jpg
end of main:
  ~ImagePost(cat.jpg)
  ~Post(alice)
  ~ImagePost(cat.jpg)
  ~Post(alice)
  ~ImagePost(cat.jpg)
  ~Post(alice)
```

Read the output against the table:

- **Construction.** `Post(alice)` appears before `ImagePost(cat.jpg)`, because the base is built first.
- **Copy construction.** `Post copy of alice` comes before `ImagePost copy of cat.jpg`, because the initializer list ran `Post(rhs)` before the derived member.
- **Assignment.** `ImagePost assign` prints first, since that function is entered first, and then `Post assign` prints from the explicit `Post::operator=(rhs)` call. `b` ends up with both its author and its URL replaced.
- **Destruction.** Each object prints its `ImagePost` line, then its `Post` line, for `c`, `b`, and `a` in reverse order of declaration. No code in `ImagePost`'s destructor calls `~Post`.

## Skipping the delegation

Leaving out either call is a silent bug. The code compiles, and the base portion is simply wrong. Here the base has a default constructor, and the two derived classes differ only in whether they delegate:

```cpp
#include <iostream>
#include <string>

class Base {
 public:
  Base() : tag_("default") {}
  explicit Base(const std::string& tag) : tag_(tag) {}
  const std::string& GetTag() const { return tag_; }

 private:
  std::string tag_;
};

class Careful : public Base {
 public:
  Careful(const std::string& tag, int n) : Base(tag), n_(n) {}
  Careful(const Careful& rhs) : Base(rhs), n_(rhs.n_) {}
  Careful& operator=(const Careful& rhs) {
    if (this != &rhs) {
      Base::operator=(rhs);
      n_ = rhs.n_;
    }
    return *this;
  }
  int GetN() const { return n_; }

 private:
  int n_;
};

class Forgetful : public Base {
 public:
  Forgetful(const std::string& tag, int n) : Base(tag), n_(n) {}
  Forgetful(const Forgetful& rhs) : n_(rhs.n_) {}
  Forgetful& operator=(const Forgetful& rhs) {
    if (this != &rhs) {
      n_ = rhs.n_;
    }
    return *this;
  }
  int GetN() const { return n_; }

 private:
  int n_;
};

int main() {
  Careful good("alpha", 1);
  Careful good_copy = good;
  Forgetful bad("beta", 2);
  Forgetful bad_copy = bad;
  std::cout << "careful copy:   " << good_copy.GetTag() << " " << good_copy.GetN() << "\n";
  std::cout << "forgetful copy: " << bad_copy.GetTag() << " " << bad_copy.GetN() << "\n";

  Careful good_target("old", 0);
  good_target = good;
  Forgetful bad_target("old", 0);
  bad_target = bad;
  std::cout << "careful assign:   " << good_target.GetTag() << " " << good_target.GetN() << "\n";
  std::cout << "forgetful assign: " << bad_target.GetTag() << " " << bad_target.GetN() << "\n";
  return 0;
}
```

```output
careful copy:   alpha 1
forgetful copy: default 2
careful assign:   alpha 1
forgetful assign: old 2
```

`Forgetful`'s copy constructor did not name the base, so the base portion was built with `Base()` and its tag is `default`. Its assignment never touched the base portion, so the tag stayed `old`. In both cases the derived part (`n_`) was copied correctly, which is what makes the bug easy to miss. If the base has no default constructor, the omitted `Base(rhs)` becomes a compile error instead, which is the better outcome.

!!! tip "Both halves, every time"
    Whenever you write a derived copy constructor or copy assignment operator, the first thing in it is the base delegation: `Base(rhs)` in the initializer list, or `Base::operator=(rhs);` in the body. Then handle the derived class's own members.

## Putting it together

Slicing and the Rule of Three answer the same question: what happens to each portion of a derived object when it is passed, stored, or copied? A reference or pointer keeps the whole object. A copy into a base object keeps only the base portion. A copy into a derived object keeps everything, provided each class looks after its own portion and the derived class's code delegates to the base. The next lesson picks up the other side of the base-reference story: what happens when the base and derived classes define functions with the same name.

## Recap

- Copying a derived object into a base-type object is **slicing**: only the base portion is copied, and the derived data is gone. It happens when you pass by value, store in a `std::vector<Base>`, initialize a base variable, or assign to one.
- Slicing is silent. Pass `const Base&` and store pointers to objects owned elsewhere to keep the full object.
- If the derived class declares none of the three copy-control functions, the compiler generates them, and they call the base class's versions. That is correct when all derived members are value types.
- A derived class that owns free-store memory through a raw pointer needs its own destructor, copy constructor, and copy assignment operator together. Otherwise copies share one allocation and delete it twice.
- The destructor deletes only the derived class's own resources. The compiler calls the base destructor afterward.
- The copy constructor delegates through the initializer list: `Base(rhs)`. If you omit it, the base portion is default-constructed.
- The copy assignment operator delegates with an explicit call: `Base::operator=(rhs);`. If you omit it, the base portion is not assigned. The `Base::` prefix prevents infinite recursion.
- Guard against self-assignment, and keep the base delegation inside the guard.
