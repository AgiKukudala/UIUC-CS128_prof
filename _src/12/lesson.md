---
summary: A std::map looks values up by key and a std::set remembers which values you have seen; both keep their contents sorted and make counting and de-duplicating easy.
---

## Why maps and sets

A `std::vector` finds things by position: `scores[3]` is the fourth score. But much of the data you work with is not naturally numbered. You want the stock count for `"apple"`, the number of times the word `"howdy"` appeared in a file, or an answer to "have I already seen this value?" With only vectors, every one of those questions means writing a loop that scans the whole collection and then repeating that loop everywhere you need it.

Two containers from the standard library answer these questions directly:

| Container | What it stores | The question it answers |
| --- | --- | --- |
| `std::vector<T>` | A sequence of values, found by position | "What is at index 3?" |
| `std::map<K, V>` | Pairs, each **key** of type `K` linked to a **value** of type `V` | "What value goes with this key?" |
| `std::set<T>` | A collection of values with no duplicates | "Is this value in the collection?" |

Both `std::map` and `std::set` keep their contents **sorted**, and that has a practical benefit: when you loop over one, the results come out in the same order every time. This lesson uses that fact heavily.

## Maps hold key-value pairs

A **map** is an associative container: instead of an integer index, you look things up with a **key**, and what you get back is the **mapped value** stored with that key. Think of a phone book (name to number) or a dictionary (word to definition). Each key appears at most once.

Include `<map>`, then name the key type and the value type in angle brackets:

```cpp
#include <map>
#include <string>
#include <vector>

std::map<std::string, int> stock;                       // item name -> how many are in stock
std::map<std::string, std::vector<std::string>> teams;  // team name -> list of members
```

Each entry in a map is a `std::pair`, a tiny struct with two members called `first` (the key) and `second` (the value). You will rarely write `pair` yourself, but the names `first` and `second` show up in a few places.

Keys are kept in sorted order, determined by the `<` operator on the key type. Numbers sort numerically and strings sort by their characters. A loop over a map visits the entries from the smallest key to the largest, no matter what order you inserted them:

```cpp
#include <iostream>
#include <map>
#include <string>

int main() {
  std::map<std::string, int> stock;
  stock.insert({"plum", 30});
  stock.insert({"apple", 41});
  stock.insert({"mango", 25});

  std::cout << "entries: " << stock.size() << "\n";
  for (const auto& [item, count] : stock) {
    std::cout << item << " -> " << count << "\n";
  }
  return 0;
}
```

```output
entries: 3
apple -> 41
mango -> 25
plum -> 30
```

`size()` reports how many entries the map holds. The loop at the end is explained in "Looping and erasing" below; for now read it as "for each entry, call its key `item` and its value `count`." The entries come out as `apple`, `mango`, `plum` even though `plum` was inserted first.

You can also fill a map when you declare it, with a list of `{key, value}` pairs: `std::map<std::string, int> stock{{"plum", 30}, {"apple", 41}};`.

## Adding and updating entries

There are two ways to put an entry into a map, and they behave differently when the key already exists.

**`insert`** adds a new entry, and only if the key is not already there. If the key exists, `insert` does nothing and the old value stays. It returns a `std::pair` whose `second` member says whether the insertion happened. (The other member, `first`, is an iterator, which a later lesson covers; you can ignore it.)

**The subscript operator `[]`** looks up a key and gives you the value as something you can assign to. If the key is absent, `[]` first creates the entry. If the key is present, you get the existing value.

```cpp
#include <iostream>
#include <map>
#include <string>

int main() {
  std::map<std::string, int> stock;

  auto first = stock.insert({"apple", 5});
  std::cout << std::boolalpha << "first insert added it: " << first.second << "\n";

  auto again = stock.insert({"apple", 99});
  std::cout << "second insert added it: " << again.second << "\n";
  std::cout << "apple = " << stock["apple"] << "\n";

  stock["apple"] = 99;
  std::cout << "apple = " << stock["apple"] << "\n";
  return 0;
}
```

```output
first insert added it: true
second insert added it: false
apple = 5
apple = 99
```

The second `insert` was refused, so `apple` kept the value 5. Assigning through `[]` replaced it. (You will also see `stock.insert(std::make_pair("apple", 5))` in other code; it builds the same pair that `{"apple", 5}` does.) The table summarizes the difference:

| Operation | Key is absent | Key is present |
| --- | --- | --- |
| `m.insert({k, v})` | Adds the entry; `.second` is `true` | Changes nothing; `.second` is `false` |
| `m[k] = v` | Adds the entry with value `v` | Overwrites the value with `v` |
| `m[k]` (just reading) | **Adds an entry** holding a default value | Returns the existing value |

The last row is the one that surprises people.

!!! warning "Common mistake: reading with [] creates entries"
    A new entry created by `[]` holds a **default value**: `0` for numbers, `false` for `bool`, an empty string for `std::string`, and an empty container for a vector. Writing `stock["pear"]` to "just look" changes the map:

    ```cpp
    #include <iostream>
    #include <map>
    #include <string>

    int main() {
      std::map<std::string, int> stock{{"apple", 5}};
      std::cout << "before: " << stock.size() << " entry\n";

      int pears = stock["pear"];   // looks like a read, but it inserts "pear"
      std::cout << "pears = " << pears << "\n";
      std::cout << "after: " << stock.size() << " entries\n";
      return 0;
    }
    ```

    ```output
    before: 1 entry
    pears = 0
    after: 2 entries
    ```

    The safe habit is to ask `contains()` first (next section), and to use `[]` on purpose only when creating a default entry is what you want.

## Looking up keys

`contains(key)` returns `true` if the key is in the map and `false` otherwise. It never changes the map, so use it before you read a value you are not sure exists. (`empty()` is the companion question "does the map hold anything at all?") Like a vector's `size()`, a map's `size()` is an unsigned number, so compare it with a plain literal or convert it with `static_cast<int>` before mixing it with signed `int`s.

```cpp
#include <iostream>
#include <map>
#include <string>
#include <vector>

int main() {
  std::map<std::string, std::vector<std::string>> teams;
  teams.insert({"red", {"ant", "bee"}});

  std::cout << std::boolalpha;
  std::cout << teams.contains("red") << " " << teams.contains("blue") << "\n";

  if (teams.contains("red")) {
    teams["red"].push_back("cat");
  }
  std::cout << "red has " << teams["red"].size() << " members\n";
  return 0;
}
```

```output
true false
red has 3 members
```

Because `teams["red"]` is a real `std::vector<std::string>`, everything you know about vectors works on it: `push_back`, `size()`, indexing, looping. The map is just the way to find the right vector.

Counting is the classic use of a map. Each word is a key, each count is the value. If the word is new, insert it with a count of 1; otherwise add one to the existing count:

```cpp
#include <iostream>
#include <map>
#include <string>
#include <vector>

int main() {
  std::vector<std::string> words = {"to", "be", "or", "not", "to", "be"};

  std::map<std::string, int> counts;
  for (const std::string& word : words) {
    if (counts.contains(word)) {
      counts[word] += 1;
    } else {
      counts.insert({word, 1});
    }
  }

  for (const auto& [word, count] : counts) {
    std::cout << word << ": " << count << "\n";
  }
  return 0;
}
```

```output
be: 2
not: 1
or: 1
to: 2
```

The output is alphabetical because the map is sorted, not because the words were. Once you are comfortable with this pattern, you will see the one-line version `counts[word] += 1;` used a lot. It works for counting because a missing key is created with the default `0` first. That is the one situation where relying on `[]` to create an entry is the point.

### Reading from a const map

A map passed as `const std::map<...>&` cannot be modified, and `[]` might have to insert, so the compiler refuses it:

```cpp bad
#include <map>
#include <string>

int CountOf(const std::map<std::string, int>& stock, const std::string& item) {
  return stock[item];   // error: operator[] is not available on a const map
}
```

Use `at(key)` instead. It returns the value for a key that exists and never inserts:

```cpp
#include <iostream>
#include <map>
#include <string>

int CountOf(const std::map<std::string, int>& stock, const std::string& item) {
  if (!stock.contains(item)) {
    return 0;
  }
  return stock.at(item);
}

int main() {
  const std::map<std::string, int> stock{{"apple", 5}, {"fig", 2}};
  std::cout << CountOf(stock, "fig") << "\n";
  std::cout << CountOf(stock, "kiwi") << "\n";
  return 0;
}
```

```output
2
0
```

`at()` on a missing key does not return a default. It throws an `std::out_of_range` exception that ends the program unless something handles it, which is another reason to check `contains()` first.

## Looping and erasing

To visit every entry, use a range-based `for` with a **structured binding**, which names the two halves of each pair:

```cpp
for (const auto& [key, value] : stock) {
  // key is the entry's key, value is its mapped value
}
```

The body runs once per entry, from the smallest key to the largest. `auto` lets the compiler work out the pair's type. The `&` means the loop variable refers to the entry inside the map instead of copying it, and `const` makes it read-only. Drop the `const` (`auto& [key, value]`) when you want to change the **values** as you go. The keys can never be changed, because changing a key would break the sorted order.

```cpp
#include <iostream>
#include <map>
#include <string>

int main() {
  std::map<std::string, int> scores{{"plum", 70}, {"apple", 85}, {"mango", 60}};

  for (auto& [item, score] : scores) {
    score += 5;
  }
  for (const auto& [item, score] : scores) {
    std::cout << item << " " << score << "\n";
  }
  return 0;
}
```

```output
apple 90
mango 65
plum 75
```

To remove an entry, call `erase` with its key. It also works if the key is absent, in which case it removes nothing. `erase(key)` returns how many entries it removed (0 or 1 for a map), and `size()` drops by one when it does remove one.

!!! danger "Never add or remove entries inside a range-based for"
    Erasing the entry the loop is standing on leaves the loop with an invalid position, which is undefined behavior. Inserting is not much safer: the loop that is already running may or may not visit the new entries, so the results are unpredictable, and a loop that keeps inserting a later key never ends. Do neither:

    ```cpp nocheck
    for (const auto& [item, count] : stock) {
      if (count == 0) {
        stock.erase(item);   // WRONG: the loop was standing on this entry
      }
    }
    ```

The safe pattern uses **two passes**. First loop over the map and record which keys should go in a separate container, here a `std::set`. Then loop over that container and erase each key from the map. The map is never changed while it is being traversed:

```cpp
#include <iostream>
#include <map>
#include <set>
#include <string>

int main() {
  std::map<std::string, int> stock{
      {"apple", 5}, {"fig", 0}, {"kiwi", 0}, {"pear", 2}};

  std::set<std::string> sold_out;
  for (const auto& [item, count] : stock) {
    if (count == 0) {
      sold_out.insert(item);
    }
  }
  for (const std::string& item : sold_out) {
    stock.erase(item);
  }

  std::cout << stock.size() << " items left\n";
  for (const auto& [item, count] : stock) {
    std::cout << item << ": " << count << "\n";
  }
  return 0;
}
```

```output
2 items left
apple: 5
pear: 2
```

## Sets hold unique values

A **set** is a collection of values with no duplicates, kept in sorted order. A set is like a map that has keys and no values: all it can tell you is whether something is in it. Include `<set>` and give one type:

```cpp
#include <set>

std::set<int> lucky;                        // an empty set of ints
std::set<char> vowels{'a', 'e', 'i', 'o', 'u'};  // a set filled when declared
```

The operations match what you just learned for maps:

| Operation | Meaning |
| --- | --- |
| `s.insert(x)` | Adds `x` unless it is already there; returns a pair whose `.second` is `true` if `x` was new |
| `s.contains(x)` | `true` if `x` is in the set |
| `s.erase(x)` | Removes `x` if present |
| `s.size()` | How many values the set holds |
| `for (const auto& x : s)` | Visits every value in sorted order |

```cpp
#include <iostream>
#include <set>
#include <string>

int main() {
  std::set<std::string> words{"pear", "Fig", "apple", "Pear"};
  words.insert("apple");   // already there: ignored
  words.insert("cherry");
  std::cout << "size: " << words.size() << "\n";

  words.erase("Fig");
  words.erase("durian");   // not in the set: nothing happens
  for (const auto& word : words) {
    std::cout << word << "\n";
  }
  return 0;
}
```

```output
size: 5
Pear
apple
cherry
pear
```

Duplicates collapse, so inserting `apple` a second time changed nothing: the set started with four words, and only `cherry` was new, which makes 5. Notice that `Pear` comes before `apple`: strings are compared character by character using character codes, and every uppercase letter has a smaller code than every lowercase letter. The same rule orders string keys in a map.

A set shines at questions of membership. Here is a loop that reports every value the second time it appears, using the result of `insert` to learn whether a value was new:

```cpp
#include <iostream>
#include <set>
#include <vector>

int main() {
  std::vector<int> values = {4, 8, 15, 8, 16, 4};

  std::set<int> seen;
  for (int value : values) {
    bool is_new = seen.insert(value).second;
    if (!is_new) {
      std::cout << value << " is a repeat\n";
    }
  }
  std::cout << seen.size() << " distinct values\n";
  return 0;
}
```

```output
8 is a repeat
4 is a repeat
4 distinct values
```

A fixed set also makes a tidy lookup table. This program counts vowels by asking the set about each character:

```cpp
#include <iostream>
#include <set>
#include <string>

int main() {
  const std::set<char> vowels{'a', 'e', 'i', 'o', 'u'};
  std::string text = "associative containers";

  int count = 0;
  for (char c : text) {
    if (vowels.contains(c)) {
      ++count;
    }
  }
  std::cout << count << " vowels\n";
  return 0;
}
```

```output
10 vowels
```

## Choosing a container

Ask what you need to remember about each item:

- Need order and duplicates, or access by position? Use a `std::vector`.
- Need to attach information to each item and find it by name? Use a `std::map`.
- Only need to know whether an item is present, or want duplicates removed? Use a `std::set`.

The standard library also has `std::unordered_map` and `std::unordered_set`. They give up the sorted order in exchange for a different internal design. This course uses the ordered `std::map` and `std::set`, and their sorted iteration is what keeps your program's output predictable.

!!! note "Keys must be comparable with <"
    A map or set sorts with `<`, so its key type must support it. Numbers, `char`, and `std::string` do. A struct you wrote yourself does not until you teach the compiler what `<` means for it (a later lesson covers that).

## Recap

- A `std::map<K, V>` stores one value per key. A `std::set<T>` stores unique values. Both need their own header, `<map>` or `<set>`, and both keep their contents sorted.
- Looping over a map or set visits entries from smallest to largest key, every time, which makes output deterministic.
- `m.insert({k, v})` adds a new entry and leaves an existing one alone. `m[k] = v` adds or overwrites.
- Reading `m[k]` for a missing key silently inserts a default entry (`0` for numbers). Check `m.contains(k)` first, or use `at(k)`, which is the only option on a `const` map.
- `for (const auto& [key, value] : m)` visits every entry. Use `auto&` instead of `const auto&` to modify values. Keys are fixed.
- `erase(key)` removes an entry. Never insert or erase while looping over the same container; collect the keys first, then erase in a second loop.
- `size()` counts entries, `contains()` tests for a key or value, and `s.insert(x).second` tells you whether `x` was new.
- Strings sort by character code, so uppercase letters come before lowercase ones.
