---
summary: Git records snapshots of your project so you can inspect its history, undo mistakes, and share work. This lesson covers init, status, add, commit, log, restore, clone, and push.
---

## Why version control

You have a program that works. You decide to "improve" it, save over the file, and now nothing compiles. The old version is gone. The usual workaround is copying files around (`driver_old.cc`, `driver_final.cc`, `driver_final_REAL.cc`), which stops working the moment a project has more than one file or you come back to it a week later.

**Version control** is a tool that records the history of a project so you do not have to. It acts like an unlimited undo that survives closing your editor: you can see what each file looked like at any earlier point, compare versions, and go back. It works for any text, not only code. Notes, LaTeX documents, and configuration files all benefit.

**Git** is the version control tool nearly everyone uses. Two words from its vocabulary will appear constantly:

- A **repository** (or "repo") is a project folder together with its complete recorded history.
- A **commit** is one recorded snapshot of the project. Each commit has a message you write, an author, a timestamp, and a unique identifier.

Git is also the basis for services such as GitHub, where repositories are stored on a server so that several people can work on the same project. Everything in this lesson except the last section works entirely on your own machine, with no internet connection.

## Creating a repository

Git stamps every commit with who made it, so tell it once per machine:

```console
$ git config --global user.name "Your Name"
$ git config --global user.email "you@example.com"
```

Now go to the root folder of a project and run `git init`. The `-b main` option names the first branch `main`; without it, some installations choose `master`. Either name works the same way for everything in this lesson.

```console
$ cd howdy
$ ls
Makefile  src
$ git init -b main
Initialized empty Git repository in /home/you/howdy/.git/
$ ls -a
.  ..  .git  Makefile  src
```

Plain `ls` did not show `.git` because names starting with a dot are hidden. `ls -a` (all) reveals it. That hidden folder **is** the repository: it holds every commit and all of Git's settings. Everything outside it is your **working directory**, the ordinary files you edit.

Another quick check is to run `git status`. Inside a repository it prints a report; anywhere else it prints `fatal: not a git repository`.

!!! warning "Common mistake: creating a repository in the wrong place"
    Run `git init` only in the root folder of one project. If you run it in your home directory, Git will offer to track every file you own. If you run it inside a folder that already belongs to a repository, you get a repository nested inside another, and both behave strangely. Also remember that deleting `.git` deletes the history (your current files stay, but every commit is gone).

## Reading git status

`git status` is the command you will run most. It tells you what state each file is in, and it suggests the next command. To read it you need to know that a change travels through three places:

```text
working directory  --- git add --->  staging area  --- git commit --->  repository
 (files you edit)                  (next commit's contents)           (saved history)
```

The **staging area** is a waiting room between your edits and the history. `git add` copies a file's current contents into it, and `git commit` turns everything waiting there into a commit. The extra step exists so that you decide what goes into each commit. If you fixed a bug and also reformatted an unrelated file, you can stage and commit the two changes separately.

A file is always in one of these situations:

| State | Meaning |
| --- | --- |
| **Untracked** | Git sees the file, but it is in no commit and not staged |
| **Modified** | A tracked file whose working copy differs from what Git has |
| **Staged** | A change waiting in the staging area for the next commit |
| **Clean** | A tracked file that matches the latest commit |

Here is `git status` right after `git init`, before anything has been added:

```console
$ git status
On branch main

No commits yet

Untracked files:
  (use "git add <file>..." to include in what will be committed)
    Makefile
    src/

nothing added to commit but untracked files present (use "git add" to track)
```

`On branch main` says which line of history you are on; this course only uses `main`. `No commits yet` means the history is empty. Under `Untracked files` are the files and folders Git has noticed but is not recording. The last line summarizes the situation and tells you what to do.

The same report appears in a compact form with `git status --short`. Each line is two status letters, a space, and a path. The first letter compares the staging area with the last commit; the second compares your working directory with the staging area.

```text
?? notes.txt      untracked
A  main.cc        new file, staged
M  main.cc        modified, and the change is staged
 M main.cc        modified, but not staged
MM main.cc        staged, then modified again after staging
 D main.cc        deleted from the working directory, not staged
```

Notice the leading space in ` M`: it means "nothing in the first column". Short status is handy for scripts and for a quick glance, and the problems in this lesson use it.

## Staging and committing

To record a change, stage it and then commit it.

```console
$ git add Makefile src/main.cc
$ git commit -m "Add Makefile and main program"
[main (root-commit) 3f9a1c2] Add Makefile and main program
 2 files changed, 14 insertions(+)
 create mode 100644 Makefile
 create mode 100644 src/main.cc
```

`git add` takes one or more paths separated by spaces. `git add .` stages everything new or changed in the current directory and below it. The `-m` option supplies the commit message on the command line.

The first line of the output is the useful one:

- `main` is the branch the commit went onto, and `root-commit` marks the very first commit in the repository.
- `3f9a1c2` is the start of the commit's **hash**, a 40-character identifier that is unique to that commit. Seven characters are enough to refer to it. Your hashes will differ from the ones shown here.
- The rest of the line is your message.

The remaining lines summarize the files and lines affected.

A commit stores the state of the files at that moment. If you edit `src/main.cc` afterwards, `git status` reports `modified: src/main.cc` under `Changes not staged for commit`. You stage and commit again:

```console
$ git add src/main.cc
$ git status
On branch main
Changes to be committed:
  (use "git restore --staged <file>..." to unstage)
    modified:   src/main.cc

$ git commit -m "Print the greeting in a loop"
[main b81d4e0] Print the greeting in a loop
 1 file changed, 3 insertions(+), 1 deletion(-)
```

When everything is committed, `git status` ends with `nothing to commit, working tree clean`.

Write messages for the person who will search the history later, who is usually you. "Print the greeting in a loop" tells you what changed. "update", "fix", and "asdf" tell you nothing. Commit when you have a coherent piece of work that you could describe in one line; if the message needs the word "and" several times, you probably have two commits.

!!! warning "Common mistake: forgetting to stage"
    `git commit` records only what is staged. If you edit a file and run `git commit -m "..."` without `git add`, Git replies `no changes added to commit` and nothing is saved. When in doubt, run `git status` before committing.

!!! tip "Keep build output out of the repository"
    Files your build regenerates, such as `.o` files and executables, do not belong in history, and `git add .` will happily stage them. Create a file named `.gitignore` listing patterns to skip, one per line (for example `*.o`, `obj/`, and the name of your executable). Git then stops reporting matching files as untracked.

## Looking at history

`git log` lists the commits from newest to oldest. The full format is long, so the compact form is more useful for finding things:

```console
$ git log --oneline
b81d4e0 (HEAD -> main) Print the greeting in a loop
3f9a1c2 Add Makefile and main program
```

Each line is a short hash and a message. `HEAD` is Git's name for the commit you are currently on, which is normally the newest one. If the log is longer than the screen it opens in a pager; press `q` to leave it. To print only the messages, use `git log --format=%s`.

You can name a commit by its hash, or relative to `HEAD`: `HEAD~1` is the commit before `HEAD`, `HEAD~2` is the one before that, and so on.

To see exactly what changed, use `git diff`:

- `git diff` compares your working directory with the staging area (your edits that are not staged yet).
- `git diff --staged` compares the staging area with the last commit (what the next commit will contain).
- `git diff HEAD~1 src/main.cc` compares your working copy of one file with its version in an older commit.

The output marks removed lines with `-` and added lines with `+`:

```diff
@@ -1,5 +1,5 @@
 #include <iostream>

 int main() {
-  std::cout << "Howdy\n";
+  std::cout << "Hello\n";
 }
```

Reading a diff before you commit is a cheap way to catch a stray debugging line or an accidental deletion.

## Undoing changes

Git has three different "undo" operations, and they undo different things. All three use `git restore`.

**Discard edits you have not staged.** `git restore src/main.cc` replaces the working copy with the version Git has for it, so your uncommitted edits disappear.

**Unstage a change but keep the edit.** `git restore --staged src/main.cc` takes the file out of the staging area. Your edited file is untouched; it simply goes back to being "modified, not staged".

**Bring back an old version.** `git restore --source=<commit> src/main.cc` overwrites the working copy with the file as it was in that commit. This is what you use when a change broke the program and you want the last working version back. A complete rescue looks like this:

```console
$ git log --oneline
c943b8f (HEAD -> main) Change how the result is printed
faf9735 Add Makefile and main program
$ git restore --source=faf9735 src/main.cc
$ git diff
$ git add src/main.cc
$ git commit -m "Revert src/main.cc to the working version from faf9735"
```

First find the last good commit in the log. Restore the file from it. Check the result (`git diff` shows what changed, and you should also rebuild and test). Finally stage and commit the restored file. Notice that the history is not rewritten: the bad commit stays in the log, and your revert is a new commit on top of it. Nothing that was committed is ever lost this way.

The restore only touched the one file you named. Every other file keeps its current contents.

!!! warning "Common mistake: expecting restore to bring back uncommitted work"
    Git can only restore what it has recorded. `git restore src/main.cc` throws away uncommitted edits permanently, because they were never saved anywhere. Commit often, so there is always something recent to go back to.

!!! note "Plain restore reads from the staging area"
    `git restore <file>` copies the file from the staging area, not from the last commit. For a file you never staged, those are the same. If you staged an edit with `git add`, a plain `git restore <file>` changes nothing, because the staged version is what it copies. Unstage first with `git restore --staged <file>`, then restore.

## Remote repositories

A **remote** is another copy of the repository, usually on a server such as GitHub. It gives you a backup and a way to share work. A remote does not have to be on the internet: any other repository, even one in a different folder on your own disk, can act as one.

To get a copy of an existing repository, **clone** it:

```console
$ git clone https://github.com/your-account/howdy.git
Cloning into 'howdy'...
$ cd howdy
$ git log --oneline
b81d4e0 (HEAD -> main, origin/main) Print the greeting in a loop
3f9a1c2 Add Makefile and main program
```

`git clone` creates a folder named after the repository, downloads the full history, and checks out the newest version. It also records where it came from under the name `origin`, which is why the log shows `origin/main`: Git's memory of where `main` is on the remote.

From here you work exactly as before, locally. Edit files, `git add`, and `git commit`. Nothing reaches the remote yet; it is just commits in your copy. `git status` reminds you:

```console
$ git status
On branch main
Your branch is ahead of 'origin/main' by 1 commit.
  (use "git push" to publish your local commits)

nothing to commit, working tree clean
```

To send your commits to the remote, push:

```console
$ git push
...
To https://github.com/your-account/howdy.git
   b81d4e0..7d02a9e  main -> main
```

The line `main -> main` says your local `main` was sent to the remote's `main`. Afterwards `git status` says your branch is up to date with `origin/main`. The compact form `git status -sb` prints the same information on one line, such as `## main...origin/main [ahead 1]`.

`git push` sends **commits**, not files in your working directory. An edit you never committed will not be pushed, and neither will a staged change you never committed. The same goes in reverse: if teammates push their commits, `git pull` downloads them into your copy.

Pushing needs permission. You can clone any public repository, but a push to someone else's repository is rejected unless the owner has given you write access. If you start with a local repository instead of a clone, create an empty repository on the server, connect it with `git remote add origin <url>`, and push the first time with `git push -u origin main`. The `-u` option remembers the pairing so that later pushes need only `git push`.

## Recap

- Version control records the history of a project. Git stores it in the hidden `.git` folder at the root of the working directory, which `git init` creates.
- A change moves from the **working directory** to the **staging area** with `git add`, and from the staging area into the **repository** as a commit with `git commit -m "message"`.
- `git status` shows what is untracked, modified, or staged. `git status --short` shows the same in two-letter codes such as `??`, `A `, ` M`, and `M `.
- A commit is identified by its hash (seven characters are enough). `HEAD` is the current commit, and `HEAD~1` is the one before it.
- Write messages that describe what changed. Commit only after staging, and check `git status` first.
- `git log --oneline` lists history, newest first; `git diff` shows exactly what changed.
- `git restore <file>` discards unstaged edits, `git restore --staged <file>` unstages, and `git restore --source=<commit> <file>` brings back an old version, which you then commit.
- `git clone <url>` copies a remote repository with its history. `git push` sends your commits to it; uncommitted changes are never sent.
