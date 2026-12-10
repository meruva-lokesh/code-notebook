-- Logging package (given). Writes to PP_LOG in its own transaction.
CREATE OR REPLACE PACKAGE pp_log_pkg AS
  PROCEDURE error(p_program VARCHAR2, p_context VARCHAR2 DEFAULT NULL);
  PROCEDURE info (p_program VARCHAR2, p_message VARCHAR2);
END pp_log_pkg;
/
CREATE OR REPLACE PACKAGE BODY pp_log_pkg AS
  PROCEDURE write(p_lvl VARCHAR2, p_program VARCHAR2, p_msg VARCHAR2, p_bt VARCHAR2, p_ctx VARCHAR2) IS
    PRAGMA AUTONOMOUS_TRANSACTION;
  BEGIN
    INSERT INTO pp_log (lvl, program, message, backtrace, context)
    VALUES (p_lvl, p_program, SUBSTR(p_msg, 1, 4000), SUBSTR(p_bt, 1, 4000), SUBSTR(p_ctx, 1, 4000));
    COMMIT;
  END write;

  PROCEDURE error(p_program VARCHAR2, p_context VARCHAR2 DEFAULT NULL) IS
  BEGIN
    write('ERROR', p_program, SQLERRM, DBMS_UTILITY.FORMAT_ERROR_BACKTRACE, p_context);
  END error;

  PROCEDURE info(p_program VARCHAR2, p_message VARCHAR2) IS
  BEGIN
    write('INFO', p_program, p_message, NULL, NULL);
  END info;
END pp_log_pkg;
/
