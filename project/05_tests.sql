-- Automated tests for pay_pkg (given). Run the whole script with F5 in SQL Developer.
-- Every test runs inside a SAVEPOINT and is rolled back, so the data stays the same.
-- Goal: every line says PASS. Before you implement the body, most will FAIL; that's expected.
SET SERVEROUTPUT ON

CREATE OR REPLACE PROCEDURE pp_assert_eq(p_name VARCHAR2, p_actual VARCHAR2, p_expected VARCHAR2) IS
BEGIN
  IF p_actual = p_expected OR (p_actual IS NULL AND p_expected IS NULL) THEN
    DBMS_OUTPUT.PUT_LINE('PASS  ' || p_name);
  ELSE
    DBMS_OUTPUT.PUT_LINE('FAIL  ' || p_name || ': expected [' || p_expected || '] got [' || p_actual || ']');
  END IF;
END;
/

DECLARE
  v_n      NUMBER;
  v_total0 NUMBER;
  v_total1 NUMBER;
  v_logs0  NUMBER;
  v_logs1  NUMBER;
  rc       SYS_REFCURSOR;
  v_id     pp_txns.txn_id%TYPE;
  v_type   pp_txns.txn_type%TYPE;
  v_amt    pp_txns.amount%TYPE;
  v_nar    pp_txns.narration%TYPE;
  v_types  VARCHAR2(100);

  -- runs nothing itself: reports a missing expected error
  PROCEDURE no_error(p_name VARCHAR2) IS
  BEGIN
    DBMS_OUTPUT.PUT_LINE('FAIL  ' || p_name || ': expected an error but none was raised');
  END;
BEGIN
  DBMS_OUTPUT.PUT_LINE('--- pay_pkg tests ---');

  -- 1. balance_of
  BEGIN
    pp_assert_eq('01 balance_of(101) = 25000', pay_pkg.balance_of(101), 25000);
  EXCEPTION WHEN OTHERS THEN
    DBMS_OUTPUT.PUT_LINE('FAIL  01 balance_of: unexpected error ' || SQLERRM);
  END;

  -- 2. balance_of unknown account
  BEGIN
    v_n := pay_pkg.balance_of(999);
    no_error('02 balance_of(999) raises not_found');
  EXCEPTION WHEN OTHERS THEN
    pp_assert_eq('02 balance_of(999) raises not_found', SQLCODE, pay_pkg.c_not_found);
  END;

  -- 3. deposit
  SAVEPOINT t3;
  BEGIN
    pay_pkg.deposit(102, 200);
    pp_assert_eq('03a deposit 200 → balance 1000', pay_pkg.balance_of(102), 1000);
    SELECT COUNT(*) INTO v_n FROM pp_txns WHERE acc_no = 102 AND txn_type = 'CREDIT' AND amount = 200;
    pp_assert_eq('03b deposit writes one CREDIT row', v_n, 1);
  EXCEPTION WHEN OTHERS THEN
    DBMS_OUTPUT.PUT_LINE('FAIL  03 deposit: unexpected error ' || SQLERRM);
  END;
  ROLLBACK TO t3;

  -- 4. deposit with a bad amount
  SAVEPOINT t4;
  BEGIN
    pay_pkg.deposit(102, 0);
    no_error('04 deposit 0 raises bad_amount');
  EXCEPTION WHEN OTHERS THEN
    pp_assert_eq('04 deposit 0 raises bad_amount', SQLCODE, pay_pkg.c_bad_amount);
  END;
  ROLLBACK TO t4;

  -- 5. deposit to a blocked account
  SAVEPOINT t5;
  BEGIN
    pay_pkg.deposit(103, 100);
    no_error('05 deposit to blocked raises blocked');
  EXCEPTION WHEN OTHERS THEN
    pp_assert_eq('05 deposit to blocked raises blocked', SQLCODE, pay_pkg.c_blocked);
  END;
  ROLLBACK TO t5;

  -- 6. withdraw
  SAVEPOINT t6;
  BEGIN
    pay_pkg.withdraw(102, 300);
    pp_assert_eq('06a withdraw 300 → balance 500', pay_pkg.balance_of(102), 500);
    SELECT COUNT(*) INTO v_n FROM pp_txns WHERE acc_no = 102 AND txn_type = 'DEBIT' AND amount = 300;
    pp_assert_eq('06b withdraw writes one DEBIT row', v_n, 1);
  EXCEPTION WHEN OTHERS THEN
    DBMS_OUTPUT.PUT_LINE('FAIL  06 withdraw: unexpected error ' || SQLERRM);
  END;
  ROLLBACK TO t6;

  -- 7. withdraw too much: error, balance unchanged, error logged
  SAVEPOINT t7;
  SELECT COUNT(*) INTO v_logs0 FROM pp_log WHERE lvl = 'ERROR';
  BEGIN
    pay_pkg.withdraw(102, 5000);
    no_error('07a withdraw 5000 raises insufficient');
  EXCEPTION WHEN OTHERS THEN
    pp_assert_eq('07a withdraw 5000 raises insufficient', SQLCODE, pay_pkg.c_insufficient);
  END;
  pp_assert_eq('07b balance unchanged after failed withdraw', pay_pkg.balance_of(102), 800);
  SELECT COUNT(*) INTO v_logs1 FROM pp_log WHERE lvl = 'ERROR';
  pp_assert_eq('07c failed withdraw was logged', CASE WHEN v_logs1 > v_logs0 THEN 'yes' ELSE 'no' END, 'yes');
  ROLLBACK TO t7;

  -- 8. transfer moves money and keeps the total
  SAVEPOINT t8;
  BEGIN
    SELECT SUM(balance) INTO v_total0 FROM pp_accounts;
    pay_pkg.transfer(101, 102, 5000);
    pp_assert_eq('08a transfer: Priya 20000', pay_pkg.balance_of(101), 20000);
    pp_assert_eq('08b transfer: Sam 5800', pay_pkg.balance_of(102), 5800);
    SELECT SUM(balance) INTO v_total1 FROM pp_accounts;
    pp_assert_eq('08c transfer keeps the total', v_total1, v_total0);
  EXCEPTION WHEN OTHERS THEN
    DBMS_OUTPUT.PUT_LINE('FAIL  08 transfer: unexpected error ' || SQLERRM);
  END;
  ROLLBACK TO t8;

  -- 9. transfer to an unknown account changes NOTHING (atomic)
  SAVEPOINT t9;
  BEGIN
    pay_pkg.transfer(101, 999, 100);
    no_error('09a transfer to 999 raises not_found');
  EXCEPTION WHEN OTHERS THEN
    pp_assert_eq('09a transfer to 999 raises not_found', SQLCODE, pay_pkg.c_not_found);
  END;
  pp_assert_eq('09b Priya unchanged after failed transfer', pay_pkg.balance_of(101), 25000);
  ROLLBACK TO t9;

  -- 10. transfer to itself
  SAVEPOINT t10;
  BEGIN
    pay_pkg.transfer(101, 101, 10);
    no_error('10 transfer to same account raises same_account');
  EXCEPTION WHEN OTHERS THEN
    pp_assert_eq('10 transfer to same account raises same_account', SQLCODE, pay_pkg.c_same_account);
  END;
  ROLLBACK TO t10;

  -- 11. statement returns rows oldest first
  SAVEPOINT t11;
  BEGIN
    pay_pkg.deposit(102, 100, 'Cash');
    pay_pkg.withdraw(102, 50, 'Cafe');
    pay_pkg.statement(102, rc);
    v_types := NULL;
    LOOP
      FETCH rc INTO v_id, v_type, v_amt, v_nar;
      EXIT WHEN rc%NOTFOUND;
      v_types := v_types || v_type || ':' || v_amt || ' ';
    END LOOP;
    CLOSE rc;
    pp_assert_eq('11 statement oldest first', RTRIM(v_types), 'CREDIT:100 DEBIT:50');
  EXCEPTION WHEN OTHERS THEN
    DBMS_OUTPUT.PUT_LINE('FAIL  11 statement: unexpected error ' || SQLERRM);
  END;
  ROLLBACK TO t11;

  -- 12. monthly fee: only ACTIVE accounts with enough balance
  SAVEPOINT t12;
  BEGIN
    pp_assert_eq('12a fee charged to 2 accounts', pay_pkg.charge_monthly_fee(10), 2);
    pp_assert_eq('12b Priya 24990', pay_pkg.balance_of(101), 24990);
    pp_assert_eq('12c Dev (blocked) unchanged', pay_pkg.balance_of(103), 120000);
    SELECT COUNT(*) INTO v_n FROM pp_txns WHERE txn_type = 'DEBIT' AND amount = 10;
    pp_assert_eq('12d two fee DEBIT rows', v_n, 2);
  EXCEPTION WHEN OTHERS THEN
    DBMS_OUTPUT.PUT_LINE('FAIL  12 monthly fee: unexpected error ' || SQLERRM);
  END;
  ROLLBACK TO t12;

  DBMS_OUTPUT.PUT_LINE('--- done ---');
END;
/
