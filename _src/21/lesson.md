---
summary: make reads a Makefile of rules and uses file modification times to rebuild only the parts of a project that are out of date, replacing long compiler commands with one short command.
---

## Why make exists

Early in the course, one `clang++` command compiled a whole program. A real project is split into several source files and headers, and building it by hand gets tedious fast. Here is a small project:

```text
project/
├── Makefile
├── includes/
│   └── greeter.hpp
├── src/
│   ├── main.cc
│   └── greeter.cc
├── obj/
└── bin/
```

To build it you first compile each `.cc` file into an **object file**, which is machine code that has not been joined into a program yet. Then you link the object files into one executable:

```console
$ clang++ -std=c++20 -I includes -Wall -Wextra -pedantic -c src/main.cc -o obj/main.o
$ clang++ -std=c++20 -I includes -Wall -Wextra -pedantic -c src/greeter.cc -o obj/greeter.o
$ clang++ obj/main.o obj/greeter.o -o bin/greet
```

In these commands, `-c` means "compile only, do not link", `-o` names the output file, and `-I includes` tells the compiler where to find your headers.

Typing that is annoying, but the bigger problem is deciding what to rebuild. If you edit only `main.cc`, `greeter.o` is still correct and recompiling it wastes time. If you edit `greeter.hpp`, which both source files include, both objects are now out of date. Keeping track of that by hand does not scale.

**make** is a tool that does the bookkeeping. You describe, in a file named `Makefile`, which files are built from which other files and the command that builds each one. Then you run `make`, and it works out what needs rebuilding and runs only those commands.

## Rules: target, dependencies, recipe

A Makefile is a list of **rules**. Each rule has this shape:

```make
target: dependencies
	command
```

- The **target** is the file the rule creates, such as `obj/greeter.o`, or the name of an action, such as `clean`.
- The **dependencies** (also called prerequisites) are the files the target is built from. They come after the colon, separated by spaces.
- The **command** (also called the recipe) is the shell command that builds the target.

Here is one rule from our project:

```make
obj/greeter.o: src/greeter.cc includes/greeter.hpp
	clang++ -std=c++20 -I includes -Wall -Wextra -pedantic -c src/greeter.cc -o obj/greeter.o
```

It says: `obj/greeter.o` is built from `src/greeter.cc` and `includes/greeter.hpp`, and this is the command that builds it.

!!! warning "Common mistake: spaces instead of a tab"
    The command line must start with a single **tab** character. Spaces do not work, even though they look identical in most editors. If you use spaces, make stops with an error about a "missing separator". Check your editor's settings if the Tab key inserts spaces.

## How make decides what to rebuild

make compares **modification times**, the timestamp the file system keeps for each file's last change. For each target it asks three questions in order:

1. Does the target file exist? If not, run the command.
2. Is any dependency newer than the target? If so, the target is out of date. Run the command.
3. Otherwise the target is up to date. Do nothing.

There is a second half to this. Before make can compare a target with its dependencies, it first makes sure each dependency is up to date, by applying the same three questions to the rules that build them. So make works through the whole chain, building the deepest things first.

For our project:

```text
bin/greet
├── obj/main.o
│   ├── src/main.cc
│   └── includes/greeter.hpp
└── obj/greeter.o
    ├── src/greeter.cc
    └── includes/greeter.hpp
```

If you touch `src/main.cc`, only `obj/main.o` is older than its dependencies. Rebuilding it makes it newer than `bin/greet`, so `bin/greet` is relinked. `obj/greeter.o` is untouched. If you touch `includes/greeter.hpp`, both object files are out of date, and so is the executable.

You can ask make what it would do without doing it by adding `-n` (a dry run). make prints the commands and runs none of them:

```console
$ make -n
```

## Writing the Makefile

Here is the complete Makefile for the project. The very first rule is the **default target**: it is what `make` builds when you run it with no arguments.

```make
bin/greet: obj/main.o obj/greeter.o
	clang++ obj/main.o obj/greeter.o -o bin/greet

obj/main.o: src/main.cc includes/greeter.hpp
	clang++ -std=c++20 -I includes -Wall -Wextra -pedantic -c src/main.cc -o obj/main.o

obj/greeter.o: src/greeter.cc includes/greeter.hpp
	clang++ -std=c++20 -I includes -Wall -Wextra -pedantic -c src/greeter.cc -o obj/greeter.o

.PHONY: clean
clean:
	rm -rf bin/* obj/*
```

The file is named `Makefile`, sits in the project's root directory, and you run `make` from that directory. The `bin/` and `obj/` directories must already exist, because make does not create them. In this project `main.cc` calls a function `Greeting` from `greeter.cc` and prints the result. Here is a session starting from empty `obj/` and `bin/`:

```console
$ make
clang++ -std=c++20 -I includes -Wall -Wextra -pedantic -c src/main.cc -o obj/main.o
clang++ -std=c++20 -I includes -Wall -Wextra -pedantic -c src/greeter.cc -o obj/greeter.o
clang++ obj/main.o obj/greeter.o -o bin/greet
$ ./bin/greet
Hello, make!
$ make
make: 'bin/greet' is up to date.
```

make prints each command as it runs it. Nothing existed the first time, so it ran all three commands, with the objects first because the executable depends on them, and in the order the dependencies are listed. The second `make` found nothing out of date.

Now edit `src/main.cc` and save. Only the changed source is compiled again, and then the executable is relinked:

```console
$ make
clang++ -std=c++20 -I includes -Wall -Wextra -pedantic -c src/main.cc -o obj/main.o
clang++ obj/main.o obj/greeter.o -o bin/greet
```

You can also name a target: `make obj/greeter.o` builds only that object (and anything it depends on), and `make bin/greet` builds the whole program.

!!! warning "Common mistake: forgetting a header in the dependency list"
    Suppose the rule for `obj/main.o` listed only `src/main.cc`. When you edit `greeter.hpp`, make sees that `main.cc` and `main.o` are unchanged and does not recompile it. Your program is then built from an old copy of the header, and the symptom is baffling: you changed the code and the behavior did not change. List every file the source file includes, including headers that are only included indirectly through other headers.

## Phony targets

Not every target is a file. `clean` is an action: it deletes the build products so the next `make` starts from scratch. The `.PHONY` line tells make that `clean` is a **phony target**, a name that does not correspond to a file.

```make
.PHONY: clean
clean:
	rm -rf bin/* obj/*
```

You run it with `make clean`, and the recipe removes everything inside `bin/` and `obj/` without deleting the directories themselves.

The declaration matters because make normally asks "does a file called `clean` exist, and is it newer than its dependencies?". `clean` has no dependencies, so if a file named `clean` ever appeared in the directory, make would decide the target was up to date and refuse to run the recipe. A phony target is always run when you ask for it, whatever files exist.

A common convention is a phony rule near the top, often called `all` or `exec`, that depends on the executable. It makes plain `make` build the whole program no matter how the other rules are ordered:

```make
.PHONY: all clean

all: bin/greet
```

A rule like `all` has no command. It exists only to give make a name for "everything". Lines such as `.PHONY: ...` that begin with a dot are special declarations and never count as the default target.

## Variables

The compiler name and flags appear in every command. If you want to add `-g` or switch compilers, you do not want to edit every line. A make **variable** gives a value a name:

```make
CXX = clang++
CXX_FLAGS = -std=c++20 -I includes -Wall -Wextra -Werror -pedantic -g
```

You use a variable by writing `$(NAME)`, and make replaces it with the stored text before running the command. make also provides **automatic variables**, which are filled in separately for each rule:

| Variable | Meaning in the current rule |
| --- | --- |
| `$@` | The target |
| `$<` | The first dependency |
| `$^` | All the dependencies, separated by spaces |

The Makefile rewritten with variables:

```make
CXX = clang++
CXX_FLAGS = -std=c++20 -I includes -Wall -Wextra -Werror -pedantic -g

bin/greet: obj/main.o obj/greeter.o
	$(CXX) $(CXX_FLAGS) $^ -o $@

obj/main.o: src/main.cc includes/greeter.hpp
	$(CXX) $(CXX_FLAGS) -c $< -o $@

obj/greeter.o: src/greeter.cc includes/greeter.hpp
	$(CXX) $(CXX_FLAGS) -c $< -o $@

.PHONY: clean
clean:
	rm -rf bin/* obj/*
```

In the first rule, `$^` becomes `obj/main.o obj/greeter.o` and `$@` becomes `bin/greet`. In the second rule, `$<` becomes `src/main.cc` and `$@` becomes `obj/main.o`. `$<` is the **first** dependency, so write the `.cc` file first in each object rule. If you listed the header first, `$<` would be the header and the compiler would be asked to compile it.

## Common errors

| What you see | Cause | Fix |
| --- | --- | --- |
| `Makefile:5: *** missing separator.  Stop.` | A command line starts with spaces, not a tab. | Replace the leading spaces with one tab. Newer versions of make may add a hint about tabs. |
| `make: *** No rule to make target 'obj/greeter.o', needed by 'bin/greet'.  Stop.` | A dependency has no rule and does not exist as a file: a typo, a wrong path, or a missing rule. | Check the spelling and path in the dependency list, and that `src/greeter.cc` really exists or that a rule builds the target. |
| `make: 'bin/greet' is up to date.` or `make: Nothing to be done for 'all'.` | Not an error. The target is not older than its dependencies. The second wording appears for a target with no command. | If you expected a rebuild, check that you saved the file and that it is listed as a dependency. |
| `undefined reference to ...` or a similar linker message about a missing symbol | The link command does not include the object file that defines the function. | Add the object file to the dependencies and to the link command. |
| `clang++` says it is unable to open the output file | The `obj/` or `bin/` directory does not exist. | Create it with `mkdir -p obj bin`. |

make's messages quote names with `'like this'` in recent versions. Older versions print `` `like this' `` instead. The meaning is the same.

If a rebuild fails to happen when it should, `make clean` followed by `make` builds everything from scratch and tells you whether the problem is a missing dependency or something else.

## Recap

- A **Makefile** is a list of rules: `target: dependencies`, followed by a command line that starts with a **tab**.
- The **target** is the file (or action) to build, the **dependencies** are what it is built from, and the **command** builds it.
- make rebuilds a target if it does not exist or if any dependency has a newer **modification time**. Otherwise it does nothing. It first brings every dependency up to date, so changes ripple up the chain.
- Running `make` with no arguments builds the **first** target. `make name` builds the named target, and `make -n` prints the commands without running them.
- List every file a source file includes as dependencies of its object file, or edits to a header will not trigger a rebuild.
- A **phony** target such as `clean` is declared with `.PHONY` and always runs when requested, even if a file with that name exists.
- Variables are written `NAME = value` and used as `$(NAME)`. In a rule, `$@` is the target, `$<` is the first dependency, and `$^` is all dependencies.
- `obj/` and `bin/` must exist before you build. make does not create directories.
