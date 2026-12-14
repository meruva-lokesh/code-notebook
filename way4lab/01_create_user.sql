-- =====================================================================
-- mini-Way4 practice lab: create the lab user (run ONCE)
-- Connect as SYSTEM to the pluggable database FREEPDB1 (not the root CDB).
-- In SQL Developer for VS Code: new connection, user SYSTEM, the password you
-- chose when installing Oracle, host localhost, port 1521, service name FREEPDB1.
-- Replace <choose_a_password> below with your own password before running.
-- Never put real company or customer data into this lab.
-- =====================================================================
CREATE USER mw4 IDENTIFIED BY "<choose_a_password>"
  DEFAULT TABLESPACE users
  QUOTA UNLIMITED ON users;

GRANT DB_DEVELOPER_ROLE TO mw4;      -- 23ai role: session, tables, views, procedures, types, jobs...
GRANT CREATE SESSION TO mw4;

-- Optional, for the UTL_FILE / settlement-file lesson:
-- 1. create a folder on your laptop, e.g. C:\mw4files
-- 2. then run:
-- CREATE OR REPLACE DIRECTORY mw4_files AS 'C:\mw4files';
-- GRANT READ, WRITE ON DIRECTORY mw4_files TO mw4;

-- Now make a second connection: user MW4, same host/port/service (FREEPDB1),
-- and run 90_install_all.sql as that user.
