-- =====================================================================
-- mini-Way4 practice lab: INSTALL EVERYTHING (run as MW4, as a script with F5)
-- = 02_schema.sql + 03_seed.sql + 04_packages.sql in one file.
-- Then run 05_selftest.sql: you should see only PASS lines.
-- =====================================================================
SET DEFINE OFF

-- =====================================================================
-- mini-Way4 practice lab: tables
-- A TEACHING MODEL inspired by public descriptions of card platforms
-- like Way4 (clients, contract hierarchy, products, tariffs, documents).
-- It is NOT OpenWay's real schema: real table names and columns differ.
-- Run as your lab user (e.g. MW4) on Oracle 23ai/26ai Free.
-- =====================================================================

CREATE TABLE mw4_bus_date (
  id            NUMBER(1) DEFAULT 1 PRIMARY KEY CHECK (id = 1),
  business_date DATE NOT NULL
);

CREATE TABLE mw4_institution (
  inst_code VARCHAR2(10) PRIMARY KEY,
  name      VARCHAR2(60) NOT NULL,
  base_ccy  CHAR(3)      NOT NULL
);

-- con_cat: A = account contract, C = card contract, M = merchant contract, D = device (terminal) contract
CREATE TABLE mw4_product (
  product_code VARCHAR2(30) PRIMARY KEY,
  inst_code    VARCHAR2(10) NOT NULL REFERENCES mw4_institution,
  con_cat      CHAR(1)      NOT NULL CHECK (con_cat IN ('A','C','M','D')),
  side         CHAR(3)      NOT NULL CHECK (side IN ('ISS','ACQ')),
  product_type VARCHAR2(10) NOT NULL CHECK (product_type IN ('DEBIT','CREDIT','PREPAID','MERCHANT','TERMINAL')),
  ccy          CHAR(3)      NOT NULL,
  billing_day  NUMBER(2)    CHECK (billing_day BETWEEN 1 AND 28),
  bin          VARCHAR2(8),
  descr        VARCHAR2(80)
);

CREATE TABLE mw4_client (
  client_id     NUMBER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  client_number VARCHAR2(20) NOT NULL UNIQUE,
  client_type   CHAR(1)      NOT NULL CHECK (client_type IN ('P','C')),   -- P = person, C = company
  short_name    VARCHAR2(60) NOT NULL,
  country       CHAR(2)      NOT NULL,
  inst_code     VARCHAR2(10) NOT NULL REFERENCES mw4_institution
);

-- card/contract status reference (codes and priorities follow a public processor guide)
CREATE TABLE mw4_status_ref (
  status    CHAR(2)      PRIMARY KEY,
  name      VARCHAR2(40) NOT NULL,
  auth_rule VARCHAR2(10) NOT NULL CHECK (auth_rule IN ('ACCEPT','DECLINE','PICKUP','INVALID')),
  priority  NUMBER(1)    NOT NULL,
  resp_code CHAR(2)      NOT NULL
);

CREATE TABLE mw4_contract (
  contract_id     NUMBER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  contract_number VARCHAR2(30) NOT NULL UNIQUE,      -- account number / PAN (TEST PANs only!) / MID / TID
  con_cat         CHAR(1)      NOT NULL CHECK (con_cat IN ('A','C','M','D')),
  parent_id       NUMBER       REFERENCES mw4_contract,
  client_id       NUMBER       NOT NULL REFERENCES mw4_client,
  product_code    VARCHAR2(30) NOT NULL REFERENCES mw4_product,
  ccy             CHAR(3)      NOT NULL,
  status          CHAR(2)      DEFAULT '00' NOT NULL REFERENCES mw4_status_ref,
  credit_limit    NUMBER(14,2) DEFAULT 0 NOT NULL,
  mcc             CHAR(4),                            -- merchants: merchant category code
  expiry          DATE,                               -- cards
  open_date       DATE         DEFAULT TRUNC(SYSDATE) NOT NULL,
  add_info        VARCHAR2(255)                       -- key=value;key=value custom data
);
CREATE INDEX mw4_contract_parent_ix ON mw4_contract (parent_id);
CREATE INDEX mw4_contract_client_ix ON mw4_contract (client_id);

-- balances live on account (A) and merchant (M) contracts
CREATE TABLE mw4_balance (
  contract_id NUMBER       PRIMARY KEY REFERENCES mw4_contract,
  ledger      NUMBER(14,2) DEFAULT 0 NOT NULL,        -- posted money
  blocked     NUMBER(14,2) DEFAULT 0 NOT NULL         -- holds from approved, not yet cleared authorizations
);

-- tariffs: GLOBAL < PRODUCT < PERSONAL (most specific wins)
CREATE TABLE mw4_tariff (
  tariff_id    NUMBER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  domain_level VARCHAR2(10)  NOT NULL CHECK (domain_level IN ('GLOBAL','PRODUCT','PERSONAL')),
  product_code VARCHAR2(30)  REFERENCES mw4_product,
  contract_id  NUMBER        REFERENCES mw4_contract,
  tariff_role  VARCHAR2(15)  NOT NULL CHECK (tariff_role IN ('FEE','INTEREST','SERVICE_LIMIT')),
  tariff_code  VARCHAR2(30)  NOT NULL,
  pct          NUMBER(7,4)   DEFAULT 0 NOT NULL,
  fixed_amt    NUMBER(12,2)  DEFAULT 0 NOT NULL,
  min_amt      NUMBER(12,2),
  max_amt      NUMBER(14,2),
  max_cnt      NUMBER(6),
  valid_from   DATE          DEFAULT DATE '2020-01-01' NOT NULL,
  valid_to     DATE,
  CONSTRAINT mw4_tariff_scope_ck CHECK (
       (domain_level = 'GLOBAL'   AND product_code IS NULL     AND contract_id IS NULL)
    OR (domain_level = 'PRODUCT'  AND product_code IS NOT NULL AND contract_id IS NULL)
    OR (domain_level = 'PERSONAL' AND contract_id  IS NOT NULL))
);

CREATE TABLE mw4_fx_rate (
  ccy_from  CHAR(3)       NOT NULL,
  ccy_to    CHAR(3)       NOT NULL,
  rate_date DATE          NOT NULL,
  rate      NUMBER(18,8)  NOT NULL,
  PRIMARY KEY (ccy_from, ccy_to, rate_date)
);

-- daily usage counters per card (for usage limits)
CREATE TABLE mw4_usage (
  contract_id NUMBER       NOT NULL REFERENCES mw4_contract,
  usage_date  DATE         NOT NULL,
  pos_amt     NUMBER(14,2) DEFAULT 0 NOT NULL,
  pos_cnt     NUMBER(6)    DEFAULT 0 NOT NULL,
  atm_amt     NUMBER(14,2) DEFAULT 0 NOT NULL,
  atm_cnt     NUMBER(6)    DEFAULT 0 NOT NULL,
  PRIMARY KEY (contract_id, usage_date)
);

CREATE TABLE mw4_auth (
  auth_id          NUMBER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  card_contract_id NUMBER       REFERENCES mw4_contract,
  pan_masked       VARCHAR2(19),
  rrn              VARCHAR2(12) NOT NULL,
  trans_type       VARCHAR2(10) NOT NULL CHECK (trans_type IN ('PURCHASE','ATM','REFUND')),
  amount           NUMBER(14,2) NOT NULL,
  ccy              CHAR(3)      NOT NULL,
  billing_amt      NUMBER(14,2),                      -- in the account currency
  mcc              CHAR(4),
  merchant_name    VARCHAR2(40),
  terminal_id      VARCHAR2(8),
  resp_code        CHAR(2)      NOT NULL,
  approval_code    VARCHAR2(6),
  status           VARCHAR2(10) NOT NULL CHECK (status IN ('ACTIVE','MATCHED','REVERSED','EXPIRED','DECLINED')),
  hold_amt         NUMBER(14,2) DEFAULT 0 NOT NULL,
  decline_reason   VARCHAR2(60),
  auth_date        DATE         NOT NULL,             -- business date
  auth_ts          TIMESTAMP    DEFAULT SYSTIMESTAMP NOT NULL
);
CREATE INDEX mw4_auth_rrn_ix ON mw4_auth (rrn, card_contract_id);

-- financial documents (one per money movement) and their accounting entries
CREATE TABLE mw4_doc (
  doc_id             NUMBER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  target_contract_id NUMBER       NOT NULL REFERENCES mw4_contract,
  service_class      CHAR(1)      NOT NULL CHECK (service_class IN ('T','M','I')),   -- Transaction, fee (M), Interest
  trans_type         VARCHAR2(10) NOT NULL,          -- PURCHASE, ATM, REFUND, ATM_FEE, MFEE, MSC, PAYMENT, ADJ...
  direction          CHAR(1)      NOT NULL CHECK (direction IN ('D','C')),
  trans_amt          NUMBER(14,2) NOT NULL,
  trans_ccy          CHAR(3)      NOT NULL,
  settl_amt          NUMBER(14,2),
  settl_ccy          CHAR(3),
  rrn                VARCHAR2(12),
  arn                VARCHAR2(23),
  auth_id            NUMBER       REFERENCES mw4_auth,
  orig_doc_id        NUMBER       REFERENCES mw4_doc,
  posting_status     VARCHAR2(8)  DEFAULT 'WAIT' NOT NULL CHECK (posting_status IN ('WAIT','POSTED','REJECTED')),
  posting_date       DATE,
  business_date      DATE         NOT NULL,
  reject_reason      VARCHAR2(100),
  src_file           VARCHAR2(40),
  src_line           NUMBER,
  created_ts         TIMESTAMP    DEFAULT SYSTIMESTAMP NOT NULL,
  CONSTRAINT mw4_doc_src_uk UNIQUE (src_file, src_line)
);
CREATE INDEX mw4_doc_target_ix ON mw4_doc (target_contract_id, posting_status);

CREATE TABLE mw4_entry (
  entry_id    NUMBER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  doc_id      NUMBER       NOT NULL REFERENCES mw4_doc,
  contract_id NUMBER       NOT NULL REFERENCES mw4_contract,
  dr_cr       CHAR(1)      NOT NULL CHECK (dr_cr IN ('D','C')),
  amount      NUMBER(14,2) NOT NULL,
  ccy         CHAR(3)      NOT NULL,
  entry_date  DATE         NOT NULL
);

-- incoming clearing file from the card scheme (issuer side), loaded line by line
CREATE TABLE mw4_clearing_in (
  file_name     VARCHAR2(40) NOT NULL,
  line_no       NUMBER       NOT NULL,
  pan           VARCHAR2(19) NOT NULL,
  rrn           VARCHAR2(12),
  approval_code VARCHAR2(6),
  trans_type    VARCHAR2(10) NOT NULL,
  amount        NUMBER(14,2) NOT NULL,
  ccy           CHAR(3)      NOT NULL,
  settl_amt     NUMBER(14,2),
  settl_ccy     CHAR(3),
  arn           VARCHAR2(23),
  mcc           CHAR(4),
  merchant_name VARCHAR2(40),
  txn_date      DATE,
  status        VARCHAR2(10) DEFAULT 'NEW' NOT NULL CHECK (status IN ('NEW','MATCHED','NO_AUTH','ERROR')),
  doc_id        NUMBER,
  err           VARCHAR2(200),
  PRIMARY KEY (file_name, line_no)
);

-- terminal batches captured by the acquirer (acquirer side)
CREATE TABLE mw4_term_batch (
  terminal_id VARCHAR2(8)  NOT NULL,
  batch_no    NUMBER       NOT NULL,
  line_no     NUMBER       NOT NULL,
  pan_masked  VARCHAR2(19) NOT NULL,
  trans_type  VARCHAR2(10) NOT NULL CHECK (trans_type IN ('PURCHASE','REFUND')),
  amount      NUMBER(14,2) NOT NULL,
  ccy         CHAR(3)      NOT NULL,
  rrn         VARCHAR2(12) NOT NULL,
  txn_date    DATE         NOT NULL,
  status      VARCHAR2(10) DEFAULT 'NEW' NOT NULL CHECK (status IN ('NEW','CAPTURED','ERROR')),
  doc_id      NUMBER,
  err         VARCHAR2(200),
  PRIMARY KEY (terminal_id, batch_no, line_no)
);

CREATE TABLE mw4_settlement (
  sett_id              NUMBER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  merchant_contract_id NUMBER       NOT NULL REFERENCES mw4_contract,
  business_date        DATE         NOT NULL,
  doc_count            NUMBER       NOT NULL,
  gross                NUMBER(14,2) NOT NULL,
  fee                  NUMBER(14,2) NOT NULL,
  net                  NUMBER(14,2) NOT NULL,
  status               VARCHAR2(10) DEFAULT 'CREATED' NOT NULL CHECK (status IN ('CREATED','PAID')),
  CONSTRAINT mw4_settlement_uk UNIQUE (merchant_contract_id, business_date)
);

CREATE TABLE mw4_dispute (
  dispute_id  NUMBER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  doc_id      NUMBER       NOT NULL REFERENCES mw4_doc,
  reason_code VARCHAR2(10) NOT NULL,
  stage       VARCHAR2(15) NOT NULL CHECK (stage IN ('CHARGEBACK','REPRESENTMENT','PRE_ARB','ARBITRATION','CLOSED')),
  amount      NUMBER(14,2) NOT NULL,
  opened      DATE         NOT NULL,
  deadline    DATE         NOT NULL,
  status      VARCHAR2(10) DEFAULT 'OPEN' NOT NULL CHECK (status IN ('OPEN','WON','LOST'))
);

CREATE TABLE mw4_eod_run (
  business_date DATE         NOT NULL,
  step          VARCHAR2(30) NOT NULL,
  status        VARCHAR2(10) NOT NULL CHECK (status IN ('RUNNING','DONE','FAILED')),
  started       TIMESTAMP,
  finished      TIMESTAMP,
  rows_done     NUMBER,
  err           VARCHAR2(400),
  PRIMARY KEY (business_date, step)
);

CREATE TABLE mw4_event (
  event_id    NUMBER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  contract_id NUMBER,
  event_code  VARCHAR2(30)  NOT NULL,
  details     VARCHAR2(400),
  ts          TIMESTAMP     DEFAULT SYSTIMESTAMP NOT NULL
);

CREATE TABLE mw4_log (
  log_id    NUMBER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ts        TIMESTAMP      DEFAULT SYSTIMESTAMP NOT NULL,
  lvl       VARCHAR2(5)    NOT NULL,
  unit      VARCHAR2(60),
  msg       VARCHAR2(4000),
  err_stack VARCHAR2(4000)
);


-- =====================================================================
-- mini-Way4 practice lab: sample data (fictional banks, people and TEST card numbers)
-- =====================================================================

INSERT INTO mw4_bus_date (id, business_date) VALUES (1, DATE '2026-12-14');

INSERT INTO mw4_institution VALUES ('NCB', 'Nordic Card Bank (issuer)',      'DKK');
INSERT INTO mw4_institution VALUES ('EMA', 'Euro Merchant Acquirer (acquirer)', 'EUR');

-- status reference: code, name, effect on authorization, priority, ISO response code returned
INSERT INTO mw4_status_ref VALUES ('00', 'Ready for use',                 'ACCEPT',  1, '00');
INSERT INTO mw4_status_ref VALUES ('05', 'Temporary block (cardholder)',  'DECLINE', 1, '05');
INSERT INTO mw4_status_ref VALUES ('59', 'Temporary block (issuer)',      'DECLINE', 1, '05');
INSERT INTO mw4_status_ref VALUES ('04', 'Blocked by issuer, pick up',    'PICKUP',  2, '04');
INSERT INTO mw4_status_ref VALUES ('41', 'Lost',                          'PICKUP',  2, '41');
INSERT INTO mw4_status_ref VALUES ('43', 'Stolen',                        'PICKUP',  2, '43');
INSERT INTO mw4_status_ref VALUES ('57', 'Deactivated by issuer',         'DECLINE', 3, '05');
INSERT INTO mw4_status_ref VALUES ('14', 'Closed (final)',                'INVALID', 3, '14');

-- products: issuing (NCB) and acquiring (EMA)
INSERT INTO mw4_product VALUES ('NCB-DEB-ACC-DKK',  'NCB', 'A', 'ISS', 'DEBIT',    'DKK', 1,    NULL,       'Debit account, DKK');
INSERT INTO mw4_product VALUES ('NCB-DEB-CARD-DKK', 'NCB', 'C', 'ISS', 'DEBIT',    'DKK', NULL, '49999900', 'Visa-like debit card');
INSERT INTO mw4_product VALUES ('NCB-CRD-ACC-DKK',  'NCB', 'A', 'ISS', 'CREDIT',   'DKK', 25,   NULL,       'Credit account, DKK');
INSERT INTO mw4_product VALUES ('NCB-CRD-CARD-DKK', 'NCB', 'C', 'ISS', 'CREDIT',   'DKK', NULL, '51111100', 'Mastercard-like credit card');
INSERT INTO mw4_product VALUES ('EMA-MERCH-EUR',    'EMA', 'M', 'ACQ', 'MERCHANT', 'EUR', NULL, NULL,       'Merchant, EUR settlement');
INSERT INTO mw4_product VALUES ('EMA-TERM-EUR',     'EMA', 'D', 'ACQ', 'TERMINAL', 'EUR', NULL, NULL,       'POS terminal');

-- clients
INSERT INTO mw4_client (client_number, client_type, short_name, country, inst_code) VALUES ('NCB-C-0001', 'P', 'Mette Hansen',      'DK', 'NCB');
INSERT INTO mw4_client (client_number, client_type, short_name, country, inst_code) VALUES ('NCB-C-0002', 'P', 'Lars Nielsen',      'DK', 'NCB');
INSERT INTO mw4_client (client_number, client_type, short_name, country, inst_code) VALUES ('NCB-C-0003', 'C', 'Nordic Fleet ApS',  'DK', 'NCB');
INSERT INTO mw4_client (client_number, client_type, short_name, country, inst_code) VALUES ('NCB-C-0004', 'P', 'Sofie Berg',        'DK', 'NCB');
INSERT INTO mw4_client (client_number, client_type, short_name, country, inst_code) VALUES ('NCB-C-0005', 'P', 'Anders Holm',       'DK', 'NCB');
INSERT INTO mw4_client (client_number, client_type, short_name, country, inst_code) VALUES ('EMA-C-0001', 'C', 'Cafe Roma Srl',     'IT', 'EMA');
INSERT INTO mw4_client (client_number, client_type, short_name, country, inst_code) VALUES ('EMA-C-0002', 'C', 'TechStore Milano',  'IT', 'EMA');

-- helper view for the seed only: client id by number
CREATE OR REPLACE VIEW mw4_seed_c AS SELECT client_id, client_number FROM mw4_client;

-- issuing contracts ---------------------------------------------------
-- Mette: debit account + card (+ an old lost card)
INSERT INTO mw4_contract (contract_number, con_cat, parent_id, client_id, product_code, ccy, status, credit_limit, open_date)
SELECT 'DK-ACC-1001', 'A', NULL, client_id, 'NCB-DEB-ACC-DKK', 'DKK', '00', 0, DATE '2024-03-01' FROM mw4_seed_c WHERE client_number = 'NCB-C-0001';
INSERT INTO mw4_contract (contract_number, con_cat, parent_id, client_id, product_code, ccy, status, expiry, open_date)
SELECT '4999990000000015', 'C', (SELECT contract_id FROM mw4_contract WHERE contract_number = 'DK-ACC-1001'),
       client_id, 'NCB-DEB-CARD-DKK', 'DKK', '00', DATE '2028-06-30', DATE '2025-06-20' FROM mw4_seed_c WHERE client_number = 'NCB-C-0001';
INSERT INTO mw4_contract (contract_number, con_cat, parent_id, client_id, product_code, ccy, status, expiry, open_date)
SELECT '4999990000000023', 'C', (SELECT contract_id FROM mw4_contract WHERE contract_number = 'DK-ACC-1001'),
       client_id, 'NCB-DEB-CARD-DKK', 'DKK', '41', DATE '2027-03-31', DATE '2024-03-01' FROM mw4_seed_c WHERE client_number = 'NCB-C-0001';

-- Lars: credit account (limit 25,000) + card
INSERT INTO mw4_contract (contract_number, con_cat, parent_id, client_id, product_code, ccy, status, credit_limit, open_date)
SELECT 'DK-ACC-1002', 'A', NULL, client_id, 'NCB-CRD-ACC-DKK', 'DKK', '00', 25000, DATE '2025-01-10' FROM mw4_seed_c WHERE client_number = 'NCB-C-0002';
INSERT INTO mw4_contract (contract_number, con_cat, parent_id, client_id, product_code, ccy, status, expiry, open_date)
SELECT '5111110000000010', 'C', (SELECT contract_id FROM mw4_contract WHERE contract_number = 'DK-ACC-1002'),
       client_id, 'NCB-CRD-CARD-DKK', 'DKK', '00', DATE '2029-01-31', DATE '2025-01-10' FROM mw4_seed_c WHERE client_number = 'NCB-C-0002';

-- Nordic Fleet: corporate account -> department sub-account -> two employee cards
INSERT INTO mw4_contract (contract_number, con_cat, parent_id, client_id, product_code, ccy, status, credit_limit, open_date)
SELECT 'DK-ACC-2001', 'A', NULL, client_id, 'NCB-CRD-ACC-DKK', 'DKK', '00', 100000, DATE '2025-05-01' FROM mw4_seed_c WHERE client_number = 'NCB-C-0003';
INSERT INTO mw4_contract (contract_number, con_cat, parent_id, client_id, product_code, ccy, status, credit_limit, open_date)
SELECT 'DK-ACC-2001-01', 'A', (SELECT contract_id FROM mw4_contract WHERE contract_number = 'DK-ACC-2001'),
       client_id, 'NCB-CRD-ACC-DKK', 'DKK', '00', 20000, DATE '2025-05-01' FROM mw4_seed_c WHERE client_number = 'NCB-C-0003';
INSERT INTO mw4_contract (contract_number, con_cat, parent_id, client_id, product_code, ccy, status, expiry, open_date, add_info)
SELECT '5111110000000028', 'C', (SELECT contract_id FROM mw4_contract WHERE contract_number = 'DK-ACC-2001-01'),
       client_id, 'NCB-CRD-CARD-DKK', 'DKK', '00', DATE '2028-12-31', DATE '2025-05-02', 'EMPLOYEE=Jonas Lund;COST_CENTER=CC10' FROM mw4_seed_c WHERE client_number = 'NCB-C-0003';
INSERT INTO mw4_contract (contract_number, con_cat, parent_id, client_id, product_code, ccy, status, expiry, open_date, add_info)
SELECT '5111110000000036', 'C', (SELECT contract_id FROM mw4_contract WHERE contract_number = 'DK-ACC-2001-01'),
       client_id, 'NCB-CRD-CARD-DKK', 'DKK', '05', DATE '2028-12-31', DATE '2025-05-02', 'EMPLOYEE=Ida Krag;COST_CENTER=CC10' FROM mw4_seed_c WHERE client_number = 'NCB-C-0003';

-- Sofie: debit account with an EXPIRED card
INSERT INTO mw4_contract (contract_number, con_cat, parent_id, client_id, product_code, ccy, status, open_date)
SELECT 'DK-ACC-1003', 'A', NULL, client_id, 'NCB-DEB-ACC-DKK', 'DKK', '00', DATE '2022-11-01' FROM mw4_seed_c WHERE client_number = 'NCB-C-0004';
INSERT INTO mw4_contract (contract_number, con_cat, parent_id, client_id, product_code, ccy, status, expiry, open_date)
SELECT '4999990000000056', 'C', (SELECT contract_id FROM mw4_contract WHERE contract_number = 'DK-ACC-1003'),
       client_id, 'NCB-DEB-CARD-DKK', 'DKK', '00', DATE '2026-11-30', DATE '2023-11-01' FROM mw4_seed_c WHERE client_number = 'NCB-C-0004';

-- Anders: debit account, no card yet (you will issue one in a task: test PAN 4999990000000064)
INSERT INTO mw4_contract (contract_number, con_cat, parent_id, client_id, product_code, ccy, status, open_date)
SELECT 'DK-ACC-1004', 'A', NULL, client_id, 'NCB-DEB-ACC-DKK', 'DKK', '00', DATE '2026-12-01' FROM mw4_seed_c WHERE client_number = 'NCB-C-0005';

-- acquiring contracts: merchant -> terminals ------------------------------
INSERT INTO mw4_contract (contract_number, con_cat, parent_id, client_id, product_code, ccy, status, mcc, open_date)
SELECT 'MID-IT-0001', 'M', NULL, client_id, 'EMA-MERCH-EUR', 'EUR', '00', '5814', DATE '2025-02-01' FROM mw4_seed_c WHERE client_number = 'EMA-C-0001';
INSERT INTO mw4_contract (contract_number, con_cat, parent_id, client_id, product_code, ccy, status, open_date)
SELECT 'TID-0001', 'D', (SELECT contract_id FROM mw4_contract WHERE contract_number = 'MID-IT-0001'),
       client_id, 'EMA-TERM-EUR', 'EUR', '00', DATE '2025-02-01' FROM mw4_seed_c WHERE client_number = 'EMA-C-0001';
INSERT INTO mw4_contract (contract_number, con_cat, parent_id, client_id, product_code, ccy, status, mcc, open_date)
SELECT 'MID-IT-0002', 'M', NULL, client_id, 'EMA-MERCH-EUR', 'EUR', '00', '5732', DATE '2025-06-15' FROM mw4_seed_c WHERE client_number = 'EMA-C-0002';
INSERT INTO mw4_contract (contract_number, con_cat, parent_id, client_id, product_code, ccy, status, open_date)
SELECT 'TID-0002', 'D', (SELECT contract_id FROM mw4_contract WHERE contract_number = 'MID-IT-0002'),
       client_id, 'EMA-TERM-EUR', 'EUR', '00', DATE '2025-06-15' FROM mw4_seed_c WHERE client_number = 'EMA-C-0002';
INSERT INTO mw4_contract (contract_number, con_cat, parent_id, client_id, product_code, ccy, status, open_date)
SELECT 'TID-0003', 'D', (SELECT contract_id FROM mw4_contract WHERE contract_number = 'MID-IT-0002'),
       client_id, 'EMA-TERM-EUR', 'EUR', '00', DATE '2025-06-15' FROM mw4_seed_c WHERE client_number = 'EMA-C-0002';

DROP VIEW mw4_seed_c;

-- balances (accounts and merchants)
INSERT INTO mw4_balance (contract_id, ledger) SELECT contract_id, 12000 FROM mw4_contract WHERE contract_number = 'DK-ACC-1001';
INSERT INTO mw4_balance (contract_id, ledger) SELECT contract_id, -3200 FROM mw4_contract WHERE contract_number = 'DK-ACC-1002';
INSERT INTO mw4_balance (contract_id, ledger) SELECT contract_id, 0     FROM mw4_contract WHERE contract_number = 'DK-ACC-2001';
INSERT INTO mw4_balance (contract_id, ledger) SELECT contract_id, -1500 FROM mw4_contract WHERE contract_number = 'DK-ACC-2001-01';
INSERT INTO mw4_balance (contract_id, ledger) SELECT contract_id, 500   FROM mw4_contract WHERE contract_number = 'DK-ACC-1003';
INSERT INTO mw4_balance (contract_id, ledger) SELECT contract_id, 2000  FROM mw4_contract WHERE contract_number = 'DK-ACC-1004';
INSERT INTO mw4_balance (contract_id, ledger) SELECT contract_id, 0     FROM mw4_contract WHERE contract_number IN ('MID-IT-0001', 'MID-IT-0002');

-- tariffs ---------------------------------------------------------------
-- GLOBAL
INSERT INTO mw4_tariff (domain_level, tariff_role, tariff_code, pct) VALUES ('GLOBAL', 'FEE', 'FX_MARKUP', 1.5);
INSERT INTO mw4_tariff (domain_level, tariff_role, tariff_code, fixed_amt) VALUES ('GLOBAL', 'FEE', 'ATM_FEE', 25);
-- debit card / account
INSERT INTO mw4_tariff (domain_level, product_code, tariff_role, tariff_code, fixed_amt) VALUES ('PRODUCT', 'NCB-DEB-CARD-DKK', 'FEE', 'ATM_FEE', 20);
INSERT INTO mw4_tariff (domain_level, product_code, tariff_role, tariff_code, max_amt, max_cnt) VALUES ('PRODUCT', 'NCB-DEB-CARD-DKK', 'SERVICE_LIMIT', 'DAILY_POS_LIMIT', 20000, 30);
INSERT INTO mw4_tariff (domain_level, product_code, tariff_role, tariff_code, max_amt, max_cnt) VALUES ('PRODUCT', 'NCB-DEB-CARD-DKK', 'SERVICE_LIMIT', 'DAILY_ATM_LIMIT', 5000, 5);
INSERT INTO mw4_tariff (domain_level, product_code, tariff_role, tariff_code, fixed_amt) VALUES ('PRODUCT', 'NCB-DEB-ACC-DKK', 'FEE', 'MONTHLY_FEE', 15);
-- credit card / account
INSERT INTO mw4_tariff (domain_level, product_code, tariff_role, tariff_code, pct, min_amt) VALUES ('PRODUCT', 'NCB-CRD-CARD-DKK', 'FEE', 'ATM_FEE', 2, 40);
INSERT INTO mw4_tariff (domain_level, product_code, tariff_role, tariff_code, max_amt, max_cnt) VALUES ('PRODUCT', 'NCB-CRD-CARD-DKK', 'SERVICE_LIMIT', 'DAILY_POS_LIMIT', 30000, 40);
INSERT INTO mw4_tariff (domain_level, product_code, tariff_role, tariff_code, max_amt, max_cnt) VALUES ('PRODUCT', 'NCB-CRD-CARD-DKK', 'SERVICE_LIMIT', 'DAILY_ATM_LIMIT', 4000, 4);
INSERT INTO mw4_tariff (domain_level, product_code, tariff_role, tariff_code, pct) VALUES ('PRODUCT', 'NCB-CRD-ACC-DKK', 'INTEREST', 'PURCHASE_INT', 18);
-- acquiring: merchant service charge, and one negotiated (personal) rate for TechStore
INSERT INTO mw4_tariff (domain_level, product_code, tariff_role, tariff_code, pct, min_amt) VALUES ('PRODUCT', 'EMA-MERCH-EUR', 'FEE', 'MSC', 1.2, 0.05);
INSERT INTO mw4_tariff (domain_level, contract_id, tariff_role, tariff_code, pct, min_amt)
SELECT 'PERSONAL', contract_id, 'FEE', 'MSC', 0.9, 0.05 FROM mw4_contract WHERE contract_number = 'MID-IT-0002';

-- FX rates (how many units of ccy_to for 1 ccy_from)
INSERT INTO mw4_fx_rate VALUES ('EUR', 'DKK', DATE '2026-12-14', 7.46);
INSERT INTO mw4_fx_rate VALUES ('USD', 'DKK', DATE '2026-12-14', 6.90);
INSERT INTO mw4_fx_rate VALUES ('DKK', 'EUR', DATE '2026-12-14', 0.134048);

-- an incoming scheme clearing file for the issuer (loaded in lesson 18)
-- line 1 matches an authorization you create in the auth lesson (RRN 000000000101)
-- line 2 has no authorization (an offline / forced presentment)
-- line 3 is for a card that does not exist
INSERT INTO mw4_clearing_in (file_name, line_no, pan, rrn, approval_code, trans_type, amount, ccy, settl_amt, settl_ccy, arn, mcc, merchant_name, txn_date)
VALUES ('ISS_CLR_20261214.dat', 1, '4999990000000015', '000000000101', NULL, 'PURCHASE', 450, 'DKK', 450, 'DKK', '74999990000000000000101', '5411', 'Netto Aarhus', DATE '2026-12-14');
INSERT INTO mw4_clearing_in (file_name, line_no, pan, rrn, approval_code, trans_type, amount, ccy, settl_amt, settl_ccy, arn, mcc, merchant_name, txn_date)
VALUES ('ISS_CLR_20261214.dat', 2, '5111110000000010', '000000000777', NULL, 'PURCHASE', 120, 'EUR', 120, 'EUR', '75111110000000000000777', '4111', 'DSB Train', DATE '2026-12-13');
INSERT INTO mw4_clearing_in (file_name, line_no, pan, rrn, approval_code, trans_type, amount, ccy, settl_amt, settl_ccy, arn, mcc, merchant_name, txn_date)
VALUES ('ISS_CLR_20261214.dat', 3, '4999990000009999', '000000000888', NULL, 'PURCHASE', 60, 'DKK', 60, 'DKK', '74999990000000000000888', '5812', 'Kebab House', DATE '2026-12-14');

-- a terminal batch for the acquirer (lesson 16)
INSERT INTO mw4_term_batch VALUES ('TID-0001', 1, 1, '499999******0015', 'PURCHASE', 12.50, 'EUR', '000000000501', DATE '2026-12-14', 'NEW', NULL, NULL);
INSERT INTO mw4_term_batch VALUES ('TID-0001', 1, 2, '511111******0010', 'PURCHASE',  8.00, 'EUR', '000000000502', DATE '2026-12-14', 'NEW', NULL, NULL);
INSERT INTO mw4_term_batch VALUES ('TID-0002', 7, 1, '400000******1234', 'PURCHASE', 899.00, 'EUR', '000000000601', DATE '2026-12-14', 'NEW', NULL, NULL);
INSERT INTO mw4_term_batch VALUES ('TID-0003', 3, 1, '520000******5678', 'PURCHASE', 249.00, 'EUR', '000000000602', DATE '2026-12-14', 'NEW', NULL, NULL);
INSERT INTO mw4_term_batch VALUES ('TID-0003', 3, 2, '520000******5678', 'REFUND',    49.00, 'EUR', '000000000603', DATE '2026-12-14', 'NEW', NULL, NULL);

COMMIT;


-- =====================================================================
-- mini-Way4 practice lab: packages
-- Install order matters: log -> cust -> core -> post -> auth -> clear -> acq -> eod
-- =====================================================================

-- ---------------------------------------------------------------- logging
CREATE OR REPLACE PACKAGE mw4_log_pkg AS
  PROCEDURE info (p_unit VARCHAR2, p_msg VARCHAR2);
  PROCEDURE warn (p_unit VARCHAR2, p_msg VARCHAR2);
  PROCEDURE error(p_unit VARCHAR2, p_msg VARCHAR2);
END mw4_log_pkg;
/
CREATE OR REPLACE PACKAGE BODY mw4_log_pkg AS
  PROCEDURE write(p_lvl VARCHAR2, p_unit VARCHAR2, p_msg VARCHAR2, p_stack VARCHAR2) IS
    PRAGMA AUTONOMOUS_TRANSACTION;           -- log rows survive a ROLLBACK of the caller
  BEGIN
    INSERT INTO mw4_log (lvl, unit, msg, err_stack)
    VALUES (p_lvl, SUBSTR(p_unit, 1, 60), SUBSTR(p_msg, 1, 4000), SUBSTR(p_stack, 1, 4000));
    COMMIT;
  END write;
  PROCEDURE info (p_unit VARCHAR2, p_msg VARCHAR2) IS BEGIN write('INFO',  p_unit, p_msg, NULL); END;
  PROCEDURE warn (p_unit VARCHAR2, p_msg VARCHAR2) IS BEGIN write('WARN',  p_unit, p_msg, NULL); END;
  PROCEDURE error(p_unit VARCHAR2, p_msg VARCHAR2) IS
  BEGIN
    write('ERROR', p_unit, p_msg, DBMS_UTILITY.FORMAT_ERROR_STACK || DBMS_UTILITY.FORMAT_ERROR_BACKTRACE);
  END error;
END mw4_log_pkg;
/

-- ---------------------------------------------------------------- customer hooks (YOU edit this one)
-- Platforms like Way4 let each client add custom logic without changing the vendor's core code.
-- In this lab the core packages call these two hooks; the defaults change nothing.
CREATE OR REPLACE PACKAGE mw4_cust AS
  -- called before a document is posted; set p_ok := FALSE to reject it
  PROCEDURE before_post(p_doc IN mw4_doc%ROWTYPE, p_ok OUT BOOLEAN, p_reason OUT VARCHAR2);
  -- called after the standard fee is calculated; return the fee to really charge
  FUNCTION fee_override(p_contract_id NUMBER, p_tariff_code VARCHAR2, p_amount NUMBER, p_default_fee NUMBER) RETURN NUMBER;
END mw4_cust;
/
CREATE OR REPLACE PACKAGE BODY mw4_cust AS
  PROCEDURE before_post(p_doc IN mw4_doc%ROWTYPE, p_ok OUT BOOLEAN, p_reason OUT VARCHAR2) IS
  BEGIN
    p_ok := TRUE;
    p_reason := NULL;
  END before_post;

  FUNCTION fee_override(p_contract_id NUMBER, p_tariff_code VARCHAR2, p_amount NUMBER, p_default_fee NUMBER) RETURN NUMBER IS
  BEGIN
    RETURN p_default_fee;
  END fee_override;
END mw4_cust;
/

-- ---------------------------------------------------------------- core
CREATE OR REPLACE PACKAGE mw4_core AS
  e_not_found   EXCEPTION;
  e_bad_status  EXCEPTION;
  PRAGMA EXCEPTION_INIT(e_not_found,  -20401);
  PRAGMA EXCEPTION_INIT(e_bad_status, -20402);

  FUNCTION  business_date RETURN DATE;
  FUNCTION  luhn_ok(p_pan VARCHAR2) RETURN VARCHAR2;            -- 'Y' / 'N' (usable in SQL)
  FUNCTION  mask_pan(p_pan VARCHAR2) RETURN VARCHAR2;           -- 499999******0015
  FUNCTION  contract_id_of(p_number VARCHAR2) RETURN NUMBER;    -- raises -20401 if missing
  FUNCTION  balance_owner(p_contract_id NUMBER) RETURN NUMBER;  -- card -> its account, device -> its merchant
  FUNCTION  available(p_contract_id NUMBER) RETURN NUMBER;      -- ledger + credit limit - blocked
  FUNCTION  find_tariff(p_contract_id NUMBER, p_code VARCHAR2) RETURN mw4_tariff%ROWTYPE;
  FUNCTION  fee_amount(p_contract_id NUMBER, p_code VARCHAR2, p_amount NUMBER) RETURN NUMBER;
  FUNCTION  fx(p_amount NUMBER, p_from VARCHAR2, p_to VARCHAR2) RETURN NUMBER;   -- no markup
  PROCEDURE set_status(p_contract_id NUMBER, p_new_status VARCHAR2, p_reason VARCHAR2);
  PROCEDURE add_event(p_contract_id NUMBER, p_code VARCHAR2, p_details VARCHAR2);
END mw4_core;
/
CREATE OR REPLACE PACKAGE BODY mw4_core AS

  FUNCTION business_date RETURN DATE IS
    v DATE;
  BEGIN
    SELECT business_date INTO v FROM mw4_bus_date WHERE id = 1;
    RETURN v;
  END business_date;

  FUNCTION luhn_ok(p_pan VARCHAR2) RETURN VARCHAR2 IS
    v_sum   PLS_INTEGER := 0;
    v_digit PLS_INTEGER;
    v_len   PLS_INTEGER := LENGTH(p_pan);
  BEGIN
    IF p_pan IS NULL OR NOT REGEXP_LIKE(p_pan, '^[0-9]{12,19}$') THEN
      RETURN 'N';
    END IF;
    FOR i IN 1 .. v_len LOOP
      v_digit := TO_NUMBER(SUBSTR(p_pan, v_len - i + 1, 1));    -- walk from the right
      IF MOD(i, 2) = 0 THEN                                      -- every 2nd digit from the right
        v_digit := v_digit * 2;
        IF v_digit > 9 THEN v_digit := v_digit - 9; END IF;
      END IF;
      v_sum := v_sum + v_digit;
    END LOOP;
    RETURN CASE WHEN MOD(v_sum, 10) = 0 THEN 'Y' ELSE 'N' END;
  END luhn_ok;

  FUNCTION mask_pan(p_pan VARCHAR2) RETURN VARCHAR2 IS
  BEGIN
    IF p_pan IS NULL OR LENGTH(p_pan) < 13 THEN RETURN p_pan; END IF;
    RETURN SUBSTR(p_pan, 1, 6) || RPAD('*', LENGTH(p_pan) - 10, '*') || SUBSTR(p_pan, -4);
  END mask_pan;

  FUNCTION contract_id_of(p_number VARCHAR2) RETURN NUMBER IS
    v NUMBER;
  BEGIN
    SELECT contract_id INTO v FROM mw4_contract WHERE contract_number = p_number;
    RETURN v;
  EXCEPTION
    WHEN NO_DATA_FOUND THEN
      RAISE_APPLICATION_ERROR(-20401, 'Contract not found: ' || mask_pan(p_number));
  END contract_id_of;

  FUNCTION balance_owner(p_contract_id NUMBER) RETURN NUMBER IS
    v_cat    mw4_contract.con_cat%TYPE;
    v_parent mw4_contract.parent_id%TYPE;
  BEGIN
    SELECT con_cat, parent_id INTO v_cat, v_parent FROM mw4_contract WHERE contract_id = p_contract_id;
    RETURN CASE WHEN v_cat IN ('C', 'D') THEN v_parent ELSE p_contract_id END;
  END balance_owner;

  FUNCTION available(p_contract_id NUMBER) RETURN NUMBER IS
    v NUMBER;
  BEGIN
    SELECT b.ledger + c.credit_limit - b.blocked
      INTO v
      FROM mw4_balance b JOIN mw4_contract c ON c.contract_id = b.contract_id
     WHERE b.contract_id = balance_owner(p_contract_id);
    RETURN v;
  END available;

  -- most specific tariff wins: PERSONAL (this contract or its balance owner) > PRODUCT > GLOBAL
  FUNCTION find_tariff(p_contract_id NUMBER, p_code VARCHAR2) RETURN mw4_tariff%ROWTYPE IS
    v_t     mw4_tariff%ROWTYPE;
    v_none  mw4_tariff%ROWTYPE;              -- all fields NULL: "no tariff"
    v_prod  mw4_contract.product_code%TYPE;
    v_owner NUMBER := balance_owner(p_contract_id);
    v_bd    DATE := business_date;
  BEGIN
    SELECT product_code INTO v_prod FROM mw4_contract WHERE contract_id = p_contract_id;
    SELECT t.* INTO v_t
      FROM mw4_tariff t
     WHERE t.tariff_code = p_code
       AND v_bd >= t.valid_from
       AND (t.valid_to IS NULL OR v_bd <= t.valid_to)
       AND (   (t.domain_level = 'PERSONAL' AND t.contract_id IN (p_contract_id, v_owner))
            OR (t.domain_level = 'PRODUCT'  AND t.product_code = v_prod)
            OR  t.domain_level = 'GLOBAL')
     ORDER BY CASE t.domain_level WHEN 'PERSONAL' THEN 1 WHEN 'PRODUCT' THEN 2 ELSE 3 END
     FETCH FIRST 1 ROW ONLY;
    RETURN v_t;
  EXCEPTION
    WHEN NO_DATA_FOUND THEN
      RETURN v_none;                         -- no tariff: caller decides (fee 0, no limit)
  END find_tariff;

  FUNCTION fee_amount(p_contract_id NUMBER, p_code VARCHAR2, p_amount NUMBER) RETURN NUMBER IS
    v_t   mw4_tariff%ROWTYPE := find_tariff(p_contract_id, p_code);
    v_fee NUMBER := 0;
  BEGIN
    IF v_t.tariff_id IS NOT NULL THEN
      v_fee := v_t.fixed_amt + ROUND(NVL(p_amount, 0) * v_t.pct / 100, 2);
      IF v_t.min_amt IS NOT NULL AND v_fee < v_t.min_amt THEN v_fee := v_t.min_amt; END IF;
      IF v_t.max_amt IS NOT NULL AND v_fee > v_t.max_amt THEN v_fee := v_t.max_amt; END IF;
    END IF;
    RETURN ROUND(mw4_cust.fee_override(p_contract_id, p_code, p_amount, v_fee), 2);
  END fee_amount;

  FUNCTION fx(p_amount NUMBER, p_from VARCHAR2, p_to VARCHAR2) RETURN NUMBER IS
    v_rate NUMBER;
  BEGIN
    IF p_from = p_to THEN RETURN p_amount; END IF;
    SELECT rate INTO v_rate
      FROM mw4_fx_rate
     WHERE ccy_from = p_from AND ccy_to = p_to AND rate_date <= business_date
     ORDER BY rate_date DESC
     FETCH FIRST 1 ROW ONLY;
    RETURN ROUND(p_amount * v_rate, 2);
  EXCEPTION
    WHEN NO_DATA_FOUND THEN
      RAISE_APPLICATION_ERROR(-20403, 'No FX rate ' || p_from || '->' || p_to);
  END fx;

  PROCEDURE add_event(p_contract_id NUMBER, p_code VARCHAR2, p_details VARCHAR2) IS
  BEGIN
    INSERT INTO mw4_event (contract_id, event_code, details) VALUES (p_contract_id, p_code, SUBSTR(p_details, 1, 400));
  END add_event;

  -- a status may only move to the same or a higher priority (lost/stolen cannot go back to 'ready')
  PROCEDURE set_status(p_contract_id NUMBER, p_new_status VARCHAR2, p_reason VARCHAR2) IS
    v_old     mw4_contract.status%TYPE;
    v_cat     mw4_contract.con_cat%TYPE;
    v_old_pri mw4_status_ref.priority%TYPE;
    v_new_pri mw4_status_ref.priority%TYPE;
  BEGIN
    SELECT c.status, c.con_cat, r.priority INTO v_old, v_cat, v_old_pri
      FROM mw4_contract c JOIN mw4_status_ref r ON r.status = c.status
     WHERE c.contract_id = p_contract_id
       FOR UPDATE OF c.status;
    BEGIN
      SELECT priority INTO v_new_pri FROM mw4_status_ref WHERE status = p_new_status;
    EXCEPTION
      WHEN NO_DATA_FOUND THEN RAISE_APPLICATION_ERROR(-20402, 'Unknown status ' || p_new_status);
    END;
    IF v_new_pri < v_old_pri THEN
      RAISE_APPLICATION_ERROR(-20402, 'Status ' || v_old || ' cannot change to ' || p_new_status || ' (lower priority)');
    END IF;
    UPDATE mw4_contract SET status = p_new_status WHERE contract_id = p_contract_id;
    add_event(p_contract_id, 'STATUS_CHANGE', v_old || '->' || p_new_status || ': ' || p_reason);
    -- closing an account deactivates its cards
    IF v_cat = 'A' AND p_new_status = '14' THEN
      FOR r IN (SELECT contract_id FROM mw4_contract
                 WHERE parent_id = p_contract_id AND con_cat = 'C' AND status NOT IN ('14', '57')) LOOP
        UPDATE mw4_contract SET status = '57' WHERE contract_id = r.contract_id;
        add_event(r.contract_id, 'STATUS_CHANGE', '->57: parent account closed');
      END LOOP;
    END IF;
  END set_status;
END mw4_core;
/

-- ---------------------------------------------------------------- posting (documents -> balances)
CREATE OR REPLACE PACKAGE mw4_post AS
  FUNCTION create_doc(p_target_id NUMBER, p_service_class VARCHAR2, p_trans_type VARCHAR2, p_direction VARCHAR2,
                      p_amount NUMBER, p_ccy VARCHAR2, p_settl_amt NUMBER DEFAULT NULL, p_settl_ccy VARCHAR2 DEFAULT NULL,
                      p_rrn VARCHAR2 DEFAULT NULL, p_arn VARCHAR2 DEFAULT NULL, p_auth_id NUMBER DEFAULT NULL,
                      p_orig_doc_id NUMBER DEFAULT NULL, p_src_file VARCHAR2 DEFAULT NULL, p_src_line NUMBER DEFAULT NULL)
    RETURN NUMBER;
  PROCEDURE post_doc(p_doc_id NUMBER);
  FUNCTION  post_waiting(p_up_to DATE) RETURN NUMBER;     -- posts all WAIT docs, returns count
END mw4_post;
/
CREATE OR REPLACE PACKAGE BODY mw4_post AS

  FUNCTION create_doc(p_target_id NUMBER, p_service_class VARCHAR2, p_trans_type VARCHAR2, p_direction VARCHAR2,
                      p_amount NUMBER, p_ccy VARCHAR2, p_settl_amt NUMBER DEFAULT NULL, p_settl_ccy VARCHAR2 DEFAULT NULL,
                      p_rrn VARCHAR2 DEFAULT NULL, p_arn VARCHAR2 DEFAULT NULL, p_auth_id NUMBER DEFAULT NULL,
                      p_orig_doc_id NUMBER DEFAULT NULL, p_src_file VARCHAR2 DEFAULT NULL, p_src_line NUMBER DEFAULT NULL)
    RETURN NUMBER IS
    v_id NUMBER;
  BEGIN
    INSERT INTO mw4_doc (target_contract_id, service_class, trans_type, direction, trans_amt, trans_ccy,
                         settl_amt, settl_ccy, rrn, arn, auth_id, orig_doc_id, business_date, src_file, src_line)
    VALUES (p_target_id, p_service_class, p_trans_type, p_direction, p_amount, p_ccy,
            NVL(p_settl_amt, p_amount), NVL(p_settl_ccy, p_ccy), p_rrn, p_arn, p_auth_id, p_orig_doc_id,
            mw4_core.business_date, p_src_file, p_src_line)
    RETURNING doc_id INTO v_id;
    RETURN v_id;
  END create_doc;

  PROCEDURE post_doc(p_doc_id NUMBER) IS
    v_doc     mw4_doc%ROWTYPE;
    v_owner   NUMBER;
    v_acc_ccy mw4_contract.ccy%TYPE;
    v_amt     NUMBER;
    v_ok      BOOLEAN;
    v_reason  VARCHAR2(100);
    v_fee     NUMBER;
    v_fee_doc NUMBER;
    v_hold    NUMBER;
  BEGIN
    SELECT * INTO v_doc FROM mw4_doc WHERE doc_id = p_doc_id FOR UPDATE;
    IF v_doc.posting_status <> 'WAIT' THEN
      RETURN;                                          -- already handled: posting twice must do nothing
    END IF;

    mw4_cust.before_post(v_doc, v_ok, v_reason);
    IF NOT v_ok THEN
      UPDATE mw4_doc SET posting_status = 'REJECTED', reject_reason = v_reason, posting_date = mw4_core.business_date
       WHERE doc_id = p_doc_id;
      mw4_log_pkg.warn('mw4_post.post_doc', 'doc ' || p_doc_id || ' rejected by cust: ' || v_reason);
      RETURN;
    END IF;

    v_owner := mw4_core.balance_owner(v_doc.target_contract_id);
    SELECT ccy INTO v_acc_ccy FROM mw4_contract WHERE contract_id = v_owner;
    v_amt := CASE WHEN v_doc.settl_ccy = v_acc_ccy THEN v_doc.settl_amt
                  ELSE mw4_core.fx(v_doc.settl_amt, v_doc.settl_ccy, v_acc_ccy) END;

    UPDATE mw4_balance
       SET ledger = ledger + CASE v_doc.direction WHEN 'C' THEN v_amt ELSE -v_amt END
     WHERE contract_id = v_owner;
    INSERT INTO mw4_entry (doc_id, contract_id, dr_cr, amount, ccy, entry_date)
    VALUES (p_doc_id, v_owner, v_doc.direction, v_amt, v_acc_ccy, mw4_core.business_date);

    -- the cleared document replaces the authorization hold
    IF v_doc.auth_id IS NOT NULL THEN
      UPDATE mw4_auth SET status = 'MATCHED'
       WHERE auth_id = v_doc.auth_id AND status = 'ACTIVE'
      RETURNING hold_amt INTO v_hold;
      IF SQL%ROWCOUNT = 1 THEN
        UPDATE mw4_balance SET blocked = blocked - v_hold WHERE contract_id = v_owner;
      END IF;
    END IF;

    UPDATE mw4_doc SET posting_status = 'POSTED', posting_date = mw4_core.business_date WHERE doc_id = p_doc_id;

    -- foreign currency on the issuer side: charge the FX markup as its own fee document
    IF v_doc.service_class = 'T' AND v_doc.settl_ccy <> v_acc_ccy
       AND mw4_core.balance_owner(v_doc.target_contract_id) <> v_doc.target_contract_id
       AND v_doc.direction = 'D' THEN
      v_fee := mw4_core.fee_amount(v_doc.target_contract_id, 'FX_MARKUP', v_amt);
      IF v_fee > 0 THEN
        v_fee_doc := create_doc(v_doc.target_contract_id, 'M', 'FX_FEE', 'D', v_fee, v_acc_ccy, p_orig_doc_id => p_doc_id);
        post_doc(v_fee_doc);
      END IF;
    END IF;

    -- transaction fees charged per document (issuer side): ATM fee
    IF v_doc.service_class = 'T' AND v_doc.trans_type = 'ATM' THEN
      v_fee := mw4_core.fee_amount(v_doc.target_contract_id, 'ATM_FEE', v_amt);
      IF v_fee > 0 THEN
        v_fee_doc := create_doc(v_doc.target_contract_id, 'M', 'ATM_FEE', 'D', v_fee, v_acc_ccy, p_orig_doc_id => p_doc_id);
        post_doc(v_fee_doc);
      END IF;
    END IF;
  END post_doc;

  FUNCTION post_waiting(p_up_to DATE) RETURN NUMBER IS
    v_n NUMBER := 0;
  BEGIN
    FOR d IN (SELECT doc_id FROM mw4_doc WHERE posting_status = 'WAIT' AND business_date <= p_up_to ORDER BY doc_id) LOOP
      BEGIN
        SAVEPOINT one_doc;
        post_doc(d.doc_id);
        v_n := v_n + 1;
      EXCEPTION
        WHEN OTHERS THEN
          ROLLBACK TO one_doc;
          mw4_log_pkg.error('mw4_post.post_waiting', 'doc ' || d.doc_id || ' failed: ' || SQLERRM);
          UPDATE mw4_doc SET posting_status = 'REJECTED', reject_reason = SUBSTR(SQLERRM, 1, 100) WHERE doc_id = d.doc_id;
      END;
    END LOOP;
    RETURN v_n;
  END post_waiting;
END mw4_post;
/

-- ---------------------------------------------------------------- issuer authorization
CREATE OR REPLACE PACKAGE mw4_auth_pkg AS
  PROCEDURE authorize(p_pan VARCHAR2, p_trans_type VARCHAR2, p_amount NUMBER, p_ccy VARCHAR2,
                      p_mcc VARCHAR2, p_merchant VARCHAR2, p_terminal VARCHAR2, p_rrn VARCHAR2,
                      o_resp OUT VARCHAR2, o_auth_id OUT NUMBER);
  PROCEDURE reverse_auth(p_pan VARCHAR2, p_rrn VARCHAR2);
END mw4_auth_pkg;
/
CREATE OR REPLACE PACKAGE BODY mw4_auth_pkg AS

  PROCEDURE log_decline(p_card_id NUMBER, p_pan VARCHAR2, p_rrn VARCHAR2, p_type VARCHAR2, p_amount NUMBER,
                        p_ccy VARCHAR2, p_mcc VARCHAR2, p_merchant VARCHAR2, p_terminal VARCHAR2,
                        p_resp VARCHAR2, p_reason VARCHAR2, o_auth_id OUT NUMBER) IS
  BEGIN
    INSERT INTO mw4_auth (card_contract_id, pan_masked, rrn, trans_type, amount, ccy, mcc, merchant_name, terminal_id,
                          resp_code, status, decline_reason, auth_date)
    VALUES (p_card_id, mw4_core.mask_pan(p_pan), p_rrn, p_type, p_amount, p_ccy, p_mcc, p_merchant, p_terminal,
            p_resp, 'DECLINED', p_reason, mw4_core.business_date)
    RETURNING auth_id INTO o_auth_id;
  END log_decline;

  PROCEDURE authorize(p_pan VARCHAR2, p_trans_type VARCHAR2, p_amount NUMBER, p_ccy VARCHAR2,
                      p_mcc VARCHAR2, p_merchant VARCHAR2, p_terminal VARCHAR2, p_rrn VARCHAR2,
                      o_resp OUT VARCHAR2, o_auth_id OUT NUMBER) IS
    v_card     mw4_contract%ROWTYPE;
    v_acc      mw4_contract%ROWTYPE;
    v_rule     mw4_status_ref.auth_rule%TYPE;
    v_st_resp  mw4_status_ref.resp_code%TYPE;
    v_bd       DATE := mw4_core.business_date;
    v_bill     NUMBER;
    v_lim      mw4_tariff%ROWTYPE;
    v_used_amt NUMBER := 0;
    v_used_cnt NUMBER := 0;
    v_prev     mw4_auth%ROWTYPE;
  BEGIN
    -- 0. the same RRN on the same card again (network retry): return the first answer, do nothing twice
    BEGIN
      SELECT a.* INTO v_prev
        FROM mw4_auth a JOIN mw4_contract c ON c.contract_id = a.card_contract_id
       WHERE c.contract_number = p_pan AND a.rrn = p_rrn
       ORDER BY a.auth_id
       FETCH FIRST 1 ROW ONLY;
      o_resp := v_prev.resp_code;
      o_auth_id := v_prev.auth_id;
      mw4_log_pkg.info('mw4_auth_pkg.authorize', 'duplicate RRN ' || p_rrn || ', returning ' || o_resp);
      RETURN;
    EXCEPTION
      WHEN NO_DATA_FOUND THEN NULL;
    END;

    -- 1. card number valid and known?
    IF mw4_core.luhn_ok(p_pan) = 'N' THEN
      log_decline(NULL, p_pan, p_rrn, p_trans_type, p_amount, p_ccy, p_mcc, p_merchant, p_terminal, '14', 'Luhn check failed', o_auth_id);
      o_resp := '14'; RETURN;
    END IF;
    BEGIN
      SELECT * INTO v_card FROM mw4_contract WHERE contract_number = p_pan AND con_cat = 'C';
    EXCEPTION
      WHEN NO_DATA_FOUND THEN
        log_decline(NULL, p_pan, p_rrn, p_trans_type, p_amount, p_ccy, p_mcc, p_merchant, p_terminal, '14', 'Unknown card', o_auth_id);
        o_resp := '14'; RETURN;
    END;

    -- 2. card status
    SELECT auth_rule, resp_code INTO v_rule, v_st_resp FROM mw4_status_ref WHERE status = v_card.status;
    IF v_rule <> 'ACCEPT' AND p_trans_type <> 'REFUND' THEN
      log_decline(v_card.contract_id, p_pan, p_rrn, p_trans_type, p_amount, p_ccy, p_mcc, p_merchant, p_terminal, v_st_resp,
                  'Card status ' || v_card.status, o_auth_id);
      o_resp := v_st_resp; RETURN;
    END IF;

    -- 3. expiry (a card is valid until the end of its expiry month)
    IF v_card.expiry < v_bd THEN
      log_decline(v_card.contract_id, p_pan, p_rrn, p_trans_type, p_amount, p_ccy, p_mcc, p_merchant, p_terminal, '54', 'Expired card', o_auth_id);
      o_resp := '54'; RETURN;
    END IF;

    -- 4. account status
    SELECT * INTO v_acc FROM mw4_contract WHERE contract_id = v_card.parent_id;
    IF v_acc.status <> '00' THEN
      log_decline(v_card.contract_id, p_pan, p_rrn, p_trans_type, p_amount, p_ccy, p_mcc, p_merchant, p_terminal, '05',
                  'Account status ' || v_acc.status, o_auth_id);
      o_resp := '05'; RETURN;
    END IF;

    -- 5. amount in the account (billing) currency, with the FX markup for foreign currency
    v_bill := mw4_core.fx(p_amount, p_ccy, v_acc.ccy);
    IF p_ccy <> v_acc.ccy THEN
      v_bill := v_bill + mw4_core.fee_amount(v_card.contract_id, 'FX_MARKUP', v_bill);
    END IF;

    IF p_trans_type <> 'REFUND' THEN
      -- 6. daily usage limits (amount and count) from SERVICE_LIMIT tariffs
      v_lim := mw4_core.find_tariff(v_card.contract_id,
                                     CASE p_trans_type WHEN 'ATM' THEN 'DAILY_ATM_LIMIT' ELSE 'DAILY_POS_LIMIT' END);
      BEGIN
        SELECT CASE p_trans_type WHEN 'ATM' THEN atm_amt ELSE pos_amt END,
               CASE p_trans_type WHEN 'ATM' THEN atm_cnt ELSE pos_cnt END
          INTO v_used_amt, v_used_cnt
          FROM mw4_usage WHERE contract_id = v_card.contract_id AND usage_date = v_bd;
      EXCEPTION
        WHEN NO_DATA_FOUND THEN v_used_amt := 0; v_used_cnt := 0;
      END;
      IF v_lim.tariff_id IS NOT NULL AND v_used_amt + v_bill > v_lim.max_amt THEN
        log_decline(v_card.contract_id, p_pan, p_rrn, p_trans_type, p_amount, p_ccy, p_mcc, p_merchant, p_terminal, '61',
                    'Daily amount limit', o_auth_id);
        o_resp := '61'; RETURN;
      END IF;
      IF v_lim.tariff_id IS NOT NULL AND v_used_cnt + 1 > v_lim.max_cnt THEN
        log_decline(v_card.contract_id, p_pan, p_rrn, p_trans_type, p_amount, p_ccy, p_mcc, p_merchant, p_terminal, '65',
                    'Daily count limit', o_auth_id);
        o_resp := '65'; RETURN;
      END IF;

      -- 7. funds (lock the balance row so two authorizations can't both spend the same money)
      SELECT * INTO v_acc FROM mw4_contract WHERE contract_id = v_acc.contract_id;
      DECLARE
        v_ledger  mw4_balance.ledger%TYPE;
        v_blocked mw4_balance.blocked%TYPE;
      BEGIN
        SELECT ledger, blocked INTO v_ledger, v_blocked FROM mw4_balance WHERE contract_id = v_acc.contract_id FOR UPDATE;
        IF v_ledger + v_acc.credit_limit - v_blocked < v_bill THEN
          log_decline(v_card.contract_id, p_pan, p_rrn, p_trans_type, p_amount, p_ccy, p_mcc, p_merchant, p_terminal, '51',
                      'Insufficient funds', o_auth_id);
          o_resp := '51'; RETURN;
        END IF;
      END;
    END IF;

    -- 8. approve: create the authorization with its hold, update usage
    INSERT INTO mw4_auth (card_contract_id, pan_masked, rrn, trans_type, amount, ccy, billing_amt, mcc, merchant_name,
                          terminal_id, resp_code, approval_code, status, hold_amt, auth_date)
    VALUES (v_card.contract_id, mw4_core.mask_pan(p_pan), p_rrn, p_trans_type, p_amount, p_ccy, v_bill, p_mcc, p_merchant,
            p_terminal, '00', NULL, 'ACTIVE', CASE WHEN p_trans_type = 'REFUND' THEN 0 ELSE v_bill END, v_bd)
    RETURNING auth_id INTO o_auth_id;
    UPDATE mw4_auth SET approval_code = LPAD(MOD(o_auth_id * 7919, 1000000), 6, '0') WHERE auth_id = o_auth_id;

    IF p_trans_type <> 'REFUND' THEN
      UPDATE mw4_balance SET blocked = blocked + v_bill WHERE contract_id = v_acc.contract_id;
      MERGE INTO mw4_usage u
      USING (SELECT v_card.contract_id AS cid, v_bd AS d FROM dual) s
         ON (u.contract_id = s.cid AND u.usage_date = s.d)
       WHEN MATCHED THEN UPDATE SET
            u.pos_amt = u.pos_amt + CASE WHEN p_trans_type = 'ATM' THEN 0 ELSE v_bill END,
            u.pos_cnt = u.pos_cnt + CASE WHEN p_trans_type = 'ATM' THEN 0 ELSE 1 END,
            u.atm_amt = u.atm_amt + CASE WHEN p_trans_type = 'ATM' THEN v_bill ELSE 0 END,
            u.atm_cnt = u.atm_cnt + CASE WHEN p_trans_type = 'ATM' THEN 1 ELSE 0 END
       WHEN NOT MATCHED THEN INSERT (contract_id, usage_date, pos_amt, pos_cnt, atm_amt, atm_cnt)
            VALUES (s.cid, s.d,
                    CASE WHEN p_trans_type = 'ATM' THEN 0 ELSE v_bill END, CASE WHEN p_trans_type = 'ATM' THEN 0 ELSE 1 END,
                    CASE WHEN p_trans_type = 'ATM' THEN v_bill ELSE 0 END, CASE WHEN p_trans_type = 'ATM' THEN 1 ELSE 0 END);
    END IF;
    o_resp := '00';
  END authorize;

  -- reversal: the merchant cancelled before clearing; release the hold
  PROCEDURE reverse_auth(p_pan VARCHAR2, p_rrn VARCHAR2) IS
    v_auth mw4_auth%ROWTYPE;
    v_acc  NUMBER;
  BEGIN
    SELECT a.* INTO v_auth
      FROM mw4_auth a JOIN mw4_contract c ON c.contract_id = a.card_contract_id
     WHERE c.contract_number = p_pan AND a.rrn = p_rrn AND a.status = 'ACTIVE'
       FOR UPDATE OF a.status;
    v_acc := mw4_core.balance_owner(v_auth.card_contract_id);
    UPDATE mw4_auth SET status = 'REVERSED' WHERE auth_id = v_auth.auth_id;
    UPDATE mw4_balance SET blocked = blocked - v_auth.hold_amt WHERE contract_id = v_acc;
    UPDATE mw4_usage
       SET pos_amt = pos_amt - CASE WHEN v_auth.trans_type = 'ATM' THEN 0 ELSE v_auth.hold_amt END,
           pos_cnt = pos_cnt - CASE WHEN v_auth.trans_type = 'ATM' THEN 0 ELSE 1 END,
           atm_amt = atm_amt - CASE WHEN v_auth.trans_type = 'ATM' THEN v_auth.hold_amt ELSE 0 END,
           atm_cnt = atm_cnt - CASE WHEN v_auth.trans_type = 'ATM' THEN 1 ELSE 0 END
     WHERE contract_id = v_auth.card_contract_id AND usage_date = v_auth.auth_date;
  EXCEPTION
    WHEN NO_DATA_FOUND THEN
      RAISE_APPLICATION_ERROR(-20410, 'No active authorization for RRN ' || p_rrn);
  END reverse_auth;
END mw4_auth_pkg;
/

-- ---------------------------------------------------------------- issuer incoming clearing
CREATE OR REPLACE PACKAGE mw4_clear AS
  PROCEDURE load_file(p_file VARCHAR2, o_matched OUT NUMBER, o_no_auth OUT NUMBER, o_errors OUT NUMBER);
END mw4_clear;
/
CREATE OR REPLACE PACKAGE BODY mw4_clear AS
  PROCEDURE load_file(p_file VARCHAR2, o_matched OUT NUMBER, o_no_auth OUT NUMBER, o_errors OUT NUMBER) IS
    v_card_id NUMBER;
    v_auth_id NUMBER;
    v_doc_id  NUMBER;
    v_dir     CHAR(1);
  BEGIN
    o_matched := 0; o_no_auth := 0; o_errors := 0;
    FOR l IN (SELECT * FROM mw4_clearing_in WHERE file_name = p_file AND status = 'NEW' ORDER BY line_no) LOOP
      BEGIN
        SAVEPOINT one_line;
        v_auth_id := NULL;
        SELECT contract_id INTO v_card_id FROM mw4_contract WHERE contract_number = l.pan AND con_cat = 'C';
        -- match the presentment to its authorization: same card, same RRN, still ACTIVE
        BEGIN
          SELECT auth_id INTO v_auth_id
            FROM mw4_auth
           WHERE card_contract_id = v_card_id AND rrn = l.rrn AND status = 'ACTIVE'
           FETCH FIRST 1 ROW ONLY;
        EXCEPTION
          WHEN NO_DATA_FOUND THEN v_auth_id := NULL;
        END;
        v_dir := CASE WHEN l.trans_type = 'REFUND' THEN 'C' ELSE 'D' END;
        v_doc_id := mw4_post.create_doc(v_card_id, 'T', l.trans_type, v_dir, l.amount, l.ccy, l.settl_amt, l.settl_ccy,
                                        l.rrn, l.arn, v_auth_id, NULL, p_file, l.line_no);
        UPDATE mw4_clearing_in
           SET status = CASE WHEN v_auth_id IS NULL THEN 'NO_AUTH' ELSE 'MATCHED' END, doc_id = v_doc_id
         WHERE file_name = l.file_name AND line_no = l.line_no;
        IF v_auth_id IS NULL THEN o_no_auth := o_no_auth + 1; ELSE o_matched := o_matched + 1; END IF;
      EXCEPTION
        WHEN NO_DATA_FOUND THEN
          ROLLBACK TO one_line;
          UPDATE mw4_clearing_in SET status = 'ERROR', err = 'Card not found'
           WHERE file_name = l.file_name AND line_no = l.line_no;
          o_errors := o_errors + 1;
        WHEN OTHERS THEN
          ROLLBACK TO one_line;
          mw4_log_pkg.error('mw4_clear.load_file', p_file || ' line ' || l.line_no || ': ' || SQLERRM);
          UPDATE mw4_clearing_in SET status = 'ERROR', err = SUBSTR(SQLERRM, 1, 200)
           WHERE file_name = l.file_name AND line_no = l.line_no;
          o_errors := o_errors + 1;
      END;
    END LOOP;
    mw4_log_pkg.info('mw4_clear.load_file', p_file || ': matched ' || o_matched || ', no auth ' || o_no_auth || ', errors ' || o_errors);
  END load_file;
END mw4_clear;
/

-- ---------------------------------------------------------------- acquirer: capture terminal batches
CREATE OR REPLACE PACKAGE mw4_acq AS
  FUNCTION capture_batches RETURN NUMBER;       -- creates merchant credit/debit documents, returns count
END mw4_acq;
/
CREATE OR REPLACE PACKAGE BODY mw4_acq AS
  FUNCTION capture_batches RETURN NUMBER IS
    v_dev_id NUMBER;
    v_doc_id NUMBER;
    v_n      NUMBER := 0;
  BEGIN
    FOR b IN (SELECT * FROM mw4_term_batch WHERE status = 'NEW' ORDER BY terminal_id, batch_no, line_no) LOOP
      BEGIN
        SAVEPOINT one_line;
        SELECT contract_id INTO v_dev_id FROM mw4_contract WHERE contract_number = b.terminal_id AND con_cat = 'D';
        -- purchase: we owe the merchant (credit); refund: the merchant owes us (debit)
        v_doc_id := mw4_post.create_doc(v_dev_id, 'T', b.trans_type, CASE b.trans_type WHEN 'REFUND' THEN 'D' ELSE 'C' END,
                                        b.amount, b.ccy, p_rrn => b.rrn,
                                        p_src_file => 'TB:' || b.terminal_id || ':' || b.batch_no, p_src_line => b.line_no);
        UPDATE mw4_term_batch SET status = 'CAPTURED', doc_id = v_doc_id
         WHERE terminal_id = b.terminal_id AND batch_no = b.batch_no AND line_no = b.line_no;
        v_n := v_n + 1;
      EXCEPTION
        WHEN OTHERS THEN
          ROLLBACK TO one_line;
          UPDATE mw4_term_batch SET status = 'ERROR', err = SUBSTR(SQLERRM, 1, 200)
           WHERE terminal_id = b.terminal_id AND batch_no = b.batch_no AND line_no = b.line_no;
      END;
    END LOOP;
    RETURN v_n;
  END capture_batches;
END mw4_acq;
/

-- ---------------------------------------------------------------- end of day
CREATE OR REPLACE PACKAGE mw4_eod AS
  PROCEDURE run(p_commit BOOLEAN DEFAULT TRUE);
END mw4_eod;
/
CREATE OR REPLACE PACKAGE BODY mw4_eod AS
  g_bd     DATE;
  g_commit BOOLEAN;

  FUNCTION step_done(p_step VARCHAR2) RETURN BOOLEAN IS
    v NUMBER;
  BEGIN
    SELECT COUNT(*) INTO v FROM mw4_eod_run WHERE business_date = g_bd AND step = p_step AND status = 'DONE';
    RETURN v > 0;
  END step_done;

  PROCEDURE mark(p_step VARCHAR2, p_status VARCHAR2, p_rows NUMBER DEFAULT NULL, p_err VARCHAR2 DEFAULT NULL) IS
  BEGIN
    MERGE INTO mw4_eod_run r
    USING (SELECT g_bd AS d, p_step AS s FROM dual) x ON (r.business_date = x.d AND r.step = x.s)
     WHEN MATCHED THEN UPDATE SET status = p_status, rows_done = p_rows, err = p_err,
                                   started = CASE WHEN p_status = 'RUNNING' THEN SYSTIMESTAMP ELSE started END,
                                   finished = CASE WHEN p_status = 'RUNNING' THEN NULL ELSE SYSTIMESTAMP END
     WHEN NOT MATCHED THEN INSERT (business_date, step, status, started, rows_done, err)
                           VALUES (g_bd, p_step, p_status, SYSTIMESTAMP, p_rows, p_err);
  END mark;

  PROCEDURE finish_step IS
  BEGIN
    IF g_commit THEN COMMIT; END IF;      -- each finished step is saved: a restart continues after it
  END finish_step;

  -- step 1: authorizations not cleared within 7 days expire and give the money back
  FUNCTION expire_auths RETURN NUMBER IS
    v_n NUMBER := 0;
  BEGIN
    FOR a IN (SELECT auth_id, card_contract_id, hold_amt FROM mw4_auth
               WHERE status = 'ACTIVE' AND auth_date < g_bd - 7 FOR UPDATE) LOOP
      UPDATE mw4_auth SET status = 'EXPIRED' WHERE auth_id = a.auth_id;
      UPDATE mw4_balance SET blocked = blocked - a.hold_amt
       WHERE contract_id = mw4_core.balance_owner(a.card_contract_id);
      v_n := v_n + 1;
    END LOOP;
    RETURN v_n;
  END expire_auths;

  -- step 3: monthly account fee on the product's billing day (only once per month)
  FUNCTION monthly_fees RETURN NUMBER IS
    v_n   NUMBER := 0;
    v_fee NUMBER;
    v_doc NUMBER;
  BEGIN
    FOR a IN (SELECT c.contract_id, c.ccy
                FROM mw4_contract c JOIN mw4_product p ON p.product_code = c.product_code
               WHERE c.con_cat = 'A' AND c.status = '00' AND p.billing_day = EXTRACT(DAY FROM g_bd)
                 AND NOT EXISTS (SELECT 1 FROM mw4_doc d
                                  WHERE d.target_contract_id = c.contract_id AND d.trans_type = 'MFEE'
                                    AND TRUNC(d.business_date, 'MM') = TRUNC(g_bd, 'MM'))) LOOP
      v_fee := mw4_core.fee_amount(a.contract_id, 'MONTHLY_FEE', 0);
      IF v_fee > 0 THEN
        v_doc := mw4_post.create_doc(a.contract_id, 'M', 'MFEE', 'D', v_fee, a.ccy);
        mw4_post.post_doc(v_doc);
        v_n := v_n + 1;
      END IF;
    END LOOP;
    RETURN v_n;
  END monthly_fees;

  -- step 4: merchant settlement: gross of today's posted terminal documents, minus the MSC fee
  FUNCTION settle_merchants RETURN NUMBER IS
    v_n   NUMBER := 0;
    v_fee NUMBER;
    v_doc NUMBER;
  BEGIN
    FOR m IN (SELECT dev.parent_id AS merchant_id, mer.ccy,
                     COUNT(*) AS cnt,
                     SUM(CASE d.direction WHEN 'C' THEN d.settl_amt ELSE -d.settl_amt END) AS gross,
                     SUM(CASE WHEN d.direction = 'C' THEN d.settl_amt ELSE 0 END) AS sales
                FROM mw4_doc d
                JOIN mw4_contract dev ON dev.contract_id = d.target_contract_id AND dev.con_cat = 'D'
                JOIN mw4_contract mer ON mer.contract_id = dev.parent_id
               WHERE d.posting_status = 'POSTED' AND d.service_class = 'T' AND d.business_date = g_bd
                 AND NOT EXISTS (SELECT 1 FROM mw4_settlement s
                                  WHERE s.merchant_contract_id = dev.parent_id AND s.business_date = g_bd)
               GROUP BY dev.parent_id, mer.ccy) LOOP
      v_fee := mw4_core.fee_amount(m.merchant_id, 'MSC', m.sales);
      INSERT INTO mw4_settlement (merchant_contract_id, business_date, doc_count, gross, fee, net)
      VALUES (m.merchant_id, g_bd, m.cnt, m.gross, v_fee, m.gross - v_fee);
      IF v_fee > 0 THEN
        v_doc := mw4_post.create_doc(m.merchant_id, 'M', 'MSC', 'D', v_fee, m.ccy);
        mw4_post.post_doc(v_doc);
      END IF;
      v_n := v_n + 1;
    END LOOP;
    RETURN v_n;
  END settle_merchants;

  PROCEDURE run(p_commit BOOLEAN DEFAULT TRUE) IS
    v_rows NUMBER;
    v_step VARCHAR2(30);
  BEGIN
    g_bd := mw4_core.business_date;
    g_commit := p_commit;
    mw4_log_pkg.info('mw4_eod.run', 'EOD start for ' || TO_CHAR(g_bd, 'YYYY-MM-DD'));

    v_step := 'EXPIRE_AUTHS';
    IF NOT step_done(v_step) THEN mark(v_step, 'RUNNING'); v_rows := expire_auths; mark(v_step, 'DONE', v_rows); finish_step; END IF;

    v_step := 'POST_DOCS';
    IF NOT step_done(v_step) THEN mark(v_step, 'RUNNING'); v_rows := mw4_post.post_waiting(g_bd); mark(v_step, 'DONE', v_rows); finish_step; END IF;

    v_step := 'MONTHLY_FEES';
    IF NOT step_done(v_step) THEN mark(v_step, 'RUNNING'); v_rows := monthly_fees; mark(v_step, 'DONE', v_rows); finish_step; END IF;

    v_step := 'MERCHANT_SETTLEMENT';
    IF NOT step_done(v_step) THEN mark(v_step, 'RUNNING'); v_rows := settle_merchants; mark(v_step, 'DONE', v_rows); finish_step; END IF;

    v_step := 'NEXT_BUSINESS_DATE';
    IF NOT step_done(v_step) THEN
      mark(v_step, 'RUNNING');
      mark(v_step, 'DONE', 1);                    -- record DONE under the old date first
      UPDATE mw4_bus_date SET business_date = business_date + 1 WHERE id = 1;
      finish_step;
    END IF;
    mw4_log_pkg.info('mw4_eod.run', 'EOD done for ' || TO_CHAR(g_bd, 'YYYY-MM-DD'));
  EXCEPTION
    WHEN OTHERS THEN
      mw4_log_pkg.error('mw4_eod.run', 'EOD failed in step ' || v_step || ': ' || SQLERRM);
      IF g_commit THEN
        ROLLBACK;                                  -- undo the half-done step only (earlier steps were committed)
        mark(v_step, 'FAILED', NULL, SUBSTR(SQLERRM, 1, 400));
        COMMIT;
      END IF;
      RAISE;
  END run;
END mw4_eod;
/

-- quick check: every object should be VALID
SELECT object_name, object_type, status FROM user_objects WHERE object_name LIKE 'MW4%' AND object_type LIKE 'PACKAGE%' ORDER BY 1, 2;
