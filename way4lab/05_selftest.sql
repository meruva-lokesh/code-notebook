-- =====================================================================
-- mini-Way4 practice lab: self-test
-- Runs every flow once, prints PASS/FAIL, then ROLLS BACK (your data stays as installed).
-- Run with SET SERVEROUTPUT ON, as a script (F5).
-- =====================================================================
SET SERVEROUTPUT ON
DECLARE
  v_pass  PLS_INTEGER := 0;
  v_fail  PLS_INTEGER := 0;
  v_resp  VARCHAR2(2);
  v_auth  NUMBER;
  v_auth2 NUMBER;
  v_m     NUMBER; v_n NUMBER; v_e NUMBER;
  v_cnt   NUMBER;
  v_txt   VARCHAR2(40);

  PROCEDURE eq(p_name VARCHAR2, p_got VARCHAR2, p_exp VARCHAR2) IS
  BEGIN
    IF (p_got = p_exp) OR (p_got IS NULL AND p_exp IS NULL) THEN
      v_pass := v_pass + 1;
      DBMS_OUTPUT.PUT_LINE('PASS  ' || p_name);
    ELSE
      v_fail := v_fail + 1;
      DBMS_OUTPUT.PUT_LINE('FAIL  ' || p_name || '  expected [' || p_exp || '] got [' || p_got || ']');
    END IF;
  END eq;

  FUNCTION avail(p_number VARCHAR2) RETURN VARCHAR2 IS
  BEGIN
    RETURN TO_CHAR(mw4_core.available(mw4_core.contract_id_of(p_number)), 'FM9999999990.00');
  END avail;

  FUNCTION ledger(p_number VARCHAR2) RETURN VARCHAR2 IS
    v NUMBER;
  BEGIN
    SELECT ledger INTO v FROM mw4_balance WHERE contract_id = mw4_core.contract_id_of(p_number);
    RETURN TO_CHAR(v, 'FM9999999990.00');
  END ledger;

  PROCEDURE auth(p_pan VARCHAR2, p_type VARCHAR2, p_amt NUMBER, p_ccy VARCHAR2, p_rrn VARCHAR2) IS
  BEGIN
    mw4_auth_pkg.authorize(p_pan, p_type, p_amt, p_ccy, '5411', 'Test shop', 'T0000001', p_rrn, v_resp, v_auth);
  END auth;
BEGIN
  SAVEPOINT selftest;
  DBMS_OUTPUT.PUT_LINE('--- core');
  eq('business date', TO_CHAR(mw4_core.business_date, 'YYYY-MM-DD'), '2026-12-14');
  eq('luhn valid',   mw4_core.luhn_ok('4999990000000015'), 'Y');
  eq('luhn invalid', mw4_core.luhn_ok('4999990000000016'), 'N');
  eq('mask pan',     mw4_core.mask_pan('4999990000000015'), '499999******0015');
  eq('tariff product ATM fee (debit card)', mw4_core.fee_amount(mw4_core.contract_id_of('4999990000000015'), 'ATM_FEE', 1000), '20');
  eq('tariff pct+min ATM fee (credit card)', mw4_core.fee_amount(mw4_core.contract_id_of('5111110000000010'), 'ATM_FEE', 1000), '40');
  eq('tariff personal MSC wins', mw4_core.fee_amount(mw4_core.contract_id_of('MID-IT-0002'), 'MSC', 1000), '9');
  eq('tariff product MSC', mw4_core.fee_amount(mw4_core.contract_id_of('MID-IT-0001'), 'MSC', 1000), '12');
  eq('available Mette', avail('DK-ACC-1001'), '12000.00');
  eq('available Lars (credit 25000, ledger -3200)', avail('DK-ACC-1002'), '21800.00');

  DBMS_OUTPUT.PUT_LINE('--- authorization');
  auth('4999990000000015', 'PURCHASE', 450, 'DKK', '000000000101');
  eq('approve purchase', v_resp, '00');
  eq('hold reduces available', avail('DK-ACC-1001'), '11550.00');
  v_auth2 := v_auth;
  auth('4999990000000015', 'PURCHASE', 450, 'DKK', '000000000101');
  eq('duplicate RRN returns same answer', v_resp, '00');
  eq('duplicate RRN returns same auth', TO_CHAR(v_auth), TO_CHAR(v_auth2));
  eq('duplicate RRN does not hold twice', avail('DK-ACC-1001'), '11550.00');
  auth('4999990000000015', 'PURCHASE', 15000, 'DKK', '000000000102');
  eq('insufficient funds', v_resp, '51');
  auth('4999990000000015', 'PURCHASE', 20000, 'DKK', '000000000103');
  eq('daily POS limit', v_resp, '61');
  auth('4999990000000023', 'PURCHASE', 10, 'DKK', '000000000104');
  eq('lost card', v_resp, '41');
  auth('4999990000000056', 'PURCHASE', 10, 'DKK', '000000000105');
  eq('expired card', v_resp, '54');
  auth('4999990000000064', 'PURCHASE', 10, 'DKK', '000000000106');
  eq('unknown card', v_resp, '14');
  auth('4999990000000016', 'PURCHASE', 10, 'DKK', '000000000107');
  eq('bad Luhn', v_resp, '14');
  auth('5111110000000036', 'PURCHASE', 10, 'DKK', '000000000108');
  eq('temporarily blocked card', v_resp, '05');
  auth('5111110000000010', 'ATM', 4500, 'DKK', '000000000109');
  eq('daily ATM limit', v_resp, '61');
  auth('5111110000000010', 'PURCHASE', 100, 'EUR', '000000000110');
  eq('foreign currency approve', v_resp, '00');
  SELECT TO_CHAR(billing_amt, 'FM9999990.00') INTO v_txt FROM mw4_auth WHERE auth_id = v_auth;
  eq('EUR 100 -> DKK 746 + 1.5% markup', v_txt, '757.19');
  mw4_auth_pkg.reverse_auth('5111110000000010', '000000000110');
  eq('reversal releases hold', avail('DK-ACC-1002'), '21800.00');

  DBMS_OUTPUT.PUT_LINE('--- statuses');
  BEGIN
    mw4_core.set_status(mw4_core.contract_id_of('4999990000000023'), '00', 'test');
    eq('lost -> ready must fail', 'no error', 'ORA-20402');
  EXCEPTION
    WHEN OTHERS THEN eq('lost -> ready must fail', SUBSTR(SQLERRM, 1, 9), 'ORA-20402');
  END;
  mw4_core.set_status(mw4_core.contract_id_of('5111110000000010'), '05', 'cardholder asked');
  mw4_core.set_status(mw4_core.contract_id_of('5111110000000010'), '00', 'unblocked');
  eq('temporary block and unblock', 'ok', 'ok');

  DBMS_OUTPUT.PUT_LINE('--- clearing, acquiring, end of day');
  mw4_clear.load_file('ISS_CLR_20261214.dat', v_m, v_n, v_e);
  eq('clearing matched', TO_CHAR(v_m), '1');
  eq('clearing without auth', TO_CHAR(v_n), '1');
  eq('clearing errors', TO_CHAR(v_e), '1');
  mw4_clear.load_file('ISS_CLR_20261214.dat', v_m, v_n, v_e);
  eq('reloading the same file does nothing', TO_CHAR(v_m + v_n + v_e), '0');
  eq('terminal batches captured', TO_CHAR(mw4_acq.capture_batches), '5');

  mw4_eod.run(p_commit => FALSE);
  eq('Mette ledger after clearing', ledger('DK-ACC-1001'), '11550.00');
  eq('Mette hold released', avail('DK-ACC-1001'), '11550.00');
  SELECT COUNT(*) INTO v_cnt FROM mw4_auth WHERE rrn = '000000000101' AND status = 'MATCHED';
  eq('auth matched', TO_CHAR(v_cnt), '1');
  eq('Lars ledger: -3200 - 895.20 - 13.43 FX fee', ledger('DK-ACC-1002'), '-4108.63');
  eq('Cafe Roma ledger: 20.50 - 0.25 MSC', ledger('MID-IT-0001'), '20.25');
  eq('TechStore ledger: 1099 - 10.33 MSC', ledger('MID-IT-0002'), '1088.67');
  SELECT COUNT(*) INTO v_cnt FROM mw4_settlement;
  eq('two merchant settlements', TO_CHAR(v_cnt), '2');
  eq('business date moved on', TO_CHAR(mw4_core.business_date, 'YYYY-MM-DD'), '2026-12-15');

  ROLLBACK TO selftest;
  DBMS_OUTPUT.PUT_LINE('---');
  DBMS_OUTPUT.PUT_LINE(v_pass || ' passed, ' || v_fail || ' failed. (All changes rolled back.)');
EXCEPTION
  WHEN OTHERS THEN
    DBMS_OUTPUT.PUT_LINE('SELF-TEST CRASHED: ' || SQLERRM);
    DBMS_OUTPUT.PUT_LINE(DBMS_UTILITY.FORMAT_ERROR_BACKTRACE);
    ROLLBACK TO selftest;
END;
/
