-- =====================================================================
-- mini-Way4 practice lab: remove every MW4_ object (run as MW4)
-- Use it to start again: run this, then 90_install_all.sql.
-- =====================================================================
BEGIN
  FOR o IN (SELECT object_name, object_type FROM user_objects
             WHERE object_name LIKE 'MW4%' AND object_type IN ('PACKAGE', 'VIEW', 'PROCEDURE', 'FUNCTION', 'TRIGGER')) LOOP
    EXECUTE IMMEDIATE 'DROP ' || o.object_type || ' ' || o.object_name;
  END LOOP;
  FOR t IN (SELECT table_name FROM user_tables WHERE table_name LIKE 'MW4%') LOOP
    EXECUTE IMMEDIATE 'DROP TABLE ' || t.table_name || ' CASCADE CONSTRAINTS PURGE';
  END LOOP;
END;
/
