---
summary: Graphs have no built-in starting vertex, so traversal begins wherever the question demands; this lesson covers reachability, the visited set, shortest paths by edges versus weight, and connected components.
---

## Why graphs have no front door

Arrays start at index 0. A linked list starts at `head_`. A tree starts at `root_`. In each case everyone agrees where the structure begins, and a traversal walks forward from that point until the structure runs out.

A graph has no such point. No vertex is "first", and no edge means "onward". If you want to learn something about a graph, you choose a start vertex that suits your question, and where you stop depends on the question too. "Can I get from Memphis to Charlotte?" can stop the moment Charlotte turns up. "Which stations are cut off from the rest?" cannot stop until every vertex has been considered.

A **traversal** is a procedure that visits vertices one at a time by following edges, beginning at a vertex you choose. Everything in this lesson (reachability, shortest paths, components) is a question you answer with some kind of traversal.

The previous two lessons gave you the vocabulary (vertices joined by edges; directed or undirected; weighted or not) and three ways to store a graph. From here on we use an adjacency list: a `std::map` from each vertex to a `std::vector` of its neighbors. The running example is a small train network, where each vertex is a station and each edge is a direct route.

```text
  MEM ─────── ATL ─────── RAL
   │           │ ╲          │
   │           │   ╲        │
  JAX ─────── BHM   ╲       │
                      ╲     │
                        NSH ─── CLT
```

```cpp
#include <iostream>
#include <map>
#include <string>
#include <vector>

using Graph = std::map<std::string, std::vector<std::string>>;

int main() {
  Graph g = {
      {"MEM", {"ATL", "JAX"}},
      {"ATL", {"MEM", "BHM", "RAL", "NSH"}},
      {"JAX", {"MEM", "BHM"}},
      {"BHM", {"ATL", "JAX"}},
      {"RAL", {"ATL", "NSH"}},
      {"NSH", {"ATL", "CLT", "RAL"}},
      {"CLT", {"NSH"}},
  };

  for (const auto& entry : g) {
    std::cout << entry.first << ":";
    for (const std::string& neighbor : entry.second) {
      std::cout << " " << neighbor;
    }
    std::cout << "\n";
  }
  return 0;
}
```

```output
ATL: MEM BHM RAL NSH
BHM: ATL JAX
CLT: NSH
JAX: MEM BHM
MEM: ATL JAX
NSH: ATL CLT RAL
RAL: ATL NSH
```

The map prints its keys alphabetically, but each neighbor list keeps the order we wrote it. Because the graph is undirected, every edge appears twice: `MEM` lists `ATL`, and `ATL` lists `MEM`. That neighbor order will matter when you want a traversal to come out the same way every time.

## Paths and reachability

A **path** is a sequence of vertices in which every consecutive pair is joined by an edge. The **length** of a path is its number of edges, which is one less than its number of vertices. `MEM, ATL, NSH, CLT` is a path of length 3. `MEM, ATL, CLT` is not a path at all, because there is no `ATL`-`CLT` edge.

Checking a path is a loop over consecutive pairs:

```cpp
#include <algorithm>
#include <cstddef>
#include <iostream>
#include <map>
#include <string>
#include <vector>

using Graph = std::map<std::string, std::vector<std::string>>;

bool HasEdge(const Graph& g, const std::string& from, const std::string& to) {
  auto it = g.find(from);
  if (it == g.end()) {
    return false;
  }
  return std::find(it->second.begin(), it->second.end(), to) !=
         it->second.end();
}

bool IsPath(const Graph& g, const std::vector<std::string>& path) {
  if (path.empty() || g.count(path[0]) == 0) {
    return false;
  }
  for (std::size_t i = 1; i < path.size(); ++i) {
    if (!HasEdge(g, path[i - 1], path[i])) {
      return false;
    }
  }
  return true;
}

int main() {
  Graph g = {
      {"MEM", {"ATL", "JAX"}},
      {"ATL", {"MEM", "BHM", "RAL", "NSH"}},
      {"JAX", {"MEM", "BHM"}},
      {"BHM", {"ATL", "JAX"}},
      {"RAL", {"ATL", "NSH"}},
      {"NSH", {"ATL", "CLT", "RAL"}},
      {"CLT", {"NSH"}},
  };

  std::vector<std::string> trip = {"MEM", "ATL", "NSH", "CLT"};
  std::vector<std::string> shortcut = {"MEM", "ATL", "CLT"};

  std::cout << std::boolalpha;
  std::cout << "trip is a path: " << IsPath(g, trip) << "\n";
  std::cout << "trip length: " << trip.size() - 1 << "\n";
  std::cout << "shortcut is a path: " << IsPath(g, shortcut) << "\n";
  return 0;
}
```

```output
trip is a path: true
trip length: 3
shortcut is a path: false
```

`HasEdge` uses `g.find` rather than `g.at` so that an unknown station gives `false` instead of an exception. A single vertex counts as a path of length 0, which is why the loop in `IsPath` starts at index 1 and does nothing for a one-element vector.

Vertex B is **reachable** from vertex A if there is a path that starts at A and ends at B. Every vertex reaches itself by the path of length 0. In an undirected graph reachability is symmetric: if A reaches B, then B reaches A, because you can walk the same edges backward. A graph in which every vertex can reach every other vertex is a **connected graph**. The train network above is connected.

## Direction changes the answer

In a directed graph an edge `A → B` can be followed from A to B and not the other way. Suppose the railway makes its routes one-way:

```text
  MEM ──► ATL ──► BHM
   │       │       ▲
   │       ▼       │
   │      RAL      │
   └────► JAX ─────┘
```

Following arrows from MEM you can reach ATL, JAX, BHM, and RAL. But BHM and RAL have no outgoing edges, so from BHM you can reach nothing except BHM itself. ATL reaches BHM and RAL but cannot reach JAX, because no sequence of arrows leads from ATL to JAX. "Can A reach B?" and "Can B reach A?" are two separate questions with, possibly, two different answers.

| From | Can reach (besides itself) |
| --- | --- |
| MEM | ATL, JAX, BHM, RAL |
| ATL | BHM, RAL |
| JAX | BHM |
| BHM | nothing |
| RAL | nothing |

In an adjacency list, a directed edge is stored once, under its tail. An undirected edge is stored twice. Either way, every vertex needs its own entry, even one with no outgoing edges: write `{"BHM", {}}` or later lookups with `g.at("BHM")` will throw.

!!! warning "Common mistake: assuming reachability is symmetric"
    It is symmetric only when every edge can be walked both ways. In a directed graph, finding a path from A to B tells you nothing about a path from B to A. When a problem says "directed", test both directions separately.

## The visited set

How do you find out what a vertex can reach without looking at a picture? Start at it and follow edges. The trouble is cycles. In the train network, `JAX → MEM → ATL → BHM → JAX` is a cycle. A traversal that blindly follows edges from JAX goes JAX, MEM, ATL, BHM, JAX, MEM, ATL, BHM, and never stops.

The fix is a **visited set**: a record of every vertex the traversal has already processed. Before doing anything with a vertex, check the set. If the vertex is in it, skip it. Each vertex is then processed at most once, so the traversal must finish, no matter how many cycles the graph has.

The traversal also needs somewhere to hold vertices that it has discovered but not yet processed. Call that collection the **worklist** (`to_explore`). All traversals have the same shape:

```text
visited = {}
to_explore = [start]
while to_explore is not empty:
    v = remove one vertex from to_explore
    if v is in visited: skip it
    add v to visited
    for each neighbor of v:
        if neighbor is not in visited: add it to to_explore
```

A vertex can be added to `to_explore` more than once before it is first removed. For example, ATL is a neighbor of both MEM and BHM, so both can add it. That is why the visited check happens when a vertex is removed, and why the check on the neighbor is only an optimization.

!!! warning "Common mistake: leaving out the visited set"
    Without it the loop finishes only when no path leads back to a vertex already seen, such as a directed tree followed from parent to child. Any cycle breaks it. The failure is not a wrong answer but a program that never ends, or one that runs out of memory as the worklist grows. In an undirected graph even a single edge lets a naive traversal bounce forever between its two ends (A lists B, and B lists A), so the visited set is never optional.

## One loop for many questions

Here is that loop in C++. It returns every vertex reachable from `start`, and a second function answers the yes/no question.

```cpp
#include <iostream>
#include <map>
#include <set>
#include <string>
#include <vector>

using Graph = std::map<std::string, std::vector<std::string>>;

std::set<std::string> ReachableFrom(const Graph& g, const std::string& start) {
  std::set<std::string> visited;
  std::vector<std::string> to_explore = {start};

  while (!to_explore.empty()) {
    std::string v = to_explore.back();
    to_explore.pop_back();
    if (visited.count(v) == 1) {
      continue;
    }
    visited.insert(v);
    for (const std::string& next : g.at(v)) {
      if (visited.count(next) == 0) {
        to_explore.push_back(next);
      }
    }
  }
  return visited;
}

bool CanReach(const Graph& g, const std::string& from, const std::string& to) {
  return ReachableFrom(g, from).count(to) == 1;
}

int main() {
  Graph two_way = {
      {"MEM", {"ATL", "JAX"}},
      {"ATL", {"MEM", "BHM", "RAL", "NSH"}},
      {"JAX", {"MEM", "BHM"}},
      {"BHM", {"ATL", "JAX"}},
      {"RAL", {"ATL", "NSH"}},
      {"NSH", {"ATL", "CLT", "RAL"}},
      {"CLT", {"NSH"}},
  };
  Graph one_way = {
      {"MEM", {"ATL", "JAX"}},
      {"ATL", {"BHM", "RAL"}},
      {"JAX", {"BHM"}},
      {"BHM", {}},
      {"RAL", {}},
  };

  std::cout << std::boolalpha;
  std::cout << "two-way MEM -> CLT: " << CanReach(two_way, "MEM", "CLT") << "\n";
  std::cout << "two-way CLT -> MEM: " << CanReach(two_way, "CLT", "MEM") << "\n";
  std::cout << "one-way MEM -> BHM: " << CanReach(one_way, "MEM", "BHM") << "\n";
  std::cout << "one-way BHM -> MEM: " << CanReach(one_way, "BHM", "MEM") << "\n";
  std::cout << "one-way ATL -> JAX: " << CanReach(one_way, "ATL", "JAX") << "\n";
  std::cout << "reachable from ATL:";
  for (const std::string& v : ReachableFrom(one_way, "ATL")) {
    std::cout << " " << v;
  }
  std::cout << "\n";
  return 0;
}
```

```output
two-way MEM -> CLT: true
two-way CLT -> MEM: true
one-way MEM -> BHM: true
one-way BHM -> MEM: false
one-way ATL -> JAX: false
reachable from ATL: ATL BHM RAL
```

The undirected pairs agree in both directions. The directed ones do not, exactly as the table predicted. The last line prints the `std::set` in alphabetical order, so it shows which vertices are reachable but nothing about the order in which the loop found them.

The loop leaves one decision open: which vertex to remove from `to_explore`. This version takes the newest one, because `pop_back` on a `std::vector` is cheap. For a yes/no reachability question the choice does not matter, since whatever order you pick, every reachable vertex ends up in `visited`. The choice shows itself only when the order of processing matters. Two natural rules are "take the vertex that has waited longest" (visit the vertices closest to the start first, layer by layer) and "take the vertex discovered most recently" (follow one route as deep as possible, then back up). Starting at MEM in the undirected network and trying neighbors in the order listed, they give:

```text
closest first:   MEM ATL JAX BHM RAL NSH CLT
deepest first:   MEM ATL BHM JAX RAL NSH CLT
```

Both orders visit all seven stations exactly once. They differ in the order, and that difference is what makes one useful for shortest paths and the other for simple searches. The next lesson turns each rule into a named algorithm and the standard container that enforces it.

If you trace the loop above by hand you will get a third order, `MEM JAX BHM ATL NSH RAL CLT`. It also goes deepest first, but it pushes the neighbors front to back and takes the newest, so it tries the **last** listed neighbor first.

## Fewest edges or fewest miles?

Reachability says whether a path exists. Often you want the best one, and "best" has two meanings. In an unweighted graph the shortest path crosses the fewest edges. In a weighted graph it is the path whose edge weights add up to the smallest total. Here the train network has miles on each route, plus one extra slow direct line from MEM to NSH:

```cpp
#include <cstddef>
#include <iostream>
#include <map>
#include <string>
#include <vector>

struct Edge {
  std::string to;
  int weight;
};

using WeightedGraph = std::map<std::string, std::vector<Edge>>;

void AddRoad(WeightedGraph& g, const std::string& a, const std::string& b,
             int miles) {
  g[a].push_back({b, miles});
  g[b].push_back({a, miles});
}

int EdgeWeight(const WeightedGraph& g, const std::string& a,
               const std::string& b) {
  for (const Edge& e : g.at(a)) {
    if (e.to == b) {
      return e.weight;
    }
  }
  return -1;
}

int PathLength(const std::vector<std::string>& path) {
  return static_cast<int>(path.size()) - 1;
}

int PathWeight(const WeightedGraph& g, const std::vector<std::string>& path) {
  int total = 0;
  for (std::size_t i = 1; i < path.size(); ++i) {
    total += EdgeWeight(g, path[i - 1], path[i]);
  }
  return total;
}

int main() {
  WeightedGraph g;
  AddRoad(g, "MEM", "ATL", 330);
  AddRoad(g, "MEM", "JAX", 570);
  AddRoad(g, "ATL", "BHM", 345);
  AddRoad(g, "ATL", "RAL", 300);
  AddRoad(g, "ATL", "NSH", 180);
  AddRoad(g, "JAX", "BHM", 170);
  AddRoad(g, "RAL", "NSH", 240);
  AddRoad(g, "NSH", "CLT", 175);
  AddRoad(g, "MEM", "NSH", 700);  // a slow direct line

  std::vector<std::vector<std::string>> trips = {
      {"MEM", "ATL", "BHM"},
      {"MEM", "JAX", "BHM"},
      {"MEM", "NSH"},
      {"MEM", "ATL", "NSH"},
  };
  for (const auto& trip : trips) {
    std::cout << trip.front() << " to " << trip.back() << " via";
    for (const std::string& stop : trip) {
      std::cout << " " << stop;
    }
    std::cout << ": edges=" << PathLength(trip)
              << " miles=" << PathWeight(g, trip) << "\n";
  }
  return 0;
}
```

```output
MEM to BHM via MEM ATL BHM: edges=2 miles=675
MEM to BHM via MEM JAX BHM: edges=2 miles=740
MEM to NSH via MEM NSH: edges=1 miles=700
MEM to NSH via MEM ATL NSH: edges=2 miles=510
```

The first two trips tie on edges but differ by 65 miles. The last two show something stronger: the one-edge trip is the fewest by edges, but the two-edge trip is 190 miles shorter. Counting edges and adding weights can rank the same paths in opposite orders, so you must say which meaning of "shortest" you want before you pick an algorithm.

This program only measures paths that someone handed it. It does not search for them. The layer-by-layer traversal from the previous section finds a fewest-edge path as a natural consequence of its order, and the next lesson shows why. Finding the smallest total weight needs a different algorithm, which comes in the lesson after that.

## Connected components

Reachability asks about two vertices. A **connected component** extends the idea to the whole graph: it is a maximal group of vertices in which every vertex can reach every other. "Maximal" means you cannot add another vertex and keep that property.

Extend the railway with a Canadian network and a European one. There are no routes between the three, so the graph has three components:

```text
South:    MEM ATL JAX BHM RAL NSH CLT
Canada:   OTT TOR MTL QUE
Europe:   PAR MUN BRU AMS BER
```

Within a component every station reaches every other. Across components nothing reaches anything. The components tell you how the graph is structured:

- A graph is connected exactly when it has one component.
- A vertex with no edges is a component of size 1 all by itself.
- An edge between two different components merges them into one, so the count drops by 1.
- An edge between two vertices of the same component changes nothing about the count.
- Removing an edge can split a component, but only if that edge was the only link between the two halves.

Counting components uses the traversal you already have. Keep one visited set for the whole graph. For each vertex not yet seen, run a full traversal from it: everything that traversal reaches is one component. Then move to the next unseen vertex. The number of restarts is the number of components.

```cpp
#include <iostream>
#include <map>
#include <set>
#include <string>
#include <vector>

using Graph = std::map<std::string, std::vector<std::string>>;

void AddLink(Graph& g, const std::string& a, const std::string& b) {
  g[a].push_back(b);
  g[b].push_back(a);
}

std::set<std::string> ReachableFrom(const Graph& g, const std::string& start) {
  std::set<std::string> visited;
  std::vector<std::string> to_explore = {start};
  while (!to_explore.empty()) {
    std::string v = to_explore.back();
    to_explore.pop_back();
    if (visited.count(v) == 1) {
      continue;
    }
    visited.insert(v);
    for (const std::string& next : g.at(v)) {
      if (visited.count(next) == 0) {
        to_explore.push_back(next);
      }
    }
  }
  return visited;
}

int CountComponents(const Graph& g) {
  std::set<std::string> seen;
  int count = 0;
  for (const auto& entry : g) {
    const std::string& v = entry.first;
    if (seen.count(v) == 1) {
      continue;
    }
    ++count;
    for (const std::string& u : ReachableFrom(g, v)) {
      seen.insert(u);
    }
  }
  return count;
}

int main() {
  Graph g;
  AddLink(g, "MEM", "ATL");
  AddLink(g, "MEM", "JAX");
  AddLink(g, "ATL", "BHM");
  AddLink(g, "ATL", "RAL");
  AddLink(g, "ATL", "NSH");
  AddLink(g, "JAX", "BHM");
  AddLink(g, "RAL", "NSH");
  AddLink(g, "NSH", "CLT");
  AddLink(g, "OTT", "TOR");
  AddLink(g, "OTT", "MTL");
  AddLink(g, "MTL", "QUE");
  AddLink(g, "PAR", "BRU");
  AddLink(g, "PAR", "MUN");
  AddLink(g, "BRU", "AMS");
  AddLink(g, "AMS", "BER");
  AddLink(g, "BER", "MUN");

  std::cout << "components: " << CountComponents(g) << "\n";
  AddLink(g, "TOR", "JAX");
  std::cout << "after TOR-JAX: " << CountComponents(g) << "\n";
  AddLink(g, "MTL", "OTT");
  std::cout << "after a second OTT-MTL link: " << CountComponents(g) << "\n";
  AddLink(g, "QUE", "PAR");
  std::cout << "after QUE-PAR: " << CountComponents(g) << "\n";
  return 0;
}
```

```output
components: 3
after TOR-JAX: 2
after a second OTT-MTL link: 2
after QUE-PAR: 1
```

The outer loop walks the vertices in map order. A vertex that an earlier traversal already reached is skipped, since it belongs to a component that has been counted. Adding TOR-JAX bridges Canada and the South, so 3 becomes 2. Adding a second link inside Canada changes nothing. Adding QUE-PAR joins the last two groups, leaving a connected graph with one component. The component idea here is for undirected graphs; in a directed graph "everyone reaches everyone" is a stricter condition that this lesson does not cover.

## Recap

- A graph has no canonical first vertex, so a **traversal** starts wherever your question requires. Where it ends also depends on the question.
- A **path** is a sequence of vertices with an edge between each consecutive pair; its length is the number of edges. Vertex B is **reachable** from A if some path leads from A to B.
- Undirected reachability is symmetric. In a directed graph, A reaching B says nothing about B reaching A.
- A **connected graph** is one in which every vertex reaches every other.
- Cycles would make a traversal run forever, so every traversal keeps a **visited set** and skips any vertex already in it. Check it when you remove a vertex, because a vertex can be added to the worklist more than once.
- All traversals share one loop: remove a vertex from the worklist, mark it visited, add its unvisited neighbors. Which vertex you remove decides the visiting order but not which vertices get visited.
- "Shortest" means fewest edges in an unweighted graph and smallest total weight in a weighted one. The two can disagree.
- A **connected component** is a maximal group of mutually reachable vertices. Count them by restarting the traversal from every vertex not yet visited, sharing one visited set.
