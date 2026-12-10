-- YOUR WORK: implement every TODO. Rules:
--  * Validate inputs first; raise the package's error codes with RAISE_APPLICATION_ERROR.
--  * Lock the account row you change (SELECT ... FOR UPDATE) to avoid double spends.
--  * In EXCEPTION handlers: pp_log_pkg.error('<proc>', '<inputs>'); then RAISE;
--  * Do not COMMIT inside the package (the caller decides).
CREATE OR REPLACE PACKAGE BODY pay_pkg AS

  -- helper: returns the locked account row or raises c_not_found
  FUNCTION lock_account(p_acc NUMBER) RETURN pp_accounts%ROWTYPE IS
    r pp_accounts%ROWTYPE;
  BEGIN
    -- TODO: SELECT * INTO r FROM pp_accounts WHERE acc_no = p_acc FOR UPDATE;
    --       on NO_DATA_FOUND raise c_not_found with a clear message
    RETURN r;
  END lock_account;

  FUNCTION balance_of(p_acc NUMBER) RETURN NUMBER IS
  BEGIN
    -- TODO
    RETURN NULL;
  END balance_of;

  PROCEDURE deposit(p_acc NUMBER, p_amount NUMBER, p_narration VARCHAR2 DEFAULT 'Deposit') IS
  BEGIN
    -- TODO: validate amount, lock, check status, update balance, insert CREDIT row
    NULL;
  END deposit;

  PROCEDURE withdraw(p_acc NUMBER, p_amount NUMBER, p_narration VARCHAR2 DEFAULT 'Withdrawal') IS
  BEGIN
    -- TODO: validate amount, lock, check status and balance, update balance, insert DEBIT row
    NULL;
  END withdraw;

  PROCEDURE transfer(p_from NUMBER, p_to NUMBER, p_amount NUMBER) IS
  BEGIN
    -- TODO: same-account check, then withdraw from p_from and deposit to p_to
    --       (lock the lower acc_no first to avoid deadlocks)
    NULL;
  END transfer;

  PROCEDURE statement(p_acc NUMBER, p_rc OUT SYS_REFCURSOR) IS
  BEGIN
    -- TODO: OPEN p_rc FOR SELECT txn_id, txn_type, amount, narration FROM pp_txns WHERE ... ORDER BY txn_id;
    NULL;
  END statement;

  FUNCTION charge_monthly_fee(p_fee NUMBER) RETURN PLS_INTEGER IS
  BEGIN
    -- TODO: BULK COLLECT the eligible acc_nos, FORALL update balances, FORALL insert DEBIT rows
    RETURN 0;
  END charge_monthly_fee;

END pay_pkg;
/
