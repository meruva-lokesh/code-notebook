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
