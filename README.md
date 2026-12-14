# Code Notebook

A browser-based study notebook for **SQL, PL/SQL, Java, Spring Boot, Angular and Way4 (card payments)**, from ultra basics to expert level, plus a Debug Lab, a hands-on PL/SQL project and a shareable progress report.

## Lessons (218)

| Track | Lessons | Levels |
|---|---|---|
| SQL | 47 | Basic → Expert (analytic functions, WITH/recursive, MERGE, JSON, execution plans, tuning, debugging; plus locking/FOR UPDATE, ROLLUP/CUBE/LISTAGG, PIVOT, regular expressions, dates/timestamps/intervals, privileges/roles/synonyms, materialized views/temporary tables/data dictionary, constraint options, multitable INSERT/flashback, partitioning, pseudocolumns, Oracle 23ai/26ai features, MATCH_RECOGNIZE) |
| PL/SQL | 38 | Basic → Expert (logging package, ORA- errors, performance, advanced collections, REF CURSORs, pipelined functions, unit testing; plus cursor locking/RETURNING, subprograms in depth, AUTHID/ACCESSIBLE BY/injection, package state, INSTEAD OF/system triggers, exception propagation/retry/warnings, SUBTYPE/conditional compilation, records, DBMS_SQL/SQL macros, DBMS_SCHEDULER/UTL_FILE/DBMS_LOB, name resolution/compiler settings/wrapping) |
| Java | 55 | Basic → Expert (debugging, design patterns, performance; plus enums, records/var/text blocks, sealed types and pattern matching, equals/hashCode, nested classes, BigDecimal for money, more collections, ExecutorService/CompletableFuture, virtual threads, JUnit 5, regex, annotations and reflection) |
| Spring Boot | 20 | Basic → Expert (logging/Actuator, paging, caching, connection pool) |
| Angular | 32 | Basic → Expert (debugging, performance; plus content projection, @defer, linkedSignal/httpResource/zoneless, signal inputs/model/queries, DI in depth, guards/resolvers/lazy routes, typed reactive forms, interceptor chains, SSR and hydration, i18n and accessibility, animations, CDK drag and drop) |
| Way4 | 26 | Basic → Expert: four-party model, authorization/clearing/settlement, ISO 8583, card data and PCI DSS, Way4 concepts (clients and contract hierarchy, products, three-level tariffs, statuses, documents, balances and holds), issuer authorization and usage limits, credit billing and instalments, acquiring and merchant pricing, capture, settlement and reconciliation, incoming clearing, end-of-day, disputes, multi-currency, safe customisation (CUST hooks), Unix for support, Java/Spring integration, production support, interview prep |

The extra lessons were chosen by comparing the course with the official documentation tables of contents: Oracle SQL Language Reference and PL/SQL Language Reference (Oracle AI Database 26ai), dev.java, and angular.dev (v22).

Every lesson is tagged Basic, Intermediate, Advanced or Expert and has:
- an **In short** one-line summary, **new words** explained, and a **Picture it** step diagram,
- why it exists, the syntax with every part labelled, a step-by-step build-up, worked examples explained line by line (school data, then bank/payments data),
- common mistakes with the real error message, steps to run it in your own setup (FreeSQL / VS Code),
- guided fill-in-the-blank practice and tasks with step-by-step hints,
- a cartoon story, interactive labs, games, a quiz, official docs and an interview question (book lessons).

SQL runs in the browser on SQLite (sql.js) with Oracle-to-SQLite translation. Java example outputs were produced by compiling and running the code. PL/SQL, Spring Boot and Angular outputs were written by hand; run them in the real tools.

## Way4 practice lab (`way4lab/`)

A small card-processing system in Oracle PL/SQL (clients, contract hierarchy, products, tariffs, statuses, authorization with holds and usage limits, documents, clearing, terminal batches, end of day, merchant settlement, customisation hooks) for Oracle Database 23ai/26ai Free. Install with `01_create_user.sql` (as SYSTEM) and `90_install_all.sql` (as MW4), then run `05_selftest.sql`. It is a teaching model built from public descriptions of card platforms, **not** OpenWay's licensed Way4 code or schema.

## Prove your skills

- **Debug Lab**: 20 realistic bug tickets (7 SQL that run in the browser, 7 PL/SQL for FreeSQL, 6 Way4-style incidents on the practice lab). Reproduce, fix, and write an incident report (root cause, fix, verification).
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
