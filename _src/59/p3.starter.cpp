#include <cstddef>
#include <iterator>
#include <type_traits>

template <typename T>
struct Node {
  T data;
  Node<T>* next = nullptr;
  Node(T value) : data(value) {}
};

template <typename T>   // add the second template parameter
class SLLIterator {
 public:
  using iterator_category = std::forward_iterator_tag;
  using iterator_concept = std::forward_iterator_tag;
  using value_type = T;
  using difference_type = std::ptrdiff_t;
  using pointer = T*;       // change this
  using reference = T&;     // change this

  SLLIterator() = default;
  SLLIterator(Node<T>* node) : node_(node) {}

  reference operator*() const { return node_->data; }
  pointer operator->() const { return &(node_->data); }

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
  using iterator = SLLIterator<T>;
  // your const_iterator here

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

  iterator begin() { return iterator(head_); }
  iterator end() { return iterator(nullptr); }
  // your four const functions here

 private:
  Node<T>* head_ = nullptr;
  unsigned int size_ = 0;
};
