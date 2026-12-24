---
summary: The command line lets you inspect, move around, and reorganize files by typing commands; this lesson covers the prompt, paths, and the core commands for listing, reading, creating, copying, moving, and deleting.
---

## Why the command line

The development environment for this course is a container: a small Linux machine running inside your computer. It has no desktop, no file browser, and no mouse-driven menus. The only way to talk to it is by typing. Compiling a program, running it, checking your files, and using git all start with a line of text typed into a **terminal** (the window) and read by the **shell** (the program, here `bash`, that interprets what you type).

A **command** is one line of text: the name of a program, followed by **arguments** that say what to work on. Arguments that start with `-` are called **options** or **flags**, and they change how the command behaves. Spaces separate the parts.

```text
ls -a Documents
│  │  └── argument: which directory to list
│  └───── option: also show hidden entries
└──────── command name
```

When you press Enter, the shell runs the command, prints anything it produces on the lines below, and shows a fresh prompt. If a command fails, it prints an error message, usually changes nothing, and the shell waits for your next command. There is no trash can and no undo, so the habits at the end of this lesson matter.

In the console listings below, a line that starts with `$ ` is something you type (without the `$`), and lines without it are what the computer prints back.

## The prompt

The **prompt** is the text the shell prints to say it is ready for input. In this course it looks like this:

```console
coder@localhost:~$
```

| Part | In the example | Meaning |
| --- | --- | --- |
| Username | `coder` | The account you are logged in as |
| Hostname | `localhost` | The name of the machine you are on |
| Working directory | `~` | The folder your commands act on by default |
| Cursor symbol | `$` | Marks where you type |

The **working directory** (also called the current directory) is the folder you are "standing in". Whenever a command needs a file and you give only its name, the shell looks in the working directory. A **directory** is the command-line word for what a graphical interface calls a folder.

The `~` (tilde) is shorthand for your **home directory**, the folder that belongs to your account and where a new terminal starts. For the user `coder` the home directory is `/home/coder`. After you move into a folder called `cs128` inside it, the prompt becomes `coder@localhost:~/cs128$`. The prompt's exact layout differs between systems, but the same three facts (who, where, which folder) are always in it.

## Looking around: `pwd`, `ls`, `cat`

Three commands answer "where am I, what is here, and what does it say?"

`pwd` (print working directory) prints the full location of the directory you are in:

```console
$ pwd
/home/coder
```

`ls` lists the names of the files and directories in the working directory:

```console
$ ls
cs128  howdy.txt  photos
```

Give `ls` a path and it lists that directory instead, without moving you there: `ls cs128` shows what is inside `cs128`. In a terminal, `ls` packs names into columns. When its output goes somewhere that is not a terminal (a file, another program), it prints one name per line, and `ls -1` asks for that format explicitly. The practice problems use `ls -1` so that each name sits on its own line.

Names that begin with a `.` are **hidden**. Hidden does not mean secret or encrypted; those names are just left out of the normal listing. Programs keep configuration in hidden files (`.bashrc`, `.profile`, `.ssh`) so that it does not clutter your view and is harder to disturb by accident. The `-a` option (all) shows them:

```console
$ ls -a
.  ..  .bashrc  .profile  cs128  howdy.txt  photos
```

Two extra entries appear with `-a`: `.` is the directory itself and `..` is its parent. The next section explains why those exist.

A note on ordering: `ls` sorts names, but the sorting rules differ between systems (some ignore case, some put uppercase letters first). The problems in this lesson use plain ASCII order: names starting with `.` first, then digits, then uppercase letters, then lowercase letters.

`cat` prints the contents of a file:

```console
$ cat howdy.txt
Howdy, World!
```

Use it on small text files. On a large file it will scroll thousands of lines past you.

## Absolute and relative paths

A **path** is the written address of a file or directory. The whole file system is one tree. Its top is the **root directory**, written `/`, and every other directory hangs below it:

```text
/
└── home
    └── coder                   <- home directory, written ~
        ├── .bashrc
        ├── .profile
        ├── cs128
        │   ├── hw1
        │   │   └── main.cc
        │   └── notes.txt
        ├── howdy.txt
        └── photos
```

An **absolute path** starts with `/` and spells out every step from the root. It means the same thing no matter where you are standing: `/home/coder/cs128/notes.txt`.

A **relative path** does not start with `/`. It is read starting from the working directory. If you are in `/home/coder`, then `cs128/notes.txt` is the same file as the absolute path above. Three special names make relative paths flexible:

| Name | Meaning |
| --- | --- |
| `.` | The working directory itself |
| `..` | The parent of the working directory |
| `~` | Your home directory (the shell replaces it with the absolute path) |

So `./howdy.txt` and `howdy.txt` are the same relative path, and `..` lets you climb. Here is how the same file, `main.cc`, is written from three different working directories:

| Working directory | A path to `main.cc` |
| --- | --- |
| `/home/coder` | `cs128/hw1/main.cc` |
| `/home/coder/cs128/hw1` | `main.cc` or `./main.cc` |
| `/home/coder/photos` | `../cs128/hw1/main.cc` (up one level, then down) |
| anywhere | `~/cs128/hw1/main.cc` or `/home/coder/cs128/hw1/main.cc` |

`..` can be chained: `../..` is the grandparent. As a rule of thumb, use a relative path when the target is close to where you are, and an absolute (or `~`) path when it is far away or you want it to work regardless of where you stand.

## Changing directories with `cd`

`cd` (change directory) moves the working directory. It prints nothing when it works; the only evidence is the new prompt.

```console
coder@localhost:~$ cd cs128
coder@localhost:~/cs128$ cd hw1
coder@localhost:~/cs128/hw1$ cd ..
coder@localhost:~/cs128$ cd ~/photos
coder@localhost:~/photos$ cd
coder@localhost:~$
```

Read the sequence: `cd cs128` is a relative path down one level, `cd ..` climbs one level, `cd ~/photos` is a home-based path that works from anywhere, and `cd` with no argument goes straight home. If the path does not exist, or names a file instead of a directory, `cd` prints an error and you stay where you are.

Two habits save time. Press Tab after typing the first few letters of a name and the shell completes it. Press the up arrow to bring back the previous command.

## Creating things: `mkdir` and `touch`

`mkdir name` (make directory) creates a new, empty directory. `touch name` creates a new, empty file; if the file already exists, `touch` only updates its last-modified time and leaves the contents alone.

```console
$ mkdir backup
$ touch todo.txt
$ ls
backup  cs128  howdy.txt  photos  todo.txt
```

`mkdir` creates one level at a time: `mkdir a/b` fails if `a` does not exist yet. (`mkdir -p a/b` creates both.) It also fails if the name is already taken.

## Copying, moving, and renaming: `cp` and `mv`

`cp source destination` makes a copy. `mv source destination` moves the original, and it is also how you rename, because renaming a file just means giving it a new path. Both commands decide what to do by looking at the destination:

| The destination is... | `cp` / `mv` does this |
| --- | --- |
| An existing directory | Puts the file inside it, keeping its name |
| An existing file | Replaces that file, silently |
| A name that does not exist yet | Creates it: a copy (`cp`) or the original under a new name (`mv`) |

```console
$ mv howdy.txt cs128
$ mv todo.txt tasks.txt
$ cp tasks.txt backup
$ ls
backup  cs128  photos  tasks.txt
$ ls backup
tasks.txt
```

The first command moved `howdy.txt` into the existing directory `cs128`. The second renamed `todo.txt`, because `tasks.txt` did not exist. The third copied `tasks.txt` into `backup`, and the original stays where it was.

To copy a directory you must add the `-r` (recursive) option, which copies everything inside it too. Without `-r`, `cp` refuses.

```console
$ cp cs128 cs128-copy
cp: -r not specified; omitting directory 'cs128'
$ cp -r cs128 cs128-copy
```

(The exact wording of an error message differs from one system to the next.)

The same rule about destinations applies. If `cs128-copy` does not exist, it is created as a copy of `cs128`. If it already exists as a directory, running the command again puts the copy inside it, as `cs128-copy/cs128`.

!!! warning "Common mistake: a typo turns a move into a rename"
    `mv notes.txt Documents` moves the file into `Documents` only if a directory called `Documents` exists. Typo the name as `Documnts` and nothing complains: the file is quietly renamed to `Documnts`. Run `ls` afterwards to check that the result is what you meant.

## Deleting: `rm` and `rmdir`

`rm path` (remove) deletes a file. It is permanent: the file does not go to a trash can. `rmdir path` removes a directory, but only an empty one; if anything is inside, it refuses with an error such as `Directory not empty`. `rm` on a directory also refuses.

```console
$ ls backup
tasks.txt
$ rmdir backup
rmdir: failed to remove 'backup': Directory not empty
$ rm backup/tasks.txt
$ rmdir backup
$ ls
cs128  cs128-copy  photos  tasks.txt
```

!!! danger "rm cannot be undone"
    There is a form, `rm -r`, that deletes a directory together with everything inside it. It is not needed in this lesson, and one wrong path can wipe out a project. Until you are fluent, delete things one at a time, and run `ls` on the path first to confirm it is what you think it is.

## Habits that keep you safe

- **Look before you act.** Check the prompt or run `pwd` to confirm where you are, and `ls` to confirm what is there, before `mv`, `cp`, or `rm`.
- **Check after you act.** The commands that change things print nothing on success. Run `ls` to see the result.
- **Quote names with spaces.** The shell splits a command at spaces, so `cat my notes.txt` looks like two files. Write `cat "my notes.txt"`, or better, avoid spaces in names.
- **Remember that overwriting is silent.** `cp a.txt b.txt` and `mv a.txt b.txt` replace `b.txt` without asking if it already exists.
- **A failed command is not retried.** If `mkdir a/b` fails because `a` is missing, the next command in your list still runs against a tree you did not expect. Read each error message.

## Recap

- The **shell** reads a command: a program name, then options (starting with `-`) and arguments, separated by spaces.
- The prompt `coder@localhost:~$` shows the **username**, **hostname**, **working directory**, and a cursor symbol. `~` stands for your home directory.
- `pwd` prints the working directory, `ls` lists names (`-a` includes hidden ones that start with `.`, `-1` prints one per line), and `cat file` prints a file's contents.
- An **absolute path** starts with `/` and works from anywhere. A **relative path** starts from the working directory; `.` is here, `..` is the parent, and `~` is home.
- `cd path` changes the working directory; `cd ..` goes up one level and plain `cd` goes home.
- `mkdir` makes a directory and `touch` makes an empty file.
- `cp src dest` copies and `mv src dest` moves or renames. If `dest` is an existing directory the file goes inside it; if `dest` does not exist, it becomes the new name; if it is an existing file, it is overwritten. Copying a directory needs `cp -r`.
- `rm` deletes a file permanently, and `rmdir` deletes an empty directory. There is no undo.
- Failed commands print an error and change nothing; the next command still runs, so check results with `ls`.
