import { OracleDatabase, OracleError } from '../src/lib/oracle-engine.js';
import {
  VIRTUAL_ROW_COUNT,
  LAB_PAGE_SIZE,
  createInitialLabState,
  getLabStorageBytes,
  getLabRowAt,
  fetchLabPage,
  splitLabStatements,
  parseLabCommand,
  parseLabWhere,
  chooseIndexPlan,
  resolveIndexedRowIds,
  buildDummyBPlusTree,
  COMMUNITY_POOLS
} from '../src/lib/index-lab-engine.js';

console.log('==============================================');
console.log('       ORACLE SQL ENGINE COMPREHENSIVE TESTS  ');
console.log('==============================================');

let passedCount = 0;
let totalCount = 0;

function assertTest(name, condition) {
  totalCount++;
  if (condition) {
    console.log(`  ✓ [PASS] ${name}`);
    passedCount++;
  } else {
    console.error(`  ✗ [FAIL] ${name}`);
    process.exitCode = 1;
  }
}

const db = new OracleDatabase();

// 1. Initial Tables
const tables = db.getTables();
assertTest('COURSES table initialized', !!tables.COURSES);
assertTest('STUDENTS table initialized', !!tables.STUDENTS);
assertTest('DUAL table initialized', !!tables.DUAL);

// 2. Basic SELECT
const sel1 = db.executeScript('SELECT name, marks FROM students;');
assertTest('SELECT basic projection returned 5 rows', sel1[0].rows.length === 5);
assertTest('SELECT columns are NAME, MARKS', sel1[0].columns.includes('NAME') && sel1[0].columns.includes('MARKS'));

// 3. SELECT WHERE & ORDER BY
const sel2 = db.executeScript('SELECT name, marks FROM students WHERE marks >= 80 ORDER BY marks DESC;');
assertTest('WHERE marks >= 80 returns correct count (3)', sel2[0].rows.length === 3);
assertTest('ORDER BY DESC sorts correctly', sel2[0].rows[0].MARKS === 95);

// 4. JOIN operations
const joinRes = db.executeScript(`
  SELECT s.name, c.course_name, c.fee
  FROM students s
  INNER JOIN courses c ON s.course_id = c.course_id;
`);
assertTest('INNER JOIN returns matched rows', joinRes[0].rows.length === 5);
assertTest('INNER JOIN contains course_name', joinRes[0].rows[0].COURSE_NAME !== undefined);

// 5. Comma join
const commaJoin = db.executeScript(`
  SELECT s.name, c.course_name
  FROM students s, courses c
  WHERE s.course_id = c.course_id;
`);
assertTest('Comma Join returns matched rows', commaJoin[0].rows.length === 5);

// 6. GROUP BY & Aggregates
const aggRes = db.executeScript(`
  SELECT course_id, COUNT(*) AS student_count, AVG(marks) AS avg_marks
  FROM students
  GROUP BY course_id;
`);
assertTest('GROUP BY groups properly', aggRes[0].rows.length === 3);
assertTest('Aggregate COUNT(*) calculated', aggRes[0].rows[0].STUDENT_COUNT > 0);

// 7. Oracle Built-in Functions: NVL, DECODE, SYSDATE, UPPER
const fnRes = db.executeScript(`
  SELECT UPPER(name) AS upper_name,
         DECODE(course_id, 101, 'Science Dept', 102, 'Maths Dept', 'Other') AS dept,
         SYSDATE AS today
  FROM students;
`);
assertTest('UPPER function converts string', fnRes[0].rows[0].UPPER_NAME === 'SARA');
assertTest('DECODE function evaluates conditions', fnRes[0].rows[0].DEPT === 'Maths Dept');
assertTest('SYSDATE returns formatted Oracle date', typeof fnRes[0].rows[0].TODAY === 'string');

// 8. DML: INSERT, UPDATE, DELETE
const insRes = db.executeScript("INSERT INTO students VALUES (10, 'Aarav', 14, 'Bangalore', 88, 101);");
assertTest('INSERT returns 1 row created', insRes[0].type === 'DML' && insRes[0].message === '1 row created.');

const updRes = db.executeScript("UPDATE students SET marks = 92 WHERE id = 10;");
assertTest('UPDATE returns row updated', updRes[0].type === 'DML' && updRes[0].rowsAffected === 1);

const delRes = db.executeScript("DELETE FROM students WHERE id = 10;");
assertTest('DELETE returns row deleted', delRes[0].type === 'DML' && delRes[0].rowsAffected === 1);

// 9. DDL: CREATE TABLE, ALTER TABLE, DROP TABLE
const createRes = db.executeScript(`
  CREATE TABLE lab_sessions (
    session_id NUMBER PRIMARY KEY,
    lab_name VARCHAR2(50) NOT NULL,
    capacity NUMBER
  );
`);
assertTest('CREATE TABLE succeeds', createRes[0].type === 'DDL' && createRes[0].message === 'Table created.');

const alterRes = db.executeScript("ALTER TABLE lab_sessions ADD instructor VARCHAR2(40);");
assertTest('ALTER TABLE ADD COLUMN succeeds', alterRes[0].type === 'DDL');

const dropRes = db.executeScript("DROP TABLE lab_sessions;");
assertTest('DROP TABLE succeeds', dropRes[0].type === 'DDL' && dropRes[0].message === 'Table dropped.');

// 10. DDL: CREATE VIEW & DROP VIEW
const viewRes = db.executeScript(`
  CREATE OR REPLACE VIEW top_students AS
  SELECT name, marks FROM students WHERE marks >= 85;
`);
assertTest('CREATE VIEW succeeds', viewRes[0].type === 'DDL' && viewRes[0].message === 'View created.');

const queryView = db.executeScript("SELECT * FROM top_students;");
assertTest('Querying VIEW returns rows', queryView[0].rows.length > 0);

const dropView = db.executeScript("DROP VIEW top_students;");
assertTest('DROP VIEW succeeds', dropView[0].type === 'DDL');

// 11. DESCRIBE command
const descRes = db.executeScript("DESC students;");
assertTest('DESCRIBE command works', descRes[0].type === 'DESCRIBE' && descRes[0].rows.length > 0);

// 12. Oracle ORA- Error Simulation
const err1 = db.executeScript("SELECT * FROM table_that_does_not_exist;");
assertTest('Throws ORA-00942 (table does not exist)', err1[0].type === 'ERROR' && err1[0].message.includes('ORA-00942'));

const err2 = db.executeScript("SELECT fake_col FROM students;");
assertTest('Throws ORA-00904 (invalid identifier)', err2[0].type === 'ERROR' && err2[0].message.includes('ORA-00904'));

const err3 = db.executeScript("INSERT INTO courses VALUES (101, 'Duplicate Science', 500);");
assertTest('Throws ORA-00001 (unique constraint violated)', err3[0].type === 'ERROR' && err3[0].message.includes('ORA-00001'));

// 13. Syntax Enhancements & Bug Fixes
// 13a. DROP without TABLE keyword
const dropNoTableRes = db.executeScript("DROP COLLEGE;");
assertTest('DROP COLLEGE throws ORA-00950 (invalid DROP option / TABLE keyword must be used)', 
  dropNoTableRes[0].type === 'ERROR' && dropNoTableRes[0].message.includes('ORA-00950'));

// 13b. CREATE TABLE missing comma between column definitions
const createMissingCommaRes = db.executeScript(`
  CREATE TABLE test_missing_comma (
    student_id NUMBER NOT NULL,
    student_name VARCHAR2(20) NOT NULL
    city VARCHAR2(20)
  );
`);
assertTest('CREATE TABLE with missing comma throws ORA-00907 (missing right parenthesis)', 
  createMissingCommaRes[0].type === 'ERROR' && createMissingCommaRes[0].message.includes('ORA-00907'));

// 13b2. Exact user script snippet for CREATE TABLE with inline comments
const userCreateSnippetRes = db.executeScript(`
  CREATE TABLE College (
    student_id NUMBER NOT NULL,
    student_name VARCHAR2(20) NOT NULL   -- forgot , should show error
    city VARCHAR2(20),
    contact_no VARCHAR2(10),
    marks NUMBER, -- adding , in last should show error
  );
`);
assertTest('User CREATE TABLE snippet catches syntax error', 
  userCreateSnippetRes[0].type === 'ERROR' && (userCreateSnippetRes[0].message.includes('ORA-00907') || userCreateSnippetRes[0].message.includes('ORA-00904')));

// 13c. CREATE TABLE with trailing comma before closing parenthesis
const createTrailingCommaRes = db.executeScript(`
  CREATE TABLE test_trailing_comma (
    student_id NUMBER NOT NULL,
    marks NUMBER,
  );
`);
assertTest('CREATE TABLE with trailing comma throws ORA-00904 (invalid identifier)', 
  createTrailingCommaRes[0].type === 'ERROR' && createTrailingCommaRes[0].message.includes('ORA-00904'));

// 13d. Valid CREATE TABLE College
const createCollegeRes = db.executeScript(`
  CREATE TABLE College (
    student_id NUMBER NOT NULL,
    student_name VARCHAR2(20) NOT NULL,
    city VARCHAR2(20),
    contact_no VARCHAR2(10),
    marks NUMBER
  );
`);
assertTest('Valid CREATE TABLE College succeeds', 
  createCollegeRes[0].type === 'DDL' && createCollegeRes[0].message === 'Table created.');

// 13e. INSERT INTO ... VALUES with missing comma between adjacent values
const insertMissingCommaRes = db.executeScript("INSERT INTO COLLEGE VALUES (3, 'Aman', 'Delhi', '910936780' 72);");
assertTest('INSERT with missing comma throws ORA-00917 (missing comma)', 
  insertMissingCommaRes[0].type === 'ERROR' && insertMissingCommaRes[0].message.includes('ORA-00917'));

// Insert valid records into College
db.executeScript("INSERT INTO COLLEGE VALUES (1, 'Aman', 'Delhi', '9109367801', 72);");
db.executeScript("INSERT INTO COLLEGE VALUES (2, 'Rohan', 'Mumbai', '9109367802', 85);");
db.executeScript("INSERT INTO COLLEGE VALUES (3, 'Ananya', 'Delhi', '9109367803', 90);");

// 13f. SELECT WHERE student_name LIKE'A%' without space between LIKE and pattern
const likeNoSpaceRes = db.executeScript("SELECT student_name, contact_no FROM college WHERE student_name LIKE'A%';");
assertTest('LIKE without space (LIKE\'A%\') filters correctly (returns Aman and Ananya)', 
  likeNoSpaceRes[0].rows && likeNoSpaceRes[0].rows.length === 2 && 
  likeNoSpaceRes[0].rows.some(r => r.STUDENT_NAME === 'Aman') &&
  likeNoSpaceRes[0].rows.some(r => r.STUDENT_NAME === 'Ananya') &&
  !likeNoSpaceRes[0].rows.some(r => r.STUDENT_NAME === 'Rohan'));

// 13g. SELECT WHERE student_name NOT LIKE'A%' without space
const notLikeNoSpaceRes = db.executeScript("SELECT student_name, contact_no FROM college WHERE student_name NOT LIKE'A%';");
assertTest('NOT LIKE without space (NOT LIKE\'A%\') filters correctly (returns only Rohan)', 
  notLikeNoSpaceRes[0].rows && notLikeNoSpaceRes[0].rows.length === 1 && 
  notLikeNoSpaceRes[0].rows[0].STUDENT_NAME === 'Rohan');

// Clean up created College table
db.executeScript("DROP TABLE College;");

// 14. Multi-Database & Connection Management Tests
// 14a. CREATE DATABASE via SQL query
const createDbRes = db.executeScript("CREATE DATABASE dev_db USER dev_admin IDENTIFIED BY dev_pass;");
assertTest('CREATE DATABASE via SQL succeeds', 
  createDbRes[0].type === 'DDL' && createDbRes[0].message.includes('created'));

// 14b. CONNECT via SQL query with username/password@dbname
const connDbRes = db.executeScript("CONNECT dev_admin/dev_pass@dev_db;");
assertTest('CONNECT username/password@dbname succeeds', 
  connDbRes[0].type === 'DDL' && db.getActiveDatabase() === 'DEV_DB');

// 14c. Creating table in dev_db isolates table to dev_db
db.executeScript("CREATE TABLE dev_tasks (task_id NUMBER, title VARCHAR2(50));");
const devTables = db.getTables();
assertTest('dev_tasks table created inside dev_db', !!devTables.DEV_TASKS);

// 14d. Connecting back to sql_class via query
const connSqlClassRes = db.executeScript("CONNECT sql_class;");
assertTest('CONNECT sql_class succeeds and switches active database', 
  connSqlClassRes[0].type === 'DDL' && db.getActiveDatabase() === 'SQL_CLASS');

const sqlClassTables = db.getTables();
assertTest('sql_class has COURSES table', !!sqlClassTables.COURSES);
assertTest('sql_class does NOT have dev_tasks (tables are isolated)', !sqlClassTables.DEV_TASKS);

// 14e. Engine API createDatabase & connectDatabase
db.createDatabase('analytics_db', 'analyst', 'secret');
const connectApiRes = db.connectDatabase('analytics_db');
assertTest('Engine connectDatabase API switches active database', 
  db.getActiveDatabase() === 'ANALYTICS_DB');

// Connect back to SQL_CLASS
db.connectDatabase('sql_class');
assertTest('Returned to SQL_CLASS database', db.getActiveDatabase() === 'SQL_CLASS');

// 15. Right-Click Actions (Rename, Drop, Truncate, Disconnect)
// 15a. Table Rename
db.executeScript("CREATE TABLE temp_rename (id NUMBER);");
db.renameTable('temp_rename', 'renamed_table');
assertTest('renameTable successfully renames table', !!db.getTable('renamed_table') && !db.getTable('temp_rename'));

// 15b. Table Truncate
db.executeScript("INSERT INTO renamed_table VALUES (100);");
db.truncateTable('renamed_table');
assertTest('truncateTable clears all rows', db.getTable('renamed_table').rows.length === 0);

// 15c. Table Drop
db.dropTable('renamed_table');
assertTest('dropTable removes table from active database', !db.getTable('renamed_table'));

// 15d. Database Rename
db.renameDatabase('analytics_db', 'bi_reports');
assertTest('renameDatabase renames database key and name', !!db.getDatabases()['BI_REPORTS'] && !db.getDatabases()['ANALYTICS_DB']);

// 15e. Database Disconnect
db.disconnectDatabase('sql_class');
assertTest('disconnectDatabase marks connection disconnected', !db.getDatabases()['SQL_CLASS'].connected);

// Reconnect for consistency
db.connectDatabase('sql_class');

// 16. SQL Developer Export & Import Tests
// 16a. Table Export to SQL
const coursesExportSql = db.exportTableToSql('COURSES');
assertTest('exportTableToSql generates valid CREATE TABLE DDL', coursesExportSql.includes('CREATE TABLE "COURSES"'));
assertTest('exportTableToSql generates valid INSERT statements', coursesExportSql.includes('Insert into "COURSES"') && coursesExportSql.includes('Science'));
assertTest('exportTableToSql ends with COMMIT', coursesExportSql.includes('COMMIT;'));

// 16b. Database Export to SQL
const dbExportSql = db.exportDatabaseToSql();
assertTest('exportDatabaseToSql includes CONNECT statement', dbExportSql.includes('CONNECT STUDENT/password@sql_class;'));
assertTest('exportDatabaseToSql includes multiple tables', dbExportSql.includes('"COURSES"') && dbExportSql.includes('"STUDENTS"'));

// 16c. Table Export to CSV
const coursesCsv = db.exportTableToCsv('COURSES');
assertTest('exportTableToCsv produces CSV header and rows', coursesCsv.includes('"COURSE_ID","COURSE_NAME","FEE"') && coursesCsv.includes('101,Science,500'));

// 16d. Roundtrip SQL Import Test: Export, Drop, Import, Verify
const studentsExportSql = db.exportTableToSql('STUDENTS', { includeDrop: true });
db.executeScript(studentsExportSql);
const restoredStudents = db.getTable('STUDENTS');
assertTest('Roundtrip SQL import restores table schema and rows', !!restoredStudents && restoredStudents.rows.length === 5);

// 16e. CSV Import into Table
db.executeScript("CREATE TABLE inventory (item_id NUMBER, item_name VARCHAR2(50), qty NUMBER);");
const sampleCsv = `ITEM_ID,ITEM_NAME,QTY
1,Keyboard,15
2,Mouse,25
3,Monitor,8`;
const csvRes = db.importCsvToTable('INVENTORY', sampleCsv);
assertTest('importCsvToTable imports CSV rows', csvRes.inserted === 3 && db.getTable('INVENTORY').rows.length === 3);

// 17. Column Alias & Expression Syntax Tests (Oracle standard)
const singleQuoteAliasRes1 = db.executeScript("SELECT (1+1 AS 'Result') FROM dual;");
assertTest("SELECT (1+1 AS 'Result') throws ORA-00923", singleQuoteAliasRes1[0].type === 'ERROR' && singleQuoteAliasRes1[0].error.code === 'ORA-00923');

const singleQuoteAliasRes2 = db.executeScript("SELECT 1+1 AS 'Result' FROM dual;");
assertTest("SELECT 1+1 AS 'Result' throws ORA-00923", singleQuoteAliasRes2[0].type === 'ERROR' && singleQuoteAliasRes2[0].error.code === 'ORA-00923');

const singleQuoteAliasRes3 = db.executeScript("SELECT 1+1 'Result' FROM dual;");
assertTest("SELECT 1+1 'Result' without AS throws ORA-00923", singleQuoteAliasRes3[0].type === 'ERROR' && singleQuoteAliasRes3[0].error.code === 'ORA-00923');

const invalidParenAsRes = db.executeScript('SELECT (1+1 AS "Result") FROM dual;');
assertTest('SELECT (1+1 AS "Result") throws ORA-00907', invalidParenAsRes[0].type === 'ERROR' && invalidParenAsRes[0].error.code === 'ORA-00907');

const doubleQuoteRes = db.executeScript('SELECT (1+1) AS "Result" FROM dual;');
assertTest('SELECT (1+1) AS "Result" preserves case-sensitive alias and calculates 2', doubleQuoteRes[0].columns[0] === 'Result' && doubleQuoteRes[0].rows[0]['Result'] === 2);

const unquotedAliasRes = db.executeScript('SELECT 1+1 AS Result FROM dual;');
assertTest('SELECT 1+1 AS Result converts alias to uppercase RESULT', unquotedAliasRes[0].columns[0] === 'RESULT' && unquotedAliasRes[0].rows[0]['RESULT'] === 2);

// 18. Trailing comma syntax validation, String Arithmetic, and Floating-Point Decimal Precision
const trailingCommaRes = db.executeScript("SELECT 1+1 AS Add,\nFROM dual;");
assertTest('Trailing comma before FROM throws ORA-00936', trailingCommaRes[0].type === 'ERROR' && trailingCommaRes[0].error.code === 'ORA-00936');

const stringArithmeticRes = db.executeScript("SELECT '1'+'1' AS total_sum FROM dual;");
assertTest("SELECT '1'+'1' performs arithmetic addition and evaluates to 2", stringArithmeticRes[0].rows[0]['TOTAL_SUM'] === 2);

const invalidStringArithmeticRes = db.executeScript("SELECT 'abc' + 1 FROM dual;");
assertTest("SELECT 'abc' + 1 throws ORA-01722 (invalid number)", invalidStringArithmeticRes[0].type === 'ERROR' && invalidStringArithmeticRes[0].error.code === 'ORA-01722');

const reservedAliasRes1 = db.executeScript("SELECT '1' + '1' AS values FROM dual;");
assertTest("SELECT with reserved word alias AS values throws ORA-00923", reservedAliasRes1[0].type === 'ERROR' && reservedAliasRes1[0].error.code === 'ORA-00923');

const reservedAliasRes2 = db.executeScript("SELECT '1' + '1' values FROM dual;");
assertTest("SELECT with reserved word alias without AS (values) throws ORA-00923", reservedAliasRes2[0].type === 'ERROR' && reservedAliasRes2[0].error.code === 'ORA-00923');

const quotedReservedAliasRes = db.executeScript('SELECT \'1\' + \'1\' AS "values" FROM dual;');
assertTest('SELECT with double-quoted reserved word AS "values" succeeds', quotedReservedAliasRes[0].columns[0] === 'values' && quotedReservedAliasRes[0].rows[0]['values'] === 2);

const decimalCalcRes = db.executeScript(`SELECT 
  276 AS real_price, 
  -(276 - 276 * 0.90) AS descount, 
  276 * 0.90 AS descount_price, 
  276 * 1.08 - 276 AS GST,
  276 * 0.90 + (276 * 1.08 - 276) AS total
FROM dual;`);
assertTest('Decimal calculation normalizes floating-point artifacts (-27.6, 22.08, 270.48)', 
  decimalCalcRes[0].rows[0]['DESCOUNT'] === -27.6 && 
  decimalCalcRes[0].rows[0]['GST'] === 22.08 && 
  decimalCalcRes[0].rows[0]['TOTAL'] === 270.48 &&
  decimalCalcRes[0].rows[0]['DESCOUNT_PRICE'] === 248.4);

// 19. Unary operators on functions and embedded functions in arithmetic
const negAbsRes = db.executeScript("SELECT -ABS(fee) AS neg_fee FROM courses;");
assertTest("SELECT -ABS(fee) evaluates to negative numbers (-500, -600, -400)", 
  negAbsRes[0].rows[0]['NEG_FEE'] === -500 && 
  negAbsRes[0].rows[1]['NEG_FEE'] === -600 && 
  negAbsRes[0].rows[2]['NEG_FEE'] === -400);

const arithFuncRes = db.executeScript("SELECT 1000 - ABS(fee) AS diff FROM courses;");
assertTest("SELECT 1000 - ABS(fee) evaluates nested arithmetic with function", arithFuncRes[0].rows[0]['DIFF'] === 500);

// 20. Oracle SQL standard function rules (NULL handling, MOD(n, 0), math functions)
const modZeroRes = db.executeScript("SELECT MOD(11, 0) AS m FROM dual;");
assertTest("MOD(11, 0) returns 11 per Oracle specification", modZeroRes[0].rows[0]['M'] === 11);

const nullArithRes = db.executeScript("SELECT 10 + NULL AS s1, ABS(NULL) AS s2 FROM dual;");
assertTest("Arithmetic and math functions with NULL evaluate to NULL", nullArithRes[0].rows[0]['S1'] === null && nullArithRes[0].rows[0]['S2'] === null);

const mathSuiteRes = db.executeScript("SELECT SIGN(-15) AS sn, CEIL(15.2) AS cl, FLOOR(15.8) AS fl, SQRT(25) AS sq, POWER(2, 3) AS pw FROM dual;");
assertTest("SIGN, CEIL, FLOOR, SQRT, POWER functions execute accurately", 
  mathSuiteRes[0].rows[0]['SN'] === -1 && 
  mathSuiteRes[0].rows[0]['CL'] === 16 && 
  mathSuiteRes[0].rows[0]['FL'] === 15 && 
  mathSuiteRes[0].rows[0]['SQ'] === 5 && 
  mathSuiteRes[0].rows[0]['PW'] === 8);


// 21. Adjacent terms syntax validation (ORA-00923: FROM keyword not found where expected)
const adjRes1 = db.executeScript("SELECT 11 ABS(-10) FROM dual;");
assertTest("SELECT 11 ABS(-10) throws ORA-00923", adjRes1[0].type === 'ERROR' && adjRes1[0].error.code === 'ORA-00923');

const adjRes2 = db.executeScript("SELECT 11 22 FROM dual;");
assertTest("SELECT 11 22 throws ORA-00923", adjRes2[0].type === 'ERROR' && adjRes2[0].error.code === 'ORA-00923');

const adjRes3 = db.executeScript("SELECT 11 AS 22 FROM dual;");
assertTest("SELECT 11 AS 22 throws ORA-00923 (unquoted alias starting with digit)", adjRes3[0].type === 'ERROR' && adjRes3[0].error.code === 'ORA-00923');

const adjRes4 = db.executeScript("SELECT 11 AS ABS(-10) FROM dual;");
assertTest("SELECT 11 AS ABS(-10) throws ORA-00923 (invalid alias after AS)", adjRes4[0].type === 'ERROR' && adjRes4[0].error.code === 'ORA-00923');

const adjRes5 = db.executeScript("SELECT 11 + ABS(-10) AS res FROM dual;");
assertTest("SELECT 11 + ABS(-10) evaluates to 21", adjRes5[0].rows[0]['RES'] === 21);

const adjRes6 = db.executeScript("SELECT 11 total FROM dual;");
assertTest("SELECT 11 total evaluates implicit alias TOTAL", adjRes6[0].columns[0] === 'TOTAL' && adjRes6[0].rows[0]['TOTAL'] === 11);

const adjRes7 = db.executeScript("SELECT 11 AS total FROM dual;");
assertTest("SELECT 11 AS total evaluates explicit alias TOTAL", adjRes7[0].columns[0] === 'TOTAL' && adjRes7[0].rows[0]['TOTAL'] === 11);

// 22. Unresolved identifiers and invalid number conversion in arithmetic expressions
const invalidColArith = db.executeScript("SELECT 11 + AB FROM dual;");
assertTest("SELECT 11 + AB FROM dual throws ORA-00904 (invalid identifier)", invalidColArith[0].type === 'ERROR' && invalidColArith[0].error.code === 'ORA-00904');

const invalidNumArith = db.executeScript("SELECT 11 + dummy FROM dual;");
assertTest("SELECT 11 + dummy FROM dual throws ORA-01722 (invalid number due to 'X')", invalidNumArith[0].type === 'ERROR' && invalidNumArith[0].error.code === 'ORA-01722');

// 23. DEFAULT keyword, case-insensitive literals, and ORA-00984 in INSERT VALUES
const insEmp1 = db.executeScript("INSERT INTO EMPLOYEE VALUES (1, 'Clark', 'Sales', DEFAULT, true, 47000.98, 'M');");
assertTest("INSERT with DEFAULT and true creates row", insEmp1[0].type === 'DML' && insEmp1[0].rowsAffected === 1);

const selEmp1 = db.executeScript("SELECT * FROM EMPLOYEE WHERE EMP_ID = 1;");
assertTest("DEFAULT inserted schema default value 'ACTIVE'", selEmp1[0].rows[0]['STATUS'] === 'ACTIVE');
assertTest("Boolean true stored/displayed as 1", selEmp1[0].rows[0]['IS_ACTIVE'] === 1);

const insEmp2 = db.executeScript("INSERT INTO EMPLOYEE VALUES (2, 'Bruce', 'IT', default, TRUE, 55000, 'M');");
assertTest("INSERT with lowercase default and uppercase TRUE succeeds", insEmp2[0].type === 'DML' && insEmp2[0].rowsAffected === 1);
const selEmp2 = db.executeScript("SELECT STATUS, IS_ACTIVE FROM EMPLOYEE WHERE EMP_ID = 2;");
assertTest("default and TRUE values correctly populated", selEmp2[0].rows[0]['STATUS'] === 'ACTIVE' && selEmp2[0].rows[0]['IS_ACTIVE'] === 1);

const insEmp3 = db.executeScript("INSERT INTO EMPLOYEE VALUES (3, Clark, 'Sales', DEFAULT, true, 47000.98, 'M');");
assertTest("Unquoted Clark in VALUES throws ORA-00984 (column not allowed here)", insEmp3[0].type === 'ERROR' && insEmp3[0].error.code === 'ORA-00984');

const insEmp4 = db.executeScript("INSERT INTO EMPLOYEE VALUES (4, 'Clark', Sales, DEFAULT, true, 47000.98, 'M');");
assertTest("Unquoted Sales in VALUES throws ORA-00984 (column not allowed here)", insEmp4[0].type === 'ERROR' && insEmp4[0].error.code === 'ORA-00984');

const insEmp5 = db.executeScript("INSERT INTO EMPLOYEE VALUES (5, 'Clark', 'Sales', DEFAULT, true, 47000.98, M);");
assertTest("Unquoted M in VALUES throws ORA-00984 (column not allowed here)", insEmp5[0].type === 'ERROR' && insEmp5[0].error.code === 'ORA-00984');

const insEmp6 = db.executeScript("INSERT INTO EMPLOYEE VALUES (6, 'Barry', 'Finance', null, false, 40000, 'M');");
assertTest("Lowercase null and false succeed", insEmp6[0].type === 'DML' && insEmp6[0].rowsAffected === 1);
const selEmp6 = db.executeScript("SELECT STATUS, IS_ACTIVE FROM EMPLOYEE WHERE EMP_ID = 6;");
assertTest("null and false populated correctly (0 for false)", selEmp6[0].rows[0]['STATUS'] === null && selEmp6[0].rows[0]['IS_ACTIVE'] === 0);

const updEmp1 = db.executeScript("UPDATE EMPLOYEE SET STATUS = DEFAULT WHERE EMP_ID = 6;");
assertTest("UPDATE SET col = DEFAULT succeeds", updEmp1[0].type === 'DML' && updEmp1[0].rowsAffected === 1);
const selUpd1 = db.executeScript("SELECT STATUS FROM EMPLOYEE WHERE EMP_ID = 6;");
assertTest("UPDATE SET col = DEFAULT restores default value", selUpd1[0].rows[0]['STATUS'] === 'ACTIVE');

// 24. DATETIME Keywords and Functions (CURRENT_DATE, CURRENT_TIMESTAMP, TIME, DATETIME, TRUNC, etc.)
db.executeScript(`
  CREATE TABLE EMP_DATES (
    empid NUMBER PRIMARY KEY,
    name VARCHAR2(50),
    dept VARCHAR2(50),
    date_of_join DATE,
    probation_period BOOLEAN,
    salary NUMBER(10,2),
    gender CHAR(1)
  );
`);

const insDate1 = db.executeScript("INSERT INTO EMP_DATES VALUES (1, 'Clark', 'Sales', CURRENT_DATE, true, 47000.98, 'M');");
assertTest("INSERT with CURRENT_DATE and true succeeds", insDate1[0].type === 'DML' && insDate1[0].rowsAffected === 1);

const insDate2 = db.executeScript("INSERT INTO EMP_DATES VALUES (2, 'Dave', 'Accounting', '12-NOV-26', false, 48000.83, 'M');");
assertTest("INSERT with date string and false succeeds", insDate2[0].type === 'DML' && insDate2[0].rowsAffected === 1);

const insDate3 = db.executeScript("INSERT INTO EMP_DATES VALUES (3, 'Ava', 'Sales', CURRENT_DATE, true, 42000.81, 'F');");
assertTest("INSERT row 3 with CURRENT_DATE and true succeeds", insDate3[0].type === 'DML' && insDate3[0].rowsAffected === 1);

const selDates = db.executeScript("SELECT * FROM EMP_DATES;");
const r1 = selDates[0].rows[0];
const r2 = selDates[0].rows[1];
assertTest("CURRENT_DATE evaluates to formatted date (not literal string 'CURRENT_DATE')", r1.DATE_OF_JOIN !== 'CURRENT_DATE' && /^\d{2}-[A-Z]{3}-\d{2}$/.test(r1.DATE_OF_JOIN));
assertTest("probation_period shows boolean as 1 and 0", r1.PROBATION_PERIOD === 1 && r2.PROBATION_PERIOD === 0);

// Datetime keywords in SELECT from DUAL
const selDualDates = db.executeScript("SELECT CURRENT_DATE, SYSDATE, CURRENT_TIME, LOCALTIME, CURRENT_TIMESTAMP, SYSTIMESTAMP, LOCALTIMESTAMP, SESSIONTIMEZONE, DBTIMEZONE FROM dual;");
const dualRow = selDualDates[0].rows[0];
assertTest("SELECT CURRENT_DATE returns date", /^\d{2}-[A-Z]{3}-\d{2}$/.test(dualRow['CURRENT_DATE']));
assertTest("SELECT CURRENT_TIME returns time", /^\d{2}:\d{2}:\d{2}$/.test(dualRow['CURRENT_TIME']));
assertTest("SELECT CURRENT_TIMESTAMP returns timestamp with timezone", dualRow['CURRENT_TIMESTAMP'].includes(':') && dualRow['CURRENT_TIMESTAMP'].includes('+'));
assertTest("SELECT DBTIMEZONE returns +00:00", dualRow['DBTIMEZONE'] === '+00:00');

// Date arithmetic & functions
const selDateArith = db.executeScript("SELECT SYSDATE + 1 AS NEXT_DAY, TRUNC(CURRENT_DATE) AS TRUNC_DATE, ADD_MONTHS(CURRENT_DATE, 1) AS NEXT_MONTH, LAST_DAY(CURRENT_DATE) AS END_MONTH FROM dual;");
const arithRow = selDateArith[0].rows[0];
assertTest("SYSDATE + 1 calculates next day", /^\d{2}-[A-Z]{3}-\d{2}$/.test(arithRow['NEXT_DAY']));
assertTest("TRUNC(CURRENT_DATE) returns date", /^\d{2}-[A-Z]{3}-\d{2}$/.test(arithRow['TRUNC_DATE']));
assertTest("ADD_MONTHS(CURRENT_DATE, 1) returns next month date", /^\d{2}-[A-Z]{3}-\d{2}$/.test(arithRow['NEXT_MONTH']));
assertTest("LAST_DAY(CURRENT_DATE) returns end of month", /^\d{2}-[A-Z]{3}-\d{2}$/.test(arithRow['END_MONTH']));

// 25. CREATE TABLE with DEFAULT CURRENT_DATE and DEFAULT TRUE
const userCreateTable = db.executeScript(`
  CREATE TABLE EMPLOYEE_USER_DEF (
    empId NUMBER NOT NULL,
    name VARCHAR2(15) NOT NULL,
    dept VARCHAR2(10) NOT NULL,
    date_of_join DATE DEFAULT CURRENT_DATE,
    probation_period BOOLEAN DEFAULT TRUE,
    salary FLOAT,
    gender CHAR(1)
  );
`);
assertTest("CREATE TABLE with DEFAULT CURRENT_DATE and DEFAULT TRUE succeeds", userCreateTable[0].type === 'DDL' && userCreateTable[0].message === 'Table created.');

const userInsRes = db.executeScript("INSERT INTO EMPLOYEE_USER_DEF VALUES (101, 'Alice', 'Tech', DEFAULT, DEFAULT, 65000, 'F');");
assertTest("INSERT into EMPLOYEE_USER_DEF using DEFAULT values succeeds", userInsRes[0].type === 'DML' && userInsRes[0].rowsAffected === 1);
const userRow = db.executeScript("SELECT * FROM EMPLOYEE_USER_DEF WHERE EMPID = 101;")[0].rows[0];
assertTest("Default date_of_join is system date", /^\d{2}-[A-Z]{3}-\d{2}$/.test(userRow['DATE_OF_JOIN']));
assertTest("Default probation_period is 1 (boolean TRUE)", userRow['PROBATION_PERIOD'] === 1);

// 26. ORDER BY unprojected columns, positional indexes, and DISTINCT constraint (ORA-01791)
db.executeScript(`
  DROP TABLE STUDENT_ORDER_TEST;
  CREATE TABLE STUDENT_ORDER_TEST (
    id NUMBER NOT NULL,
    name VARCHAR2(15) NOT NULL,
    subject VARCHAR2(10) NOT NULL,
    date_of_join DATE DEFAULT CURRENT_DATE,
    is_transfer BOOLEAN DEFAULT FALSE,
    fee FLOAT,
    gender CHAR,
    marks NUMBER
  );
  INSERT INTO STUDENT_ORDER_TEST VALUES (1, 'Rohan', 'Sci', DEFAULT, true, 4700.98, 'M', 90);
  INSERT INTO STUDENT_ORDER_TEST VALUES (2, 'Sara', 'Eng', '12-NOV-26', false, 4800.83, 'F', 80);
  INSERT INTO STUDENT_ORDER_TEST VALUES (3, 'Riya', 'Sci', '12-NOV-26', DEFAULT, 4200.81, 'F', 68);
  INSERT INTO STUDENT_ORDER_TEST VALUES (4, 'Aman', 'Math', '12-NOV-26', DEFAULT, 4200.81, 'M', 92);
`);

const qUnselected = db.executeScript("SELECT id, name FROM STUDENT_ORDER_TEST WHERE date_of_join = '12-NOV-26' ORDER BY subject DESC;");
assertTest("ORDER BY unprojected column 'subject' succeeds", qUnselected[0].type === 'SELECT' && qUnselected[0].rows.length === 3);
assertTest("Rows correctly sorted by unprojected column DESC (Sci, Math, Eng)", 
  qUnselected[0].rows[0]['NAME'] === 'Riya' && 
  qUnselected[0].rows[1]['NAME'] === 'Aman' && 
  qUnselected[0].rows[2]['NAME'] === 'Sara'
);

const qPositional = db.executeScript("SELECT id, name FROM STUDENT_ORDER_TEST ORDER BY 2 ASC;");
assertTest("ORDER BY positional index 2 ASC works", qPositional[0].rows[0]['NAME'] === 'Aman' && qPositional[0].rows[3]['NAME'] === 'Sara');

const qDistinctErr = db.executeScript("SELECT DISTINCT id, name FROM STUDENT_ORDER_TEST ORDER BY subject DESC;");
assertTest("SELECT DISTINCT with unprojected ORDER BY throws ORA-01791", qDistinctErr[0].type === 'ERROR' && qDistinctErr[0].error.code === 'ORA-01791');

// 27. CONCAT function support (Oracle 2-argument concat)
const concatCol = db.executeScript("SELECT CONCAT('STUDENT', name) AS res FROM students;");
assertTest("SELECT CONCAT('STUDENT', name) evaluates successfully", concatCol[0].type === 'SELECT' && concatCol[0].rows[0]['RES'].startsWith('STUDENT'));

const concatDual = db.executeScript("SELECT CONCAT('Hello', 'World') AS res FROM dual;");
assertTest("SELECT CONCAT('Hello', 'World') returns 'HelloWorld'", concatDual[0].rows[0]['RES'] === 'HelloWorld');

const concatNull = db.executeScript("SELECT CONCAT('Hello', NULL) AS r1, CONCAT(NULL, 'World') AS r2, CONCAT(NULL, NULL) AS r3 FROM dual;");
assertTest("CONCAT with NULL handles partial and full nulls correctly", 
  concatNull[0].rows[0]['R1'] === 'Hello' && 
  concatNull[0].rows[0]['R2'] === 'World' && 
  concatNull[0].rows[0]['R3'] === null
);

const concatNested = db.executeScript("SELECT CONCAT(CONCAT('a', 'b'), 'c') AS res FROM dual;");
assertTest("Nested CONCAT evaluates to 'abc'", concatNested[0].rows[0]['RES'] === 'abc');

const concatTooFew = db.executeScript("SELECT CONCAT('a') FROM dual;");
assertTest("CONCAT with < 2 args throws ORA-00938", concatTooFew[0].type === 'ERROR' && concatTooFew[0].error.code === 'ORA-00938');

const concatTooMany = db.executeScript("SELECT CONCAT('a', 'b', 'c') FROM dual;");
assertTest("CONCAT with > 2 args throws ORA-00939", concatTooMany[0].type === 'ERROR' && concatTooMany[0].error.code === 'ORA-00939');

const concatWhere = db.executeScript("SELECT name FROM students WHERE CONCAT('STUDENT', name) = 'STUDENTAman';");
assertTest("CONCAT in WHERE clause filters correctly", concatWhere[0].rows.length === 1 && concatWhere[0].rows[0]['NAME'] === 'Aman');

// 28. String & Math functions (INITCAP, INTICAP, ROUND, TRUNC, CEIL, FLOOR, MOD, ABS) & Aggregates
db.executeScript(`
  CREATE TABLE FUNCS_TEST (
    id NUMBER NOT NULL,
    name VARCHAR2(15) NOT NULL,
    subject VARCHAR2(10) NOT NULL,
    marks NUMBER,
    fee FLOAT
  );
  INSERT INTO FUNCS_TEST VALUES (1, 'Rohan', 'Sci', 90, 4700.98);
  INSERT INTO FUNCS_TEST VALUES (2, 'Sara', 'Eng', 80, 4800.83);
  INSERT INTO FUNCS_TEST VALUES (3, 'Riya', 'Sci', 68, 4200.81);
  INSERT INTO FUNCS_TEST VALUES (4, 'Aman', 'Math', 92, 4200.81);
`);

const initcapRes = db.executeScript("SELECT inticap(subject) AS s1, initcap(name) AS s2 FROM FUNCS_TEST WHERE id = 1;");
assertTest("inticap and initcap capitalize column values", initcapRes[0].rows[0]['S1'] === 'Sci' && initcapRes[0].rows[0]['S2'] === 'Rohan');

const mathDualRes = db.executeScript(`
  SELECT 
    ROUND(4700.98) AS r1, ROUND(4700.98, 1) AS r2, ROUND(125.45, -1) AS r3,
    TRUNC(4700.98) AS t1, TRUNC(4700.98, 1) AS t2, TRUNC(125.45, -1) AS t3,
    CEIL(4700.12) AS c1, CEIL(-4700.98) AS c2,
    FLOOR(4700.98) AS f1, FLOOR(-4700.12) AS f2,
    MOD(11, 4) AS m1, MOD(11, 0) AS m2, MOD(-11, 4) AS m3,
    ABS(-4700.98) AS a1, ABS(4700.98) AS a2
  FROM dual;
`);
const md = mathDualRes[0].rows[0];
assertTest("ROUND with positive, zero, and negative decimal places", md['R1'] === 4701 && md['R2'] === 4701 && md['R3'] === 130);
assertTest("TRUNC with positive, zero, and negative decimal places", md['T1'] === 4700 && md['T2'] === 4700.9 && md['T3'] === 120);
assertTest("CEIL handles positive and negative numbers", md['C1'] === 4701 && md['C2'] === -4700);
assertTest("FLOOR handles positive and negative numbers", md['F1'] === 4700 && md['F2'] === -4701);
assertTest("MOD handles standard, zero divisor, and negative numbers", md['M1'] === 3 && md['M2'] === 11 && md['M3'] === -3);
assertTest("ABS handles negative and positive numbers", md['A1'] === 4700.98 && md['A2'] === 4700.98);

const aggResAll = db.executeScript(`
  SELECT 
    COUNT(*) AS total_count,
    COUNT(subject) AS subject_count,
    COUNT(DISTINCT subject) AS unique_dist,
    COUNT(DESTINCT subject) AS unique_dest,
    SUM(marks) AS sum_marks,
    AVG(marks) AS avg_marks,
    MAX(marks) AS max_marks,
    MIN(marks) AS min_marks
  FROM FUNCS_TEST;
`);
const ag = aggResAll[0].rows[0];
assertTest("Aggregate COUNT(*), COUNT(col), COUNT(DISTINCT col), COUNT(DESTINCT col)", 
  ag['TOTAL_COUNT'] === 4 && ag['SUBJECT_COUNT'] === 4 && ag['UNIQUE_DIST'] === 3 && ag['UNIQUE_DEST'] === 3
);
assertTest("Aggregate SUM, AVG, MAX, MIN calculated correctly", 
  ag['SUM_MARKS'] === 330 && ag['AVG_MARKS'] === 82.5 && ag['MAX_MARKS'] === 92 && ag['MIN_MARKS'] === 68
);

const destinctQuery = db.executeScript("SELECT DESTINCT subject FROM FUNCS_TEST ORDER BY subject ASC;");
assertTest("SELECT DESTINCT returns unique rows", destinctQuery[0].rows.length === 3 && destinctQuery[0].rows[0]['SUBJECT'] === 'Eng');

const aggExprRes = db.executeScript(`
  SELECT 
    MAX(marks) - MIN(marks) AS mark_range,
    COUNT(*) + 10 AS count_plus_10,
    ROUND(AVG(fee), 2) AS avg_fee_rnd
  FROM FUNCS_TEST;
`);
const ae = aggExprRes[0].rows[0];
assertTest("Aggregate expressions with arithmetic and functions (MAX - MIN, COUNT + 10, ROUND(AVG))", 
  ae['MARK_RANGE'] === 24 && ae['COUNT_PLUS_10'] === 14 && ae['AVG_FEE_RND'] > 4000
);

const aggGroupByRes = db.executeScript(`
  SELECT subject, COUNT(*) AS cnt, MAX(marks) - MIN(marks) AS diff
  FROM FUNCS_TEST GROUP BY subject ORDER BY subject ASC;
`);
assertTest("GROUP BY with aggregate expression", 
  aggGroupByRes[0].rows.length === 3 && aggGroupByRes[0].rows.find(r => r['SUBJECT'] === 'Sci')['DIFF'] === 22
);

const invalidFuncRes = db.executeScript("SELECT invalid_func(name) FROM FUNCS_TEST;");
assertTest("Unrecognized function call throws ORA-00904", invalidFuncRes[0].type === 'ERROR' && invalidFuncRes[0].error.code === 'ORA-00904');

const groupInWhereRes = db.executeScript("SELECT id FROM FUNCS_TEST WHERE COUNT(*) > 1;");
assertTest("Group function in WHERE clause throws ORA-00934", groupInWhereRes[0].type === 'ERROR' && groupInWhereRes[0].error.code === 'ORA-00934');

// 29. Unary minus and expressions on negative column values
db.executeScript(`
  CREATE TABLE NEG_MARKS_TEST (
    id NUMBER NOT NULL,
    marks NUMBER
  );
  INSERT INTO NEG_MARKS_TEST VALUES (1, -10);
  INSERT INTO NEG_MARKS_TEST VALUES (2, 20);
  INSERT INTO NEG_MARKS_TEST VALUES (3, 0);
  INSERT INTO NEG_MARKS_TEST VALUES (4, NULL);
`);

const negRes = db.executeScript("SELECT id, marks, -marks AS neg_marks, +marks AS pos_marks FROM NEG_MARKS_TEST ORDER BY id ASC;");
assertTest("SELECT -marks negates negative value -10 to 10", negRes[0].rows[0]['NEG_MARKS'] === 10);
assertTest("SELECT -marks negates positive value 20 to -20", negRes[0].rows[1]['NEG_MARKS'] === -20);
assertTest("SELECT -marks handles zero and NULL", negRes[0].rows[2]['NEG_MARKS'] === 0 && negRes[0].rows[3]['NEG_MARKS'] === null);
assertTest("SELECT +marks preserves negative and positive signs", negRes[0].rows[0]['POS_MARKS'] === -10 && negRes[0].rows[1]['POS_MARKS'] === 20);

const negArithRes = db.executeScript("SELECT -marks + 5 AS c1, 10 - marks AS c2 FROM NEG_MARKS_TEST WHERE id = 1;");
assertTest("Arithmetic with negative column value (-marks + 5 = 15, 10 - marks = 20)", 
  negArithRes[0].rows[0]['C1'] === 15 && negArithRes[0].rows[0]['C2'] === 20
);

const negWhereRes = db.executeScript("SELECT id FROM NEG_MARKS_TEST WHERE -marks = 10;");
assertTest("WHERE clause with -marks filters correctly", negWhereRes[0].rows.length === 1 && negWhereRes[0].rows[0]['ID'] === 1);

// 30. Comprehensive GROUP BY vs HAVING vs WHERE combinations
db.executeScript(`
  CREATE TABLE GHW_TEST (
    id NUMBER NOT NULL,
    name VARCHAR2(15) NOT NULL,
    subject VARCHAR2(10) NOT NULL,
    gender CHAR(1),
    fee FLOAT,
    marks NUMBER
  );
  INSERT INTO GHW_TEST VALUES (1, 'Rohan', 'Sci', 'M', 4700.98, 90);
  INSERT INTO GHW_TEST VALUES (2, 'Sara', 'Eng', 'F', 4800.83, 80);
  INSERT INTO GHW_TEST VALUES (3, 'Riya', 'Sci', 'F', 4200.81, 68);
  INSERT INTO GHW_TEST VALUES (4, 'Aman', 'Math', 'M', 4200.81, 92);
`);

// 1. WHERE only
const ghw1 = db.executeScript("SELECT id, subject FROM GHW_TEST WHERE marks >= 80;");
assertTest("GHW 1: WHERE only filters rows correctly", ghw1[0].rows.length === 3);

// 2. GROUP BY only
const ghw2 = db.executeScript("SELECT subject, COUNT(*), AVG(marks) FROM GHW_TEST GROUP BY subject;");
assertTest("GHW 2: GROUP BY only groups and aggregates", ghw2[0].rows.length === 3);

// 3. WHERE + GROUP BY
const ghw3 = db.executeScript("SELECT subject, COUNT(*), AVG(marks) FROM GHW_TEST WHERE marks >= 70 GROUP BY subject;");
assertTest("GHW 3: WHERE filters rows prior to GROUP BY", ghw3[0].rows.length === 3 && ghw3[0].rows.find(r => r.SUBJECT === 'Sci')['COUNT(*)'] === 1);

// 4. GROUP BY + HAVING
const ghw4 = db.executeScript("SELECT subject, COUNT(*) FROM GHW_TEST GROUP BY subject HAVING COUNT(*) > 1;");
assertTest("GHW 4: GROUP BY + HAVING filters groups", ghw4[0].rows.length === 1 && ghw4[0].rows[0].SUBJECT === 'Sci');

// 5. WHERE + GROUP BY + HAVING
const ghw5 = db.executeScript("SELECT subject, COUNT(*), AVG(marks) FROM GHW_TEST WHERE marks >= 70 GROUP BY subject HAVING COUNT(*) >= 1;");
assertTest("GHW 5: WHERE + GROUP BY + HAVING combines properly", ghw5[0].rows.length === 3);

// 6. HAVING without GROUP BY
const ghw6 = db.executeScript("SELECT COUNT(*), AVG(marks) FROM GHW_TEST HAVING COUNT(*) > 2;");
assertTest("GHW 6: HAVING without GROUP BY returns single summary row when condition met", ghw6[0].rows.length === 1 && ghw6[0].rows[0]['COUNT(*)'] === 4);

const ghw7 = db.executeScript("SELECT COUNT(*), AVG(marks) FROM GHW_TEST HAVING COUNT(*) > 10;");
assertTest("GHW 7: HAVING without GROUP BY filters out group when condition not met", ghw7[0].rows.length === 0);

// 7. WHERE with group function
const ghw8 = db.executeScript("SELECT subject FROM GHW_TEST WHERE COUNT(*) > 1;");
assertTest("GHW 8: Group function in WHERE throws ORA-00934", ghw8[0].type === 'ERROR' && ghw8[0].error.code === 'ORA-00934');

// 8. GROUP BY + ORDER BY alias & aggregate
const ghw9 = db.executeScript("SELECT subject, COUNT(*) AS cnt FROM GHW_TEST GROUP BY subject ORDER BY cnt DESC;");
assertTest("GHW 9: GROUP BY + ORDER BY alias orders correctly", ghw9[0].rows[0].CNT === 2 && ghw9[0].rows[0].SUBJECT === 'Sci');

const ghw10 = db.executeScript("SELECT subject, COUNT(*) FROM GHW_TEST GROUP BY subject ORDER BY COUNT(*) DESC;");
assertTest("GHW 10: GROUP BY + ORDER BY aggregate orders correctly", ghw10[0].rows[0]['COUNT(*)'] === 2);

// 9. Multiple columns in GROUP BY
const ghw11 = db.executeScript("SELECT subject, gender, COUNT(*) FROM GHW_TEST GROUP BY subject, gender;");
assertTest("GHW 11: Multiple columns in GROUP BY forms distinct composite groups", ghw11[0].rows.length === 4);

// 10. HAVING with unprojected GROUP BY column
const ghw12 = db.executeScript("SELECT COUNT(*) FROM GHW_TEST GROUP BY subject HAVING subject = 'Sci';");
assertTest("GHW 12: HAVING with unprojected GROUP BY column succeeds", ghw12[0].rows.length === 1 && ghw12[0].rows[0]['COUNT(*)'] === 2);

// 11. HAVING with alias
const ghw13 = db.executeScript("SELECT subject AS sub, COUNT(*) AS cnt FROM GHW_TEST GROUP BY subject HAVING cnt > 1;");
assertTest("GHW 13: HAVING with projection alias succeeds", ghw13[0].rows.length === 1 && ghw13[0].rows[0].SUB === 'Sci');

// 12. HAVING with complex boolean logic (AND, OR, NOT, IN, LIKE, BETWEEN)
const ghw14 = db.executeScript("SELECT subject, COUNT(*), AVG(marks) FROM GHW_TEST GROUP BY subject HAVING COUNT(*) > 1 AND AVG(marks) > 70;");
assertTest("GHW 14: HAVING with AND succeeds", ghw14[0].rows.length === 1 && ghw14[0].rows[0].SUBJECT === 'Sci');

const ghw15 = db.executeScript("SELECT subject, COUNT(*) FROM GHW_TEST GROUP BY subject HAVING COUNT(*) > 1 OR AVG(marks) > 90;");
assertTest("GHW 15: HAVING with OR succeeds", ghw15[0].rows.length === 2);

const ghw16 = db.executeScript("SELECT subject, COUNT(*) FROM GHW_TEST GROUP BY subject HAVING NOT (COUNT(*) > 1);");
assertTest("GHW 16: HAVING with NOT succeeds", ghw16[0].rows.length === 2);

const ghw17 = db.executeScript("SELECT subject, COUNT(*) FROM GHW_TEST GROUP BY subject HAVING subject IN ('Sci', 'Math') AND COUNT(*) >= 1;");
assertTest("GHW 17: HAVING with IN list succeeds", ghw17[0].rows.length === 2);

const ghw18 = db.executeScript("SELECT subject, COUNT(*) FROM GHW_TEST GROUP BY subject HAVING subject LIKE 'S%' AND AVG(marks) >= 60;");
assertTest("GHW 18: HAVING with LIKE succeeds", ghw18[0].rows.length === 1 && ghw18[0].rows[0].SUBJECT === 'Sci');

const ghw19 = db.executeScript("SELECT subject, AVG(marks) FROM GHW_TEST GROUP BY subject HAVING AVG(marks) BETWEEN 75 AND 85;");
assertTest("GHW 19: HAVING with BETWEEN operator correctly filters", ghw19[0].rows.length === 2);

// 13. HAVING with expressions on aggregates
const ghw20 = db.executeScript("SELECT subject FROM GHW_TEST GROUP BY subject HAVING MAX(marks) - MIN(marks) > 10;");
assertTest("GHW 20: HAVING with arithmetic on aggregates succeeds", ghw20[0].rows.length === 1 && ghw20[0].rows[0].SUBJECT === 'Sci');

const ghw21 = db.executeScript("SELECT subject, COUNT(*) FROM GHW_TEST GROUP BY subject HAVING ROUND(AVG(marks), 1) >= 79;");
assertTest("GHW 21: HAVING with function on aggregate succeeds", ghw21[0].rows.length === 3);

// 14. Non-group expression errors (ORA-00979)
const ghw22 = db.executeScript("SELECT subject, name, COUNT(*) FROM GHW_TEST GROUP BY subject;");
assertTest("GHW 22: Non-group column in SELECT with GROUP BY throws ORA-00979", ghw22[0].type === 'ERROR' && ghw22[0].error.code === 'ORA-00979');

const ghw23 = db.executeScript("SELECT subject, COUNT(*) FROM GHW_TEST GROUP BY subject HAVING fee > 4000;");
assertTest("GHW 23: Non-group column in HAVING without aggregate throws ORA-00979", ghw23[0].type === 'ERROR' && ghw23[0].error.code === 'ORA-00979');

// 15. Single-group group function errors (ORA-00937)
const ghw24 = db.executeScript("SELECT subject FROM GHW_TEST HAVING COUNT(*) > 1;");
assertTest("GHW 24: Non-group column without GROUP BY (HAVING) throws ORA-00937", ghw24[0].type === 'ERROR' && ghw24[0].error.code === 'ORA-00937');

const ghw25 = db.executeScript("SELECT subject, COUNT(*) FROM GHW_TEST;");
assertTest("GHW 25: Non-group column without GROUP BY (aggregate) throws ORA-00937", ghw25[0].type === 'ERROR' && ghw25[0].error.code === 'ORA-00937');

// 16. Alternate HAVING before GROUP BY syntax
const ghw26 = db.executeScript("SELECT subject, COUNT(*) FROM GHW_TEST HAVING COUNT(*) > 1 GROUP BY subject;");
assertTest("GHW 26: HAVING placed before GROUP BY executes properly", ghw26[0].rows.length === 1 && ghw26[0].rows[0].SUBJECT === 'Sci');

const ghw27 = db.executeScript("SELECT subject, COUNT(*) FROM GHW_TEST WHERE marks >= 70 HAVING COUNT(*) >= 1 GROUP BY subject;");
assertTest("GHW 27: WHERE + HAVING before GROUP BY executes properly", ghw27[0].rows.length === 3);

// 17. Out-of-order clauses throw ORA-00933
const ghw28 = db.executeScript("SELECT subject FROM GHW_TEST GROUP BY subject WHERE marks > 80;");
assertTest("GHW 28: Out of order WHERE after GROUP BY throws ORA-00933", ghw28[0].type === 'ERROR' && ghw28[0].error.code === 'ORA-00933');

const ghw29 = db.executeScript("SELECT subject FROM GHW_TEST ORDER BY subject WHERE marks > 80;");
assertTest("GHW 29: Out of order WHERE after ORDER BY throws ORA-00933", ghw29[0].type === 'ERROR' && ghw29[0].error.code === 'ORA-00933');

// 18. Precedence pipeline: ORDER BY unprojected group cols and aggregates in grouped queries
const ghw30 = db.executeScript("SELECT subject FROM GHW_TEST GROUP BY subject ORDER BY COUNT(*) DESC;");
assertTest("GHW 30: GROUP BY + ORDER BY unprojected aggregate succeeds", ghw30[0].rows.length === 3 && ghw30[0].rows[0].SUBJECT === 'Sci');

const ghw31 = db.executeScript("SELECT COUNT(*) FROM GHW_TEST GROUP BY subject ORDER BY subject ASC;");
assertTest("GHW 31: GROUP BY + ORDER BY unprojected group col succeeds", ghw31[0].rows.length === 3 && ghw31[0].rows[0]['COUNT(*)'] === 1 && ghw31[0].rows[2]['COUNT(*)'] === 2);

const ghw32 = db.executeScript("SELECT subject, COUNT(*) FROM GHW_TEST GROUP BY subject ORDER BY marks DESC;");
assertTest("GHW 32: GROUP BY + ORDER BY non-group col throws ORA-00979", ghw32[0].type === 'ERROR' && ghw32[0].error.code === 'ORA-00979');

// 19. Indexes: CREATE INDEX, UNIQUE, DROP INDEX, constraints
db.executeScript(`
  DROP TABLE StudentIndexTest;
  CREATE TABLE StudentIndexTest (
    id NUMBER NOT NULL,
    name VARCHAR2(15) NOT NULL,
    subject VARCHAR2(10) NOT NULL,
    marks NUMBER,
    city VARCHAR2(20),
    email VARCHAR2(50)
  );
`);

// 19.1 Basic CREATE INDEX (User command: CREATE INDEX idx_student_city ON Student(city);)
const idx1 = db.executeScript("CREATE INDEX idx_student_city ON StudentIndexTest(city);");
assertTest("CREATE INDEX creates index without syntax error", idx1[0].type === 'DDL' && idx1[0].message === 'Index created.');
assertTest("db.getIndexes() includes IDX_STUDENT_CITY", !!db.getIndexes().IDX_STUDENT_CITY);
assertTest("Index details: tableName and column", db.getIndexes().IDX_STUDENT_CITY.tableName === 'STUDENTINDEXTEST' && db.getIndexes().IDX_STUDENT_CITY.columns[0].name === 'CITY');

// 19.2 Composite Index with order
const idx2 = db.executeScript("CREATE INDEX idx_stu_sub_marks ON StudentIndexTest(subject DESC, marks ASC);");
assertTest("CREATE composite INDEX with DESC/ASC", idx2[0].type === 'DDL' && idx2[0].message === 'Index created.');
assertTest("Composite index has correct column definitions", db.getIndexes().IDX_STU_SUB_MARKS.columns[0].order === 'DESC' && db.getIndexes().IDX_STU_SUB_MARKS.columns[1].order === 'ASC');

// 19.3 Quoted identifier index
const idx3 = db.executeScript('CREATE INDEX "idx_quoted" ON "StudentIndexTest"("name");');
assertTest("CREATE INDEX with quoted identifiers", idx3[0].type === 'DDL' && !!db.getIndexes().IDX_QUOTED);

// 19.4 USER_INDEXES catalog view
const idxCat = db.executeScript("SELECT index_name, table_name, uniqueness FROM user_indexes WHERE index_name = 'IDX_STUDENT_CITY';");
assertTest("USER_INDEXES returns created index", idxCat[0].rows.length === 1 && idxCat[0].rows[0].UNIQUENESS === 'NONUNIQUE');

// 19.5 USER_IND_COLUMNS catalog view
const colCat = db.executeScript("SELECT index_name, column_name, column_position, descend FROM user_ind_columns WHERE index_name = 'IDX_STUDENT_CITY';");
assertTest("USER_IND_COLUMNS returns column info", colCat[0].rows.length === 1 && colCat[0].rows[0].COLUMN_NAME === 'CITY' && colCat[0].rows[0].DESCEND === 'ASC');

// 19.6 Index error validations
const idxErrTbl = db.executeScript("CREATE INDEX idx_bad ON NoSuchTable(id);");
assertTest("CREATE INDEX on missing table throws ORA-00942", idxErrTbl[0].type === 'ERROR' && idxErrTbl[0].error.code === 'ORA-00942');

const idxErrCol = db.executeScript("CREATE INDEX idx_bad ON StudentIndexTest(no_col);");
assertTest("CREATE INDEX on missing col throws ORA-00904", idxErrCol[0].type === 'ERROR' && idxErrCol[0].error.code === 'ORA-00904');

const idxErrDupCol = db.executeScript("CREATE INDEX idx_bad ON StudentIndexTest(city, city);");
assertTest("CREATE INDEX with duplicate col throws ORA-00957", idxErrDupCol[0].type === 'ERROR' && idxErrDupCol[0].error.code === 'ORA-00957');

const idxErrDupName = db.executeScript("CREATE INDEX idx_student_city ON StudentIndexTest(city);");
assertTest("CREATE INDEX with duplicate name throws ORA-00955", idxErrDupName[0].type === 'ERROR' && idxErrDupName[0].error.code === 'ORA-00955');

const idxErrObjName = db.executeScript("CREATE INDEX StudentIndexTest ON StudentIndexTest(city);");
assertTest("CREATE INDEX conflicting with table name throws ORA-00955", idxErrObjName[0].type === 'ERROR' && idxErrObjName[0].error.code === 'ORA-00955');

// 19.7 Unique index and DML constraint enforcement
db.executeScript(`
  INSERT INTO StudentIndexTest (id, name, subject, email) VALUES (1, 'Rohan', 'Sci', 'dup@test.com');
  INSERT INTO StudentIndexTest (id, name, subject, email) VALUES (2, 'Sara', 'Eng', 'dup@test.com');
`);

const uniqErrExisting = db.executeScript("CREATE UNIQUE INDEX idx_stu_email_uniq ON StudentIndexTest(email);");
assertTest("CREATE UNIQUE INDEX on duplicate data throws ORA-00001", uniqErrExisting[0].type === 'ERROR' && uniqErrExisting[0].error.code === 'ORA-00001');

db.executeScript("UPDATE StudentIndexTest SET email = 'sara@test.com' WHERE id = 2;");
const uniqSuccess = db.executeScript("CREATE UNIQUE INDEX idx_stu_email_uniq ON StudentIndexTest(email);");
assertTest("CREATE UNIQUE INDEX succeeds after duplicates resolved", uniqSuccess[0].type === 'DDL' && db.getIndexes().IDX_STU_EMAIL_UNIQ.isUnique);

const insertDupErr = db.executeScript("INSERT INTO StudentIndexTest (id, name, subject, email) VALUES (3, 'Aman', 'Math', 'dup@test.com');");
assertTest("INSERT duplicate on unique index throws ORA-00001", insertDupErr[0].type === 'ERROR' && insertDupErr[0].error.code === 'ORA-00001');

const updateDupErr = db.executeScript("UPDATE StudentIndexTest SET email = 'dup@test.com' WHERE id = 2;");
assertTest("UPDATE duplicate on unique index throws ORA-00001", updateDupErr[0].type === 'ERROR' && updateDupErr[0].error.code === 'ORA-00001');

const insertNull1 = db.executeScript("INSERT INTO StudentIndexTest (id, name, subject, email) VALUES (4, 'Null1', 'Sci', NULL);");
const insertNull2 = db.executeScript("INSERT INTO StudentIndexTest (id, name, subject, email) VALUES (5, 'Null2', 'Sci', NULL);");
assertTest("Unique index allows multiple NULL values", insertNull1[0].type === 'DML' && insertNull2[0].type === 'DML');

// 19.8 DROP INDEX
const dropIdxSuccess = db.executeScript("DROP INDEX idx_student_city;");
assertTest("DROP INDEX succeeds", dropIdxSuccess[0].type === 'DDL' && dropIdxSuccess[0].message === 'Index dropped.' && !db.getIndexes().IDX_STUDENT_CITY);

const dropIdxMissing = db.executeScript("DROP INDEX idx_student_city;");
assertTest("DROP INDEX on non-existent index throws ORA-01418", dropIdxMissing[0].type === 'ERROR' && dropIdxMissing[0].error.code === 'ORA-01418');

// 19.9 DROP TABLE cascades index cleanup
db.executeScript("DROP TABLE StudentIndexTest;");
assertTest("DROP TABLE automatically cascades and cleans up remaining indexes", !db.getIndexes().IDX_STU_SUB_MARKS && !db.getIndexes().IDX_QUOTED && !db.getIndexes().IDX_STU_EMAIL_UNIQ);

// 20. Aggregate Data Type Validation: SUM and AVG on non-numeric columns must throw ORA-01722
db.executeScript(`
  DROP TABLE StudentAggTest;
  CREATE TABLE StudentAggTest (
    id NUMBER,
    name VARCHAR2(20),
    subject VARCHAR2(10),
    marks NUMBER
  );
  INSERT INTO StudentAggTest VALUES (1, 'Rohan', 'Sci', 90);
  INSERT INTO StudentAggTest VALUES (2, 'Sara', 'Eng', 80);
`);

const sumNonNum = db.executeScript("SELECT SUM(subject) FROM StudentAggTest;");
assertTest("SELECT SUM(subject) throws ORA-01722 (invalid number)", sumNonNum[0].type === 'ERROR' && sumNonNum[0].error.code === 'ORA-01722');

const avgNonNum = db.executeScript("SELECT AVG(subject) FROM StudentAggTest;");
assertTest("SELECT AVG(subject) throws ORA-01722 (invalid number)", avgNonNum[0].type === 'ERROR' && avgNonNum[0].error.code === 'ORA-01722');

const sumGroupNonNum = db.executeScript("SELECT subject, SUM(subject) FROM StudentAggTest GROUP BY subject;");
assertTest("GROUP BY with SUM(subject) throws ORA-01722", sumGroupNonNum[0].type === 'ERROR' && sumGroupNonNum[0].error.code === 'ORA-01722');

const sumNumOk = db.executeScript("SELECT SUM(marks) FROM StudentAggTest;");
assertTest("SELECT SUM(marks) calculates properly (170)", sumNumOk[0].rows[0]['SUM(MARKS)'] === 170);

const avgNumOk = db.executeScript("SELECT AVG(marks) FROM StudentAggTest;");
assertTest("SELECT AVG(marks) calculates properly (85)", avgNumOk[0].rows[0]['AVG(MARKS)'] === 85);

const minMaxStrOk = db.executeScript("SELECT MIN(subject), MAX(subject) FROM StudentAggTest;");
assertTest("MIN and MAX on strings succeed ('Eng', 'Sci')", minMaxStrOk[0].rows[0]['MIN(SUBJECT)'] === 'Eng' && minMaxStrOk[0].rows[0]['MAX(SUBJECT)'] === 'Sci');

const countStrOk = db.executeScript("SELECT COUNT(subject) FROM StudentAggTest;");
assertTest("COUNT on strings succeeds (2)", countStrOk[0].rows[0]['COUNT(SUBJECT)'] === 2);

db.executeScript("DROP TABLE StudentAggTest;");

// 21. NEXT_DAY and Date Arithmetic (including fractional hours like SYSDATE + (6/24))
const nextDaySys = db.executeScript("SELECT NEXT_DAY(SYSDATE, 'MONDAY') AS nm, NEXT_DAY(SYSDATE, 'MON') AS nm_abbr FROM Dual;");
assertTest("SELECT NEXT_DAY(SYSDATE, 'MONDAY') succeeds", nextDaySys[0].type === 'SELECT' && /^\d{2}-[A-Z]{3}-\d{2}$/.test(nextDaySys[0].rows[0].NM));
assertTest("SELECT NEXT_DAY(SYSDATE, 'MON') matches full day name", nextDaySys[0].rows[0].NM === nextDaySys[0].rows[0].NM_ABBR);

const nextDayFixed = db.executeScript(`
  SELECT
    NEXT_DAY('01-DEC-26', 'MONDAY') AS next_mon,
    NEXT_DAY('01-DEC-26', 'TUESDAY') AS next_tue,
    NEXT_DAY('01-DEC-26', 'WEDNESDAY') AS next_wed,
    NEXT_DAY(TO_DATE('2026-12-01', 'YYYY-MM-DD'), 'FRI') AS next_fri
  FROM Dual;
`);
const ndf = nextDayFixed[0].rows[0];
assertTest("NEXT_DAY('01-DEC-26', 'MONDAY') returns 07-DEC-26", ndf.NEXT_MON === '07-DEC-26');
assertTest("NEXT_DAY('01-DEC-26', 'TUESDAY') advances 7 days to 08-DEC-26", ndf.NEXT_TUE === '08-DEC-26');
assertTest("NEXT_DAY('01-DEC-26', 'WEDNESDAY') returns 02-DEC-26", ndf.NEXT_WED === '02-DEC-26');
assertTest("NEXT_DAY(TO_DATE('2026-12-01', 'YYYY-MM-DD'), 'FRI') returns 04-DEC-26", ndf.NEXT_FRI === '04-DEC-26');

const nextDayNulls = db.executeScript("SELECT NEXT_DAY(NULL, 'MONDAY') AS r1, NEXT_DAY(SYSDATE, NULL) AS r2 FROM Dual;");
assertTest("NEXT_DAY returns NULL when either argument is NULL", nextDayNulls[0].rows[0].R1 === null && nextDayNulls[0].rows[0].R2 === null);

const nextDayBadDay = db.executeScript("SELECT NEXT_DAY(SYSDATE, 'FUNDAY') FROM Dual;");
assertTest("NEXT_DAY with invalid day name throws ORA-01846", nextDayBadDay[0].type === 'ERROR' && nextDayBadDay[0].error.code === 'ORA-01846');

const sixHoursLater = db.executeScript("SELECT (SYSDATE + (6/24)) AS six_hours_later FROM Dual;");
assertTest("SELECT (SYSDATE + (6/24)) AS six_hours_later succeeds with timestamp", sixHoursLater[0].type === 'SELECT' && /^\d{2}-[A-Z]{3}-\d{2}\s+\d{2}:\d{2}:\d{2}$/.test(sixHoursLater[0].rows[0].SIX_HOURS_LATER));

const dateArithComplex = db.executeScript(`
  SELECT
    ((SYSDATE + (6/24)) - SYSDATE) * 24 AS diff_hours,
    (SYSDATE + 1) - SYSDATE AS one_day,
    (6/24) + SYSDATE AS commuted_hours,
    SYSDATE - (6/24) AS six_hours_ago,
    NEXT_DAY('01-DEC-26', 'MONDAY') + 7 AS two_mondays,
    TO_CHAR(NEXT_DAY('01-DEC-26', 'MONDAY'), 'YYYY-MM-DD DAY') AS next_mon_fmt
  FROM Dual;
`);
const dac = dateArithComplex[0].rows[0];
assertTest("((SYSDATE + (6/24)) - SYSDATE) * 24 equals 6", dac.DIFF_HOURS === 6);
assertTest("(SYSDATE + 1) - SYSDATE equals 1", dac.ONE_DAY === 1);
assertTest("(6/24) + SYSDATE returns formatted datetime", /^\d{2}-[A-Z]{3}-\d{2}\s+\d{2}:\d{2}:\d{2}$/.test(dac.COMMUTED_HOURS));
assertTest("SYSDATE - (6/24) returns formatted datetime", /^\d{2}-[A-Z]{3}-\d{2}\s+\d{2}:\d{2}:\d{2}$/.test(dac.SIX_HOURS_AGO));
assertTest("NEXT_DAY('01-DEC-26', 'MONDAY') + 7 returns 14-DEC-26", dac.TWO_MONDAYS === '14-DEC-26');
assertTest("TO_CHAR(NEXT_DAY(...), 'YYYY-MM-DD DAY') formats '2026-12-07 MONDAY'", dac.NEXT_MON_FMT === '2026-12-07 MONDAY');

const datePlusDateErr = db.executeScript("SELECT SYSDATE + SYSDATE FROM Dual;");
assertTest("SYSDATE + SYSDATE throws ORA-00975", datePlusDateErr[0].type === 'ERROR' && datePlusDateErr[0].error.code === 'ORA-00975');

const numMinusDateErr = db.executeScript("SELECT 10 - SYSDATE FROM Dual;");
assertTest("10 - SYSDATE throws ORA-00932", numMinusDateErr[0].type === 'ERROR' && numMinusDateErr[0].error.code === 'ORA-00932');

const datePlusStrErr = db.executeScript("SELECT SYSDATE + 'abc' FROM Dual;");
assertTest("SYSDATE + 'abc' throws ORA-01722", datePlusStrErr[0].type === 'ERROR' && datePlusStrErr[0].error.code === 'ORA-01722');

db.executeScript(`
  CREATE TABLE DateColArithTest (id NUMBER, joined DATE);
  INSERT INTO DateColArithTest VALUES (1, '01-DEC-26');
`);
const dateColRes = db.executeScript("SELECT joined + 7 AS plus_week, NEXT_DAY(joined, 'MONDAY') AS next_mon FROM DateColArithTest;");
assertTest("DATE column arithmetic and NEXT_DAY work on table columns", dateColRes[0].rows[0].PLUS_WEEK === '08-DEC-26' && dateColRes[0].rows[0].NEXT_MON === '07-DEC-26');
db.executeScript("DROP TABLE DateColArithTest;");

// 22. TO_DATE format-mask adherence
const toDateFmt = db.executeScript(`
  SELECT
    TO_DATE('01-01-2027', 'DD-MM-YYYY') AS d1,
    TO_DATE('01-02-2027', 'DD-MM-YYYY') AS d2,
    TO_DATE('01-02-2027', 'MM-DD-YYYY') AS d3,
    TO_DATE('15-01-2027', 'DD-MM-YYYY') AS d4,
    TO_DATE('2027-15-01', 'YYYY-DD-MM') AS d5,
    TO_DATE('20270215', 'YYYYMMDD') AS d6,
    TO_DATE('01/02/2027 14:30:00', 'DD/MM/YYYY HH24:MI:SS') AS d7,
    TO_DATE('01-FEBRUARY-2027', 'DD-MONTH-YYYY') AS d8,
    TO_CHAR(TO_DATE('01-02-2027', 'DD-MM-YYYY'), 'DD-MM-YYYY') AS d9
  FROM Dual;
`);
const tdf = toDateFmt[0].rows[0];
assertTest("TO_DATE('01-01-2027', 'DD-MM-YYYY') returns 01-JAN-27", tdf.D1 === '01-JAN-27');
assertTest("TO_DATE('01-02-2027', 'DD-MM-YYYY') parses as 01-FEB-27 (not Jan 2)", tdf.D2 === '01-FEB-27');
assertTest("TO_DATE('01-02-2027', 'MM-DD-YYYY') parses as 02-JAN-27", tdf.D3 === '02-JAN-27');
assertTest("TO_DATE('15-01-2027', 'DD-MM-YYYY') parses day > 12 as 15-JAN-27", tdf.D4 === '15-JAN-27');
assertTest("TO_DATE('2027-15-01', 'YYYY-DD-MM') obeys YYYY-DD-MM mask -> 15-JAN-27", tdf.D5 === '15-JAN-27');
assertTest("TO_DATE('20270215', 'YYYYMMDD') parses compact mask -> 15-FEB-27", tdf.D6 === '15-FEB-27');
assertTest("TO_DATE with HH24:MI:SS preserves time -> 01-FEB-27 14:30:00", tdf.D7 === '01-FEB-27 14:30:00');
assertTest("TO_DATE with MONTH full name -> 01-FEB-27", tdf.D8 === '01-FEB-27');
assertTest("TO_CHAR(TO_DATE('01-02-2027', 'DD-MM-YYYY'), 'DD-MM-YYYY') roundtrips '01-02-2027'", tdf.D9 === '01-02-2027');

const toDateBadMonth = db.executeScript("SELECT TO_DATE('15-01-2027', 'MM-DD-YYYY') FROM Dual;");
assertTest("TO_DATE('15-01-2027', 'MM-DD-YYYY') throws ORA-01843 (invalid month)", toDateBadMonth[0].type === 'ERROR' && toDateBadMonth[0].error.code === 'ORA-01843');

const toDateBadDay = db.executeScript("SELECT TO_DATE('31-02-2027', 'DD-MM-YYYY') FROM Dual;");
assertTest("TO_DATE('31-02-2027', 'DD-MM-YYYY') throws ORA-01839 (invalid day for month)", toDateBadDay[0].type === 'ERROR' && toDateBadDay[0].error.code === 'ORA-01839');

const toDateMismatch = db.executeScript("SELECT TO_DATE('2027-01-01', 'DD-MM-YYYY') FROM Dual;");
assertTest("TO_DATE('2027-01-01', 'DD-MM-YYYY') throws ORA-01861 (literal does not match format)", toDateMismatch[0].type === 'ERROR' && toDateMismatch[0].error.code === 'ORA-01861');

// 23. Bulk DML: Multi-row INSERT VALUES, INSERT ALL, INSERT INTO ... SELECT, Bulk UPDATE & Bulk DELETE
db.executeScript(`
  DROP TABLE CUSTOMERS;
  CREATE TABLE CUSTOMERS (
    customer_id NUMBER PRIMARY KEY,
    first_name VARCHAR2(30),
    last_name VARCHAR2(30),
    age NUMBER,
    country VARCHAR2(30)
  );
`);

// 23.1 Multi-row INSERT VALUES (...), (...), ...
const multiIns = db.executeScript(`
  INSERT INTO CUSTOMERS VALUES
    (1, 'Jhon', 'Weak', 56, 'USA'),
    (2, 'Jhon', 'Weak', 56, 'USA'),
    (3, 'Jhon', 'Weak', 56, 'USA'),
    (4, 'Jhon', 'Weak', 56, 'USA'),
    (5, 'Jhon', 'Weak', 56, 'USA'),
    (6, 'Jhon', 'Weak', 56, 'USA');
`);
assertTest("Multi-row INSERT INTO CUSTOMERS VALUES (...), (...) inserts 6 rows", multiIns[0].type === 'DML' && multiIns[0].rowsAffected === 6 && multiIns[0].message === '6 rows created.');
assertTest("CUSTOMERS table has 6 rows after multi-row INSERT", db.executeScript("SELECT * FROM CUSTOMERS;")[0].rows.length === 6);

// 23.2 Multi-row INSERT atomicity: intra-batch PK duplicate fails and inserts 0 rows
const multiInsDup = db.executeScript(`
  INSERT INTO CUSTOMERS VALUES
    (10, 'Alice', 'Smith', 25, 'UK'),
    (10, 'Bob', 'Brown', 30, 'UK');
`);
assertTest("Multi-row INSERT with intra-batch PK conflict throws ORA-00001", multiInsDup[0].type === 'ERROR' && multiInsDup[0].error.code === 'ORA-00001');
assertTest("Failed multi-row INSERT rolls back cleanly (still 6 rows)", db.executeScript("SELECT * FROM CUSTOMERS;")[0].rows.length === 6);

// 23.3 Oracle INSERT ALL ... SELECT * FROM dual
db.executeScript("TRUNCATE TABLE CUSTOMERS;");
const insAll = db.executeScript(`
  INSERT ALL
    INTO CUSTOMERS VALUES (1, 'Jhon', 'Weak', 56, 'USA')
    INTO CUSTOMERS VALUES (2, 'Jhon', 'Weak', 56, 'USA')
    INTO CUSTOMERS VALUES (3, 'Jhon', 'Weak', 56, 'USA')
    INTO CUSTOMERS VALUES (4, 'Jhon', 'Weak', 56, 'USA')
    INTO CUSTOMERS VALUES (5, 'Jhon', 'Weak', 56, 'USA')
    INTO CUSTOMERS VALUES (6, 'Jhon', 'Weak', 56, 'USA')
  SELECT * FROM dual;
`);
assertTest("INSERT ALL INTO CUSTOMERS ... SELECT * FROM dual inserts 6 rows", insAll[0].type === 'DML' && insAll[0].rowsAffected === 6 && insAll[0].message === '6 rows created.');
assertTest("CUSTOMERS table has 6 rows after INSERT ALL", db.executeScript("SELECT * FROM CUSTOMERS;")[0].rows.length === 6);

// 23.4 INSERT INTO ... SELECT and INSERT ALL across multiple tables
db.executeScript(`
  DROP TABLE CUSTOMERS_ARCHIVE;
  DROP TABLE CUSTOMERS_VIP;
  CREATE TABLE CUSTOMERS_ARCHIVE (id NUMBER, name VARCHAR2(30), country VARCHAR2(30));
  CREATE TABLE CUSTOMERS_VIP (id NUMBER, age NUMBER);
`);
const insSel = db.executeScript("INSERT INTO CUSTOMERS_ARCHIVE (id, name, country) SELECT customer_id, first_name, country FROM CUSTOMERS WHERE customer_id <= 3;");
assertTest("INSERT INTO ... SELECT inserts 3 matching rows", insSel[0].type === 'DML' && insSel[0].rowsAffected === 3);

const insAllCond = db.executeScript(`
  INSERT ALL
    WHEN age >= 50 THEN
      INTO CUSTOMERS_VIP VALUES (customer_id, age)
    INTO CUSTOMERS_ARCHIVE (id, name, country) VALUES (customer_id, last_name, country)
  SELECT customer_id, first_name, last_name, age, country FROM CUSTOMERS WHERE customer_id IN (4, 5);
`);
assertTest("Conditional INSERT ALL inserts into multiple target tables", insAllCond[0].type === 'DML' && insAllCond[0].rowsAffected === 4);

// 23.5 Bulk UPDATE with IN, CASE WHEN, and atomicity
const updIn = db.executeScript("UPDATE CUSTOMERS SET country = 'UK' WHERE customer_id IN (1, 2, 3);");
assertTest("Bulk UPDATE with IN updates 3 rows", updIn[0].type === 'DML' && updIn[0].rowsAffected === 3);

const updCase = db.executeScript(`
  UPDATE CUSTOMERS
  SET age = CASE customer_id
    WHEN 1 THEN 21
    WHEN 2 THEN 22
    ELSE age + 1
  END
  WHERE customer_id IN (1, 2, 3, 4);
`);
assertTest("Bulk UPDATE with CASE WHEN updates 4 rows", updCase[0].type === 'DML' && updCase[0].rowsAffected === 4);
const custAfterCase = db.executeScript("SELECT customer_id, age, country FROM CUSTOMERS WHERE customer_id IN (1, 2, 3, 4) ORDER BY customer_id ASC;")[0].rows;
assertTest("Bulk UPDATE with CASE WHEN sets distinct per-row values",
  custAfterCase[0].AGE === 21 && custAfterCase[1].AGE === 22 && custAfterCase[2].AGE === 57 && custAfterCase[3].AGE === 57 && custAfterCase[0].COUNTRY === 'UK'
);

const updSubq = db.executeScript("UPDATE CUSTOMERS SET first_name = 'VIP' WHERE customer_id IN (SELECT id FROM CUSTOMERS_VIP);");
assertTest("Bulk UPDATE with IN (SELECT ...) updates matching rows (2 rows)", updSubq[0].type === 'DML' && updSubq[0].rowsAffected === 2);

const updPkFail = db.executeScript("UPDATE CUSTOMERS SET customer_id = 99 WHERE customer_id IN (1, 2);");
assertTest("Bulk UPDATE causing intra-batch PK duplicate throws ORA-00001 and rolls back", updPkFail[0].type === 'ERROR' && updPkFail[0].error.code === 'ORA-00001');

// 23.6 Bulk DELETE with IN, BETWEEN, and subquery
const delSubq = db.executeScript("DELETE FROM CUSTOMERS WHERE customer_id IN (SELECT id FROM CUSTOMERS_VIP);");
assertTest("Bulk DELETE with IN (SELECT ...) deletes 2 rows", delSubq[0].type === 'DML' && delSubq[0].rowsAffected === 2);

const delIn = db.executeScript("DELETE FROM CUSTOMERS WHERE customer_id IN (1, 2);");
assertTest("Bulk DELETE with IN deletes 2 rows", delIn[0].type === 'DML' && delIn[0].rowsAffected === 2);

const delEmptySubq = db.executeScript("DELETE FROM CUSTOMERS WHERE customer_id IN (SELECT id FROM CUSTOMERS_VIP WHERE age > 999);");
assertTest("Bulk DELETE with empty IN (SELECT ...) deletes 0 rows safely", delEmptySubq[0].type === 'DML' && delEmptySubq[0].rowsAffected === 0);

const delAll = db.executeScript("DELETE CUSTOMERS;");
assertTest("DELETE without FROM removes remaining 2 rows", delAll[0].type === 'DML' && delAll[0].rowsAffected === 2 && db.executeScript("SELECT * FROM CUSTOMERS;")[0].rows.length === 0);

db.executeScript("DROP TABLE CUSTOMERS; DROP TABLE CUSTOMERS_ARCHIVE; DROP TABLE CUSTOMERS_VIP;");

// 24. TO_NUMBER conversion function and format masks
const toNumBasic = db.executeScript(`
  SELECT
    TO_NUMBER('10,500', '99,999') + 50 AS res_user,
    TO_NUMBER('42') AS res_plain,
    TO_NUMBER('  -3.14  ') AS res_neg,
    TO_NUMBER('$1,234.50', '$99,999.99') AS res_curr,
    TO_NUMBER('123-', '9999MI') AS res_mi,
    TO_NUMBER('<456.75>', '999.99PR') AS res_pr,
    TO_NUMBER('FF', 'XX') AS res_hex,
    TO_NUMBER('10.5', '99D99') AS res_d,
    TO_NUMBER(NULL) AS res_null
  FROM dual;
`);
const tn = toNumBasic[0].rows[0];
assertTest("SELECT TO_NUMBER('10,500', '99,999') + 50 FROM dual evaluates to 10550", tn.RES_USER === 10550);
assertTest("TO_NUMBER('42') and TO_NUMBER('  -3.14  ') parse numbers", tn.RES_PLAIN === 42 && tn.RES_NEG === -3.14);
assertTest("TO_NUMBER('$1,234.50', '$99,999.99') parses currency & comma to 1234.5", tn.RES_CURR === 1234.5);
assertTest("TO_NUMBER with MI and PR trailing/bracket negatives (-123, -456.75)", tn.RES_MI === -123 && tn.RES_PR === -456.75);
assertTest("TO_NUMBER('FF', 'XX') parses hex to 255", tn.RES_HEX === 255);
assertTest("TO_NUMBER('10.5', '99D99') parses D decimal mask to 10.5", tn.RES_D === 10.5);
assertTest("TO_NUMBER(NULL) returns NULL", tn.RES_NULL === null);

const toNumBad = db.executeScript("SELECT TO_NUMBER('abc') FROM dual;");
assertTest("TO_NUMBER('abc') throws ORA-01722", toNumBad[0].type === 'ERROR' && toNumBad[0].error.code === 'ORA-01722');

const toNumCommaErr = db.executeScript("SELECT TO_NUMBER('10,500', '99999') FROM dual;");
assertTest("TO_NUMBER('10,500', '99999') throws ORA-01722 when mask omits comma", toNumCommaErr[0].type === 'ERROR' && toNumCommaErr[0].error.code === 'ORA-01722');

const toNumOverflow = db.executeScript("SELECT TO_NUMBER('100000', '99,999') FROM dual;");
assertTest("TO_NUMBER('100000', '99,999') throws ORA-01722 when value exceeds mask digits", toNumOverflow[0].type === 'ERROR' && toNumOverflow[0].error.code === 'ORA-01722');

// 25. FROM-less SELECT (Oracle 23ai / SQL Developer implicit DUAL)
const flSysdate = db.executeScript("SELECT sysdate;");
assertTest("SELECT sysdate; without FROM defaults to DUAL", flSysdate[0].type === 'SELECT' && /^\d{2}-[A-Z]{3}-\d{2}$/.test(flSysdate[0].rows[0].SYSDATE));

const flMixed = db.executeScript(`
  SELECT
    USER AS usr,
    CURRENT_DATE AS dt,
    10 + 25 AS total,
    'Hello FROM SQL' AS msg,
    TO_NUMBER('10,500', '99,999') + 50 AS num_calc,
    EXTRACT(YEAR FROM SYSDATE) AS yr,
    UPPER('oracle') AS up_str,
    TRUE AS bool_val,
    NULL AS null_val;
`);
const fl = flMixed[0].rows[0];
assertTest("FROM-less SELECT handles functions, global variables, literals, EXTRACT, and math",
  fl.USR === 'STUDENT' &&
  /^\d{2}-[A-Z]{3}-\d{2}$/.test(fl.DT) &&
  fl.TOTAL === 35 &&
  fl.MSG === 'Hello FROM SQL' &&
  fl.NUM_CALC === 10550 &&
  typeof fl.YR === 'number' &&
  fl.UP_STR === 'ORACLE' &&
  fl.BOOL_VAL === 1 &&
  fl.NULL_VAL === null
);

const flColErr = db.executeScript("SELECT name;");
assertTest("FROM-less SELECT with column identifier throws ORA-00904", flColErr[0].type === 'ERROR' && flColErr[0].error.code === 'ORA-00904');

const flDummyErr = db.executeScript("SELECT dummy;");
assertTest("FROM-less SELECT with DUAL.DUMMY without FROM throws ORA-00904", flDummyErr[0].type === 'ERROR' && flDummyErr[0].error.code === 'ORA-00904');

const flStarErr = db.executeScript("SELECT *;");
assertTest("FROM-less SELECT * throws ORA-00923", flStarErr[0].type === 'ERROR' && flStarErr[0].error.code === 'ORA-00923');

// 26. Full Conversions Test Suite (Number, String, Date, ALTER SESSION NLS_CURRENCY, AT TIME ZONE)
const convRes = db.executeScript(`
  SELECT '450' + 50 AS n1;
  SELECT '450.67' + 50 AS n2;
  SELECT TO_NUMBER('10,500', '99,999') + 50 AS n3;
  SELECT TO_NUMBER('$405', '$999') + 50 AS n4;
  ALTER SESSION SET NLS_CURRENCY = '₹';
  SELECT TO_NUMBER('₹405', 'L999') + 50 AS n5;
  SELECT TO_CHAR(1250, '$9,999') AS Price;
  SELECT TO_CHAR(5.5, '99.99') AS Price2;
  SELECT TO_CHAR(45.5, '99.99') AS Price3;
  SELECT TO_CHAR(45.5849, '99.99') AS Price4;
  SELECT TO_CHAR(1250, 'L9,999') AS PriceCur;
  SELECT SYSDATE;
  SELECT TO_CHAR(TO_DATE('02-DEC-2026', 'DD-MON-YYYY'), 'DD-Mon-YYYY') AS d_mon;
  SELECT TO_CHAR(SYSDATE, 'YYYY') AS d_yr;
  SELECT TO_CHAR(TO_DATE('02-DEC-2026', 'DD-MON-YYYY'), 'Month') AS Month;
  SELECT TO_CHAR(TO_DATE('02-DEC-2026', 'DD-MON-YYYY'), 'Day, DD Month YYYY') AS "Day_Date";
  SELECT TO_CHAR(SYSDATE, 'Month') AS Month, TO_CHAR(SYSDATE, 'YYYY') AS Year;
  SELECT TO_CHAR(SYSDATE, 'HH:MI:SS') AS t1;
  SELECT TO_CHAR(SYSDATE, 'HH:MI:SS AM') AS t2;
  SELECT SYSTIMESTAMP;
  SELECT TO_CHAR(SYSTIMESTAMP AT TIME ZONE '+05:30', 'HH:MI:SS AM') AS Indian_Time;
  SELECT TO_DATE('25-DEC-2026', 'DD-MON-YYYY') AS xmas1;
  SELECT TO_DATE('October 28, 2026', 'Month DD, YYYY') AS oct_dt;
  SELECT TO_DATE('2026-12-25 15:30:00', 'YYYY-MM-DD HH24:MI:SS') AS xmas_ts;
  SELECT TO_DATE('2026-12-25 15:30:00', 'YYYY-MM-DD HH24:MI:SS') AS xmas_dual FROM dual;
  SELECT TO_DATE('2026-12-25', 'YYYY-MM-DD') - TRUNC(TO_DATE('02-DEC-2026', 'DD-MON-YYYY')) AS days_remaining FROM dual;
  SELECT TO_DATE('2026-12-25', 'YYYY-MM-DD') - TRUNC(SYSDATE) AS days_from_today FROM dual;
`);

assertTest("Conv: no statement threw an error", convRes.every(r => r.type !== 'ERROR'));
assertTest("Conv: '450' + 50 = 500 and '450.67' + 50 = 500.67", convRes[0].rows[0].N1 === 500 && convRes[1].rows[0].N2 === 500.67);
assertTest("Conv: TO_NUMBER('10,500', '99,999') + 50 = 10550 and $405 + 50 = 455", convRes[2].rows[0].N3 === 10550 && convRes[3].rows[0].N4 === 455);
assertTest("Conv: ALTER SESSION SET NLS_CURRENCY = '₹' succeeds and TO_NUMBER('₹405', 'L999') + 50 = 455", convRes[4].type === 'DDL' && convRes[5].rows[0].N5 === 455);
assertTest("Conv: TO_CHAR(1250, '$9,999') = '$1,250'", convRes[6].rows[0].PRICE === '$1,250');
assertTest("Conv: TO_CHAR decimal masks (5.50, 45.50, 45.58)", convRes[7].rows[0].PRICE2 === '5.50' && convRes[8].rows[0].PRICE3 === '45.50' && convRes[9].rows[0].PRICE4 === '45.58');
assertTest("Conv: TO_CHAR(1250, 'L9,999') uses NLS_CURRENCY '₹1,250'", convRes[10].rows[0].PRICECUR === '₹1,250');
assertTest("Conv: TO_CHAR date casing ('02-Dec-2026', 'December', 'Wednesday, 02 December 2026')",
  convRes[12].rows[0].D_MON === '02-Dec-2026' &&
  convRes[14].rows[0].MONTH === 'December' &&
  convRes[15].rows[0]['Day_Date'] === 'Wednesday, 02 December 2026'
);
assertTest("Conv: multi-line TO_CHAR Month & Year returns 2 columns", convRes[16].columns.length === 2);
assertTest("Conv: TO_CHAR(SYSTIMESTAMP AT TIME ZONE '+05:30', 'HH:MI:SS AM') formats IST time", /^\d{2}:\d{2}:\d{2}\s+(AM|PM)$/.test(convRes[20].rows[0].INDIAN_TIME));
assertTest("Conv: TO_DATE('October 28, 2026', 'Month DD, YYYY') returns '28-OCT-26'", convRes[22].rows[0].OCT_DT === '28-OCT-26');
assertTest("Conv: TO_DATE('2026-12-25 15:30:00', 'YYYY-MM-DD HH24:MI:SS') works with & without FROM dual", convRes[23].rows[0].XMAS_TS === '25-DEC-26 15:30:00' && convRes[24].rows[0].XMAS_DUAL === '25-DEC-26 15:30:00');
assertTest("Conv: Date subtraction gives exact integer days (23)", convRes[25].rows[0].DAYS_REMAINING === 23 && Number.isInteger(convRes[26].rows[0].DAYS_FROM_TODAY));

// 27. Strict Number Format Model Validation (only '0' and '9' digits allowed; otherwise ORA-01481)
const fmtZeroNine = db.executeScript(`
  SELECT TO_CHAR(5.5, '00.00') AS p_zero;
  SELECT TO_CHAR(5.5, '99.99') AS p_nine;
`);
assertTest("NumFmt: TO_CHAR(5.5, '00.00') = '05.50' and TO_CHAR(5.5, '99.99') = '5.50'",
  fmtZeroNine[0].rows[0].P_ZERO === '05.50' && fmtZeroNine[1].rows[0].P_NINE === '5.50'
);

const badNumFmts = [
  "SELECT TO_CHAR(5.5, '55.55') AS Price;",
  "SELECT TO_CHAR(5.5, '11.11') AS Price;",
  "SELECT TO_CHAR(5.5, '01.00') AS Price;",
  "SELECT TO_CHAR(5.5, '98.99') AS Price;",
  "SELECT TO_CHAR(5.5, 'ABC') AS Price;",
  "SELECT TO_CHAR(5.5, '99.99.99') AS Price;",
  "SELECT TO_CHAR(5.5, '99.9,9') AS Price;",
  "SELECT TO_NUMBER('55.55', '55.55');"
];
assertTest("NumFmt: Invalid number format digits/tokens throw ORA-01481",
  badNumFmts.every(sql => {
    const r = db.executeScript(sql)[0];
    return r.type === 'ERROR' && r.error.code === 'ORA-01481';
  })
);

const sqlDevNumberCases = db.executeScript(`
  SELECT TO_NUMBER('5.5', '9.99') AS a1;
  SELECT TO_NUMBER('5.5', '99.9') AS a2;
  SELECT TO_NUMBER('5.5', '99.99') AS a3;
  SELECT TO_NUMBER('5.5', '0.00') AS a4;
  SELECT TO_NUMBER('05.5', '00.00') AS a5;
  SELECT TO_CHAR('5.5', '9.99') AS c1;
  SELECT TO_CHAR('5.5', '99.9') AS c2;
  SELECT TO_CHAR('5.5', '99.99') AS c3;
  SELECT TO_CHAR('5.5', '0.00') AS c4;
  SELECT TO_CHAR('5.5', '00.0') AS c5;
  SELECT TO_CHAR('5.5', '00.00') AS c6;
`);
assertTest("NumFmt: TO_NUMBER & TO_CHAR match Oracle SQL Developer valid outputs",
  sqlDevNumberCases[0].rows[0].A1 === 5.5 &&
  sqlDevNumberCases[1].rows[0].A2 === 5.5 &&
  sqlDevNumberCases[2].rows[0].A3 === 5.5 &&
  sqlDevNumberCases[3].rows[0].A4 === 5.5 &&
  sqlDevNumberCases[4].rows[0].A5 === 5.5 &&
  sqlDevNumberCases[5].rows[0].C1 === '5.50' &&
  sqlDevNumberCases[6].rows[0].C2 === '5.5' &&
  sqlDevNumberCases[7].rows[0].C3 === '5.50' &&
  sqlDevNumberCases[8].rows[0].C4 === '5.50' &&
  sqlDevNumberCases[9].rows[0].C5 === '05.5' &&
  sqlDevNumberCases[10].rows[0].C6 === '05.50'
);

const toNumMinZeroErr1 = db.executeScript("SELECT TO_NUMBER('5.5', '00.0');")[0];
const toNumMinZeroErr2 = db.executeScript("SELECT TO_NUMBER('5.5', '00.00');")[0];
assertTest("NumFmt: TO_NUMBER('5.5', '00.0') and TO_NUMBER('5.5', '00.00') throw ORA-01722",
  toNumMinZeroErr1.type === 'ERROR' && toNumMinZeroErr1.error.code === 'ORA-01722' &&
  toNumMinZeroErr2.type === 'ERROR' && toNumMinZeroErr2.error.code === 'ORA-01722'
);

// 28. NVL2, NULLIF, COALESCE, and CASE (with and without alias)
const condFnRes = db.executeScript(`
  CREATE TABLE Student (
    id NUMBER NOT NULL,
    name VARCHAR2(15) NOT NULL,
    subject VARCHAR2(10) NOT NULL,
    date_of_join DATE DEFAULT CURRENT_DATE,
    is_transfer BOOLEAN DEFAULT FALSE,
    fee FLOAT,
    gender CHAR,
    marks NUMBER
  );
  INSERT INTO Student VALUES (1, 'Rohan', 'sci', DEFAULT, true, 4700.98, 'M', 90);
  INSERT INTO Student VALUES (2, 'Sara', 'eng', '12-NOV-26', false, 4800.83, 'F', 80);
  INSERT INTO Student VALUES (3, ' Riya', 'sci', '12-NOV-26', DEFAULT, 4200.81, 'F', 68);
  INSERT INTO Student VALUES (4, 'Aman', 'math', '12-NOV-26', DEFAULT, 4200.81, 'M', -10);
  ALTER TABLE Student ADD (phone VARCHAR2(15));
  UPDATE Student SET phone = '9820112233' WHERE name = 'Rohan';
  UPDATE Student SET phone = '9819445566' WHERE name = 'Sara';
  SELECT name, NVL(phone, 'Not Provided') AS "Contact" FROM student;
  SELECT name, NVL2(phone, 'Available', 'Not Provided') AS phone_status FROM student;
  SELECT name, subject, NULLIF(subject, 'sci') AS subj_diff FROM student;
  SELECT name, marks, CASE WHEN marks >=90 THEN 'A' WHEN marks >= 75 THEN 'B' ELSE 'C' END AS "Grade" FROM student;
  SELECT name, CASE WHEN marks >=90 THEN 'A' WHEN marks >= 75 THEN 'B' ELSE 'C' END FROM student;
  SELECT name, subject, DECODE(subject, 'sci', 'Science Dept', 'math', 'Maths Dept', 'eng', 'English Dept', 'Unassigned') AS "Department" FROM student;
  ALTER TABLE student ADD (email VARCHAR2(15));
  UPDATE student SET email = 'aman@g.co' WHERE name = 'Aman';
  SELECT name, COALESCE(phone, email, 'Unknown') AS primary_info FROM student;
`);
assertTest("Student conditional script executes without errors", condFnRes.every(r => r.type !== 'ERROR'));

const nvl2Rows = condFnRes[9].rows;
assertTest("NVL2 returns 'Available' for non-null phone and 'Not Provided' for NULL",
  nvl2Rows[0].PHONE_STATUS === 'Available' &&
  nvl2Rows[1].PHONE_STATUS === 'Available' &&
  nvl2Rows[2].PHONE_STATUS === 'Not Provided' &&
  nvl2Rows[3].PHONE_STATUS === 'Not Provided'
);

const nullifRows = condFnRes[10].rows;
assertTest("NULLIF(subject, 'sci') returns NULL for 'sci' and preserves other subjects",
  nullifRows[0].SUBJ_DIFF === null &&
  nullifRows[1].SUBJ_DIFF === 'eng' &&
  nullifRows[2].SUBJ_DIFF === null &&
  nullifRows[3].SUBJ_DIFF === 'math'
);

const caseAliasRows = condFnRes[11].rows;
const caseNoAliasRows = condFnRes[12].rows;
const caseNoAliasCol = condFnRes[12].columns[1];
assertTest("CASE WHEN evaluates grades with and without alias",
  caseAliasRows.map(r => r.Grade).join(',') === 'A,B,C,C' &&
  caseNoAliasRows.map(r => r[caseNoAliasCol]).join(',') === 'A,B,C,C'
);

const coalRows = condFnRes[16].rows;
assertTest("COALESCE(phone, email, 'Unknown') picks first non-NULL contact",
  coalRows[0].PRIMARY_INFO === '9820112233' &&
  coalRows[1].PRIMARY_INFO === '9819445566' &&
  coalRows[2].PRIMARY_INFO === 'Unknown' &&
  coalRows[3].PRIMARY_INFO === 'aman@g.co'
);

assertTest("NULLIF(NULL, 1) throws ORA-00932 and NVL2/COALESCE arg errors throw ORA-00909/ORA-00938",
  db.executeScript("SELECT NULLIF(NULL, 1) FROM dual;")[0].error.code === 'ORA-00932' &&
  db.executeScript("SELECT NVL2(1, 2) FROM dual;")[0].error.code === 'ORA-00909' &&
  db.executeScript("SELECT COALESCE(1) FROM dual;")[0].error.code === 'ORA-00938'
);

db.executeScript("DROP TABLE Student;");

// 29. UNIQUE Constraints (inline, table-level composite, ALTER TABLE, NULL handling, INSERT/UPDATE duplicates)
const uniqSetup = db.executeScript(`
  CREATE TABLE UQ_USERS (
    id INT UNIQUE,
    email VARCHAR2(50) CONSTRAINT uq_user_email UNIQUE,
    first_name VARCHAR2(30),
    last_name VARCHAR2(30),
    CONSTRAINT uq_full_name UNIQUE (first_name, last_name)
  );
  INSERT INTO UQ_USERS VALUES (1, 'a@test.com', 'Ada', 'Lovelace');
  INSERT INTO UQ_USERS VALUES (2, NULL, 'Ada', 'Smith');
  INSERT INTO UQ_USERS VALUES (3, NULL, 'Grace', 'Hopper');
`);
assertTest("UNIQUE: inline, composite UNIQUE, and multiple NULLs insert cleanly", uniqSetup.every(r => r.type !== 'ERROR'));

const uniqDupId = db.executeScript("INSERT INTO UQ_USERS VALUES (1, 'other@test.com', 'Linus', 'Torvalds');")[0];
const uniqDupEmail = db.executeScript("INSERT INTO UQ_USERS VALUES (4, 'a@test.com', 'Alan', 'Turing');")[0];
const uniqDupComp = db.executeScript("INSERT INTO UQ_USERS VALUES (5, 'new@test.com', 'Ada', 'Lovelace');")[0];
const uniqDupMulti = db.executeScript("INSERT INTO UQ_USERS VALUES (6, 'x@test.com', 'Bob', 'One'), (6, 'y@test.com', 'Bob', 'Two');")[0];
const uniqDupUpd = db.executeScript("UPDATE UQ_USERS SET email = 'a@test.com' WHERE id = 2;")[0];
assertTest("UNIQUE: duplicate INSERT (single/multi-row/composite) and duplicate UPDATE all throw ORA-00001",
  uniqDupId.type === 'ERROR' && uniqDupId.error.code === 'ORA-00001' &&
  uniqDupEmail.type === 'ERROR' && uniqDupEmail.error.code === 'ORA-00001' &&
  uniqDupComp.type === 'ERROR' && uniqDupComp.error.code === 'ORA-00001' &&
  uniqDupMulti.type === 'ERROR' && uniqDupMulti.error.code === 'ORA-00001' &&
  uniqDupUpd.type === 'ERROR' && uniqDupUpd.error.code === 'ORA-00001'
);

const alterUniqRes = db.executeScript(`
  ALTER TABLE UQ_USERS ADD phone VARCHAR2(20);
  UPDATE UQ_USERS SET phone = '111' WHERE id = 1;
  UPDATE UQ_USERS SET phone = '111' WHERE id = 2;
  ALTER TABLE UQ_USERS ADD CONSTRAINT uq_phone UNIQUE (phone);
`);
assertTest("UNIQUE: ALTER TABLE ADD CONSTRAINT UNIQUE fails with ORA-00001 when duplicates already exist",
  alterUniqRes[3].type === 'ERROR' && alterUniqRes[3].error.code === 'ORA-00001'
);

const alterUniqPass = db.executeScript(`
  UPDATE UQ_USERS SET phone = '222' WHERE id = 2;
  ALTER TABLE UQ_USERS ADD CONSTRAINT uq_phone UNIQUE (phone);
  INSERT INTO UQ_USERS VALUES (10, 'ten@test.com', 'Ken', 'Thompson', '111');
  ALTER TABLE UQ_USERS DROP CONSTRAINT uq_phone;
  INSERT INTO UQ_USERS VALUES (11, 'eleven@test.com', 'Dennis', 'Ritchie', '111');
  DROP TABLE UQ_USERS;
`);
assertTest("UNIQUE: ALTER TABLE ADD/DROP CONSTRAINT UNIQUE enforces then releases uniqueness cleanly",
  alterUniqPass[0].type === 'DML' &&
  alterUniqPass[1].type === 'DDL' &&
  alterUniqPass[2].type === 'ERROR' && alterUniqPass[2].error.code === 'ORA-00001' &&
  alterUniqPass[3].type === 'DDL' &&
  alterUniqPass[4].type === 'DML' &&
  alterUniqPass[5].type === 'DDL'
);

// 30. Doomsday Index Lab (100M Virtual Seed Table, Delta Nodes, 20-Row Pagination, Guardrails, B+ Tree Precedence)
const labState = createInitialLabState();
assertTest("IndexLab: virtual row count is 100,000,000 and initial state uses < 512 bytes",
  VIRTUAL_ROW_COUNT === 100_000_000 && getLabStorageBytes(labState) < 512
);

let blockedCreateTable = false;
try { parseLabCommand("CREATE TABLE test_new (id NUMBER);"); } catch (e) { blockedCreateTable = e.message.includes('LAB-0001'); }
let blockedDropTable = false;
try { parseLabCommand("DROP TABLE person;"); } catch (e) { blockedDropTable = e.message.includes('LAB-0001'); }
let blockedAlterCol = false;
try { parseLabCommand("ALTER TABLE person ADD (extra_col VARCHAR2(20));"); } catch (e) { blockedAlterCol = e.message.includes('LAB-0001'); }
let blockedInsert = false;
try { parseLabCommand("INSERT INTO person VALUES (1, 'A', 'B', 20);"); } catch (e) { blockedInsert = e.message.includes('LAB-0004'); }
assertTest("IndexLab: CREATE TABLE, DROP TABLE, ALTER TABLE ADD col, and INSERT are blocked (fixed PERSON schema)",
  blockedCreateTable && blockedDropTable && blockedAlterCol && blockedInsert
);

// Sparse delta UPDATE & DELETE at row #5,000,001 & #5,000,002
const orig5m = getLabRowAt(5000001, labState);
labState.updates[5000001] = { FIRST_NAME: 'Priya', AGE: 42 };
labState.deletes.push(5000002);
const mod5m = getLabRowAt(5000001, labState);
const del5m2 = getLabRowAt(5000002, labState);
assertTest("IndexLab: sparse delta UPDATE modifies row #5,000,001 and DELETE tombstones #5,000,002 with < 1KB storage",
  orig5m && mod5m.FIRST_NAME === 'Priya' && mod5m.AGE === 42 && mod5m._modified === true &&
  del5m2 === null && getLabStorageBytes(labState) < 1024
);

// Verify generated Indian names contain strictly alphabetic letters AND never mix different communities/religions
function gcd(a, b) { return b === 0 ? a : gcd(b, a % b); }
const firstToPool = new Map();
const lastToPool = new Map();
let coprimePoolsValid = COMMUNITY_POOLS.length === 8;
for (const p of COMMUNITY_POOLS) {
  if (gcd(p.firstCount, p.lastCount) !== 1 || gcd(p.a1, p.firstCount) !== 1 || gcd(p.a2, p.lastCount) !== 1) {
    coprimePoolsValid = false;
  }
  for (const fn of p.firstNames) firstToPool.set(fn, p.id);
  for (const ln of p.lastNames) lastToPool.set(ln, p.id);
}

let allAlphaNames = true;
let allSameCommunity = true;
const cleanState = createInitialLabState();
for (let i = 1; i <= 10000; i++) {
  const r = getLabRowAt(i * 19 + 1, cleanState);
  if (!/^[A-Za-z]+$/.test(r.FIRST_NAME) || !/^[A-Za-z]+$/.test(r.LAST_NAME)) {
    allAlphaNames = false;
    break;
  }
  if (firstToPool.get(r.FIRST_NAME) !== lastToPool.get(r.LAST_NAME)) {
    allSameCommunity = false;
    break;
  }
}
assertTest("IndexLab: community name pools are coprime and every generated row preserves community/religion consistency",
  coprimePoolsValid && allAlphaNames && allSameCommunity
);

// 20-row lazy chunk pagination around 50M rows
const page1 = fetchLabPage({ mode: 'BROWSE', state: labState, page: 1, pageSize: LAB_PAGE_SIZE });
const pageMid = fetchLabPage({ mode: 'BROWSE', state: labState, page: 250001, pageSize: LAB_PAGE_SIZE });
assertTest("IndexLab: pagination renders strictly 20 rows across page 1 and page #250,001",
  page1.rows.length === 20 && page1.rows[0].PERSON_ID === 1 &&
  pageMid.rows.length === 20 && pageMid.rows[0].PERSON_ID === 5000001 && pageMid.rows[1].PERSON_ID === 5000003
);

// Unindexed plan uses TABLE ACCESS FULL, then B+ Tree precedence selects first-created index first
const whereRohanAge = parseLabWhere("first_name = 'Rohan' AND age = 30");
const planNoIdx = chooseIndexPlan(whereRohanAge, labState.indexes);
assertTest("IndexLab: 0 indexes -> TABLE ACCESS FULL", planNoIdx.accessType === 'TABLE ACCESS FULL' && planNoIdx.matchedIndex === null);

labState.indexes.push({
  name: 'PERSON_FIRST_NAME_IDX',
  tableName: 'PERSON',
  columns: ['FIRST_NAME'],
  isUnique: false,
  createdOrder: 1,
  treeSummary: buildDummyBPlusTree(['FIRST_NAME'], labState, 1)
});
labState.indexes.push({
  name: 'PERSON_AGE_IDX',
  tableName: 'PERSON',
  columns: ['AGE'],
  isUnique: false,
  createdOrder: 2,
  treeSummary: buildDummyBPlusTree(['AGE'], labState, 2)
});

const planPrecedence = chooseIndexPlan(whereRohanAge, labState.indexes);
assertTest("IndexLab: multiple indexes check first-created B+ Tree first (PERSON_FIRST_NAME_IDX SELECTED, PERSON_AGE_IDX PREEMPTED)",
  planPrecedence.matchedIndex?.name === 'PERSON_FIRST_NAME_IDX' &&
  planPrecedence.precedenceTrace[0].status === 'SELECTED' &&
  planPrecedence.precedenceTrace[1].status === 'PREEMPTED'
);

const planMissToSecond = chooseIndexPlan(parseLabWhere("age = 30"), labState.indexes);
assertTest("IndexLab: querying AGE misses #1 (FIRST_NAME) and uses #2 (AGE)",
  planMissToSecond.matchedIndex?.name === 'PERSON_AGE_IDX' &&
  planMissToSecond.precedenceTrace[0].status === 'MISS' &&
  planMissToSecond.precedenceTrace[1].status === 'SELECTED'
);

const indexedRohan = resolveIndexedRowIds(planPrecedence, parseLabWhere("first_name = 'Rohan'"), labState);
const indexedLowerRohan = resolveIndexedRowIds(planPrecedence, parseLabWhere("first_name = 'rohan'"), labState);
const lowerState = createInitialLabState();
lowerState.updates[5000001] = { FIRST_NAME: 'rohan' };
const indexedUpdatedLowerRohan = resolveIndexedRowIds(planPrecedence, parseLabWhere("first_name = 'rohan'"), lowerState);
const indexedPriya = resolveIndexedRowIds(planPrecedence, parseLabWhere("first_name = 'Priya'"), labState);
assertTest("IndexLab: indexed lookup is case-sensitive ('rohan' does not match 'Rohan') and picks up exact case delta rows",
  indexedRohan.matchedIds.length > 90000 &&
  indexedLowerRohan.matchedIds.length === 0 &&
  indexedUpdatedLowerRohan.matchedIds.length === 1 &&
  indexedUpdatedLowerRohan.matchedIds[0] === 5000001 &&
  indexedPriya.matchedIds.includes(5000001) &&
  !indexedRohan.matchedIds.includes(5000002)
);

const compIdxPlanSame = chooseIndexPlan(parseLabWhere("first_name = 'Rohan' AND last_name = 'Sharma'"), [{
  name: 'COMP_IDX',
  tableName: 'PERSON',
  columns: ['FIRST_NAME', 'LAST_NAME'],
  isUnique: false,
  createdOrder: 1
}]);
const compResSame = resolveIndexedRowIds(compIdxPlanSame, parseLabWhere("first_name = 'Rohan' AND last_name = 'Sharma'"), cleanState);
const compIdxPlanCross = chooseIndexPlan(parseLabWhere("first_name = 'Aasif' AND last_name = 'Sharma'"), [{
  name: 'COMP_IDX',
  tableName: 'PERSON',
  columns: ['FIRST_NAME', 'LAST_NAME'],
  isUnique: false,
  createdOrder: 1
}]);
const compResCross = resolveIndexedRowIds(compIdxPlanCross, parseLabWhere("first_name = 'Aasif' AND last_name = 'Sharma'"), cleanState);
assertTest("IndexLab: composite lookup finds coherent pairs (Rohan Sharma) and has zero cross-community pairs (Aasif Sharma)",
  compResSame.matchedIds.length > 1000 &&
  compResSame.matchedIds.slice(0, 20).every(id => {
    const r = getLabRowAt(id, cleanState);
    return r.FIRST_NAME === 'Rohan' && r.LAST_NAME === 'Sharma';
  }) &&
  compResCross.matchedIds.length === 0
);

const splitStmts = splitLabStatements(`
  -- comment with ; inside
  UPDATE person SET age = 42 WHERE person_id = 5000001;
  /* block comment */
  SELECT * FROM person WHERE first_name = 'Rohan';
`);
assertTest("IndexLab: splitLabStatements handles comments and multiple queries cleanly",
  splitStmts.length === 2 &&
  parseLabCommand(splitStmts[0]).kind === 'UPDATE' &&
  parseLabCommand(splitStmts[1]).kind === 'SELECT'
);

const cmdShowIdx = parseLabCommand("SHOW INDEXES FROM person;");
const cmdUserIdx = parseLabCommand("SELECT index_name, columns FROM user_indexes WHERE uniqueness = 'NONUNIQUE';");
const cmdUserIndCols = parseLabCommand("SELECT index_name, column_name, column_position FROM user_ind_columns ORDER BY column_position ASC;");
assertTest("IndexLab: SHOW INDEXES, USER_INDEXES, and USER_IND_COLUMNS parse cleanly for checking existing indexes",
  cmdShowIdx.kind === 'SELECT_USER_INDEXES' &&
  cmdUserIdx.kind === 'SELECT_USER_INDEXES' && cmdUserIdx.selectCols.join(',') === 'INDEX_NAME,COLUMNS' &&
  cmdUserIndCols.kind === 'SELECT_USER_IND_COLUMNS' && cmdUserIndCols.orderBy?.column === 'COLUMN_POSITION'
);

const compTreePreview = buildDummyBPlusTree(['LAST_NAME', 'FIRST_NAME'], cleanState, 1);
assertTest("IndexLab: buildDummyBPlusTree builds 3-key Root -> 4 linked Leaf pages with ROWIDs (r#)",
  compTreePreview.isComposite === true &&
  compTreePreview.leaves.length === 4 &&
  compTreePreview.root.keys.join(' | ') === 'Khan, Aasif | Patel, Hardik | Sharma, Priya' &&
  compTreePreview.leaves[0].items[0].key === 'Ansari, Zoya' &&
  compTreePreview.leaves[0].items[0].rowid === 'r7' &&
  compTreePreview.leaves[3].items[1].key === 'Sharma, Rohan'
);

// 31. Ambiguous Column Detection in JOINs (ORA-00918: column ambiguously defined)
db.executeScript(`
  CREATE TABLE Student (id NUMBER, name VARCHAR2(50), course_id NUMBER);
  CREATE TABLE Course (course_id NUMBER, course_name VARCHAR2(50));
`);

const ambigEmpty = db.executeScript(
  "SELECT name, course_id FROM Student JOIN Course ON Course.course_id = Student.course_id;"
)[0];
assertTest("JOIN ambiguity: unqualified shared column throws ORA-00918 even on empty tables",
  ambigEmpty.type === 'ERROR' && ambigEmpty.error.code === 'ORA-00918'
);

db.executeScript(`
  INSERT INTO Student VALUES (1, 'Aarav', 101);
  INSERT INTO Student VALUES (2, 'Priya', 102);
  INSERT INTO Course VALUES (101, 'SQL');
  INSERT INTO Course VALUES (102, 'PL/SQL');
`);

const ambigJoin = db.executeScript("SELECT name, course_id FROM Student JOIN Course ON Course.course_id = Student.course_id;")[0];
const ambigComma = db.executeScript("SELECT name, course_id FROM Student, Course WHERE Student.course_id = Course.course_id;")[0];
const ambigWhere = db.executeScript("SELECT name, Course.course_id FROM Student JOIN Course ON Student.course_id = Course.course_id WHERE course_id = 101;")[0];
const ambigOrder = db.executeScript("SELECT name, Course.course_name FROM Student JOIN Course ON Student.course_id = Course.course_id ORDER BY course_id;")[0];
const ambigGroup = db.executeScript("SELECT name, COUNT(*) FROM Student JOIN Course ON Student.course_id = Course.course_id GROUP BY course_id, name;")[0];
const ambigAgg = db.executeScript("SELECT COUNT(course_id) FROM Student JOIN Course ON Student.course_id = Course.course_id;")[0];
const ambigOn = db.executeScript("SELECT name FROM Student JOIN Course ON course_id = 101;")[0];
const ambigSelf = db.executeScript("SELECT name FROM Student s1 JOIN Student s2 ON s1.id = s2.id;")[0];
assertTest("JOIN ambiguity: ORA-00918 throws for unqualified shared columns across SELECT, comma JOIN, WHERE, ORDER BY, GROUP BY, aggregates, ON, and self-joins",
  ambigJoin.type === 'ERROR' && ambigJoin.error.code === 'ORA-00918' &&
  ambigComma.type === 'ERROR' && ambigComma.error.code === 'ORA-00918' &&
  ambigWhere.type === 'ERROR' && ambigWhere.error.code === 'ORA-00918' &&
  ambigOrder.type === 'ERROR' && ambigOrder.error.code === 'ORA-00918' &&
  ambigGroup.type === 'ERROR' && ambigGroup.error.code === 'ORA-00918' &&
  ambigAgg.type === 'ERROR' && ambigAgg.error.code === 'ORA-00918' &&
  ambigOn.type === 'ERROR' && ambigOn.error.code === 'ORA-00918' &&
  ambigSelf.type === 'ERROR' && ambigSelf.error.code === 'ORA-00918'
);

const okQualified = db.executeScript("SELECT name, Course.course_id FROM Student JOIN Course ON Course.course_id = Student.course_id;")[0];
const okUsing = db.executeScript("SELECT name, course_id FROM Student JOIN Course USING (course_id);")[0];
const okNatural = db.executeScript("SELECT name, course_id FROM Student NATURAL JOIN Course;")[0];
const okOrderAlias = db.executeScript("SELECT s.name, s.course_id AS cid FROM Student s JOIN Course c ON s.course_id = c.course_id ORDER BY cid DESC;")[0];
assertTest("JOIN ambiguity: qualified columns, USING, NATURAL JOIN, and unique ORDER BY alias all execute cleanly",
  okQualified.type === 'SELECT' && okQualified.rows.length === 2 &&
  okUsing.type === 'SELECT' && okUsing.rows.length === 2 &&
  okNatural.type === 'SELECT' && okNatural.rows.length === 2 &&
  okOrderAlias.type === 'SELECT' && okOrderAlias.rows[0].CID === 102
);

const crossOnErr = db.executeScript(`
  SELECT name, course_name
  FROM Student S CROSS JOIN Course C
  ON S.course_id = C.course_id;
`)[0];
const crossUsingErr = db.executeScript("SELECT name, course_name FROM Student S CROSS JOIN Course C USING (course_id);")[0];
const natOnErr = db.executeScript("SELECT name, course_name FROM Student S NATURAL JOIN Course C ON S.course_id = C.course_id;")[0];
const joinMissingOnErr = db.executeScript("SELECT name, course_name FROM Student S JOIN Course C;")[0];
const crossOk = db.executeScript("SELECT S.name, C.course_name FROM Student S CROSS JOIN Course C;")[0];
const crossWhereOk = db.executeScript("SELECT S.name, C.course_name FROM Student S CROSS JOIN Course C WHERE S.course_id = C.course_id;")[0];
assertTest("CROSS JOIN and NATURAL JOIN reject ON/USING with ORA-03048, plain JOIN rejects missing ON/USING with ORA-00905, and valid CROSS JOIN succeeds",
  crossOnErr.type === 'ERROR' && crossOnErr.error.code === 'ORA-03048' &&
  crossOnErr.error.oracleMessage.includes("SQL reserved word 'ON' is not syntactically valid following '...Student S CROSS JOIN Course C'") &&
  crossUsingErr.type === 'ERROR' && crossUsingErr.error.code === 'ORA-03048' &&
  natOnErr.type === 'ERROR' && natOnErr.error.code === 'ORA-03048' &&
  joinMissingOnErr.type === 'ERROR' && joinMissingOnErr.error.code === 'ORA-00905' &&
  crossOk.type === 'SELECT' && crossOk.rows.length === 4 &&
  crossWhereOk.type === 'SELECT' && crossWhereOk.rows.length === 2
);

const dupProj = db.executeScript("SELECT S.course_id, name, C.course_id, course_name FROM Student S, Course C;")[0];
const dupStar = db.executeScript("SELECT * FROM Student S, Course C;")[0];
const dupAliasStar = db.executeScript("SELECT S.*, C.* FROM Student S, Course C;")[0];
const dupDistinct = db.executeScript("SELECT DISTINCT S.course_id, C.course_id FROM Student S, Course C;")[0];
const dupPosOrder = db.executeScript("SELECT S.course_id, name, C.course_id, course_name FROM Student S, Course C ORDER BY 3 DESC, 1 ASC;")[0];
const dupAmbigOrder = db.executeScript("SELECT S.course_id, C.course_id FROM Student S, Course C ORDER BY course_id;")[0];
assertTest("Duplicate SELECT column names preserve both columns and values in columns/rowArrays, *, S.*, DISTINCT, and ORDER BY",
  dupProj.columns.join(',') === 'COURSE_ID,NAME,COURSE_ID,COURSE_NAME' &&
  dupProj.rowArrays.length === 4 &&
  dupProj.rowArrays.some(r => r[0] === 101 && r[1] === 'Aarav' && r[2] === 102 && r[3] === 'PL/SQL') &&
  dupStar.columns.join(',') === 'ID,NAME,COURSE_ID,COURSE_ID,COURSE_NAME' &&
  dupAliasStar.columns.join(',') === 'ID,NAME,COURSE_ID,COURSE_ID,COURSE_NAME' &&
  dupDistinct.rowArrays.length === 4 &&
  dupPosOrder.rowArrays[0][0] === 101 && dupPosOrder.rowArrays[0][2] === 102 &&
  dupAmbigOrder.type === 'ERROR' && dupAmbigOrder.error.code === 'ORA-00960'
);

db.executeScript("DROP TABLE Student; DROP TABLE Course;");

// 32. Correlated & Non-Correlated EXISTS / NOT EXISTS & Multi-Line Subqueries
db.executeScript(`
  CREATE TABLE Course (course_id NUMBER PRIMARY KEY, subject VARCHAR2(30));
  CREATE TABLE Student (id NUMBER PRIMARY KEY, name VARCHAR2(30), course_id NUMBER);
  INSERT INTO Course VALUES (101, 'Science');
  INSERT INTO Course VALUES (102, 'Math');
  INSERT INTO Course VALUES (103, 'History');
  INSERT INTO Student VALUES (1, 'Rohan', 101);
  INSERT INTO Student VALUES (2, 'Sara', 102);
`);

const existsCorr = db.executeScript(`
  SELECT subject
  FROM Course c
  WHERE EXISTS (
    SELECT 1
      FROM Student s
      WHERE s.course_id = c.course_id
  );;
`)[0];

const notExistsCorr = db.executeScript(`
  SELECT subject
  FROM Course c
  WHERE NOT EXISTS (
    SELECT 1
      FROM Student s
      WHERE s.course_id = c.course_id
  )
  ORDER BY subject;
`)[0];

const existsNonCorrTrue = db.executeScript("SELECT subject FROM Course WHERE EXISTS (SELECT 1 FROM Student WHERE id = 1);")[0];
const existsNonCorrFalse = db.executeScript("SELECT subject FROM Course WHERE EXISTS (SELECT 1 FROM Student WHERE id = 999);")[0];
const notExistsNonCorr = db.executeScript("SELECT subject FROM Course WHERE NOT EXISTS (SELECT 1 FROM Student WHERE id = 999);")[0];
const existsInnerOrder = db.executeScript(`
  SELECT subject
  FROM Course c
  WHERE EXISTS (
    SELECT 1 FROM Student s WHERE s.course_id = c.course_id ORDER BY s.id
  )
  ORDER BY c.course_id DESC;
`)[0];

assertTest("EXISTS & NOT EXISTS support correlated, non-correlated, multiline newline-after-(, ;;, and inner ORDER BY",
  existsCorr.type === 'SELECT' && existsCorr.rows.map(r => r.SUBJECT).join(',') === 'Science,Math' &&
  notExistsCorr.type === 'SELECT' && notExistsCorr.rows.map(r => r.SUBJECT).join(',') === 'History' &&
  existsNonCorrTrue.type === 'SELECT' && existsNonCorrTrue.rows.length === 3 &&
  existsNonCorrFalse.type === 'SELECT' && existsNonCorrFalse.rows.length === 0 &&
  notExistsNonCorr.type === 'SELECT' && notExistsNonCorr.rows.length === 3 &&
  existsInnerOrder.type === 'SELECT' && existsInnerOrder.rows.map(r => r.SUBJECT).join(',') === 'Math,Science'
);

const delNotExists = db.executeScript(`
  DELETE FROM Course c
  WHERE NOT EXISTS (
    SELECT 1 FROM Student s WHERE s.course_id = c.course_id
  );
`)[0];
const postDelCourses = db.executeScript("SELECT subject FROM Course ORDER BY course_id;")[0];
assertTest("DELETE with correlated NOT EXISTS deletes only unreferenced parent rows",
  delNotExists.type === 'DML' && delNotExists.rowsAffected === 1 &&
  postDelCourses.rows.map(r => r.SUBJECT).join(',') === 'Science,Math'
);

db.executeScript("DROP TABLE Student; DROP TABLE Course;");

// ============================================================================
// SECTION 33: TCL (COMMIT, ROLLBACK, SAVEPOINT, ROLLBACK TO, RELEASE SAVEPOINT)
// ============================================================================
console.log('\n--- Section 33: TCL (COMMIT, ROLLBACK, SAVEPOINT, RELEASE SAVEPOINT) ---');

db.executeScript(`
  CREATE TABLE Tcl_Test (id NUMBER PRIMARY KEY, val VARCHAR2(20));
  INSERT INTO Tcl_Test VALUES (1, 'initial');
  COMMIT;
`);

// 1. Uncommitted DML undone by ROLLBACK / ROLLBACK WORK
db.executeScript(`
  INSERT INTO Tcl_Test VALUES (2, 'uncommitted');
  UPDATE Tcl_Test SET val = 'changed' WHERE id = 1;
`);
const beforeRb = db.executeScript("SELECT id, val FROM Tcl_Test ORDER BY id;")[0];
const rbFull = db.executeScript("ROLLBACK;")[0];
const afterRb = db.executeScript("SELECT id, val FROM Tcl_Test ORDER BY id;")[0];

assertTest("ROLLBACK undoes uncommitted INSERT and UPDATE back to last COMMIT",
  beforeRb.rows.length === 2 &&
  beforeRb.rows[0].VAL === 'changed' &&
  rbFull.type === 'DML' &&
  rbFull.message === 'Rollback complete.' &&
  afterRb.rows.length === 1 &&
  afterRb.rows[0].VAL === 'initial'
);

// 2. SAVEPOINT + ROLLBACK TO keeps earlier savepoint, destroys later savepoints
db.executeScript(`
  INSERT INTO Tcl_Test VALUES (2, 'row2');
  SAVEPOINT sp1;
  INSERT INTO Tcl_Test VALUES (3, 'row3');
  SAVEPOINT sp2;
  DELETE FROM Tcl_Test WHERE id = 1;
`);
const rbToSp1 = db.executeScript("ROLLBACK TO sp1;")[0];
const afterSp1 = db.executeScript("SELECT id, val FROM Tcl_Test ORDER BY id;")[0];
const rbToSp2AfterSp1 = db.executeScript("ROLLBACK TO SAVEPOINT sp2;")[0];
const rbToSp1Again = db.executeScript("ROLLBACK WORK TO SAVEPOINT sp1;")[0];

assertTest("ROLLBACK TO sp1 restores snapshot at sp1, preserves sp1, and discards sp2 (ORA-01086)",
  rbToSp1.type === 'DML' &&
  afterSp1.rows.map(r => r.ID).join(',') === '1,2' &&
  rbToSp2AfterSp1.type === 'ERROR' && rbToSp2AfterSp1.error.code === 'ORA-01086' &&
  rbToSp1Again.type === 'DML'
);

// 3. Reusing savepoint name moves it to current point while preserving intermediate changes
db.executeScript(`
  INSERT INTO Tcl_Test VALUES (3, 'row3');
  SAVEPOINT sp1;
  INSERT INTO Tcl_Test VALUES (4, 'row4');
  ROLLBACK TO sp1;
`);
const afterMovedSp1 = db.executeScript("SELECT id FROM Tcl_Test ORDER BY id;")[0];
assertTest("Reusing SAVEPOINT name updates its position to the latest point",
  afterMovedSp1.rows.map(r => r.ID).join(',') === '1,2,3'
);

// 4. RELEASE SAVEPOINT preserves DML changes, destroys savepoint & subsequent ones
db.executeScript(`
  SAVEPOINT sp_keep;
  INSERT INTO Tcl_Test VALUES (4, 'after_release');
  SAVEPOINT sp_later;
`);
const relRes = db.executeScript("RELEASE SAVEPOINT sp_keep;")[0];
const afterReleaseData = db.executeScript("SELECT id FROM Tcl_Test ORDER BY id;")[0];
const rbKeepErr = db.executeScript("ROLLBACK TO sp_keep;")[0];
const rbLaterErr = db.executeScript("ROLLBACK TO sp_later;")[0];

assertTest("RELEASE SAVEPOINT preserves DML changes and destroys sp_keep & later savepoints",
  relRes.type === 'DML' && relRes.message === 'Savepoint released.' &&
  afterReleaseData.rows.map(r => r.ID).join(',') === '1,2,3,4' &&
  rbKeepErr.type === 'ERROR' && rbKeepErr.error.code === 'ORA-01086' &&
  rbLaterErr.type === 'ERROR' && rbLaterErr.error.code === 'ORA-01086'
);

// 5. Full ROLLBACK after RELEASE still rolls back uncommitted changes since COMMIT
db.executeScript("ROLLBACK WORK;");
const afterRbWork = db.executeScript("SELECT id FROM Tcl_Test ORDER BY id;")[0];
assertTest("ROLLBACK WORK reverts unreleased transaction DML back to last COMMIT",
  afterRbWork.rows.map(r => r.ID).join(',') === '1'
);

// 6. COMMIT persists changes permanently so subsequent ROLLBACK cannot undo them, and clears savepoints
const commitRes = db.executeScript(`
  INSERT INTO Tcl_Test VALUES (2, 'committed2');
  SAVEPOINT sp_comm;
  INSERT INTO Tcl_Test VALUES (3, 'committed3');
  COMMIT WORK;
`);
const rbPostCommit = db.executeScript("ROLLBACK;")[0];
const afterCommitRb = db.executeScript("SELECT id FROM Tcl_Test ORDER BY id;")[0];
const rbClearedSp = db.executeScript("ROLLBACK TO sp_comm;")[0];

assertTest("COMMIT WORK persists changes (ROLLBACK cannot undo) and clears savepoints",
  commitRes[3].type === 'DML' && commitRes[3].message === 'Commit complete.' &&
  rbPostCommit.type === 'DML' &&
  afterCommitRb.rows.map(r => r.ID).join(',') === '1,2,3' &&
  rbClearedSp.type === 'ERROR' && rbClearedSp.error.code === 'ORA-01086'
);

// 7. Implicit DDL auto-commit (INSERT then CREATE TABLE then ROLLBACK preserves both)
db.executeScript(`
  INSERT INTO Tcl_Test VALUES (4, 'before_ddl');
  CREATE TABLE Tcl_Ddl (x NUMBER);
  ROLLBACK;
`);
const afterDdlRb = db.executeScript("SELECT id FROM Tcl_Test ORDER BY id;")[0];
const ddlTableCheck = db.executeScript("SELECT * FROM Tcl_Ddl;")[0];
assertTest("DDL implicitly commits prior uncommitted DML and cannot itself be rolled back",
  afterDdlRb.rows.map(r => r.ID).join(',') === '1,2,3,4' &&
  ddlTableCheck.type === 'SELECT'
);

// 8. TCL syntax error handling
const spMissingErr = db.executeScript("SAVEPOINT;")[0];
const rbToMissingErr = db.executeScript("ROLLBACK TO;")[0];
const commitExtraErr = db.executeScript("COMMIT EXTRA;")[0];
const relMissingErr = db.executeScript("RELEASE SAVEPOINT;")[0];
assertTest("TCL syntax errors return ORA-00905 / ORA-00933",
  spMissingErr.type === 'ERROR' && spMissingErr.error.code === 'ORA-00905' &&
  rbToMissingErr.type === 'ERROR' && rbToMissingErr.error.code === 'ORA-00905' &&
  commitExtraErr.type === 'ERROR' && commitExtraErr.error.code === 'ORA-00933' &&
  relMissingErr.type === 'ERROR' && relMissingErr.error.code === 'ORA-00905'
);

db.executeScript("DROP TABLE Tcl_Test; DROP TABLE Tcl_Ddl;");

// ============================================================================
// SECTION 34: UNION / UNION ALL / INTERSECT / MINUS (Setup Guide Q1-Q15)
// ============================================================================
console.log('\n--- Section 34: UNION / UNION ALL / INTERSECT / MINUS ---');

db.executeScript(`
  CREATE TABLE Student (id NUMBER PRIMARY KEY, name VARCHAR2(20), marks NUMBER, course_id NUMBER);
  CREATE TABLE Course (course_id NUMBER PRIMARY KEY, subject VARCHAR2(20), fee NUMBER);
  INSERT INTO Student VALUES (1, 'Aman', 65, 101);
  INSERT INTO Student VALUES (2, 'Arjun', 70, 102);
  INSERT INTO Student VALUES (3, 'Riya', 68, 101);
  INSERT INTO Student VALUES (4, 'Rohan', 90, 103);
  INSERT INTO Student VALUES (5, 'Sara', 80, NULL);
  INSERT INTO Course VALUES (101, 'sci', 4700.98);
  INSERT INTO Course VALUES (102, 'eng', 4800.83);
  INSERT INTO Course VALUES (103, 'math', 4500);
  INSERT INTO Course VALUES (104, 'Hindi', 3500);
  COMMIT;
`);

const uQ1 = db.executeScript("SELECT name FROM Student\nUNION\nSELECT subject FROM Course;")[0];
const uQ2 = db.executeScript("SELECT name FROM Student\nUNION ALL\nSELECT subject FROM Course;")[0];
const uQ3 = db.executeScript("SELECT course_id FROM Student\nUNION\nSELECT course_id FROM Course;")[0];
const uQ4 = db.executeScript("SELECT course_id FROM Student\nUNION ALL\nSELECT course_id FROM Course;")[0];
const uQ5 = db.executeScript("SELECT name FROM Student\nWHERE marks > 70\n\nUNION\n\nSELECT subject FROM Course\nWHERE fee > 4000;")[0];
const uQ7 = db.executeScript("SELECT name AS result FROM Student\n\nUNION\n\nSELECT subject AS result FROM Course;")[0];
const uQ8 = db.executeScript("SELECT name, marks FROM Student\n\nUNION\n\nSELECT subject, fee FROM Course;")[0];

assertTest("Guide Q1-Q8: UNION, UNION ALL, blank lines, NULL dedup, headers from 1st SELECT & normalized rows",
  uQ1.type === 'SELECT' && uQ1.rows.length === 9 && uQ1.columns[0] === 'NAME' && uQ1.rows.every(r => r.NAME !== undefined) &&
  uQ2.type === 'SELECT' && uQ2.rows.length === 9 &&
  uQ3.type === 'SELECT' && uQ3.rows.length === 5 && uQ3.rows.filter(r => r.COURSE_ID === null).length === 1 &&
  uQ4.type === 'SELECT' && uQ4.rows.length === 9 && uQ4.rows.filter(r => r.COURSE_ID === 101).length === 3 &&
  uQ5.type === 'SELECT' && uQ5.rows.length === 5 &&
  uQ7.type === 'SELECT' && uQ7.columns[0] === 'RESULT' && uQ7.rows.length === 9 &&
  uQ8.type === 'SELECT' && uQ8.columns.join(',') === 'NAME,MARKS' && uQ8.rows.length === 9 &&
  uQ8.rows.some(r => r.NAME === 'sci' && r.MARKS === 4700.98)
);

const uQ10Err = db.executeScript("SELECT name, marks FROM Student UNION SELECT subject FROM Course;")[0];
const uQ11Err = db.executeScript("SELECT name FROM Student UNION SELECT course_id FROM Course;")[0];
const uQ11EmptyErr = db.executeScript("SELECT name FROM Student WHERE 1=0 UNION SELECT course_id FROM Course WHERE 1=0;")[0];
const uQ11NullOk = db.executeScript("SELECT NULL FROM DUAL UNION SELECT course_id FROM Course;")[0];
const uQ11ConvOk = db.executeScript("SELECT name FROM Student UNION SELECT TO_CHAR(course_id) FROM Course;")[0];

assertTest("Guide Q10-Q11: column count throws ORA-01789 and incompatible types throw ORA-01790 (NULL & TO_CHAR succeed)",
  uQ10Err.type === 'ERROR' && uQ10Err.error.code === 'ORA-01789' &&
  uQ11Err.type === 'ERROR' && uQ11Err.error.code === 'ORA-01790' &&
  uQ11EmptyErr.type === 'ERROR' && uQ11EmptyErr.error.code === 'ORA-01790' &&
  uQ11NullOk.type === 'SELECT' && uQ11NullOk.rows.length === 5 &&
  uQ11ConvOk.type === 'SELECT' && uQ11ConvOk.rows.length === 9
);

const uQ13Pos = db.executeScript("SELECT name FROM Student\nUNION\nSELECT subject FROM Course\nORDER BY 1;")[0];
const uQ13Col = db.executeScript("SELECT name FROM Student\nUNION\nSELECT subject FROM Course\nORDER BY name DESC;")[0];
const uQ3Ord = db.executeScript("SELECT course_id FROM Student UNION SELECT course_id FROM Course ORDER BY 1;")[0];
const uEarlyOrderErr = db.executeScript("SELECT name FROM Student ORDER BY name UNION SELECT subject FROM Course;")[0];
const uLeftAssoc = db.executeScript("SELECT 1 AS n FROM DUAL UNION SELECT 1 FROM DUAL UNION ALL SELECT 1 FROM DUAL;")[0];
const uLiteralOp = db.executeScript("SELECT 'A UNION B' AS txt FROM DUAL UNION SELECT 'C' FROM DUAL;")[0];

assertTest("Guide Q13: compound ORDER BY 1 / alias sorts combined result, rejects intermediate ORDER BY, and evaluates left-to-right",
  uQ13Pos.type === 'SELECT' && uQ13Pos.rows[0].NAME === 'Aman' && uQ13Pos.rows[8].NAME === 'sci' &&
  uQ13Pos.rows.map(r => r.NAME).indexOf('eng') < uQ13Pos.rows.map(r => r.NAME).indexOf('Rohan') &&
  uQ13Col.type === 'SELECT' && uQ13Col.rows[0].NAME === 'sci' && uQ13Col.rows[8].NAME === 'Aman' &&
  uQ3Ord.type === 'SELECT' && uQ3Ord.rows[0].COURSE_ID === 101 && uQ3Ord.rows[4].COURSE_ID === null &&
  uEarlyOrderErr.type === 'ERROR' && uEarlyOrderErr.error.code === 'ORA-00933' &&
  uLeftAssoc.type === 'SELECT' && uLeftAssoc.rows.length === 2 &&
  uLiteralOp.type === 'SELECT' && uLiteralOp.rows.length === 2
);

db.executeScript("DROP TABLE Student; DROP TABLE Course;");

// ============================================================================
// SECTION 35: ANSI DATE & TIMESTAMP LITERALS (DATE 'YYYY-MM-DD')
// ============================================================================
console.log('\n--- Section 35: ANSI DATE & TIMESTAMP Literals ---');

const ansiSetup = db.executeScript(`
  CREATE TABLE Former_Employees (
    id NUMBER PRIMARY KEY,
    name VARCHAR2(30),
    dept VARCHAR2(20),
    salary NUMBER,
    exit_date DATE DEFAULT DATE '2025-01-01'
  );
  INSERT INTO Former_Employees (id, name, dept, salary) VALUES (8, 'Neha', 'Sales', 38000);
  INSERT ALL
    INTO Former_Employees VALUES (9, 'Rohan', 'IT', 45000, DATE '2025-12-16')
    INTO Former_Employees VALUES (10, 'Vikas', 'Finance', 48000, DATE '2025-11-30')
  SELECT * FROM DUAL;
  SELECT id, exit_date FROM Former_Employees ORDER BY id;
`);

const ansiSelExpr = db.executeScript(`
  SELECT DATE '2025-12-16' AS d1,
         DATE '2025-12-16' + 4 AS d_plus,
         TO_CHAR(DATE '2025-12-16', 'YYYY-MM-DD') AS iso_d
  FROM DUAL;
`)[0];

const ansiBadFmt = db.executeScript("INSERT INTO Former_Employees VALUES (11, 'Bad', 'IT', 1000, DATE '16-12-2025');")[0];
const ansiBadCal = db.executeScript("SELECT DATE '2025-02-30' FROM DUAL;")[0];
const ansiRows = ansiSetup[3];

assertTest("ANSI DATE literal works in CREATE DEFAULT, INSERT INTO, INSERT ALL, SELECT, date arithmetic, TO_CHAR, and rejects invalid formats",
  ansiSetup[1].type === 'DML' &&
  ansiSetup[2].type === 'DML' && ansiSetup[2].rowsAffected === 2 &&
  ansiRows.type === 'SELECT' && ansiRows.rows.length === 3 &&
  ansiRows.rows[0].EXIT_DATE === '01-JAN-25' &&
  ansiRows.rows[1].EXIT_DATE === '16-DEC-25' &&
  ansiRows.rows[2].EXIT_DATE === '30-NOV-25' &&
  ansiSelExpr.type === 'SELECT' &&
  ansiSelExpr.rows[0].D1 === '16-DEC-25' &&
  ansiSelExpr.rows[0].D_PLUS === '20-DEC-25' &&
  ansiSelExpr.rows[0].ISO_D === '2025-12-16' &&
  ansiBadFmt.type === 'ERROR' && ansiBadFmt.error.code === 'ORA-01861' &&
  ansiBadCal.type === 'ERROR' && ansiBadCal.error.code === 'ORA-01839'
);

db.executeScript("DROP TABLE Former_Employees;");

// ============================================================================
// SECTION 36: PAIRWISE IN, SCALAR SELECT SUBQUERIES, WITH CTE & RECURSIVE CTE
// ============================================================================
console.log('\n--- Section 36: Pairwise IN, Scalar Subqueries, WITH & Recursive WITH ---');

db.executeScript(`
  CREATE TABLE Student (
    id NUMBER PRIMARY KEY,
    name VARCHAR2(15) NOT NULL,
    date_of_join DATE DEFAULT CURRENT_DATE,
    is_transfer BOOLEAN DEFAULT FALSE,
    gender CHAR,
    marks NUMBER,
    course_id NUMBER
  );
  CREATE TABLE Course (
    course_id NUMBER NOT NULL PRIMARY KEY,
    subject VARCHAR2(10) NOT NULL UNIQUE,
    fee FLOAT
  );
  INSERT INTO Course VALUES (101, 'sci', 4700.98);
  INSERT INTO Course VALUES (102, 'eng', 4800.83);
  INSERT INTO Course VALUES (103, 'math', 4200.81);
  INSERT INTO Course VALUES (104, 'Hindi', 3500.81);
  INSERT INTO Student VALUES (1, 'Rohan', DEFAULT, true, 'M', 90, 101);
  INSERT INTO Student VALUES (2, 'Sara', '12-NOV-26', false, 'F', 80, 102);
  INSERT INTO Student VALUES (3, 'Riya', '12-NOV-26', DEFAULT, 'F', 68, 101);
  INSERT INTO Student VALUES (4, 'Aman', '12-NOV-26', DEFAULT, 'M', 60, 103);
  INSERT INTO Student VALUES (5, 'Arjun', '18-DEC-26', DEFAULT, 'M', NULL, NULL);
  COMMIT;
`);

const pwLit = db.executeScript("SELECT name FROM Student WHERE (course_id, marks) IN ((101,90), (102,80), (103,60)) ORDER BY id;")[0];
const pwSub = db.executeScript("SELECT name FROM Student WHERE (course_id, marks) IN (SELECT course_id, MAX(marks) FROM Student WHERE course_id IS NOT NULL GROUP BY course_id) ORDER BY id;")[0];
const pwNotIn = db.executeScript("SELECT name FROM Student WHERE (course_id, marks) NOT IN ((101,90), (102,80)) ORDER BY id;")[0];

assertTest("Pairwise tuple IN and NOT IN work for literal pairs and multi-column subqueries",
  pwLit.type === 'SELECT' && pwLit.rows.map(r => r.NAME).join(',') === 'Rohan,Sara,Aman' &&
  pwSub.type === 'SELECT' && pwSub.rows.map(r => r.NAME).join(',') === 'Rohan,Sara,Aman' &&
  pwNotIn.type === 'SELECT' && pwNotIn.rows.map(r => r.NAME).join(',') === 'Riya,Aman'
);

const scalarCol = db.executeScript("SELECT name, marks, (SELECT AVG(marks) FROM Student) AS class_avg FROM Student ORDER BY id;")[0];
const scalarDiff = db.executeScript("SELECT name, marks, marks - (SELECT AVG(marks) FROM Student) AS diff FROM Student ORDER BY id;")[0];
const scalarMultiRowErr = db.executeScript("SELECT (SELECT marks FROM Student) FROM DUAL;")[0];

assertTest("Scalar subqueries work in SELECT expressions & arithmetic without triggering ORA-00937",
  scalarCol.type === 'SELECT' && scalarCol.rows.length === 5 &&
  scalarCol.rows[0].CLASS_AVG === 74.5 &&
  scalarDiff.type === 'SELECT' &&
  scalarDiff.rows[0].DIFF === 15.5 && scalarDiff.rows[3].DIFF === -14.5 && scalarDiff.rows[4].DIFF === null &&
  scalarMultiRowErr.type === 'ERROR' && scalarMultiRowErr.error.code === 'ORA-01427'
);

const cteSimple = db.executeScript(`
  WITH course_avg AS (
    SELECT course_id, ROUND(AVG(marks), 2) AS avg_marks
    FROM Student
    WHERE course_id IS NOT NULL
    GROUP BY course_id
  )
  SELECT * FROM course_avg ORDER BY course_id;
`)[0];

const cteJoin = db.executeScript(`
  WITH course_avg AS (
    SELECT course_id, ROUND(AVG(marks), 2) AS avg_marks
    FROM Student
    WHERE course_id IS NOT NULL
    GROUP BY course_id
  )
  SELECT c.subject, a.avg_marks
  FROM course_avg a
  JOIN Course c ON c.course_id = a.course_id
  WHERE a.avg_marks > 70
  ORDER BY a.avg_marks;
`)[0];

const cteRec = db.executeScript(`
  WITH count_generator (n) AS (
    SELECT 1 FROM dual
    UNION ALL
    SELECT n + 1 FROM count_generator WHERE n < 5
  )
  SELECT n FROM count_generator;
`)[0];

const cteCycleErr = db.executeScript(`
  WITH inf (n) AS (
    SELECT 1 FROM dual
    UNION ALL
    SELECT n + 1 FROM inf
  )
  SELECT n FROM inf;
`)[0];

assertTest("WITH CTEs, CTE JOINs, and recursive WITH CTEs (plus cycle guard ORA-32044) work accurately",
  cteSimple.type === 'SELECT' && cteSimple.rows.length === 3 && cteSimple.rows[0].AVG_MARKS === 79 &&
  cteJoin.type === 'SELECT' && cteJoin.rows.map(r => `${r.SUBJECT}:${r.AVG_MARKS}`).join(',') === 'sci:79,eng:80' &&
  cteRec.type === 'SELECT' && cteRec.rows.map(r => r.N).join(',') === '1,2,3,4,5' &&
  cteCycleErr.type === 'ERROR' && cteCycleErr.error.code === 'ORA-32044'
);

db.executeScript("DROP TABLE Student; DROP TABLE Course;");

// ============================================================================
// SECTION 37: PL/SQL STORED FUNCTIONS (CREATE OR REPLACE FUNCTION, DROP FUNCTION)
// ============================================================================
console.log('\n--- Section 37: PL/SQL Stored Functions ---');

const fnCreateRes = db.executeScript(`
CREATE TABLE Fn_Course (course_id NUMBER PRIMARY KEY, subject VARCHAR2(15), fee NUMBER);
CREATE TABLE Fn_Student (id NUMBER PRIMARY KEY, name VARCHAR2(15), marks NUMBER);
INSERT INTO Fn_Course VALUES (101, 'sci', 4700.98);
INSERT INTO Fn_Course VALUES (102, 'eng', 4800.83);
INSERT INTO Fn_Student VALUES (1, 'Rohan', 90);
INSERT INTO Fn_Student VALUES (2, 'Aman', 60);
INSERT INTO Fn_Student VALUES (3, 'Arjun', NULL);

CREATE OR REPLACE FUNCTION add_tax (p_fee IN NUMBER) 
RETURN NUMBER 
IS
BEGIN
    RETURN ROUND(p_fee * 1.18, 2);
END;

CREATE OR REPLACE FUNCTION check_result (p_marks IN NUMBER) 
RETURN VARCHAR2 
IS
BEGIN
    IF p_marks >= 65 THEN
        RETURN 'Pass';
    ELSE
        RETURN 'Fail';
    END IF;
END;
`);

const fnTaxSelect = db.executeScript("SELECT subject, fee, add_tax(fee) AS taxed FROM Fn_Course ORDER BY course_id;")[0];
const fnNamedArg = db.executeScript("SELECT add_tax(p_fee => 100) AS named_t, add_tax(NULL) AS null_t FROM DUAL;")[0];
const fnResultSelect = db.executeScript("SELECT name, marks, check_result(marks) AS res FROM Fn_Student ORDER BY id;")[0];
const fnWhereSelect = db.executeScript("SELECT name FROM Fn_Student WHERE check_result(marks) = 'Pass';")[0];

assertTest("CREATE OR REPLACE FUNCTION add_tax & check_result work in SELECT, WHERE, named args, and NULL semantics",
  fnCreateRes[7].type === 'DDL' && fnCreateRes[7].message === 'Function created.' &&
  fnCreateRes[8].type === 'DDL' && fnCreateRes[8].message === 'Function created.' &&
  fnTaxSelect.type === 'SELECT' && fnTaxSelect.rows[0].TAXED === 5547.16 && fnTaxSelect.rows[1].TAXED === 5664.98 &&
  fnNamedArg.type === 'SELECT' && fnNamedArg.rows[0].NAMED_T === 118 && fnNamedArg.rows[0].NULL_T === null &&
  fnResultSelect.type === 'SELECT' &&
  fnResultSelect.rows[0].RES === 'Pass' && fnResultSelect.rows[1].RES === 'Fail' && fnResultSelect.rows[2].RES === 'Fail' &&
  fnWhereSelect.type === 'SELECT' && fnWhereSelect.rows.length === 1 && fnWhereSelect.rows[0].NAME === 'Rohan'
);

const fnAdvCreate = db.executeScript(`
CREATE FUNCTION get_pi RETURN NUMBER DETERMINISTIC IS
  c_pi CONSTANT NUMBER := 3.14;
BEGIN
  RETURN c_pi;
END get_pi;
/

CREATE OR REPLACE FUNCTION grade_band (
  p_marks IN NUMBER DEFAULT 0,
  p_bonus IN NUMBER DEFAULT 5
) RETURN VARCHAR2 AS
  v_total NUMBER := 0;
BEGIN
  v_total := p_marks + p_bonus;
  IF v_total >= 90 THEN
    RETURN 'A';
  ELSIF v_total >= 70 THEN
    RETURN 'B';
  ELSE
    RETURN 'C';
  END IF;
END grade_band;
/

CREATE OR REPLACE FUNCTION sum_n (p_n IN NUMBER) RETURN NUMBER IS
  v_sum NUMBER := 0;
BEGIN
  FOR i IN 1..p_n LOOP
    v_sum := v_sum + i;
  END LOOP;
  RETURN v_sum;
END;
/

CREATE OR REPLACE FUNCTION lookup_name (p_id IN NUMBER) RETURN VARCHAR2 IS
  v_name VARCHAR2(30);
BEGIN
  SELECT name INTO v_name FROM Fn_Student WHERE id = p_id;
  RETURN v_name;
EXCEPTION
  WHEN NO_DATA_FOUND THEN
    RETURN 'UNKNOWN';
END;
/
`);

const fnPiCall = db.executeScript("SELECT get_pi AS p1, get_pi() AS p2 FROM DUAL;")[0];
const fnGradeCall = db.executeScript("SELECT grade_band() AS g0, grade_band(86) AS g1, sum_n(5) AS s5, lookup_name(1) AS n1, lookup_name(999) AS n2 FROM DUAL;")[0];
const fnDictObj = db.executeScript("SELECT object_name, object_type FROM user_objects WHERE object_type = 'FUNCTION' ORDER BY object_name;")[0];
const fnDictSrc = db.executeScript("SELECT line, text FROM user_source WHERE name = 'GET_PI' ORDER BY line;")[0];

assertTest("Slash '/' separator, zero-arg calls, DEFAULT params, FOR LOOP, CONSTANT, SELECT INTO + EXCEPTION, and USER_OBJECTS/USER_SOURCE work",
  fnAdvCreate.every(r => r.type === 'DDL') &&
  fnPiCall.rows[0].P1 === 3.14 && fnPiCall.rows[0].P2 === 3.14 &&
  fnGradeCall.rows[0].G0 === 'C' && fnGradeCall.rows[0].G1 === 'A' &&
  fnGradeCall.rows[0].S5 === 15 && fnGradeCall.rows[0].N1 === 'Rohan' && fnGradeCall.rows[0].N2 === 'UNKNOWN' &&
  fnDictObj.rows.length === 6 &&
  fnDictSrc.rows.length >= 4 && fnDictSrc.rows[0].LINE === 1
);

// Strict Oracle compile & runtime error rules
const errEmptyParen = db.executeScript("CREATE FUNCTION bad_fn() RETURN NUMBER IS BEGIN RETURN 1; END;")[0];
const errParamSize = db.executeScript("CREATE FUNCTION bad_sz (x VARCHAR2(10)) RETURN NUMBER IS BEGIN RETURN 1; END;")[0];
const errRetSize = db.executeScript("CREATE FUNCTION bad_rsz (x NUMBER) RETURN VARCHAR2(10) IS BEGIN RETURN 'A'; END;")[0];
const errEndMismatch = db.executeScript("CREATE FUNCTION good_hd RETURN NUMBER IS BEGIN RETURN 1; END wrong_nm;")[0];
const errDupCreate = db.executeScript("CREATE FUNCTION add_tax (x NUMBER) RETURN NUMBER IS BEGIN RETURN x; END;")[0];
const errOutInSql = db.executeScript("CREATE FUNCTION out_fn (x OUT NUMBER) RETURN NUMBER IS BEGIN RETURN 1; END; SELECT out_fn(1) FROM DUAL;");
const errWrongArgs = db.executeScript("SELECT add_tax(1, 2) FROM DUAL;")[0];
const errNoRet = db.executeScript("CREATE FUNCTION no_ret (x NUMBER) RETURN NUMBER IS BEGIN IF x > 10 THEN RETURN 1; END IF; END; SELECT no_ret(5) FROM DUAL;");
const errEqAssign = db.executeScript("CREATE FUNCTION bad_assg (x NUMBER) RETURN NUMBER IS y NUMBER; BEGIN y = x; RETURN y; END;")[0];
const errAssignIn = db.executeScript("CREATE FUNCTION bad_in (x IN NUMBER) RETURN NUMBER IS BEGIN x := 5; RETURN x; END; SELECT bad_in(1) FROM DUAL;");

assertTest("Strict Oracle PLS/ORA compile and runtime errors match real Oracle rules",
  errEmptyParen.type === 'ERROR' && errEmptyParen.error.code === 'PLS-00103' &&
  errParamSize.type === 'ERROR' && errParamSize.error.code === 'PLS-00103' &&
  errRetSize.type === 'ERROR' && errRetSize.error.code === 'PLS-00103' &&
  errEndMismatch.type === 'ERROR' && errEndMismatch.error.code === 'PLS-00113' &&
  errDupCreate.type === 'ERROR' && errDupCreate.error.code === 'ORA-00955' &&
  errOutInSql[0].type === 'DDL' && errOutInSql[1].type === 'ERROR' && errOutInSql[1].error.code === 'ORA-06572' &&
  errWrongArgs.type === 'ERROR' && errWrongArgs.error.code === 'ORA-06553' &&
  errNoRet[0].type === 'DDL' && errNoRet[1].type === 'ERROR' && errNoRet[1].error.code === 'ORA-06503' &&
  errEqAssign.type === 'ERROR' && errEqAssign.error.code === 'PLS-00103' &&
  errAssignIn[0].type === 'DDL' && errAssignIn[1].type === 'ERROR' && errAssignIn[1].error.code === 'PLS-00363'
);

const dropFns = db.executeScript(`
  DROP FUNCTION add_tax;
  DROP FUNCTION check_result;
  DROP FUNCTION get_pi;
  DROP FUNCTION grade_band;
  DROP FUNCTION sum_n;
  DROP FUNCTION lookup_name;
  DROP FUNCTION out_fn;
  DROP FUNCTION no_ret;
  DROP FUNCTION bad_in;
`);
const dropMissingFn = db.executeScript("DROP FUNCTION does_not_exist;")[0];
const callDroppedFn = db.executeScript("SELECT add_tax(100) FROM DUAL;")[0];

assertTest("DROP FUNCTION removes functions cleanly and errors with ORA-04043 / ORA-00904 after drop",
  dropFns.every(r => r.type === 'DDL' && r.message === 'Function dropped.') &&
  dropMissingFn.type === 'ERROR' && dropMissingFn.error.code === 'ORA-04043' &&
  callDroppedFn.type === 'ERROR' && callDroppedFn.error.code === 'ORA-00904'
);

const recFnRes = db.executeScript(`
CREATE OR REPLACE FUNCTION factorial (p_n IN NUMBER) RETURN NUMBER IS
BEGIN
  IF p_n <= 1 THEN
    RETURN 1;
  ELSE
    RETURN p_n * factorial(p_n - 1);
  END IF;
END;
/

CREATE OR REPLACE FUNCTION fib (p_n IN NUMBER) RETURN NUMBER IS
BEGIN
  IF p_n <= 1 THEN
    RETURN p_n;
  END IF;
  RETURN fib(p_n - 1) + fib(p_n - 2);
END;
/

CREATE OR REPLACE FUNCTION inf_rec (p_n IN NUMBER) RETURN NUMBER IS
BEGIN
  RETURN inf_rec(p_n + 1);
END;
/

SELECT factorial(5) AS f5, factorial(0) AS f0, fib(7) AS fib7 FROM DUAL;
SELECT inf_rec(1) FROM DUAL;
DROP FUNCTION factorial;
DROP FUNCTION fib;
DROP FUNCTION inf_rec;
`);

assertTest("Recursive PL/SQL functions (factorial, fibonacci) work with depth limit guard ORA-00036",
  recFnRes[0].type === 'DDL' && recFnRes[1].type === 'DDL' && recFnRes[2].type === 'DDL' &&
  recFnRes[3].type === 'SELECT' &&
  recFnRes[3].rows[0].F5 === 120 && recFnRes[3].rows[0].F0 === 1 && recFnRes[3].rows[0].FIB7 === 13 &&
  recFnRes[4].type === 'ERROR' && recFnRes[4].error.code === 'ORA-00036'
);

const missingCommaCase = db.executeScript("SELECT name, marks CASE WHEN marks >=65 THEN 'PASS' ELSE 'Fail' END AS result FROM Fn_Student;")[0];
const validCommaCase = db.executeScript("SELECT name, marks, CASE WHEN marks >=65 THEN 'PASS' ELSE 'Fail' END AS result FROM Fn_Student ORDER BY id;")[0];
const simpleCaseOk = db.executeScript("SELECT name, CASE marks WHEN 90 THEN 'Top' ELSE 'Other' END AS tag FROM Fn_Student ORDER BY id;")[0];
assertTest("Missing comma before CASE throws ORA-00923 while comma-separated searched & simple CASE succeed",
  missingCommaCase.type === 'ERROR' && missingCommaCase.error.code === 'ORA-00923' &&
  validCommaCase.type === 'SELECT' && validCommaCase.rows[0].RESULT === 'PASS' && validCommaCase.rows[1].RESULT === 'Fail' &&
  simpleCaseOk.type === 'SELECT' && simpleCaseOk.rows[0].TAG === 'Top' && simpleCaseOk.rows[1].TAG === 'Other'
);

db.executeScript("DROP TABLE Fn_Student; DROP TABLE Fn_Course;");


console.log('==============================================');
console.log(`  Tests Passed: ${passedCount} / ${totalCount}`);
console.log('==============================================');

if (passedCount === totalCount) {
  console.log('>>> ALL VERIFICATION TESTS PASSED SUCCESSFULLY! <<<');
} else {
  console.error('>>> SOME TESTS FAILED! <<<');
  process.exit(1);
}