---
summary: A graph can be stored as an adjacency matrix, an adjacency list, or an edge list; each makes different operations cheap, and you can convert between them.
---

## One graph, several layouts

Last lesson described graphs on paper: vertices, edges, neighbors, degree. C++ has no built-in graph type, so before you can write any code you have to decide how to store one. That decision matters, because every graph question you will ask is answered by looking at the stored data, and different layouts make different questions cheap:

- Is there an edge from `a` to `b`?
- Who are the neighbors of `v`?
- How much memory does the graph need?
- How painful is it to add or remove a vertex?

This lesson compares three common layouts: the **adjacency matrix**, the **adjacency list**, and the **edge list**. All three describe the same graph, so you can convert between them without losing anything. We will use this graph throughout, with vertices A to E and five edges:

```text
  A --- B
  |     |
  C --- D --- E
```

## What a graph class must do

Whatever the layout, a graph class offers the same operations. Each takes vertices by their **label** (here, a `std::string`):

| Operation | What it does |
| --- | --- |
| `AddVertex(v)` | Adds a vertex with no edges. Throws `std::invalid_argument` if `v` already exists. |
| `RemoveVertex(v)` | Removes `v` and every edge that touches it. Throws if `v` does not exist. |
| `AddEdge(from, to)` | Adds an edge. Does nothing if it already exists. Throws if either vertex is missing. |
| `RemoveEdge(from, to)` | Removes the edge. Throws if it or either vertex is missing. |
| `GetNeighbors(v)` | Returns the vertices adjacent to `v`. Throws if `v` does not exist. |
| `VertexExists(v)` | Is there a vertex with this label? |
| `EdgeExists(from, to)` | Is there an edge from `from` to `to`? |

A graph can be directed or undirected, so the constructor takes a `directed` flag. For an undirected graph, `AddEdge(a, b)` must make `b` a neighbor of `a` and `a` a neighbor of `b`. The classes below implement most of these operations; `RemoveEdge` is the same idea as `AddEdge` run backwards, and later sections cover edge labels (weights).

## Adjacency matrix

An **adjacency matrix** is a square grid with one row and one column per vertex. The cell in row `i`, column `j` is 1 if there is an edge from vertex `i` to vertex `j`, and 0 if there is not. For our graph:

```text
    A B C D E
  A 0 1 1 0 0
  B 1 0 0 1 0
  C 1 0 0 1 0
  D 0 1 1 0 1
  E 0 0 0 1 0
```

Some facts that fall out of the layout:

- Looking up one edge is one cell: row A, column D holds 0, so there is no edge from A to D.
- The neighbors of a vertex are the 1s in its row. The row for D has 1s in the columns B, C, and E.
- An undirected graph gives a **symmetric** matrix, because each edge fills two cells (A to B and B to A). A simple graph has zeros on the diagonal.
- The matrix has V × V cells no matter how many edges exist.

Rows and columns are numbered, but our vertices have names. The class therefore keeps `labels_` (index to name) and `index_of_` (name to index), and `cells_` is a `std::vector<std::vector<int>>`.

```cpp
#include <cstddef>
#include <iostream>
#include <map>
#include <stdexcept>
#include <string>
#include <vector>

class GraphAdjMatrix {
 public:
  explicit GraphAdjMatrix(bool directed) : directed_(directed) {}

  bool VertexExists(const std::string& label) const {
    return index_of_.count(label) > 0;
  }

  void AddVertex(const std::string& label) {
    if (VertexExists(label)) {
      throw std::invalid_argument("vertex already exists");
    }
    index_of_[label] = labels_.size();
    labels_.push_back(label);
    for (auto& row : cells_) {
      row.push_back(0);  // a new column at the end of every existing row
    }
    cells_.push_back(std::vector<int>(labels_.size(), 0));  // and a new row
  }

  void AddEdge(const std::string& from, const std::string& to) {
    const std::size_t i = Index(from);
    const std::size_t j = Index(to);
    cells_[i][j] = 1;
    if (!directed_) {
      cells_[j][i] = 1;  // an undirected edge fills two cells
    }
  }

  bool EdgeExists(const std::string& from, const std::string& to) const {
    return cells_[Index(from)][Index(to)] == 1;
  }

  std::vector<std::string> GetNeighbors(const std::string& label) const {
    const std::vector<int>& row = cells_[Index(label)];
    std::vector<std::string> neighbors;
    for (std::size_t j = 0; j < row.size(); ++j) {
      if (row[j] == 1) {
        neighbors.push_back(labels_[j]);
      }
    }
    return neighbors;
  }

  void RemoveVertex(const std::string& label) {
    const std::size_t gone = Index(label);
    cells_.erase(cells_.begin() + gone);  // remove its row
    for (auto& row : cells_) {
      row.erase(row.begin() + gone);      // remove its column
    }
    labels_.erase(labels_.begin() + gone);
    index_of_.erase(label);
    for (std::size_t i = gone; i < labels_.size(); ++i) {
      index_of_[labels_[i]] = i;          // later vertices moved up one place
    }
  }

  void Print() const {
    std::cout << " ";
    for (const std::string& label : labels_) {
      std::cout << " " << label;
    }
    std::cout << "\n";
    for (std::size_t i = 0; i < cells_.size(); ++i) {
      std::cout << labels_[i];
      for (int cell : cells_[i]) {
        std::cout << " " << cell;
      }
      std::cout << "\n";
    }
  }

 private:
  std::size_t Index(const std::string& label) const {
    const auto found = index_of_.find(label);
    if (found == index_of_.end()) {
      throw std::invalid_argument("no such vertex: " + label);
    }
    return found->second;
  }

  bool directed_;
  std::vector<std::string> labels_;              // labels_[i] names row and column i
  std::map<std::string, std::size_t> index_of_;  // the reverse lookup
  std::vector<std::vector<int>> cells_;          // cells_[i][j] is 1 for an edge i -> j
};

int main() {
  GraphAdjMatrix g(false);
  for (const char* name : {"A", "B", "C", "D", "E"}) {
    g.AddVertex(name);
  }
  g.AddEdge("A", "B");
  g.AddEdge("A", "C");
  g.AddEdge("B", "D");
  g.AddEdge("C", "D");
  g.AddEdge("D", "E");
  g.Print();

  std::cout << std::boolalpha;
  std::cout << "A-B edge? " << g.EdgeExists("A", "B") << "\n";
  std::cout << "A-D edge? " << g.EdgeExists("A", "D") << "\n";
  std::cout << "neighbors of D:";
  for (const std::string& n : g.GetNeighbors("D")) {
    std::cout << " " << n;
  }
  std::cout << "\n";

  g.RemoveVertex("B");
  g.Print();
  return 0;
}
```

```output
  A B C D E
A 0 1 1 0 0
B 1 0 0 1 0
C 1 0 0 1 0
D 0 1 1 0 1
E 0 0 0 1 0
A-B edge? true
A-D edge? false
neighbors of D: B C E
  A C D E
A 0 1 0 0
C 1 0 1 0
D 0 1 0 1
E 0 0 1 0
```

`AddVertex` has to touch every row: each existing row gets a new column, and a new row is added at the bottom. `AddEdge` sets one cell (two for an undirected graph), and `GetNeighbors` scans a whole row, which takes time proportional to V even if the vertex has one neighbor. `RemoveVertex` is the most expensive operation. It erases a row and a column, and every vertex after it moves up one index, so `index_of_` has to be rewritten. After removing B, C went from index 2 to index 1, and the printed matrix shows it.

!!! warning "Common mistake: forgetting the mirror cell"
    In an undirected graph, `cells_[i][j] = 1;` alone is not enough. Without the second assignment `cells_[j][i] = 1;`, `GetNeighbors("B")` would report A but `GetNeighbors("A")` would not report B, and the graph would behave as if it were directed.

## Adjacency list

An **adjacency list** stores, for each vertex, only the neighbors it actually has. In C++ that is a `std::map` from a vertex label to a container of neighbors. The course version uses a linked list for each vertex; we use a `std::set<std::string>`, which keeps neighbors sorted and ignores a duplicate insert. Any container of neighbors works. For our graph:

```text
  A: B C
  B: A D
  C: A D
  D: B C E
  E: D
```

Each undirected edge appears twice, once in each endpoint's list, so the lists hold 2E entries in total. A vertex with no edges still gets an entry with an empty list. Adding a vertex is cheap, because it only creates one map entry, and the matrix's whole-grid rebuild is gone.

```cpp
#include <iostream>
#include <map>
#include <set>
#include <stdexcept>
#include <string>
#include <vector>

class GraphAdjList {
 public:
  explicit GraphAdjList(bool directed) : directed_(directed) {}

  bool VertexExists(const std::string& label) const {
    return adj_.count(label) > 0;
  }

  void AddVertex(const std::string& label) {
    if (VertexExists(label)) {
      throw std::invalid_argument("vertex already exists");
    }
    adj_[label];  // creates the entry with an empty set of neighbors
  }

  void AddEdge(const std::string& from, const std::string& to) {
    RequireVertex(from);
    RequireVertex(to);
    adj_[from].insert(to);
    if (!directed_) {
      adj_[to].insert(from);  // an undirected edge is stored twice
    }
  }

  bool EdgeExists(const std::string& from, const std::string& to) const {
    RequireVertex(from);
    RequireVertex(to);
    return adj_.at(from).count(to) > 0;
  }

  std::vector<std::string> GetNeighbors(const std::string& label) const {
    RequireVertex(label);
    const std::set<std::string>& neighbors = adj_.at(label);
    return std::vector<std::string>(neighbors.begin(), neighbors.end());
  }

  void RemoveVertex(const std::string& label) {
    RequireVertex(label);
    adj_.erase(label);            // its own list of neighbors
    for (auto& entry : adj_) {
      entry.second.erase(label);  // and every mention of it in the others
    }
  }

  void Print() const {
    for (const auto& entry : adj_) {
      std::cout << entry.first << ":";
      for (const std::string& neighbor : entry.second) {
        std::cout << " " << neighbor;
      }
      std::cout << "\n";
    }
  }

 private:
  void RequireVertex(const std::string& label) const {
    if (!VertexExists(label)) {
      throw std::invalid_argument("no such vertex: " + label);
    }
  }

  bool directed_;
  std::map<std::string, std::set<std::string>> adj_;  // vertex -> its neighbors
};

int main() {
  GraphAdjList g(false);
  for (const char* name : {"A", "B", "C", "D", "E"}) {
    g.AddVertex(name);
  }
  g.AddEdge("A", "B");
  g.AddEdge("A", "C");
  g.AddEdge("B", "D");
  g.AddEdge("C", "D");
  g.AddEdge("D", "E");
  g.Print();

  std::cout << std::boolalpha;
  std::cout << "A-B edge? " << g.EdgeExists("A", "B") << "\n";
  std::cout << "A-D edge? " << g.EdgeExists("A", "D") << "\n";

  g.RemoveVertex("B");
  g.Print();
  try {
    g.AddEdge("A", "Z");
  } catch (const std::invalid_argument& e) {
    std::cout << "error: " << e.what() << "\n";
  }
  return 0;
}
```

```output
A: B C
B: A D
C: A D
D: B C E
E: D
A-B edge? true
A-D edge? false
A: C
C: A D
D: C E
E: D
error: no such vertex: Z
```

`GetNeighbors` returns what is already stored, so its cost depends on how many neighbors the vertex has and not on V. `EdgeExists` finds the vertex's entry and then searches that vertex's neighbors for the other endpoint. With a `std::set` that search is fast; with a linked list or a vector it means walking the whole list. `RemoveVertex` has to erase the vertex's own entry and also its name from every other list, which is why the loop visits every entry. Each undirected edge is stored twice, so each one must also be removed from both sides.

!!! warning "Common mistake: using `operator[]` to look things up"
    `adj_[label]` on a map **creates** an entry if the key is missing. We use that on purpose in `AddVertex`. But `adj_[from].count(to)` inside `EdgeExists` would silently add a vertex `from` to the graph whenever the caller made a typo. Use `.at()`, which throws, or `.find()` and `.count()`, for lookups. Inside a `const` member function, `operator[]` does not even compile.

The two classes above give identical answers for the same operations. They differ in the order of `GetNeighbors`: the matrix returns neighbors in the order the vertices were added, and the list returns them sorted by label. In a graph, neither order carries meaning. We added the vertices alphabetically, so both classes print the same neighbor order here.

## Edge list

An **edge list** is the simplest layout: a plain `std::vector` of the edges, each a pair of vertices.

```text
  (A, B)  (A, C)  (B, D)  (C, D)  (D, E)
```

It uses memory proportional to E and is trivial to append to. But there is no structure to exploit: asking whether an edge exists, or for the neighbors of a vertex, means scanning the whole vector. A vertex with no edges does not appear at all, so a graph with isolated vertices needs a separate list of vertices. An edge list is a poor way to query a graph, but it is the natural form for **input** (a file of "a b" lines) and **output**, and it is convenient for algorithms that work on all edges at once.

An undirected edge is normally stored once in an edge list, not twice. That is a difference from the other two layouts, and it matters when you convert.

## Edge labels

So far an edge was either present or absent. A weighted graph attaches a number to each edge, and each layout adapts differently:

- In a **matrix** the cell holds the weight. A plain `int` cannot say "no edge" if 0 is a legal weight, so use `std::optional<int>`: a value that either holds an `int` or holds nothing. `has_value()` asks whether it holds one, and `*cell` reads it.
- In a **list** each neighbor is stored together with its weight. A `std::map` from neighbor to weight does this and still answers "is there an edge?" with `count`.
- In an **edge list** each entry becomes a triple, such as `(from, to, weight)`.

```cpp
#include <iostream>
#include <map>
#include <optional>
#include <string>
#include <vector>

int main() {
  // Matrix: vertices are numbered 0 = NYC, 1 = CHI, 2 = LA.
  // An empty optional means "no edge"; a stored value is the weight.
  std::vector<std::vector<std::optional<int>>> matrix(
      3, std::vector<std::optional<int>>(3));
  matrix[0][1] = 790;
  matrix[1][0] = 790;
  matrix[1][2] = 2015;
  matrix[2][1] = 2015;

  // List: each vertex maps to its neighbors, and each neighbor to a weight.
  std::map<std::string, std::map<std::string, int>> list;
  list["NYC"]["CHI"] = 790;
  list["CHI"]["NYC"] = 790;
  list["CHI"]["LA"] = 2015;
  list["LA"]["CHI"] = 2015;

  std::cout << "matrix CHI-LA: edge=" << matrix[1][2].has_value()
            << " weight=" << *matrix[1][2] << "\n";
  std::cout << "matrix NYC-LA: edge=" << matrix[0][2].has_value() << "\n";
  std::cout << "list CHI-LA: weight=" << list.at("CHI").at("LA") << "\n";
  std::cout << "list NYC-LA: edge=" << list.at("NYC").count("LA") << "\n";
  return 0;
}
```

```output
matrix CHI-LA: edge=1 weight=2015
matrix NYC-LA: edge=0
list CHI-LA: weight=2015
list NYC-LA: edge=0
```

The `list.at("NYC").count("LA")` lookup is the safe form. Writing `list["NYC"]["LA"]` to test for an edge would create one, with weight 0.

## Choosing a layout

Let V be the number of vertices, E the number of edges, and `d` the number of neighbors of the vertex in question.

| | Adjacency matrix | Adjacency list | Edge list |
| --- | --- | --- | --- |
| Memory | V × V cells, always | V entries plus E (directed) or 2E (undirected) neighbor entries | E pairs |
| Is there an edge a to b? | Read one cell | Find a's entry, then search its neighbors (fast with a set, up to `d` steps with a list or vector) | Scan all E edges |
| Neighbors of v | Scan a row: V cells | Read v's entry: `d` neighbors | Scan all E edges |
| Add an edge | Set one or two cells | Insert into one or two neighbor sets | Append one pair |
| Add a vertex | Add a row and a column to the grid | Create one empty entry | Nothing to store |
| Remove a vertex | Erase a row and a column, renumber | Erase its entry and its name from the other entries | Scan and filter |

The matrix pays for its fast edge lookup with memory. A simple undirected graph can have at most V(V - 1) / 2 edges, but the matrix reserves V × V cells, so most of them are wasted when the graph is **sparse**, meaning it has few edges compared with the possible number. Picture a network of 10,000 users with about 50 friends each. That is 250,000 friendships. The list stores about 500,000 neighbor entries, while the matrix stores 100,000,000 cells, which at 4 bytes per `int` is roughly 400 MB. For a **dense** graph, where most pairs are connected, the list has no memory advantage and the matrix's constant-time lookup wins.

A rule of thumb: use an adjacency list for graphs that are sparse or that change often, since it stores only real edges and makes vertex changes cheap. Use a matrix when the graph is dense, small, or when "is there an edge from a to b?" dominates the work. Most graph algorithms spend their time asking for the neighbors of a vertex, which costs `d` with a list and V with a matrix, so the list is the usual default.

### Counting edges and degrees from a layout

How you read E out of a layout depends on the layout and on whether the graph is directed.

- **Matrix, directed:** E is the number of 1s. The out-degree of vertex `i` is the sum of row `i`, and the in-degree is the sum of column `i`.
- **Matrix, undirected:** every edge fills two cells, so the number of 1s is 2E. Count the 1s and halve it, or count only the cells above the diagonal. The degree of `i` is the sum of row `i`.
- **List:** the sizes of the lists add up to E for a directed graph and 2E for an undirected graph. The out-degree of a vertex is the size of its list. The in-degree has to be found by counting how many lists contain the vertex.

## Converting between layouts

Because every layout holds the same information, converting is mechanical: read the source through its own structure and write the target through its own. The functions below use plain containers and take the vertex labels in matrix order. (An edge list needs a `directed` flag as well, so that an undirected edge is stored once, not twice.)

```cpp
#include <cstddef>
#include <iostream>
#include <map>
#include <set>
#include <string>
#include <utility>
#include <vector>

using Matrix = std::vector<std::vector<int>>;
using AdjList = std::map<std::string, std::set<std::string>>;
using EdgeList = std::vector<std::pair<std::string, std::string>>;

// labels[i] is the name of row i and column i of the matrix.

AdjList EdgeListToList(const std::vector<std::string>& labels,
                       const EdgeList& edges, bool directed) {
  AdjList list;
  for (const std::string& label : labels) {
    list[label];  // every vertex gets an entry, even one with no edges
  }
  for (const auto& edge : edges) {
    list[edge.first].insert(edge.second);
    if (!directed) {
      list[edge.second].insert(edge.first);
    }
  }
  return list;
}

Matrix ListToMatrix(const std::vector<std::string>& labels, const AdjList& list) {
  std::map<std::string, std::size_t> index_of;
  for (std::size_t i = 0; i < labels.size(); ++i) {
    index_of[labels[i]] = i;
  }
  Matrix matrix(labels.size(), std::vector<int>(labels.size(), 0));
  for (const auto& entry : list) {
    for (const std::string& neighbor : entry.second) {
      matrix[index_of.at(entry.first)][index_of.at(neighbor)] = 1;
    }
  }
  return matrix;
}

AdjList MatrixToList(const std::vector<std::string>& labels, const Matrix& matrix) {
  AdjList list;
  for (std::size_t i = 0; i < labels.size(); ++i) {
    list[labels[i]];
    for (std::size_t j = 0; j < labels.size(); ++j) {
      if (matrix[i][j] == 1) {
        list[labels[i]].insert(labels[j]);
      }
    }
  }
  return list;
}

EdgeList ListToEdgeList(const AdjList& list, bool directed) {
  EdgeList edges;
  for (const auto& entry : list) {
    for (const std::string& neighbor : entry.second) {
      // An undirected edge appears under both endpoints; keep it once.
      if (directed || entry.first < neighbor) {
        edges.push_back({entry.first, neighbor});
      }
    }
  }
  return edges;
}

int main() {
  const std::vector<std::string> labels = {"A", "B", "C", "D", "E"};
  const EdgeList edges = {{"A", "B"}, {"A", "C"}, {"B", "D"}, {"C", "D"}, {"D", "E"}};

  const AdjList list = EdgeListToList(labels, edges, false);
  const Matrix matrix = ListToMatrix(labels, list);

  std::cout << "matrix:\n";
  int ones = 0;
  for (const auto& row : matrix) {
    for (std::size_t j = 0; j < row.size(); ++j) {
      std::cout << (j == 0 ? "" : " ") << row[j];
      ones += row[j];
    }
    std::cout << "\n";
  }
  std::cout << "ones in matrix: " << ones << " (edges: " << edges.size() << ")\n";

  const AdjList back = MatrixToList(labels, matrix);
  std::cout << "round trip equal: " << (back == list ? "yes" : "no") << "\n";

  std::cout << "edge list:";
  for (const auto& edge : ListToEdgeList(back, false)) {
    std::cout << " " << edge.first << "-" << edge.second;
  }
  std::cout << "\n";
  return 0;
}
```

```output
matrix:
0 1 1 0 0
1 0 0 1 0
1 0 0 1 0
0 1 1 0 1
0 0 0 1 0
ones in matrix: 10 (edges: 5)
round trip equal: yes
edge list: A-B A-C B-D C-D D-E
```

Three details are worth noticing. First, the matrix has 10 ones for 5 edges, because each undirected edge fills two cells. Second, going from a list or matrix to an edge list, `entry.first < neighbor` keeps only one of the two copies of each undirected edge, and a directed graph keeps all of them. Third, `ListToMatrix` builds a `label -> index` map first, so each neighbor is placed with a lookup instead of a search through `labels`, and the matrix and the list convert back and forth without loss, which the "round trip equal" line confirms.

## Recap

- A graph can be stored in more than one layout. The choice decides how much memory the graph uses and which operations are cheap.
- An **adjacency matrix** is a V × V grid. Cell `[i][j]` says whether there is an edge from `i` to `j`. Edge lookup is one cell; neighbors need a row scan; memory is V × V regardless of E. An undirected graph gives a symmetric matrix with 2E ones.
- An **adjacency list** maps each vertex to its neighbors, for example `std::map<std::string, std::set<std::string>>`. Memory is V + E (or V + 2E), and neighbors are stored directly. Edge lookup means searching one vertex's neighbors.
- An **edge list** is a `std::vector` of pairs. It is compact and good for input and output, but every query scans all the edges.
- An undirected edge is stored in two places (two cells, or two lists) in a matrix or a list, and once in an edge list. Forgetting one side is a common bug.
- Adding a vertex is cheap in a list and costly in a matrix, which needs a new row and a new column. Removing a vertex from a matrix also renumbers later vertices.
- Use `.at()`, `.find()`, or `.count()` for lookups in a map. `operator[]` inserts a missing key.
- Weights go in the matrix cells as `std::optional<int>`, in the list as a neighbor-to-weight map, and as a third field in an edge list.
- Sparse graphs favor the list; dense graphs or heavy edge lookup favor the matrix. Conversions are mechanical and let you check one layout against another.
