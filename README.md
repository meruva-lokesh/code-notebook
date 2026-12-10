# Code Notebook

A browser-based study notebook for **SQL, PL/SQL, Java, Spring Boot and Angular**, from ultra basics to expert level, plus a Debug Lab, a hands-on PL/SQL project and a shareable progress report.

## Lessons (144)

| Track | Lessons | Levels |
|---|---|---|
| SQL | 34 | Basic → Expert (analytic functions, WITH/recursive, MERGE, JSON, execution plans, tuning, debugging wrong results) |
| PL/SQL | 27 | Basic → Expert (logging package, ORA- errors, performance, advanced collections, REF CURSORs, pipelined functions, unit testing) |
| Java | 43 | Basic → Expert (debugging, design patterns, performance) |
| Spring Boot | 20 | Basic → Expert (logging/Actuator, paging, caching, connection pool) |
| Angular | 20 | Basic → Expert (debugging with DevTools, performance) |

Every lesson is tagged Basic, Intermediate, Advanced or Expert and has:
- an **In short** one-line summary, **new words** explained, and a **Picture it** step diagram,
- why it exists, the syntax with every part labelled, a step-by-step build-up, worked examples explained line by line (school data, then bank/payments data),
- common mistakes with the real error message, steps to run it in your own setup (FreeSQL / VS Code),
- guided fill-in-the-blank practice and tasks with step-by-step hints,
- a cartoon story, interactive labs, games, a quiz, official docs and an interview question (book lessons).

SQL runs in the browser on SQLite (sql.js) with Oracle-to-SQLite translation. Java example outputs were produced by compiling and running the code. PL/SQL, Spring Boot and Angular outputs were written by hand; run them in the real tools.

## Prove your skills

- **Debug Lab**: 14 realistic bug tickets (7 SQL that run in the browser, 7 PL/SQL for FreeSQL). Reproduce, fix, and write an incident report (root cause, fix, verification).
- **Project** (`project/`): a payments PL/SQL package you implement yourself, with a given schema, logging package, package spec and 12 automated tests.
- **My report**: lessons completed by level, solved cases with your own write-ups, and project milestones, as Markdown or PDF. Cases where the model fix was viewed are labelled "with help".

## Run locally
It's a static site: open with any static server, e.g.
```
python3 -m http.server 8080
```
then visit http://localhost:8080.

## Deploy
Connected to Vercel as a static project (no build step): every push to `main` deploys. `vercel.json` adds basic security headers.

Progress is saved in your browser's localStorage.
