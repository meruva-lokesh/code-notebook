# Code Notebook

A browser-based study notebook for **SQL, PL/SQL, Java, Spring Boot and Angular**, built for learning from scratch.

Each lesson has:
- a cartoon story with everyday characters acting out the concept (watch, comic, or tap-to-ask modes),
- for SQL and PL/SQL: why it exists, the syntax explained part by part, step-by-step build-up, worked examples explained line by line, common mistakes, run-it-in-FreeSQL steps, guided practice and tasks with hints,
- interactive labs (Join Lab, Query Machine, Cursor Lab, HashMap Lab, Stream Conveyor, Memory Lab, Binding Lab),
- memory games, a quiz, official-documentation links and an interview question.

SQL tasks run in the browser on SQLite (sql.js) with Oracle-to-SQLite translation; PL/SQL, Java, Spring and Angular tasks are checked for their key parts and should be run in the real tools (FreeSQL / VS Code).

## Run locally
It's a static site: open with any static server, e.g.
```
python3 -m http.server 8080
```
then visit http://localhost:8080.

## Deploy
Import the repository on Vercel as a static project (no build step). `vercel.json` adds basic security headers.

Progress is saved in your browser's localStorage.
