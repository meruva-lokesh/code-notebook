/* Playground engine: Oracle-to-SQLite translation, running SQL, checking answers. */
(function (root) {
  const SEED = `
CREATE TABLE classes (class_no NUMBER(2) PRIMARY KEY, class_name VARCHAR2(20) NOT NULL, teacher VARCHAR2(30));
CREATE TABLE students (roll_no NUMBER(4) PRIMARY KEY, name VARCHAR2(30) NOT NULL,
  class_no NUMBER(2) REFERENCES classes(class_no), city VARCHAR2(30),
  marks NUMBER(3) CHECK (marks BETWEEN 0 AND 100), fees_paid CHAR(1) DEFAULT 'N' CHECK (fees_paid IN ('Y','N')));
INSERT INTO classes VALUES (6,'Class 6','Mrs. Rao');
INSERT INTO classes VALUES (7,'Class 7','Mr. Khan');
INSERT INTO classes VALUES (8,'Class 8','Ms. Iyer');
INSERT INTO students VALUES (1,'Ravi',6,'Chennai',88,'Y');
INSERT INTO students VALUES (2,'Asha',6,'Nellore',95,'Y');
INSERT INTO students VALUES (3,'Kiran',7,'Chennai',72,'N');
INSERT INTO students VALUES (4,'Meena',7,'Madurai',60,'Y');
INSERT INTO students VALUES (5,'Arjun',6,'Chennai',45,'N');
INSERT INTO students VALUES (6,'Divya',NULL,'Nellore',81,'Y');
CREATE TABLE accounts (acc_no NUMBER(6) PRIMARY KEY, holder VARCHAR2(30) NOT NULL,
  balance NUMBER(12,2) DEFAULT 0 CHECK (balance >= 0), status VARCHAR2(10) DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','BLOCKED')));
CREATE TABLE card_txns (txn_id NUMBER(8) PRIMARY KEY, acc_no NUMBER(6) REFERENCES accounts(acc_no),
  amount NUMBER(12,2) NOT NULL, txn_type VARCHAR2(6) CHECK (txn_type IN ('DEBIT','CREDIT')), merchant VARCHAR2(30), txn_date DATE);
INSERT INTO accounts VALUES (101,'Priya',25000,'ACTIVE');
INSERT INTO accounts VALUES (102,'Sam',800,'ACTIVE');
INSERT INTO accounts VALUES (103,'Dev',120000,'BLOCKED');
INSERT INTO card_txns VALUES (1,101,1200,'DEBIT','Big Bazaar','2026-12-01');
INSERT INTO card_txns VALUES (2,101,5000,'CREDIT','Salary','2026-12-01');
INSERT INTO card_txns VALUES (3,102,300,'DEBIT','Cafe','2026-12-02');
INSERT INTO card_txns VALUES (4,103,9000,'DEBIT','Flipkart','2026-12-03');
INSERT INTO card_txns VALUES (5,101,450,'DEBIT','Swiggy','2026-12-04');`;

  // Translate common Oracle syntax to SQLite. Returns {sql, notes[]}.
  function oracleToSqlite(src) {
    let s = src, notes = [];
    const rep = (re, to, note) => { if (re.test(s)) { s = s.replace(re, to); if (note && !notes.includes(note)) notes.push(note); } };
    // strip SQL*Plus commands and "/" lines
    s = s.split("\n").filter(l => !/^\s*(SET\s+SERVEROUTPUT|SHOW\s+ERRORS|\/\s*$)/i.test(l)).join("\n");
    rep(/\bNVL\s*\(/gi, "IFNULL(", "NVL → IFNULL");
    rep(/\bTO_CHAR\s*\(\s*([^,()]+?)\s*\)/gi, "CAST($1 AS TEXT)", "TO_CHAR(x) → CAST(x AS TEXT)");
    rep(/\bOFFSET\s+(\d+)\s+ROWS?\s+FETCH\s+(?:FIRST|NEXT)\s+(\d+)\s+ROWS?\s+(?:ONLY|WITH\s+TIES)/gi, "LIMIT $2 OFFSET $1", "OFFSET/FETCH → LIMIT/OFFSET");
    rep(/\bFETCH\s+(?:FIRST|NEXT)\s+(\d+)\s+ROWS?\s+ONLY/gi, "LIMIT $1", "FETCH FIRST → LIMIT");
    rep(/\bMINUS\b/gi, "EXCEPT", "MINUS → EXCEPT");
    rep(/\s+FROM\s+dual\b/gi, "", "FROM dual removed");
    rep(/\bSYSTIMESTAMP\b|\bSYSDATE\b/gi, "datetime('now','localtime')", "SYSDATE → datetime('now')");
    rep(/\bDATE\s+'(\d{4}-\d{2}-\d{2})'/gi, "'$1'", "DATE literal → text date");
    rep(/\bADD\s*\(\s*([a-z_][\w]*\s+[^;]+?)\)\s*;/gi, "ADD COLUMN $1;", "ADD (col) → ADD COLUMN col");
    rep(/\bCREATE\s+OR\s+REPLACE\s+VIEW\s+(\w+)/gi, "DROP VIEW IF EXISTS $1; CREATE VIEW $1", "CREATE OR REPLACE VIEW → DROP + CREATE");
    rep(/\bDROP\s+TABLE\s+(\w+)\s+PURGE/gi, "DROP TABLE $1", "PURGE removed");
    rep(/\bMOD\s*\(\s*([^,()]+)\s*,\s*([^,()]+)\)/gi, "(($1) % ($2))", "MOD(a,b) → a % b");
    return { sql: s, notes };
  }

  function isPlsql(src) {
    return /^\s*(SET\s+SERVEROUTPUT[^\n]*\n\s*)?(DECLARE|BEGIN|CREATE\s+(OR\s+REPLACE\s+)?(PROCEDURE|FUNCTION|PACKAGE|TRIGGER|TYPE))\b/i.test(src)
        || /\bCREATE\s+SEQUENCE\b/i.test(src);
  }

  function freshDb(SQL) {
    const db = new SQL.Database();
    db.exec("PRAGMA foreign_keys = ON; PRAGMA case_sensitive_like = ON;");
    db.exec(oracleToSqlite(SEED).sql);
    return db;
  }

  // Run SQL; returns {results:[{columns, values}], error, notes, changes}
  function runSql(db, src) {
    const { sql, notes } = oracleToSqlite(src);
    let wrapped = sql;
    if (/\b(ROLLBACK|COMMIT|SAVEPOINT)\b/i.test(sql) && !/^\s*BEGIN\b/i.test(sql)) wrapped = "BEGIN;\n" + sql;
    try {
      const results = db.exec(wrapped);
      return { results, error: null, notes, changes: db.getRowsModified() };
    } catch (e) {
      return { results: [], error: friendlyError(String(e.message || e)), notes, changes: 0 };
    }
  }

  function friendlyError(m) {
    if (/no such function: (\w+)/i.test(m)) {
      const f = m.match(/no such function: (\w+)/i)[1].toUpperCase();
      return m + ` — ${f} is an Oracle function this in-browser engine (SQLite) doesn't have. Try it in FreeSQL, or use a standard function.`;
    }
    if (/CHECK constraint failed/i.test(m)) return m + " (Oracle would say ORA-02290: check constraint violated)";
    if (/FOREIGN KEY constraint failed/i.test(m)) return m + " (Oracle would say ORA-02291: parent key not found)";
    if (/UNIQUE constraint failed/i.test(m)) return m + " (Oracle would say ORA-00001: unique constraint violated)";
    if (/NOT NULL constraint failed/i.test(m)) return m + " (Oracle would say ORA-01400: cannot insert NULL)";
    if (/near "MODIFY"/i.test(m)) return "ALTER TABLE … MODIFY is Oracle-only; the in-browser engine can't change a column's type. Run it in FreeSQL.";
    if (/cannot rollback - no transaction/i.test(m)) return "Nothing to roll back: the work was already committed.";
    return m;
  }

  const norm = v => (typeof v === "number" ? Math.round(v * 1e6) / 1e6 : v === null ? null : String(v));
  function sameResult(a, b, ordered) {
    if (!a || !b) return false;
    if (a.columns.length !== b.columns.length || a.values.length !== b.values.length) return false;
    const rows = r => r.values.map(row => JSON.stringify(row.map(norm)));
    const ra = rows(a), rb = rows(b);
    if (!ordered) { ra.sort(); rb.sort(); }
    return ra.every((x, i) => x === rb[i]);
  }

  function checkSql(SQL, userSrc, check) {
    const d1 = freshDb(SQL), d2 = freshDb(SQL);
    const u = runSql(d1, userSrc), s = runSql(d2, check.sql);
    d1.close(); d2.close();
    if (u.error) return { ok: false, msg: "Your SQL has an error: " + u.error };
    const ul = u.results[u.results.length - 1], sl = s.results[s.results.length - 1];
    if (!ul && /^\s*(SELECT|WITH)\b/i.test(userSrc) && sl) return { ok: false, msg: `Not yet: your query returned 0 rows; expected ${sl.values.length}.` };
    if (!ul) return { ok: false, msg: "Your SQL ran, but it didn't SELECT anything to check. End with a SELECT." };
    if (sameResult(ul, sl, check.ordered)) return { ok: true, msg: "Correct! Your result matches the expected rows." };
    if (ul.columns.length !== sl.columns.length) return { ok: false, msg: `Not yet: expected ${sl.columns.length} column(s), you returned ${ul.columns.length}.` };
    if (ul.values.length !== sl.values.length) return { ok: false, msg: `Not yet: expected ${sl.values.length} row(s), you returned ${ul.values.length}.` };
    return { ok: false, msg: check.ordered ? "Close: same number of rows, but the values or their order differ." : "Close: same number of rows, but some values differ." };
  }

  function checkMust(userSrc, must) {
    const code = userSrc.replace(/\s+/g, " ");
    const res = must.map(p => new RegExp(p, "i").test(code));
    const n = res.filter(Boolean).length;
    return { ok: n === must.length, passed: n, total: must.length, each: res,
      msg: n === must.length ? "All checks passed! Your code has every required part." : `${n} of ${must.length} checks passed. Compare with the lesson's code and the Try-it answer.` };
  }

  root.PG = { SEED, oracleToSqlite, isPlsql, freshDb, runSql, checkSql, checkMust, sameResult };
})(typeof window !== "undefined" ? window : globalThis);
