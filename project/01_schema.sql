-- Payments PL/SQL mini project: schema (run once in FreeSQL)
-- Practice data only. Never put company data in FreeSQL.

CREATE TABLE pp_accounts (
  acc_no    NUMBER(6)     PRIMARY KEY,
  holder    VARCHAR2(30)  NOT NULL,
  balance   NUMBER(12,2)  DEFAULT 0 NOT NULL CHECK (balance >= 0),
  status    VARCHAR2(10)  DEFAULT 'ACTIVE' NOT NULL CHECK (status IN ('ACTIVE', 'BLOCKED')),
  opened_on DATE          DEFAULT SYSDATE NOT NULL
);

CREATE TABLE pp_txns (
  txn_id    NUMBER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  acc_no    NUMBER(6)    NOT NULL REFERENCES pp_accounts(acc_no),
  txn_type  VARCHAR2(6)  NOT NULL CHECK (txn_type IN ('DEBIT', 'CREDIT')),
  amount    NUMBER(12,2) NOT NULL CHECK (amount > 0),
  narration VARCHAR2(60),
  txn_ts    TIMESTAMP    DEFAULT SYSTIMESTAMP NOT NULL
);
CREATE INDEX pp_txns_acc_ts ON pp_txns (acc_no, txn_ts);

CREATE TABLE pp_log (
  id        NUMBER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  logged_at TIMESTAMP DEFAULT SYSTIMESTAMP,
  lvl       VARCHAR2(5),
  program   VARCHAR2(100),
  message   VARCHAR2(4000),
  backtrace VARCHAR2(4000),
  context   VARCHAR2(4000)
);

INSERT INTO pp_accounts (acc_no, holder, balance) VALUES (101, 'Priya', 25000);
INSERT INTO pp_accounts (acc_no, holder, balance) VALUES (102, 'Sam', 800);
INSERT INTO pp_accounts (acc_no, holder, balance, status) VALUES (103, 'Dev', 120000, 'BLOCKED');
COMMIT;
