---
summary: Dijkstra's algorithm generalizes BFS to weighted graphs by always finalizing the cheapest vertex, and Prim's algorithm builds a minimum spanning tree by always adding the cheapest connecting edge.
---

## When BFS is not enough

BFS from the last lesson finds the path with the fewest edges. It treats every edge as equal, so it cannot tell a cheap route from an expensive one. Look at this tiny graph, where the numbers are costs:

```text
        B
     1 / \ 1
      /   \
     A ─── C
        5
```

BFS starting at A discovers B and C at the same moment, both one edge away. It reports the route to C as the direct edge, one edge costing 5. The route A, B, C uses two edges and costs only 1 + 1 = 2. BFS never compared the two, because it only counts edges, and once it discovers a vertex it never revisits that decision.

A weighted graph needs an algorithm that adds up costs and can improve an answer it found earlier. That algorithm is Dijkstra's. Weights here are nonnegative numbers: distances, travel times, prices.

## From BFS to Dijkstra

**Dijkstra's algorithm** finds the lowest-cost path from a start vertex to every reachable vertex in a graph whose edge weights are all nonnegative. It has the same overall shape as BFS: a visited set, one vertex processed at a time, neighbors examined. The difference is the removal rule.

- BFS removes the vertex that has waited longest.
- Dijkstra removes the unvisited vertex with the **smallest known total cost** from the start.

If every edge has the same weight, cost order and distance order agree, which is why Dijkstra generalizes BFS. It keeps three pieces of state:

1. A **distance table**: the best total cost found so far to each vertex. The start is 0. Every other vertex starts at infinity, meaning "no path found yet".
2. A **visited set** of vertices whose cost is final.
3. A **previous map**: for each vertex, the vertex before it on its best path, so the route can be rebuilt afterward.

Then repeat:

1. Among the unvisited vertices, pick the one with the smallest cost in the table. If that cost is infinity, stop; everything left is unreachable.
2. Mark it visited. Its cost is now final.
3. For each unvisited neighbor, compute the cost of reaching it through this vertex: this vertex's cost plus the edge weight.
4. If that is less than the neighbor's current table entry, update the entry and record this vertex as the neighbor's previous vertex.

Step 4 is called **relaxation**: the best-known cost of a vertex can be lowered but never raised. In the small graph above, A finalizes first and gives B the cost 1 and C the cost 5. B is cheaper, so it finalizes next, and relaxing the edge B to C gives 1 + 1 = 2, which beats 5. The table entry for C drops, and A, B, C becomes its route.

## Tracing Dijkstra by hand

Here is the weighted train network from earlier, with miles on each route. Start at DSM. The routes are DSM-CHI 330, DSM-DET 570, CHI-CLE 345, CHI-STL 300, CHI-IND 180, DET-CLE 170, STL-IND 240, and IND-COL 175.

| Step | Finalize | Cost | Relaxations |
| --- | --- | --- | --- |
| 1 | DSM | 0 | CHI = 330 (from DSM), DET = 570 (from DSM) |
| 2 | CHI | 330 | CLE = 675, STL = 630, IND = 510 (all from CHI) |
| 3 | IND | 510 | COL = 685 (from IND). STL: 510 + 240 = 750 is not less than 630, so unchanged |
| 4 | DET | 570 | CLE: 570 + 170 = 740 is not less than 675, so unchanged |
| 5 | STL | 630 | none; its neighbors CHI and IND are finalized |
| 6 | CLE | 675 | none |
| 7 | COL | 685 | none |

Two things are worth noticing. First, vertices are finalized in cost order, not in edge-count order: DET is one edge from DSM but is finalized fourth, after IND, which is two edges away. Second, the failed relaxations in steps 3 and 4 are Dijkstra refusing to replace a good answer with a worse one. The final previous map is CHI from DSM, DET from DSM, CLE from CHI, STL from CHI, IND from CHI, and COL from IND. Following it backward from CLE gives DSM, CHI, CLE at 675 miles, the cheaper of the two 2-edge routes.

## Implementing Dijkstra

The implementation below finds the next vertex with a plain linear scan of the distance table. It is easy to follow and fast enough for small graphs. The graph stores each undirected route in both directions.

```cpp
#include <algorithm>
#include <iostream>
#include <limits>
#include <map>
#include <set>
#include <string>
#include <vector>

struct Edge {
  std::string to;
  int weight;
};

using WeightedGraph = std::map<std::string, std::vector<Edge>>;

const int kInfinity = std::numeric_limits<int>::max();

void AddRoad(WeightedGraph& g, const std::string& a, const std::string& b,
             int miles) {
  g[a].push_back({b, miles});
  g[b].push_back({a, miles});
}

struct DijkstraResult {
  std::map<std::string, int> distance;
  std::map<std::string, std::string> previous;
};

DijkstraResult Dijkstra(const WeightedGraph& g, const std::string& start) {
  DijkstraResult result;
  for (const auto& entry : g) {
    result.distance[entry.first] = kInfinity;
  }
  result.distance[start] = 0;
  std::set<std::string> visited;

  while (visited.size() < g.size()) {
    std::string best;
    int best_cost = kInfinity;
    for (const auto& entry : result.distance) {
      if (visited.count(entry.first) == 0 && entry.second < best_cost) {
        best = entry.first;
        best_cost = entry.second;
      }
    }
    if (best_cost == kInfinity) {
      break;
    }

    visited.insert(best);
    for (const Edge& e : g.at(best)) {
      if (visited.count(e.to) == 1) {
        continue;
      }
      int candidate = best_cost + e.weight;
      if (candidate < result.distance[e.to]) {
        result.distance[e.to] = candidate;
        result.previous[e.to] = best;
      }
    }
  }
  return result;
}

std::vector<std::string> BuildPath(const DijkstraResult& result,
                                   const std::string& start,
                                   const std::string& end) {
  if (result.distance.at(end) == kInfinity) {
    return {};
  }
  std::vector<std::string> path = {end};
  while (path.back() != start) {
    path.push_back(result.previous.at(path.back()));
  }
  std::reverse(path.begin(), path.end());
  return path;
}

int main() {
  WeightedGraph g;
  AddRoad(g, "DSM", "CHI", 330);
  AddRoad(g, "DSM", "DET", 570);
  AddRoad(g, "CHI", "CLE", 345);
  AddRoad(g, "CHI", "STL", 300);
  AddRoad(g, "CHI", "IND", 180);
  AddRoad(g, "DET", "CLE", 170);
  AddRoad(g, "STL", "IND", 240);
  AddRoad(g, "IND", "COL", 175);
  AddRoad(g, "PAR", "BRU", 300);

  DijkstraResult result = Dijkstra(g, "DSM");
  for (const auto& entry : result.distance) {
    std::cout << entry.first << ": ";
    if (entry.second == kInfinity) {
      std::cout << "unreachable\n";
    } else {
      std::cout << entry.second << "\n";
    }
  }

  for (const std::string& stop : BuildPath(result, "DSM", "CLE")) {
    std::cout << stop << " ";
  }
  std::cout << "\n";
  for (const std::string& stop : BuildPath(result, "DSM", "COL")) {
    std::cout << stop << " ";
  }
  std::cout << "\n";
  std::cout << BuildPath(result, "DSM", "PAR").size() << "\n";
  return 0;
}
```

```output
BRU: unreachable
CHI: 330
CLE: 675
COL: 685
DET: 570
DSM: 0
IND: 510
PAR: unreachable
STL: 630
DSM CHI CLE
DSM CHI IND COL
0
```

The distances match the trace table. The extra PAR-BRU link is a separate component that DSM can never reach, so both stay at infinity and are reported as unreachable. `BuildPath` follows the previous map from the end back to the start and reverses the result, exactly as the BFS path builder did, and returns an empty vector (size 0) for an unreachable target.

!!! warning "Common mistake: continuing past the last reachable vertex"
    The `if (best_cost == kInfinity) break;` line is not decoration. Once only unreachable vertices are left, the scan finds nothing below `kInfinity`, so `best` stays an empty string. Without the guard, `g.at(best)` would look up a vertex named `""` and throw `std::out_of_range`. The same care applies to the arithmetic: `kInfinity` here is the largest `int`, so adding any positive weight to it overflows, which is undefined behavior. Never relax an edge from a vertex whose distance is still infinity.

Scanning the whole table for the minimum costs work proportional to the number of vertices on every step. A faster approach keeps the candidates in a `std::priority_queue`, a container that always hands back its best element first (with a greater-than comparison on `(cost, vertex)` pairs, that is the smallest cost). The algorithm itself does not change, only how the cheapest vertex is found. The linear scan is the version to understand first.

## Why the weights must be nonnegative

Dijkstra is a **greedy** algorithm: it commits to the cheapest unvisited vertex and never reconsiders. That is safe when every weight is nonnegative. Once a vertex `v` has the smallest cost `d` of all unvisited vertices, any other route to `v` must leave the finalized region through some other unvisited vertex, which already costs at least `d`. Adding nonnegative edges after that can only keep the cost at `d` or raise it. No later discovery can beat `d`.

A negative edge breaks this argument. Take a directed graph with `A -> B` costing 5, `A -> C` costing 2, and `B -> C` costing -4. The true cheapest route to C is A, B, C, costing 5 - 4 = 1. Dijkstra from A finalizes A (cost 0), setting B to 5 and C to 2. The cheapest unvisited vertex is C at 2, so it is finalized. Then B is finalized at 5, and relaxing `B -> C` would give 1, but C is already final and the implementation skips finalized neighbors. It reports C = 2, which is wrong. The negative edge undercut a vertex that had already been locked in. Dijkstra needs the nonnegative guarantee, so check your data before relying on it.

## Minimum spanning trees

Dijkstra answers "what is the cheapest way to get from here to there?" A different question is "what is the cheapest way to connect everything?" A university wiring cable between seven buildings, a utility laying pipe between towns, or a company linking offices all want every pair of sites to be able to communicate at the lowest total cost.

A **spanning tree** of a connected graph is a subset of its edges that connects every vertex and contains no cycles. A graph with `V` vertices needs exactly `V - 1` edges for that. A **minimum spanning tree** (MST) is a spanning tree whose total edge weight is as small as possible. It is not a binary tree: there is no root, and no left or right child. Ties in weight can give several different MSTs, but all of them have the same total weight.

An MST is not the same thing as a set of shortest paths. On the train network, the routes Dijkstra found from DSM (DSM-CHI, DSM-DET, CHI-CLE, CHI-STL, CHI-IND, IND-COL) total 1900 miles. The cheapest spanning tree totals only 1440, because it drops the 570-mile DSM-DET track and reaches DET through the 170-mile track from CLE. In that tree the trip from DSM to DET goes DSM, CHI, CLE, DET for 845 miles, much longer than the direct 570. The MST minimizes the cost of the whole network, not the distance between any particular pair.

Several algorithms build an MST. Kruskal's algorithm sorts all edges and adds them cheapest first, skipping any that would create a cycle. This lesson covers Prim's algorithm, which grows one tree outward from a start vertex.

## Prim's algorithm

**Prim's algorithm** starts with a tree containing just one vertex. Then it repeats:

1. Look at every edge with one end in the tree and the other end outside it.
2. Choose the cheapest such edge.
3. Add that edge and its outside vertex to the tree.

Each step adds one vertex and one edge, so after `V - 1` steps the tree spans the graph. Here is the trace from DSM on the train network:

| Step | Tree before | Cheapest connecting edge | Weight |
| --- | --- | --- | --- |
| 1 | DSM | DSM-CHI (other choice: DSM-DET 570) | 330 |
| 2 | DSM, CHI | CHI-IND (others: CHI-STL 300, CHI-CLE 345, DSM-DET 570) | 180 |
| 3 | + IND | IND-COL (others: IND-STL 240, CHI-STL 300, ...) | 175 |
| 4 | + COL | IND-STL (others: CHI-STL 300, CHI-CLE 345, DSM-DET 570) | 240 |
| 5 | + STL | CHI-CLE (other: DSM-DET 570) | 345 |
| 6 | + CLE | CLE-DET (other: DSM-DET 570) | 170 |

The total is 330 + 180 + 175 + 240 + 345 + 170 = 1440. The two edges left out, DSM-DET and CHI-STL, are each the heaviest edge of a cycle.

Why is picking the cheapest connecting edge safe? Suppose a cheaper tree existed that left that edge out. It would still have to join the tree side to the outside somewhere, using some other connecting edge that costs at least as much. Swapping that edge for the cheaper one cannot raise the total. This argument is called the **cut property**.

The code is deliberately close to Dijkstra's. It keeps a key for each vertex, the weight of the cheapest edge connecting it to the tree, along with the vertex on the tree end of that edge.

```cpp
#include <iostream>
#include <limits>
#include <map>
#include <set>
#include <string>
#include <vector>

struct Edge {
  std::string to;
  int weight;
};

using WeightedGraph = std::map<std::string, std::vector<Edge>>;

const int kInfinity = std::numeric_limits<int>::max();

void AddRoad(WeightedGraph& g, const std::string& a, const std::string& b,
             int miles) {
  g[a].push_back({b, miles});
  g[b].push_back({a, miles});
}

struct TreeEdge {
  std::string from;
  std::string to;
  int weight;
};

std::vector<TreeEdge> Prim(const WeightedGraph& g, const std::string& start) {
  std::map<std::string, int> key;
  std::map<std::string, std::string> parent;
  for (const auto& entry : g) {
    key[entry.first] = kInfinity;
  }
  key[start] = 0;
  std::set<std::string> in_tree;
  std::vector<TreeEdge> mst;

  while (in_tree.size() < g.size()) {
    std::string best;
    int best_key = kInfinity;
    for (const auto& entry : key) {
      if (in_tree.count(entry.first) == 0 && entry.second < best_key) {
        best = entry.first;
        best_key = entry.second;
      }
    }
    if (best_key == kInfinity) {
      break;
    }

    in_tree.insert(best);
    if (best != start) {
      mst.push_back({parent.at(best), best, best_key});
    }
    for (const Edge& e : g.at(best)) {
      if (in_tree.count(e.to) == 0 && e.weight < key[e.to]) {
        key[e.to] = e.weight;
        parent[e.to] = best;
      }
    }
  }
  return mst;
}

int main() {
  WeightedGraph g;
  AddRoad(g, "DSM", "CHI", 330);
  AddRoad(g, "DSM", "DET", 570);
  AddRoad(g, "CHI", "CLE", 345);
  AddRoad(g, "CHI", "STL", 300);
  AddRoad(g, "CHI", "IND", 180);
  AddRoad(g, "DET", "CLE", 170);
  AddRoad(g, "STL", "IND", 240);
  AddRoad(g, "IND", "COL", 175);

  int total = 0;
  for (const TreeEdge& e : Prim(g, "DSM")) {
    std::cout << e.from << "-" << e.to << " " << e.weight << "\n";
    total += e.weight;
  }
  std::cout << "total " << total << "\n";
  return 0;
}
```

```output
DSM-CHI 330
CHI-IND 180
IND-COL 175
IND-STL 240
CHI-CLE 345
CLE-DET 170
total 1440
```

The edges come out in the order the trace table added them. Put this loop next to `Dijkstra` and the whole difference is one line. Dijkstra relaxes a neighbor with `distance[v] + e.weight`, the cost of the entire path from the start. Prim compares `e.weight` alone, the cost of a single connecting edge. The table below sums up the contrast:

| | Dijkstra | Prim |
| --- | --- | --- |
| Question | Cheapest route from one start to each vertex | Cheapest set of edges connecting every vertex |
| Picks next | Vertex with the smallest total path cost | Vertex with the cheapest single connecting edge |
| Update rule | `distance[v] + weight < distance[next]` | `weight < key[next]` |
| Graph | Directed or undirected, nonnegative weights | Undirected, weighted |
| Result | Distances and a previous map | A tree of `V - 1` edges |

Like Dijkstra, Prim stops when the cheapest remaining key is infinity. In a disconnected graph that happens after the start's component is finished, and the tree covers only that component.

## Recap

- BFS minimizes the number of edges and ignores weights. When edges have different costs it can return a more expensive route, because it never revisits a vertex it has already discovered.
- **Dijkstra's algorithm** is BFS with a different removal rule: always finalize the unvisited vertex with the smallest known total cost. It needs nonnegative weights.
- It keeps a distance table (infinity until a path is found), a visited set of finalized vertices, and a previous map for rebuilding routes.
- **Relaxation** replaces a neighbor's cost with `cost of current + edge weight` when that is smaller, and records the current vertex as its previous vertex.
- The greedy choice is safe because with nonnegative weights no later route can undercut a finalized vertex. A negative edge breaks that guarantee and Dijkstra can report a wrong cost.
- The linear-scan version is easy to write; stop when the cheapest remaining cost is infinity, so you never add to infinity. A `std::priority_queue` can find the cheapest vertex faster without changing the algorithm.
- A **minimum spanning tree** connects all vertices with `V - 1` edges, no cycles, and the least total weight. It minimizes the cost of the whole network, not the distance between any pair.
- **Prim's algorithm** grows a tree from a start vertex, repeatedly adding the cheapest edge between the tree and a vertex outside it. It differs from Dijkstra only in comparing single edge weights instead of cumulative path costs.
