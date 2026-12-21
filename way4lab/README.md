# mini-Way4 practice lab

A small card-processing system in Oracle PL/SQL for practising the ideas used on Way4 projects:
clients and a contract hierarchy, products, tariffs, statuses, authorization with holds and usage
limits, documents and accounting entries, incoming clearing, terminal batches, end of day and
merchant settlement, plus a customer-hook package (`mw4_cust`) where your own logic goes.

**Honest note:** Way4 is OpenWay's licensed product. Its real manuals, tables and test systems are
only available to licensed clients and their staff. This lab is a teaching model built from public
descriptions of card platforms. The ideas match; the table and package names do not. On the
project you will learn the real objects from the team's documentation.

## Install (Oracle 23ai/26ai Free on your laptop)

1. Connect as **SYSTEM** to service **FREEPDB1** and run `01_create_user.sql` (put your own password in it first).
2. Connect as **MW4** (same host/port/service) and run `90_install_all.sql` as a script (**F5**).
   It is `02_schema.sql` + `03_seed.sql` + `04_packages.sql` in one file.
3. Run `05_selftest.sql`. Every line should say **PASS**. If one says FAIL or the test crashes,
   copy the output into the Code Notebook chat with me and we fix it together.
4. To start again at any time: `06_uninstall.sql`, then `90_install_all.sql`.

## What is inside

| Object | What it is |
|---|---|
| `mw4_client`, `mw4_contract` | clients; account (A), card (C), merchant (M) and device/terminal (D) contracts in a parent/child hierarchy |
| `mw4_product`, `mw4_tariff` | product codes; fees, interest and service-limit tariffs at GLOBAL, PRODUCT or PERSONAL level |
| `mw4_status_ref` | status codes, their effect on authorization and their priority |
| `mw4_balance` | ledger and blocked (held) amount per account/merchant |
| `mw4_auth`, `mw4_usage` | authorizations with holds; daily usage counters |
| `mw4_doc`, `mw4_entry` | financial documents and accounting entries |
| `mw4_clearing_in`, `mw4_term_batch` | incoming scheme clearing file (issuer) and terminal batches (acquirer) |
| `mw4_settlement`, `mw4_dispute` | merchant settlement and chargebacks |
| `mw4_eod_run`, `mw4_event`, `mw4_log` | end-of-day step log, contract events, application log |
| `mw4_core`, `mw4_auth_pkg`, `mw4_log_pkg`, `mw4_post`, `mw4_clear`, `mw4_acq`, `mw4_eod` | the "vendor" packages |
| `mw4_cust` | **your** customisation hooks |

`samples/` holds a text clearing file and an EOD log for the Unix lessons.

All card numbers are test numbers. Never load real card or customer data into this lab.
