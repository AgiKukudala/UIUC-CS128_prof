#include <cstddef>
#include <iterator>
#include <string>

template <typename T>
struct Node {
  T data;
  Node<T>* next = nullptr;
  Node(T value) : data(value) {}
};

template <typename T>
class SLLIterator {
 public:
  using iterator_category = std::forward_iterator_tag;
  using iterator_concept = std::forward_iterator_tag;
  using value_type = T;
  using difference_type = std::ptrdiff_t;
  using pointer = T*;
  using reference = T&;

  SLLIterator() = default;
  SLLIterator(Node<T>* node) : node_(node) {}

  reference operator*() const { return node_->data; }
  // your operator-> here

  SLLIterator& operator++() {
    node_ = node_->next;
    return *this;
  }

  SLLIterator operator++(int) {
    SLLIterator old = *this;
    ++(*this);
    return old;
  }

  bool operator==(const SLLIterator& other) const { return node_ == other.node_; }
  bool operator!=(const SLLIterator& other) const { return !(*this == other); }

 private:
  Node<T>* node_ = nullptr;
};

template <typename T>
class SinglyLinkedList {
 public:
  SinglyLinkedList() = default;
  ~SinglyLinkedList() {
    while (head_ != nullptr) {
      Node<T>* next = head_->next;
      delete head_;
      head_ = next;
    }
  }
  SinglyLinkedList(const SinglyLinkedList&) = delete;
  SinglyLinkedList& operator=(const SinglyLinkedList&) = delete;

  void PushFront(const T& value) {
    Node<T>* node = new Node<T>(value);
    node->next = head_;
    head_ = node;
    ++size_;
  }

  unsigned int Size() const { return size_; }

  SLLIterator<T> begin() { return SLLIterator<T>(head_); }
  SLLIterator<T> end() { return SLLIterator<T>(nullptr); }

 private:
  Node<T>* head_ = nullptr;
  unsigned int size_ = 0;
};

struct Book {
  std::string title;
  int pages;
};

unsigned int RenameAll(SinglyLinkedList<Book>& list,
                       const std::string& from, const std::string& to) {
  // your code here
}
