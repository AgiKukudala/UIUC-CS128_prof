---
summary: A design pattern is a named arrangement of classes for a recurring problem. This lesson covers strategy, factory, observer and mediator, and when a plain function is enough.
---

## Why this matters

A parking garage program charges by the started hour. Then the owner wants a flat price on weekends. Then the first hour free. Each change lands in the same function, which grows another `else if`, and two other places that copied the fee rule have to be found and edited too. The code is not wrong, but every new requirement makes it harder to change safely.

Programs that grow keep hitting a small number of problems like this one: one job that can be done several ways, an object whose class depends on data, a change that many other objects must hear about, a crowd of objects that all need to coordinate. Over decades, programmers noticed that the same few arrangements of classes solved these problems, and they gave the arrangements names. Knowing the names lets you recognize the problem on sight, write the solution without reinventing it, and explain your design to someone else in one word.

This lesson covers four of those arrangements: strategy, factory, observer and mediator. A fifth, the iterator, you have already built.

## What a design pattern is

An **object-oriented design pattern** is a named arrangement of classes for a recurring problem. It says which classes exist, what each one is responsible for, and who calls whom. In the micro-patterns lesson you met the same idea at the scale of a loop: a pattern has a **name**, a **problem**, a **solution** and **consequences**. Here the solution is not a loop shape but a set of cooperating classes.

| Pattern | The problem | The arrangement |
| --- | --- | --- |
| Strategy | One job can be done several ways, and the way must be chosen or changed while the program runs | An abstract base class for the job, one derived class per way, and a context object that holds one |
| Factory | Code needs a new object, but which class to create depends on data | A function that picks the class and returns the new object through its base type |
| Observer | When one object changes, a varying set of others must find out | A subject that keeps a list of observers and calls each one |
| Mediator | Several objects must coordinate, and links between every pair would tangle | A middle object that all of them talk to, which holds the rules |
| Iterator | Visit every element of a collection without knowing how it is stored | An object that remembers a position and can step forward |

A pattern is a blueprint, not code to paste. Two programmers can implement observer with different data structures and different names, and both have written observer. A class does not become a strategy by being called `Strategy`; it is one if it plays that role.

Strategy, factory, observer and mediator all depend on a feature you already know: calling a virtual function through a base pointer or reference, so that the object's own version runs. Every base class in this lesson therefore has a **virtual destructor**, and every function that overrides a virtual one is marked `override`.

## Strategy

Back to the garage. The varying part is how a fee is computed from the length of a stay. The **strategy** pattern pulls that part out into its own class hierarchy and lets the rest of the program hold one of them without caring which. The pieces have names: the interchangeable piece is the **strategy** (`FeePolicy` and the classes derived from it), and the object that uses one is the **context** (`Garage`).

Without the pattern, the context decides for itself, and every new rule edits it:

```cpp
int Garage::Charge(int minutes) const {
  if (rule_ == "hourly") {
    return (minutes + 59) / 60 * 4;
  } else if (rule_ == "flat") {
    return 10;
  }
  return 0;   // and another branch for every new rule
}
```

With the pattern, each rule is a class, and the garage only knows the base class:

```cpp
#include <iostream>
#include <memory>
#include <utility>

class FeePolicy {
 public:
  virtual ~FeePolicy() = default;
  virtual int Fee(int minutes) const = 0;
};

class HourlyFee : public FeePolicy {
 public:
  int Fee(int minutes) const override { return (minutes + 59) / 60 * 4; }
};

class FlatFee : public FeePolicy {
 public:
  int Fee(int /*minutes*/) const override { return 10; }
};

class FirstHourFree : public FeePolicy {
 public:
  int Fee(int minutes) const override {
    if (minutes <= 60) {
      return 0;
    }
    return (minutes - 60 + 59) / 60 * 4;
  }
};

class Garage {
 public:
  explicit Garage(std::unique_ptr<FeePolicy> policy)
      : policy_(std::move(policy)) {}
  void SetPolicy(std::unique_ptr<FeePolicy> policy) {
    policy_ = std::move(policy);
  }
  int Charge(int minutes) const { return policy_->Fee(minutes); }

 private:
  std::unique_ptr<FeePolicy> policy_;
};

int main() {
  Garage garage(std::make_unique<HourlyFee>());
  std::cout << garage.Charge(150) << "\n";
  garage.SetPolicy(std::make_unique<FlatFee>());
  std::cout << garage.Charge(150) << "\n";
  garage.SetPolicy(std::make_unique<FirstHourFree>());
  std::cout << garage.Charge(150) << "\n";
  return 0;
}
```

```output
12
10
8
```

A stay of 150 minutes is three started hours, so `HourlyFee` charges 3 × 4 = 12. `FlatFee` ignores the length and charges 10. `FirstHourFree` skips the first 60 minutes, leaving 90, which is two started hours, so 2 × 4 = 8. `Garage::Charge` never changed between the three lines: it calls `Fee` through a `FeePolicy` pointer, and dynamic binding runs whichever version the current object has. A new rule is a new derived class and no edit to `Garage`.

`std::unique_ptr` and `std::make_unique` come from the smart pointers lesson: the pointer owns the object it points to and deletes it when the pointer is destroyed or reassigned. That is why `SetPolicy` can simply assign. The virtual destructor matters here, because the `unique_ptr<FeePolicy>` deletes through a `FeePolicy*`.

### Who owns the strategy?

The garage above **owns** its strategy. The other option is to **borrow** it, holding a reference or pointer to a strategy that lives somewhere else. Borrowing is fine only when the strategy outlives the context, and one slip is easy to make:

```cpp
class Meter {
 public:
  explicit Meter(const FeePolicy& policy) : policy_(policy) {}
  int Read(int minutes) const { return policy_.Fee(minutes); }

 private:
  const FeePolicy& policy_;   // borrows; does not own
};

Meter meter(HourlyFee{});     // the temporary HourlyFee is destroyed at the semicolon
meter.Read(150);              // undefined behavior: policy_ refers to a destroyed object
```

A temporary lives until the end of the statement that created it. Binding it to a reference parameter does not extend that, and neither does storing the reference in a member. If the context must keep the strategy, either own it or make sure a named object outlives the context.

## Factory

Somewhere a program has to name a concrete class, because `new` and `std::make_unique` need one. The **factory** pattern says to do that in one place. A **factory function** takes the information that decides the class (a name read from a file, a menu choice) and returns the new object through its base type. Everyone else works with the base type and never writes a concrete class name.

```cpp
#include <iostream>
#include <memory>
#include <stdexcept>
#include <string>
#include <vector>

class Formatter {
 public:
  virtual ~Formatter() = default;
  virtual std::string Line(const std::string& name, int score) const = 0;
};

class PlainFormatter : public Formatter {
 public:
  std::string Line(const std::string& name, int score) const override {
    return name + ": " + std::to_string(score);
  }
};

class CsvFormatter : public Formatter {
 public:
  std::string Line(const std::string& name, int score) const override {
    return name + "," + std::to_string(score);
  }
};

std::unique_ptr<Formatter> MakeFormatter(const std::string& kind) {
  if (kind == "plain") {
    return std::make_unique<PlainFormatter>();
  }
  if (kind == "csv") {
    return std::make_unique<CsvFormatter>();
  }
  throw std::invalid_argument("unknown format: " + kind);
}

int main() {
  std::vector<std::string> kinds = {"plain", "csv", "xml"};
  for (const std::string& kind : kinds) {
    try {
      std::unique_ptr<Formatter> formatter = MakeFormatter(kind);
      std::cout << formatter->Line("Ada", 90) << "\n";
    } catch (const std::invalid_argument& e) {
      std::cout << e.what() << "\n";
    }
  }
  return 0;
}
```

```output
Ada: 90
Ada,90
unknown format: xml
```

`main` asks for a format by name and uses the result as a `Formatter`. It never mentions `PlainFormatter` or `CsvFormatter`, so adding an `XmlFormatter` means writing that class and one more `if` in `MakeFormatter`, and nothing else changes. The factory also owns the decision about bad input: here it throws, and returning `nullptr` is the other common choice. Whichever you pick, document it, because the caller must handle it.

The factory returns a `std::unique_ptr` so that ownership is clear from the type. A factory that returns a raw pointer from `new` hands the caller a duty to `delete` that nothing enforces, and it is a leak waiting to happen.

!!! warning "Common mistake: a base class without a virtual destructor"
    A factory returns a `unique_ptr<Formatter>`, which will delete a derived object through a `Formatter*`. If `~Formatter` is not virtual, that is undefined behavior: typically the derived destructor is skipped, so anything the derived object owns is never released. Every base class in this lesson starts with `virtual ~Name() = default;` for this reason.

Factory and strategy often work as a pair. A config file says `"flat"`, a factory turns the text into a `FlatFee`, and the garage uses it as its strategy. The factory decides **which** object to create; the strategy pattern decides **how** the program uses it. Textbooks list relatives of this pattern (a factory method is a virtual function whose override chooses what to build, and an abstract factory builds a whole family of related objects), but they all share the move shown here: the caller asks for something, and the code that creates it picks the class.

## Observer

A price feed receives new prices. A display wants to show each one, an alarm wants to ring when the price passes a limit, and next month someone will want a logger. The feed should not contain code for each of them, and it should not need to be edited when a new listener appears.

In the **observer** pattern the object that changes is the **subject** and the objects that care are its **observers**. The subject knows only an abstract observer interface and a list of pointers to the observers that **subscribed**. When something happens, it walks the list and calls each one.

```cpp
#include <algorithm>
#include <iostream>
#include <vector>

class PriceObserver {
 public:
  virtual ~PriceObserver() = default;
  virtual void OnPrice(int cents) = 0;
};

class PriceFeed {
 public:
  void Subscribe(PriceObserver* observer) { observers_.push_back(observer); }
  void Unsubscribe(PriceObserver* observer) {
    observers_.erase(
        std::remove(observers_.begin(), observers_.end(), observer),
        observers_.end());
  }
  void Publish(int cents) {
    for (PriceObserver* observer : observers_) {
      observer->OnPrice(cents);
    }
  }

 private:
  std::vector<PriceObserver*> observers_;
};

class Display : public PriceObserver {
 public:
  void OnPrice(int cents) override {
    std::cout << "display: " << cents << "\n";
  }
};

class Alarm : public PriceObserver {
 public:
  explicit Alarm(int limit) : limit_(limit) {}
  void OnPrice(int cents) override {
    if (cents > limit_) {
      std::cout << "alarm: " << cents << " is above " << limit_ << "\n";
    }
  }

 private:
  int limit_;
};

int main() {
  PriceFeed feed;
  Display display;
  Alarm alarm(300);
  feed.Subscribe(&display);
  feed.Subscribe(&alarm);

  feed.Publish(250);
  feed.Publish(310);
  feed.Unsubscribe(&display);
  feed.Publish(280);
  feed.Publish(320);
  return 0;
}
```

```output
display: 250
display: 310
alarm: 310 is above 300
alarm: 320 is above 300
```

Both observers hear 250, but only the display prints, because 250 is below the alarm's limit and the alarm decides that for itself. After `Unsubscribe(&display)`, the display hears nothing. `std::remove` moves the pointers that are not `observer` to the front and returns where the leftover tail begins, and `erase` cuts that tail off. If the pointer was never subscribed, nothing is removed and nothing goes wrong.

Three details are choices the subject makes, and the code above makes them in the simplest way. Observers are called in the order they subscribed, but code that depends on that order is fragile. Subscribing the same observer twice puts it in the list twice, so it is called twice for every price; add a check in `Subscribe` if you want it ignored. And the subject keeps **raw pointers** that do not own the observers, which leads to the pattern's classic bug.

### The dangling observer

The feed stores addresses. It has no way to know when an observer is destroyed:

```cpp
PriceFeed feed;
{
  Alarm alarm(300);
  feed.Subscribe(&alarm);
}                     // alarm is destroyed here, but feed still holds its address
feed.Publish(320);    // calls OnPrice on an object that no longer exists
```

This is a **dangling observer**: a pointer to an object that is gone. The call is undefined behavior, and it may crash, print garbage, or appear to work until some later change moves things around. The cure is that an observer must unsubscribe before it dies. The reliable way is to let the observer do it itself, subscribing in its constructor and unsubscribing in its destructor, the same RAII idea you used for memory:

```cpp
#include <algorithm>
#include <iostream>
#include <vector>

class PriceObserver {
 public:
  virtual ~PriceObserver() = default;
  virtual void OnPrice(int cents) = 0;
};

class PriceFeed {
 public:
  void Subscribe(PriceObserver* observer) { observers_.push_back(observer); }
  void Unsubscribe(PriceObserver* observer) {
    observers_.erase(
        std::remove(observers_.begin(), observers_.end(), observer),
        observers_.end());
  }
  void Publish(int cents) {
    for (PriceObserver* observer : observers_) {
      observer->OnPrice(cents);
    }
  }

 private:
  std::vector<PriceObserver*> observers_;
};

class Alarm : public PriceObserver {
 public:
  Alarm(PriceFeed& feed, int limit) : feed_(feed), limit_(limit) {
    feed_.Subscribe(this);
  }
  ~Alarm() override { feed_.Unsubscribe(this); }
  Alarm(const Alarm&) = delete;
  Alarm& operator=(const Alarm&) = delete;

  void OnPrice(int cents) override {
    if (cents > limit_) {
      std::cout << "alarm: " << cents << " is above " << limit_ << "\n";
    }
  }

 private:
  PriceFeed& feed_;
  int limit_;
};

int main() {
  PriceFeed feed;
  {
    Alarm alarm(feed, 300);
    feed.Publish(310);
  }
  feed.Publish(320);
  std::cout << "feed still works\n";
  return 0;
}
```

```output
alarm: 310 is above 300
feed still works
```

The alarm hears 310 while it is alive. When the inner block ends, its destructor removes it from the feed, so 320 reaches nobody and nothing dangles. Copying is deleted because a copy would be a second object at a second address that never subscribed.

!!! warning "Common mistake: the subject dies first"
    The cure has a mirror image. If the **feed** is destroyed before an observer, the observer's destructor calls `Unsubscribe` on a feed that no longer exists. Declare the subject before its observers, so that it is destroyed after them, or give the subject a way to tell its observers that it is going away.

!!! tip "Changing the list while it is being walked"
    An observer that unsubscribes itself from inside `OnPrice` erases from the vector that `Publish` is looping over, which invalidates that loop. A common fix is to loop over a copy of the list. The same care applies to an observer that subscribes a new observer during a notification.

## Mediator

Observer is for one object announcing to many. Sometimes the problem is different: many objects talk to each other, and wiring every pair together gives each object a list of the others. A chat room with ten members would need a pointer from each member to the other nine, and adding an eleventh would mean editing all ten.

The **mediator** pattern puts one object in the middle. The objects that coordinate, called **colleagues**, each know only the mediator and send every request to it. The mediator knows all of its colleagues and decides what happens next. Here the room is the mediator and the members are the colleagues:

```cpp
#include <algorithm>
#include <iostream>
#include <set>
#include <string>
#include <vector>

class ChatRoom;

class Member {
 public:
  Member(const std::string& name, ChatRoom& room);
  ~Member();
  Member(const Member&) = delete;
  Member& operator=(const Member&) = delete;

  void Say(const std::string& text);
  void Hear(const std::string& from, const std::string& text) const {
    std::cout << name_ << " hears " << from << ": " << text << "\n";
  }
  const std::string& GetName() const { return name_; }

 private:
  std::string name_;
  ChatRoom& room_;
};

class ChatRoom {
 public:
  void Join(Member* member) { members_.push_back(member); }
  void Leave(Member* member) {
    members_.erase(std::remove(members_.begin(), members_.end(), member),
                   members_.end());
  }
  void Mute(const std::string& name) { muted_.insert(name); }
  void Deliver(const Member& from, const std::string& text) {
    if (muted_.count(from.GetName()) > 0) {
      return;
    }
    for (Member* member : members_) {
      if (member != &from) {
        member->Hear(from.GetName(), text);
      }
    }
  }

 private:
  std::vector<Member*> members_;
  std::set<std::string> muted_;
};

Member::Member(const std::string& name, ChatRoom& room)
    : name_(name), room_(room) {
  room_.Join(this);
}
Member::~Member() { room_.Leave(this); }
void Member::Say(const std::string& text) { room_.Deliver(*this, text); }

int main() {
  ChatRoom room;
  Member ada("ada", room);
  Member ben("ben", room);
  Member cy("cy", room);

  ada.Say("hello");
  room.Mute("ben");
  ben.Say("anyone there?");
  cy.Say("welcome");
  return 0;
}
```

```output
ben hears ada: hello
cy hears ada: hello
ada hears cy: welcome
ben hears cy: welcome
```

`Member::Say` does not loop over other members, because a member has no pointers to any other member. It hands the text to `Deliver`. The rules live there: a sender never hears itself, and a muted sender is not heard at all, which is why ben's message produced no output. No member knows the mute rule exists. Adding another rule, such as a maximum message length, means editing `ChatRoom` only. The members join and leave through the room for the same reason the observers subscribed and unsubscribed: the room holds raw pointers, and the destructor removes each one.

### How mediator differs from observer

Both patterns have a central object that holds a list of others and calls them. The difference is in what the central object is for.

| | Observer | Mediator |
| --- | --- | --- |
| Direction | One way: the subject announces, observers react | Many ways: colleagues send requests in, the mediator sends instructions out |
| Where the logic lives | In each observer, which decides what the event means | In the mediator, which decides who hears what and what is allowed |
| What the middle object knows | Only an abstract observer interface, and nothing about what they do | Its colleagues and the rules that connect them |
| Typical trigger | "Something changed" | "Someone wants something done" |

The price feed never decided anything about the alarm. The chat room decides everything about delivery. A mediator is also more likely to grow: if every new rule lands in one class, that class can become the one that knows everything, so keep an eye on its size.

## The fifth pattern: iterator

The iterator pattern is the one you have already built, in the lessons from "Introduction to iterators" through "Bidirectional iterators". A collection hands out an object that remembers a position and supports reading the element there, stepping to the next one, and comparing with an end position. Code written against that interface does not depend on whether the elements sit in an array, a linked list or a tree.

```cpp
#include <iostream>
#include <list>
#include <vector>

template <typename Iter>
int CountEven(Iter first, Iter last) {
  int count = 0;
  for (Iter it = first; it != last; ++it) {
    if (*it % 2 == 0) {
      ++count;
    }
  }
  return count;
}

int main() {
  std::vector<int> v = {2, 5, 8};
  std::list<int> l = {1, 4, 6, 9};
  std::cout << CountEven(v.begin(), v.end()) << " " << CountEven(l.begin(), l.end()) << "\n";
  return 0;
}
```

```output
2 2
```

One function counts the even numbers in a vector and in a linked list because it uses only the three iterator operations, and `!=` rather than `<`, which a list's iterator does not support.

## Choosing a pattern

You usually recognize a pattern from the shape of the pain, not from a list of names. Ask what is awkward in your code:

| What you notice | Pattern |
| --- | --- |
| Several ways to do one job, and an `if` chain or `switch` picks between them | Strategy |
| `new` of different classes scattered about, chosen by a name, a menu item or a file | Factory |
| One object's change must reach others, and it should not know who or how many | Observer |
| Objects hold pointers to one another, and the rules about who may affect whom are spread out | Mediator |
| You need to walk a collection and do not want to depend on how it is stored | Iterator |

Two pairs are easy to confuse. **Strategy versus factory**: strategy is about how a job is done, and factory is about which class gets created, so a program can use both. **Observer versus mediator**: ask who holds the logic. If it is "tell everyone and let them decide", it is observer. If it is "everyone asks one object, which decides", it is mediator.

### The cost of a pattern

A pattern is not free. It adds classes, an abstract interface, and a level of indirection that the reader must follow. Observers hide control flow: from a call to `Publish` you cannot tell which code will run. A mediator tends to collect every rule. Choose a pattern because you can name the problem it solves in your program today, and not because its name sounds professional.

Suppose a program charges a single fee and never needs another. Then this is the entire solution:

```cpp
int Fee(int minutes) { return (minutes + 59) / 60 * 4; }
```

A `FeePolicy` base class, one derived class, a context and a factory would be about thirty lines doing the same work. Even when the rule must vary, a class hierarchy is not the only way. A `std::function` (from the lambdas lesson, a variable that can hold any callable with a given signature) lets the caller pass the strategy directly:

```cpp
#include <functional>
#include <iostream>

int Charge(int minutes, const std::function<int(int)>& rule) {
  return rule(minutes);
}

int main() {
  std::cout << Charge(150, [](int minutes) { return (minutes + 59) / 60 * 4; }) << "\n";
  std::cout << Charge(150, [](int) { return 10; }) << "\n";
  return 0;
}
```

```output
12
10
```

This is still the strategy pattern, since the behavior is passed in and `Charge` does not know which one it got, with no base class and no derived classes. The standard library works this way: the comparison argument to `std::sort` is a strategy. A good rule is to start with a plain function, and move to the pattern when a second variation actually arrives and the plain version starts to hurt.

!!! warning "Common mistake: a pattern for its own sake"
    Wrapping a single behavior in an interface, a factory and a registry does not make code flexible. It makes it longer, and the flexibility is only real if someone will use it. Count the variations you have today before choosing a design that exists to handle many.

## Recap

- An **object-oriented design pattern** is a named arrangement of classes for a recurring problem, described by its name, its problem, its solution and its consequences. It is a blueprint, not code to copy.
- **Strategy**: an abstract base class for one job, a derived class per way of doing it, and a context that holds one. Swap the object to swap the behavior. Decide whether the context owns the strategy or borrows it, and never store a reference to a temporary.
- **Factory**: one function that picks the concrete class from data and returns it through the base type, ideally as a `std::unique_ptr`. Decide what unknown input does: throw or return `nullptr`.
- **Observer**: a subject keeps a list of observers and calls each when something happens. Observers decide what the event means. The subject and its observers must never outlive each other without unsubscribing: an observer that dies while subscribed is a **dangling observer**, which is undefined behavior.
- **Mediator**: colleagues talk only to a middle object, which holds the coordination rules. Observer is one-way and leaves decisions to the listeners; mediator is many-way and keeps the decisions in the middle.
- **Iterator**: the fifth pattern, already built in the iterator lessons. It lets code walk a collection without knowing how it is stored.
- Every base class gets a virtual destructor, and every overriding function gets `override`.
- A pattern costs classes and indirection. If one plain function does the job, write it, and add a pattern when a second variation actually appears.
