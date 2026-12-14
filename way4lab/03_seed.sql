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
