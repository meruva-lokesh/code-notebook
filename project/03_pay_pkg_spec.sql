-- The contract you must implement (given). Do not change names or parameters:
-- the tests in 05_tests.sql call exactly these.
CREATE OR REPLACE PACKAGE pay_pkg AS
  -- error codes raised by this package
  c_not_found     CONSTANT PLS_INTEGER := -20101;  -- account does not exist
  c_blocked       CONSTANT PLS_INTEGER := -20102;  -- account is BLOCKED
  c_insufficient  CONSTANT PLS_INTEGER := -20103;  -- balance too low
  c_bad_amount    CONSTANT PLS_INTEGER := -20104;  -- amount NULL or <= 0
  c_same_account  CONSTANT PLS_INTEGER := -20105;  -- transfer to itself

  -- Returns the balance. Raises c_not_found if the account doesn't exist.
  FUNCTION balance_of(p_acc NUMBER) RETURN NUMBER;

  -- Adds money and records a CREDIT row. Raises c_bad_amount, c_not_found, c_blocked.
  PROCEDURE deposit(p_acc NUMBER, p_amount NUMBER, p_narration VARCHAR2 DEFAULT 'Deposit');

  -- Removes money and records a DEBIT row. Raises c_bad_amount, c_not_found, c_blocked, c_insufficient.
  PROCEDURE withdraw(p_acc NUMBER, p_amount NUMBER, p_narration VARCHAR2 DEFAULT 'Withdrawal');

  -- Moves money atomically: both sides change or neither does.
  -- Raises c_same_account, c_bad_amount, c_not_found, c_blocked, c_insufficient.
  -- Does NOT commit: the caller decides.
  PROCEDURE transfer(p_from NUMBER, p_to NUMBER, p_amount NUMBER);

  -- Opens a cursor of (txn_id, txn_type, amount, narration) for the account, oldest first.
  PROCEDURE statement(p_acc NUMBER, p_rc OUT SYS_REFCURSOR);

  -- Charges p_fee to every ACTIVE account with balance >= p_fee (use BULK COLLECT + FORALL).
  -- Returns how many accounts were charged.
  FUNCTION charge_monthly_fee(p_fee NUMBER) RETURN PLS_INTEGER;
END pay_pkg;
/
