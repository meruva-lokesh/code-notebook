-- Remove everything this project created (run only when you want to start over).
DROP PACKAGE pay_pkg;
DROP PACKAGE pp_log_pkg;
DROP PROCEDURE pp_assert_eq;
DROP TABLE pp_txns PURGE;
DROP TABLE pp_log PURGE;
DROP TABLE pp_accounts PURGE;
