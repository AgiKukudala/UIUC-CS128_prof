#include <cstddef>
#include <iterator>
#include <type_traits>

template <typename T>
struct Node {
  T data;
  Node<T>* next = nullptr;
  Node(T value) : data(value) {}
};

// your QueueIterator class template here
template <typename T, bool IsConst = false>
class QueueIterator {
 public:

 private:
  Node<T>* node_ = nullptr;
};

template <typename T>
class Queue {
 public:
  Queue() = default;
  ~Queue() {
    while (head_ != nullptr) {
      Pop();
    }
  }
  Queue(const Queue&) = delete;
  Queue& operator=(const Queue&) = delete;

  void Push(const T& value) {
    Node<T>* node = new Node<T>(value);
    if (tail_ == nullptr) {
      head_ = node;
    } else {
      tail_->next = node;
    }
    tail_ = node;
    ++size_;
  }

  void Pop() {
    if (head_ == nullptr) {
      return;
    }
    Node<T>* old = head_;
    head_ = head_->next;
    if (head_ == nullptr) {
      tail_ = nullptr;
    }
    delete old;
    --size_;
  }

  unsigned int Size() const { return size_; }

  // your iterator types, begin(), end(), their const versions, cbegin() and cend() here

 private:
  Node<T>* head_ = nullptr;
  Node<T>* tail_ = nullptr;
  unsigned int size_ = 0;
};
