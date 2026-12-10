# Payments PL/SQL mini project

A small, realistic Oracle PL/SQL package for a payments system: accounts, deposits, withdrawals, atomic transfers, statements and a monthly fee job, with error logging and automated tests.

**You write the package body.** Everything else (schema, logging package, package spec, tests) is given, so the finished project shows your own development and debugging work.

## What you will prove

| Skill | Where it shows |
| --- | --- |
| Writing PL/SQL packages | `04_pay_pkg_body_TODO.sql` → your `pay_pkg` body |
| Validation and business errors | ORA-20101 … ORA-20105 raised with clear messages |
| Transactions and locking | `transfer` is atomic; rows locked with `SELECT … FOR UPDATE` |
| Error logging and debugging | `pp_log_pkg.error(...)` + `RAISE` in every handler; `PP_LOG` rows |
| Returning data to Java | `statement` returns a `SYS_REFCURSOR` |
| Bulk processing | `charge_monthly_fee` uses `BULK COLLECT` + `FORALL` |
| Testing | `05_tests.sql`: every line must say `PASS` |

## How to run (FreeSQL from VS Code, SQL Developer extension)

1. Run `01_schema.sql` (F5, run as script). Practice data only, never company data.
2. Run `02_log_pkg.sql` and `03_pay_pkg_spec.sql`.
3. Run `05_tests.sql` once **before** writing code: most tests FAIL. Save that output as `results/before.txt`.
4. Implement the TODOs in `04_pay_pkg_body_TODO.sql` one procedure at a time. Re-run the tests after each one.
5. When every line says PASS, save the output as `results/after.txt`.
6. Write `NOTES.md`: each bug you hit, how you found it (error code, backtrace, log row) and how you fixed it.

## Milestones

1. `balance_of` + `lock_account` (tests 01-02)
2. `deposit` (tests 03-05)
3. `withdraw` with logging (tests 06-07)
4. `transfer`, atomic and deadlock-safe (tests 08-10)
5. `statement` with `SYS_REFCURSOR` (test 11)
6. `charge_monthly_fee` with `BULK COLLECT` + `FORALL` (test 12)
7. `NOTES.md` with at least three real bugs you fixed

## Showing it to your manager

Put this folder in your own GitHub repository (commits under your name), with `results/before.txt`, `results/after.txt` and `NOTES.md`. That shows the starting point, the finished result and how you debugged, in your own words.

The tests and expected values were written by hand. If a test looks wrong after careful checking, note it in `NOTES.md` (spotting a wrong test is also a debugging skill).

`06_cleanup.sql` removes everything if you want to start again.
