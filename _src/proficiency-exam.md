A free, unofficial guide to the CS 128 proficiency exam at the University of Illinois (UIUC), also called the prof exam or prof test. It covers what the exam looks like, what to study, and which lessons and practice questions go with each topic.

## Dates and format

| | |
| --- | --- |
| **Next exams** | January 15 to 20, 2027, but not on January 18 |
| **Where** | In person, at the Computer-Based Testing Facility (CBTF) |
| **Length** | Three hours |
| **Written questions** | Multiple choice, matching, fill in the blank and free response, with one attempt each |
| **Programming questions** | Written in VS Code in the browser, with as many attempts as you want. A 2023 student guide says to expect two or three |
| **To pass** | At least a B- |
| **Results** | Right away, because the exam is graded automatically |

The dates come from the [official proficiency exam page](https://proficiency.cs.illinois.edu/), which also has the sign-up links. The question types and the passing grade come from the course's [exam information page](https://cs128.org/2022a/proficiency-exam-information-277), last written for Spring 2023. Check both before you sign up, because details change. The CS 124, CS 128 and CS 225 exams have to be taken in that order.

## What to study

The course publishes a topic list but no study materials. Here is that list, with the lessons on this site that cover each part.

| Topic | Lessons |
| --- | --- |
| Command line, compiling, `make`, git | [Command line](lesson:14), [compiling](lesson:15), [make](lesson:21), [git](lesson:22) |
| Debugging and memory tools | [Line-by-line debugging](lesson:18), [AddressSanitizer and Valgrind](lesson:53), [more memory tools](lesson:54) |
| Testing | [Catch2](lesson:29), [test-driven development](lesson:30) |
| Types and conversions | [Types and values](lesson:2), [conversions](lesson:3) |
| Input, output and files | [Basic input/output](lesson:17), [streams](lesson:35), [stream states](lesson:36) |
| Classes, inheritance, polymorphism | [Classes](lesson:31), [inheritance](lesson:62), [polymorphism](lesson:64) |
| Templates | [Function templates](lesson:49), [class templates](lesson:51) |
| Memory and the rules of zero, three and five | [The stack](lesson:38), [the free store](lesson:39), [copy semantics](lesson:47), [move semantics](lesson:78) |
| Vectors, lists and trees | [Arrays under the hood](lesson:42), [linked lists](lesson:44), [doubly linked lists](lesson:46), [building a BST](lesson:73), [BST remove](lesson:75) |
| Graphs | [Introduction](lesson:67), [adjacency lists and matrices](lesson:68), [graph algorithms](lesson:70) |
| Functional programming | [Lambdas and standard algorithms](lesson:77) |
| Smart pointers | [unique_ptr, shared_ptr and weak_ptr](lesson:79) |
| Design patterns | [Strategy, factory, observer, mediator](lesson:80), [iterators](lesson:58) |

**Not covered in the lessons:** SQLite, binary file streams and MemorySanitizer. All three are on the Spring 2023 list, so the [practice tests](practice-tests.html) ask about them and explain the answers. The [HKN student guide](https://wiki.hkn.illinois.edu/proficiency%20exams/CS128), written in July 2023, says the course has stopped covering SQLite.

## How to prepare

1. **Find your gaps first.** Go to the drill at the end of each lesson and answer it before you read. If you get everything right, move on. If not, read the lesson.
2. **Write code every day.** The HKN guide says programming questions make up most of the score. Do the four problems at the end of each lesson in VS Code, since the exam uses it too.
3. **Rebuild the data structures from memory.** Write a linked list, a vector and a binary search tree, each with a destructor and copy operations. Run them with AddressSanitizer until it reports nothing.
4. **Take the seven practice tests.** [They](practice-tests.html) cover every topic on the list between them, and the last one is a full three-hour mock exam. Each has 16 multiple-choice questions and 3 longer ones.
5. **Come back to what you missed.** The [review page](review.html) brings your missed questions back until you know them.

## Practice questions

These six are from the lessons. Decide on an answer before you open it.

@@SAMPLES@@

There are over a thousand more in [the lessons](index.html), and 112 new ones in the [practice tests](practice-tests.html).

## Common questions

### Is this an official study guide?

No. It is a student project and is not connected to the University of Illinois or the CS 128 staff.

### Are these real exam questions?

No. Every question was written for this site. They practice the same topics.

### How hard is it?

The HKN guide calls it the most difficult proficiency exam at Illinois. It suggests a lot of studying only if you want to graduate early, or if you already know modern C++.

### Does passing let you take CS 225 right away?

Not by itself. According to the HKN guide, CS 225 needs both CS 128 and CS 173, so you would need credit for CS 173 too.

### What happens if you fail?

The HKN guide says there is no penalty, so it can be worth trying. You would take CS 128 as usual.

### Do I need to know C++ already?

You need to know it by exam day. The exam covers a whole semester of the course, and the lessons here start from the first program.
