---
summary: A graph is a set of vertices joined by edges. This lesson defines paths, cycles, components, weights, direction, neighbors, and degree, and shows how graphs generalize lists and trees.
---

## Why graphs

Linked lists and binary search trees organize data around a starting point. A list has a head, and each node has one successor. A tree has a root, and each node has children below it. Both give you a predictable way to start and a predictable way to move.

Many real systems have neither. Think about friendships, roads between cities, hyperlinks between web pages, or flights between airports. A person can be friends with many people. A city can connect to many other cities. Two friends of a friend can also be friends with each other, so following connections can bring you back to where you started. There is no head and no root, just things and the connections between them.

A **graph** is the data structure for this situation. It stores objects and the relationships between them, and it is the right choice when the relationships are as important as the objects themselves. This lesson builds the vocabulary for the whole graph unit. The next lesson shows how to store a graph in C++.

## Vertices and edges

A graph is a collection of **vertices** (singular **vertex**, also called a **node**) and **edges**. A vertex represents one object. An edge represents a connection between two vertices. Here is a small friendship network, where each vertex is a person and each edge means "are friends":

```text
  Ana --- Ben
    \     /
     \   /
      Cal --- Dana
```

The size of a graph is given by two numbers: **V**, the number of vertices, and **E**, the number of edges. This graph has V = 4 and E = 4.

The same abstract structure fits very different problems. What changes is only what a vertex and an edge stand for:

| Problem | Vertex | Edge |
| --- | --- | --- |
| Social network | a person | two people are friends |
| Road map | a city | a road between two cities |
| Web | a page | a link from one page to another |
| Course planning | a course | one course is a prerequisite of another |

Throughout this course we use **simple graphs**: an edge never connects a vertex to itself, and at most one edge joins any pair of vertices. A consequence is that a simple undirected graph with V vertices has at most V(V - 1) / 2 edges, one for each pair. With 4 people there are 6 possible friendships, and the network above has 4 of them.

## Paths and cycles

Two vertices joined by an edge are **adjacent**. Adjacency is local: a vertex is adjacent only to its direct neighbors. A **path** extends this to longer trips. A path is a sequence of vertices in which each consecutive pair is adjacent, and its **length** is the number of edges it uses.

The rest of this lesson uses one running example. Call it graph G: six vertices, numbered 0 to 5, and five edges.

```text
  0 --- 1          4 --- 5
   \   /
    \ /
     2 --- 3
```

The sequence 0, 2, 3 is a path of length 2: 0 is adjacent to 2, and 2 is adjacent to 3. The sequence 0, 3 is not a path, because 0 and 3 are not adjacent.

A **cycle** is a path that starts and ends at the same vertex, uses no edge twice, and repeats no other vertex. The sequence 0, 1, 2, 0 is a cycle of length 3. Between any two vertices on a cycle there are two different routes: to get from 0 to 2 you can go directly, or by way of 1. That redundancy is what separates graphs with cycles from trees and lists.

!!! warning "Common mistake: counting a round trip as a cycle"
    The sequence 0, 1, 0 starts and ends at the same vertex, but it travels along the edge between 0 and 1 and then straight back along the same edge. That is not a cycle. In an undirected graph a cycle needs at least three distinct vertices. Also note that a path may have length 0: the single vertex 3 is a path.

## Connected components

Two vertices are **connected** if some path joins them. A **connected component** is a maximal group of vertices that are all connected to one another, where maximal means no vertex outside the group is connected to anything inside it. A graph with exactly one component is called a **connected graph**.

Graph G has two components, {0, 1, 2, 3} and {4, 5}. Vertex 5 can reach 4, but no path leads from 5 to 0. A vertex with no edges at all is a component by itself.

Adding and removing edges changes the components. Adding the edge 3-4 to G joins the two components into one connected graph. Removing the edge 2-3 splits {0, 1, 2, 3} into {0, 1, 2} and {3}, so G would then have three components. (Directed graphs have a stricter notion of connectivity that this unit does not need.)

## Weights and directions

Two more properties describe what an edge carries.

**Weighted or unweighted.** In an **unweighted** graph an edge only says that a connection exists. In a **weighted** graph each edge has a **weight**: a number such as a distance, a cost, or a travel time. Weights change what "length" means. In an unweighted graph the length of a path is its number of edges. In a weighted graph it is usually the sum of the weights along the path:

```text
        790            2015
  NYC ------- CHI ------------- LA
    \_____________________________/
                  3000
```

The direct edge from NYC to LA uses one edge and has length 3000. Going through Chicago uses two edges and has length 790 + 2015 = 2805. So the route with the fewest edges is not the route with the smallest total weight. Whenever a graph is weighted, say which of the two measures you mean.

**Undirected or directed.** In an **undirected** graph an edge goes both ways: if A is adjacent to B, then B is adjacent to A. A friendship is like that. In a **directed** graph each edge has a direction, drawn as an arrow, and the edge from A to B says nothing about an edge from B to A. A course prerequisite is like that:

```text
  CS124 --> CS128 --> CS225
    |                   ^
    +-----> CS173 ------+
```

CS124 is a prerequisite for CS128 and CS173, and both lead to CS225. In a directed graph, a path has to follow the arrows. CS124, CS128, CS225 is a path; CS225, CS128, CS124 is not. Two vertices can be joined by an edge in one direction, in both directions (two separate edges), or not at all. Directed graphs are how you model one-way relationships such as a web page that links to another page without being linked back.

## Neighbors and degree

The **neighbors** of a vertex are the vertices one edge away from it, which means the vertices adjacent to it. In G, vertex 2 has neighbors 0, 1, and 3. Asking for a vertex's neighbors is one of the most common operations on a graph, and you will use it constantly in the coming lessons.

The **degree** of a vertex is its number of neighbors, so it tells you how well connected the vertex is. In G the degrees of vertices 0 to 5 are 2, 2, 3, 1, 1, 1. Every edge contributes to the degree of both of its endpoints, so the degrees always add up to exactly twice the number of edges. Here that is 2 + 2 + 3 + 1 + 1 + 1 = 10 = 2 × 5.

In a directed graph the neighbors split in two. The **out-neighbors** of a vertex are the vertices it has an edge to, and the **in-neighbors** are the vertices that have an edge to it. The **out-degree** counts the first group and the **in-degree** counts the second. Each directed edge adds one to an out-degree and one to an in-degree, so the sum of all out-degrees equals the sum of all in-degrees, and both equal E.

To compute these in C++ we need some way to write a graph down. The next lesson compares the standard choices; for now, describe a graph by its number of vertices (numbered from 0) and a `std::vector` of edges, each a `std::pair<int, int>`. Counting degrees is then one pass over the edges:

```cpp
#include <iostream>
#include <utility>
#include <vector>

int main() {
  const int kVertices = 6;
  const std::vector<std::pair<int, int>> edges = {
      {0, 1}, {0, 2}, {1, 2}, {2, 3}, {4, 5}};

  std::vector<int> degree(kVertices, 0);
  for (const auto& edge : edges) {
    ++degree[edge.first];    // an undirected edge touches both endpoints
    ++degree[edge.second];
  }

  int total = 0;
  for (int v = 0; v < kVertices; ++v) {
    std::cout << "degree of " << v << " = " << degree[v] << "\n";
    total += degree[v];
  }
  std::cout << "sum of degrees = " << total << ", edges = " << edges.size() << "\n";
  return 0;
}
```

```output
degree of 0 = 2
degree of 1 = 2
degree of 2 = 3
degree of 3 = 1
degree of 4 = 1
degree of 5 = 1
sum of degrees = 10, edges = 5
```

For a directed graph each edge is read as (from, to), and it affects only one end of each count. Here is the course graph from above, with vertices 0 to 3 standing for CS124, CS128, CS173, and CS225:

```cpp
#include <iostream>
#include <string>
#include <utility>
#include <vector>

int main() {
  const std::vector<std::string> names = {"CS124", "CS128", "CS173", "CS225"};
  const std::vector<std::pair<int, int>> edges = {{0, 1}, {0, 2}, {1, 3}, {2, 3}};

  std::vector<int> out_degree(names.size(), 0);
  std::vector<int> in_degree(names.size(), 0);
  for (const auto& edge : edges) {
    ++out_degree[edge.first];    // the edge leaves its first endpoint
    ++in_degree[edge.second];    // and arrives at its second
  }

  for (std::size_t v = 0; v < names.size(); ++v) {
    std::cout << names[v] << ": out=" << out_degree[v] << " in=" << in_degree[v] << "\n";
  }
  return 0;
}
```

```output
CS124: out=2 in=0
CS128: out=1 in=1
CS173: out=1 in=1
CS225: out=0 in=2
```

The vertex with in-degree 0, CS124, is a course with no prerequisites, and the vertex with out-degree 0, CS225, is not a prerequisite for anything. Questions like these are why in-degree and out-degree are tracked separately.

## Lists and trees are graphs

Graphs generalize the structures you already know. In each case, nodes become vertices and pointers become edges.

A **singly linked list** is a graph with a directed edge from each node to the next. A **doubly linked list** has pointers both ways, so each connection can be drawn as an undirected edge:

```text
singly linked:   1 --> 2 --> 3 --> 4        4 vertices, 3 directed edges
doubly linked:   1 --- 2 --- 3 --- 4        4 vertices, 3 undirected edges
```

A **tree** is a graph that is connected and has no cycles. That restriction gives trees a rigid structure: there is exactly one simple path between any two vertices, and a tree with V vertices always has exactly V - 1 edges. Add one more edge to a tree and you create a cycle; remove one and it falls apart into two components. A binary search tree is a tree with extra rules (at most two children per node, and values ordered left to right) plus a chosen root. As a graph it is just this:

```text
BST drawn with a root:        The same tree as a graph:

        4                            1
       /                              \
      2                                2 --- 4
     / \                              /
    1   3                            3
```

The picture on the left keeps the parent-child hierarchy. The graph on the right drops it, because a graph does not need a root, and keeps only what matters to the graph: 4 vertices, 3 edges, connected, no cycles. In both drawings 2 is adjacent to 1, 3, and 4. Which vertex sits at the top is a choice made by the drawing, not a property of the graph.

A general graph can have what a list or a tree cannot: cycles, several components, and any number of neighbors per vertex.

## Changing a graph

Four operations change a graph, and each has a predictable effect on V, E, and the components:

| Operation | V | E | What else changes |
| --- | --- | --- | --- |
| Add a vertex | + 1 | same | The new vertex has no edges, so it forms a new component of its own |
| Add an edge | same | + 1 | Joins two components into one, or, if its endpoints were already connected, creates a cycle |
| Remove an edge | same | - 1 | May split a component in two, or break a cycle without splitting anything |
| Remove a vertex | - 1 | - degree | Every edge touching the vertex disappears too |

The last row is the one to remember. A vertex cannot be removed on its own, because an edge needs two endpoints; removing vertex 2 from G also removes the edges 0-2, 1-2, and 2-3, which is exactly its degree, 3. What remains is V = 5 and E = 2, and the old component {0, 1, 2, 3} breaks into {0, 1} and {3}. The same operation on an edge list is a filter that keeps every edge that does not touch the removed vertex:

```cpp
#include <iostream>
#include <utility>
#include <vector>

std::vector<std::pair<int, int>> WithoutVertex(
    const std::vector<std::pair<int, int>>& edges, int removed) {
  std::vector<std::pair<int, int>> kept;
  for (const auto& edge : edges) {
    if (edge.first != removed && edge.second != removed) {
      kept.push_back(edge);
    }
  }
  return kept;
}

int main() {
  const std::vector<std::pair<int, int>> edges = {
      {0, 1}, {0, 2}, {1, 2}, {2, 3}, {4, 5}};
  const auto kept = WithoutVertex(edges, 2);
  std::cout << "removed " << edges.size() - kept.size() << " edges, kept:";
  for (const auto& edge : kept) {
    std::cout << " " << edge.first << "-" << edge.second;
  }
  std::cout << "\n";
  return 0;
}
```

```output
removed 3 edges, kept: 0-1 4-5
```

!!! tip "Direction matters when you count"
    In a directed graph, removing a vertex removes edges in both roles: those leaving it (its out-degree) and those arriving at it (its in-degree). In an undirected graph there is just one count, the degree.

## Recap

- A **graph** is vertices connected by edges. V is the number of vertices and E the number of edges. Graphs fit problems where many-to-many relationships matter, and where there may be cycles and no natural starting point.
- Two vertices joined by an edge are **adjacent**. A **path** is a sequence of vertices in which each consecutive pair is adjacent; its length is the number of edges. A **cycle** is a path that returns to its start without reusing an edge.
- A **connected component** is a maximal group of mutually reachable vertices. A graph with one component is connected; an isolated vertex is its own component.
- **Weighted** edges carry a number, and path length then usually means the sum of the weights. **Directed** edges have a direction, and paths must follow it.
- A vertex's **neighbors** are the vertices one edge away, and its **degree** is how many it has. Directed graphs split this into in-neighbors and out-neighbors, and in-degree and out-degree. In an undirected graph the degrees sum to 2E.
- A singly linked list is a directed path, a doubly linked list is an undirected path, and a **tree** is a connected graph with no cycles, which has V - 1 edges.
- Adding a vertex adds an isolated vertex; adding an edge may merge components or close a cycle; removing an edge may split a component; removing a vertex also removes all of its edges.
