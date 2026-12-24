---
summary: BFS and DFS fix the removal rule of the traversal loop; a queue gives breadth-first order and fewest-edge paths, a stack gives depth-first order, and both find connected components.
---

## The frontier and its removal rule

Last lesson you met one traversal loop: keep a visited set, keep a worklist of discovered vertices, repeatedly remove one, mark it, and add its unvisited neighbors. It answers reachability and counts components, and it left one decision open: which vertex to remove next. This lesson settles that decision two ways, and each choice gives a named algorithm with its own strengths.

From now on the worklist is called the **frontier**: the vertices that have been discovered but not yet processed. It is the boundary between the part of the graph you have explored and the part you have not. The removal rule decides the traversal:

- Remove the vertex that has been in the frontier **longest**, and you explore outward in layers. This is **breadth-first search** (BFS).
- Remove the vertex that was added **most recently**, and you follow one route as far as it goes before backing up. This is **depth-first search** (DFS).

The C++ standard library has a container for each rule. A `std::queue` is first-in, first-out (FIFO): the element that has waited longest comes out first. A `std::stack` is last-in, first-out (LIFO): the most recent element comes out first. Both live behind a small interface:

| Operation | `std::queue<T>` | `std::stack<T>` |
| --- | --- | --- |
| Add an element | `push(x)` adds at the back | `push(x)` adds on top |
| Read the next element | `front()` | `top()` |
| Remove the next element | `pop()` | `pop()` |
| Is it empty? | `empty()` | `empty()` |
| How many elements? | `size()` | `size()` |

Push the same three stations into each and drain them:

```cpp
#include <iostream>
#include <queue>
#include <stack>
#include <string>
#include <vector>

int main() {
  std::vector<std::string> names = {"MEM", "ATL", "JAX"};
  std::queue<std::string> q;
  std::stack<std::string> s;
  for (const std::string& name : names) {
    q.push(name);
    s.push(name);
  }

  std::cout << "front of queue: " << q.front() << "\n";
  std::cout << "top of stack: " << s.top() << "\n";

  std::cout << "queue pops:";
  while (!q.empty()) {
    std::cout << " " << q.front();
    q.pop();
  }
  std::cout << "\n";

  std::cout << "stack pops:";
  while (!s.empty()) {
    std::cout << " " << s.top();
    s.pop();
  }
  std::cout << "\n";
  return 0;
}
```

```output
front of queue: MEM
top of stack: JAX
queue pops: MEM ATL JAX
stack pops: JAX ATL MEM
```

The queue returns the elements in the order they went in, and the stack returns them in reverse. Everything else in this lesson follows from that difference.

!!! warning "Common mistake: pop() does not return the element"
    `pop()` removes the next element and returns nothing. Read it first with `front()` or `top()`, then call `pop()`. Reading `front()` or `top()` of an empty container is undefined behavior, so test `empty()` before every read. The `while (!frontier.empty())` loop does this for you.

## Breadth-first search

BFS is the traversal loop with a queue as the frontier. The start vertex goes in first. Each time you remove a vertex, its undiscovered neighbors join the back of the queue. Everything already waiting is processed before any of them.

```cpp
#include <iostream>
#include <map>
#include <queue>
#include <set>
#include <string>
#include <vector>

using Graph = std::map<std::string, std::vector<std::string>>;

std::vector<std::string> BreadthFirstOrder(const Graph& g,
                                           const std::string& start) {
  std::vector<std::string> order;
  std::set<std::string> visited;
  std::queue<std::string> frontier;
  frontier.push(start);

  while (!frontier.empty()) {
    std::string v = frontier.front();
    frontier.pop();
    if (visited.count(v) == 1) {
      continue;
    }
    visited.insert(v);
    order.push_back(v);
    for (const std::string& next : g.at(v)) {
      if (visited.count(next) == 0) {
        frontier.push(next);
      }
    }
  }
  return order;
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

  for (const std::string& v : BreadthFirstOrder(g, "JAX")) {
    std::cout << v << " ";
  }
  std::cout << "\n";
  return 0;
}
```

```output
JAX MEM BHM ATL RAL NSH CLT 
```

Compare this function with `ReachableFrom` from the last lesson. The only changes are a queue instead of a vector and `front()` instead of `back()`. It also records `order` as it goes. Traversal order depends on the order of each neighbor list, so the examples in this lesson always say "neighbors in the order listed".

Here is the queue at each step when starting from JAX:

```text
removed   queue afterward
JAX       MEM BHM
MEM       BHM ATL
BHM       ATL ATL          (ATL was added by both MEM and BHM)
ATL       ATL RAL NSH
ATL       RAL NSH          (second ATL is already visited, skipped)
RAL       NSH NSH
NSH       NSH CLT
NSH       CLT              (second NSH skipped)
CLT       (empty)
```

**Why a queue gives breadth-first order.** JAX is at distance 0. Its neighbors, MEM and BHM, go in at distance 1. Because the queue is FIFO, both are removed before anything added after them, and what they add (ATL, at distance 2) waits behind them. In general, all vertices at distance `d` are in the queue ahead of every vertex at distance `d + 1`, so the traversal finishes one layer completely before it starts the next. Starting from JAX the layers are `JAX`, then `MEM BHM`, then `ATL`, then `RAL NSH`, then `CLT`, and the output above lists them in exactly that order.

The duplicate entries in the trace are why the visited check happens when a vertex is removed. They are harmless but wasteful, so the shortest-path version below marks a vertex the moment it is discovered, which keeps each vertex in the queue at most once.

## Shortest paths by edge count

The layer property gives a second result for free. The first time BFS reaches a vertex, it has taken the fewest possible edges to get there. BFS removes every vertex at distance `d` before any vertex at distance `d + 1`, and each vertex at distance `d + 1` is adjacent to one at distance `d`, so it is discovered while that earlier layer is being processed. No shorter route can show up later. That makes BFS the right tool for questions such as "what is the fewest number of transfers from JAX to CLT?", and you can stop the moment the target comes out of the queue.

To report the path itself, record two things per vertex when it is discovered: its distance, and its **parent**, the vertex that discovered it. Following parents backward from the target leads to the start.

```cpp
#include <algorithm>
#include <iostream>
#include <map>
#include <queue>
#include <string>
#include <vector>

using Graph = std::map<std::string, std::vector<std::string>>;

std::vector<std::string> ShortestPath(const Graph& g, const std::string& from,
                                      const std::string& to) {
  std::map<std::string, int> distance;
  std::map<std::string, std::string> parent;
  std::queue<std::string> frontier;
  distance[from] = 0;
  frontier.push(from);

  while (!frontier.empty()) {
    std::string v = frontier.front();
    frontier.pop();
    if (v == to) {
      break;
    }
    for (const std::string& next : g.at(v)) {
      if (distance.count(next) == 0) {
        distance[next] = distance[v] + 1;
        parent[next] = v;
        frontier.push(next);
      }
    }
  }

  if (distance.count(to) == 0) {
    return {};
  }
  std::vector<std::string> path = {to};
  while (path.back() != from) {
    path.push_back(parent.at(path.back()));
  }
  std::reverse(path.begin(), path.end());
  return path;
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
      {"OTT", {}},
  };

  std::vector<std::string> path = ShortestPath(g, "JAX", "CLT");
  for (const std::string& v : path) {
    std::cout << v << " ";
  }
  std::cout << "(" << path.size() - 1 << " edges)\n";
  std::cout << ShortestPath(g, "JAX", "JAX").size() << "\n";
  std::cout << ShortestPath(g, "JAX", "OTT").size() << "\n";
  return 0;
}
```

```output
JAX MEM ATL NSH CLT (4 edges)
1
0
```

Here the `distance` map doubles as the visited set: a vertex has an entry as soon as it is discovered, so `distance.count(next) == 0` means "never seen". The walk back builds the path in reverse, so it is reversed once at the end. If the target is never discovered the function returns an empty vector, which is how the isolated station OTT shows up (size 0), and a trip from a station to itself is the one-element path `JAX`.

JAX to CLT needs 4 edges. A second path with 4 edges exists, `JAX BHM ATL NSH CLT`, but BFS reports the first one it finds. MEM is listed before BHM in JAX's neighbor list, so MEM is processed first and claims ATL as its child. Neighbor order breaks ties between equally short paths.

!!! warning "Common mistake: fewest edges is not fewest miles"
    BFS counts every edge as 1. If the edges carry weights such as distances or prices, the path BFS returns can be much more expensive than another one that uses more edges. The next lesson handles weighted graphs.

## Depth-first search

DFS goes the other way: it follows one route until it can go no farther, then backs up to the most recent vertex that still has an unexplored neighbor. The easy way to write it is recursion, because the call stack is already a stack.

```cpp
#include <iostream>
#include <map>
#include <set>
#include <stack>
#include <string>
#include <vector>

using Graph = std::map<std::string, std::vector<std::string>>;

void Visit(const Graph& g, const std::string& v, std::set<std::string>& visited,
           std::vector<std::string>& order) {
  if (visited.count(v) == 1) {
    return;
  }
  visited.insert(v);
  order.push_back(v);
  for (const std::string& next : g.at(v)) {
    Visit(g, next, visited, order);
  }
}

std::vector<std::string> DepthFirstOrder(const Graph& g,
                                         const std::string& start) {
  std::set<std::string> visited;
  std::vector<std::string> order;
  Visit(g, start, visited, order);
  return order;
}

std::vector<std::string> DepthFirstIterative(const Graph& g,
                                             const std::string& start) {
  std::vector<std::string> order;
  std::set<std::string> visited;
  std::stack<std::string> frontier;
  frontier.push(start);

  while (!frontier.empty()) {
    std::string v = frontier.top();
    frontier.pop();
    if (visited.count(v) == 1) {
      continue;
    }
    visited.insert(v);
    order.push_back(v);
    const std::vector<std::string>& neighbors = g.at(v);
    for (auto it = neighbors.rbegin(); it != neighbors.rend(); ++it) {
      if (visited.count(*it) == 0) {
        frontier.push(*it);
      }
    }
  }
  return order;
}

void Print(const std::string& label, const std::vector<std::string>& order) {
  std::cout << label;
  for (const std::string& v : order) {
    std::cout << " " << v;
  }
  std::cout << "\n";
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

  Print("recursive:", DepthFirstOrder(g, "JAX"));
  Print("iterative:", DepthFirstIterative(g, "JAX"));
  return 0;
}
```

```output
recursive: JAX MEM ATL BHM RAL NSH CLT
iterative: JAX MEM ATL BHM RAL NSH CLT
```

The recursive `Visit` marks a vertex, records it, and immediately dives into its first unvisited neighbor. The visited set is passed by reference so every recursive call shares one record. Starting from JAX it goes JAX, MEM, ATL, and then BHM. BHM has nothing new to offer, so its call returns to ATL, which moves on to its next neighbor RAL, then NSH, then CLT. At the moment CLT is visited, the active calls are `JAX, MEM, ATL, RAL, NSH, CLT`. That chain of waiting calls is the stack, and returning from a call is the "back up" step.

The iterative version makes the stack explicit. Compare it with `BreadthFirstOrder`: `std::stack` replaces `std::queue`, and `top()` replaces `front()`. That is the entire difference between the two algorithms, and the data structure alone decides the order.

One detail is easy to miss. A stack gives you the most recently pushed element first, so if you push a vertex's neighbors in the order listed, the **last** neighbor is processed first. The code above walks the neighbor list backward with `rbegin()` and `rend()` so that the first neighbor ends up on top, matching the recursive version exactly.

!!! warning "Common mistake: pushing neighbors in listed order"
    If you push neighbors front to back, the iterative DFS is still a correct depth-first search, but it tries neighbors in the opposite order. From JAX it prints `JAX BHM ATL NSH RAL CLT MEM`. Both orders visit the same vertices. If a problem fixes the neighbor order, push in reverse to match the recursive result. For the same reason, DFS must mark a vertex visited when it is removed, not when it is pushed.

## BFS or DFS?

Both algorithms visit every reachable vertex exactly once, and both do work proportional to the number of vertices plus the number of edges. They differ in order, and the order decides which one fits the question.

| | BFS | DFS |
| --- | --- | --- |
| Frontier | `std::queue` (FIFO) | call stack or `std::stack` (LIFO) |
| Order | By distance from the start | As deep as possible, then back up |
| Fewest-edge path | Guaranteed | Not guaranteed |
| What the frontier holds | A whole layer, which can be wide | The current route and the siblings waiting on it |
| Natural form | A loop | Recursion |

Use BFS when the answer is a distance or a fewest-edges route. Use either one when you only need to know whether a path exists, or which vertices are reachable. DFS is often shorter to write recursively. But recursion depth equals the length of the route, so a graph shaped like a very long chain can overflow the call stack; the explicit-stack version has no such limit. Either algorithm can also test whether a graph is connected or contains a cycle.

## Finding connected components

Last lesson you counted components with a restart loop. Now the traversal can also report which vertices belong together. The shape is the same. One visited set lives outside the traversal and is shared by every restart; each time the outer loop meets an unvisited vertex, it starts a new group and lets DFS fill it.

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

void Explore(const Graph& g, const std::string& v,
             std::set<std::string>& visited, std::vector<std::string>& group) {
  if (visited.count(v) == 1) {
    return;
  }
  visited.insert(v);
  group.push_back(v);
  for (const std::string& next : g.at(v)) {
    Explore(g, next, visited, group);
  }
}

std::vector<std::vector<std::string>> Components(const Graph& g) {
  std::set<std::string> visited;
  std::vector<std::vector<std::string>> groups;
  for (const auto& entry : g) {
    if (visited.count(entry.first) == 1) {
      continue;
    }
    std::vector<std::string> group;
    Explore(g, entry.first, visited, group);
    groups.push_back(group);
  }
  return groups;
}

int main() {
  Graph g;
  AddLink(g, "A", "B");
  AddLink(g, "B", "C");
  AddLink(g, "C", "A");
  AddLink(g, "D", "E");
  AddLink(g, "E", "F");
  AddLink(g, "G", "H");

  for (const auto& group : Components(g)) {
    std::cout << "group of " << group.size() << ":";
    for (const std::string& v : group) {
      std::cout << " " << v;
    }
    std::cout << "\n";
  }
  return 0;
}
```

```output
group of 3: A B C
group of 3: D E F
group of 2: G H
```

The outer loop reaches `A` first and collects `A B C`. `B` and `C` are then skipped, because they are already visited. The next unvisited vertex is `D`, which starts the second group, and `G` starts the third. The number of groups is the number of components, and each group's size is one `size()` call away. BFS would work equally well in place of `Explore`, since all that matters is that the traversal reaches everything it can reach and marks it.

!!! warning "Common mistake: a fresh visited set for every restart"
    The visited set must be created once, outside the loop, and passed to each traversal by reference. If each restart builds its own set, a traversal started from `B` forgets that `A` already reported it. For this graph the loop would produce 8 groups, one per vertex, each containing its entire component.

## Recap

- The **frontier** is the set of discovered but unprocessed vertices. The rule for removing from it is the only difference between BFS and DFS.
- A `std::queue` (FIFO: `push`, `front`, `pop`, `empty`) removes the oldest element. A `std::stack` (LIFO: `push`, `top`, `pop`, `empty`) removes the newest. `pop()` returns nothing, and `front()` or `top()` on an empty container is undefined behavior.
- **BFS** uses a queue and processes vertices layer by layer in order of distance from the start. Neighbor order within a layer follows the adjacency lists.
- Because BFS finishes each layer before the next, the first time it reaches a vertex is by a path with the fewest edges. Record each vertex's distance and parent when it is discovered, then follow parents backward from the target and reverse the result to get the path.
- **DFS** goes as deep as it can, then backs up. Recursion does this with the call stack. An iterative version swaps the queue for a `std::stack` and pushes neighbors in reverse to match the recursive order.
- Both algorithms need a visited set shared across the whole traversal. Check it when removing a vertex; DFS with an explicit stack must mark on removal.
- Use BFS for fewest-edge routes. Use either for reachability, connectivity, and components. Very deep recursion can overflow the call stack.
- To find components, keep one visited set outside the restart loop and pass it to each BFS or DFS by reference. Each restart collects one group.
