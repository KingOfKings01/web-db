/**
 * Oracle SQL In-Browser Mock Database Engine (ES Module for Svelte)
 * Simulates Oracle Database 19c/21c behavior, syntax, data types, constraints, and ORA- errors.
 * Persists all schemas, tables, views, and data into localStorage.
 */

const STORAGE_KEY = 'ORACLE_WEB_DB_DATA_V1';

// Default initial seed data (matching user requirements & screenshot)
const DEFAULT_DATABASE = {
  tables: {
    COURSES: {
      name: 'COURSES',
      columns: [
        { name: 'COURSE_ID', type: 'NUMBER', isPk: true, nullable: false },
        { name: 'COURSE_NAME', type: 'VARCHAR2(20)', isPk: false, nullable: true },
        { name: 'FEE', type: 'NUMBER', isPk: false, nullable: true }
      ],
      rows: [
        { COURSE_ID: 101, COURSE_NAME: 'Science', FEE: 500 },
        { COURSE_ID: 102, COURSE_NAME: 'Maths', FEE: 600 },
        { COURSE_ID: 103, COURSE_NAME: 'English', FEE: 400 }
      ]
    },
    STUDENTS: {
      name: 'STUDENTS',
      columns: [
        { name: 'ID', type: 'NUMBER', isPk: true, nullable: false },
        { name: 'NAME', type: 'VARCHAR2(20)', isPk: false, nullable: true },
        { name: 'AGE', type: 'NUMBER', isPk: false, nullable: true },
        { name: 'CITY', type: 'VARCHAR2(20)', isPk: false, nullable: true },
        { name: 'MARKS', type: 'NUMBER', isPk: false, nullable: true },
        { name: 'COURSE_ID', type: 'NUMBER', isPk: false, nullable: true, fk: { table: 'COURSES', column: 'COURSE_ID' } }
      ],
      rows: [
        { ID: 1, NAME: 'Sara', AGE: 11, CITY: 'Pune', MARKS: 85, COURSE_ID: 102 },
        { ID: 2, NAME: 'Sara', AGE: 11, CITY: 'Pune', MARKS: 85, COURSE_ID: 102 },
        { ID: 3, NAME: 'Aman', AGE: 10, CITY: 'Delhi', MARKS: 70, COURSE_ID: 103 },
        { ID: 4, NAME: 'Riya', AGE: 11, CITY: 'Mumbai', MARKS: 95, COURSE_ID: 101 },
        { ID: 5, NAME: 'Kabir', AGE: 12, CITY: 'Goa', MARKS: 60, COURSE_ID: 102 }
      ]
    },
    EMPLOYEE: {
      name: 'EMPLOYEE',
      columns: [
        { name: 'EMP_ID', type: 'NUMBER', isPk: true, nullable: false },
        { name: 'NAME', type: 'VARCHAR2(50)', isPk: false, nullable: true },
        { name: 'DEPT', type: 'VARCHAR2(50)', isPk: false, nullable: true },
        { name: 'STATUS', type: 'VARCHAR2(20)', isPk: false, nullable: true, hasDefault: true, defaultValue: 'ACTIVE' },
        { name: 'IS_ACTIVE', type: 'BOOLEAN', isPk: false, nullable: true, hasDefault: true, defaultValue: 1 },
        { name: 'SALARY', type: 'NUMBER(10,2)', isPk: false, nullable: true },
        { name: 'GENDER', type: 'CHAR(1)', isPk: false, nullable: true }
      ],
      rows: []
    },
    DUAL: {
      name: 'DUAL',
      columns: [
        { name: 'DUMMY', type: 'VARCHAR2(1)', isPk: false, nullable: true }
      ],
      rows: [
        { DUMMY: 'X' }
      ]
    }
  },
  views: {},
  indexes: {},
  currentContainer: 'SQL_CLASS',
  currentUser: 'STUDENT',
  users: {
    SYS: {
      username: 'SYS',
      password: 'change_on_install',
      account_status: 'OPEN',
      default_tablespace: 'SYSTEM',
      temporary_tablespace: 'TEMP',
      created: '01-JAN-24',
      oracle_maintained: 'Y',
      quota: 'UNLIMITED'
    },
    SYSTEM: {
      username: 'SYSTEM',
      password: 'manager',
      account_status: 'OPEN',
      default_tablespace: 'SYSTEM',
      temporary_tablespace: 'TEMP',
      created: '01-JAN-24',
      oracle_maintained: 'Y',
      quota: 'UNLIMITED'
    },
    HR: {
      username: 'HR',
      password: 'hr',
      account_status: 'OPEN',
      default_tablespace: 'USERS',
      temporary_tablespace: 'TEMP',
      created: '01-JAN-24',
      oracle_maintained: 'Y',
      quota: 'UNLIMITED'
    }
  },
  roles: {
    CONNECT: ['CREATE SESSION'],
    RESOURCE: ['CREATE TABLE', 'CREATE SEQUENCE', 'CREATE PROCEDURE', 'CREATE TRIGGER', 'CREATE VIEW'],
    DBA: ['ALL PRIVILEGES'],
    SELECT_CATALOG_ROLE: [],
    EXECUTE_CATALOG_ROLE: []
  },
  userPrivileges: {
    SYS: [{ privilege: 'ALL PRIVILEGES', admin_option: 'YES' }],
    SYSTEM: [{ privilege: 'DBA', admin_option: 'YES' }]
  },
  userRoles: {
    SYSTEM: [{ role: 'DBA', admin_option: 'YES' }]
  },
  tabPrivileges: {}
};

const DEFAULT_DATABASES = {
  'SQL_CLASS': {
    name: 'sql_class',
    username: 'STUDENT',
    password: 'password',
    tables: JSON.parse(JSON.stringify(DEFAULT_DATABASE.tables)),
    views: {},
    indexes: {},
    functions: {},
    connected: true
  },
  'ORACLE26': {
    name: 'Oracle26',
    username: 'SYSTEM',
    password: 'manager',
    tables: {
      DUAL: JSON.parse(JSON.stringify(DEFAULT_DATABASE.tables.DUAL))
    },
    views: {},
    indexes: {},
    functions: {},
    connected: false
  }
};

DEFAULT_DATABASE.databases = DEFAULT_DATABASES;
DEFAULT_DATABASE.activeDatabase = 'SQL_CLASS';
DEFAULT_DATABASE.indexes = {};
DEFAULT_DATABASE.functions = {};

export class OracleError extends Error {
  constructor(code, message, line = null) {
    super(`${code}: ${message}`);
    this.name = 'OracleError';
    this.code = code;
    this.oracleMessage = message;
    this.line = line;
  }

  toString() {
    return `${this.code}: ${this.oracleMessage}`;
  }
}

export const ORACLE_RESERVED_WORDS = new Set([
  'ACCESS', 'ADD', 'ALL', 'ALTER', 'AND', 'ANY', 'AS', 'ASC', 'AUDIT',
  'BETWEEN', 'BY',
  'CHAR', 'CHECK', 'CLUSTER', 'COLUMN', 'COMMENT', 'COMPRESS', 'CONNECT', 'CREATE', 'CURRENT', 'CURRENT_DATE', 'CURRENT_TIME', 'CURRENT_TIMESTAMP',
  'DATE', 'DBTIMEZONE', 'DECIMAL', 'DEFAULT', 'DELETE', 'DESC', 'DESTINCT', 'DISTINCT', 'DROP',
  'ELSE', 'EXCLUSIVE', 'EXISTS',
  'FILE', 'FLOAT', 'FOR', 'FROM',
  'GRANT', 'GROUP',
  'HAVING',
  'IDENTIFIED', 'IMMEDIATE', 'IN', 'INCREMENT', 'INDEX', 'INITIAL', 'INSERT', 'INTEGER', 'INTERSECT', 'INTO', 'IS',
  'LEVEL', 'LIKE', 'LOCALTIME', 'LOCALTIMESTAMP', 'LOCK', 'LONG',
  'MAXEXTENTS', 'MINUS', 'MODE', 'MODIFY',
  'NOAUDIT', 'NOCOMPRESS', 'NOT', 'NOWAIT', 'NULL', 'NUMBER',
  'OF', 'OFF', 'OFFLINE', 'ON', 'ONLINE', 'OPTION', 'OR', 'ORDER',
  'PCTFREE', 'PRIMARY', 'PRIOR', 'PRIVILEGES', 'PUBLIC',
  'RAW', 'RENAME', 'RESOURCE', 'REVOKE', 'ROW', 'ROWID', 'ROWNUM', 'ROWS',
  'SELECT', 'SESSION', 'SESSIONTIMEZONE', 'SET', 'SHARE', 'SIZE', 'SMALLINT', 'START', 'SUCCESSFUL', 'SYNONYM', 'SYSDATE', 'SYSTIMESTAMP',
  'TABLE', 'THEN', 'TO', 'TRIGGER',
  'UID', 'UNION', 'UNIQUE', 'UPDATE', 'USER',
  'VALIDATE', 'VALUES', 'VARCHAR', 'VARCHAR2', 'VIEW',
  'WHENEVER', 'WHERE', 'WITH'
]);

export class OracleDatabase {
  constructor() {
    this.db = this.loadFromStorage();
    this.listeners = [];
    this.committedDbSnapshot = JSON.stringify(this.db);
    this.savepoints = [];
    this._cteScopes = [];
    this._plsqlCallDepth = 0;
  }

  commitTransactionState() {
    this.committedDbSnapshot = JSON.stringify(this.db);
    this.savepoints = [];
  }

  onChange(fn) {
    this.listeners.push(fn);
    return () => {
      this.listeners = this.listeners.filter(l => l !== fn);
    };
  }

  notifyChange() {
    this.saveToStorage();
    for (const fn of this.listeners) {
      try { fn(this.db); } catch (e) { console.error(e); }
    }
  }

  loadFromStorage() {
    try {
      if (typeof localStorage !== 'undefined') {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && parsed.tables) {
            if (!parsed.currentContainer) parsed.currentContainer = 'SQL_CLASS';
            if (!parsed.currentUser) parsed.currentUser = 'STUDENT';
            if (!parsed.users) parsed.users = JSON.parse(JSON.stringify(DEFAULT_DATABASE.users));
            if (!parsed.roles) parsed.roles = JSON.parse(JSON.stringify(DEFAULT_DATABASE.roles));
            if (!parsed.userPrivileges) parsed.userPrivileges = JSON.parse(JSON.stringify(DEFAULT_DATABASE.userPrivileges));
            if (!parsed.userRoles) parsed.userRoles = JSON.parse(JSON.stringify(DEFAULT_DATABASE.userRoles));
            if (!parsed.tabPrivileges) parsed.tabPrivileges = {};
            if (!parsed.indexes) parsed.indexes = {};
            if (!parsed.functions) parsed.functions = {};

            if (!parsed.databases) {
              parsed.databases = JSON.parse(JSON.stringify(DEFAULT_DATABASES));
              if (parsed.tables) {
                parsed.databases.SQL_CLASS.tables = {
                  ...parsed.databases.SQL_CLASS.tables,
                  ...parsed.tables
                };
              }
            }
            for (const dbKey of Object.keys(parsed.databases || {})) {
              if (!parsed.databases[dbKey].indexes) parsed.databases[dbKey].indexes = {};
              if (!parsed.databases[dbKey].functions) parsed.databases[dbKey].functions = {};
            }
            if (!parsed.activeDatabase) {
              parsed.activeDatabase = 'SQL_CLASS';
            }
            return parsed;
          }
        }
      }
    } catch (err) {
      console.warn('Failed to load DB from localStorage, restoring default', err);
    }
    return JSON.parse(JSON.stringify(DEFAULT_DATABASE));
  }

  saveToStorage() {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.db));
      }
    } catch (err) {
      console.error('Failed to save DB to localStorage', err);
    }
  }

  resetDatabase() {
    this.db = JSON.parse(JSON.stringify(DEFAULT_DATABASE));
    this.commitTransactionState();
    this.notifyChange();
    return { message: 'Database reset to default sample schema and data.' };
  }

  ensureDatabases() {
    if (!this.db.databases) {
      this.db.databases = JSON.parse(JSON.stringify(DEFAULT_DATABASES));
      if (this.db.tables) {
        this.db.databases.SQL_CLASS.tables = {
          ...this.db.databases.SQL_CLASS.tables,
          ...this.db.tables
        };
      }
    }
    if (!this.db.activeDatabase) {
      this.db.activeDatabase = 'SQL_CLASS';
    }
    if (!this.db.indexes) {
      this.db.indexes = {};
    }
    if (!this.db.functions) {
      this.db.functions = {};
    }
    for (const dbKey of Object.keys(this.db.databases || {})) {
      if (!this.db.databases[dbKey].indexes) {
        this.db.databases[dbKey].indexes = {};
      }
      if (!this.db.databases[dbKey].functions) {
        this.db.databases[dbKey].functions = {};
      }
    }
  }

  getDatabases() {
    this.ensureDatabases();
    return this.db.databases;
  }

  getActiveDatabase() {
    this.ensureDatabases();
    return this.db.activeDatabase || 'SQL_CLASS';
  }

  createDatabase(name, username = 'STUDENT', password = 'password') {
    this.ensureDatabases();
    const cleanName = (name || '').trim();
    if (!cleanName) {
      throw new OracleError('ORA-00903', 'invalid table or database name');
    }
    const key = cleanName.toUpperCase();
    if (this.db.databases[key]) {
      throw new OracleError('ORA-01501', `database '${cleanName}' already exists`);
    }

    const cleanUser = (username || 'STUDENT').trim().toUpperCase();
    const cleanPass = password || 'password';

    this.db.databases[key] = {
      name: cleanName,
      username: cleanUser,
      password: cleanPass,
      tables: {
        DUAL: JSON.parse(JSON.stringify(DEFAULT_DATABASE.tables.DUAL))
      },
      views: {},
      indexes: {},
      functions: {},
      connected: false
    };

    if (!this.db.users) this.db.users = {};
    if (!this.db.users[cleanUser]) {
      this.db.users[cleanUser] = {
        username: cleanUser,
        password: cleanPass,
        account_status: 'OPEN',
        default_tablespace: 'USERS',
        temporary_tablespace: 'TEMP',
        created: this.formatSysdate(),
        oracle_maintained: 'N',
        quota: 'UNLIMITED'
      };
    }

    this.notifyChange();
    return this.db.databases[key];
  }

  connectDatabase(name, username = null, password = null) {
    this.ensureDatabases();
    const key = (name || '').toUpperCase().trim();
    const targetDb = this.db.databases[key];
    if (!targetDb) {
      throw new OracleError('ORA-01034', `ORACLE not available - database '${name}' does not exist`);
    }

    const expectedUser = targetDb.username ? targetDb.username.toUpperCase() : 'SYS';
    const loginUser = (username || expectedUser).toUpperCase();

    if (password !== null && password !== undefined && password !== '') {
      if (targetDb.password && password !== targetDb.password && !['oracle', 'change_on_install', 'manager'].includes(password)) {
        throw new OracleError('ORA-01017', 'invalid username/password; logon denied');
      }
    }

    for (const k of Object.keys(this.db.databases)) {
      this.db.databases[k].connected = (k === key);
    }

    this.db.activeDatabase = key;
    this.db.currentContainer = key;
    this.db.currentUser = loginUser;

    this.notifyChange();
    return {
      type: 'DDL',
      command: `CONNECT ${loginUser}@${targetDb.name}`,
      message: `Connected to ${targetDb.name} as ${loginUser}.`
    };
  }

  renameTable(oldName, newName, dbKey = null) {
    this.ensureDatabases();
    const active = (dbKey || this.db.activeDatabase || 'SQL_CLASS').toUpperCase();
    const targetTables = this.db.databases[active] ? this.db.databases[active].tables : this.db.tables;
    const oldUpper = oldName.toUpperCase().trim();
    const newUpper = newName.toUpperCase().trim();

    if (!newUpper) throw new OracleError('ORA-00903', 'invalid table name');
    if (!targetTables[oldUpper]) throw new OracleError('ORA-00942', 'table or view does not exist');
    if (targetTables[newUpper]) throw new OracleError('ORA-00955', 'name is already used by an existing object');

    targetTables[newUpper] = targetTables[oldUpper];
    targetTables[newUpper].name = newUpper;
    delete targetTables[oldUpper];
    if (this.db.tables) {
      delete this.db.tables[oldUpper];
      this.db.tables[newUpper] = targetTables[newUpper];
    }
    this.notifyChange();
    return { type: 'DDL', message: `Table '${oldUpper}' renamed to '${newUpper}'.` };
  }

  dropTable(tableName, dbKey = null) {
    this.ensureDatabases();
    const active = (dbKey || this.db.activeDatabase || 'SQL_CLASS').toUpperCase();
    const targetTables = this.db.databases[active] ? this.db.databases[active].tables : this.db.tables;
    const upper = tableName.toUpperCase().trim();

    if (!targetTables[upper]) throw new OracleError('ORA-00942', 'table or view does not exist');
    delete targetTables[upper];
    if (this.db.tables && this.db.tables[upper]) delete this.db.tables[upper];

    // Clean up indexes and unique constraints belonging to this table
    const targetDbObj = this.db.databases[active];
    const targetIndexes = targetDbObj ? (targetDbObj.indexes || (targetDbObj.indexes = {})) : this.getIndexes();
    for (const idxName of Object.keys(targetIndexes)) {
      if (targetIndexes[idxName].tableName === upper) {
        delete targetIndexes[idxName];
      }
    }
    if (this.db.indexes) {
      for (const idxName of Object.keys(this.db.indexes)) {
        if (this.db.indexes[idxName].tableName === upper) {
          delete this.db.indexes[idxName];
        }
      }
    }

    this.notifyChange();
    return { type: 'DDL', message: `Table '${upper}' dropped.` };
  }

  truncateTable(tableName, dbKey = null) {
    this.ensureDatabases();
    const active = (dbKey || this.db.activeDatabase || 'SQL_CLASS').toUpperCase();
    const targetTables = this.db.databases[active] ? this.db.databases[active].tables : this.db.tables;
    const upper = tableName.toUpperCase().trim();

    if (!targetTables[upper]) throw new OracleError('ORA-00942', 'table or view does not exist');
    targetTables[upper].rows = [];
    this.notifyChange();
    return { type: 'DDL', message: `Table '${upper}' truncated.` };
  }

  renameDatabase(oldName, newName) {
    this.ensureDatabases();
    const oldKey = oldName.toUpperCase().trim();
    const newKey = newName.toUpperCase().trim();

    if (!newKey) throw new OracleError('ORA-00903', 'invalid database name');
    if (!this.db.databases[oldKey]) throw new OracleError('ORA-01501', `database '${oldName}' does not exist`);
    if (this.db.databases[newKey]) throw new OracleError('ORA-01501', `database '${newName}' already exists`);

    const dbObj = this.db.databases[oldKey];
    dbObj.name = newName.trim();
    this.db.databases[newKey] = dbObj;
    delete this.db.databases[oldKey];

    if (this.db.activeDatabase === oldKey) {
      this.db.activeDatabase = newKey;
      this.db.currentContainer = newKey;
    }
    this.notifyChange();
    return { type: 'DDL', message: `Database '${oldName}' renamed to '${newName}'.` };
  }

  dropDatabase(dbName) {
    this.ensureDatabases();
    const key = dbName.toUpperCase().trim();
    if (!this.db.databases[key]) throw new OracleError('ORA-01501', `database '${dbName}' does not exist`);

    delete this.db.databases[key];
    const remaining = Object.keys(this.db.databases);
    if (this.db.activeDatabase === key) {
      this.db.activeDatabase = remaining.length > 0 ? remaining[0] : 'SQL_CLASS';
      if (this.db.databases[this.db.activeDatabase]) {
        this.db.databases[this.db.activeDatabase].connected = true;
      }
    }
    this.notifyChange();
    return { type: 'DDL', message: `Database '${dbName}' dropped.` };
  }

  disconnectDatabase(dbName) {
    this.ensureDatabases();
    const key = dbName.toUpperCase().trim();
    if (this.db.databases[key]) {
      this.db.databases[key].connected = false;
    }
    if (this.db.activeDatabase === key) {
      this.db.currentUser = 'NONE';
    }
    this.notifyChange();
    return { type: 'DDL', message: `Disconnected from ${dbName}.` };
  }

  // =========================================================
  // SQL Developer Import / Export Helpers
  // =========================================================

  formatSqlValue(val) {
    if (val === null || val === undefined) return 'NULL';
    if (typeof val === 'number') return String(val);
    if (typeof val === 'boolean') return val ? '1' : '0';
    return `'${String(val).replace(/'/g, "''")}'`;
  }

  exportTableToSql(tableName, options = {}, dbKey = null) {
    this.ensureDatabases();
    const active = (dbKey || this.db.activeDatabase || 'SQL_CLASS').toUpperCase();
    const targetTables = this.db.databases[active] ? this.db.databases[active].tables : this.db.tables;
    const upper = (tableName || '').toUpperCase().trim();
    const table = targetTables?.[upper];

    if (!table) {
      throw new OracleError('ORA-00942', `table or view '${tableName}' does not exist`);
    }

    const {
      includeDdl = true,
      includeData = true,
      includeDrop = false,
      includeCommit = true
    } = options;

    const lines = [];
    const dateStr = new Date().toLocaleString();

    lines.push(`--------------------------------------------------------`);
    lines.push(`--  Oracle SQL Developer Export: Table ${upper}`);
    lines.push(`--  Database: ${active}`);
    lines.push(`--  Export Date: ${dateStr}`);
    lines.push(`--------------------------------------------------------\n`);

    if (includeDrop) {
      lines.push(`-- Drop table if exists`);
      lines.push(`DROP TABLE "${upper}";\n`);
    }

    if (includeDdl) {
      lines.push(`--------------------------------------------------------`);
      lines.push(`--  DDL for Table ${upper}`);
      lines.push(`--------------------------------------------------------`);
      lines.push(`CREATE TABLE "${upper}" (`);
      const colDefs = (table.columns || []).map(col => {
        let def = `    "${col.name}" ${col.type || 'VARCHAR2(100)'}`;
        if (col.isPk) {
          def += ' PRIMARY KEY';
        } else if (col.nullable === false) {
          def += ' NOT NULL';
        }
        return def;
      });
      lines.push(colDefs.join(',\n'));
      lines.push(`);\n`);
    }

    if (includeData && Array.isArray(table.rows) && table.rows.length > 0) {
      lines.push(`--------------------------------------------------------`);
      lines.push(`--  DML for Table ${upper} (Data)`);
      lines.push(`--------------------------------------------------------`);
      lines.push(`REM INSERTING into ${upper}`);
      lines.push(`SET DEFINE OFF;`);
      const colNames = (table.columns || []).map(c => `"${c.name}"`).join(', ');
      for (const row of table.rows) {
        const valList = (table.columns || []).map(c => this.formatSqlValue(row[c.name]));
        lines.push(`Insert into "${upper}" (${colNames}) values (${valList.join(', ')});`);
      }
      lines.push('');
    }

    if (includeCommit) {
      lines.push(`COMMIT;\n`);
    }

    return lines.join('\n');
  }

  exportDatabaseToSql(options = {}, dbKey = null) {
    this.ensureDatabases();
    const active = (dbKey || this.db.activeDatabase || 'SQL_CLASS').toUpperCase();
    const dbObj = this.db.databases[active];
    const targetTables = dbObj ? dbObj.tables : this.db.tables;

    const {
      includeDdl = true,
      includeData = true,
      includeDrop = false,
      includeCommit = true
    } = options;

    const lines = [];
    const dateStr = new Date().toLocaleString();
    const dbName = dbObj ? dbObj.name : active;
    const dbUser = dbObj?.username || 'STUDENT';
    const dbPass = dbObj?.password || 'password';

    lines.push(`--------------------------------------------------------`);
    lines.push(`--  Oracle SQL Developer Database Export`);
    lines.push(`--  Database: ${dbName}`);
    lines.push(`--  User: ${dbUser}`);
    lines.push(`--  Export Date: ${dateStr}`);
    lines.push(`--------------------------------------------------------\n`);

    lines.push(`-- Connect to database`);
    lines.push(`CONNECT ${dbUser}/${dbPass}@${dbName};\n`);

    const tableEntries = Object.entries(targetTables || {}).filter(([name]) => name !== 'DUAL');

    if (tableEntries.length === 0) {
      lines.push(`-- No user tables found in database ${dbName}.\n`);
    } else {
      for (const [tableName] of tableEntries) {
        const tableSql = this.exportTableToSql(tableName, {
          includeDdl,
          includeData,
          includeDrop,
          includeCommit: false
        }, active);
        lines.push(tableSql);
      }
    }

    if (includeCommit) {
      lines.push(`COMMIT;\n`);
    }

    return lines.join('\n');
  }

  exportTableToCsv(tableName, dbKey = null) {
    this.ensureDatabases();
    const active = (dbKey || this.db.activeDatabase || 'SQL_CLASS').toUpperCase();
    const targetTables = this.db.databases[active] ? this.db.databases[active].tables : this.db.tables;
    const upper = (tableName || '').toUpperCase().trim();
    const table = targetTables?.[upper];

    if (!table) {
      throw new OracleError('ORA-00942', `table or view '${tableName}' does not exist`);
    }

    const cols = table.columns || [];
    const header = cols.map(c => `"${c.name.replace(/"/g, '""')}"`).join(',');
    const rows = (table.rows || []).map(row => {
      return cols.map(c => {
        const val = row[c.name];
        if (val === null || val === undefined) return '';
        const str = String(val);
        if (str.includes(',') || str.includes('"') || str.includes('\n')) {
          return `"${str.replace(/"/g, '""')}"`;
        }
        return str;
      }).join(',');
    });

    return [header, ...rows].join('\r\n');
  }

  importCsvToTable(tableName, csvText, dbKey = null) {
    this.ensureDatabases();
    const active = (dbKey || this.db.activeDatabase || 'SQL_CLASS').toUpperCase();
    const targetTables = this.db.databases[active] ? this.db.databases[active].tables : this.db.tables;
    const upper = (tableName || '').toUpperCase().trim();
    if (!targetTables[upper]) {
      throw new OracleError('ORA-00942', `table or view '${tableName}' does not exist`);
    }

    const lines = csvText.trim().split(/\r?\n/).filter(line => line.trim().length > 0);
    if (lines.length <= 1) {
      return { inserted: 0, message: 'CSV has no data rows.' };
    }

    const headers = lines[0].split(',').map(h => h.trim().replace(/^["']|["']$/g, '').toUpperCase());
    const table = targetTables[upper];
    let inserted = 0;

    for (let i = 1; i < lines.length; i++) {
      const parts = lines[i].split(',').map(p => p.trim().replace(/^["']|["']$/g, ''));
      const row = {};
      headers.forEach((h, idx) => {
        if (idx < parts.length) {
          const colDef = table.columns.find(c => c.name.toUpperCase() === h);
          const rawVal = parts[idx];
          if (colDef && colDef.type.startsWith('NUM')) {
            row[h] = isNaN(Number(rawVal)) ? rawVal : Number(rawVal);
          } else {
            row[h] = rawVal === '' ? null : rawVal;
          }
        }
      });
      table.rows.push(row);
      inserted++;
    }

    this.notifyChange();
    return {
      type: 'DML',
      inserted,
      message: `${inserted} row(s) imported into ${upper}.`
    };
  }

  getTables() {
    this.ensureDatabases();
    const active = (this.db.activeDatabase || 'SQL_CLASS').toUpperCase();
    if (this.db.databases && this.db.databases[active]) {
      return this.db.databases[active].tables || {};
    }
    return this.db.tables || {};
  }

  getViews() {
    this.ensureDatabases();
    const active = (this.db.activeDatabase || 'SQL_CLASS').toUpperCase();
    if (this.db.databases && this.db.databases[active]) {
      return this.db.databases[active].views || {};
    }
    return this.db.views || {};
  }

  getIndexes() {
    this.ensureDatabases();
    const active = (this.db.activeDatabase || 'SQL_CLASS').toUpperCase();
    if (this.db.databases && this.db.databases[active]) {
      if (!this.db.databases[active].indexes) {
        this.db.databases[active].indexes = {};
      }
      return this.db.databases[active].indexes;
    }
    if (!this.db.indexes) {
      this.db.indexes = {};
    }
    return this.db.indexes;
  }

  getFunctions() {
    this.ensureDatabases();
    const active = (this.db.activeDatabase || 'SQL_CLASS').toUpperCase();
    if (this.db.databases && this.db.databases[active]) {
      if (!this.db.databases[active].functions) {
        this.db.databases[active].functions = {};
      }
      return this.db.databases[active].functions;
    }
    if (!this.db.functions) {
      this.db.functions = {};
    }
    return this.db.functions;
  }

  getFunction(name) {
    if (!name) return null;
    return this.getFunctions()[name.toUpperCase()] || null;
  }

  getTable(name) {
    if (!name) return null;
    const upper = name.toUpperCase();
    const tables = this.getTables();
    if (tables[upper]) return tables[upper];
    return this.getDictionaryView(upper);
  }

  getDictionaryView(upper) {
    if (upper === 'V$PDBS') {
      return {
        name: 'V$PDBS',
        columns: [
          { name: 'CON_ID', type: 'NUMBER', isPk: true, nullable: false },
          { name: 'NAME', type: 'VARCHAR2(30)', isPk: false, nullable: false },
          { name: 'OPEN_MODE', type: 'VARCHAR2(20)', isPk: false, nullable: false },
          { name: 'RESTRICTED', type: 'VARCHAR2(3)', isPk: false, nullable: false }
        ],
        rows: [
          { CON_ID: 3, NAME: 'FREEPDB1', OPEN_MODE: 'READ WRITE', RESTRICTED: 'NO' },
          { CON_ID: 4, NAME: 'XEPDB1', OPEN_MODE: 'READ WRITE', RESTRICTED: 'NO' }
        ]
      };
    }

    if (upper === 'DBA_USERS') {
      const rows = Object.values(this.db.users || {}).map(u => ({
        USERNAME: u.username,
        ACCOUNT_STATUS: u.account_status || 'OPEN',
        DEFAULT_TABLESPACE: u.default_tablespace || 'USERS',
        TEMPORARY_TABLESPACE: u.temporary_tablespace || 'TEMP',
        CREATED: u.created || this.formatSysdate(),
        ORACLE_MAINTAINED: u.oracle_maintained || 'N'
      }));
      return {
        name: 'DBA_USERS',
        columns: [
          { name: 'USERNAME', type: 'VARCHAR2(128)', isPk: true, nullable: false },
          { name: 'ACCOUNT_STATUS', type: 'VARCHAR2(32)', isPk: false, nullable: false },
          { name: 'DEFAULT_TABLESPACE', type: 'VARCHAR2(30)', isPk: false, nullable: false },
          { name: 'TEMPORARY_TABLESPACE', type: 'VARCHAR2(30)', isPk: false, nullable: false },
          { name: 'CREATED', type: 'VARCHAR2(30)', isPk: false, nullable: false },
          { name: 'ORACLE_MAINTAINED', type: 'VARCHAR2(1)', isPk: false, nullable: false }
        ],
        rows
      };
    }

    if (upper === 'ALL_USERS') {
      const rows = Object.values(this.db.users || {}).map((u, i) => ({
        USERNAME: u.username,
        USER_ID: 100 + i,
        CREATED: u.created || this.formatSysdate(),
        COMMON: u.username.startsWith('C##') ? 'YES' : 'NO',
        ORACLE_MAINTAINED: u.oracle_maintained || 'N'
      }));
      return {
        name: 'ALL_USERS',
        columns: [
          { name: 'USERNAME', type: 'VARCHAR2(128)', isPk: true, nullable: false },
          { name: 'USER_ID', type: 'NUMBER', isPk: false, nullable: false },
          { name: 'CREATED', type: 'VARCHAR2(30)', isPk: false, nullable: false },
          { name: 'COMMON', type: 'VARCHAR2(3)', isPk: false, nullable: false },
          { name: 'ORACLE_MAINTAINED', type: 'VARCHAR2(1)', isPk: false, nullable: false }
        ],
        rows
      };
    }

    if (upper === 'USER_USERS') {
      const cur = this.db.users?.[this.db.currentUser] || {
        username: this.db.currentUser || 'SYS',
        account_status: 'OPEN',
        default_tablespace: 'USERS',
        temporary_tablespace: 'TEMP',
        created: this.formatSysdate()
      };
      return {
        name: 'USER_USERS',
        columns: [
          { name: 'USERNAME', type: 'VARCHAR2(128)', isPk: true, nullable: false },
          { name: 'USER_ID', type: 'NUMBER', isPk: false, nullable: false },
          { name: 'ACCOUNT_STATUS', type: 'VARCHAR2(32)', isPk: false, nullable: false },
          { name: 'DEFAULT_TABLESPACE', type: 'VARCHAR2(30)', isPk: false, nullable: false },
          { name: 'TEMPORARY_TABLESPACE', type: 'VARCHAR2(30)', isPk: false, nullable: false },
          { name: 'CREATED', type: 'VARCHAR2(30)', isPk: false, nullable: false }
        ],
        rows: [{
          USERNAME: cur.username,
          USER_ID: 101,
          ACCOUNT_STATUS: cur.account_status,
          DEFAULT_TABLESPACE: cur.default_tablespace,
          TEMPORARY_TABLESPACE: cur.temporary_tablespace,
          CREATED: cur.created
        }]
      };
    }

    if (upper === 'DBA_SYS_PRIVS') {
      const rows = [];
      for (const [grantee, privList] of Object.entries(this.db.userPrivileges || {})) {
        for (const p of privList) {
          rows.push({
            GRANTEE: grantee.toUpperCase(),
            PRIVILEGE: p.privilege.toUpperCase(),
            ADMIN_OPTION: p.admin_option || 'NO',
            COMMON: grantee.startsWith('C##') ? 'YES' : 'NO'
          });
        }
      }
      return {
        name: 'DBA_SYS_PRIVS',
        columns: [
          { name: 'GRANTEE', type: 'VARCHAR2(128)', isPk: false, nullable: false },
          { name: 'PRIVILEGE', type: 'VARCHAR2(40)', isPk: false, nullable: false },
          { name: 'ADMIN_OPTION', type: 'VARCHAR2(3)', isPk: false, nullable: false },
          { name: 'COMMON', type: 'VARCHAR2(3)', isPk: false, nullable: false }
        ],
        rows
      };
    }

    if (upper === 'DBA_ROLE_PRIVS') {
      const rows = [];
      for (const [grantee, roleList] of Object.entries(this.db.userRoles || {})) {
        for (const r of roleList) {
          rows.push({
            GRANTEE: grantee.toUpperCase(),
            GRANTED_ROLE: r.role.toUpperCase(),
            ADMIN_OPTION: r.admin_option || 'NO',
            DELEGATE_OPTION: 'NO',
            DEFAULT_ROLE: 'YES',
            COMMON: 'NO'
          });
        }
      }
      return {
        name: 'DBA_ROLE_PRIVS',
        columns: [
          { name: 'GRANTEE', type: 'VARCHAR2(128)', isPk: false, nullable: false },
          { name: 'GRANTED_ROLE', type: 'VARCHAR2(128)', isPk: false, nullable: false },
          { name: 'ADMIN_OPTION', type: 'VARCHAR2(3)', isPk: false, nullable: false },
          { name: 'DELEGATE_OPTION', type: 'VARCHAR2(3)', isPk: false, nullable: false },
          { name: 'DEFAULT_ROLE', type: 'VARCHAR2(3)', isPk: false, nullable: false },
          { name: 'COMMON', type: 'VARCHAR2(3)', isPk: false, nullable: false }
        ],
        rows
      };
    }

    if (upper === 'DBA_TAB_PRIVS') {
      const rows = [];
      for (const [grantee, tabs] of Object.entries(this.db.tabPrivileges || {})) {
        for (const t of tabs) {
          rows.push({
            GRANTEE: grantee.toUpperCase(),
            OWNER: t.owner || 'HR',
            TABLE_NAME: t.tableName.toUpperCase(),
            GRANTOR: t.grantor || 'SYS',
            PRIVILEGE: t.privilege.toUpperCase(),
            GRANTABLE: t.grantable || 'NO',
            HIERARCHY: 'NO'
          });
        }
      }
      return {
        name: 'DBA_TAB_PRIVS',
        columns: [
          { name: 'GRANTEE', type: 'VARCHAR2(128)', isPk: false, nullable: false },
          { name: 'OWNER', type: 'VARCHAR2(128)', isPk: false, nullable: false },
          { name: 'TABLE_NAME', type: 'VARCHAR2(128)', isPk: false, nullable: false },
          { name: 'GRANTOR', type: 'VARCHAR2(128)', isPk: false, nullable: false },
          { name: 'PRIVILEGE', type: 'VARCHAR2(40)', isPk: false, nullable: false },
          { name: 'GRANTABLE', type: 'VARCHAR2(3)', isPk: false, nullable: false },
          { name: 'HIERARCHY', type: 'VARCHAR2(3)', isPk: false, nullable: false }
        ],
        rows
      };
    }

    if (upper === 'DBA_ROLES') {
      const rows = Object.keys(this.db.roles || {}).map(roleName => ({
        ROLE: roleName.toUpperCase(),
        PASSWORD_REQUIRED: 'NO',
        AUTHENTICATION_TYPE: 'NONE',
        COMMON: 'NO',
        ORACLE_MAINTAINED: ['CONNECT', 'RESOURCE', 'DBA'].includes(roleName.toUpperCase()) ? 'Y' : 'N'
      }));
      return {
        name: 'DBA_ROLES',
        columns: [
          { name: 'ROLE', type: 'VARCHAR2(128)', isPk: true, nullable: false },
          { name: 'PASSWORD_REQUIRED', type: 'VARCHAR2(8)', isPk: false, nullable: false },
          { name: 'AUTHENTICATION_TYPE', type: 'VARCHAR2(11)', isPk: false, nullable: false },
          { name: 'COMMON', type: 'VARCHAR2(3)', isPk: false, nullable: false },
          { name: 'ORACLE_MAINTAINED', type: 'VARCHAR2(1)', isPk: false, nullable: false }
        ],
        rows
      };
    }

    if (upper === 'ROLE_SYS_PRIVS') {
      const rows = [];
      for (const [roleName, privs] of Object.entries(this.db.roles || {})) {
        for (const p of privs) {
          rows.push({
            ROLE: roleName.toUpperCase(),
            PRIVILEGE: p.toUpperCase(),
            ADMIN_OPTION: 'NO',
            COMMON: 'NO'
          });
        }
      }
      return {
        name: 'ROLE_SYS_PRIVS',
        columns: [
          { name: 'ROLE', type: 'VARCHAR2(128)', isPk: false, nullable: false },
          { name: 'PRIVILEGE', type: 'VARCHAR2(40)', isPk: false, nullable: false },
          { name: 'ADMIN_OPTION', type: 'VARCHAR2(3)', isPk: false, nullable: false },
          { name: 'COMMON', type: 'VARCHAR2(3)', isPk: false, nullable: false }
        ],
        rows
      };
    }

    if (upper === 'DBA_TS_QUOTAS') {
      const rows = Object.values(this.db.users || {}).filter(u => u.quota).map(u => ({
        TABLESPACE_NAME: u.default_tablespace || 'USERS',
        USERNAME: u.username.toUpperCase(),
        BYTES: 0,
        MAX_BYTES: u.quota === 'UNLIMITED' ? -1 : 104857600,
        BLOCKS: 0,
        MAX_BLOCKS: -1,
        DROPPED: 'NO'
      }));
      return {
        name: 'DBA_TS_QUOTAS',
        columns: [
          { name: 'TABLESPACE_NAME', type: 'VARCHAR2(30)', isPk: false, nullable: false },
          { name: 'USERNAME', type: 'VARCHAR2(128)', isPk: false, nullable: false },
          { name: 'BYTES', type: 'NUMBER', isPk: false, nullable: false },
          { name: 'MAX_BYTES', type: 'NUMBER', isPk: false, nullable: false },
          { name: 'BLOCKS', type: 'NUMBER', isPk: false, nullable: false },
          { name: 'MAX_BLOCKS', type: 'NUMBER', isPk: false, nullable: false },
          { name: 'DROPPED', type: 'VARCHAR2(3)', isPk: false, nullable: false }
        ],
        rows
      };
    }

    if (upper === 'SESSION_PRIVS') {
      const curUser = (this.db.currentUser || 'SYS').toUpperCase();
      const privsSet = new Set();
      const direct = this.db.userPrivileges?.[curUser] || [];
      direct.forEach(p => privsSet.add(p.privilege));
      const roles = this.db.userRoles?.[curUser] || [];
      for (const r of roles) {
        const rolePrivs = this.db.roles?.[r.role] || [];
        rolePrivs.forEach(p => privsSet.add(p));
      }
      if (curUser === 'SYS' || curUser === 'SYSTEM') {
        ['CREATE SESSION', 'CREATE TABLE', 'CREATE VIEW', 'CREATE SEQUENCE', 'CREATE PROCEDURE', 'CREATE USER', 'ALTER USER', 'DROP USER'].forEach(p => privsSet.add(p));
      }
      return {
        name: 'SESSION_PRIVS',
        columns: [{ name: 'PRIVILEGE', type: 'VARCHAR2(40)', isPk: false, nullable: false }],
        rows: Array.from(privsSet).map(priv => ({ PRIVILEGE: priv }))
      };
    }

    if (upper === 'USER_INDEXES' || upper === 'ALL_INDEXES') {
      const indexes = this.getIndexes();
      const rows = Object.values(indexes).map(idx => ({
        INDEX_NAME: idx.name,
        INDEX_TYPE: 'NORMAL',
        TABLE_OWNER: (this.db.currentUser || 'STUDENT').toUpperCase(),
        TABLE_NAME: idx.tableName,
        TABLE_TYPE: 'TABLE',
        UNIQUENESS: idx.isUnique ? 'UNIQUE' : 'NONUNIQUE',
        STATUS: 'VALID'
      }));
      return {
        name: upper,
        columns: [
          { name: 'INDEX_NAME', type: 'VARCHAR2(128)', isPk: true, nullable: false },
          { name: 'INDEX_TYPE', type: 'VARCHAR2(27)', isPk: false, nullable: true },
          { name: 'TABLE_OWNER', type: 'VARCHAR2(128)', isPk: false, nullable: false },
          { name: 'TABLE_NAME', type: 'VARCHAR2(128)', isPk: false, nullable: false },
          { name: 'TABLE_TYPE', type: 'VARCHAR2(11)', isPk: false, nullable: true },
          { name: 'UNIQUENESS', type: 'VARCHAR2(9)', isPk: false, nullable: true },
          { name: 'STATUS', type: 'VARCHAR2(8)', isPk: false, nullable: true }
        ],
        rows
      };
    }

    if (upper === 'USER_IND_COLUMNS' || upper === 'ALL_IND_COLUMNS') {
      const indexes = this.getIndexes();
      const rows = [];
      for (const idx of Object.values(indexes)) {
        (idx.columns || []).forEach((col, i) => {
          rows.push({
            INDEX_NAME: idx.name,
            TABLE_NAME: idx.tableName,
            COLUMN_NAME: col.name,
            COLUMN_POSITION: i + 1,
            COLUMN_LENGTH: 22,
            DESCEND: col.order === 'DESC' ? 'DESC' : 'ASC'
          });
        });
      }
      return {
        name: upper,
        columns: [
          { name: 'INDEX_NAME', type: 'VARCHAR2(128)', isPk: false, nullable: false },
          { name: 'TABLE_NAME', type: 'VARCHAR2(128)', isPk: false, nullable: false },
          { name: 'COLUMN_NAME', type: 'VARCHAR2(128)', isPk: false, nullable: false },
          { name: 'COLUMN_POSITION', type: 'NUMBER', isPk: false, nullable: false },
          { name: 'COLUMN_LENGTH', type: 'NUMBER', isPk: false, nullable: true },
          { name: 'DESCEND', type: 'VARCHAR2(4)', isPk: false, nullable: true }
        ],
        rows
      };
    }

    if (upper === 'USER_OBJECTS' || upper === 'ALL_OBJECTS') {
      const rows = [];
      const createdDate = this.formatSysdate();
      for (const tblName of Object.keys(this.getTables())) {
        if (tblName === 'DUAL') continue;
        rows.push({ OBJECT_NAME: tblName, OBJECT_TYPE: 'TABLE', STATUS: 'VALID', CREATED: createdDate });
      }
      for (const viewName of Object.keys(this.getViews())) {
        rows.push({ OBJECT_NAME: viewName, OBJECT_TYPE: 'VIEW', STATUS: 'VALID', CREATED: createdDate });
      }
      for (const idxName of Object.keys(this.getIndexes())) {
        rows.push({ OBJECT_NAME: idxName, OBJECT_TYPE: 'INDEX', STATUS: 'VALID', CREATED: createdDate });
      }
      for (const fnObj of Object.values(this.getFunctions())) {
        rows.push({ OBJECT_NAME: fnObj.name, OBJECT_TYPE: 'FUNCTION', STATUS: 'VALID', CREATED: fnObj.created || createdDate });
      }
      return {
        name: upper,
        columns: [
          { name: 'OBJECT_NAME', type: 'VARCHAR2(128)', isPk: false, nullable: false },
          { name: 'OBJECT_TYPE', type: 'VARCHAR2(23)', isPk: false, nullable: false },
          { name: 'STATUS', type: 'VARCHAR2(7)', isPk: false, nullable: true },
          { name: 'CREATED', type: 'VARCHAR2(30)', isPk: false, nullable: true }
        ],
        rows
      };
    }

    if (upper === 'USER_PROCEDURES' || upper === 'ALL_PROCEDURES') {
      const rows = Object.values(this.getFunctions()).map(fn => ({
        OBJECT_NAME: fn.name,
        PROCEDURE_NAME: null,
        OBJECT_TYPE: 'FUNCTION',
        DETERMINISTIC: fn.deterministic ? 'YES' : 'NO'
      }));
      return {
        name: upper,
        columns: [
          { name: 'OBJECT_NAME', type: 'VARCHAR2(128)', isPk: false, nullable: false },
          { name: 'PROCEDURE_NAME', type: 'VARCHAR2(128)', isPk: false, nullable: true },
          { name: 'OBJECT_TYPE', type: 'VARCHAR2(13)', isPk: false, nullable: true },
          { name: 'DETERMINISTIC', type: 'VARCHAR2(3)', isPk: false, nullable: true }
        ],
        rows
      };
    }

    if (upper === 'USER_SOURCE' || upper === 'ALL_SOURCE') {
      const rows = [];
      for (const fn of Object.values(this.getFunctions())) {
        const srcLines = String(fn.source || '').split(/\r?\n/);
        srcLines.forEach((lineText, idx) => {
          rows.push({
            NAME: fn.name,
            TYPE: 'FUNCTION',
            LINE: idx + 1,
            TEXT: lineText
          });
        });
      }
      return {
        name: upper,
        columns: [
          { name: 'NAME', type: 'VARCHAR2(128)', isPk: false, nullable: false },
          { name: 'TYPE', type: 'VARCHAR2(12)', isPk: false, nullable: false },
          { name: 'LINE', type: 'NUMBER', isPk: false, nullable: false },
          { name: 'TEXT', type: 'VARCHAR2(4000)', isPk: false, nullable: true }
        ],
        rows
      };
    }

    return null;
  }

  getView(name) {
    if (!name) return null;
    const upper = name.toUpperCase();
    return this.db.views ? this.db.views[upper] : null;
  }

  getSessionTimeZone() {
    const offsetMin = -new Date().getTimezoneOffset();
    const sign = offsetMin >= 0 ? '+' : '-';
    const abs = Math.abs(offsetMin);
    const h = String(Math.floor(abs / 60)).padStart(2, '0');
    const m = String(abs % 60).padStart(2, '0');
    return `${sign}${h}:${m}`;
  }

  formatCurrentDate(d = new Date()) {
    const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
    const day = String(d.getDate()).padStart(2, '0');
    const mon = months[d.getMonth()];
    const year = String(d.getFullYear()).slice(-2);
    return `${day}-${mon}-${year}`;
  }

  formatSysdate() {
    return this.formatCurrentDate();
  }

  formatCurrentTime(d = new Date()) {
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    const ss = String(d.getSeconds()).padStart(2, '0');
    return `${hh}:${mm}:${ss}`;
  }

  formatCurrentDateTime(d = new Date()) {
    return `${this.formatCurrentDate(d)} ${this.formatCurrentTime(d)}`;
  }

  formatCurrentTimestamp(withTz = true, d = new Date()) {
    const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
    const day = String(d.getDate()).padStart(2, '0');
    const mon = months[d.getMonth()];
    const yr = String(d.getFullYear()).slice(-2);
    let hours = d.getHours();
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12 || 12;
    const hh = String(hours).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    const ss = String(d.getSeconds()).padStart(2, '0');
    const ms = String(d.getMilliseconds()).padStart(3, '0') + '000';
    if (withTz) {
      const tz = this.getSessionTimeZone();
      return `${day}-${mon}-${yr} ${hh}.${mm}.${ss}.${ms} ${ampm} ${tz}`;
    }
    return `${day}-${mon}-${yr} ${hh}.${mm}.${ss}.${ms} ${ampm}`;
  }

  formatDateForColumn(colMeta, defaultKind = 'DATE', d = new Date()) {
    const typeUpper = (colMeta && colMeta.type ? colMeta.type : '').toUpperCase();
    if (typeUpper.includes('TIME') && !typeUpper.includes('TIMESTAMP') && !typeUpper.includes('DATETIME')) {
      return this.formatCurrentTime(d);
    }
    if (typeUpper.includes('TIMESTAMP')) {
      return this.formatCurrentTimestamp(typeUpper.includes('TIME ZONE') || typeUpper.includes('TZ'), d);
    }
    if (typeUpper.includes('DATETIME')) {
      return this.formatCurrentDateTime(d);
    }
    if (defaultKind === 'TIME') return this.formatCurrentTime(d);
    if (defaultKind === 'TIMESTAMP') return this.formatCurrentTimestamp(true, d);
    if (defaultKind === 'LOCALTIMESTAMP') return this.formatCurrentTimestamp(false, d);
    if (defaultKind === 'DATETIME') return this.formatCurrentDateTime(d);
    return this.formatCurrentDate(d);
  }

  parseDateWithFormat(str, fmt) {
    const cleanStr = String(str).trim();
    const cleanFmt = String(fmt).trim().toUpperCase();
    if (!cleanStr || !cleanFmt) return null;

    const monthsShort = { JAN: 1, FEB: 2, MAR: 3, APR: 4, MAY: 5, JUN: 6, JUL: 7, AUG: 8, SEP: 9, OCT: 10, NOV: 11, DEC: 12 };
    const monthsFull = {
      JANUARY: 1, FEBRUARY: 2, MARCH: 3, APRIL: 4, MAY: 5, JUNE: 6,
      JULY: 7, AUGUST: 8, SEPTEMBER: 9, OCTOBER: 10, NOVEMBER: 11, DECEMBER: 12
    };

    const tokenRegex = /(YYYY|RRRR|YY|RR|MONTH|MON|MM|DD|HH24|HH12|HH|MI|SS|AM|PM|\s+|[-/.,:]+)/gi;
    const captureTokens = [];
    let regexPattern = '^';
    let lastIdx = 0;
    let m;

    while ((m = tokenRegex.exec(cleanFmt)) !== null) {
      if (m.index > lastIdx) {
        regexPattern += cleanFmt.slice(lastIdx, m.index).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      }
      const tok = m[0].toUpperCase();
      if (tok === 'YYYY' || tok === 'RRRR') {
        captureTokens.push('YYYY');
        regexPattern += '(\\d{4})';
      } else if (tok === 'YY' || tok === 'RR') {
        captureTokens.push('YY');
        regexPattern += '(\\d{2})';
      } else if (tok === 'MONTH') {
        captureTokens.push('MONTH');
        regexPattern += '([A-Za-z]+)';
      } else if (tok === 'MON') {
        captureTokens.push('MON');
        regexPattern += '([A-Za-z]{3})';
      } else if (tok === 'MM' || tok === 'DD' || tok === 'HH24' || tok === 'HH12' || tok === 'HH' || tok === 'MI' || tok === 'SS') {
        captureTokens.push(tok);
        regexPattern += '(\\d{1,2})';
      } else if (tok === 'AM' || tok === 'PM') {
        captureTokens.push('AMPM');
        regexPattern += '(AM|PM)';
      } else if (/^\s+$/.test(tok)) {
        regexPattern += '\\s+';
      } else if (/^[-/.]$/.test(tok)) {
        regexPattern += '[-/.]';
      } else {
        regexPattern += tok.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      }
      lastIdx = m.index + m[0].length;
    }

    if (lastIdx < cleanFmt.length) {
      regexPattern += cleanFmt.slice(lastIdx).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }
    regexPattern += '$';

    const match = cleanStr.match(new RegExp(regexPattern, 'i'));
    if (!match) {
      throw new OracleError('ORA-01861', 'literal does not match format string');
    }

    const now = this.getStatementNow();
    let year = now.getFullYear();
    let month = now.getMonth() + 1;
    let day = 1;
    let hh = 0;
    let mm = 0;
    let ss = 0;
    let ampm = null;
    let hasHour24 = false;

    for (let i = 0; i < captureTokens.length; i++) {
      const tok = captureTokens[i];
      const val = match[i + 1];
      if (tok === 'YYYY') {
        year = parseInt(val, 10);
      } else if (tok === 'YY') {
        const y = parseInt(val, 10);
        year = y < 50 ? 2000 + y : 1900 + y;
      } else if (tok === 'MM') {
        month = parseInt(val, 10);
      } else if (tok === 'MON') {
        const mNum = monthsShort[val.toUpperCase()];
        if (!mNum) throw new OracleError('ORA-01843', 'not a valid month');
        month = mNum;
      } else if (tok === 'MONTH') {
        const mNum = monthsFull[val.toUpperCase()] || monthsShort[val.toUpperCase()];
        if (!mNum) throw new OracleError('ORA-01843', 'not a valid month');
        month = mNum;
      } else if (tok === 'DD') {
        day = parseInt(val, 10);
      } else if (tok === 'HH24') {
        hasHour24 = true;
        hh = parseInt(val, 10);
      } else if (tok === 'HH12' || tok === 'HH') {
        hh = parseInt(val, 10);
      } else if (tok === 'MI') {
        mm = parseInt(val, 10);
      } else if (tok === 'SS') {
        ss = parseInt(val, 10);
      } else if (tok === 'AMPM') {
        ampm = val.toUpperCase();
      }
    }

    if (month < 1 || month > 12) {
      throw new OracleError('ORA-01843', 'not a valid month');
    }
    if (day < 1 || day > 31) {
      throw new OracleError('ORA-01847', 'day of month must be between 1 and last day of month');
    }
    if (ampm === 'PM' && !hasHour24 && hh < 12) hh += 12;
    if (ampm === 'AM' && !hasHour24 && hh === 12) hh = 0;
    if (hh < 0 || hh > 23) throw new OracleError('ORA-01850', 'hour must be between 0 and 23');
    if (mm < 0 || mm > 59) throw new OracleError('ORA-01851', 'minutes must be between 0 and 59');
    if (ss < 0 || ss > 59) throw new OracleError('ORA-01852', 'seconds must be between 0 and 59');

    const resultDate = new Date(year, month - 1, day, hh, mm, ss);
    if (resultDate.getFullYear() !== year || resultDate.getMonth() !== month - 1 || resultDate.getDate() !== day) {
      throw new OracleError('ORA-01839', 'date not valid for month specified');
    }
    return resultDate;
  }

  parseOracleDate(val, fmt = null) {
    if (val === null || val === undefined || val === '') return null;
    if (val instanceof Date) return isNaN(val.getTime()) ? null : new Date(val.getTime());
    const str = String(val).trim();
    if (!str) return null;
    if (/^(sysdate|current_date)$/i.test(str)) return this.getStatementNow();

    if (fmt) {
      return this.parseDateWithFormat(str, fmt);
    }

    const months = { JAN: 0, FEB: 1, MAR: 2, APR: 3, MAY: 4, JUN: 5, JUL: 6, AUG: 7, SEP: 8, OCT: 9, NOV: 10, DEC: 11 };

    // DD-MON-YY(YY) with optional HH:MM(:SS)? or HH.MM.SS(.ffffff)? (AM|PM)?
    const dMonY = str.match(/^(\d{1,2})-([A-Za-z]{3})-(\d{2,4})(?:\s+(\d{1,2})[:.](\d{2})(?:[:.](\d{2})(?:\.\d+)?)?(?:\s*(AM|PM))?(?:\s*[+-]\d{2}:\d{2})?)?$/i);
    if (dMonY) {
      const day = parseInt(dMonY[1], 10);
      const monStr = dMonY[2].toUpperCase();
      let year = parseInt(dMonY[3], 10);
      if (dMonY[3].length <= 2) year += year < 50 ? 2000 : 1900;
      let hh = dMonY[4] ? parseInt(dMonY[4], 10) : 0;
      const mm = dMonY[5] ? parseInt(dMonY[5], 10) : 0;
      const ss = dMonY[6] ? parseInt(dMonY[6], 10) : 0;
      const ampm = dMonY[7] ? dMonY[7].toUpperCase() : null;
      if (ampm === 'PM' && hh < 12) hh += 12;
      if (ampm === 'AM' && hh === 12) hh = 0;
      if (months[monStr] !== undefined) {
        return new Date(year, months[monStr], day, hh, mm, ss);
      }
    }

    // ISO YYYY-MM-DD with optional HH:MM(:SS)?
    const iso = str.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T\s](\d{1,2}):(\d{2})(?::(\d{2}))?)?$/);
    if (iso) {
      const hh = iso[4] ? parseInt(iso[4], 10) : 0;
      const mm = iso[5] ? parseInt(iso[5], 10) : 0;
      const ss = iso[6] ? parseInt(iso[6], 10) : 0;
      return new Date(parseInt(iso[1], 10), parseInt(iso[2], 10) - 1, parseInt(iso[3], 10), hh, mm, ss);
    }

    // Do not treat plain numbers as dates
    if (/^-?\d+(\.\d+)?$/.test(str)) return null;

    const d = new Date(str);
    return isNaN(d.getTime()) ? null : d;
  }

  parseAnsiDateTimeLiteral(expr) {
    const trimmed = String(expr || '').trim();
    const dateMatch = trimmed.match(/^DATE\s*'([^']*)'$/i);
    if (dateMatch) {
      const m = dateMatch[1].trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
      if (!m) {
        throw new OracleError('ORA-01861', 'literal does not match format string');
      }
      const year = parseInt(m[1], 10);
      const month = parseInt(m[2], 10);
      const day = parseInt(m[3], 10);
      if (month < 1 || month > 12) {
        throw new OracleError('ORA-01843', 'not a valid month');
      }
      const d = new Date(year, month - 1, day);
      d.setFullYear(year);
      if (d.getFullYear() !== year || d.getMonth() !== month - 1 || d.getDate() !== day) {
        throw new OracleError('ORA-01839', 'date not valid for month specified');
      }
      return { kind: 'DATE', dateObj: d, hasTime: false, value: this.formatCurrentDate(d) };
    }

    const tsMatch = trimmed.match(/^TIMESTAMP\s*'([^']*)'$/i);
    if (tsMatch) {
      const m = tsMatch[1].trim().match(/^(\d{4})-(\d{2})-(\d{2})(?:[T\s](\d{1,2}):(\d{2})(?::(\d{2})(?:\.(\d+))?)?(?:\s*([+-]\d{2}:\d{2}|Z))?)?$/i);
      if (!m) {
        throw new OracleError('ORA-01861', 'literal does not match format string');
      }
      const year = parseInt(m[1], 10);
      const month = parseInt(m[2], 10);
      const day = parseInt(m[3], 10);
      const hh = m[4] !== undefined ? parseInt(m[4], 10) : 0;
      const mm = m[5] !== undefined ? parseInt(m[5], 10) : 0;
      const ss = m[6] !== undefined ? parseInt(m[6], 10) : 0;
      const ms = m[7] !== undefined ? parseInt(m[7].slice(0, 3).padEnd(3, '0'), 10) : 0;
      if (month < 1 || month > 12) {
        throw new OracleError('ORA-01843', 'not a valid month');
      }
      if (hh > 23 || mm > 59 || ss > 59) {
        throw new OracleError('ORA-01850', 'hour/minute/second out of range');
      }
      const d = new Date(year, month - 1, day, hh, mm, ss, ms);
      d.setFullYear(year);
      if (d.getFullYear() !== year || d.getMonth() !== month - 1 || d.getDate() !== day) {
        throw new OracleError('ORA-01839', 'date not valid for month specified');
      }
      const hasTz = Boolean(m[8]);
      return { kind: 'TIMESTAMP', dateObj: d, hasTime: true, value: this.formatCurrentTimestamp(hasTz, d) };
    }
    return null;
  }

  parseColumnDefaultValue(rawDef, colType) {
    const ansiDt = this.parseAnsiDateTimeLiteral(rawDef);
    if (ansiDt) return this.formatDateForColumn({ type: colType }, ansiDt.kind, ansiDt.dateObj);
    if (/^null$/i.test(rawDef)) return null;
    if (/^(sysdate|current_date)$/i.test(rawDef)) return this.formatDateForColumn({ type: colType }, 'DATE');
    if (/^(current_time|localtime)$/i.test(rawDef)) return this.formatDateForColumn({ type: colType }, 'TIME');
    if (/^(current_timestamp|systimestamp)$/i.test(rawDef)) return this.formatDateForColumn({ type: colType }, 'TIMESTAMP');
    if (/^localtimestamp$/i.test(rawDef)) return this.formatDateForColumn({ type: colType }, 'LOCALTIMESTAMP');
    if (/^sessiontimezone$/i.test(rawDef)) return this.getSessionTimeZone();
    if (/^dbtimezone$/i.test(rawDef)) return '+00:00';
    if (/^user$/i.test(rawDef)) return (this.db.currentUser || 'SYS').toUpperCase();
    if (/^true$/i.test(rawDef)) return 1;
    if (/^false$/i.test(rawDef)) return 0;
    if (/^'([\s\S]*)'$/.test(rawDef)) return rawDef.slice(1, -1).replace(/''/g, "'");
    if (/^[+-]?\d+(\.\d+)?$/.test(rawDef)) return Number(rawDef);
    return rawDef;
  }

  hasTimeComponent(val) {
    if (!val) return false;
    const str = String(val).trim();
    return /\d{1,2}[:.]\d{2}/.test(str);
  }

  getStatementNow() {
    return this._queryNow ? new Date(this._queryNow.getTime()) : new Date();
  }

  formatDateWithOraclePattern(val, fmt) {
    const d = (val instanceof Date) ? val : (this.parseOracleDate(val) || this.getStatementNow());
    const monthsShort = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
    const monthsFull = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];
    const daysShort = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
    const daysFull = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
    const h12 = d.getHours() % 12 || 12;

    const applyCase = (word, origTok) => {
      if (origTok === origTok.toUpperCase()) return word.toUpperCase();
      if (origTok === origTok.toLowerCase()) return word.toLowerCase();
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    };

    return fmt.replace(/(FM)?(YYYY|RRRR|YY|RR|MONTH|MON|MM|DD|DAY|DY|HH24|HH12|HH|MI|SS|AM|PM)/gi, (_, _fm, rawTok) => {
      const up = rawTok.toUpperCase();
      switch (up) {
        case 'YYYY':
        case 'RRRR':
          return String(d.getFullYear());
        case 'YY':
        case 'RR':
          return String(d.getFullYear()).slice(-2);
        case 'MONTH':
          return applyCase(monthsFull[d.getMonth()], rawTok);
        case 'MON':
          return applyCase(monthsShort[d.getMonth()], rawTok);
        case 'MM':
          return String(d.getMonth() + 1).padStart(2, '0');
        case 'DD':
          return String(d.getDate()).padStart(2, '0');
        case 'DAY':
          return applyCase(daysFull[d.getDay()], rawTok);
        case 'DY':
          return applyCase(daysShort[d.getDay()], rawTok);
        case 'HH24':
          return String(d.getHours()).padStart(2, '0');
        case 'HH12':
        case 'HH':
          return String(h12).padStart(2, '0');
        case 'MI':
          return String(d.getMinutes()).padStart(2, '0');
        case 'SS':
          return String(d.getSeconds()).padStart(2, '0');
        case 'AM':
        case 'PM': {
          const ap = d.getHours() >= 12 ? 'PM' : 'AM';
          return rawTok === rawTok.toLowerCase() ? ap.toLowerCase() : ap;
        }
        default:
          return rawTok;
      }
    });
  }

  _validateStandardNumberMask(mask) {
    let work = mask;
    let signCount = 0;

    if (/(MI|PR)$/.test(work)) {
      work = work.slice(0, -2);
      signCount++;
    }
    if (work.startsWith('S')) {
      work = work.slice(1);
      signCount++;
    }
    if (work.endsWith('S')) {
      work = work.slice(0, -1);
      signCount++;
    }
    if (signCount > 1 || /S|MI|PR/.test(work)) {
      throw new OracleError('ORA-01481', 'invalid number format model');
    }

    let currencyCount = 0;
    if (/^[$LC]/.test(work)) {
      work = work.slice(1);
      currencyCount++;
    }
    if (/[LC]$/.test(work)) {
      work = work.slice(0, -1);
      currencyCount++;
    }
    if (currencyCount > 1 || /[$LC]/.test(work)) {
      throw new OracleError('ORA-01481', 'invalid number format model');
    }

    if (!work || !/^[09.,GD]+$/.test(work) || !/[09]/.test(work)) {
      throw new OracleError('ORA-01481', 'invalid number format model');
    }

    const decMatches = work.match(/[.D]/g) || [];
    if (decMatches.length > 1) {
      throw new OracleError('ORA-01481', 'invalid number format model');
    }

    const [intMask = '', fracMask = ''] = work.split(/[.D]/);
    if (/[,G]/.test(fracMask)) {
      throw new OracleError('ORA-01481', 'invalid number format model');
    }
    if (/^[,G]|[,G]$|[,G]{2}/.test(intMask)) {
      throw new OracleError('ORA-01481', 'invalid number format model');
    }
  }

  validateOracleNumberFormat(fmt) {
    let cleanFmt = String(fmt ?? '').trim().toUpperCase();
    if (!cleanFmt) {
      throw new OracleError('ORA-01481', 'invalid number format model');
    }
    if (cleanFmt.startsWith('FM')) {
      cleanFmt = cleanFmt.slice(2);
      if (!cleanFmt) {
        throw new OracleError('ORA-01481', 'invalid number format model');
      }
    }

    if (/^X+$/.test(cleanFmt)) {
      return cleanFmt;
    }

    if (cleanFmt.includes('EEEE')) {
      const eMatch = cleanFmt.match(/^(.+)EEEE$/);
      if (!eMatch || eMatch[1].includes('EEEE')) {
        throw new OracleError('ORA-01481', 'invalid number format model');
      }
      this._validateStandardNumberMask(eMatch[1]);
      return cleanFmt;
    }

    this._validateStandardNumberMask(cleanFmt);
    return cleanFmt;
  }

  formatNumberWithOraclePattern(num, fmt) {
    const cleanFmt = this.validateOracleNumberFormat(fmt);
    if (/^X+$/.test(cleanFmt)) {
      const hex = Math.trunc(num).toString(16).toUpperCase();
      return hex.length > cleanFmt.length ? '#'.repeat(cleanFmt.length) : hex;
    }

    if (/EEEE/.test(cleanFmt)) {
      const dotIdx = cleanFmt.indexOf('.');
      const eIdx = cleanFmt.indexOf('EEEE');
      const fracDigits = (dotIdx !== -1 && dotIdx < eIdx) ? (cleanFmt.slice(dotIdx + 1, eIdx).match(/[90]/g) || []).length : 2;
      return num.toExponential(fracDigits).toUpperCase();
    }

    const hasDollar = /\$/.test(cleanFmt);
    const hasLocalCurrency = /[LC]/.test(cleanFmt);
    const hasComma = /[,G]/.test(cleanFmt);
    const hasDecimal = /[.D]/.test(cleanFmt);
    const hasMI = /MI$/.test(cleanFmt);
    const hasPR = /PR$/.test(cleanFmt);
    const hasS = /^S|S$/.test(cleanFmt);

    const fmtNoMarkers = cleanFmt.replace(/(MI|PR|S|\$|L|C|[,G])/g, '');
    const [fmtInt = '', fmtFrac = ''] = fmtNoMarkers.split(/[.D]/);
    const maxIntDigits = (fmtInt.match(/[90]/g) || []).length;
    const maxFracDigits = (fmtFrac.match(/[90]/g) || []).length;

    // Count required leading zeros (from first '0' in fmtInt to end of fmtInt)
    const firstZeroIdx = fmtInt.indexOf('0');
    const minIntDigits = firstZeroIdx === -1 ? (maxFracDigits > 0 && Math.abs(num) < 1 && num !== 0 ? 0 : 1) : (fmtInt.length - firstZeroIdx);

    const absNum = Math.abs(num);
    const fixedStr = hasDecimal ? absNum.toFixed(maxFracDigits) : String(Math.round(absNum));
    const [rawIntPart = '0', rawFracPart = ''] = fixedStr.split('.');

    let intPart = rawIntPart;
    if (maxIntDigits > 0 && intPart.length > maxIntDigits) {
      return '#'.repeat(cleanFmt.length);
    }

    if (minIntDigits > intPart.length) {
      intPart = intPart.padStart(minIntDigits, '0');
    } else if (minIntDigits === 0 && intPart === '0') {
      intPart = '';
    }

    if (hasComma && intPart.length > 3) {
      intPart = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    }

    let formatted = hasDecimal ? `${intPart}.${rawFracPart}` : intPart;

    let prefix = '';
    let suffix = '';
    if (hasDollar) prefix += '$';
    else if (hasLocalCurrency) prefix += (this.db.nlsCurrency || '$');

    if (hasPR && num < 0) {
      return `<${prefix}${formatted}>`;
    }
    if (hasMI) {
      suffix = num < 0 ? '-' : ' ';
    } else if (hasS) {
      if (/^S/.test(cleanFmt)) prefix = (num < 0 ? '-' : '+') + prefix;
      else suffix = num < 0 ? '-' : '+';
    } else if (num < 0) {
      prefix = '-' + prefix;
    }

    return `${prefix}${formatted}${suffix}`;
  }

  convertDateToTimeZone(dateObj, tzInput) {
    const tz = String(tzInput || '').trim();
    if (!tz || /^LOCAL$/i.test(tz)) {
      return new Date(dateObj.getTime());
    }

    const offsetMatch = tz.match(/^([+-])(\d{1,2}):?(\d{2})?$/);
    const abbrevMap = {
      UTC: 0,
      GMT: 0,
      Z: 0,
      IST: 330,
      EST: -300,
      EDT: -240,
      CST: -360,
      CDT: -300,
      MST: -420,
      PST: -480,
      PDT: -420,
      CET: 60,
      JST: 540
    };

    let targetOffsetMin = null;
    if (offsetMatch) {
      const sign = offsetMatch[1] === '-' ? -1 : 1;
      const hrs = parseInt(offsetMatch[2], 10);
      const mins = offsetMatch[3] ? parseInt(offsetMatch[3], 10) : 0;
      targetOffsetMin = sign * (hrs * 60 + mins);
    } else if (abbrevMap[tz.toUpperCase()] !== undefined) {
      targetOffsetMin = abbrevMap[tz.toUpperCase()];
    }

    if (targetOffsetMin !== null) {
      const utcShifted = new Date(dateObj.getTime() + targetOffsetMin * 60000);
      return new Date(
        utcShifted.getUTCFullYear(),
        utcShifted.getUTCMonth(),
        utcShifted.getUTCDate(),
        utcShifted.getUTCHours(),
        utcShifted.getUTCMinutes(),
        utcShifted.getUTCSeconds(),
        utcShifted.getUTCMilliseconds()
      );
    }

    // Try IANA timezone name (e.g. 'Asia/Kolkata', 'America/New_York')
    try {
      const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: tz,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false
      }).formatToParts(dateObj);
      const getPart = (type) => parseInt(parts.find(p => p.type === type)?.value || '0', 10);
      const h = getPart('hour') % 24;
      return new Date(getPart('year'), getPart('month') - 1, getPart('day'), h, getPart('minute'), getPart('second'));
    } catch (_) {
      throw new OracleError('ORA-01882', 'timezone region not found');
    }
  }

  /**
   * Parse multi-line SQL into individual statements, respecting quotes and SQL*Plus commands.
   */
  splitStatements(sqlScript) {
    const statements = [];
    const lines = sqlScript.split(/\r?\n/);
    const standaloneCmd = /^\s*(?:CONN|CONNECT|DISCONNECT|EXIT|QUIT|SHOW|DESC|DESCRIBE)\b/i;
    let buffer = [];
    let inPlSql = false;
    let plSqlHasBegin = false;
    let plSqlStack = [];
    let plSqlJustClosed = false;
    let inBlockComment = false;

    const stripCommentsAndCheckSlash = (rawLine) => {
      let out = '';
      let inS = false;
      let inD = false;
      for (let i = 0; i < rawLine.length; i++) {
        const ch = rawLine[i];
        if (inBlockComment) {
          if (ch === '*' && rawLine[i + 1] === '/') {
            inBlockComment = false;
            i++;
          }
          continue;
        }
        if (ch === "'" && !inD) {
          if (inS && rawLine[i + 1] === "'") {
            out += "''";
            i++;
          } else {
            inS = !inS;
            out += ch;
          }
          continue;
        }
        if (ch === '"' && !inS) {
          inD = !inD;
          out += ch;
          continue;
        }
        if (!inS && !inD) {
          if (ch === '-' && rawLine[i + 1] === '-') break;
          if (ch === '/' && rawLine[i + 1] === '*') {
            inBlockComment = true;
            i++;
            continue;
          }
        }
        out += ch;
      }
      return out;
    };

    const advancePlSqlStack = (fragment) => {
      let inS = false;
      let inD = false;
      const words = [];
      for (let i = 0; i < fragment.length; i++) {
        const ch = fragment[i];
        if (ch === "'" && !inD) {
          if (inS && fragment[i + 1] === "'") i++;
          else inS = !inS;
          continue;
        }
        if (ch === '"' && !inS) {
          inD = !inD;
          continue;
        }
        if (inS || inD) continue;
        if (/[a-zA-Z_]/.test(ch)) {
          const prevCh = i > 0 ? fragment[i - 1] : '';
          const m = fragment.slice(i).match(/^[a-zA-Z_][a-zA-Z0-9_$#]*/);
          if (m) {
            if (prevCh !== '.') {
              words.push(m[0].toUpperCase());
            }
            i += m[0].length - 1;
          }
        }
      }
      for (let w = 0; w < words.length; w++) {
        const word = words[w];
        if (word === 'BEGIN') {
          plSqlStack.push('BEGIN');
          plSqlHasBegin = true;
        } else if (word === 'IF') {
          plSqlStack.push('IF');
        } else if (word === 'LOOP') {
          plSqlStack.push('LOOP');
        } else if (word === 'CASE') {
          plSqlStack.push('CASE');
        } else if (word === 'END') {
          const nextW = words[w + 1];
          if (nextW === 'IF' || nextW === 'LOOP' || nextW === 'CASE') {
            if (plSqlStack[plSqlStack.length - 1] === nextW) plSqlStack.pop();
            w++;
          } else if (plSqlStack.length > 0) {
            plSqlStack.pop();
          }
        }
      }
    };

    const flushBuffer = (preserveNewlines = false) => {
      if (buffer.length === 0) return;
      const joined = buffer.join(preserveNewlines ? '\n' : ' ').trim();
      if (joined) {
        const clean = (!preserveNewlines && joined.endsWith(';')) ? joined.slice(0, -1).trim() : joined;
        if (clean) statements.push(clean);
      }
      buffer = [];
      inPlSql = false;
      plSqlHasBegin = false;
      plSqlStack = [];
    };

    for (let idx = 0; idx < lines.length; idx++) {
      const line = stripCommentsAndCheckSlash(lines[idx]);
      const trimmed = line.trim();
      if (!trimmed) continue;

      if (trimmed === '/') {
        if (inPlSql) {
          flushBuffer(true);
          plSqlJustClosed = true;
          continue;
        }
        if (plSqlJustClosed && buffer.length === 0) {
          plSqlJustClosed = false;
          continue;
        }
      }
      plSqlJustClosed = false;

      if (!inPlSql && buffer.length === 0 && /^\s*CREATE\s+(?:OR\s+REPLACE\s+)?FUNCTION\b/i.test(trimmed)) {
        inPlSql = true;
        plSqlHasBegin = false;
        plSqlStack = [];
      }

      if (!inPlSql && standaloneCmd.test(trimmed)) {
        flushBuffer(false);
        const cleanCmd = trimmed.endsWith(';') ? trimmed.slice(0, -1).trim() : trimmed;
        statements.push(cleanCmd);
        continue;
      }

      // Check for semicolons inside the line, handling quotes
      let current = '';
      let scannedLen = 0;
      let inSingle = false;
      let inDouble = false;

      for (let c = 0; c < line.length; c++) {
        const char = line[c];
        if (char === "'" && !inDouble) inSingle = !inSingle;
        else if (char === '"' && !inSingle) inDouble = !inDouble;

        if (char === ';' && !inSingle && !inDouble) {
          if (inPlSql) {
            advancePlSqlStack(current.slice(scannedLen));
            current += char;
            scannedLen = current.length;
            if (plSqlHasBegin && plSqlStack.length === 0) {
              buffer.push(current);
              flushBuffer(true);
              plSqlJustClosed = true;
              current = '';
              scannedLen = 0;
            }
          } else {
            buffer.push(current);
            flushBuffer(false);
            current = '';
            scannedLen = 0;
            if (/^\s*CREATE\s+(?:OR\s+REPLACE\s+)?FUNCTION\b/i.test(line.slice(c + 1))) {
              inPlSql = true;
              plSqlHasBegin = false;
              plSqlStack = [];
            }
          }
        } else {
          current += char;
        }
      }
      if (current.trim()) {
        if (inPlSql) {
          advancePlSqlStack(current.slice(scannedLen));
          buffer.push(current.trimEnd());
        } else {
          buffer.push(current.trim());
        }
      }
    }

    flushBuffer(inPlSql);
    return statements;
  }

  /**
   * Execute a script of one or multiple SQL commands.
   */
  executeScript(sqlScript) {
    const statements = this.splitStatements(sqlScript);
    const results = [];

    for (let i = 0; i < statements.length; i++) {
      const stmt = statements[i];
      try {
        const result = this.executeOne(stmt);
        results.push(result);
      } catch (err) {
        const oracleErr = (err instanceof OracleError) ? err : new OracleError('ORA-00600', err.message || 'internal error code');
        results.push({
          type: 'ERROR',
          command: stmt,
          error: oracleErr,
          message: oracleErr.toString()
        });
      }
    }

    return results;
  }

  /**
   * Execute a single SQL statement.
   */
  executeOne(sql) {
    const trimmed = (sql || '').trim().replace(/;+$/, '').trim();
    if (!trimmed) {
      return { type: 'EMPTY', command: sql };
    }

    const firstWordMatch = trimmed.match(/^([a-zA-Z]+)/);
    if (!firstWordMatch) {
      throw new OracleError('ORA-00900', 'invalid SQL statement');
    }

    const firstWord = firstWordMatch[1].toUpperCase();
    const prevQueryNow = this._queryNow;
    if (!prevQueryNow) this._queryNow = new Date();

    try {
      switch (firstWord) {
        case 'SELECT':
        case 'WITH':
          return this.execSelect(trimmed);
        case 'INSERT':
          return this.execInsert(trimmed);
        case 'UPDATE':
          return this.execUpdate(trimmed);
        case 'DELETE':
          return this.execDelete(trimmed);
        case 'CREATE':
        case 'DROP':
        case 'TRUNCATE':
        case 'ALTER':
        case 'CONN':
        case 'CONNECT':
        case 'DISCONNECT':
        case 'GRANT':
        case 'REVOKE': {
          this.commitTransactionState();
          let ddlRes;
          if (firstWord === 'CREATE') ddlRes = this.execCreate(trimmed);
          else if (firstWord === 'DROP') ddlRes = this.execDrop(trimmed);
          else if (firstWord === 'TRUNCATE') ddlRes = this.execTruncate(trimmed);
          else if (firstWord === 'ALTER') ddlRes = this.execAlter(trimmed);
          else if (firstWord === 'CONN' || firstWord === 'CONNECT') ddlRes = this.execConnect(trimmed);
          else if (firstWord === 'DISCONNECT') ddlRes = this.execDisconnect(trimmed);
          else if (firstWord === 'GRANT') ddlRes = this.execGrant(trimmed);
          else ddlRes = this.execRevoke(trimmed);
          this.commitTransactionState();
          return ddlRes;
        }
        case 'DESC':
        case 'DESCRIBE':
          return this.execDescribe(trimmed);
        case 'SHOW':
          return this.execShow(trimmed);
        case 'COMMIT':
          return this.execCommit(trimmed);
        case 'ROLLBACK':
          return this.execRollback(trimmed);
        case 'SAVEPOINT':
          return this.execSavepoint(trimmed);
        case 'RELEASE':
          return this.execReleaseSavepoint(trimmed);
        default:
          throw new OracleError('ORA-00900', `invalid SQL statement: '${firstWord}' not recognized`);
      }
    } finally {
      this._queryNow = prevQueryNow;
    }
  }

  execCommit(sql) {
    const rest = sql.replace(/^COMMIT\b/i, '').trim();
    if (rest && !/^WORK$/i.test(rest)) {
      throw new OracleError('ORA-00933', 'SQL command not properly ended');
    }
    this.commitTransactionState();
    this.notifyChange();
    return { type: 'DML', command: sql, message: 'Commit complete.' };
  }

  execSavepoint(sql) {
    const rest = sql.replace(/^SAVEPOINT\b/i, '').trim();
    if (!rest) {
      throw new OracleError('ORA-00905', 'missing keyword');
    }
    if (!/^[A-Z_][A-Z0-9_$#]*$/i.test(rest)) {
      if (/\s/.test(rest)) {
        throw new OracleError('ORA-00933', 'SQL command not properly ended');
      }
      throw new OracleError('ORA-00911', `invalid character in savepoint name '${rest}'`);
    }
    const spName = rest.toUpperCase();
    this.savepoints = this.savepoints.filter(sp => sp.name !== spName);
    this.savepoints.push({ name: spName, snapshot: JSON.stringify(this.db) });
    return { type: 'DML', command: sql, message: 'Savepoint created.' };
  }

  execReleaseSavepoint(sql) {
    const afterRelease = sql.replace(/^RELEASE\b/i, '').trim();
    if (!afterRelease) {
      throw new OracleError('ORA-00905', 'missing keyword');
    }
    const spToken = afterRelease.replace(/^SAVEPOINT\b/i, '').trim();
    if (!spToken) {
      throw new OracleError('ORA-00905', 'missing keyword');
    }
    if (/\s/.test(spToken)) {
      throw new OracleError('ORA-00933', 'SQL command not properly ended');
    }
    if (!/^[A-Z_][A-Z0-9_$#]*$/i.test(spToken)) {
      throw new OracleError('ORA-00911', `invalid character in savepoint name '${spToken}'`);
    }
    const spName = spToken.toUpperCase();
    const idx = this.savepoints.findIndex(sp => sp.name === spName);
    if (idx === -1) {
      throw new OracleError('ORA-01086', `savepoint '${spName}' never established in this session or is invalid`);
    }
    this.savepoints = this.savepoints.slice(0, idx);
    return { type: 'DML', command: sql, message: 'Savepoint released.' };
  }

  execRollback(sql) {
    const rest = sql.replace(/^ROLLBACK\b/i, '').trim();
    if (!rest || /^WORK$/i.test(rest)) {
      this.db = JSON.parse(this.committedDbSnapshot);
      this.savepoints = [];
      this.notifyChange();
      return { type: 'DML', command: sql, message: 'Rollback complete.' };
    }
    const toMatch = rest.match(/^(?:WORK\s+)?TO(?:\s+SAVEPOINT)?(?:\s+(.*))?$/i);
    if (!toMatch) {
      throw new OracleError('ORA-00933', 'SQL command not properly ended');
    }
    const spToken = (toMatch[1] || '').trim();
    if (!spToken) {
      throw new OracleError('ORA-00905', 'missing keyword');
    }
    if (/\s/.test(spToken)) {
      throw new OracleError('ORA-00933', 'SQL command not properly ended');
    }
    const spName = spToken.toUpperCase();
    const idx = this.savepoints.findIndex(sp => sp.name === spName);
    if (idx === -1) {
      throw new OracleError('ORA-01086', `savepoint '${spName}' never established in this session or is invalid`);
    }
    this.db = JSON.parse(this.savepoints[idx].snapshot);
    this.savepoints = this.savepoints.slice(0, idx + 1);
    this.notifyChange();
    return { type: 'DML', command: sql, message: 'Rollback complete.' };
  }

  // DDL: CREATE TABLE, CREATE VIEW
  execCreate(sql) {
    const viewMatch = sql.match(/^CREATE\s+(?:OR\s+REPLACE\s+)?VIEW\s+([a-zA-Z0-9_$#]+)\s+AS\s+([\s\S]+)$/i);
    if (viewMatch) {
      const viewName = viewMatch[1].toUpperCase();
      const selectQuery = viewMatch[2].trim();

      try {
        this.execSelect(selectQuery);
      } catch (e) {
        throw new OracleError('ORA-00942', `view query error: ${e.message}`);
      }

      if (!this.db.views) this.db.views = {};
      this.db.views[viewName] = {
        name: viewName,
        query: selectQuery
      };
      this.notifyChange();
      return {
        type: 'DDL',
        command: sql,
        message: 'View created.'
      };
    }

    // CREATE USER
    const createUserMatch = sql.match(/^CREATE\s+USER\s+([a-zA-Z0-9_$#]+)\s+IDENTIFIED\s+BY\s+(?:"([^"]+)"|([a-zA-Z0-9_$#]+))([\s\S]*)$/i);
    if (createUserMatch) {
      const username = createUserMatch[1].toUpperCase();
      const password = createUserMatch[2] || createUserMatch[3];
      const clauses = createUserMatch[4] || '';

      if (this.db.currentContainer === 'CDB$ROOT' && !username.startsWith('C##')) {
        throw new OracleError('ORA-65096', 'invalid common user or role name');
      }

      if (this.db.users?.[username]) {
        throw new OracleError('ORA-01920', `user name '${username}' conflicts with another user or role name`);
      }

      let defaultTs = 'USERS';
      const tsMatch = clauses.match(/DEFAULT\s+TABLESPACE\s+([a-zA-Z0-9_$#]+)/i);
      if (tsMatch) defaultTs = tsMatch[1].toUpperCase();

      let tempTs = 'TEMP';
      const tempMatch = clauses.match(/TEMPORARY\s+TABLESPACE\s+([a-zA-Z0-9_$#]+)/i);
      if (tempMatch) tempTs = tempMatch[1].toUpperCase();

      let quota = 'UNLIMITED';
      const quotaMatch = clauses.match(/QUOTA\s+([0-9]+[MKG]?|UNLIMITED)\s+ON/i);
      if (quotaMatch) quota = quotaMatch[1].toUpperCase();

      let status = 'OPEN';
      if (/ACCOUNT\s+LOCK\b/i.test(clauses)) status = 'LOCKED';

      if (!this.db.users) this.db.users = {};
      this.db.users[username] = {
        username,
        password,
        account_status: status,
        default_tablespace: defaultTs,
        temporary_tablespace: tempTs,
        quota,
        created: this.formatSysdate(),
        oracle_maintained: 'N'
      };

      this.notifyChange();
      return { type: 'DDL', command: sql, message: 'User created.' };
    }

    // CREATE ROLE
    const createRoleMatch = sql.match(/^CREATE\s+ROLE\s+([a-zA-Z0-9_$#]+)/i);
    if (createRoleMatch) {
      const roleName = createRoleMatch[1].toUpperCase();
      if (!this.db.roles) this.db.roles = {};
      this.db.roles[roleName] = [];
      this.notifyChange();
      return { type: 'DDL', command: sql, message: 'Role created.' };
    }

    // CREATE DATABASE / CREATE PLUGGABLE DATABASE
    const createDbMatch = sql.match(/^CREATE\s+(?:PLUGGABLE\s+)?DATABASE\s+([a-zA-Z0-9_$#]+)(?:\s+USER\s+([a-zA-Z0-9_$#]+)\s+IDENTIFIED\s+BY\s+(?:"([^"]+)"|([a-zA-Z0-9_$#]+)))?/i);
    if (createDbMatch) {
      const dbName = createDbMatch[1];
      const username = createDbMatch[2] || 'STUDENT';
      const password = createDbMatch[3] || createDbMatch[4] || 'password';
      this.createDatabase(dbName, username, password);
      return {
        type: 'DDL',
        command: sql,
        message: `Database '${dbName.toUpperCase()}' created.`
      };
    }

    // CREATE [OR REPLACE] FUNCTION
    if (/^CREATE\s+(?:OR\s+REPLACE\s+)?FUNCTION\b/i.test(sql.trim())) {
      return this.execCreateFunction(sql);
    }

    // CREATE [UNIQUE] INDEX
    if (/^CREATE\s+(?:UNIQUE\s+)?INDEX\b/i.test(sql.trim())) {
      return this.execCreateIndex(sql);
    }

    const tableMatch = sql.match(/^CREATE\s+TABLE\s+([a-zA-Z0-9_$#]+)\s*\(([\s\S]+)\)$/i);
    if (!tableMatch) {
      throw new OracleError('ORA-00901', 'invalid CREATE command syntax');
    }

    const tableName = tableMatch[1].toUpperCase();
    const active = (this.db.activeDatabase || 'SQL_CLASS').toUpperCase();
    this.ensureDatabases();
    const targetTables = this.db.databases[active] ? this.db.databases[active].tables : this.db.tables;

    if (targetTables[tableName]) {
      throw new OracleError('ORA-00955', 'name is already used by an existing object');
    }

    const { parts: colDefsRaw, hasTrailingComma } = this.splitColumnDefs(tableMatch[2]);
    const columns = [];
    const primaryKeys = [];
    const uniqueConstraints = [];

    for (let def of colDefsRaw) {
      def = def.trim();
      if (!def) continue;

      const pkMatch = def.match(/^CONSTRAINT\s+([a-zA-Z0-9_$#]+)\s+PRIMARY\s+KEY\s*\(([^)]+)\)$/i) ||
                      def.match(/^PRIMARY\s+KEY\s*\(([^)]+)\)$/i);
      if (pkMatch) {
        const pkCols = (pkMatch[2] || pkMatch[1]).split(',').map(c => c.trim().replace(/^"|"$/g, '').toUpperCase());
        primaryKeys.push(...pkCols);
        continue;
      }

      const tblUniqMatch = def.match(/^(?:CONSTRAINT\s+([a-zA-Z0-9_$#]+)\s+)?UNIQUE\s*\(([^)]+)\)$/i);
      if (tblUniqMatch) {
        const uqName = tblUniqMatch[1] ? tblUniqMatch[1].toUpperCase() : null;
        const uqCols = tblUniqMatch[2].split(',').map(c => c.trim().replace(/^"|"$/g, '').toUpperCase()).filter(Boolean);
        if (uqCols.length === 0) {
          throw new OracleError('ORA-00904', ': invalid identifier');
        }
        uniqueConstraints.push({ name: uqName, columns: uqCols });
        continue;
      }

      const fkMatch = def.match(/^(?:CONSTRAINT\s+([a-zA-Z0-9_$#]+)\s+)?FOREIGN\s+KEY\s*\(([^)]+)\)\s+REFERENCES\s+([a-zA-Z0-9_$#]+)(?:\s*\(([^)]+)\))?/i);
      if (fkMatch) {
        continue;
      }

      const nameMatch = def.match(/^("([^"]+)"|([a-zA-Z0-9_$#]+))\s+/);
      if (!nameMatch) {
        throw new OracleError('ORA-00904', `invalid column definition: ${def}`);
      }

      const colName = (nameMatch[2] || nameMatch[3]).toUpperCase();
      let rest = def.slice(nameMatch[0].length).trim();

      const typeMatch = rest.match(/^(VARCHAR2|VARCHAR|NVARCHAR2|CHAR|NCHAR|NUMBER|NUMERIC|DECIMAL|INT|INTEGER|SMALLINT|FLOAT|DATE|TIMESTAMP(?:\s+WITH(?:\s+LOCAL)?\s+TIME\s+ZONE)?|CLOB|BLOB|NCLOB|BFILE|RAW|ROWID|BOOLEAN)(?:\s*\(\s*\d+(?:\s*,\s*\d+)?(?:\s+(?:BYTE|CHAR))?\s*\))?/i);
      if (!typeMatch) {
        throw new OracleError('ORA-00902', `invalid datatype: ${rest}`);
      }

      const rawType = typeMatch[0].toUpperCase();
      const colType = rawType;
      rest = rest.slice(typeMatch[0].length).trim();

      let isPk = false;
      let isUnique = false;
      let nullable = true;
      let defaultValue = undefined;
      let hasDefault = false;

      while (rest.length > 0) {
        const defMatch = rest.match(/^DEFAULT\s+(DATE\s+'(?:[^']|'')*'|TIMESTAMP\s+'(?:[^']|'')*'|'(?:[^']|'')*'|-?\d+(?:\.\d+)?|NULL|SYSDATE|CURRENT_DATE|CURRENT_TIME|CURRENT_TIMESTAMP|SYSTIMESTAMP|LOCALTIMESTAMP|LOCALTIME|SESSIONTIMEZONE|DBTIMEZONE|USER|TRUE|FALSE|[a-zA-Z0-9_$#]+)/i);
        if (defMatch) {
          hasDefault = true;
          defaultValue = this.parseColumnDefaultValue(defMatch[1], colType);
          rest = rest.slice(defMatch[0].length).trim();
          continue;
        }

        const colPkMatch = rest.match(/^(?:CONSTRAINT\s+([a-zA-Z0-9_$#]+)\s+)?PRIMARY\s+KEY/i);
        if (colPkMatch) {
          isPk = true;
          nullable = false;
          rest = rest.slice(colPkMatch[0].length).trim();
          continue;
        }

        const notNullMatch = rest.match(/^(?:CONSTRAINT\s+([a-zA-Z0-9_$#]+)\s+)?NOT\s+NULL/i);
        if (notNullMatch) {
          nullable = false;
          rest = rest.slice(notNullMatch[0].length).trim();
          continue;
        }

        const nullMatch = rest.match(/^NULL\b/i);
        if (nullMatch) {
          nullable = true;
          rest = rest.slice(nullMatch[0].length).trim();
          continue;
        }

        const uniqMatch = rest.match(/^(?:CONSTRAINT\s+([a-zA-Z0-9_$#]+)\s+)?UNIQUE\b/i);
        if (uniqMatch) {
          isUnique = true;
          uniqueConstraints.push({
            name: uniqMatch[1] ? uniqMatch[1].toUpperCase() : null,
            columns: [colName]
          });
          rest = rest.slice(uniqMatch[0].length).trim();
          continue;
        }

        const checkMatch = rest.match(/^(?:CONSTRAINT\s+([a-zA-Z0-9_$#]+)\s+)?CHECK\s*\([^)]*\)/i);
        if (checkMatch) {
          rest = rest.slice(checkMatch[0].length).trim();
          continue;
        }

        const refMatch = rest.match(/^(?:CONSTRAINT\s+([a-zA-Z0-9_$#]+)\s+)?REFERENCES\s+[a-zA-Z0-9_$#]+(?:\s*\([^)]*\))?(?:\s+ON\s+DELETE\s+(?:CASCADE|SET\s+NULL))?/i);
        if (refMatch) {
          rest = rest.slice(refMatch[0].length).trim();
          continue;
        }

        const enableMatch = rest.match(/^(?:ENABLE|DISABLE)\b/i);
        if (enableMatch) {
          rest = rest.slice(enableMatch[0].length).trim();
          continue;
        }

        break;
      }

      if (rest.length > 0) {
        throw new OracleError('ORA-00907', 'missing right parenthesis');
      }

      columns.push({
        name: colName,
        type: rawType,
        isPk: isPk,
        isUnique: isUnique,
        nullable: nullable,
        hasDefault: hasDefault,
        defaultValue: defaultValue
      });
    }

    if (hasTrailingComma) {
      throw new OracleError('ORA-00904', ': invalid identifier');
    }

    for (const pk of primaryKeys) {
      const col = columns.find(c => c.name === pk);
      if (col) {
        col.isPk = true;
        col.nullable = false;
      }
    }

    // Validate all declared UNIQUE constraints upfront before storing table
    for (const uq of uniqueConstraints) {
      for (const colName of uq.columns) {
        const colMeta = columns.find(c => c.name === colName);
        if (!colMeta) {
          throw new OracleError('ORA-00904', `"${colName}": invalid identifier`);
        }
        if (uq.columns.length === 1) {
          colMeta.isUnique = true;
        }
      }
    }

    targetTables[tableName] = {
      name: tableName,
      columns: columns,
      rows: []
    };
    if (this.db.tables) {
      this.db.tables[tableName] = targetTables[tableName];
    }

    const targetDbObj = this.db.databases[active];
    const targetIndexes = targetDbObj ? (targetDbObj.indexes || (targetDbObj.indexes = {})) : this.getIndexes();
    for (const uq of uniqueConstraints) {
      this.registerUniqueConstraint(tableName, uq.columns, uq.name, targetIndexes, []);
    }

    this.notifyChange();
    return {
      type: 'DDL',
      command: sql,
      message: 'Table created.'
    };
  }

  registerUniqueConstraint(tableName, cols, constraintName = null, targetIndexes = null, rowsOverride = null) {
    const table = this.getTable(tableName);
    const indexes = targetIndexes || this.getIndexes();
    const upperCols = cols.map(c => c.toUpperCase());

    if (table) {
      for (const colName of upperCols) {
        if (!table.columns.some(c => c.name === colName)) {
          throw new OracleError('ORA-00904', `"${colName}": invalid identifier`);
        }
      }
    }

    let idxName = constraintName ? constraintName.toUpperCase() : `${tableName}_${upperCols.join('_')}_UQ`;
    if (constraintName && indexes[idxName]) {
      throw new OracleError('ORA-02264', 'name already used by an existing constraint');
    }
    let suffix = 1;
    while (indexes[idxName]) {
      suffix++;
      idxName = `${tableName}_${upperCols.join('_')}_UQ${suffix}`;
    }

    const rowsToCheck = rowsOverride !== null ? rowsOverride : (table ? table.rows : []);
    const seenKeys = new Set();
    for (const row of rowsToCheck) {
      const allNull = upperCols.every(c => row[c] === null || row[c] === undefined);
      if (allNull) continue;
      const key = upperCols.map(c => (row[c] === null || row[c] === undefined) ? '\x00NULL\x00' : String(row[c])).join('\x01');
      if (seenKeys.has(key)) {
        throw new OracleError('ORA-00001', `unique constraint (${idxName}) violated`);
      }
      seenKeys.add(key);
    }

    indexes[idxName] = {
      name: idxName,
      tableName,
      isUnique: true,
      isConstraint: true,
      columns: upperCols.map(c => ({ name: c, order: 'ASC' })),
      created: this.formatSysdate()
    };
    if (this.db.indexes) {
      this.db.indexes[idxName] = indexes[idxName];
    }
    return idxName;
  }

  execCreateIndex(sql) {
    const clean = sql.replace(/;+$/, '').trim();
    const createIndexRegex = /^CREATE\s+(UNIQUE\s+)?INDEX\s+(?:(?:"([^"]+)"|([a-zA-Z0-9_$#]+))\.)?(?:"([^"]+)"|([a-zA-Z0-9_$#]+))\s+ON\s+(?:(?:"([^"]+)"|([a-zA-Z0-9_$#]+))\.)?(?:"([^"]+)"|([a-zA-Z0-9_$#]+))\s*\(([\s\S]+?)\)(?:\s+[\s\S]*)?$/i;
    const match = clean.match(createIndexRegex);
    if (!match) {
      throw new OracleError('ORA-00901', 'invalid CREATE command syntax');
    }

    const isUnique = !!match[1];
    const indexName = (match[4] || match[5]).toUpperCase();
    const tableName = (match[8] || match[9]).toUpperCase();
    const colsPart = match[10].trim();

    if (!colsPart) {
      throw new OracleError('ORA-00904', ': invalid identifier');
    }

    const indexes = this.getIndexes();
    const tables = this.getTables();
    const views = this.getViews();

    if (indexes[indexName] || tables[indexName] || views[indexName]) {
      throw new OracleError('ORA-00955', 'name is already used by an existing object');
    }

    const table = this.getTable(tableName);
    if (!table) {
      throw new OracleError('ORA-00942', 'table or view does not exist');
    }

    // Parse columns: "col1 [ASC|DESC], col2 [ASC|DESC]"
    const rawCols = colsPart.split(',').map(c => c.trim());
    const parsedColumns = [];
    const seenCols = new Set();

    for (const rawCol of rawCols) {
      if (!rawCol) {
        throw new OracleError('ORA-00904', ': invalid identifier');
      }

      const colMatch = rawCol.match(/^(?:"([^"]+)"|([a-zA-Z0-9_$#]+))(?:\s+(ASC|DESC))?$/i);
      if (!colMatch) {
        throw new OracleError('ORA-00904', `"${rawCol}": invalid identifier`);
      }

      const colName = (colMatch[1] || colMatch[2]).toUpperCase();
      const colOrder = (colMatch[3] || 'ASC').toUpperCase();

      if (seenCols.has(colName)) {
        throw new OracleError('ORA-00957', 'duplicate column name');
      }
      seenCols.add(colName);

      const colMeta = table.columns.find(c => c.name === colName);
      if (!colMeta) {
        throw new OracleError('ORA-00904', `"${colName}": invalid identifier`);
      }

      parsedColumns.push({
        name: colName,
        order: colOrder
      });
    }

    // Check unique constraint across existing rows
    if (isUnique) {
      const seenKeys = new Set();
      for (const row of table.rows) {
        const allNull = parsedColumns.every(c => row[c.name] === null || row[c.name] === undefined);
        if (allNull) continue;

        const key = parsedColumns.map(c => {
          const v = row[c.name];
          return (v === null || v === undefined) ? '\x00NULL\x00' : String(v);
        }).join('\x01');

        if (seenKeys.has(key)) {
          throw new OracleError('ORA-00001', `unique constraint (${indexName}) violated`);
        }
        seenKeys.add(key);
      }
    }

    indexes[indexName] = {
      name: indexName,
      tableName: tableName,
      isUnique: isUnique,
      columns: parsedColumns,
      created: this.formatSysdate()
    };
    if (this.db.indexes) {
      this.db.indexes[indexName] = indexes[indexName];
    }

    this.notifyChange();
    return {
      type: 'DDL',
      command: sql,
      message: 'Index created.'
    };
  }

  execCreateFunction(sql) {
    const rawClean = sql.trim().replace(/;+\s*$/, '').trim();
    const headMatch = rawClean.match(
      /^CREATE\s+(OR\s+REPLACE\s+)?FUNCTION\s+(?:(?:"([^"]+)"|([a-zA-Z_][a-zA-Z0-9_$#]*))\.)?(?:"([^"]+)"|([a-zA-Z_][a-zA-Z0-9_$#]*))\s*([\s\S]*)$/i
    );
    if (!headMatch) {
      throw new OracleError('PLS-00103', 'Encountered invalid FUNCTION header');
    }

    const orReplace = Boolean(headMatch[1]);
    const funcName = (headMatch[4] || headMatch[5]).toUpperCase();
    let rest = headMatch[6].trim();

    if (ORACLE_RESERVED_WORDS.has(funcName)) {
      throw new OracleError('PLS-00103', `Encountered the symbol "${funcName}" when expecting an identifier`);
    }

    const tables = this.getTables();
    const views = this.getViews();
    const funcs = this.getFunctions();

    if (tables[funcName] || views[funcName]) {
      throw new OracleError('ORA-00955', 'name is already used by an existing object');
    }
    if (!orReplace && funcs[funcName]) {
      throw new OracleError('ORA-00955', 'name is already used by an existing object');
    }

    // Parse optional parameter list (Oracle forbids empty "()")
    const params = [];
    if (rest.startsWith('(')) {
      const closeIdx = this.findMatchingParen(rest, 0);
      if (closeIdx === -1) {
        throw new OracleError('PLS-00103', 'Encountered the symbol "EOF" when expecting ")"');
      }
      const paramsBody = rest.slice(1, closeIdx).trim();
      if (!paramsBody) {
        throw new OracleError('PLS-00103', 'Encountered the symbol ")" when expecting an identifier');
      }
      const seenParams = new Set();
      for (const rawParam of this.splitCommaExpressions(paramsBody)) {
        const pTrim = rawParam.trim();
        const pm = pTrim.match(
          /^(?:"([^"]+)"|([a-zA-Z_][a-zA-Z0-9_$#]*))\s+(?:(IN\s+OUT|IN|OUT)\s+)?([a-zA-Z_][a-zA-Z0-9_$#.]*(?:\s*%TYPE|\s+WITH(?:\s+LOCAL)?\s+TIME\s+ZONE)?)(\s*\([^)]*\))?(?:\s*(?::=|DEFAULT)\s*([\s\S]+))?$/i
        );
        if (!pm) {
          throw new OracleError('PLS-00103', `Invalid parameter declaration '${pTrim}'`);
        }
        const pName = (pm[1] || pm[2]).toUpperCase();
        if (seenParams.has(pName)) {
          throw new OracleError('PLS-00410', 'duplicate fields in RECORD,TABLE or argument list are not permitted');
        }
        seenParams.add(pName);

        const mode = pm[3] ? pm[3].toUpperCase().replace(/\s+/g, ' ') : 'IN';
        if (pm[5]) {
          throw new OracleError('PLS-00103', 'Encountered the symbol "(" when expecting one of the following: := . ) , @ % default');
        }
        const pType = pm[4].toUpperCase().replace(/\s+/g, ' ');
        const defaultExpr = pm[6] ? pm[6].trim() : null;
        if (defaultExpr && mode !== 'IN') {
          throw new OracleError('PLS-00230', 'OUT and IN OUT formal parameters may not have default expressions');
        }
        params.push({ name: pName, mode, type: pType, defaultExpr });
      }
      rest = rest.slice(closeIdx + 1).trim();
    }

    // Parse RETURN <datatype>
    const retMatch = rest.match(
      /^RETURN\s+([a-zA-Z_][a-zA-Z0-9_$#.]*(?:\s*%TYPE|\s+WITH(?:\s+LOCAL)?\s+TIME\s+ZONE)?)(\s*\([^)]*\))?\s*([\s\S]*)$/i
    );
    if (!retMatch) {
      throw new OracleError('PLS-00103', 'Expected RETURN datatype clause in FUNCTION header');
    }
    if (retMatch[2]) {
      throw new OracleError('PLS-00103', 'Encountered the symbol "(" when expecting one of the following: . @ % ; is authid');
    }
    const returnType = retMatch[1].toUpperCase().replace(/\s+/g, ' ');
    rest = retMatch[3].trim();

    let deterministic = false;
    while (rest.length > 0) {
      const optMatch = rest.match(/^(DETERMINISTIC|PIPELINED|PARALLEL_ENABLE|RESULT_CACHE)\b\s*/i);
      if (!optMatch) break;
      if (optMatch[1].toUpperCase() === 'DETERMINISTIC') deterministic = true;
      rest = rest.slice(optMatch[0].length).trim();
    }

    const isAsMatch = rest.match(/^(?:IS|AS)\b\s*([\s\S]*)$/i);
    if (!isAsMatch) {
      throw new OracleError('PLS-00103', 'Expected IS or AS in FUNCTION definition');
    }
    const bodyText = isAsMatch[1].trim();
    const beginIdx = this.findTopLevelKeywordIndex(bodyText, /^BEGIN\b/i);
    if (beginIdx === -1) {
      throw new OracleError('PLS-00103', 'Expected BEGIN block in FUNCTION body');
    }

    const declsStr = bodyText.slice(0, beginIdx).trim();
    const execSource = bodyText.slice(beginIdx).trim();
    const decls = this.parsePlSqlDeclarations(declsStr);
    const compiledBlock = this.parsePlSqlCompiledBlock(execSource, funcName);

    funcs[funcName] = {
      name: funcName,
      params,
      returnType,
      deterministic,
      decls,
      ast: compiledBlock,
      source: rawClean,
      created: this.formatSysdate()
    };
    if (this.db.functions) {
      this.db.functions[funcName] = funcs[funcName];
    }

    this.notifyChange();
    return {
      type: 'DDL',
      command: sql,
      message: 'Function created.'
    };
  }

  parsePlSqlDeclarations(declsStr) {
    const decls = [];
    if (!declsStr) return decls;

    // Split declarations by top-level semicolons
    const segments = [];
    let cur = '';
    let depth = 0;
    let inS = false;
    let inD = false;
    for (let i = 0; i < declsStr.length; i++) {
      const ch = declsStr[i];
      if (ch === "'" && !inD) {
        if (inS && declsStr[i + 1] === "'") { cur += "''"; i++; }
        else { inS = !inS; cur += ch; }
        continue;
      }
      if (ch === '"' && !inS) { inD = !inD; cur += ch; continue; }
      if (!inS && !inD) {
        if (ch === '(') depth++;
        else if (ch === ')' && depth > 0) depth--;
        else if (ch === ';' && depth === 0) {
          if (cur.trim()) segments.push(cur.trim());
          cur = '';
          continue;
        }
      }
      cur += ch;
    }
    if (cur.trim()) {
      throw new OracleError('PLS-00103', 'Missing ";" in declaration section');
    }

    for (const seg of segments) {
      const m = seg.match(
        /^(?:"([^"]+)"|([a-zA-Z_][a-zA-Z0-9_$#]*))\s+(?:(CONSTANT)\s+)?([a-zA-Z_][a-zA-Z0-9_$#.]*(?:\s*\([^)]*\))?(?:\s*%TYPE|\s+WITH(?:\s+LOCAL)?\s+TIME\s+ZONE)?)(?:\s+(NOT\s+NULL))?(?:\s*(?::=|DEFAULT)\s*([\s\S]+))?$/i
      );
      if (!m) {
        throw new OracleError('PLS-00103', `Invalid variable declaration '${seg}'`);
      }
      const name = (m[1] || m[2]).toUpperCase();
      const isConstant = Boolean(m[3]);
      const type = m[4].toUpperCase().replace(/\s+/g, ' ');
      const notNull = Boolean(m[5]);
      const defaultExpr = m[6] ? m[6].trim() : null;
      if (isConstant && !defaultExpr) {
        throw new OracleError('PLS-00322', `declaration of a constant '${name}' must contain an initialization assignment`);
      }
      if (notNull && !defaultExpr) {
        throw new OracleError('PLS-00218', `a variable declared NOT NULL must have an initialization assignment`);
      }
      decls.push({ name, isConstant, type, notNull, defaultExpr });
    }
    return decls;
  }

  tokenizePlSql(source) {
    const tokens = [];
    let i = 0;
    const len = source.length;
    while (i < len) {
      if (/\s/.test(source[i])) { i++; continue; }

      if (source[i] === "'") {
        const start = i;
        i++;
        let val = '';
        while (i < len) {
          if (source[i] === "'") {
            if (source[i + 1] === "'") { val += "'"; i += 2; continue; }
            i++;
            break;
          }
          val += source[i++];
        }
        tokens.push({ type: 'STR', raw: source.slice(start, i), val, upper: val, start, end: i });
        continue;
      }

      if (source[i] === '"') {
        const start = i;
        i++;
        let val = '';
        while (i < len && source[i] !== '"') val += source[i++];
        if (source[i] === '"') i++;
        tokens.push({ type: 'IDENT_Q', raw: source.slice(start, i), val, upper: val.toUpperCase(), start, end: i });
        continue;
      }

      const two = source.slice(i, i + 2);
      if (two === ':=') { tokens.push({ type: 'ASSIGN', raw: ':=', upper: ':=', start: i, end: i + 2 }); i += 2; continue; }
      if (two === '=>') { tokens.push({ type: 'ARROW', raw: '=>', upper: '=>', start: i, end: i + 2 }); i += 2; continue; }
      if (two === '..') { tokens.push({ type: 'DOTDOT', raw: '..', upper: '..', start: i, end: i + 2 }); i += 2; continue; }
      if (['<=', '>=', '!=', '<>', '^=', '~=', '||'].includes(two)) {
        tokens.push({ type: 'OP', raw: two, upper: two, start: i, end: i + 2 });
        i += 2;
        continue;
      }

      const ch = source[i];
      if (ch === ';') { tokens.push({ type: 'SEMI', raw: ';', upper: ';', start: i, end: i + 1 }); i++; continue; }
      if (ch === ',') { tokens.push({ type: 'COMMA', raw: ',', upper: ',', start: i, end: i + 1 }); i++; continue; }
      if (ch === '(') { tokens.push({ type: 'LP', raw: '(', upper: '(', start: i, end: i + 1 }); i++; continue; }
      if (ch === ')') { tokens.push({ type: 'RP', raw: ')', upper: ')', start: i, end: i + 1 }); i++; continue; }
      if (ch === '.') { tokens.push({ type: 'DOT', raw: '.', upper: '.', start: i, end: i + 1 }); i++; continue; }
      if (['+', '-', '*', '/', '=', '<', '>'].includes(ch)) {
        tokens.push({ type: 'OP', raw: ch, upper: ch, start: i, end: i + 1 });
        i++;
        continue;
      }

      if (/[0-9]/.test(ch)) {
        const start = i;
        while (i < len && /[0-9.]/.test(source[i]) && source.slice(i, i + 2) !== '..') i++;
        const raw = source.slice(start, i);
        tokens.push({ type: 'NUM', raw, upper: raw, start, end: i });
        continue;
      }

      if (/[a-zA-Z_]/.test(ch)) {
        const start = i;
        while (i < len && /[a-zA-Z0-9_$#]/.test(source[i])) i++;
        const raw = source.slice(start, i);
        tokens.push({ type: 'WORD', raw, upper: raw.toUpperCase(), start, end: i });
        continue;
      }

      throw new OracleError('PLS-00103', `Encountered the symbol "${ch}"`);
    }
    return tokens;
  }

  parsePlSqlCompiledBlock(execSource, funcName) {
    const tokens = this.tokenizePlSql(execSource);
    let pos = 0;

    const peek = (offset = 0) => tokens[pos + offset] || null;
    const consume = (expectedUpper = null) => {
      const tok = tokens[pos];
      if (!tok) throw new OracleError('PLS-00103', 'Encountered the symbol "end-of-file"');
      if (expectedUpper && tok.upper !== expectedUpper) {
        throw new OracleError('PLS-00103', `Encountered the symbol "${tok.raw}" when expecting "${expectedUpper}"`);
      }
      pos++;
      return tok;
    };

    const readUntilTopKeywords = (stopSet) => {
      let depth = 0;
      const startTok = peek();
      if (!startTok) throw new OracleError('PLS-00103', 'Encountered the symbol "end-of-file"');
      let lastEnd = startTok.start;
      while (pos < tokens.length) {
        const tok = peek();
        if (tok.type === 'LP') depth++;
        else if (tok.type === 'RP') {
          if (depth === 0 && stopSet.has('RP')) break;
          if (depth > 0) depth--;
        } else if (depth === 0 && stopSet.has(tok.upper)) {
          break;
        }
        lastEnd = tok.end;
        pos++;
      }
      return execSource.slice(startTok.start, lastEnd).trim();
    };

    const parseBlock = (isRoot) => {
      consume('BEGIN');
      const stmts = parseStmtList(new Set(['END', 'EXCEPTION']));
      if (stmts.length === 0) {
        const tok = peek();
        throw new OracleError('PLS-00103', `Encountered the symbol "${tok ? tok.raw : 'END'}" when expecting one of the following: ( begin case declare exit for goto if loop mod null pragma raise return select update while with`);
      }
      const handlers = [];
      if (peek() && peek().upper === 'EXCEPTION') {
        consume('EXCEPTION');
        while (peek() && peek().upper === 'WHEN') {
          consume('WHEN');
          const excNames = [];
          while (peek()) {
            const nt = consume();
            excNames.push(nt.upper);
            if (peek() && peek().upper === 'OR') { consume('OR'); continue; }
            break;
          }
          consume('THEN');
          const hStmts = parseStmtList(new Set(['WHEN', 'END']));
          if (hStmts.length === 0) {
            throw new OracleError('PLS-00103', 'Empty EXCEPTION WHEN handler');
          }
          handlers.push({ exceptions: excNames, stmts: hStmts });
        }
      }
      consume('END');
      if (isRoot) {
        if (peek() && peek().type !== 'SEMI') {
          const endId = consume();
          if (endId.upper !== funcName) {
            throw new OracleError('PLS-00113', `END identifier '${endId.upper}' must match '${funcName}'`);
          }
        }
        if (peek() && peek().type === 'SEMI') consume(';');
        if (peek()) {
          throw new OracleError('PLS-00103', `Encountered the symbol "${peek().raw}" after END`);
        }
      } else {
        if (peek() && peek().type !== 'SEMI') consume();
        consume(';');
      }
      return { type: 'BLOCK', decls: [], stmts, handlers };
    };

    const parseStmtList = (stopKeywords) => {
      const list = [];
      while (peek()) {
        if (stopKeywords.has(peek().upper)) break;
        list.push(parseStmt());
      }
      return list;
    };

    const parseStmt = () => {
      const tok = peek();
      if (!tok) throw new OracleError('PLS-00103', 'Unexpected end of PL/SQL block');

      if (tok.upper === 'NULL') {
        consume('NULL');
        consume(';');
        return { type: 'NULL' };
      }

      if (tok.upper === 'RETURN') {
        consume('RETURN');
        if (!peek() || peek().type === 'SEMI') {
          throw new OracleError('PLS-00503', 'A RETURN statement must contain an expression');
        }
        const expr = readUntilTopKeywords(new Set([';']));
        consume(';');
        return { type: 'RETURN', expr };
      }

      if (tok.upper === 'EXIT' || tok.upper === 'CONTINUE') {
        const kw = consume().upper;
        let cond = null;
        if (peek() && peek().upper === 'WHEN') {
          consume('WHEN');
          cond = readUntilTopKeywords(new Set([';']));
        }
        consume(';');
        return { type: kw, cond };
      }

      if (tok.upper === 'IF') {
        consume('IF');
        const branches = [];
        const cond0 = readUntilTopKeywords(new Set(['THEN']));
        consume('THEN');
        branches.push({ cond: cond0, stmts: parseStmtList(new Set(['ELSIF', 'ELSE', 'END'])) });
        while (peek() && peek().upper === 'ELSIF') {
          consume('ELSIF');
          const c = readUntilTopKeywords(new Set(['THEN']));
          consume('THEN');
          branches.push({ cond: c, stmts: parseStmtList(new Set(['ELSIF', 'ELSE', 'END'])) });
        }
        let elseStmts = [];
        if (peek() && peek().upper === 'ELSE') {
          consume('ELSE');
          elseStmts = parseStmtList(new Set(['END']));
        }
        consume('END');
        consume('IF');
        consume(';');
        return { type: 'IF', branches, elseStmts };
      }

      if (tok.upper === 'CASE') {
        consume('CASE');
        let selector = null;
        if (peek() && peek().upper !== 'WHEN') {
          selector = readUntilTopKeywords(new Set(['WHEN']));
        }
        const branches = [];
        while (peek() && peek().upper === 'WHEN') {
          consume('WHEN');
          const whenExpr = readUntilTopKeywords(new Set(['THEN']));
          consume('THEN');
          branches.push({ whenExpr, stmts: parseStmtList(new Set(['WHEN', 'ELSE', 'END'])) });
        }
        if (branches.length === 0) {
          throw new OracleError('PLS-00103', 'Expected WHEN inside CASE statement');
        }
        let elseStmts = [];
        if (peek() && peek().upper === 'ELSE') {
          consume('ELSE');
          elseStmts = parseStmtList(new Set(['END']));
        }
        consume('END');
        consume('CASE');
        consume(';');
        return { type: 'CASE', selector, branches, elseStmts };
      }

      if (tok.upper === 'LOOP') {
        consume('LOOP');
        const stmts = parseStmtList(new Set(['END']));
        consume('END');
        consume('LOOP');
        consume(';');
        return { type: 'LOOP', stmts };
      }

      if (tok.upper === 'WHILE') {
        consume('WHILE');
        const cond = readUntilTopKeywords(new Set(['LOOP']));
        consume('LOOP');
        const stmts = parseStmtList(new Set(['END']));
        consume('END');
        consume('LOOP');
        consume(';');
        return { type: 'WHILE', cond, stmts };
      }

      if (tok.upper === 'FOR') {
        consume('FOR');
        const iterTok = consume();
        consume('IN');
        let reverse = false;
        if (peek() && peek().upper === 'REVERSE') {
          consume('REVERSE');
          reverse = true;
        }
        const lowExpr = readUntilTopKeywords(new Set(['..']));
        consume('..');
        const highExpr = readUntilTopKeywords(new Set(['LOOP']));
        consume('LOOP');
        const stmts = parseStmtList(new Set(['END']));
        consume('END');
        consume('LOOP');
        consume(';');
        return { type: 'FOR', iterVar: iterTok.upper, reverse, lowExpr, highExpr, stmts };
      }

      if (tok.upper === 'BEGIN') {
        return parseBlock(false);
      }

      if (tok.upper === 'SELECT') {
        const stmtText = readUntilTopKeywords(new Set([';']));
        consume(';');
        const intoIdx = this.findTopLevelKeywordIndex(stmtText, /^INTO\b/i);
        if (intoIdx === -1) {
          throw new OracleError('PLS-00428', 'an INTO clause is expected in this SELECT statement');
        }
        const selectPart = stmtText.slice(0, intoIdx).trim();
        const afterInto = stmtText.slice(intoIdx + 4).trim();
        const fromIdx = this.findTopLevelKeywordIndex(afterInto, /^FROM\b/i);
        const targetPart = (fromIdx === -1 ? afterInto : afterInto.slice(0, fromIdx)).trim();
        const restSql = fromIdx === -1 ? '' : afterInto.slice(fromIdx).trim();
        const targets = this.splitCommaExpressions(targetPart).map(t => t.trim().toUpperCase());
        const rewrittenSql = `${selectPart}${restSql ? ' ' + restSql : ''}`;
        return { type: 'SELECT_INTO', selectSql: rewrittenSql, targets };
      }

      if (tok.type === 'WORD' || tok.type === 'IDENT_Q') {
        const targetTok = consume();
        const nextTok = peek();
        if (!nextTok || nextTok.type !== 'ASSIGN') {
          throw new OracleError('PLS-00103', `Encountered the symbol "${nextTok ? nextTok.raw : 'EOF'}" when expecting ":="`);
        }
        consume(':=');
        const expr = readUntilTopKeywords(new Set([';']));
        consume(';');
        return { type: 'ASSIGN', target: targetTok.upper, expr };
      }

      throw new OracleError('PLS-00103', `Encountered the symbol "${tok.raw}"`);
    };

    return parseBlock(true);
  }

  executeStoredFunction(fnDef, argsStr, callerRow = null) {
    if (this._plsqlCallDepth >= 200) {
      throw new OracleError('ORA-00036', 'maximum number of recursive SQL levels (200) exceeded');
    }

    if (fnDef.params.some(p => p.mode !== 'IN')) {
      throw new OracleError('ORA-06572', `Function ${fnDef.name} has out arguments`);
    }

    const rawArgs = argsStr && argsStr.trim() ? this.splitCommaExpressions(argsStr) : [];
    const boundArgs = new Array(fnDef.params.length).fill(undefined);
    let seenNamed = false;

    for (let idx = 0; idx < rawArgs.length; idx++) {
      const argText = rawArgs[idx].trim();
      const arrowIdx = this.findTopLevelKeywordIndex(argText, /^=>/);
      // findTopLevelKeywordIndex checks identifier boundary, scan '=>' manually outside quotes/parens
      let namedMatch = null;
      let d = 0, inS = false, inD = false;
      for (let c = 0; c < argText.length - 1; c++) {
        const ch = argText[c];
        if (ch === "'" && !inD) { if (inS && argText[c + 1] === "'") c++; else inS = !inS; continue; }
        if (ch === '"' && !inS) { inD = !inD; continue; }
        if (inS || inD) continue;
        if (ch === '(') d++;
        else if (ch === ')' && d > 0) d--;
        else if (d === 0 && argText[c] === '=' && argText[c + 1] === '>') {
          namedMatch = {
            name: argText.slice(0, c).trim().replace(/^"|"$/g, '').toUpperCase(),
            expr: argText.slice(c + 2).trim()
          };
          break;
        }
      }

      if (namedMatch) {
        seenNamed = true;
        const pIdx = fnDef.params.findIndex(p => p.name === namedMatch.name);
        if (pIdx === -1) {
          throw new OracleError('ORA-06553', `PLS-306: wrong number or types of arguments in call to '${fnDef.name}'`);
        }
        boundArgs[pIdx] = this.evaluateExpressionWithMeta(namedMatch.expr, callerRow);
      } else {
        if (seenNamed) {
          throw new OracleError('ORA-06553', `PLS-312: a positional parameter association may not follow a named association`);
        }
        if (idx >= fnDef.params.length) {
          throw new OracleError('ORA-06553', `PLS-306: wrong number or types of arguments in call to '${fnDef.name}'`);
        }
        boundArgs[idx] = this.evaluateExpressionWithMeta(argText, callerRow);
      }
    }

    const env = {};
    const envMeta = {};
    const makeEnvRow = () => {
      const r = { ...env };
      Object.defineProperty(r, '__plsqlMeta', { value: envMeta, enumerable: false, configurable: true });
      return r;
    };
    const setVar = (name, valMeta, declInfo = null) => {
      const upper = name.toUpperCase();
      if (declInfo && declInfo.notNull && (valMeta.value === null || valMeta.value === undefined)) {
        throw new OracleError('ORA-06502', 'PL/SQL: numeric or value error: NULL value cannot be assigned to NOT NULL variable');
      }
      env[upper] = valMeta.value;
      envMeta[upper] = valMeta;
    };

    for (let i = 0; i < fnDef.params.length; i++) {
      const p = fnDef.params[i];
      let argMeta = boundArgs[i];
      if (argMeta === undefined) {
        if (p.defaultExpr !== null) {
          argMeta = this.evaluateExpressionWithMeta(p.defaultExpr, makeEnvRow());
        } else {
          throw new OracleError('ORA-06553', `PLS-306: wrong number or types of arguments in call to '${fnDef.name}'`);
        }
      }
      setVar(p.name, argMeta);
    }

    const varMetaMap = new Map();
    for (const p of fnDef.params) {
      varMetaMap.set(p.name, { isConstant: p.mode === 'IN', notNull: false, type: p.type, isParam: true });
    }
    for (const d of fnDef.decls || []) {
      varMetaMap.set(d.name, { isConstant: d.isConstant, notNull: d.notNull, type: d.type, isParam: false });
      const initMeta = d.defaultExpr !== null
        ? this.evaluateExpressionWithMeta(d.defaultExpr, makeEnvRow())
        : { value: null, isDate: false, dateObj: null, hasTime: false };
      setVar(d.name, initMeta, d);
    }

    const matchException = (err, handlerNames) => {
      if (handlerNames.includes('OTHERS')) return true;
      const code = (err instanceof OracleError) ? err.code : '';
      const map = {
        NO_DATA_FOUND: 'ORA-01403',
        TOO_MANY_ROWS: 'ORA-01422',
        ZERO_DIVIDE: 'ORA-01476',
        DUP_VAL_ON_INDEX: 'ORA-00001'
      };
      for (const h of handlerNames) {
        if (h === 'VALUE_ERROR' && (code === 'ORA-06502' || code === 'ORA-01722')) return true;
        if (map[h] && map[h] === code) return true;
      }
      return false;
    };

    let loopOps = 0;
    const MAX_LOOP_ITERS = 10000;

    const runStmts = (stmts) => {
      for (const stmt of stmts) {
        if (stmt.type === 'NULL') continue;

        if (stmt.type === 'RETURN') {
          const retMeta = this.evaluateExpressionWithMeta(stmt.expr, makeEnvRow());
          return { kind: 'RETURN', meta: retMeta };
        }

        if (stmt.type === 'EXIT' || stmt.type === 'CONTINUE') {
          if (!stmt.cond || this.evalLogicalExpression(stmt.cond, makeEnvRow())) {
            return { kind: stmt.type };
          }
          continue;
        }

        if (stmt.type === 'ASSIGN') {
          const vInfo = varMetaMap.get(stmt.target);
          if (!vInfo) {
            throw new OracleError('PLS-00201', `identifier '${stmt.target}' must be declared`);
          }
          if (vInfo.isConstant) {
            throw new OracleError('PLS-00363', `expression '${stmt.target}' cannot be used as an assignment target`);
          }
          const valMeta = this.evaluateExpressionWithMeta(stmt.expr, makeEnvRow());
          setVar(stmt.target, valMeta, vInfo);
          continue;
        }

        if (stmt.type === 'IF') {
          let executed = false;
          for (const br of stmt.branches) {
            if (this.evalLogicalExpression(br.cond, makeEnvRow())) {
              executed = true;
              const sig = runStmts(br.stmts);
              if (sig) return sig;
              break;
            }
          }
          if (!executed && stmt.elseStmts.length > 0) {
            const sig = runStmts(stmt.elseStmts);
            if (sig) return sig;
          }
          continue;
        }

        if (stmt.type === 'CASE') {
          let executed = false;
          const selVal = stmt.selector !== null ? this.evaluateExpression(stmt.selector, makeEnvRow()) : null;
          for (const br of stmt.branches) {
            const condMatch = stmt.selector !== null
              ? (this.evaluateExpression(br.whenExpr, makeEnvRow()) == selVal && selVal !== null)
              : this.evalLogicalExpression(br.whenExpr, makeEnvRow());
            if (condMatch) {
              executed = true;
              const sig = runStmts(br.stmts);
              if (sig) return sig;
              break;
            }
          }
          if (!executed && stmt.elseStmts.length > 0) {
            const sig = runStmts(stmt.elseStmts);
            if (sig) return sig;
          }
          continue;
        }

        if (stmt.type === 'LOOP' || stmt.type === 'WHILE') {
          while (true) {
            if (++loopOps > MAX_LOOP_ITERS) {
              throw new OracleError('ORA-01013', 'PL/SQL loop exceeded maximum iteration limit (10000)');
            }
            if (stmt.type === 'WHILE' && !this.evalLogicalExpression(stmt.cond, makeEnvRow())) break;
            const sig = runStmts(stmt.stmts);
            if (sig) {
              if (sig.kind === 'RETURN') return sig;
              if (sig.kind === 'EXIT') break;
              if (sig.kind === 'CONTINUE') continue;
            }
          }
          continue;
        }

        if (stmt.type === 'FOR') {
          const lowVal = this.toOracleNumber(this.evaluateExpression(stmt.lowExpr, makeEnvRow()));
          const highVal = this.toOracleNumber(this.evaluateExpression(stmt.highExpr, makeEnvRow()));
          const prevVal = env[stmt.iterVar];
          const prevMeta = envMeta[stmt.iterVar];
          const prevInfo = varMetaMap.get(stmt.iterVar);
          varMetaMap.set(stmt.iterVar, { isConstant: true, notNull: true, type: 'INTEGER', isParam: false });
          try {
            const step = stmt.reverse ? -1 : 1;
            const start = stmt.reverse ? Math.trunc(highVal) : Math.trunc(lowVal);
            const end = stmt.reverse ? Math.trunc(lowVal) : Math.trunc(highVal);
            for (let k = start; stmt.reverse ? k >= end : k <= end; k += step) {
              if (++loopOps > MAX_LOOP_ITERS) {
                throw new OracleError('ORA-01013', 'PL/SQL loop exceeded maximum iteration limit (10000)');
              }
              env[stmt.iterVar] = k;
              envMeta[stmt.iterVar] = { value: k, isDate: false, dateObj: null, hasTime: false };
              const sig = runStmts(stmt.stmts);
              if (sig) {
                if (sig.kind === 'RETURN') return sig;
                if (sig.kind === 'EXIT') break;
                if (sig.kind === 'CONTINUE') continue;
              }
            }
          } finally {
            if (prevInfo !== undefined) {
              varMetaMap.set(stmt.iterVar, prevInfo);
              env[stmt.iterVar] = prevVal;
              envMeta[stmt.iterVar] = prevMeta;
            } else {
              varMetaMap.delete(stmt.iterVar);
              delete env[stmt.iterVar];
              delete envMeta[stmt.iterVar];
            }
          }
          continue;
        }

        if (stmt.type === 'SELECT_INTO') {
          const res = this.execSelect(stmt.selectSql, makeEnvRow());
          if (res.rows.length === 0) {
            throw new OracleError('ORA-01403', 'no data found');
          }
          if (res.rows.length > 1) {
            throw new OracleError('ORA-01422', 'exact fetch returns more than requested number of rows');
          }
          if (stmt.targets.length !== res.columns.length) {
            throw new OracleError(stmt.targets.length < res.columns.length ? 'ORA-00913' : 'ORA-00947', 'SELECT INTO column count mismatch');
          }
          const rowVals = res.rowArrays ? res.rowArrays[0] : res.columns.map(c => res.rows[0][c]);
          for (let t = 0; t < stmt.targets.length; t++) {
            const vInfo = varMetaMap.get(stmt.targets[t]);
            if (!vInfo) throw new OracleError('PLS-00201', `identifier '${stmt.targets[t]}' must be declared`);
            if (vInfo.isConstant) throw new OracleError('PLS-00363', `expression '${stmt.targets[t]}' cannot be used as an assignment target`);
            const v = rowVals[t];
            const dObj = (typeof v === 'string' && /^\d{1,2}-[A-Za-z]{3}-\d{2,4}/.test(v)) ? this.parseOracleDate(v) : null;
            setVar(stmt.targets[t], { value: v, isDate: Boolean(dObj), dateObj: dObj, hasTime: Boolean(dObj && this.hasTimeComponent(v)) }, vInfo);
          }
          continue;
        }

        if (stmt.type === 'BLOCK') {
          const sig = runBlock(stmt);
          if (sig) return sig;
        }
      }
      return null;
    };

    const runBlock = (blk) => {
      try {
        return runStmts(blk.stmts);
      } catch (err) {
        if (blk.handlers && blk.handlers.length > 0) {
          for (const h of blk.handlers) {
            if (matchException(err, h.exceptions)) {
              return runStmts(h.stmts);
            }
          }
        }
        throw err;
      }
    };

    this._plsqlCallDepth++;
    try {
      const sig = runBlock(fnDef.ast);
      if (!sig || sig.kind !== 'RETURN') {
        throw new OracleError('ORA-06503', 'PL/SQL: Function returned without value');
      }
      const resMeta = sig.meta;
      if (resMeta.value === null || resMeta.value === undefined) {
        return { value: null, isDate: false, dateObj: null, hasTime: false };
      }
      const retGroup = this.mapOracleTypeGroup(fnDef.returnType);
      if (retGroup === 'NUMBER') {
        const n = Number(resMeta.value);
        if (isNaN(n)) {
          throw new OracleError('ORA-06502', 'PL/SQL: numeric or value error: character to number conversion error');
        }
        const finalNum = /^(?:INTEGER|INT|SMALLINT|PLS_INTEGER|BINARY_INTEGER)\b/.test(fnDef.returnType)
          ? Math.round(n)
          : this.cleanNumber(n);
        return { value: finalNum, isDate: false, dateObj: null, hasTime: false };
      }
      if (retGroup === 'CHAR') {
        return { value: String(resMeta.value), isDate: false, dateObj: null, hasTime: false };
      }
      if (retGroup === 'DATE') {
        if (resMeta.isDate && resMeta.dateObj) return resMeta;
        const parsed = this.parseOracleDate(resMeta.value);
        if (!parsed) throw new OracleError('ORA-01858', 'a non-numeric character was found where a numeric was expected');
        const hasTime = fnDef.returnType.startsWith('TIMESTAMP') || this.hasTimeComponent(resMeta.value);
        return {
          value: hasTime ? this.formatCurrentTimestamp(fnDef.returnType.includes('TIME ZONE'), parsed) : this.formatCurrentDate(parsed),
          isDate: true,
          dateObj: parsed,
          hasTime
        };
      }
      return resMeta;
    } finally {
      this._plsqlCallDepth--;
    }
  }

  splitColumnDefs(str) {
    const trimmed = str.trim();
    if (trimmed.startsWith(',')) {
      throw new OracleError('ORA-00904', ': invalid identifier');
    }
    const hasTrailingComma = trimmed.endsWith(',');

    const parts = [];
    let current = '';
    let parenCount = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str[i];
      if (char === '(') parenCount++;
      else if (char === ')') parenCount--;

      if (char === ',' && parenCount === 0) {
        if (!current.trim()) {
          throw new OracleError('ORA-00904', ': invalid identifier');
        }
        parts.push(current.trim());
        current = '';
      } else {
        current += char;
      }
    }
    if (current.trim()) {
      parts.push(current.trim());
    }
    return { parts, hasTrailingComma };
  }

  // DDL: DROP TABLE, DROP VIEW, TRUNCATE, ALTER
  execDrop(sql) {
    const clean = sql.replace(/;+$/, '').trim();

    const dropUserMatch = clean.match(/^DROP\s+USER\s+([a-zA-Z0-9_$#]+)(?:\s+CASCADE)?/i);
    if (dropUserMatch) {
      const username = dropUserMatch[1].toUpperCase();
      if (!this.db.users?.[username]) {
        throw new OracleError('ORA-01918', `user '${username}' does not exist`);
      }
      delete this.db.users[username];
      if (this.db.userPrivileges?.[username]) delete this.db.userPrivileges[username];
      if (this.db.userRoles?.[username]) delete this.db.userRoles[username];
      if (this.db.currentUser === username) this.db.currentUser = 'SYS';
      this.notifyChange();
      return { type: 'DDL', command: sql, message: 'User dropped.' };
    }

    const dropRoleMatch = clean.match(/^DROP\s+ROLE\s+([a-zA-Z0-9_$#]+)/i);
    if (dropRoleMatch) {
      const roleName = dropRoleMatch[1].toUpperCase();
      if (!this.db.roles?.[roleName]) {
        throw new OracleError('ORA-01919', `role '${roleName}' does not exist`);
      }
      delete this.db.roles[roleName];
      this.notifyChange();
      return { type: 'DDL', command: sql, message: 'Role dropped.' };
    }

    const dropViewMatch = clean.match(/^DROP\s+VIEW\s+([a-zA-Z0-9_$#]+)/i);
    if (dropViewMatch) {
      const viewName = dropViewMatch[1].toUpperCase();
      if (!this.db.views || !this.db.views[viewName]) {
        throw new OracleError('ORA-00942', 'table or view does not exist');
      }
      delete this.db.views[viewName];
      this.notifyChange();
      return { type: 'DDL', command: sql, message: 'View dropped.' };
    }

    const dropFnMatch = clean.match(/^DROP\s+FUNCTION\s+(?:([a-zA-Z0-9_$#]+)\.)?([a-zA-Z0-9_$#]+)\s*$/i);
    if (dropFnMatch) {
      const fnName = dropFnMatch[2].toUpperCase();
      const funcs = this.getFunctions();
      if (!funcs[fnName]) {
        throw new OracleError('ORA-04043', `object ${fnName} does not exist`);
      }
      delete funcs[fnName];
      if (this.db.functions && this.db.functions[fnName]) {
        delete this.db.functions[fnName];
      }
      this.notifyChange();
      return { type: 'DDL', command: sql, message: 'Function dropped.' };
    }

    const dropDbMatch = clean.match(/^DROP\s+DATABASE\s+([a-zA-Z0-9_$#]+)/i);
    if (dropDbMatch) {
      const dbName = dropDbMatch[1].toUpperCase();
      this.ensureDatabases();
      if (!this.db.databases[dbName]) {
        throw new OracleError('ORA-01501', `database '${dropDbMatch[1]}' does not exist`);
      }
      if (this.db.activeDatabase === dbName) {
        this.db.activeDatabase = 'SQL_CLASS';
      }
      delete this.db.databases[dbName];
      this.notifyChange();
      return { type: 'DDL', command: sql, message: 'Database dropped.' };
    }

    const dropIndexMatch = clean.match(/^DROP\s+INDEX\s+(?:(?:"([^"]+)"|([a-zA-Z0-9_$#]+))\.)?(?:"([^"]+)"|([a-zA-Z0-9_$#]+))(?:\s+.*)?$/i);
    if (dropIndexMatch) {
      return this.execDropIndex(clean, dropIndexMatch);
    }

    const dropTableMatch = clean.match(/^DROP\s+TABLE\s+([a-zA-Z0-9_$#]+)(?:\s+PURGE)?(?:\s+CASCADE\s+CONSTRAINTS)?/i);
    if (dropTableMatch) {
      const tableName = dropTableMatch[1].toUpperCase();
      const active = (this.db.activeDatabase || 'SQL_CLASS').toUpperCase();
      this.ensureDatabases();
      const targetTables = this.db.databases[active] ? this.db.databases[active].tables : this.db.tables;

      if (!targetTables[tableName]) {
        throw new OracleError('ORA-00942', 'table or view does not exist');
      }
      delete targetTables[tableName];
      if (this.db.tables && this.db.tables[tableName]) {
        delete this.db.tables[tableName];
      }

      // Clean up indexes associated with this table
      const indexes = this.getIndexes();
      for (const idxName of Object.keys(indexes)) {
        if (indexes[idxName].tableName === tableName) {
          delete indexes[idxName];
          if (this.db.indexes && this.db.indexes[idxName]) {
            delete this.db.indexes[idxName];
          }
        }
      }

      this.notifyChange();
      return { type: 'DDL', command: sql, message: 'Table dropped.' };
    }

    const dropMatch = clean.match(/^DROP\s+([a-zA-Z0-9_$#]+)/i);
    if (dropMatch) {
      const kw = dropMatch[1].toUpperCase();
      const validKeywords = ['TABLE', 'VIEW', 'USER', 'ROLE', 'SEQUENCE', 'INDEX', 'TRIGGER', 'PROCEDURE', 'FUNCTION', 'PACKAGE', 'SYNONYM', 'DATABASE', 'TABLESPACE'];
      if (!validKeywords.includes(kw)) {
        throw new OracleError('ORA-00950', `invalid DROP option (TABLE keyword must be used, e.g., 'DROP TABLE ${dropMatch[1]}')`);
      }
    }

    throw new OracleError('ORA-00901', 'invalid DROP command syntax');
  }

  execDropIndex(sql, match) {
    const indexName = (match[3] || match[4]).toUpperCase();
    const indexes = this.getIndexes();

    if (!indexes[indexName]) {
      throw new OracleError('ORA-01418', 'specified index does not exist');
    }

    delete indexes[indexName];
    if (this.db.indexes && this.db.indexes[indexName]) {
      delete this.db.indexes[indexName];
    }

    this.notifyChange();
    return {
      type: 'DDL',
      command: sql,
      message: 'Index dropped.'
    };
  }

  execTruncate(sql) {
    const match = sql.match(/^TRUNCATE\s+TABLE\s+([a-zA-Z0-9_$#]+)/i);
    if (!match) throw new OracleError('ORA-00901', 'invalid TRUNCATE command syntax');
    const tableName = match[1].toUpperCase();
    const table = this.getTable(tableName);
    if (!table) throw new OracleError('ORA-00942', 'table or view does not exist');
    table.rows = [];
    this.notifyChange();
    return { type: 'DDL', command: sql, message: 'Table truncated.' };
  }

  execAlter(sql) {
    const clean = sql.replace(/;+$/, '').trim();

    // 1. ALTER SESSION SET CONTAINER = <name>
    const setContainerMatch = clean.match(/^ALTER\s+SESSION\s+SET\s+CONTAINER\s*=\s*([a-zA-Z0-9_$#]+)/i);
    if (setContainerMatch) {
      const targetContainer = setContainerMatch[1].toUpperCase();
      this.ensureDatabases();
      if (this.db.databases[targetContainer]) {
        return this.connectDatabase(targetContainer);
      }
      this.db.currentContainer = targetContainer;
      this.notifyChange();
      return { type: 'DDL', command: sql, message: 'Session altered.' };
    }

    // 2. ALTER SESSION SET CURRENT_SCHEMA = <name>
    const setSchemaMatch = clean.match(/^ALTER\s+SESSION\s+SET\s+CURRENT_SCHEMA\s*=\s*([a-zA-Z0-9_$#]+)/i);
    if (setSchemaMatch) {
      this.db.currentSchema = setSchemaMatch[1].toUpperCase();
      this.notifyChange();
      return { type: 'DDL', command: sql, message: 'Session altered.' };
    }

    // 2b. ALTER SESSION SET NLS_CURRENCY = '<symbol>' | NLS_DATE_FORMAT | TIME_ZONE
    const alterSessionNlsMatch = clean.match(/^ALTER\s+SESSION\s+SET\s+([a-zA-Z0-9_$#]+)\s*=\s*(?:'([^']*)'|"([^"]*)"|([^\s;]+))/i);
    if (alterSessionNlsMatch) {
      const param = alterSessionNlsMatch[1].toUpperCase();
      const val = alterSessionNlsMatch[2] ?? alterSessionNlsMatch[3] ?? alterSessionNlsMatch[4];
      if (param === 'NLS_CURRENCY') {
        this.db.nlsCurrency = val;
      } else if (param === 'NLS_DATE_FORMAT') {
        this.db.nlsDateFormat = val;
      } else if (param === 'TIME_ZONE') {
        this.db.sessionTimeZone = val;
      }
      this.notifyChange();
      return { type: 'DDL', command: sql, message: 'Session altered.' };
    }

    // 3. ALTER USER <username> ...
    const alterUserMatch = clean.match(/^ALTER\s+USER\s+([a-zA-Z0-9_$#]+)\s+([\s\S]+)$/i);
    if (alterUserMatch) {
      const username = alterUserMatch[1].toUpperCase();
      const rest = alterUserMatch[2];

      if (!this.db.users?.[username]) {
        throw new OracleError('ORA-01918', `user '${username}' does not exist`);
      }

      const user = this.db.users[username];

      // Password change
      const passMatch = rest.match(/IDENTIFIED\s+BY\s+(?:"([^"]+)"|([a-zA-Z0-9_$#]+))/i);
      if (passMatch) {
        user.password = passMatch[1] || passMatch[2];
      }

      // Lock / Unlock
      if (/ACCOUNT\s+LOCK\b/i.test(rest)) {
        user.account_status = 'LOCKED';
      } else if (/ACCOUNT\s+UNLOCK\b/i.test(rest)) {
        user.account_status = 'OPEN';
      }

      // Password expire
      if (/PASSWORD\s+EXPIRE\b/i.test(rest)) {
        user.account_status = 'EXPIRED';
      }

      // Quota
      const quotaMatch = rest.match(/QUOTA\s+([0-9]+[MKG]?|UNLIMITED)\s+ON/i);
      if (quotaMatch) {
        user.quota = quotaMatch[1].toUpperCase();
      }

      this.notifyChange();
      return { type: 'DDL', command: sql, message: 'User altered.' };
    }

    const renameMatch = clean.match(/^ALTER\s+TABLE\s+([a-zA-Z0-9_$#]+)\s+RENAME\s+TO\s+([a-zA-Z0-9_$#]+)/i);
    if (renameMatch) {
      return this.renameTable(renameMatch[1], renameMatch[2]);
    }

    const addConstraintUniqMatch = clean.match(/^ALTER\s+TABLE\s+([a-zA-Z0-9_$#]+)\s+ADD\s+(?:CONSTRAINT\s+([a-zA-Z0-9_$#]+)\s+)?UNIQUE\s*\(([^)]+)\)$/i);
    if (addConstraintUniqMatch) {
      const tableName = addConstraintUniqMatch[1].toUpperCase();
      const table = this.getTable(tableName);
      if (!table) throw new OracleError('ORA-00942', 'table or view does not exist');

      const constraintName = addConstraintUniqMatch[2] ? addConstraintUniqMatch[2].toUpperCase() : null;
      const uqCols = addConstraintUniqMatch[3].split(',').map(c => c.trim().replace(/^"|"$/g, '').toUpperCase()).filter(Boolean);
      if (uqCols.length === 0) throw new OracleError('ORA-00904', ': invalid identifier');

      this.registerUniqueConstraint(tableName, uqCols, constraintName);
      if (uqCols.length === 1) {
        const colMeta = table.columns.find(c => c.name === uqCols[0]);
        if (colMeta) colMeta.isUnique = true;
      }
      this.notifyChange();
      return { type: 'DDL', command: sql, message: 'Table altered.' };
    }

    const dropConstraintMatch = clean.match(/^ALTER\s+TABLE\s+([a-zA-Z0-9_$#]+)\s+DROP\s+CONSTRAINT\s+([a-zA-Z0-9_$#]+)/i);
    if (dropConstraintMatch) {
      const tableName = dropConstraintMatch[1].toUpperCase();
      const table = this.getTable(tableName);
      if (!table) throw new OracleError('ORA-00942', 'table or view does not exist');

      const constraintName = dropConstraintMatch[2].toUpperCase();
      const indexes = this.getIndexes();
      if (!indexes[constraintName] || indexes[constraintName].tableName !== tableName) {
        throw new OracleError('ORA-02443', 'Cannot drop constraint - nonexistent constraint');
      }
      delete indexes[constraintName];
      if (this.db.indexes && this.db.indexes[constraintName]) {
        delete this.db.indexes[constraintName];
      }
      this.notifyChange();
      return { type: 'DDL', command: sql, message: 'Table altered.' };
    }

    const modifyMatch = clean.match(/^ALTER\s+TABLE\s+([a-zA-Z0-9_$#]+)\s+MODIFY\s+\(?\s*([a-zA-Z0-9_$#]+)\s+([\s\S]+?)\s*\)?$/i);
    if (modifyMatch) {
      const tableName = modifyMatch[1].toUpperCase();
      const table = this.getTable(tableName);
      if (!table) throw new OracleError('ORA-00942', 'table or view does not exist');

      const colName = modifyMatch[2].toUpperCase();
      const colMeta = table.columns.find(c => c.name === colName);
      if (!colMeta) throw new OracleError('ORA-00904', `"${colName}": invalid identifier`);

      const rest = modifyMatch[3].trim();
      const modUniqMatch = rest.match(/(?:CONSTRAINT\s+([a-zA-Z0-9_$#]+)\s+)?\bUNIQUE\b/i);
      if (modUniqMatch) {
        this.registerUniqueConstraint(tableName, [colName], modUniqMatch[1] || null);
        colMeta.isUnique = true;
      }
      if (/\bNOT\s+NULL\b/i.test(rest)) {
        if (table.rows.some(r => r[colName] === null || r[colName] === undefined)) {
          throw new OracleError('ORA-02296', `cannot enable - null values found`);
        }
        colMeta.nullable = false;
      } else if (/\bNULL\b/i.test(rest)) {
        colMeta.nullable = true;
      }
      this.notifyChange();
      return { type: 'DDL', command: sql, message: 'Table altered.' };
    }

    const addMatch = sql.match(/^ALTER\s+TABLE\s+([a-zA-Z0-9_$#]+)\s+ADD\s+\(?\s*([a-zA-Z0-9_$#]+)\s+([a-zA-Z0-9_(),\s]+?)\s*\)?$/i);
    if (addMatch) {
      const tableName = addMatch[1].toUpperCase();
      const table = this.getTable(tableName);
      if (!table) throw new OracleError('ORA-00942', 'table or view does not exist');

      const colName = addMatch[2].toUpperCase();
      let rest = addMatch[3].trim();

      if (table.columns.some(c => c.name === colName)) {
        throw new OracleError('ORA-01430', 'column being added already exists in table');
      }

      const typeMatch = rest.match(/^(VARCHAR2|VARCHAR|NVARCHAR2|CHAR|NCHAR|NUMBER|NUMERIC|DECIMAL|INT|INTEGER|SMALLINT|FLOAT|DATE|TIMESTAMP(?:\s+WITH(?:\s+LOCAL)?\s+TIME\s+ZONE)?|CLOB|BLOB|NCLOB|BFILE|RAW|ROWID|BOOLEAN)(?:\s*\(\s*\d+(?:\s*,\s*\d+)?(?:\s+(?:BYTE|CHAR))?\s*\))?/i);
      const colType = typeMatch ? typeMatch[0].toUpperCase() : rest.toUpperCase();
      if (typeMatch) rest = rest.slice(typeMatch[0].length).trim();

      let defaultValue = undefined;
      let hasDefault = false;
      let nullable = true;

      const defMatch = rest.match(/\bDEFAULT\s+(DATE\s+'(?:[^']|'')*'|TIMESTAMP\s+'(?:[^']|'')*'|'(?:[^']|'')*'|-?\d+(?:\.\d+)?|NULL|SYSDATE|CURRENT_DATE|CURRENT_TIME|CURRENT_TIMESTAMP|SYSTIMESTAMP|LOCALTIMESTAMP|LOCALTIME|SESSIONTIMEZONE|DBTIMEZONE|USER|TRUE|FALSE|[a-zA-Z0-9_$#]+)/i);
      if (defMatch) {
        hasDefault = true;
        defaultValue = this.parseColumnDefaultValue(defMatch[1], colType);
      }

      if (/\bNOT\s+NULL\b/i.test(rest)) nullable = false;
      const addUniqMatch = rest.match(/(?:CONSTRAINT\s+([a-zA-Z0-9_$#]+)\s+)?\bUNIQUE\b/i);
      const isUniqueCol = !!addUniqMatch;

      const rowFillVal = (hasDefault && defaultValue !== undefined) ? defaultValue : null;
      if (isUniqueCol) {
        const stagedExisting = table.rows.map(r => ({ ...r, [colName]: rowFillVal }));
        this.registerUniqueConstraint(tableName, [colName], addUniqMatch[1] || null, null, stagedExisting);
      }

      table.columns.push({
        name: colName,
        type: colType,
        isUnique: isUniqueCol,
        nullable: nullable,
        hasDefault: hasDefault,
        defaultValue: defaultValue
      });
      for (const row of table.rows) {
        row[colName] = rowFillVal;
      }
      this.notifyChange();
      return { type: 'DDL', command: sql, message: 'Table altered.' };
    }

    const dropColMatch = sql.match(/^ALTER\s+TABLE\s+([a-zA-Z0-9_$#]+)\s+DROP\s+COLUMN\s+([a-zA-Z0-9_$#]+)/i);
    if (dropColMatch) {
      const tableName = dropColMatch[1].toUpperCase();
      const table = this.getTable(tableName);
      if (!table) throw new OracleError('ORA-00942', 'table or view does not exist');

      const colName = dropColMatch[2].toUpperCase();
      const idx = table.columns.findIndex(c => c.name === colName);
      if (idx === -1) {
        throw new OracleError('ORA-00904', `"${colName}": invalid identifier`);
      }

      table.columns.splice(idx, 1);
      for (const row of table.rows) {
        delete row[colName];
      }
      const indexes = this.getIndexes();
      for (const idxName of Object.keys(indexes)) {
        const entry = indexes[idxName];
        if (entry.tableName === tableName && (entry.columns || []).some(c => c.name === colName)) {
          delete indexes[idxName];
          if (this.db.indexes && this.db.indexes[idxName]) {
            delete this.db.indexes[idxName];
          }
        }
      }
      this.notifyChange();
      return { type: 'DDL', command: sql, message: 'Table altered.' };
    }

    return { type: 'DDL', command: sql, message: 'Table altered.' };
  }

  execDescribe(sql) {
    const match = sql.match(/^(?:DESC|DESCRIBE)\s+([a-zA-Z0-9_$#]+)/i);
    if (!match) throw new OracleError('ORA-00900', 'invalid DESCRIBE syntax');
    const name = match[1].toUpperCase();
    const table = this.getTable(name);
    if (!table) {
      const view = this.getView(name);
      if (!view) throw new OracleError('ORA-04043', `object ${name} does not exist`);
      const res = this.execSelect(view.query);
      return {
        type: 'DESCRIBE',
        command: sql,
        target: name,
        columns: ['Name', 'Null?', 'Type'],
        rows: res.columns.map(c => ({ 'Name': c, 'Null?': '', 'Type': 'VARCHAR2(255)' }))
      };
    }

    return {
      type: 'DESCRIBE',
      command: sql,
      target: name,
      columns: ['Name', 'Null?', 'Type'],
      rows: table.columns.map(c => ({
        'Name': c.name,
        'Null?': c.nullable ? '' : 'NOT NULL',
        'Type': c.type
      }))
    };
  }

  execShow(sql) {
    const clean = sql.replace(/;+$/, '').trim();
    if (/^SHOW\s+CON_NAME\b/i.test(clean)) {
      const con = this.db.currentContainer || 'FREEPDB1';
      return {
        type: 'DDL',
        command: sql,
        message: `CON_NAME\n------------------------------\n${con}`
      };
    }
    if (/^SHOW\s+USER\b/i.test(clean)) {
      const user = (this.db.currentUser || 'SYS').toUpperCase();
      return {
        type: 'DDL',
        command: sql,
        message: `USER is "${user}"`
      };
    }
    return {
      type: 'DDL',
      command: sql,
      message: `${clean} evaluated.`
    };
  }

  execConnect(sql) {
    const clean = sql.replace(/;+$/, '').trim();
    if (/^(?:CONN|CONNECT)\s+\/\s+AS\s+SYSDBA\b/i.test(clean)) {
      this.db.currentUser = 'SYS';
      this.notifyChange();
      return { type: 'DDL', command: sql, message: 'Connected to SYS.' };
    }

    const match = clean.match(/^(?:CONN|CONNECT)\s+([a-zA-Z0-9_$#"]+)(?:\/([^@\s]+))?(?:@([^\s]+))?(?:\s+AS\s+([a-zA-Z0-9_$#]+))?/i);
    if (!match) {
      throw new OracleError('ORA-00900', 'invalid CONNECT syntax');
    }

    let p1 = match[1].replace(/"/g, '').toUpperCase();
    let pPassword = match[2];
    let pService = match[3];

    this.ensureDatabases();

    // 1. Direct database connect e.g. "CONNECT sql_class" or "CONN Oracle26"
    if (!pPassword && !pService && this.db.databases[p1]) {
      return this.connectDatabase(p1);
    }

    // 2. Connect with service e.g. "CONNECT student/pass@sql_class"
    if (pService) {
      const parts = pService.split('/');
      const targetDbName = parts[parts.length - 1].toUpperCase();
      if (this.db.databases[targetDbName]) {
        return this.connectDatabase(targetDbName, p1, pPassword);
      }
      this.db.currentContainer = targetDbName;
    }

    const username = p1;
    const user = this.db.users?.[username];
    if (!user) {
      throw new OracleError('ORA-01017', 'invalid username/password; logon denied');
    }

    if (user.account_status === 'LOCKED') {
      throw new OracleError('ORA-28000', 'the account is locked');
    }

    this.db.currentUser = username;
    this.notifyChange();
    return {
      type: 'DDL',
      command: sql,
      message: `Connected to ${this.db.currentContainer || 'SQL_CLASS'} as ${username}.`
    };
  }

  execDisconnect(sql) {
    this.db.currentUser = 'NONE';
    this.notifyChange();
    return { type: 'DDL', command: sql, message: 'Disconnected from Oracle Database.' };
  }

  execGrant(sql) {
    const clean = sql.replace(/;+$/, '').trim();

    // 1. Object privileges: GRANT ... ON [schema.]object TO grantee [WITH GRANT OPTION]
    const objMatch = clean.match(/^GRANT\s+([\s\S]+?)\s+ON\s+([a-zA-Z0-9_$#.]+)\s+TO\s+([a-zA-Z0-9_$#,\s]+)(?:\s+WITH\s+GRANT\s+OPTION)?/i);
    if (objMatch) {
      const privsStr = objMatch[1].trim();
      const targetObj = objMatch[2].trim().toUpperCase();
      const grantees = objMatch[3].split(',').map(g => g.trim().toUpperCase());
      const isGrantable = /WITH\s+GRANT\s+OPTION/i.test(clean) ? 'YES' : 'NO';

      const privList = privsStr.split(',').map(p => p.trim().toUpperCase());

      if (!this.db.tabPrivileges) this.db.tabPrivileges = {};

      for (const grantee of grantees) {
        if (!this.db.tabPrivileges[grantee]) this.db.tabPrivileges[grantee] = [];
        for (const priv of privList) {
          const parts = targetObj.split('.');
          const owner = parts.length > 1 ? parts[0] : 'HR';
          const tableName = parts.length > 1 ? parts[1] : parts[0];
          this.db.tabPrivileges[grantee].push({
            owner,
            tableName,
            privilege: priv,
            grantable: isGrantable,
            grantor: this.db.currentUser || 'SYS'
          });
        }
      }

      this.notifyChange();
      return { type: 'DDL', command: sql, message: 'Grant succeeded.' };
    }

    // 2. System privileges & Roles: GRANT priv_or_role [, ...] TO grantee [, ...] [WITH ADMIN OPTION]
    const sysMatch = clean.match(/^GRANT\s+([\s\S]+?)\s+TO\s+([a-zA-Z0-9_$#,\s]+)(?:\s+WITH\s+ADMIN\s+OPTION)?/i);
    if (sysMatch) {
      const itemsStr = sysMatch[1].trim();
      const grantees = sysMatch[2].split(',').map(g => g.trim().toUpperCase());
      const hasAdmin = /WITH\s+ADMIN\s+OPTION/i.test(clean) ? 'YES' : 'NO';
      const items = itemsStr.split(',').map(s => s.trim().toUpperCase());

      if (!this.db.userPrivileges) this.db.userPrivileges = {};
      if (!this.db.userRoles) this.db.userRoles = {};

      const knownRoles = new Set(Object.keys(this.db.roles || {}));

      for (const grantee of grantees) {
        for (const item of items) {
          if (knownRoles.has(item)) {
            if (!this.db.userRoles[grantee]) this.db.userRoles[grantee] = [];
            if (!this.db.userRoles[grantee].some(r => r.role === item)) {
              this.db.userRoles[grantee].push({ role: item, admin_option: hasAdmin });
            }
          } else {
            if (!this.db.userPrivileges[grantee]) this.db.userPrivileges[grantee] = [];
            if (!this.db.userPrivileges[grantee].some(p => p.privilege === item)) {
              this.db.userPrivileges[grantee].push({ privilege: item, admin_option: hasAdmin });
            }
          }
        }
      }

      this.notifyChange();
      return { type: 'DDL', command: sql, message: 'Grant succeeded.' };
    }

    throw new OracleError('ORA-00900', 'invalid GRANT statement syntax');
  }

  execRevoke(sql) {
    const clean = sql.replace(/;+$/, '').trim();

    // 1. REVOKE priv ON object FROM grantee
    const objMatch = clean.match(/^REVOKE\s+([\s\S]+?)\s+ON\s+([a-zA-Z0-9_$#.]+)\s+FROM\s+([a-zA-Z0-9_$#,\s]+)/i);
    if (objMatch) {
      const privs = objMatch[1].split(',').map(p => p.trim().toUpperCase());
      const targetObj = objMatch[2].trim().toUpperCase();
      const grantees = objMatch[3].split(',').map(g => g.trim().toUpperCase());

      const parts = targetObj.split('.');
      const tableName = parts.length > 1 ? parts[1] : parts[0];

      if (this.db.tabPrivileges) {
        for (const grantee of grantees) {
          if (this.db.tabPrivileges[grantee]) {
            this.db.tabPrivileges[grantee] = this.db.tabPrivileges[grantee].filter(
              t => !(t.tableName === tableName && privs.includes(t.privilege))
            );
          }
        }
      }

      this.notifyChange();
      return { type: 'DDL', command: sql, message: 'Revoke succeeded.' };
    }

    // 2. REVOKE priv_or_role FROM grantee
    const sysMatch = clean.match(/^REVOKE\s+([\s\S]+?)\s+FROM\s+([a-zA-Z0-9_$#,\s]+)/i);
    if (sysMatch) {
      const items = sysMatch[1].split(',').map(i => i.trim().toUpperCase());
      const grantees = sysMatch[2].split(',').map(g => g.trim().toUpperCase());

      for (const grantee of grantees) {
        if (this.db.userRoles?.[grantee]) {
          this.db.userRoles[grantee] = this.db.userRoles[grantee].filter(r => !items.includes(r.role));
        }
        if (this.db.userPrivileges?.[grantee]) {
          this.db.userPrivileges[grantee] = this.db.userPrivileges[grantee].filter(p => !items.includes(p.privilege));
        }
      }

      this.notifyChange();
      return { type: 'DDL', command: sql, message: 'Revoke succeeded.' };
    }

    throw new OracleError('ORA-00900', 'invalid REVOKE statement syntax');
  }

  checkUniqueConstraints(tableName, newRow, excludeRows = null, extraRows = []) {
    const indexes = this.getIndexes();
    const uniqueIndexes = Object.values(indexes).filter(idx => idx.tableName === tableName && idx.isUnique);
    const table = this.getTable(tableName);
    if (!table || uniqueIndexes.length === 0) return;

    const excludeSet = excludeRows instanceof Set
      ? excludeRows
      : (excludeRows ? new Set([excludeRows]) : null);

    const rowsToCheck = [];
    for (const r of table.rows) {
      if (!excludeSet || !excludeSet.has(r)) rowsToCheck.push(r);
    }
    for (const r of extraRows) {
      rowsToCheck.push(r);
    }

    for (const idx of uniqueIndexes) {
      const allNull = idx.columns.every(c => newRow[c.name] === null || newRow[c.name] === undefined);
      if (allNull) continue;

      const duplicate = rowsToCheck.some(existing => {
        return idx.columns.every(c => {
          const v1 = existing[c.name];
          const v2 = newRow[c.name];
          if (v1 === null || v1 === undefined) {
            return v2 === null || v2 === undefined;
          }
          return v1 === v2;
        });
      });

      if (duplicate) {
        throw new OracleError('ORA-00001', `unique constraint (${idx.name}) violated`);
      }
    }
  }

  splitValueTuples(str) {
    const trimmed = str.trim();
    if (!trimmed) {
      throw new OracleError('ORA-00936', 'missing expression');
    }
    const tuples = [];
    let i = 0;

    while (i < trimmed.length) {
      while (i < trimmed.length && /\s/.test(trimmed[i])) i++;
      if (i >= trimmed.length) break;

      if (trimmed[i] !== '(') {
        throw new OracleError('ORA-00936', 'missing expression');
      }

      const start = i + 1;
      let depth = 1;
      let inSingle = false;
      let inDouble = false;
      i++;

      while (i < trimmed.length && depth > 0) {
        const ch = trimmed[i];
        if (ch === "'" && !inDouble) {
          if (inSingle && trimmed[i + 1] === "'") i++;
          else inSingle = !inSingle;
        } else if (ch === '"' && !inSingle) {
          inDouble = !inDouble;
        } else if (!inSingle && !inDouble) {
          if (ch === '(') depth++;
          else if (ch === ')') depth--;
        }
        i++;
      }

      if (depth !== 0) {
        throw new OracleError('ORA-00907', 'missing right parenthesis');
      }

      tuples.push(trimmed.slice(start, i - 1));

      while (i < trimmed.length && /\s/.test(trimmed[i])) i++;
      if (i < trimmed.length) {
        if (trimmed[i] === ',') {
          i++;
          while (i < trimmed.length && /\s/.test(trimmed[i])) i++;
          if (i >= trimmed.length) {
            throw new OracleError('ORA-00936', 'missing expression');
          }
        } else {
          throw new OracleError('ORA-00933', 'SQL command not properly ended');
        }
      }
    }

    if (tuples.length === 0) {
      throw new OracleError('ORA-00936', 'missing expression');
    }
    return tuples;
  }

  buildValidatedInsertRow(table, tableName, targetCols, valuesList, sourceRow = null, pendingRows = []) {
    if (targetCols.length !== valuesList.length) {
      if (targetCols.length < valuesList.length) {
        throw new OracleError('ORA-00913', 'too many values');
      } else {
        throw new OracleError('ORA-00947', 'not enough values');
      }
    }

    const newRow = {};
    for (const col of table.columns) {
      newRow[col.name] = (col.hasDefault && col.defaultValue !== undefined) ? col.defaultValue : null;
    }

    for (let i = 0; i < targetCols.length; i++) {
      const colName = targetCols[i];
      const colMeta = table.columns.find(c => c.name === colName);
      if (!colMeta) {
        throw new OracleError('ORA-00904', `"${colName}": invalid identifier`);
      }

      let parsedVal;
      if (sourceRow !== null) {
        const rawItem = valuesList[i];
        if (typeof rawItem === 'string' && sourceRow.__IS_EXPRESSION_ROW__) {
          const exprTrimmed = rawItem.trim();
          if (/^default$/i.test(exprTrimmed)) {
            parsedVal = (colMeta.hasDefault && colMeta.defaultValue !== undefined) ? colMeta.defaultValue : null;
          } else {
            try {
              parsedVal = this.evaluateExpression(exprTrimmed, sourceRow.data);
            } catch (e) {
              if (e instanceof OracleError && e.code === 'ORA-00904') {
                throw new OracleError('ORA-00984', 'column not allowed here');
              }
              throw e;
            }
          }
        } else {
          parsedVal = rawItem;
        }
      } else {
        parsedVal = this.parseLiteralValue(valuesList[i], colMeta);
      }

      if (parsedVal === null && !colMeta.nullable) {
        throw new OracleError('ORA-01400', `cannot insert NULL into ("STUDENT"."${tableName}"."${colName}")`);
      }

      if (parsedVal !== null && parsedVal !== undefined && /^(NUMBER|NUMERIC|DECIMAL|INT|INTEGER|SMALLINT|FLOAT)\b/.test(colMeta.type)) {
        if (typeof parsedVal !== 'number' && isNaN(Number(parsedVal))) {
          throw new OracleError('ORA-01722', 'invalid number');
        }
        newRow[colName] = Number(parsedVal);
      } else if (parsedVal !== null && parsedVal !== undefined && colMeta.type.includes('BOOL')) {
        newRow[colName] = (parsedVal === true || parsedVal === 1 || String(parsedVal).toLowerCase() === 'true') ? 1 : 0;
      } else {
        newRow[colName] = parsedVal === undefined ? null : parsedVal;
      }
    }

    // Validate NOT NULL constraints for all columns (including omitted ones without default)
    for (const col of table.columns) {
      if ((newRow[col.name] === null || newRow[col.name] === undefined) && !col.nullable) {
        throw new OracleError('ORA-01400', `cannot insert NULL into ("STUDENT"."${tableName}"."${col.name}")`);
      }
    }

    // Check primary key constraint against existing and staged rows
    const pkCols = table.columns.filter(c => c.isPk);
    if (pkCols.length > 0) {
      const checkDup = (existing) => pkCols.every(pk => existing[pk.name] === newRow[pk.name]);
      if (table.rows.some(checkDup) || pendingRows.some(checkDup)) {
        throw new OracleError('ORA-00001', `unique constraint (${tableName}_PK) violated`);
      }
    }

    // Check unique index constraints against existing and staged rows
    this.checkUniqueConstraints(tableName, newRow, null, pendingRows);

    return newRow;
  }

  findTopLevelKeywordIndex(str, keywordRegex) {
    let depth = 0;
    let inSingle = false;
    let inDouble = false;

    for (let i = 0; i < str.length; i++) {
      const ch = str[i];
      if (ch === "'" && !inDouble) {
        if (inSingle && str[i + 1] === "'") i++;
        else inSingle = !inSingle;
        continue;
      }
      if (ch === '"' && !inSingle) {
        inDouble = !inDouble;
        continue;
      }
      if (inSingle || inDouble) continue;
      if (ch === '(') {
        depth++;
        continue;
      }
      if (ch === ')') {
        if (depth > 0) depth--;
        continue;
      }
      if (depth === 0) {
        const prevCh = i > 0 ? str[i - 1] : ' ';
        if (!/[a-zA-Z0-9_$#]/.test(prevCh)) {
          const slice = str.slice(i);
          if (keywordRegex.test(slice)) {
            return i;
          }
        }
      }
    }
    return -1;
  }

  parseIntoClausesSegment(segment) {
    const clauses = [];
    let rest = segment.trim();

    while (rest.length > 0) {
      const intoMatch = rest.match(/^INTO\s+([a-zA-Z0-9_$#]+)\s*/i);
      if (!intoMatch) {
        throw new OracleError('ORA-00928', 'missing SELECT or VALUES keyword in INSERT');
      }
      const tableName = intoMatch[1].toUpperCase();
      rest = rest.slice(intoMatch[0].length).trim();

      let rawCols = null;
      if (rest.startsWith('(')) {
        const tupleEnd = this.findMatchingParen(rest, 0);
        if (tupleEnd === -1) throw new OracleError('ORA-00907', 'missing right parenthesis');
        rawCols = rest.slice(1, tupleEnd).split(',').map(c => c.trim().toUpperCase());
        rest = rest.slice(tupleEnd + 1).trim();
      }

      let valuesExprs = null;
      const valuesMatch = rest.match(/^VALUES\s*\(/i);
      if (valuesMatch) {
        const openIdx = rest.indexOf('(');
        const closeIdx = this.findMatchingParen(rest, openIdx);
        if (closeIdx === -1) throw new OracleError('ORA-00907', 'missing right parenthesis');
        const inner = rest.slice(openIdx + 1, closeIdx);
        valuesExprs = this.splitValuesList(inner);
        rest = rest.slice(closeIdx + 1).trim();
      }

      clauses.push({ tableName, rawCols, valuesExprs });
    }

    return clauses;
  }

  findMatchingParen(str, openIdx) {
    let depth = 0;
    let inSingle = false;
    let inDouble = false;
    for (let i = openIdx; i < str.length; i++) {
      const ch = str[i];
      if (ch === "'" && !inDouble) {
        if (inSingle && str[i + 1] === "'") i++;
        else inSingle = !inSingle;
      } else if (ch === '"' && !inSingle) {
        inDouble = !inDouble;
      } else if (!inSingle && !inDouble) {
        if (ch === '(') depth++;
        else if (ch === ')') {
          depth--;
          if (depth === 0) return i;
        }
      }
    }
    return -1;
  }

  execInsertAll(sql) {
    const match = sql.match(/^INSERT\s+(ALL|FIRST)\s+([\s\S]+)$/i);
    if (!match) {
      throw new OracleError('ORA-00928', 'missing SELECT or VALUES keyword in INSERT');
    }

    const mode = match[1].toUpperCase();
    const body = match[2].trim();

    // Find the trailing top-level SELECT or WITH subquery
    const selectIdx = this.findTopLevelKeywordIndex(body, /^(?:SELECT|WITH)\b/i);
    if (selectIdx <= 0) {
      throw new OracleError('ORA-00928', 'missing SELECT keyword in INSERT ALL');
    }

    const intoSection = body.slice(0, selectIdx).trim();
    const selectQuery = body.slice(selectIdx).trim();

    const selectRes = this.execSelect(selectQuery);

    // Check if conditional (WHEN ... THEN INTO ...) or unconditional (INTO ... INTO ...)
    const isConditional = /^WHEN\b/i.test(intoSection);
    let branches = [];
    let elseClauses = [];

    if (!isConditional) {
      branches.push({ condition: null, clauses: this.parseIntoClausesSegment(intoSection) });
    } else {
      let rem = intoSection;
      while (rem.length > 0) {
        if (/^ELSE\b/i.test(rem)) {
          rem = rem.replace(/^ELSE\s+/i, '').trim();
          elseClauses = this.parseIntoClausesSegment(rem);
          break;
        }
        const whenMatch = rem.match(/^WHEN\s+([\s\S]+?)\s+THEN\s+/i);
        if (!whenMatch) {
          throw new OracleError('ORA-00926', 'missing VALUES keyword');
        }
        const cond = whenMatch[1].trim();
        rem = rem.slice(whenMatch[0].length).trim();

        const nextBranchIdx = this.findTopLevelKeywordIndex(rem, /^(?:WHEN|ELSE)\b/i);
        const branchBody = nextBranchIdx === -1 ? rem : rem.slice(0, nextBranchIdx).trim();
        rem = nextBranchIdx === -1 ? '' : rem.slice(nextBranchIdx).trim();

        branches.push({
          condition: cond,
          clauses: this.parseIntoClausesSegment(branchBody)
        });
      }
    }

    const pendingByTable = new Map();
    const tableCache = new Map();
    let totalInserted = 0;

    const stageClause = (clause, srcRow) => {
      const table = tableCache.get(clause.tableName) || this.getTable(clause.tableName);
      if (!table) {
        throw new OracleError('ORA-00942', 'table or view does not exist');
      }
      tableCache.set(clause.tableName, table);

      const targetCols = clause.rawCols || table.columns.map(c => c.name);
      const pendingList = pendingByTable.get(clause.tableName) || [];

      let rowToBuild;
      if (clause.valuesExprs) {
        rowToBuild = this.buildValidatedInsertRow(
          table,
          clause.tableName,
          targetCols,
          clause.valuesExprs,
          { __IS_EXPRESSION_ROW__: true, data: srcRow },
          pendingList
        );
      } else {
        const directVals = selectRes.columns.map(c => srcRow[c]);
        rowToBuild = this.buildValidatedInsertRow(
          table,
          clause.tableName,
          targetCols,
          directVals,
          { __IS_EXPRESSION_ROW__: false },
          pendingList
        );
      }

      pendingList.push(rowToBuild);
      pendingByTable.set(clause.tableName, pendingList);
      totalInserted++;
    };

    for (const srcRow of selectRes.rows) {
      let matchedAny = false;
      for (const br of branches) {
        if (!br.condition || this.evaluateWhereCondition(srcRow, br.condition)) {
          matchedAny = true;
          for (const clause of br.clauses) {
            stageClause(clause, srcRow);
          }
          if (mode === 'FIRST') break;
        }
      }
      if (isConditional && !matchedAny && elseClauses.length > 0) {
        for (const clause of elseClauses) {
          stageClause(clause, srcRow);
        }
      }
    }

    for (const [tName, rowsToAdd] of pendingByTable.entries()) {
      const table = tableCache.get(tName);
      table.rows.push(...rowsToAdd);
    }

    this.notifyChange();
    return {
      type: 'DML',
      command: sql,
      message: `${totalInserted} row${totalInserted === 1 ? '' : 's'} created.`,
      rowsAffected: totalInserted
    };
  }

  // DML: INSERT, UPDATE, DELETE
  execInsert(sql) {
    const clean = sql.trim();

    if (/^INSERT\s+(?:ALL|FIRST)\b/i.test(clean)) {
      return this.execInsertAll(clean);
    }

    // Extract target table and optional column list
    const headMatch = clean.match(/^INSERT\s+INTO\s+([a-zA-Z0-9_$#]+)\s*/i);
    if (!headMatch) {
      throw new OracleError('ORA-00928', 'missing SELECT or VALUES keyword in INSERT');
    }

    const tableName = headMatch[1].toUpperCase();
    const table = this.getTable(tableName);
    if (!table) {
      throw new OracleError('ORA-00942', 'table or view does not exist');
    }

    let rest = clean.slice(headMatch[0].length).trim();
    let rawCols = null;

    if (rest.startsWith('(')) {
      const colCloseIdx = this.findMatchingParen(rest, 0);
      if (colCloseIdx === -1) {
        throw new OracleError('ORA-00907', 'missing right parenthesis');
      }
      rawCols = rest.slice(1, colCloseIdx).split(',').map(c => c.trim().toUpperCase());
      rest = rest.slice(colCloseIdx + 1).trim();
    }

    const targetCols = rawCols || table.columns.map(c => c.name);

    // 1. INSERT INTO table [(cols)] SELECT ... / WITH ...
    if (/^(?:SELECT|WITH)\b/i.test(rest)) {
      const selectRes = this.execSelect(rest);
      const pendingRows = [];
      for (let rowIdx = 0; rowIdx < selectRes.rows.length; rowIdx++) {
        const srcRow = selectRes.rows[rowIdx];
        const directVals = (selectRes.rowArrays && selectRes.rowArrays[rowIdx])
          ? [...selectRes.rowArrays[rowIdx]]
          : selectRes.columns.map(c => srcRow[c]);
        const newRow = this.buildValidatedInsertRow(
          table,
          tableName,
          targetCols,
          directVals,
          { __IS_EXPRESSION_ROW__: false },
          pendingRows
        );
        pendingRows.push(newRow);
      }

      table.rows.push(...pendingRows);
      this.notifyChange();
      return {
        type: 'DML',
        command: sql,
        message: `${pendingRows.length} row${pendingRows.length === 1 ? '' : 's'} created.`,
        rowsAffected: pendingRows.length
      };
    }

    // 2. INSERT INTO table [(cols)] VALUES (...), (...), ...
    const valuesMatch = rest.match(/^VALUES\s*([\s\S]+)$/i);
    if (!valuesMatch) {
      throw new OracleError('ORA-00928', 'missing SELECT or VALUES keyword in INSERT');
    }

    const tuples = this.splitValueTuples(valuesMatch[1]);
    const pendingRows = [];

    for (const tupleInner of tuples) {
      const rawVals = this.splitValuesList(tupleInner);
      const newRow = this.buildValidatedInsertRow(table, tableName, targetCols, rawVals, null, pendingRows);
      pendingRows.push(newRow);
    }

    table.rows.push(...pendingRows);
    this.notifyChange();

    return {
      type: 'DML',
      command: sql,
      message: `${pendingRows.length} row${pendingRows.length === 1 ? '' : 's'} created.`,
      rowsAffected: pendingRows.length
    };
  }

  isIndexInsideSingleQuotes(str, targetIdx) {
    let inSingle = false;
    for (let i = 0; i < targetIdx && i < str.length; i++) {
      if (str[i] === "'") {
        if (inSingle && str[i + 1] === "'") {
          i++;
        } else {
          inSingle = !inSingle;
        }
      }
    }
    return inSingle;
  }

  resolveSubqueryKind(cond, patternRegex, outerRow, deferCorrelated, buildReplacement) {
    let out = cond;
    let safety = 0;
    let searchFrom = 0;

    while (safety < 30) {
      safety++;
      patternRegex.lastIndex = searchFrom;
      const m = patternRegex.exec(out);
      if (!m) break;

      if (this.isIndexInsideSingleQuotes(out, m.index)) {
        searchFrom = m.index + 1;
        continue;
      }

      const openParenIdx = out.indexOf('(', m.index);
      const closeParenIdx = this.findMatchingParen(out, openParenIdx);
      if (closeParenIdx === -1) break;

      const subSelect = out.slice(openParenIdx + 1, closeParenIdx).trim();
      let subRes;
      try {
        subRes = this.execSelect(subSelect, outerRow);
      } catch (err) {
        if (deferCorrelated && err instanceof OracleError && err.code === 'ORA-00904') {
          searchFrom = closeParenIdx + 1;
          continue;
        }
        throw err;
      }

      const { startIdx, replacement } = buildReplacement(out, m, openParenIdx, closeParenIdx, subRes);
      out = out.slice(0, startIdx) + replacement + out.slice(closeParenIdx + 1);
      searchFrom = startIdx + replacement.length;
    }

    return out;
  }

  resolveWhereSubqueries(condition, outerRow = null, deferCorrelated = false) {
    if (!condition || !/\b(?:SELECT|WITH)\b/i.test(condition)) return condition;

    let cond = condition;

    // 1. Resolve EXISTS (SELECT ...) and NOT EXISTS (SELECT ...)
    cond = this.resolveSubqueryKind(
      cond,
      /\b(NOT\s+)?EXISTS\s*\(\s*(?:SELECT|WITH)\b/gi,
      outerRow,
      deferCorrelated,
      (_out, m, _openParenIdx, _closeParenIdx, subRes) => {
        const isNot = !!m[1];
        const hasRows = Boolean(subRes && subRes.rows && subRes.rows.length > 0);
        const truth = isNot ? !hasRows : hasRows;
        return { startIdx: m.index, replacement: truth ? '__SQL_TRUE__' : '__SQL_FALSE__' };
      }
    );

    // 2. Resolve IN (SELECT ...) and NOT IN (SELECT ...), including multi-column pairwise tuples
    cond = this.resolveSubqueryKind(
      cond,
      /\b(NOT\s+)?IN\s*\(\s*(?:SELECT|WITH)\b/gi,
      outerRow,
      deferCorrelated,
      (out, m, openParenIdx, _closeParenIdx, subRes) => {
        const colCount = subRes.columns ? subRes.columns.length : 1;
        const subRows = (subRes.rowArrays && subRes.rowArrays.length === subRes.rows.length)
          ? subRes.rowArrays
          : subRes.rows.map(r => subRes.columns.map(c => r[c]));
        const isNot = !!m[1];

        if (subRows.length === 0) {
          const before = out.slice(0, m.index);
          const clauseBreak = Math.max(
            before.toUpperCase().lastIndexOf(' AND '),
            before.toUpperCase().lastIndexOf(' OR '),
            before.lastIndexOf('(')
          );
          const lhsStart = clauseBreak === -1 ? 0 : (clauseBreak + (before.slice(clauseBreak).match(/^(?:\s+AND\s+|\s+OR\s+|\()/i)?.[0].length || 1));
          return { startIdx: lhsStart, replacement: isNot ? '__SQL_TRUE__' : '__SQL_FALSE__' };
        }

        const formatScalar = (v) => {
          if (v === null || v === undefined) return 'NULL';
          if (typeof v === 'number') return String(v);
          if (typeof v === 'boolean') return v ? '1' : '0';
          return `'${String(v).replace(/'/g, "''")}'`;
        };

        const formattedList = colCount > 1
          ? subRows.map(arr => `(${arr.map(formatScalar).join(', ')})`).join(', ')
          : subRows.map(arr => formatScalar(arr[0])).join(', ');

        return { startIdx: openParenIdx, replacement: `(${formattedList})` };
      }
    );

    // 3. Resolve scalar subqueries like col = (SELECT MAX(id) FROM t)
    cond = this.resolveSubqueryKind(
      cond,
      /(?:<=|>=|!=|<>|=|<|>)\s*\(\s*(?:SELECT|WITH)\b/gi,
      outerRow,
      deferCorrelated,
      (_out, _m, openParenIdx, _closeParenIdx, subRes) => {
        if (subRes.rows.length > 1) {
          throw new OracleError('ORA-01427', 'single-row subquery returns more than one row');
        }
        const val = subRes.rows.length === 0
          ? null
          : (subRes.rowArrays?.[0] ? subRes.rowArrays[0][0] : subRes.rows[0][subRes.columns[0]]);
        let formattedVal;
        if (val === null || val === undefined) formattedVal = 'NULL';
        else if (typeof val === 'number') formattedVal = String(val);
        else if (typeof val === 'boolean') formattedVal = val ? '1' : '0';
        else formattedVal = `'${String(val).replace(/'/g, "''")}'`;

        return { startIdx: openParenIdx, replacement: formattedVal };
      }
    );

    return cond;
  }

  expandSingleTableRow(row, tableName, alias = null) {
    const out = { ...row };
    const tblUpper = tableName.toUpperCase();
    const pfxUpper = alias ? alias.toUpperCase() : tblUpper;
    for (const [k, v] of Object.entries(row)) {
      const upperK = k.toUpperCase();
      out[`${tblUpper}.${upperK}`] = v;
      if (pfxUpper !== tblUpper) {
        out[`${pfxUpper}.${upperK}`] = v;
      }
    }
    return out;
  }

  execUpdate(sql) {
    const clean = sql.trim();
    const match = clean.match(/^UPDATE\s+([a-zA-Z0-9_$#]+)(?:\s+(?!SET\b)([a-zA-Z0-9_$#]+))?\s+SET\s+([\s\S]+)$/i);
    if (!match) {
      throw new OracleError('ORA-00971', 'missing SET keyword');
    }

    const tableName = match[1].toUpperCase();
    const tableAlias = match[2] ? match[2].toUpperCase() : null;
    const table = this.getTable(tableName);
    if (!table) throw new OracleError('ORA-00942', 'table or view does not exist');

    const afterSet = match[3].trim();
    const whereIdx = this.findTopLevelKeywordIndex(afterSet, /^WHERE\b/i);
    const setAssignmentsRaw = whereIdx === -1 ? afterSet : afterSet.slice(0, whereIdx).trim();
    const rawWhereClause = whereIdx === -1 ? null : afterSet.slice(whereIdx).replace(/^WHERE\s+/i, '').trim();
    const whereClause = rawWhereClause ? this.resolveWhereSubqueries(rawWhereClause, null, true) : null;

    // Support both SET col = expr and multi-column SET (c1, c2) = (SELECT x, y FROM ...)
    const assignments = [];
    for (const a of this.splitCommaExpressions(setAssignmentsRaw)) {
      const multiColMatch = a.match(/^\(([^)]+)\)\s*=\s*\(([\s\S]+)\)$/);
      if (multiColMatch) {
        const cols = multiColMatch[1].split(',').map(c => c.trim().replace(/^"|"$/g, '').toUpperCase());
        const subSql = multiColMatch[2].trim();
        if (/^SELECT\b/i.test(subSql)) {
          const subRes = this.execSelect(subSql);
          if (subRes.rows.length > 1) throw new OracleError('ORA-01427', 'single-row subquery returns more than one row');
          if (subRes.columns.length !== cols.length) throw new OracleError('ORA-00913', 'too many values');
          const src = subRes.rows[0] || {};
          cols.forEach((c, idx) => {
            const v = subRes.rows.length === 0 ? null : src[subRes.columns[idx]];
            const exprStr = v === null || v === undefined ? 'NULL' : (typeof v === 'number' ? String(v) : `'${String(v).replace(/'/g, "''")}'`);
            assignments.push({ col: c, expr: exprStr });
          });
          continue;
        }
      }

      const eqIdx = a.indexOf('=');
      if (eqIdx === -1) throw new OracleError('ORA-00927', 'missing equal sign');
      const col = a.substring(0, eqIdx).trim().replace(/^"|"$/g, '').toUpperCase();
      const expr = a.substring(eqIdx + 1).trim();
      assignments.push({ col, expr });
    }

    // Validate column existence upfront even if 0 rows match
    for (const assign of assignments) {
      if (!table.columns.find(c => c.name === assign.col)) {
        throw new OracleError('ORA-00904', `"${assign.col}": invalid identifier`);
      }
    }

    // Stage all updates first for atomicity across multi-row updates
    const stagedRows = [];
    const updatedIndices = [];

    for (let idx = 0; idx < table.rows.length; idx++) {
      const row = table.rows[idx];
      const evalRow = this.expandSingleTableRow(row, tableName, tableAlias);
      if (!whereClause || this.evaluateWhereCondition(evalRow, whereClause)) {
        const tempRow = { ...row };
        for (const assign of assignments) {
          const colMeta = table.columns.find(c => c.name === assign.col);
          let val;
          const exprTrim = assign.expr.trim();
          if (/^default$/i.test(exprTrim)) {
            val = (colMeta.hasDefault && colMeta.defaultValue !== undefined) ? colMeta.defaultValue : null;
          } else if (/^\(\s*SELECT\b[\s\S]+\)$/i.test(exprTrim)) {
            const subRes = this.execSelect(exprTrim.slice(1, -1).trim(), evalRow);
            if (subRes.rows.length > 1) throw new OracleError('ORA-01427', 'single-row subquery returns more than one row');
            val = subRes.rows.length === 0 ? null : subRes.rows[0][subRes.columns[0]];
          } else {
            val = this.evaluateExpression(assign.expr, evalRow);
          }

          if ((val === null || val === undefined) && !colMeta.nullable) {
            throw new OracleError('ORA-01407', `cannot update ("STUDENT"."${tableName}"."${assign.col}") to NULL`);
          }
          if (val !== null && val !== undefined && /^(NUMBER|NUMERIC|DECIMAL|INT|INTEGER|SMALLINT|FLOAT)\b/.test(colMeta.type)) {
            if (typeof val !== 'number' && isNaN(Number(val))) {
              throw new OracleError('ORA-01722', 'invalid number');
            }
            val = Number(val);
          } else if (val !== null && val !== undefined && colMeta.type.includes('BOOL')) {
            val = (val === true || val === 1 || String(val).toLowerCase() === 'true') ? 1 : 0;
          }
          tempRow[assign.col] = val === undefined ? null : val;
        }
        stagedRows.push(tempRow);
        updatedIndices.push(idx);
      } else {
        stagedRows.push(row);
      }
    }

    // Validate PK and unique index constraints against the full post-update table state
    const pkCols = table.columns.filter(c => c.isPk);
    if (pkCols.length > 0) {
      const seenPk = new Set();
      for (const r of stagedRows) {
        const key = JSON.stringify(pkCols.map(pk => r[pk.name]));
        if (seenPk.has(key)) {
          throw new OracleError('ORA-00001', `unique constraint (${tableName}_PK) violated`);
        }
        seenPk.add(key);
      }
    }

    const indexes = this.getIndexes();
    const uniqueIndexes = Object.values(indexes).filter(idx => idx.tableName === tableName && idx.isUnique);
    for (const uniqIdx of uniqueIndexes) {
      const seenKeys = new Set();
      for (const r of stagedRows) {
        const allNull = uniqIdx.columns.every(c => r[c.name] === null || r[c.name] === undefined);
        if (allNull) continue;
        const key = JSON.stringify(uniqIdx.columns.map(c => r[c.name] ?? null));
        if (seenKeys.has(key)) {
          throw new OracleError('ORA-00001', `unique constraint (${uniqIdx.name}) violated`);
        }
        seenKeys.add(key);
      }
    }

    // Commit staged updates atomically
    for (const idx of updatedIndices) {
      Object.assign(table.rows[idx], stagedRows[idx]);
    }
    const updatedCount = updatedIndices.length;

    this.notifyChange();
    return {
      type: 'DML',
      command: sql,
      message: `${updatedCount} row${updatedCount === 1 ? '' : 's'} updated.`,
      rowsAffected: updatedCount
    };
  }

  execDelete(sql) {
    const clean = sql.trim();
    const headMatch = clean.match(/^DELETE\s+(?:FROM\s+)?([a-zA-Z0-9_$#]+)(?:\s+(?!WHERE\b)([a-zA-Z0-9_$#]+))?\s*([\s\S]*)$/i);
    if (!headMatch) {
      throw new OracleError('ORA-00900', 'invalid DELETE command');
    }

    const tableName = headMatch[1].toUpperCase();
    const tableAlias = headMatch[2] ? headMatch[2].toUpperCase() : null;
    const table = this.getTable(tableName);
    if (!table) throw new OracleError('ORA-00942', 'table or view does not exist');

    const rest = headMatch[3].trim();
    let whereClause = null;
    if (rest) {
      if (!/^WHERE\b/i.test(rest)) {
        throw new OracleError('ORA-00933', 'SQL command not properly ended');
      }
      const rawWhere = rest.replace(/^WHERE\s+/i, '').trim();
      if (!rawWhere) {
        throw new OracleError('ORA-00936', 'missing expression');
      }
      whereClause = this.resolveWhereSubqueries(rawWhere, null, true);
    }

    const initialCount = table.rows.length;

    if (!whereClause) {
      table.rows = [];
    } else {
      table.rows = table.rows.filter(row => {
        const evalRow = this.expandSingleTableRow(row, tableName, tableAlias);
        return !this.evaluateWhereCondition(evalRow, whereClause);
      });
    }

    const deletedCount = initialCount - table.rows.length;
    this.notifyChange();
    return {
      type: 'DML',
      command: sql,
      message: `${deletedCount} row${deletedCount === 1 ? '' : 's'} deleted.`,
      rowsAffected: deletedCount
    };
  }

  // DQL: SELECT, JOINS, GROUP BY, AGGREGATES, SET OPS
  splitTopLevelSelectClauses(clauseTail) {
    const clauseDefs = [
      { key: 'WHERE', regex: /^WHERE\b/i, len: 5 },
      { key: 'GROUP_BY', regex: /^GROUP\s+BY\b/i },
      { key: 'HAVING', regex: /^HAVING\b/i, len: 6 },
      { key: 'ORDER_BY', regex: /^ORDER\s+BY\b/i }
    ];
    const found = [];
    for (const def of clauseDefs) {
      const idx = this.findTopLevelKeywordIndex(clauseTail, def.regex);
      if (idx !== -1) {
        const kwLen = def.len || clauseTail.slice(idx).match(def.regex)[0].length;
        found.push({ key: def.key, idx, kwLen });
      }
    }
    found.sort((a, b) => a.idx - b.idx);

    const out = { WHERE: null, GROUP_BY: null, HAVING: null, ORDER_BY: null, order: found.map(f => f.key) };
    for (let i = 0; i < found.length; i++) {
      const cur = found[i];
      const nextIdx = i + 1 < found.length ? found[i + 1].idx : clauseTail.length;
      out[cur.key] = clauseTail.slice(cur.idx + cur.kwLen, nextIdx).trim();
    }
    return { clauses: out, firstIdx: found.length > 0 ? found[0].idx : -1, found };
  }

  resolveCte(tableName) {
    if (!tableName || !this._cteScopes || this._cteScopes.length === 0) return null;
    const key = tableName.toUpperCase();
    for (let i = this._cteScopes.length - 1; i >= 0; i--) {
      if (this._cteScopes[i][key]) return this._cteScopes[i][key];
    }
    return null;
  }

  execWithQuery(sql, outerRow = null, startTime = performance.now()) {
    const cleanSql = sql.replace(/;+$/, '').trim();
    let rest = cleanSql.replace(/^WITH\s+/i, '').trim();
    if (!rest) {
      throw new OracleError('ORA-00936', 'missing expression');
    }

    const cteDefs = [];
    while (rest.length > 0) {
      const nameMatch = rest.match(/^([a-zA-Z_][a-zA-Z0-9_$#]*)\s*/);
      if (!nameMatch) {
        throw new OracleError('ORA-00936', 'missing expression');
      }
      const cteName = nameMatch[1].toUpperCase();
      rest = rest.slice(nameMatch[0].length).trim();

      let explicitCols = null;
      if (rest.startsWith('(')) {
        const colEnd = this.findMatchingParen(rest, 0);
        if (colEnd === -1) throw new OracleError('ORA-00907', 'missing right parenthesis');
        explicitCols = this.splitCommaExpressions(rest.slice(1, colEnd)).map(c =>
          c.trim().replace(/^"|"$/g, '').toUpperCase()
        );
        rest = rest.slice(colEnd + 1).trim();
      }

      const asMatch = rest.match(/^AS\s*\(/i);
      if (!asMatch) {
        throw new OracleError('ORA-00905', 'missing keyword');
      }
      const openIdx = asMatch[0].length - 1;
      const closeIdx = this.findMatchingParen(rest, openIdx);
      if (closeIdx === -1) throw new OracleError('ORA-00907', 'missing right parenthesis');

      const cteBody = rest.slice(openIdx + 1, closeIdx).trim();
      if (!cteBody) throw new OracleError('ORA-00936', 'missing expression');
      cteDefs.push({ cteName, explicitCols, cteBody });

      rest = rest.slice(closeIdx + 1).trim();
      if (rest.startsWith(',')) {
        rest = rest.slice(1).trim();
        continue;
      }
      break;
    }

    if (!rest) {
      throw new OracleError('ORA-00928', 'missing SELECT keyword');
    }

    const applyCteColumns = (res, explicitCols) => {
      if (!explicitCols) return res;
      if (explicitCols.length !== res.columns.length) {
        throw new OracleError('ORA-01789', 'query block has incorrect number of result columns');
      }
      const mappedRows = res.rows.map((r, rIdx) => {
        const vals = (res.rowArrays && res.rowArrays[rIdx]) ? res.rowArrays[rIdx] : res.columns.map(c => r[c]);
        const obj = {};
        explicitCols.forEach((col, i) => { obj[col] = vals[i]; });
        return obj;
      });
      return {
        ...res,
        columns: explicitCols,
        rows: mappedRows
      };
    };

    const referencesTableName = (querySql, targetNameUpper) => {
      const stripped = querySql.replace(/'(?:[^']|'')*'/g, "''");
      const re = new RegExp(`\\b${targetNameUpper.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
      return re.test(stripped);
    };

    const scope = {};
    this._cteScopes.push(scope);
    try {
      for (const def of cteDefs) {
        const splitBody = this.splitTopLevelSetOperations(def.cteBody);
        const recStartIdx = splitBody
          ? splitBody.branches.findIndex((br, idx) => idx > 0 && referencesTableName(br, def.cteName))
          : -1;

        if (splitBody && recStartIdx !== -1) {
          const anchorBranches = splitBody.branches.slice(0, recStartIdx);
          const anchorOps = splitBody.operators.slice(0, recStartIdx - 1);
          const anchorSql = anchorBranches.reduce((acc, br, i) => (i === 0 ? br : `${acc} ${anchorOps[i - 1]} ${br}`), '');
          const anchorRes = applyCteColumns(this.execSelect(anchorSql, outerRow), def.explicitCols);
          const cols = anchorRes.columns;
          const colTypes = anchorRes.columnTypes || new Array(cols.length).fill(null);

          const makeCteTable = (rowsList) => ({
            name: def.cteName,
            columns: cols,
            columnTypes: colTypes,
            rows: rowsList,
            rowArrays: rowsList.map(r => cols.map(c => r[c]))
          });

          let workingRows = anchorRes.rows;
          const accumulatedRows = [...anchorRes.rows];
          const seenKeys = new Set(accumulatedRows.map(r => JSON.stringify(cols.map(c => r[c]))));
          const MAX_RECURSIVE_DEPTH = 1000;

          for (let iter = 0; iter < MAX_RECURSIVE_DEPTH && workingRows.length > 0; iter++) {
            scope[def.cteName] = makeCteTable(workingRows);
            const nextWorking = [];

            for (let b = recStartIdx; b < splitBody.branches.length; b++) {
              const op = splitBody.operators[b - 1];
              const stepRes = applyCteColumns(this.execSelect(splitBody.branches[b], outerRow), def.explicitCols);
              if (stepRes.columns.length !== cols.length) {
                throw new OracleError('ORA-01789', 'query block has incorrect number of result columns');
              }
              for (const row of stepRes.rows) {
                if (op === 'UNION') {
                  const key = JSON.stringify(cols.map(c => row[c]));
                  if (seenKeys.has(key)) continue;
                  seenKeys.add(key);
                }
                accumulatedRows.push(row);
                nextWorking.push(row);
              }
            }

            workingRows = nextWorking;
            if (iter === MAX_RECURSIVE_DEPTH - 1 && nextWorking.length > 0) {
              throw new OracleError('ORA-32044', 'cycle detected while executing recursive WITH query');
            }
          }

          scope[def.cteName] = makeCteTable(accumulatedRows);
        } else {
          const cteRes = applyCteColumns(this.execSelect(def.cteBody, outerRow), def.explicitCols);
          const cols = cteRes.columns;
          scope[def.cteName] = {
            name: def.cteName,
            columns: cols,
            columnTypes: cteRes.columnTypes || new Array(cols.length).fill(null),
            rows: cteRes.rows,
            rowArrays: cteRes.rowArrays || cteRes.rows.map(r => cols.map(c => r[c]))
          };
        }
      }

      const mainRes = this.execSelect(rest, outerRow);
      return {
        ...mainRes,
        command: sql,
        executionTimeMs: Math.round((performance.now() - startTime) * 100) / 100
      };
    } finally {
      this._cteScopes.pop();
    }
  }

  execSelect(sql, outerRow = null) {
    const startTime = performance.now();
    const cleanSql = sql.replace(/;+$/, '').trim();

    if (/^WITH\b/i.test(cleanSql)) {
      return this.execWithQuery(sql, outerRow, startTime);
    }

    const splitCompound = this.splitTopLevelSetOperations(cleanSql);
    if (splitCompound && splitCompound.operators.length > 0) {
      return this.execCompoundSelect(sql, splitCompound, outerRow, startTime);
    }

    const headMatch = cleanSql.match(/^\s*SELECT\s+(DISTINCT\s+|DESTINCT\s+)?([\s\S]+)$/i);
    if (!headMatch) {
      throw new OracleError('ORA-00936', 'missing expression');
    }

    const isDistinct = !!headMatch[1];
    let afterSelect = headMatch[2].trim();

    let fetchFirst = null;
    const fetchMatch = afterSelect.match(/\s+FETCH\s+FIRST\s+(\d+)\s+ROWS\s+ONLY\s*$/i);
    if (fetchMatch) {
      fetchFirst = parseInt(fetchMatch[1], 10);
      afterSelect = afterSelect.slice(0, fetchMatch.index).trim();
    }

    const fromIdx = this.findTopLevelKeywordIndex(afterSelect, /^FROM\b/i);
    let colsPart = '';
    let fromPart = null;
    let isFromLess = false;
    let wherePart = null;
    let groupByPart = null;
    let havingPart = null;
    let orderByPart = null;

    if (fromIdx === -1) {
      // Oracle 23ai / SQL Developer FROM-less SELECT (defaults implicitly to DUAL, no table columns exposed)
      isFromLess = true;
      const split = this.splitTopLevelSelectClauses(afterSelect);
      colsPart = (split.firstIdx === -1 ? afterSelect : afterSelect.slice(0, split.firstIdx)).trim();
      wherePart = split.clauses.WHERE;
      groupByPart = split.clauses.GROUP_BY;
      havingPart = split.clauses.HAVING;
      orderByPart = split.clauses.ORDER_BY;

      if (!colsPart) {
        throw new OracleError('ORA-00936', 'missing expression');
      }
    } else {
      colsPart = afterSelect.slice(0, fromIdx).trim();
      const afterFrom = afterSelect.slice(fromIdx + 4).trim();
      if (!colsPart || !afterFrom) {
        throw new OracleError('ORA-00936', 'missing expression');
      }

      const split = this.splitTopLevelSelectClauses(afterFrom);
      fromPart = (split.firstIdx === -1 ? afterFrom : afterFrom.slice(0, split.firstIdx)).trim();
      if (!fromPart) {
        throw new OracleError('ORA-00936', 'missing expression');
      }

      // Check top-level clause ordering: e.g. WHERE after GROUP BY/HAVING/ORDER BY
      const orderKeys = split.clauses.order;
      const wherePos = orderKeys.indexOf('WHERE');
      const groupPos = orderKeys.indexOf('GROUP_BY');
      const havingPos = orderKeys.indexOf('HAVING');
      const orderPos = orderKeys.indexOf('ORDER_BY');
      if (
        (wherePos !== -1 && ((groupPos !== -1 && wherePos > groupPos) || (havingPos !== -1 && wherePos > havingPos) || (orderPos !== -1 && wherePos > orderPos))) ||
        (orderPos !== -1 && ((groupPos !== -1 && orderPos < groupPos) || (havingPos !== -1 && orderPos < havingPos)))
      ) {
        throw new OracleError('ORA-00933', 'SQL command not properly ended');
      }

      wherePart = split.clauses.WHERE;
      groupByPart = split.clauses.GROUP_BY;
      havingPart = split.clauses.HAVING;
      orderByPart = split.clauses.ORDER_BY;
    }

    // Check for HAVING preceding GROUP BY (valid in Oracle SQL): e.g. HAVING COUNT(*) > 1 GROUP BY subject
    if (fromPart && /\bFROM\b/i.test(fromPart) && this.findTopLevelKeywordIndex(fromPart, /^FROM\b/i) !== -1) {
      throw new OracleError('ORA-00933', 'SQL command not properly ended');
    }

    if (fromPart && (fromPart.startsWith(',') || fromPart.endsWith(','))) {
      throw new OracleError('ORA-00903', 'invalid table name');
    }
    if (wherePart && (wherePart.startsWith(',') || wherePart.endsWith(','))) {
      throw new OracleError('ORA-00936', 'missing expression');
    }
    if (groupByPart && (groupByPart.startsWith(',') || groupByPart.endsWith(','))) {
      throw new OracleError('ORA-00936', 'missing expression');
    }
    if (havingPart && (havingPart.startsWith(',') || havingPart.endsWith(','))) {
      throw new OracleError('ORA-00936', 'missing expression');
    }
    if (orderByPart && (orderByPart.startsWith(',') || orderByPart.endsWith(','))) {
      throw new OracleError('ORA-00936', 'missing expression');
    }

    let rownumLimit = null;
    if (wherePart) {
      const rownumMatch = wherePart.match(/\bROWNUM\s*(?:<=|<|=)\s*(\d+)\b/i);
      if (rownumMatch) {
        rownumLimit = parseInt(rownumMatch[1], 10);
      }
    }

    const selectExpressions = this.parseSelectColumns(colsPart);
    if (isFromLess && selectExpressions.some(e => e.isWildcard)) {
      throw new OracleError('ORA-00923', 'FROM keyword not found where expected');
    }

    let dataset = isFromLess ? [{ __FROM_LESS__: true }] : this.resolveFromClause(fromPart);
    if (outerRow) {
      dataset = dataset.map(r => {
        const clone = Object.assign({}, r);
        if (r && r.__ambiguousCols) {
          Object.defineProperty(clone, '__ambiguousCols', {
            value: r.__ambiguousCols,
            enumerable: false,
            configurable: true
          });
        }
        Object.defineProperty(clone, '__outerRow', {
          value: outerRow,
          enumerable: false,
          configurable: true
        });
        return clone;
      });
    }
    let schemaInfo = null;
    if (!isFromLess) {
      schemaInfo = this.getFromSchemaInfo(fromPart);
      if (schemaInfo.ambiguousCols.size > 0) {
        this.validateAmbiguousColumnsInSelect(schemaInfo.sentinelRow, {
          selectExpressions,
          wherePart,
          groupByPart,
          havingPart,
          orderByPart
        });
      }
    }
    const schemaColumns = schemaInfo?.orderedColumns || null;

    if (wherePart) {
      const resolvedWhere = this.resolveWhereSubqueries(wherePart, outerRow, true);
      dataset = dataset.filter(row => this.evaluateWhereCondition(row, resolvedWhere));
    }

    const hasAggregates = selectExpressions.some(e => e.isAggregate);
    let workingItems = [];

    if (groupByPart || hasAggregates || havingPart) {
      workingItems = this.processGroupByWorkingItems(dataset, selectExpressions, groupByPart, havingPart, schemaColumns);

      if (orderByPart) {
        workingItems = this.processOrderByGroupedWorkingItems(workingItems, orderByPart, selectExpressions, isDistinct, groupByPart);
      }
    } else {
      workingItems = dataset.map(sourceRow => {
        const proj = this.projectRowDetailed(sourceRow, selectExpressions, schemaColumns);
        return { sourceRow, projectedRow: proj.projectedRow, projectedHeaders: proj.headers, projectedValues: proj.values };
      });

      if (orderByPart) {
        workingItems = this.processOrderByWorkingItems(workingItems, orderByPart, selectExpressions, isDistinct);
      }
    }

    if (isDistinct) {
      const seen = new Set();
      workingItems = workingItems.filter(item => {
        const key = JSON.stringify(item.projectedValues);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
    }

    const limit = fetchFirst || rownumLimit;
    if (limit !== null && limit >= 0) {
      workingItems = workingItems.slice(0, limit);
    }

    const finalRows = workingItems.map(item => item.projectedRow);
    const finalRowArrays = workingItems.map(item => item.projectedValues);
    const finalColumns = workingItems.length > 0
      ? workingItems[0].projectedHeaders
      : this.expandExpectedHeaders(selectExpressions, schemaColumns);
    const columnTypes = this.inferSelectColumnTypes(selectExpressions, schemaInfo, finalColumns, finalRowArrays);

    const executionTime = Math.round((performance.now() - startTime) * 100) / 100;

    return {
      type: 'SELECT',
      command: sql,
      columns: finalColumns,
      columnTypes,
      rows: finalRows,
      rowArrays: finalRowArrays,
      executionTimeMs: executionTime
    };
  }

  splitTopLevelSetOperations(sql) {
    const branches = [];
    const operators = [];
    let depth = 0;
    let inSingle = false;
    let inDouble = false;
    let startIdx = 0;

    for (let i = 0; i < sql.length; i++) {
      const ch = sql[i];
      if (ch === "'" && !inDouble) {
        if (inSingle && sql[i + 1] === "'") i++;
        else inSingle = !inSingle;
        continue;
      }
      if (ch === '"' && !inSingle) {
        inDouble = !inDouble;
        continue;
      }
      if (inSingle || inDouble) continue;
      if (ch === '(') {
        depth++;
        continue;
      }
      if (ch === ')') {
        if (depth > 0) depth--;
        continue;
      }
      if (depth === 0) {
        const prevCh = i > 0 ? sql[i - 1] : '';
        if (i === 0 || /[\s)]/.test(prevCh)) {
          const slice = sql.slice(i);
          const m = slice.match(/^(UNION\s+ALL|UNION|INTERSECT|MINUS)(?=[\s(]|$)/i);
          if (m) {
            const op = m[1].toUpperCase().replace(/\s+/g, ' ');
            branches.push(sql.slice(startIdx, i).trim());
            operators.push(op);
            i += m[1].length - 1;
            startIdx = i + 1;
          }
        }
      }
    }

    if (operators.length === 0) return null;
    branches.push(sql.slice(startIdx).trim());
    return { branches, operators };
  }

  execCompoundSelect(fullSql, { branches, operators }, outerRow, startTime) {
    for (let i = 0; i < branches.length; i++) {
      if (!branches[i]) {
        throw new OracleError('ORA-00936', 'missing expression');
      }
      if (i < branches.length - 1 && this.findTopLevelKeywordIndex(branches[i], /^ORDER\s+BY\b/i) !== -1) {
        throw new OracleError('ORA-00933', 'SQL command not properly ended');
      }
    }

    // Detach trailing FETCH FIRST / ORDER BY from the last branch so it sorts & limits the compound result
    let lastBranch = branches[branches.length - 1];
    let compoundFetchFirst = null;
    const fetchMatch = lastBranch.match(/\s+FETCH\s+FIRST\s+(\d+)\s+ROWS\s+ONLY\s*$/i);
    if (fetchMatch) {
      compoundFetchFirst = parseInt(fetchMatch[1], 10);
      lastBranch = lastBranch.slice(0, fetchMatch.index).trim();
    }

    let compoundOrderBy = null;
    const orderIdx = this.findTopLevelKeywordIndex(lastBranch, /^ORDER\s+BY\b/i);
    if (orderIdx !== -1) {
      compoundOrderBy = lastBranch.slice(orderIdx).replace(/^ORDER\s+BY\b/i, '').trim();
      lastBranch = lastBranch.slice(0, orderIdx).trim();
      if (!compoundOrderBy || compoundOrderBy.startsWith(',') || compoundOrderBy.endsWith(',')) {
        throw new OracleError('ORA-00936', 'missing expression');
      }
    }

    const normalizedBranches = [...branches.slice(0, -1), lastBranch];
    const toPairs = (res) => res.rows.map((row, idx) => ({
      values: (res.rowArrays && res.rowArrays[idx]) ? res.rowArrays[idx] : res.columns.map(c => row[c])
    }));

    const firstRes = this.execSelect(normalizedBranches[0], outerRow);
    const resultColumns = firstRes.columns;
    let accTypes = [...(firstRes.columnTypes || new Array(resultColumns.length).fill(null))];
    let accPairs = toPairs(firstRes);

    for (let k = 0; k < operators.length; k++) {
      const op = operators[k];
      const nextRes = this.execSelect(normalizedBranches[k + 1], outerRow);

      if (resultColumns.length !== nextRes.columns.length) {
        throw new OracleError('ORA-01789', 'query block has incorrect number of result columns');
      }

      const nextTypes = nextRes.columnTypes || new Array(resultColumns.length).fill(null);
      for (let colIdx = 0; colIdx < resultColumns.length; colIdx++) {
        const t1 = accTypes[colIdx];
        const t2 = nextTypes[colIdx];
        if (t1 && t2 && t1 !== 'NULL' && t2 !== 'NULL' && t1 !== t2) {
          throw new OracleError('ORA-01790', 'expression must have same datatype as corresponding expression');
        }
        if ((!t1 || t1 === 'NULL') && t2 && t2 !== 'NULL') {
          accTypes[colIdx] = t2;
        }
      }

      const nextPairs = toPairs(nextRes);
      if (op === 'UNION ALL') {
        accPairs = [...accPairs, ...nextPairs];
      } else if (op === 'UNION') {
        const map = new Map();
        for (const pair of [...accPairs, ...nextPairs]) {
          const key = JSON.stringify(pair.values);
          if (!map.has(key)) map.set(key, pair);
        }
        accPairs = Array.from(map.values());
      } else if (op === 'INTERSECT') {
        const rightKeys = new Set(nextPairs.map(p => JSON.stringify(p.values)));
        const seen = new Set();
        accPairs = accPairs.filter(p => {
          const key = JSON.stringify(p.values);
          if (!rightKeys.has(key) || seen.has(key)) return false;
          seen.add(key);
          return true;
        });
      } else if (op === 'MINUS') {
        const rightKeys = new Set(nextPairs.map(p => JSON.stringify(p.values)));
        const seen = new Set();
        accPairs = accPairs.filter(p => {
          const key = JSON.stringify(p.values);
          if (rightKeys.has(key) || seen.has(key)) return false;
          seen.add(key);
          return true;
        });
      }
    }

    if (compoundOrderBy) {
      const criteria = this.parseOrderByCriteria(compoundOrderBy);
      const upperHeaders = resultColumns.map(c => c.toUpperCase());
      accPairs = [...accPairs].sort((a, b) => {
        for (const crit of criteria) {
          let colIdx = -1;
          if (/^\d+$/.test(crit.expr)) {
            const pos = parseInt(crit.expr, 10);
            if (pos < 1 || pos > resultColumns.length) {
              throw new OracleError('ORA-01785', 'ORDER BY item must be the number of a SELECT-list expression');
            }
            colIdx = pos - 1;
          } else {
            const targetUpper = crit.expr.toUpperCase();
            const matches = [];
            upperHeaders.forEach((h, idx) => {
              if (h === targetUpper) matches.push(idx);
            });
            if (matches.length > 1) {
              throw new OracleError('ORA-00960', 'ambiguous column naming in select list');
            }
            if (matches.length === 0) {
              throw new OracleError('ORA-00904', `"${targetUpper}": invalid identifier`);
            }
            colIdx = matches[0];
          }

          const valA = a.values[colIdx];
          const valB = b.values[colIdx];
          if (valA === valB) continue;
          if (valA === null || valA === undefined) return crit.nullsFirst ? -1 : 1;
          if (valB === null || valB === undefined) return crit.nullsFirst ? 1 : -1;
          if (typeof valA === 'number' && typeof valB === 'number') {
            return crit.dir === 'ASC' ? valA - valB : valB - valA;
          }
          const comp = String(valA).localeCompare(String(valB));
          return crit.dir === 'ASC' ? comp : -comp;
        }
        return 0;
      });
    }

    if (compoundFetchFirst !== null && compoundFetchFirst >= 0) {
      accPairs = accPairs.slice(0, compoundFetchFirst);
    }

    const finalRows = accPairs.map(p => {
      const obj = {};
      for (let i = 0; i < resultColumns.length; i++) {
        obj[resultColumns[i]] = p.values[i];
      }
      return obj;
    });

    return {
      type: 'SELECT',
      command: fullSql,
      columns: resultColumns,
      columnTypes: accTypes,
      rows: finalRows,
      rowArrays: accPairs.map(p => p.values),
      executionTimeMs: Math.round((performance.now() - startTime) * 100) / 100
    };
  }

  mapOracleTypeGroup(rawType) {
    if (!rawType) return null;
    const t = String(rawType).trim().toUpperCase();
    if (/^(?:NUMBER|INT|INTEGER|SMALLINT|FLOAT|DECIMAL|NUMERIC|BINARY_FLOAT|BINARY_DOUBLE|BOOLEAN)\b/.test(t)) return 'NUMBER';
    if (/^(?:VARCHAR2|VARCHAR|NVARCHAR2|CHAR|NCHAR|CLOB|NCLOB)\b/.test(t)) return 'CHAR';
    if (/^(?:DATE|TIMESTAMP)\b/.test(t)) return 'DATE';
    return null;
  }

  inferExpressionTypeGroup(rawExpr, schemaTypeMap = {}) {
    if (!rawExpr) return null;
    const expr = rawExpr.trim();
    if (/^NULL$/i.test(expr)) return 'NULL';
    if (/^'(?:[^']|'')*'$/.test(expr)) return 'CHAR';
    if (/^[+-]?\d+(?:\.\d+)?$/.test(expr)) return 'NUMBER';
    if (/^(?:SYSDATE|CURRENT_DATE|SYSTIMESTAMP|CURRENT_TIMESTAMP)$/i.test(expr)) return 'DATE';
    if (/^(?:DATE|TIMESTAMP)\s*'[^']*'$/i.test(expr)) return 'DATE';
    if (this.findTopLevelOperator && this.findTopLevelOperator(expr, '||') !== -1) return 'CHAR';
    if (/^(?:TO_CHAR|UPPER|LOWER|INITCAP|TRIM|LTRIM|RTRIM|SUBSTR|CONCAT|LPAD|RPAD|REPLACE)\s*\(/i.test(expr)) return 'CHAR';
    if (/^(?:TO_NUMBER|COUNT|SUM|AVG|LENGTH|INSTR|ABS|MOD|CEIL|FLOOR|SQRT|POWER|SIGN|MONTHS_BETWEEN)\s*\(/i.test(expr)) return 'NUMBER';
    if (/^(?:TO_DATE|TO_TIMESTAMP|ADD_MONTHS|NEXT_DAY|LAST_DAY)\s*\(/i.test(expr)) return 'DATE';
    const fnHead = expr.match(/^([a-zA-Z_][a-zA-Z0-9_$#]*)\s*\(/);
    if (fnHead) {
      const uFn = this.getFunction(fnHead[1]);
      if (uFn) return this.mapOracleTypeGroup(uFn.returnType);
    }
    const upper = expr.toUpperCase();
    if (schemaTypeMap[upper]) return schemaTypeMap[upper];
    if (/^[A-Z_][A-Z0-9_$#]*$/.test(expr)) {
      const uFn0 = this.getFunction(upper);
      if (uFn0) return this.mapOracleTypeGroup(uFn0.returnType);
    }
    if (/^[A-Z_][A-Z0-9_$#]*\.[A-Z_][A-Z0-9_$#]*$/i.test(expr)) {
      const colOnly = upper.split('.')[1];
      if (schemaTypeMap[colOnly]) return schemaTypeMap[colOnly];
    }
    return null;
  }

  inferSelectColumnTypes(selectExpressions, schemaInfo, finalColumns, finalRowArrays) {
    const schemaColumns = schemaInfo?.orderedColumns || [];
    const schemaTypeMap = schemaInfo?.columnTypeMap || {};
    const inferred = [];

    for (const item of selectExpressions) {
      if (item.isWildcard) {
        if (item.expr === '*') {
          if (schemaColumns.length > 0) {
            for (const sc of schemaColumns) inferred.push(sc.typeGroup || null);
          } else {
            for (let i = 0; i < finalColumns.length; i++) inferred.push(null);
          }
        } else {
          const pfx = item.expr.slice(0, -2).toUpperCase();
          for (const sc of schemaColumns) {
            if (sc.prefixes.includes(pfx)) inferred.push(sc.typeGroup || null);
          }
        }
      } else {
        inferred.push(this.inferExpressionTypeGroup(item.expr, schemaTypeMap));
      }
    }

    return finalColumns.map((_, colIdx) => {
      let t = inferred[colIdx] || null;
      if (!t || t === 'NULL') {
        for (let r = 0; r < finalRowArrays.length; r++) {
          const val = finalRowArrays[r]?.[colIdx];
          if (val !== null && val !== undefined) {
            if (typeof val === 'number') { t = 'NUMBER'; break; }
            if (typeof val === 'string') { t = 'CHAR'; break; }
          }
        }
      }
      return t;
    });
  }

  getTableColumnNames(tableName) {
    if (!tableName) return [];
    const cte = this.resolveCte(tableName);
    if (cte && cte.columns) {
      return cte.columns.map(c => c.toUpperCase());
    }
    const table = this.getTable(tableName);
    if (table && table.columns) {
      return table.columns.map(c => c.name.toUpperCase());
    }
    const view = this.getView(tableName);
    if (view) {
      try {
        const viewRes = this.execSelect(view.query);
        return viewRes.columns.map(c => c.toUpperCase());
      } catch (e) {
        return [];
      }
    }
    return [];
  }

  getExplicitJoinRegex() {
    return /\s+(NATURAL\s+(?:(?:INNER|LEFT(?:\s+OUTER)?|RIGHT(?:\s+OUTER)?|FULL(?:\s+OUTER)?)\s+)?JOIN|INNER\s+JOIN|LEFT\s+(?:OUTER\s+)?JOIN|RIGHT\s+(?:OUTER\s+)?JOIN|FULL\s+(?:OUTER\s+)?JOIN|CROSS\s+JOIN|JOIN)\s+/i;
  }

  parseExplicitJoinStep(joinTypeRaw, targetStr, precedingSql = '') {
    const joinType = joinTypeRaw.toUpperCase().replace(/\s+/g, ' ');
    let tablePart = targetStr;
    let onCondition = null;
    let joinCols = null;

    const usingMatch = targetStr.match(/\bUSING\s*\(([\s\S]+?)\)/i);
    const onIdx = targetStr.search(/\bON\b/i);

    if (usingMatch) {
      tablePart = targetStr.substring(0, usingMatch.index).trim();
      joinCols = usingMatch[1].split(',').map(c => c.trim().toUpperCase());
    } else if (onIdx !== -1) {
      tablePart = targetStr.substring(0, onIdx).trim();
      onCondition = targetStr.substring(onIdx + 2).trim();
    }

    if ((joinType === 'CROSS JOIN' || joinType.startsWith('NATURAL')) && (usingMatch || onIdx !== -1)) {
      const badKw = usingMatch ? 'USING' : 'ON';
      const fullPrefix = `${precedingSql} ${tablePart}`.replace(/\s+/g, ' ').trim();
      const snippet = fullPrefix.length > 48 ? fullPrefix.slice(-48) : fullPrefix;
      throw new OracleError(
        'ORA-03048',
        `SQL reserved word '${badKw}' is not syntactically valid following '...${snippet}'`
      );
    }

    if (joinType !== 'CROSS JOIN' && !joinType.startsWith('NATURAL') && !usingMatch && onIdx === -1) {
      throw new OracleError('ORA-00905', 'missing keyword');
    }

    return { joinType, tablePart, onCondition, joinCols, hasOn: onIdx !== -1 };
  }

  resolveFromClause(fromClause) {
    const joinRegex = this.getExplicitJoinRegex();

    if (joinRegex.test(fromClause)) {
      return this.resolveExplicitJoins(fromClause);
    }

    const tableRefs = this.splitCommaExpressions(fromClause);
    let combined = null;

    for (const tRef of tableRefs) {
      const { tableName, alias } = this.parseTableRef(tRef);
      const rows = this.getTableRowsExpanded(tableName, alias);

      if (combined === null) {
        combined = rows;
      } else {
        const temp = [];
        for (const left of combined) {
          for (const right of rows) {
            temp.push(this.mergeJoinedRows(left, right));
          }
        }
        combined = temp;
      }
    }

    return combined || [];
  }

  mergeJoinedRows(left, right, coalesceCols = null) {
    const merged = Object.assign({}, left, right);
    const ambiguous = new Set([
      ...(left && left.__ambiguousCols ? left.__ambiguousCols : []),
      ...(right && right.__ambiguousCols ? right.__ambiguousCols : [])
    ]);
    const coalesceSet = new Set((coalesceCols || []).map(c => c.toUpperCase()));

    if (left && right) {
      for (const k of Object.keys(left)) {
        if (k.includes('.')) continue;
        if (Object.prototype.hasOwnProperty.call(right, k)) {
          if (coalesceSet.has(k)) {
            merged[k] = (left[k] !== null && left[k] !== undefined) ? left[k] : right[k];
          } else {
            ambiguous.add(k);
          }
        }
      }
    }

    Object.defineProperty(merged, '__ambiguousCols', {
      value: ambiguous,
      enumerable: false,
      configurable: true
    });
    return merged;
  }

  getFromSchemaInfo(fromClause) {
    const joinRegex = this.getExplicitJoinRegex();
    const seenCols = new Set();
    const ambiguousCols = new Set();
    const sentinelRow = {};
    const orderedColumns = [];
    const columnTypeMap = {};

    const addTableCols = (tableName, alias, coalesceSet = null) => {
      const cteObj = this.resolveCte(tableName);
      const tableObj = !cteObj ? this.getTable(tableName) : null;
      const viewObj = (!cteObj && !tableObj) ? this.getView(tableName) : null;
      let colsWithTypes = [];
      if (cteObj && cteObj.columns) {
        colsWithTypes = cteObj.columns.map((c, idx) => ({
          name: c,
          typeGroup: (cteObj.columnTypes && cteObj.columnTypes[idx]) || null
        }));
      } else if (tableObj && tableObj.columns) {
        colsWithTypes = tableObj.columns.map(c => ({
          name: c.name,
          typeGroup: this.mapOracleTypeGroup(c.type)
        }));
      } else if (viewObj) {
        try {
          const viewRes = this.execSelect(viewObj.query);
          colsWithTypes = viewRes.columns.map((c, idx) => ({
            name: c,
            typeGroup: (viewRes.columnTypes && viewRes.columnTypes[idx]) || null
          }));
        } catch (e) {
          colsWithTypes = [];
        }
      }
      const pfx = (alias || tableName).toUpperCase();
      const tbl = tableName.toUpperCase();
      for (const colMeta of colsWithTypes) {
        const colUpper = colMeta.name.toUpperCase();
        const isCoalesced = Boolean(coalesceSet && coalesceSet.has(colUpper) && seenCols.has(colUpper));
        if (seenCols.has(colUpper)) {
          if (!coalesceSet || !coalesceSet.has(colUpper)) {
            ambiguousCols.add(colUpper);
          }
        } else {
          seenCols.add(colUpper);
          if (colMeta.typeGroup) columnTypeMap[colUpper] = colMeta.typeGroup;
        }
        if (colMeta.typeGroup) {
          columnTypeMap[`${pfx}.${colUpper}`] = colMeta.typeGroup;
          columnTypeMap[`${tbl}.${colUpper}`] = colMeta.typeGroup;
        }
        if (!isCoalesced) {
          orderedColumns.push({
            header: colUpper,
            typeGroup: colMeta.typeGroup,
            prefixes: pfx === tbl ? [pfx] : [pfx, tbl],
            lookupKey: `${pfx}.${colUpper}`
          });
        }
        sentinelRow[colUpper] = null;
        sentinelRow[`${pfx}.${colUpper}`] = null;
        sentinelRow[`${tbl}.${colUpper}`] = null;
      }
    };

    if (joinRegex.test(fromClause)) {
      const parts = fromClause.split(joinRegex);
      const first = this.parseTableRef(parts[0].trim());
      addTableCols(first.tableName, first.alias);

      for (let i = 1; i < parts.length; i += 2) {
        const precedingSql = parts.slice(0, i + 1).join(' ');
        const step = this.parseExplicitJoinStep(parts[i], parts[i + 1].trim(), precedingSql);
        let joinCols = step.joinCols;

        const target = this.parseTableRef(step.tablePart);
        if (step.joinType.startsWith('NATURAL')) {
          const rightCols = this.getTableColumnNames(target.tableName);
          joinCols = rightCols.filter(c => seenCols.has(c.toUpperCase())).map(c => c.toUpperCase());
        }
        addTableCols(target.tableName, target.alias, joinCols ? new Set(joinCols) : null);

        if (step.hasOn && ambiguousCols.size > 0) {
          Object.defineProperty(sentinelRow, '__ambiguousCols', {
            value: new Set(ambiguousCols),
            enumerable: false,
            configurable: true
          });
          this.tryValidateAmbiguousOnly(() => this.evaluateWhereCondition(sentinelRow, step.onCondition));
        }
      }
    } else {
      const tableRefs = this.splitCommaExpressions(fromClause);
      for (const tRef of tableRefs) {
        const { tableName, alias } = this.parseTableRef(tRef);
        addTableCols(tableName, alias);
      }
    }

    Object.defineProperty(sentinelRow, '__ambiguousCols', {
      value: ambiguousCols,
      enumerable: false,
      configurable: true
    });
    return { ambiguousCols, sentinelRow, orderedColumns, columnTypeMap };
  }

  tryValidateAmbiguousOnly(fn) {
    try {
      fn();
    } catch (err) {
      if (err instanceof OracleError && err.code === 'ORA-00918') {
        throw err;
      }
    }
  }

  validateAmbiguousColumnsInSelect(sentinelRow, { selectExpressions, wherePart, groupByPart, havingPart, orderByPart }) {
    if (wherePart) {
      const resolvedWhere = this.resolveWhereSubqueries(wherePart);
      this.tryValidateAmbiguousOnly(() => this.evaluateWhereCondition(sentinelRow, resolvedWhere));
    }

    if (groupByPart) {
      const groupCols = this.splitCommaExpressions(groupByPart);
      for (const gc of groupCols) {
        this.tryValidateAmbiguousOnly(() => this.evaluateExpression(gc.trim(), sentinelRow));
      }
    }

    for (const item of selectExpressions) {
      if (item.isWildcard) continue;
      if (item.isAggregate) {
        this.tryValidateAmbiguousOnly(() => this.evaluateAggregateExpression(item.expr, [sentinelRow]));
      } else {
        this.tryValidateAmbiguousOnly(() => this.evaluateExpression(item.expr, sentinelRow));
      }
    }

    if (havingPart) {
      this.tryValidateAmbiguousOnly(() => this.evaluateHavingCondition([sentinelRow], {}, havingPart, [], sentinelRow));
    }

    if (orderByPart) {
      const criteria = this.parseOrderByCriteria(orderByPart);
      for (const crit of criteria) {
        if (/^\d+$/.test(crit.expr)) continue;
        const upperExpr = crit.expr.toUpperCase();
        const matchesAlias = selectExpressions.some(e =>
          !e.isWildcard && (e.alias.toUpperCase() === upperExpr || e.expr.toUpperCase() === upperExpr)
        );
        if (!matchesAlias) {
          this.tryValidateAmbiguousOnly(() => this.evaluateExpression(crit.expr, sentinelRow));
        }
      }
    }
  }

  resolveExplicitJoins(fromClause) {
    const parts = fromClause.split(this.getExplicitJoinRegex());

    const firstTable = this.parseTableRef(parts[0].trim());
    let result = this.getTableRowsExpanded(firstTable.tableName, firstTable.alias);

    for (let i = 1; i < parts.length; i += 2) {
      const precedingSql = parts.slice(0, i + 1).join(' ');
      const step = this.parseExplicitJoinStep(parts[i], parts[i + 1].trim(), precedingSql);
      let joinCols = step.joinCols;

      const targetTable = this.parseTableRef(step.tablePart);
      const targetRows = this.getTableRowsExpanded(targetTable.tableName, targetTable.alias);

      if (step.joinType.startsWith('NATURAL')) {
        const rightCols = this.getTableColumnNames(targetTable.tableName);
        const leftCols = result.length > 0
          ? Object.keys(result[0]).filter(k => !k.includes('.')).map(k => k.toUpperCase())
          : this.getTableColumnNames(firstTable.tableName);

        const commonCols = rightCols.filter(c => leftCols.includes(c));
        joinCols = commonCols;
      }

      result = this.performJoin(result, targetRows, step.joinType, step.onCondition, targetTable, joinCols);
    }

    return result;
  }

  performJoin(leftRows, rightRows, joinType, onCondition, rightMeta, joinCols = null) {
    const output = [];
    const rightMatched = new Set();

    for (const left of leftRows) {
      let hasMatch = false;
      for (let j = 0; j < rightRows.length; j++) {
        const right = rightRows[j];
        const merged = this.mergeJoinedRows(left, right, joinCols);

        let matches = false;
        if (joinCols && joinCols.length > 0) {
          matches = true;
          for (const col of joinCols) {
            const leftVal = left[col];
            const rightVal = right[col];
            if (leftVal === null || leftVal === undefined || rightVal === null || rightVal === undefined || String(leftVal) !== String(rightVal)) {
              matches = false;
              break;
            }
          }
        } else if (onCondition) {
          matches = this.evaluateWhereCondition(merged, onCondition);
        } else {
          // Cross join or natural join with no common columns
          matches = true;
        }

        if (matches) {
          hasMatch = true;
          rightMatched.add(j);
          output.push(merged);
        }
      }

      if (!hasMatch && (joinType.includes('LEFT') || joinType.includes('FULL'))) {
        const nullRight = {};
        if (rightRows.length > 0) {
          for (const k of Object.keys(rightRows[0])) nullRight[k] = null;
        }
        output.push(this.mergeJoinedRows(left, nullRight, joinCols));
      }
    }

    if (joinType.includes('RIGHT') || joinType.includes('FULL')) {
      for (let j = 0; j < rightRows.length; j++) {
        if (!rightMatched.has(j)) {
          const nullLeft = {};
          if (leftRows.length > 0) {
            for (const k of Object.keys(leftRows[0])) nullLeft[k] = null;
          }
          output.push(this.mergeJoinedRows(nullLeft, rightRows[j], joinCols));
        }
      }
    }

    return output;
  }

  getTableRowsExpanded(tableName, alias) {
    let rawRows = [];
    let colNames = [];

    const cte = this.resolveCte(tableName);
    if (cte) {
      rawRows = cte.rows;
      colNames = cte.columns;
    } else {
      const table = this.getTable(tableName);
      if (table) {
        rawRows = table.rows;
        colNames = table.columns.map(c => c.name);
      } else {
        const view = this.getView(tableName);
        if (view) {
          const viewRes = this.execSelect(view.query);
          rawRows = viewRes.rows;
          colNames = viewRes.columns;
        } else {
          throw new OracleError('ORA-00942', 'table or view does not exist');
        }
      }
    }

    const pfx = alias || tableName;
    return rawRows.map(r => {
      const mapped = {};
      for (const [k, v] of Object.entries(r)) {
        mapped[k.toUpperCase()] = v;
        mapped[`${pfx.toUpperCase()}.${k.toUpperCase()}`] = v;
        mapped[`${tableName.toUpperCase()}.${k.toUpperCase()}`] = v;
      }
      return mapped;
    });
  }

  parseTableRef(str) {
    const parts = str.trim().split(/\s+(?:AS\s+)?/i);
    const tableName = parts[0].trim();
    const alias = parts.length > 1 ? parts[1].trim() : null;
    return { tableName, alias };
  }

  findTopLevelAs(expr) {
    let i = 0;
    while (i < expr.length) {
      if (expr[i] === "'") {
        i++;
        while (i < expr.length) {
          if (expr[i] === "'") {
            i++;
            if (i < expr.length && expr[i] === "'") i++;
            else break;
          } else {
            i++;
          }
        }
        continue;
      }
      if (expr[i] === '"') {
        i++;
        while (i < expr.length && expr[i] !== '"') i++;
        if (i < expr.length) i++;
        continue;
      }
      if (expr[i] === '(') {
        let depth = 1;
        i++;
        let inQuote = false;
        while (i < expr.length && depth > 0) {
          if (expr[i] === "'") inQuote = !inQuote;
          else if (!inQuote) {
            if (expr[i] === '(') depth++;
            else if (expr[i] === ')') depth--;
          }
          i++;
        }
        continue;
      }
      if ((i === 0 || /\s/.test(expr[i - 1])) && expr.slice(i, i + 2).toUpperCase() === 'AS' && (i + 2 === expr.length || /\s/.test(expr[i + 2]))) {
        return { index: i, length: 2 };
      }
      i++;
    }
    return null;
  }

  hasInvalidAdjacentTerms(expr) {
    if (!expr) return false;
    const tokens = [];
    let i = 0;
    const str = expr.trim();

    while (i < str.length) {
      if (/\s/.test(str[i])) {
        i++;
        continue;
      }

      // Single-quoted string literal '...'
      if (str[i] === "'") {
        i++;
        while (i < str.length) {
          if (str[i] === "'") {
            i++;
            if (i < str.length && str[i] === "'") i++;
            else break;
          } else {
            i++;
          }
        }
        tokens.push('TERM');
        continue;
      }

      // Double-quoted identifier "..."
      if (str[i] === '"') {
        i++;
        while (i < str.length && str[i] !== '"') i++;
        if (i < str.length) i++;
        tokens.push('TERM');
        continue;
      }

      // Parentheses ( ... )
      if (str[i] === '(') {
        let depth = 1;
        const start = i + 1;
        i++;
        let inQuote = false;
        while (i < str.length && depth > 0) {
          if (str[i] === "'") inQuote = !inQuote;
          else if (!inQuote) {
            if (str[i] === '(') depth++;
            else if (str[i] === ')') depth--;
          }
          i++;
        }
        const inner = str.slice(start, i - 1).trim();
        if (!/^SELECT\b/i.test(inner)) {
          const parts = this.splitCommaExpressions(inner);
          for (const p of parts) {
            if (this.hasInvalidAdjacentTerms(p.trim())) return true;
          }
        }
        tokens.push('TERM');
        continue;
      }

      // Concatenation operator ||
      if (str.startsWith('||', i)) {
        tokens.push('OP');
        i += 2;
        continue;
      }

      // Binary / comparison operators
      if (str.startsWith('!=', i) || str.startsWith('<>', i) || str.startsWith('<=', i) || str.startsWith('>=', i) || str.startsWith(':=', i)) {
        tokens.push('OP');
        i += 2;
        continue;
      }

      if (['+', '-', '*', '/', '=', '<', '>', '~', '^', '%', '&', '|'].includes(str[i])) {
        tokens.push('OP');
        i++;
        continue;
      }

      // Word: identifier, number, keyword, or function name
      if (/^AT\s+(?:TIME\s+ZONE|LOCAL)\b/i.test(str.slice(i))) {
        const atMatch = str.slice(i).match(/^AT\s+(?:TIME\s+ZONE|LOCAL)\b/i);
        i += atMatch[0].length;
        tokens.push('OP');
        continue;
      }

      const wordMatch = str.slice(i).match(/^[a-zA-Z0-9_$#.]+/);
      if (wordMatch) {
        const word = wordMatch[0];
        i += word.length;
        let j = i;
        while (j < str.length && /\s/.test(str[j])) j++;
        if (/^(?:DATE|TIMESTAMP)$/i.test(word) && j < str.length && str[j] === "'") {
          j++;
          while (j < str.length) {
            if (str[j] === "'") {
              j++;
              if (j < str.length && str[j] === "'") j++;
              else break;
            } else {
              j++;
            }
          }
          i = j;
          tokens.push('TERM');
          continue;
        }
        if (j < str.length && str[j] === '(') {
          let depth = 1;
          const funcStart = j + 1;
          j++;
          let inQuote = false;
          while (j < str.length && depth > 0) {
            if (str[j] === "'") inQuote = !inQuote;
            else if (!inQuote) {
              if (str[j] === '(') depth++;
              else if (str[j] === ')') depth--;
            }
            j++;
          }
          const funcArgs = str.slice(funcStart, j - 1).trim();
          if (funcArgs) {
            if (word.toUpperCase() === 'EXTRACT' && /\bFROM\b/i.test(funcArgs)) {
              const afterFrom = funcArgs.replace(/^[a-zA-Z_]+\s+FROM\s+/i, '').trim();
              if (afterFrom && this.hasInvalidAdjacentTerms(afterFrom)) return true;
            } else {
              const parts = this.splitCommaExpressions(funcArgs);
              for (const p of parts) {
                if (this.hasInvalidAdjacentTerms(p.trim())) return true;
              }
            }
          }
          i = j;
          tokens.push('TERM');
          continue;
        }

        if (word.toUpperCase() === 'CASE') {
          if (tokens.length > 0 && tokens[tokens.length - 1] === 'TERM') {
            return true;
          }
          tokens.push('OP');
        } else if (/^(AND|OR|NOT|LIKE|IN|IS|BETWEEN|ESCAPE|WHEN|THEN|ELSE|END|DISTINCT|DESTINCT|ALL)$/i.test(word)) {
          tokens.push('OP');
        } else {
          tokens.push('TERM');
        }
        continue;
      }

      i++;
    }

    for (let k = 0; k < tokens.length - 1; k++) {
      if (tokens[k] === 'TERM' && tokens[k + 1] === 'TERM') {
        return true;
      }
    }
    return false;
  }

  hasTopLevelAggregate(expr) {
    let depth = 0;
    let inSingle = false;
    let inDouble = false;
    let skipDepth = -1;
    const str = String(expr || '');

    for (let i = 0; i < str.length; i++) {
      const ch = str[i];
      if (ch === "'" && !inDouble) {
        if (inSingle && str[i + 1] === "'") i++;
        else inSingle = !inSingle;
        continue;
      }
      if (ch === '"' && !inSingle) {
        inDouble = !inDouble;
        continue;
      }
      if (inSingle || inDouble) continue;

      if (ch === '(') {
        depth++;
        if (skipDepth === -1) {
          const inner = str.slice(i + 1).trimStart();
          if (/^(?:SELECT|WITH)\b/i.test(inner)) {
            skipDepth = depth;
          }
        }
        continue;
      }
      if (ch === ')') {
        if (skipDepth === depth) skipDepth = -1;
        if (depth > 0) depth--;
        continue;
      }

      if (skipDepth === -1) {
        const prev = i > 0 ? str[i - 1] : ' ';
        if (!/[a-zA-Z0-9_$#]/.test(prev)) {
          if (/^(?:COUNT|SUM|AVG|MIN|MAX)\s*\(/i.test(str.slice(i))) {
            return true;
          }
        }
      }
    }
    return false;
  }

  parseSelectColumns(colsStr) {
    if (colsStr.trim() === '*') {
      return [{ expr: '*', alias: '*', isWildcard: true, isAggregate: false }];
    }

    const trimmedCols = colsStr.trim();
    if (trimmedCols.startsWith(',') || trimmedCols.endsWith(',')) {
      throw new OracleError('ORA-00936', 'missing expression');
    }

    const items = this.splitCommaExpressions(colsStr);
    const parsed = [];

    for (const item of items) {
      if (!item.trim()) {
        throw new OracleError('ORA-00936', 'missing expression');
      }
      let expr = item.trim();
      let alias = null;

      // In Oracle, single quotes are string literals and CANNOT be used as column aliases.
      // E.g.: SELECT 1+1 AS 'Result' FROM dual OR SELECT (1+1 AS 'Result') FROM dual
      // Oracle throws ORA-00923: FROM keyword not found where expected
      if (/\bAS\s+'[^']*'/i.test(expr)) {
        throw new OracleError('ORA-00923', 'FROM keyword not found where expected');
      }

      // Check if alias is provided in single quotes without AS: e.g. SELECT 1+1 'Result' FROM dual
      const trailingSingleQuoteAlias = expr.match(/^([\s\S]+?)\s+('[^']*')$/);
      if (trailingSingleQuoteAlias) {
        const preceding = trailingSingleQuoteAlias[1].trim();
        const isOperatorEnding = /(?:[-+*/=<>!~|,]|\|\||\b(?:LIKE|IN|IS|AND|OR|NOT|THEN|ELSE|WHEN|CASE|BETWEEN|DATE|TIMESTAMP))\s*$/i.test(preceding);
        if (!isOperatorEnding) {
          throw new OracleError('ORA-00923', 'FROM keyword not found where expected');
        }
      }

      // Check for invalid syntax: AS inside parentheses for non-subquery / non-CAST expressions
      // e.g. SELECT (1+1 AS Result) FROM dual; -> ORA-00907: missing right parenthesis
      const invalidParenAs = expr.match(/^\s*\(\s*(?!SELECT\b|CAST\b)[\s\S]+?\bAS\b[\s\S]+?\)\s*$/i);
      if (invalidParenAs) {
        throw new OracleError('ORA-00907', 'missing right parenthesis');
      }

      // 1. Explicit AS alias: expr AS "alias" or expr AS alias
      const topLevelAs = this.findTopLevelAs(expr);
      if (topLevelAs) {
        const left = expr.slice(0, topLevelAs.index).trim();
        const right = expr.slice(topLevelAs.index + topLevelAs.length).trim();
        if (!left) {
          throw new OracleError('ORA-00936', 'missing expression');
        }
        if (!right || right.startsWith("'")) {
          throw new OracleError('ORA-00923', 'FROM keyword not found where expected');
        }
        if (right.startsWith('"') && right.endsWith('"') && right.length >= 2) {
          alias = right.slice(1, -1); // Case-sensitive: retain exact casing for double quotes!
        } else if (/^[a-zA-Z][a-zA-Z0-9_$#]*$/.test(right)) {
          if (ORACLE_RESERVED_WORDS.has(right.toUpperCase())) {
            throw new OracleError('ORA-00923', 'FROM keyword not found where expected');
          }
          alias = right.toUpperCase();
        } else {
          // If right is a number, function call, multiple words, etc.
          throw new OracleError('ORA-00923', 'FROM keyword not found where expected');
        }
        expr = left;
      } else {
        // 2. Implicit alias without AS: expr "alias" or expr alias
        // An unquoted alias MUST start with a letter: [a-zA-Z][a-zA-Z0-9_$#]*
        // A quoted alias starts and ends with "..."
        const spaceMatch = expr.match(/^([\s\S]+?)\s+([a-zA-Z][a-zA-Z0-9_$#]*|"[\s\S]+?")$/i);
        const isAggOrFunc = /^[A-Z_]+\s*\(.*?\)$/i.test(expr);
        if (spaceMatch && !isAggOrFunc) {
          const preceding = spaceMatch[1].trim();
          const rawAlias = spaceMatch[2].trim();
          const isOperatorEnding = /(?:[-+*/=<>!~|,]|\|\||\b(?:LIKE|IN|IS|AND|OR|NOT|THEN|ELSE|WHEN|CASE|BETWEEN|DATE|TIMESTAMP))\s*$/i.test(preceding);

          if (!isOperatorEnding && !(rawAlias.toUpperCase() === 'END' && /\bCASE\b/i.test(preceding))) {
            if (rawAlias.startsWith('"') && rawAlias.endsWith('"')) {
              expr = preceding;
              alias = rawAlias.slice(1, -1); // Case-sensitive: retain exact casing!
            } else if (ORACLE_RESERVED_WORDS.has(rawAlias.toUpperCase())) {
              // In Oracle, using a reserved keyword as an unquoted alias without AS (e.g. SELECT 1 values FROM dual)
              // causes Oracle to expect the FROM keyword and throw ORA-00923
              throw new OracleError('ORA-00923', 'FROM keyword not found where expected');
            } else {
              expr = preceding;
              alias = rawAlias.toUpperCase();
            }
          }
        }

        if (!alias) {
          const dotParts = expr.split('.');
          if (dotParts.length === 2 && /^[a-zA-Z0-9_$#]+$/.test(dotParts[1].trim())) {
            alias = dotParts[1].trim().toUpperCase();
          } else {
            alias = expr.toUpperCase().replace(/\s+/g, ' ');
          }
        }
      }

      // 3. Check for invalid adjacent terms in expr (e.g. SELECT 11 ABS(-10) FROM dual, SELECT 11 22 FROM dual)
      if (this.hasInvalidAdjacentTerms(expr)) {
        throw new OracleError('ORA-00923', 'FROM keyword not found where expected');
      }

      const isAgg = this.hasTopLevelAggregate(expr);
      parsed.push({
        expr,
        alias: alias || expr.toUpperCase(),
        isWildcard: expr === '*' || expr.endsWith('.*'),
        isAggregate: isAgg
      });
    }

    return parsed;
  }

  expandExpectedHeaders(selectExpressions, schemaColumns = null) {
    const headers = [];
    for (const item of selectExpressions) {
      if (item.isWildcard) {
        if (item.expr === '*' && schemaColumns && schemaColumns.length > 0) {
          for (const sc of schemaColumns) headers.push(sc.header);
        } else if (item.expr !== '*' && schemaColumns) {
          const pfx = item.expr.slice(0, -2).toUpperCase();
          for (const sc of schemaColumns) {
            if (sc.prefixes.includes(pfx)) headers.push(sc.header);
          }
        }
      } else {
        headers.push(item.alias);
      }
    }
    return headers.length > 0 ? headers : selectExpressions.map(e => e.alias);
  }

  projectRowDetailed(row, selectExpressions, schemaColumns = null) {
    const projectedRow = {};
    const headers = [];
    const values = [];

    for (const item of selectExpressions) {
      if (item.isWildcard) {
        if (item.expr === '*') {
          if (schemaColumns && schemaColumns.length > 0) {
            for (const sc of schemaColumns) {
              const val = row[sc.lookupKey] !== undefined ? row[sc.lookupKey] : row[sc.header];
              headers.push(sc.header);
              values.push(val);
              projectedRow[sc.header] = val;
            }
          } else {
            for (const [k, v] of Object.entries(row)) {
              if (!k.includes('.')) {
                headers.push(k);
                values.push(v);
                projectedRow[k] = v;
              }
            }
          }
        } else {
          const pfx = item.expr.slice(0, -2).toUpperCase();
          const matchingSchema = schemaColumns ? schemaColumns.filter(sc => sc.prefixes.includes(pfx)) : [];
          if (matchingSchema.length > 0) {
            for (const sc of matchingSchema) {
              const directKey = `${pfx}.${sc.header}`;
              const val = row[directKey] !== undefined ? row[directKey] : row[sc.lookupKey];
              headers.push(sc.header);
              values.push(val);
              projectedRow[sc.header] = val;
            }
          } else {
            for (const [k, v] of Object.entries(row)) {
              if (k.startsWith(pfx + '.')) {
                const cleanKey = k.substring(pfx.length + 1);
                headers.push(cleanKey);
                values.push(v);
                projectedRow[cleanKey] = v;
              }
            }
          }
        }
      } else {
        const val = this.evaluateExpression(item.expr, row);
        headers.push(item.alias);
        values.push(val);
        projectedRow[item.alias] = val;
      }
    }

    return { projectedRow, headers, values };
  }

  projectSingleRow(row, selectExpressions, schemaColumns = null) {
    return this.projectRowDetailed(row, selectExpressions, schemaColumns).projectedRow;
  }

  projectColumns(dataset, selectExpressions, schemaColumns = null) {
    return dataset.map(row => this.projectSingleRow(row, selectExpressions, schemaColumns));
  }

  processGroupBy(dataset, selectExpressions, groupByPart, havingPart, schemaColumns = null) {
    return this.processGroupByWorkingItems(dataset, selectExpressions, groupByPart, havingPart, schemaColumns).map(item => item.projectedRow);
  }

  processGroupByWorkingItems(dataset, selectExpressions, groupByPart, havingPart, schemaColumns = null) {
    const groupCols = groupByPart
      ? this.splitCommaExpressions(groupByPart).map(c => c.trim().toUpperCase())
      : [];

    const groups = new Map();

    for (const row of dataset) {
      const keyObj = {};
      for (const c of groupCols) {
        keyObj[c] = this.evaluateExpression(c, row);
      }
      const key = JSON.stringify(keyObj);
      if (!groups.has(key)) {
        groups.set(key, { keyObj, rows: [] });
      }
      groups.get(key).rows.push(row);
    }

    if (!groupByPart && groups.size === 0) {
      groups.set('{}', { keyObj: {}, rows: [] });
    }

    const workingItems = [];

    for (const group of groups.values()) {
      const row = {};
      const projectedHeaders = [];
      const projectedValues = [];
      const sampleRow = group.rows[0] || {};
      group.sampleRow = sampleRow;

      for (const item of selectExpressions) {
        let val;
        if (item.isAggregate) {
          val = this.evaluateAggregateExpression(item.expr, group.rows);
        } else {
          const exprUpper = item.expr.toUpperCase();
          if (!exprUpper.includes('.') && sampleRow && sampleRow.__ambiguousCols && sampleRow.__ambiguousCols.has(exprUpper)) {
            throw new OracleError('ORA-00918', `"${exprUpper}": column ambiguously defined`);
          }
          if (groupCols.length > 0) {
            if (!groupCols.includes(exprUpper) && !groupCols.some(g => g.endsWith('.' + exprUpper) || exprUpper.endsWith('.' + g))) {
              throw new OracleError('ORA-00979', 'not a GROUP BY expression');
            }
          } else {
            // No GROUP BY clause: if this item references table columns (and is not an aggregate or literal)
            // Oracle throws ORA-00937: not a single-group group function
            if (sampleRow && (sampleRow[exprUpper] !== undefined || Object.keys(sampleRow).some(k => k.toUpperCase() === exprUpper || k.toUpperCase().endsWith('.' + exprUpper)))) {
              throw new OracleError('ORA-00937', 'not a single-group group function');
            }
          }
          val = this.evaluateExpression(item.expr, sampleRow);
        }
        row[item.alias] = val;
        projectedHeaders.push(item.alias);
        projectedValues.push(val);
      }

      if (havingPart) {
        const passesHaving = this.evaluateHavingCondition(group.rows, row, havingPart, groupCols, sampleRow);
        if (!passesHaving) continue;
      }

      workingItems.push({ group, projectedRow: row, projectedHeaders, projectedValues });
    }

    return workingItems;
  }

  evaluateAggregateExpression(expr, groupRows) {
    const trimmed = expr.trim();
    // Fast path: if the ENTIRE trimmed string is a single aggregate function FUNC(...)
    const singleAggMatch = trimmed.match(/^\s*(COUNT|SUM|AVG|MIN|MAX)\s*\(/i);
    if (singleAggMatch) {
      const openParenIdx = trimmed.indexOf('(');
      let depth = 1;
      let closeParenIdx = -1;
      for (let i = openParenIdx + 1; i < trimmed.length; i++) {
        if (trimmed[i] === '(') depth++;
        else if (trimmed[i] === ')') {
          depth--;
          if (depth === 0) {
            closeParenIdx = i;
            break;
          }
        }
      }
      if (closeParenIdx === trimmed.length - 1) {
        return this.evaluateAggregate(trimmed, groupRows);
      }
    }

    let evalStr = trimmed;
    let iterations = 0;
    while (/\b(COUNT|SUM|AVG|MIN|MAX)\s*\(\s*(DISTINCT\s+|DESTINCT\s+)?([^()]*|\*)\s*\)/i.test(evalStr) && iterations < 10) {
      iterations++;
      evalStr = evalStr.replace(/\b(COUNT|SUM|AVG|MIN|MAX)\s*\(\s*(DISTINCT\s+|DESTINCT\s+)?([^()]*|\*)\s*\)/gi, (match) => {
        const val = this.evaluateAggregate(match, groupRows);
        if (val === null || val === undefined) return 'NULL';
        if (typeof val === 'number') return String(val);
        if (typeof val === 'string') return `'${val.replace(/'/g, "''")}'`;
        return String(val);
      });
    }

    const sampleRow = groupRows[0] || {};
    return this.evaluateExpression(evalStr, sampleRow);
  }

  cleanNumber(num) {
    if (typeof num !== 'number' || !isFinite(num)) return num;
    if (Number.isInteger(num)) return num;
    // Normalize IEEE-754 precision noise (e.g. -27.599999999999994 -> -27.6, 22.08000000000004 -> 22.08)
    return parseFloat(num.toFixed(12));
  }

  evaluateAggregate(expr, rows) {
    const match = expr.match(/^\s*(COUNT|SUM|AVG|MIN|MAX)\s*\(\s*(DISTINCT\s+|DESTINCT\s+)?([\s\S]+?)\s*\)\s*$/i);
    if (!match) return null;

    const func = match[1].toUpperCase();
    const isDistinct = !!match[2];
    const innerExpr = match[3].trim();

    if (func === 'COUNT' && innerExpr === '*') {
      return rows.length;
    }

    let values = rows.map(r => this.evaluateExpression(innerExpr, r)).filter(v => v !== null && v !== undefined && v !== '');

    if (isDistinct) {
      values = Array.from(new Set(values));
    }

    if (func === 'COUNT') return values.length;
    if (values.length === 0) return null;

    if (func === 'SUM' || func === 'AVG') {
      for (const v of values) {
        if (typeof v === 'boolean' || typeof v === 'object') {
          throw new OracleError('ORA-01722', 'invalid number');
        }
        if (typeof v === 'string') {
          const trimmedVal = v.trim();
          if (!/^[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?$/.test(trimmedVal)) {
            throw new OracleError('ORA-01722', 'invalid number');
          }
        } else if (typeof v !== 'number' || isNaN(v)) {
          throw new OracleError('ORA-01722', 'invalid number');
        }
      }
      const sum = values.reduce((s, v) => s + Number(v), 0);
      if (func === 'SUM') {
        return this.cleanNumber(sum);
      }
      return this.cleanNumber(Math.round((sum / values.length) * 100) / 100);
    }
    if (func === 'MIN') {
      const isNum = values.every(v => typeof v === 'number' || (!isNaN(Number(v)) && typeof v !== 'boolean'));
      if (isNum) {
        return values.reduce((min, v) => Number(v) < Number(min) ? v : min, values[0]);
      }
      return values.reduce((min, v) => v < min ? v : min, values[0]);
    }
    if (func === 'MAX') {
      const isNum = values.every(v => typeof v === 'number' || (!isNaN(Number(v)) && typeof v !== 'boolean'));
      if (isNum) {
        return values.reduce((max, v) => Number(v) > Number(max) ? v : max, values[0]);
      }
      return values.reduce((max, v) => v > max ? v : max, values[0]);
    }

    return null;
  }

  evaluateHavingCondition(groupRows, projectedRow, condition, groupCols = [], sampleRow = {}) {
    let cond = condition;
    let iterations = 0;
    while (/\b(COUNT|SUM|AVG|MIN|MAX)\s*\(\s*(DISTINCT\s+|DESTINCT\s+)?([^()]*|\*)\s*\)/i.test(cond) && iterations < 10) {
      iterations++;
      cond = cond.replace(/\b(COUNT|SUM|AVG|MIN|MAX)\s*\(\s*(DISTINCT\s+|DESTINCT\s+)?([^()]*|\*)\s*\)/gi, (match) => {
        const val = this.evaluateAggregate(match, groupRows);
        if (val === null || val === undefined) return 'NULL';
        if (typeof val === 'number') return String(val);
        if (typeof val === 'string') return `'${val.replace(/'/g, "''")}'`;
        return String(val);
      });
    }

    const upperGroupCols = new Set(groupCols.map(c => c.toUpperCase()));
    const upperProjectedKeys = new Set(Object.keys(projectedRow).map(k => k.toUpperCase()));
    const upperSampleKeys = new Set(Object.keys(sampleRow).map(k => k.toUpperCase()));

    const wordMatches = cond.match(/\b[a-zA-Z_][a-zA-Z0-9_$#.]*\b/g) || [];
    for (const word of wordMatches) {
      const up = word.toUpperCase();
      if (/^(AND|OR|NOT|IS|NULL|LIKE|IN|BETWEEN|ESCAPE|TRUE|FALSE|CASE|WHEN|THEN|ELSE|END)$/i.test(up)) continue;
      if (/^(UPPER|LOWER|INITCAP|INTICAP|LENGTH|TRIM|SUBSTR|CONCAT|ROUND|TRUNC|MOD|ABS|SIGN|CEIL|FLOOR|SQRT|POWER|NVL|NVL2|NULLIF|COALESCE|DECODE|TO_CHAR|TO_DATE|TO_NUMBER|NEXT_DAY|ADD_MONTHS|LAST_DAY|MONTHS_BETWEEN|EXTRACT|SYSDATE|CURRENT_DATE)$/i.test(up)) continue;

      if (upperGroupCols.has(up) || upperProjectedKeys.has(up)) {
        continue;
      }

      if (upperSampleKeys.has(up)) {
        throw new OracleError('ORA-00979', 'not a GROUP BY expression');
      }
    }

    const evalRow = {};
    for (const c of groupCols) {
      const upperC = c.toUpperCase();
      if (sampleRow[upperC] !== undefined) evalRow[upperC] = sampleRow[upperC];
      else if (sampleRow[c] !== undefined) evalRow[c] = sampleRow[c];
    }
    Object.assign(evalRow, projectedRow);

    return this.evaluateWhereCondition(evalRow, cond);
  }

  splitTopLevelConcat(str) {
    const parts = [];
    let current = '';
    let depth = 0;
    let inSingle = false;
    let inDouble = false;

    for (let i = 0; i < str.length; i++) {
      const ch = str[i];
      if (ch === "'" && !inDouble) {
        current += ch;
        if (inSingle && str[i + 1] === "'") {
          current += str[i + 1];
          i++;
        } else {
          inSingle = !inSingle;
        }
        continue;
      }
      if (ch === '"' && !inSingle) {
        inDouble = !inDouble;
        current += ch;
        continue;
      }
      if (!inSingle && !inDouble) {
        if (ch === '(') depth++;
        else if (ch === ')' && depth > 0) depth--;
        else if (depth === 0 && ch === '|' && str[i + 1] === '|') {
          parts.push(current.trim());
          current = '';
          i++;
          continue;
        }
      }
      current += ch;
    }
    parts.push(current.trim());
    return parts;
  }

  splitTopLevelBinaryOp(str, opChars) {
    let depth = 0;
    let inSingle = false;
    let inDouble = false;
    let lastMatch = null;

    for (let i = 0; i < str.length; i++) {
      const ch = str[i];
      if (ch === "'" && !inDouble) {
        if (inSingle && str[i + 1] === "'") i++;
        else inSingle = !inSingle;
        continue;
      }
      if (ch === '"' && !inSingle) {
        inDouble = !inDouble;
        continue;
      }
      if (inSingle || inDouble) continue;

      if (ch === '(') {
        depth++;
        continue;
      }
      if (ch === ')') {
        if (depth > 0) depth--;
        continue;
      }

      if (depth === 0 && opChars.includes(ch)) {
        // Look back to nearest non-whitespace character
        let j = i - 1;
        while (j >= 0 && /\s/.test(str[j])) j--;
        if (j < 0) continue; // leading unary + or -

        const prevCh = str[j];
        if (['+', '-', '*', '/', '(', ',', '=', '<', '>', '|', '!'].includes(prevCh)) {
          continue; // unary operator after another operator
        }

        // Ignore scientific notation e.g. 1e-5 or 1E+5
        if ((ch === '+' || ch === '-') && (prevCh === 'e' || prevCh === 'E') && j > 0 && /\d/.test(str[j - 1])) {
          continue;
        }

        // Ignore trailing SQL keyword directly before unary +/-
        const before = str.slice(0, j + 1);
        if (/\b(?:CASE|WHEN|THEN|ELSE|AND|OR|NOT)$/i.test(before)) {
          continue;
        }

        lastMatch = {
          left: str.slice(0, i).trim(),
          op: ch,
          right: str.slice(i + 1).trim()
        };
      }
    }
    return lastMatch;
  }

  parseSingleFunctionCall(trimmed) {
    const match = trimmed.match(/^([a-zA-Z_][a-zA-Z0-9_$#]*)\s*\(/);
    if (!match) return null;
    const openIdx = trimmed.indexOf('(');
    let depth = 0;
    let inSingle = false;
    let inDouble = false;

    for (let i = openIdx; i < trimmed.length; i++) {
      const ch = trimmed[i];
      if (ch === "'" && !inDouble) {
        if (inSingle && trimmed[i + 1] === "'") i++;
        else inSingle = !inSingle;
        continue;
      }
      if (ch === '"' && !inSingle) {
        inDouble = !inDouble;
        continue;
      }
      if (inSingle || inDouble) continue;
      if (ch === '(') depth++;
      else if (ch === ')') {
        depth--;
        if (depth === 0) {
          if (i === trimmed.length - 1) {
            return {
              fn: match[1].toUpperCase(),
              argsStr: trimmed.slice(openIdx + 1, i)
            };
          }
          return null;
        }
      }
    }
    return null;
  }

  resolveNextDay(dateObj, dayInput) {
    const dayNames = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
    const targetStr = String(dayInput).trim().toUpperCase();
    let targetDow = -1;

    if (/^[1-7]$/.test(targetStr)) {
      targetDow = parseInt(targetStr, 10) - 1;
    } else if (targetStr.length >= 3) {
      targetDow = dayNames.findIndex(name => name.startsWith(targetStr));
    }

    if (targetDow === -1) {
      throw new OracleError('ORA-01846', 'not a valid day of the week');
    }

    const currentDow = dateObj.getDay();
    let diff = (targetDow - currentDow + 7) % 7;
    if (diff === 0) diff = 7;

    const resultDate = new Date(dateObj.getTime());
    resultDate.setDate(resultDate.getDate() + diff);
    return resultDate;
  }

  parseOracleNumber(val, fmt = null) {
    if (val === null || val === undefined) return null;

    const hasFmt = fmt !== null && fmt !== undefined;
    const cleanFmt = hasFmt ? this.validateOracleNumberFormat(fmt) : null;

    if (typeof val === 'number') {
      if (isNaN(val)) throw new OracleError('ORA-01722', 'invalid number');
      if (!hasFmt) return this.cleanNumber(val);
    }

    let str = String(val).trim();
    if (str === '') return null;

    if (!hasFmt) {
      if (!/^[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?$/.test(str)) {
        throw new OracleError('ORA-01722', 'invalid number');
      }
      const num = Number(str);
      if (isNaN(num)) throw new OracleError('ORA-01722', 'invalid number');
      return this.cleanNumber(num);
    }

    // Hexadecimal format mask e.g. 'XX', 'XXXX', 'FMXX'
    if (/^X+$/.test(cleanFmt)) {
      if (!/^[0-9A-F]+$/i.test(str) || str.length > cleanFmt.length) {
        throw new OracleError('ORA-01722', 'invalid number');
      }
      return parseInt(str, 16);
    }

    // Scientific notation mask e.g. '9.99EEEE'
    if (/EEEE/.test(cleanFmt)) {
      const stripped = str.replace(/,/g, '');
      if (!/^[+-]?(\d+(\.\d*)?|\.\d+)[eE][+-]?\d+$/.test(stripped)) {
        throw new OracleError('ORA-01722', 'invalid number');
      }
      const num = Number(stripped);
      if (isNaN(num)) throw new OracleError('ORA-01722', 'invalid number');
      return this.cleanNumber(num);
    }

    const allowsDollar = /\$/.test(cleanFmt);
    const allowsLocalCurrency = /[LC]/.test(cleanFmt);
    const allowsComma = /[,G]/.test(cleanFmt);
    const allowsDecimal = /[.D]/.test(cleanFmt);
    const hasMI = /MI$/.test(cleanFmt);
    const hasPR = /PR$/.test(cleanFmt);
    const hasS = /^S|S$/.test(cleanFmt);

    let sign = 1;
    let work = str;

    // Handle PR (<123>)
    if (hasPR && /^<[\s\S]+>$/.test(work)) {
      sign = -1;
      work = work.slice(1, -1).trim();
    } else if (hasMI && /[+-]$/.test(work)) {
      if (work.endsWith('-')) sign = -1;
      work = work.slice(0, -1).trim();
    } else if (/^[+-]/.test(work)) {
      if (work.startsWith('-')) sign = -1;
      work = work.slice(1).trim();
    } else if (hasS && /[+-]$/.test(work)) {
      if (work.endsWith('-')) sign = -1;
      work = work.slice(0, -1).trim();
    }

    // Strip currency symbols if format allows them
    if (allowsDollar) {
      work = work.replace(/\$/g, '').trim();
    } else if (/\$/.test(work)) {
      throw new OracleError('ORA-01722', 'invalid number');
    }

    if (allowsLocalCurrency) {
      const sessionCur = this.db.nlsCurrency || '$';
      const escapedCur = sessionCur.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      work = work.replace(new RegExp(escapedCur, 'g'), '');
      work = work.replace(/^[A-Z₹€£¥$]+|[A-Z₹€£¥$]+$/gi, '').trim();
    }

    // Validate and remove group separators (, or G)
    if (allowsComma) {
      if (/,,|^,|,$|,\./.test(work)) {
        throw new OracleError('ORA-01722', 'invalid number');
      }
      work = work.replace(/,/g, '');
    } else if (/,/.test(work)) {
      throw new OracleError('ORA-01722', 'invalid number');
    }

    // Re-handle sign if currency came before sign e.g. '$-100'
    if (/^[+-]/.test(work)) {
      if (work.startsWith('-')) sign = -1;
      work = work.slice(1).trim();
    }

    if (!/^(\d+(\.\d*)?|\.\d+)$/.test(work)) {
      throw new OracleError('ORA-01722', 'invalid number');
    }

    const [intPart = '', fracPart = ''] = work.split('.');
    if (fracPart.length > 0 && !allowsDecimal) {
      throw new OracleError('ORA-01722', 'invalid number');
    }

    // Check digit capacities from format mask
    const fmtNoMarkers = cleanFmt.replace(/(MI|PR|S|\$|L|C|[,G])/g, '');
    const [fmtInt = '', fmtFrac = ''] = fmtNoMarkers.split(/[.D]/);
    const maxIntDigits = (fmtInt.match(/[90]/g) || []).length;
    const maxFracDigits = (fmtFrac.match(/[90]/g) || []).length;
    const firstZeroIdx = fmtInt.indexOf('0');
    const minIntDigits = firstZeroIdx === -1 ? 0 : (fmtInt.length - firstZeroIdx);

    if (minIntDigits > 0 && intPart.length < minIntDigits) {
      throw new OracleError('ORA-01722', 'invalid number');
    }
    if (maxIntDigits > 0 && intPart.length > maxIntDigits) {
      throw new OracleError('ORA-01722', 'invalid number');
    }
    if (allowsDecimal && fracPart.length > maxFracDigits) {
      throw new OracleError('ORA-01722', 'invalid number');
    }

    const num = sign * Number(work);
    if (isNaN(num)) throw new OracleError('ORA-01722', 'invalid number');
    return this.cleanNumber(num);
  }

  toOracleNumber(val) {
    if (typeof val === 'number') {
      if (isNaN(val)) throw new OracleError('ORA-01722', 'invalid number');
      return val;
    }
    if (typeof val === 'boolean') return val ? 1 : 0;
    const str = String(val).trim();
    if (!str || isNaN(Number(str))) {
      throw new OracleError('ORA-01722', 'invalid number');
    }
    return Number(str);
  }

  evaluateExpression(expr, row) {
    return this.evaluateExpressionWithMeta(expr, row).value;
  }

  evalCaseExpression(trimmed, row) {
    // Parse CASE ... [WHEN ... THEN ...] [ELSE ...] END respecting nested CASE, parens, and quotes
    const body = trimmed.replace(/^CASE\b/i, '').replace(/\bEND$/i, '').trim();

    const findNextTopKeyword = (str, startIdx, kwRegex) => {
      let parenDepth = 0;
      let caseDepth = 0;
      let inSingle = false;
      let inDouble = false;

      for (let i = startIdx; i < str.length; i++) {
        const ch = str[i];
        if (ch === "'" && !inDouble) {
          if (inSingle && str[i + 1] === "'") i++;
          else inSingle = !inSingle;
          continue;
        }
        if (ch === '"' && !inSingle) {
          inDouble = !inDouble;
          continue;
        }
        if (inSingle || inDouble) continue;
        if (ch === '(') { parenDepth++; continue; }
        if (ch === ')') { if (parenDepth > 0) parenDepth--; continue; }

        if (parenDepth === 0) {
          const prevCh = i > 0 ? str[i - 1] : ' ';
          if (!/[a-zA-Z0-9_$#]/.test(prevCh)) {
            const slice = str.slice(i);
            if (/^CASE\b/i.test(slice)) {
              caseDepth++;
              i += 3;
              continue;
            }
            if (/^END\b/i.test(slice) && caseDepth > 0) {
              caseDepth--;
              i += 2;
              continue;
            }
            if (caseDepth === 0 && kwRegex.test(slice)) {
              return i;
            }
          }
        }
      }
      return -1;
    };

    const firstWhenIdx = findNextTopKeyword(body, 0, /^WHEN\b/i);
    if (firstWhenIdx === -1) {
      throw new OracleError('ORA-00905', 'missing keyword');
    }

    const switchTargetExpr = firstWhenIdx > 0 ? body.slice(0, firstWhenIdx).trim() : null;
    const switchTargetVal = switchTargetExpr ? this.evaluateExpression(switchTargetExpr, row) : null;

    let cursor = firstWhenIdx;
    while (cursor !== -1 && cursor < body.length) {
      if (/^ELSE\b/i.test(body.slice(cursor))) {
        const elseExpr = body.slice(cursor).replace(/^ELSE\s+/i, '').trim();
        return this.evaluateExpressionWithMeta(elseExpr, row);
      }

      if (!/^WHEN\b/i.test(body.slice(cursor))) break;
      const afterWhen = cursor + 4;
      const thenIdx = findNextTopKeyword(body, afterWhen, /^THEN\b/i);
      if (thenIdx === -1) throw new OracleError('ORA-00905', 'missing keyword');

      const whenPart = body.slice(afterWhen, thenIdx).trim();
      const afterThen = thenIdx + 4;
      const nextClauseIdx = findNextTopKeyword(body, afterThen, /^(?:WHEN|ELSE)\b/i);
      const resultExpr = (nextClauseIdx === -1 ? body.slice(afterThen) : body.slice(afterThen, nextClauseIdx)).trim();

      let matched = false;
      if (switchTargetExpr !== null) {
        const whenVal = this.evaluateExpression(whenPart, row);
        matched = (switchTargetVal !== null && switchTargetVal !== undefined && whenVal !== null && whenVal !== undefined && switchTargetVal === whenVal) ||
                  (typeof switchTargetVal === 'number' && typeof whenVal === 'number' && switchTargetVal === whenVal);
      } else {
        matched = this.evalLogicalExpression(whenPart, row);
      }

      if (matched) {
        return this.evaluateExpressionWithMeta(resultExpr, row);
      }

      cursor = nextClauseIdx;
    }

    return { value: null, isDate: false, dateObj: null, hasTime: false };
  }

  evaluateExpressionWithMeta(expr, row) {
    const meta = (value, isDate = false, dateObj = null, hasTime = false) => ({ value, isDate, dateObj, hasTime });
    const trimmed = String(expr ?? '').trim();
    if (!trimmed) return meta(trimmed);

    // 0. CASE ... END expression (ensure balanced outer CASE/END, not CASE ... END + 10)
    if (/^CASE\b/i.test(trimmed) && /\bEND$/i.test(trimmed)) {
      let pDepth = 0;
      let cDepth = 0;
      let inS = false;
      let inD = false;
      let outerEndIdx = -1;
      for (let i = 0; i < trimmed.length; i++) {
        const ch = trimmed[i];
        if (ch === "'" && !inD) { if (inS && trimmed[i + 1] === "'") i++; else inS = !inS; continue; }
        if (ch === '"' && !inS) { inD = !inD; continue; }
        if (inS || inD) continue;
        if (ch === '(') pDepth++;
        else if (ch === ')' && pDepth > 0) pDepth--;
        else if (pDepth === 0) {
          const prev = i > 0 ? trimmed[i - 1] : ' ';
          if (!/[a-zA-Z0-9_$#]/.test(prev)) {
            const sl = trimmed.slice(i);
            if (/^CASE\b/i.test(sl)) cDepth++;
            else if (/^END\b/i.test(sl)) {
              cDepth--;
              if (cDepth === 0) { outerEndIdx = i + 3; break; }
            }
          }
        }
      }
      if (outerEndIdx === trimmed.length) {
        return this.evalCaseExpression(trimmed, row);
      }
    }

    // Strip redundant outer matching parentheses around expressions (quote-aware)
    if (trimmed.startsWith('(') && trimmed.endsWith(')') && !/^\(\s*(?:SELECT|WITH)\b/i.test(trimmed)) {
      let depth = 0;
      let inSingle = false;
      let inDouble = false;
      let matchedOuter = true;
      for (let i = 0; i < trimmed.length - 1; i++) {
        const ch = trimmed[i];
        if (ch === "'" && !inDouble) {
          if (inSingle && trimmed[i + 1] === "'") i++;
          else inSingle = !inSingle;
          continue;
        }
        if (ch === '"' && !inSingle) {
          inDouble = !inDouble;
          continue;
        }
        if (inSingle || inDouble) continue;
        if (ch === '(') depth++;
        else if (ch === ')') {
          depth--;
          if (depth === 0) {
            matchedOuter = false;
            break;
          }
        }
      }
      if (matchedOuter) {
        return this.evaluateExpressionWithMeta(trimmed.slice(1, -1).trim(), row);
      }
    }

    // 0b. Scalar subquery expression: (SELECT ...) or (WITH ...)
    if (trimmed.startsWith('(') && trimmed.endsWith(')') && /^\(\s*(?:SELECT|WITH)\b/i.test(trimmed) &&
        this.findMatchingParen(trimmed, 0) === trimmed.length - 1) {
      const subSql = trimmed.slice(1, -1).trim();
      const subRes = this.execSelect(subSql, row);
      if (subRes.columns && subRes.columns.length > 1) {
        throw new OracleError('ORA-00913', 'too many values');
      }
      if (subRes.rows.length > 1) {
        throw new OracleError('ORA-01427', 'single-row subquery returns more than one row');
      }
      if (subRes.rows.length === 0) {
        return meta(null);
      }
      const val = (subRes.rowArrays && subRes.rowArrays[0])
        ? subRes.rowArrays[0][0]
        : subRes.rows[0][subRes.columns[0]];
      if (typeof val === 'string' && /^\d{1,2}-[A-Za-z]{3}-\d{2,4}(?:\s+\d{1,2}[:.]\d{2}(?:[:.]\d{2})?)?$/.test(val.trim())) {
        const parsedD = this.parseOracleDate(val);
        if (parsedD) {
          return meta(val, true, parsedD, this.hasTimeComponent(val));
        }
      }
      return meta(val);
    }

    // 1. Top-level string concatenation (||)
    const concatParts = this.splitTopLevelConcat(trimmed);
    if (concatParts.length > 1) {
      const joined = concatParts.map(p => {
        const v = this.evaluateExpression(p, row);
        return (v === null || v === undefined) ? '' : String(v);
      }).join('');
      return meta(joined);
    }

    // 1b. Datetime timezone conversion: <expr> AT TIME ZONE <tz> | <expr> AT LOCAL
    const atIdx = this.findTopLevelKeywordIndex(trimmed, /^AT\s+(?:TIME\s+ZONE|LOCAL)\b/i);
    if (atIdx > 0) {
      const lhsExpr = trimmed.slice(0, atIdx).trim();
      const rhsClause = trimmed.slice(atIdx).trim();
      const lhsMeta = this.evaluateExpressionWithMeta(lhsExpr, row);
      if (lhsMeta.value === null || lhsMeta.value === undefined) return meta(null);
      const baseDate = (lhsMeta.isDate && lhsMeta.dateObj)
        ? lhsMeta.dateObj
        : (this.parseOracleDate(lhsMeta.value) || this.getStatementNow());

      if (/^AT\s+LOCAL$/i.test(rhsClause)) {
        const localD = new Date(baseDate.getTime());
        return meta(this.formatCurrentTimestamp(true, localD), true, localD, true);
      }

      const tzMatch = rhsClause.match(/^AT\s+TIME\s+ZONE\s+([\s\S]+)$/i);
      if (tzMatch) {
        const tzVal = this.evaluateExpression(tzMatch[1].trim(), row);
        if (tzVal === null || tzVal === undefined) return meta(null);
        const shiftedD = this.convertDateToTimeZone(baseDate, String(tzVal));
        const formatted = `${this.formatCurrentDate(shiftedD)} ${this.formatCurrentTime(shiftedD)} ${String(tzVal).trim()}`;
        return meta(formatted, true, shiftedD, true);
      }
    }

    // 2. Top-level binary addition / subtraction (supports both numeric and date arithmetic)
    const addSubSplit = this.splitTopLevelBinaryOp(trimmed, ['+', '-']);
    if (addSubSplit && addSubSplit.left && addSubSplit.right) {
      const L = this.evaluateExpressionWithMeta(addSubSplit.left, row);
      const R = this.evaluateExpressionWithMeta(addSubSplit.right, row);
      const op = addSubSplit.op;

      if (L.value === null || L.value === undefined || R.value === null || R.value === undefined) {
        return meta(null);
      }

      if (L.isDate && R.isDate) {
        if (op === '+') {
          throw new OracleError('ORA-00975', 'date + date not allowed');
        }
        const utcL = Date.UTC(
          L.dateObj.getFullYear(), L.dateObj.getMonth(), L.dateObj.getDate(),
          L.dateObj.getHours(), L.dateObj.getMinutes(), L.dateObj.getSeconds(), L.dateObj.getMilliseconds()
        );
        const utcR = Date.UTC(
          R.dateObj.getFullYear(), R.dateObj.getMonth(), R.dateObj.getDate(),
          R.dateObj.getHours(), R.dateObj.getMinutes(), R.dateObj.getSeconds(), R.dateObj.getMilliseconds()
        );
        const diffDays = (utcL - utcR) / (24 * 60 * 60 * 1000);
        return meta(this.cleanNumber(diffDays));
      }

      if (L.isDate && !R.isDate) {
        const days = this.toOracleNumber(R.value);
        const msChange = (op === '+' ? days : -days) * 24 * 60 * 60 * 1000;
        const newDate = new Date(L.dateObj.getTime() + msChange);
        const hasTime = L.hasTime || Math.abs(days % 1) > 1e-9;
        const formatted = hasTime ? this.formatCurrentDateTime(newDate) : this.formatCurrentDate(newDate);
        return meta(formatted, true, newDate, hasTime);
      }

      if (!L.isDate && R.isDate) {
        if (op === '-') {
          throw new OracleError('ORA-00932', 'inconsistent datatypes: expected NUMBER got DATE');
        }
        const days = this.toOracleNumber(L.value);
        const newDate = new Date(R.dateObj.getTime() + days * 24 * 60 * 60 * 1000);
        const hasTime = R.hasTime || Math.abs(days % 1) > 1e-9;
        const formatted = hasTime ? this.formatCurrentDateTime(newDate) : this.formatCurrentDate(newDate);
        return meta(formatted, true, newDate, hasTime);
      }

      const n1 = this.toOracleNumber(L.value);
      const n2 = this.toOracleNumber(R.value);
      return meta(this.cleanNumber(op === '+' ? n1 + n2 : n1 - n2));
    }

    // 3. Top-level binary multiplication / division
    const mulDivSplit = this.splitTopLevelBinaryOp(trimmed, ['*', '/']);
    if (mulDivSplit && mulDivSplit.left && mulDivSplit.right) {
      const L = this.evaluateExpressionWithMeta(mulDivSplit.left, row);
      const R = this.evaluateExpressionWithMeta(mulDivSplit.right, row);
      const op = mulDivSplit.op;

      if (L.value === null || L.value === undefined || R.value === null || R.value === undefined) {
        return meta(null);
      }
      if (L.isDate || R.isDate) {
        throw new OracleError('ORA-00932', 'inconsistent datatypes: expected NUMBER got DATE');
      }
      const n1 = this.toOracleNumber(L.value);
      const n2 = this.toOracleNumber(R.value);
      if (op === '/' && n2 === 0) {
        throw new OracleError('ORA-01476', 'divisor is equal to zero');
      }
      return meta(this.cleanNumber(op === '*' ? n1 * n2 : n1 / n2));
    }

    // 4. Unary plus/minus preceding an expression: e.g. -marks, -ABS(fee), +ROUND(fee, 2), -(6/24), -NULL
    const unaryMatch = trimmed.match(/^([+-])\s*([a-zA-Z_][a-zA-Z0-9_$#.]*|[a-zA-Z_]\w*\s*\([\s\S]*\)|\([\s\S]*\)|NULL)$/i);
    if (unaryMatch) {
      const sign = unaryMatch[1] === '-' ? -1 : 1;
      const operand = this.evaluateExpressionWithMeta(unaryMatch[2], row);
      if (operand.value === null || operand.value === undefined) return meta(null);
      if (operand.isDate) throw new OracleError('ORA-00932', 'inconsistent datatypes: expected NUMBER got DATE');
      const num = this.toOracleNumber(operand.value);
      return meta(this.cleanNumber(sign * num));
    }

    // 5. Special SQL keyword syntax: EXTRACT(part FROM expr)
    const extractMatch = trimmed.match(/^EXTRACT\s*\(\s*(YEAR|MONTH|DAY|HOUR|MINUTE|SECOND)\s+FROM\s+([\s\S]+?)\s*\)$/i);
    if (extractMatch) {
      const part = extractMatch[1].toUpperCase();
      const targetMeta = this.evaluateExpressionWithMeta(extractMatch[2], row);
      if (targetMeta.value === null || targetMeta.value === undefined) return meta(null);
      const d = (targetMeta.isDate && targetMeta.dateObj)
        ? targetMeta.dateObj
        : (this.parseOracleDate(targetMeta.value) || this.getStatementNow());
      if (part === 'YEAR') return meta(d.getFullYear());
      if (part === 'MONTH') return meta(d.getMonth() + 1);
      if (part === 'DAY') return meta(d.getDate());
      if (part === 'HOUR') return meta(d.getHours());
      if (part === 'MINUTE') return meta(d.getMinutes());
      if (part === 'SECOND') return meta(d.getSeconds());
    }

    // 6. Single SQL function call FUNC(args...)
    const fnCall = this.parseSingleFunctionCall(trimmed);
    if (fnCall) {
      const { fn, argsStr } = fnCall;

      if (fn === 'NVL') {
        const args = this.splitCommaExpressions(argsStr);
        if (args.length !== 2) throw new OracleError('ORA-00909', 'invalid number of arguments');
        const valMeta = this.evaluateExpressionWithMeta(args[0], row);
        return (valMeta.value === null || valMeta.value === undefined)
          ? this.evaluateExpressionWithMeta(args[1], row)
          : valMeta;
      }

      if (fn === 'NVL2') {
        const args = this.splitCommaExpressions(argsStr);
        if (args.length !== 3) throw new OracleError('ORA-00909', 'invalid number of arguments');
        const valMeta = this.evaluateExpressionWithMeta(args[0], row);
        return (valMeta.value !== null && valMeta.value !== undefined)
          ? this.evaluateExpressionWithMeta(args[1], row)
          : this.evaluateExpressionWithMeta(args[2], row);
      }

      if (fn === 'NULLIF') {
        const args = this.splitCommaExpressions(argsStr);
        if (args.length !== 2) throw new OracleError('ORA-00909', 'invalid number of arguments');
        if (/^NULL$/i.test(args[0].trim())) {
          throw new OracleError('ORA-00932', 'inconsistent datatypes: expected - got CHAR');
        }
        const m1 = this.evaluateExpressionWithMeta(args[0], row);
        if (m1.value === null || m1.value === undefined) return meta(null);
        const m2 = this.evaluateExpressionWithMeta(args[1], row);
        if (m2.value === null || m2.value === undefined) return m1;
        const isEqual = (m1.isDate && m2.isDate && m1.dateObj && m2.dateObj)
          ? m1.dateObj.getTime() === m2.dateObj.getTime()
          : (m1.value === m2.value);
        return isEqual ? meta(null) : m1;
      }

      if (fn === 'COALESCE') {
        const args = this.splitCommaExpressions(argsStr);
        if (args.length < 2) throw new OracleError('ORA-00938', 'not enough arguments for function COALESCE');
        for (const arg of args) {
          const valMeta = this.evaluateExpressionWithMeta(arg, row);
          if (valMeta.value !== null && valMeta.value !== undefined) {
            return valMeta;
          }
        }
        return meta(null);
      }

      if (fn === 'DECODE') {
        const args = this.splitCommaExpressions(argsStr);
        if (args.length < 3) throw new OracleError('ORA-00938', 'not enough arguments for function DECODE');
        const target = this.evaluateExpression(args[0], row);
        for (let i = 1; i < args.length - 1; i += 2) {
          const comp = this.evaluateExpression(args[i], row);
          if ((target ?? null) === (comp ?? null)) {
            return this.evaluateExpressionWithMeta(args[i + 1], row);
          }
        }
        if (args.length % 2 === 0) {
          return this.evaluateExpressionWithMeta(args[args.length - 1], row);
        }
        return meta(null);
      }

      if (['UPPER', 'LOWER', 'INITCAP', 'INTICAP', 'LENGTH', 'TRIM'].includes(fn)) {
        const argVal = this.evaluateExpression(argsStr, row);
        if (argVal === null || argVal === undefined) return meta(null);
        const str = String(argVal);
        if (fn === 'UPPER') return meta(str.toUpperCase());
        if (fn === 'LOWER') return meta(str.toLowerCase());
        if (fn === 'LENGTH') return meta(str.length);
        if (fn === 'TRIM') return meta(str.trim());
        return meta(str.replace(/\b\w+/g, s => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase()));
      }

      if (fn === 'SUBSTR') {
        const args = this.splitCommaExpressions(argsStr);
        const rawStr = this.evaluateExpression(args[0], row);
        if (rawStr === null || rawStr === undefined) return meta(null);
        const strVal = String(rawStr);
        const pos = parseInt(this.evaluateExpression(args[1], row), 10);
        const start = pos > 0 ? pos - 1 : (pos < 0 ? Math.max(0, strVal.length + pos) : 0);
        if (args.length > 2) {
          const len = parseInt(this.evaluateExpression(args[2], row), 10);
          return meta(strVal.substr(start, len));
        }
        return meta(strVal.substr(start));
      }

      if (fn === 'CONCAT') {
        const args = this.splitCommaExpressions(argsStr);
        if (args.length < 2) throw new OracleError('ORA-00938', 'not enough arguments for function CONCAT');
        if (args.length > 2) throw new OracleError('ORA-00939', 'too many arguments for function CONCAT');
        const val1 = this.evaluateExpression(args[0], row);
        const val2 = this.evaluateExpression(args[1], row);
        if (val1 === null && val2 === null) return meta(null);
        const str1 = (val1 === null || val1 === undefined) ? '' : String(val1);
        const str2 = (val2 === null || val2 === undefined) ? '' : String(val2);
        return meta(str1 + str2);
      }

      if (['ROUND', 'TRUNC', 'MOD', 'ABS', 'SIGN', 'CEIL', 'FLOOR', 'SQRT', 'POWER'].includes(fn)) {
        const args = this.splitCommaExpressions(argsStr);
        const arg0Meta = this.evaluateExpressionWithMeta(args[0], row);
        if (arg0Meta.value === null || arg0Meta.value === undefined) return meta(null);

        if (fn === 'TRUNC' && arg0Meta.isDate && arg0Meta.dateObj) {
          const d = new Date(arg0Meta.dateObj.getFullYear(), arg0Meta.dateObj.getMonth(), arg0Meta.dateObj.getDate());
          return meta(this.formatCurrentDate(d), true, d, false);
        }

        const num1 = Number(arg0Meta.value);
        if (isNaN(num1)) {
          if (fn === 'TRUNC') {
            const d = this.parseOracleDate(arg0Meta.value);
            if (!d) return meta(null);
            const truncD = new Date(d.getFullYear(), d.getMonth(), d.getDate());
            return meta(this.formatCurrentDate(truncD), true, truncD, false);
          }
          return meta(null);
        }

        if (fn === 'ABS') return meta(this.cleanNumber(Math.abs(num1)));
        if (fn === 'SIGN') return meta(num1 > 0 ? 1 : (num1 < 0 ? -1 : 0));
        if (fn === 'CEIL') return meta(Math.ceil(num1));
        if (fn === 'FLOOR') return meta(Math.floor(num1));
        if (fn === 'SQRT') {
          if (num1 < 0) throw new OracleError('ORA-01428', 'argument out of range');
          return meta(this.cleanNumber(Math.sqrt(num1)));
        }
        if (fn === 'POWER') {
          const rawArg1 = this.evaluateExpression(args[1], row);
          if (rawArg1 === null || rawArg1 === undefined) return meta(null);
          return meta(this.cleanNumber(Math.pow(num1, Number(rawArg1))));
        }
        if (fn === 'MOD') {
          const rawArg1 = this.evaluateExpression(args[1], row);
          if (rawArg1 === null || rawArg1 === undefined) return meta(null);
          const num2 = Number(rawArg1);
          if (isNaN(num2)) return meta(null);
          return meta(num2 === 0 ? this.cleanNumber(num1) : this.cleanNumber(num1 % num2));
        }
        const decimals = args.length > 1 ? parseInt(this.evaluateExpression(args[1], row), 10) : 0;
        const factor = Math.pow(10, decimals);
        if (fn === 'ROUND') return meta(this.cleanNumber(Math.round(num1 * factor) / factor));
        if (fn === 'TRUNC') return meta(this.cleanNumber(Math.trunc(num1 * factor) / factor));
      }

      if (fn === 'ADD_MONTHS') {
        const args = this.splitCommaExpressions(argsStr);
        if (args.length !== 2) throw new OracleError('ORA-00909', 'invalid number of arguments');
        const dtMeta = this.evaluateExpressionWithMeta(args[0], row);
        const monthsRaw = this.evaluateExpression(args[1], row);
        if (dtMeta.value === null || dtMeta.value === undefined || monthsRaw === null || monthsRaw === undefined) {
          return meta(null);
        }
        const numMonths = parseInt(monthsRaw, 10) || 0;
        const d = (dtMeta.isDate && dtMeta.dateObj)
          ? new Date(dtMeta.dateObj.getTime())
          : (this.parseOracleDate(dtMeta.value) || this.getStatementNow());
        d.setMonth(d.getMonth() + numMonths);
        const formatted = dtMeta.hasTime ? this.formatCurrentDateTime(d) : this.formatCurrentDate(d);
        return meta(formatted, true, d, dtMeta.hasTime);
      }

      if (fn === 'LAST_DAY') {
        const args = this.splitCommaExpressions(argsStr);
        if (args.length !== 1) throw new OracleError('ORA-00909', 'invalid number of arguments');
        const dtMeta = this.evaluateExpressionWithMeta(args[0], row);
        if (dtMeta.value === null || dtMeta.value === undefined) return meta(null);
        const d = (dtMeta.isDate && dtMeta.dateObj)
          ? dtMeta.dateObj
          : (this.parseOracleDate(dtMeta.value) || this.getStatementNow());
        const lastD = new Date(d.getFullYear(), d.getMonth() + 1, 0, d.getHours(), d.getMinutes(), d.getSeconds());
        const formatted = dtMeta.hasTime ? this.formatCurrentDateTime(lastD) : this.formatCurrentDate(lastD);
        return meta(formatted, true, lastD, dtMeta.hasTime);
      }

      if (fn === 'NEXT_DAY') {
        const args = this.splitCommaExpressions(argsStr);
        if (args.length !== 2) throw new OracleError('ORA-00909', 'invalid number of arguments');
        const dtMeta = this.evaluateExpressionWithMeta(args[0], row);
        const dayVal = this.evaluateExpression(args[1], row);
        if (dtMeta.value === null || dtMeta.value === undefined || dayVal === null || dayVal === undefined) {
          return meta(null);
        }
        const d = (dtMeta.isDate && dtMeta.dateObj)
          ? dtMeta.dateObj
          : this.parseOracleDate(dtMeta.value);
        if (!d) {
          throw new OracleError('ORA-01858', 'a non-numeric character was found where a numeric was expected');
        }
        const nextD = this.resolveNextDay(d, dayVal);
        const formatted = dtMeta.hasTime ? this.formatCurrentDateTime(nextD) : this.formatCurrentDate(nextD);
        return meta(formatted, true, nextD, dtMeta.hasTime);
      }

      if (fn === 'MONTHS_BETWEEN') {
        const args = this.splitCommaExpressions(argsStr);
        if (args.length !== 2) throw new OracleError('ORA-00909', 'invalid number of arguments');
        const m1 = this.evaluateExpressionWithMeta(args[0], row);
        const m2 = this.evaluateExpressionWithMeta(args[1], row);
        if (m1.value === null || m1.value === undefined || m2.value === null || m2.value === undefined) {
          return meta(null);
        }
        const d1 = (m1.isDate && m1.dateObj) ? m1.dateObj : (this.parseOracleDate(m1.value) || this.getStatementNow());
        const d2 = (m2.isDate && m2.dateObj) ? m2.dateObj : (this.parseOracleDate(m2.value) || this.getStatementNow());
        const diffMonths = (d1.getFullYear() - d2.getFullYear()) * 12 + (d1.getMonth() - d2.getMonth()) + (d1.getDate() - d2.getDate()) / 31;
        return meta(this.cleanNumber(Math.round(diffMonths * 100) / 100));
      }

      if (fn === 'TO_CHAR') {
        const args = this.splitCommaExpressions(argsStr);
        const arg0Meta = this.evaluateExpressionWithMeta(args[0], row);
        if (arg0Meta.value === null || arg0Meta.value === undefined) return meta(null);
        if (args.length === 1) return meta(String(arg0Meta.value));
        const rawFmtVal = this.evaluateExpression(args[1], row);
        if (rawFmtVal === null || rawFmtVal === undefined || rawFmtVal === '') return meta(null);
        const rawFmt = String(rawFmtVal);
        const isNumericInput = !arg0Meta.isDate && (
          typeof arg0Meta.value === 'number' ||
          /^[+-]?(\d+(\.\d*)?|\.\d+)$/.test(String(arg0Meta.value).trim())
        );
        if (isNumericInput) {
          return meta(this.formatNumberWithOraclePattern(Number(arg0Meta.value), rawFmt));
        }
        const dateInput = (arg0Meta.isDate && arg0Meta.dateObj) ? arg0Meta.dateObj : arg0Meta.value;
        return meta(this.formatDateWithOraclePattern(dateInput, rawFmt));
      }

      if (fn === 'TO_DATE') {
        const args = this.splitCommaExpressions(argsStr);
        const rawStr = this.evaluateExpression(args[0], row);
        if (rawStr === null || rawStr === undefined) return meta(null);
        const fmt = args.length > 1 ? String(this.evaluateExpression(args[1], row) || '') : null;
        const d = this.parseOracleDate(String(rawStr), fmt);
        if (!d) {
          throw new OracleError('ORA-01858', 'a non-numeric character was found where a numeric was expected');
        }
        const hasTime = this.hasTimeComponent(rawStr) || (fmt && /HH/i.test(fmt));
        const formatted = hasTime ? this.formatCurrentDateTime(d) : this.formatCurrentDate(d);
        return meta(formatted, true, d, Boolean(hasTime));
      }

      if (fn === 'TO_NUMBER') {
        const args = this.splitCommaExpressions(argsStr);
        if (args.length < 1 || args.length > 3) {
          throw new OracleError('ORA-00909', 'invalid number of arguments');
        }
        const rawVal = this.evaluateExpression(args[0], row);
        if (rawVal === null || rawVal === undefined) return meta(null);
        let fmt = null;
        if (args.length > 1) {
          const fmtVal = this.evaluateExpression(args[1], row);
          if (fmtVal === null || fmtVal === undefined || fmtVal === '') return meta(null);
          fmt = String(fmtVal);
        }
        return meta(this.parseOracleNumber(rawVal, fmt));
      }

      if (fn === 'SYS_CONTEXT') {
        const args = this.splitCommaExpressions(argsStr);
        if (args.length === 2) {
          const ns = String(this.evaluateExpression(args[0], row) || '').toUpperCase();
          const param = String(this.evaluateExpression(args[1], row) || '').toUpperCase();
          if (ns === 'USERENV' && param === 'CURRENT_USER') {
            return meta((this.db.currentUser || 'SYS').toUpperCase());
          }
        }
      }

      const userFn = this.getFunction(fn);
      if (userFn) {
        return this.executeStoredFunction(userFn, argsStr, row);
      }
    }

    // 7. Date & session pseudo-columns / keywords
    if (/^SYSDATE$/i.test(trimmed)) {
      const now = this.getStatementNow();
      return meta(this.formatCurrentDate(now), true, now, false);
    }

    if (/^CURRENT_DATE$/i.test(trimmed)) {
      const now = this.getStatementNow();
      return meta(this.formatCurrentDate(now), true, now, false);
    }

    if (/^(CURRENT_TIME|LOCALTIME)$/i.test(trimmed)) {
      return meta(this.formatCurrentTime(this.getStatementNow()));
    }

    if (/^(CURRENT_TIMESTAMP|SYSTIMESTAMP)$/i.test(trimmed)) {
      const now = this.getStatementNow();
      return meta(this.formatCurrentTimestamp(true, now), true, now, true);
    }

    if (/^LOCALTIMESTAMP$/i.test(trimmed)) {
      const now = this.getStatementNow();
      return meta(this.formatCurrentTimestamp(false, now), true, now, true);
    }

    if (/^SESSIONTIMEZONE$/i.test(trimmed)) {
      return meta(this.getSessionTimeZone());
    }

    if (/^DBTIMEZONE$/i.test(trimmed)) {
      return meta('+00:00');
    }

    if (/^USER$/i.test(trimmed)) {
      return meta((this.db.currentUser || 'SYS').toUpperCase());
    }

    // 8. Literals
    if (/^null$/i.test(trimmed)) return meta(null);
    if (/^true$/i.test(trimmed)) return meta(1);
    if (/^false$/i.test(trimmed)) return meta(0);
    const ansiDt = this.parseAnsiDateTimeLiteral(trimmed);
    if (ansiDt) return meta(ansiDt.value, true, ansiDt.dateObj, ansiDt.hasTime);
    if (/^'([^']*(?:''[^']*)*)'$/.test(trimmed)) {
      return meta(trimmed.slice(1, -1).replace(/''/g, "'"));
    }
    if (/^-?\d+(\.\d+)?$/.test(trimmed)) {
      return meta(this.cleanNumber(Number(trimmed)));
    }

    // 9. Column resolution from row
    const colUpper = trimmed.toUpperCase();
    if (!colUpper.includes('.') && row && row.__ambiguousCols && row.__ambiguousCols.has(colUpper)) {
      throw new OracleError('ORA-00918', `"${colUpper}": column ambiguously defined`);
    }
    const resolveColMeta = (val) => {
      if (typeof val === 'string' && /^\d{1,2}-[A-Za-z]{3}-\d{2,4}(?:\s+\d{1,2}[:.]\d{2}(?:[:.]\d{2})?)?$/.test(val.trim())) {
        const parsedD = this.parseOracleDate(val);
        if (parsedD) {
          return meta(val, true, parsedD, this.hasTimeComponent(val));
        }
      }
      return meta(val);
    };

    if (row && row.__plsqlMeta && row.__plsqlMeta[colUpper]) {
      return row.__plsqlMeta[colUpper];
    }

    if (row && row[colUpper] !== undefined) {
      return resolveColMeta(row[colUpper]);
    }

    if (row) {
      const suffix = '.' + colUpper;
      for (const [k, v] of Object.entries(row)) {
        if (k.endsWith(suffix)) {
          return resolveColMeta(v);
        }
      }
    }

    if (row && row.__outerRow) {
      return this.evaluateExpressionWithMeta(trimmed, row.__outerRow);
    }

    const funcCallMatch = trimmed.match(/^([a-zA-Z_]\w*)\s*\(/);
    if (funcCallMatch && !trimmed.startsWith("'") && !trimmed.startsWith('"')) {
      const fnName = funcCallMatch[1].toUpperCase();
      if (/^(COUNT|SUM|AVG|MIN|MAX)$/.test(fnName)) {
        throw new OracleError('ORA-00934', 'group function is not allowed here');
      }
      throw new OracleError('ORA-00904', `"${fnName}": invalid identifier`);
    }

    if (/^[a-zA-Z0-9_$#.]+$/.test(trimmed)) {
      const zeroArgFn = !colUpper.includes('.') ? this.getFunction(colUpper) : null;
      if (zeroArgFn && (!row || !Object.prototype.hasOwnProperty.call(row, colUpper))) {
        return this.executeStoredFunction(zeroArgFn, '', row);
      }
      if (row && Object.keys(row).length > 0) {
        throw new OracleError('ORA-00904', `"${colUpper}": invalid identifier`);
      }
    }

    return meta(trimmed);
  }

  evaluateWhereCondition(row, condition) {
    if (!condition || !condition.trim()) return true;
    const cond = this.resolveWhereSubqueries(condition, row, false);
    return this.evalLogicalExpression(cond.trim(), row);
  }

  evalLogicalExpression(str, row) {
    const orParts = this.splitTopLevelLogical(str, 'OR');
    if (orParts.length > 1) {
      return orParts.some(part => this.evalLogicalExpression(part, row));
    }

    const andParts = this.splitTopLevelLogical(str, 'AND');
    if (andParts.length > 1) {
      return andParts.every(part => this.evalLogicalExpression(part, row));
    }

    let trimmed = str.trim();

    if (trimmed === '__SQL_TRUE__') return true;
    if (trimmed === '__SQL_FALSE__') return false;

    if (/^NOT\s+/i.test(trimmed)) {
      return !this.evalLogicalExpression(trimmed.slice(4).trim(), row);
    }

    if (trimmed.startsWith('(') && trimmed.endsWith(')')) {
      let depth = 0;
      let isEnclosed = true;
      for (let i = 0; i < trimmed.length - 1; i++) {
        if (trimmed[i] === '(') depth++;
        else if (trimmed[i] === ')') depth--;
        if (depth === 0) {
          isEnclosed = false;
          break;
        }
      }
      if (isEnclosed) {
        return this.evalLogicalExpression(trimmed.slice(1, -1).trim(), row);
      }
    }

    return this.evalComparison(trimmed, row);
  }

  evalComparison(compStr, row) {
    const trimmed = compStr.trim();

    const isNullMatch = trimmed.match(/^([\s\S]+?)\s+IS\s+(NOT\s+)?NULL$/i);
    if (isNullMatch) {
      const val = this.evaluateExpression(isNullMatch[1], row);
      const isNot = !!isNullMatch[2];
      const isNull = (val === null || val === undefined);
      return isNot ? !isNull : isNull;
    }

    const betweenMatch = trimmed.match(/^([\s\S]+?)\s+(NOT\s+)?BETWEEN\s+([\s\S]+?)\s+AND\s+([\s\S]+)$/i);
    if (betweenMatch) {
      const val = this.evaluateExpression(betweenMatch[1], row);
      const isNot = !!betweenMatch[2];
      const low = this.evaluateExpression(betweenMatch[3], row);
      const high = this.evaluateExpression(betweenMatch[4], row);
      const inRange = (val >= low && val <= high);
      return isNot ? !inRange : inRange;
    }

    const inMatch = trimmed.match(/^([\s\S]+?)\s+(NOT\s+)?IN\s*\(([\s\S]+)\)$/i);
    if (inMatch) {
      const lhsStr = inMatch[1].trim();
      const isNot = !!inMatch[2];
      const valuesEqual = (a, b) => {
        if (typeof a === 'number' && typeof b === 'number') return a === b;
        if (String(a) === '' || String(b) === '') return String(a) === String(b);
        return b == a;
      };

      // Pairwise / multi-column tuple IN: (col1, col2) IN ((v1, v2), ...)
      if (lhsStr.startsWith('(') && lhsStr.endsWith(')') && this.findMatchingParen(lhsStr, 0) === lhsStr.length - 1) {
        const lhsItems = this.splitCommaExpressions(lhsStr.slice(1, -1));
        if (lhsItems.length > 1) {
          const lhsVals = lhsItems.map(item => this.evaluateExpression(item, row));
          const tupleStrs = this.splitValuesList(inMatch[3]);
          let matchedAny = false;
          let indeterminate = false;

          for (const tStr of tupleStrs) {
            const tTrim = tStr.trim();
            if (!tTrim.startsWith('(') || !tTrim.endsWith(')') || this.findMatchingParen(tTrim, 0) !== tTrim.length - 1) {
              throw new OracleError('ORA-00920', 'invalid relational operator');
            }
            const candItems = this.splitCommaExpressions(tTrim.slice(1, -1));
            if (candItems.length < lhsVals.length) {
              throw new OracleError('ORA-00947', 'not enough values');
            }
            if (candItems.length > lhsVals.length) {
              throw new OracleError('ORA-00913', 'too many values');
            }
            const candVals = candItems.map(c => this.evaluateExpression(c, row));
            let rowMatched = true;
            let rowDefinitelyNotEqual = false;
            for (let idx = 0; idx < lhsVals.length; idx++) {
              const av = lhsVals[idx];
              const bv = candVals[idx];
              if (av === null || av === undefined || bv === null || bv === undefined) {
                rowMatched = false;
              } else if (!valuesEqual(av, bv)) {
                rowMatched = false;
                rowDefinitelyNotEqual = true;
                break;
              }
            }
            if (rowMatched) {
              matchedAny = true;
              break;
            }
            if (!rowDefinitelyNotEqual) {
              indeterminate = true;
            }
          }

          if (isNot) {
            if (matchedAny || indeterminate) return false;
            return true;
          }
          return matchedAny;
        }
      }

      const val = this.evaluateExpression(lhsStr, row);
      if (val === null || val === undefined) return false;
      const listVals = this.splitValuesList(inMatch[3]).map(v => this.evaluateExpression(v, row));
      const hasNull = listVals.some(lv => lv === null || lv === undefined);
      const has = listVals.some(lv => {
        if (lv === null || lv === undefined) return false;
        return valuesEqual(val, lv);
      });
      if (isNot) {
        if (hasNull && !has) return false;
        return !has;
      }
      return has;
    }

    const likeMatch = trimmed.match(/^([\s\S]+?)\s+(NOT\s+)?LIKE\s*'([\s\S]*?)'(?:\s+ESCAPE\s*'([\s\S]*?)')?$/i);
    if (likeMatch) {
      const rawVal = this.evaluateExpression(likeMatch[1], row);
      if (rawVal === null || rawVal === undefined) return false;
      const val = String(rawVal);
      const isNot = !!likeMatch[2];
      const pattern = likeMatch[3];
      const escapeChar = likeMatch[4];

      let regexStr = '^';
      for (let i = 0; i < pattern.length; i++) {
        if (escapeChar && pattern[i] === escapeChar && i + 1 < pattern.length) {
          i++;
          regexStr += pattern[i].replace(/([.*+?^=!:${}()|\[\]\/\\])/g, '\\$1');
        } else if (pattern[i] === '%') {
          regexStr += '.*';
        } else if (pattern[i] === '_') {
          regexStr += '.';
        } else {
          regexStr += pattern[i].replace(/([.*+?^=!:${}()|\[\]\/\\])/g, '\\$1');
        }
      }
      regexStr += '$';

      const regex = new RegExp(regexStr, 'i');
      const match = regex.test(val);
      return isNot ? !match : match;
    }

    const opMatch = trimmed.match(/^([\s\S]+?)\s*(<=|>=|!=|<>|\^=|~=|=|<|>)\s*([\s\S]+)$/);
    if (opMatch) {
      const leftVal = this.evaluateExpression(opMatch[1], row);
      const op = opMatch[2];
      const rightVal = this.evaluateExpression(opMatch[3], row);

      if (leftVal === null || rightVal === null) {
        return false;
      }

      switch (op) {
        case '=': return leftVal == rightVal;
        case '!=':
        case '<>':
        case '^=':
        case '~=': return leftVal != rightVal;
        case '<': return leftVal < rightVal;
        case '<=': return leftVal <= rightVal;
        case '>': return leftVal > rightVal;
        case '>=': return leftVal >= rightVal;
      }
    }

    return true;
  }

  splitTopLevelLogical(str, op) {
    const parts = [];
    let current = '';
    let depth = 0;
    let inQuote = false;
    let inBetween = false;
    const opRegex = new RegExp(`^\\s+${op}\\s+`, 'i');

    for (let i = 0; i < str.length; i++) {
      const char = str[i];
      if (char === "'") inQuote = !inQuote;
      if (!inQuote) {
        if (char === '(') depth++;
        else if (char === ')') depth--;

        if (depth === 0) {
          if (/^\s+BETWEEN\s+/i.test(str.substring(i))) {
            inBetween = true;
          }

          const remainder = str.substring(i);
          const match = remainder.match(opRegex);
          if (match) {
            if (op.toUpperCase() === 'AND' && inBetween) {
              inBetween = false; // This AND belongs to the BETWEEN clause
            } else {
              parts.push(current.trim());
              current = '';
              i += match[0].length - 1;
              continue;
            }
          }
        }
      }
      current += char;
    }

    if (current.trim()) {
      parts.push(current.trim());
    }
    return parts;
  }

  parseOrderByCriteria(orderByPart) {
    return this.splitCommaExpressions(orderByPart).map(c => {
      let trimmed = c.trim();
      let dir = 'ASC';
      let nullsFirst = undefined;

      const nullsMatch = trimmed.match(/\s+NULLS\s+(FIRST|LAST)\s*$/i);
      if (nullsMatch) {
        nullsFirst = nullsMatch[1].toUpperCase() === 'FIRST';
        trimmed = trimmed.slice(0, nullsMatch.index).trim();
      }

      const dirMatch = trimmed.match(/\s+(ASC|DESC)\s*$/i);
      if (dirMatch) {
        dir = dirMatch[1].toUpperCase();
        trimmed = trimmed.slice(0, dirMatch.index).trim();
      }

      if (nullsFirst === undefined) {
        nullsFirst = (dir === 'DESC');
      }

      const rawExpr = trimmed;
      const expr = (rawExpr.startsWith('"') && rawExpr.endsWith('"')) ? rawExpr.slice(1, -1) : rawExpr;
      return { expr, rawExpr, dir, nullsFirst };
    });
  }

  processOrderByWorkingItems(workingItems, orderByPart, selectExpressions, isDistinct) {
    const criteria = this.parseOrderByCriteria(orderByPart);

    const sorted = [...workingItems];
    sorted.sort((a, b) => {
      for (const crit of criteria) {
        const getVal = (item) => {
          const { sourceRow, projectedRow } = item;

          // 1. Positional column index (1, 2, 3...)
          if (/^\d+$/.test(crit.expr)) {
            const pos = parseInt(crit.expr, 10);
            const colTotal = item.projectedValues ? item.projectedValues.length : selectExpressions.length;
            if (pos < 1 || pos > colTotal) {
              throw new OracleError('ORA-01785', 'ORDER BY item must be the number of a SELECT-list expression');
            }
            if (item.projectedValues) {
              return item.projectedValues[pos - 1];
            }
            const targetAlias = selectExpressions[pos - 1].alias;
            return projectedRow[targetAlias];
          }

          const upperExpr = crit.expr.toUpperCase();

          // Detect ambiguous SELECT-list alias/column reference in ORDER BY (e.g. SELECT S.course_id, C.course_id ... ORDER BY course_id)
          if (!upperExpr.includes('.') && item.projectedHeaders && item.projectedHeaders.filter(h => h.toUpperCase() === upperExpr).length > 1) {
            throw new OracleError('ORA-00960', 'ambiguous column naming in select list');
          }

          const matchedExprIdx = selectExpressions.findIndex(e => !e.isWildcard && e.expr.toUpperCase() === upperExpr);
          if (matchedExprIdx !== -1 && item.projectedValues && !selectExpressions.some(e => e.isWildcard)) {
            return item.projectedValues[matchedExprIdx];
          }

          // 2. Check if matches projected alias or expression in SELECT list
          if (projectedRow[crit.expr] !== undefined) return projectedRow[crit.expr];
          if (projectedRow[upperExpr] !== undefined) return projectedRow[upperExpr];
          const projEntry = Object.entries(projectedRow).find(([k]) => k.toUpperCase() === upperExpr);
          if (projEntry) return projEntry[1];

          const matchedSelect = selectExpressions.find(e => e.expr.toUpperCase() === upperExpr);
          if (matchedSelect && projectedRow[matchedSelect.alias] !== undefined) {
            return projectedRow[matchedSelect.alias];
          }

          // 3. If DISTINCT is used, ORDER BY items MUST appear in SELECT list
          if (isDistinct) {
            throw new OracleError('ORA-01791', 'not a SELECTed expression');
          }

          // 4. Evaluate against combined row (source columns + projected aliases)
          const combinedRow = Object.assign({}, sourceRow, projectedRow);
          if (sourceRow && sourceRow.__ambiguousCols) {
            Object.defineProperty(combinedRow, '__ambiguousCols', {
              value: sourceRow.__ambiguousCols,
              enumerable: false,
              configurable: true
            });
          }
          return this.evaluateExpression(crit.expr, combinedRow);
        };

        const valA = getVal(a);
        const valB = getVal(b);

        if (valA === valB) continue;
        if (valA === null || valA === undefined) return crit.nullsFirst ? -1 : 1;
        if (valB === null || valB === undefined) return crit.nullsFirst ? 1 : -1;

        if (typeof valA === 'number' && typeof valB === 'number') {
          return crit.dir === 'ASC' ? valA - valB : valB - valA;
        }

        const comp = String(valA).localeCompare(String(valB));
        return crit.dir === 'ASC' ? comp : -comp;
      }
      return 0;
    });

    return sorted;
  }

  processOrderByGroupedWorkingItems(workingItems, orderByPart, selectExpressions = [], isDistinct = false, groupByPart = null) {
    const criteria = this.parseOrderByCriteria(orderByPart);
    const groupCols = groupByPart
      ? this.splitCommaExpressions(groupByPart).map(c => c.trim().toUpperCase())
      : [];

    if (isDistinct) {
      for (const crit of criteria) {
        if (/^\d+$/.test(crit.expr)) {
          const pos = parseInt(crit.expr, 10);
          if (pos < 1 || pos > selectExpressions.length) {
            throw new OracleError('ORA-01785', 'ORDER BY item must be the number of a SELECT-list expression');
          }
          continue;
        }
        const critUpper = crit.expr.toUpperCase();
        const isInSelect = selectExpressions.some(e => {
          return e.alias.toUpperCase() === critUpper || e.expr.toUpperCase() === critUpper;
        });
        if (!isInSelect) {
          throw new OracleError('ORA-01791', 'not a SELECTed expression');
        }
      }
    }

    if (workingItems.length > 0) {
      const sampleItem = workingItems[0];
      for (const crit of criteria) {
        this.getGroupItemSortVal(sampleItem, crit.expr, selectExpressions, groupCols);
      }
    }

    const sorted = [...workingItems];
    sorted.sort((a, b) => {
      for (const crit of criteria) {
        const valA = this.getGroupItemSortVal(a, crit.expr, selectExpressions, groupCols);
        const valB = this.getGroupItemSortVal(b, crit.expr, selectExpressions, groupCols);

        if (valA === valB) continue;
        if (valA === null || valA === undefined) return crit.nullsFirst ? -1 : 1;
        if (valB === null || valB === undefined) return crit.nullsFirst ? 1 : -1;

        if (typeof valA === 'number' && typeof valB === 'number') {
          return crit.dir === 'ASC' ? valA - valB : valB - valA;
        }

        const comp = String(valA).localeCompare(String(valB));
        return crit.dir === 'ASC' ? comp : -comp;
      }
      return 0;
    });

    return sorted;
  }

  getGroupItemSortVal(item, expr, selectExpressions, groupCols) {
    // 1. Positional column index (1, 2, 3...)
    if (/^\d+$/.test(expr) && selectExpressions && selectExpressions.length > 0) {
      const pos = parseInt(expr, 10);
      const colTotal = item.projectedValues ? item.projectedValues.length : selectExpressions.length;
      if (pos >= 1 && pos <= colTotal) {
        if (item.projectedValues) {
          return item.projectedValues[pos - 1];
        }
        const targetAlias = selectExpressions[pos - 1].alias;
        return item.projectedRow[targetAlias];
      }
    }

    const upper = expr.toUpperCase();
    if (!upper.includes('.') && item.projectedHeaders && item.projectedHeaders.filter(h => h.toUpperCase() === upper).length > 1) {
      throw new OracleError('ORA-00960', 'ambiguous column naming in select list');
    }

    // 2. Check if matches projected alias or expression in SELECT list
    if (item.projectedRow[expr] !== undefined) return item.projectedRow[expr];
    if (item.projectedRow[upper] !== undefined) return item.projectedRow[upper];
    const projEntry = Object.entries(item.projectedRow).find(([k]) => k.toUpperCase() === upper);
    if (projEntry) return projEntry[1];

    const matchedSelect = selectExpressions.find(e => e.expr.toUpperCase() === upper);
    if (matchedSelect && item.projectedRow[matchedSelect.alias] !== undefined) {
      return item.projectedRow[matchedSelect.alias];
    }

    // 3. Aggregate expression in ORDER BY (e.g. COUNT(*), AVG(marks), MAX(marks) - MIN(marks))
    if (/\b(COUNT|SUM|AVG|MIN|MAX)\s*\(/i.test(expr)) {
      return this.evaluateAggregateExpression(expr, item.group.rows);
    }

    // 4. Group column (e.g. subject, dept)
    if (groupCols && groupCols.length > 0) {
      if (groupCols.includes(upper) || groupCols.some(g => g.endsWith('.' + upper) || upper.endsWith('.' + g))) {
        return this.evaluateExpression(expr, item.group.sampleRow);
      }
      // Non-group column without aggregate in ORDER BY when GROUP BY is present
      if (item.group.sampleRow && (item.group.sampleRow[upper] !== undefined || Object.keys(item.group.sampleRow).some(k => k.toUpperCase() === upper))) {
        throw new OracleError('ORA-00979', 'not a GROUP BY expression');
      }
    }

    return this.evaluateExpression(expr, item.group.sampleRow);
  }

  processOrderBy(dataset, orderByPart, selectExpressions = []) {
    const criteria = this.parseOrderByCriteria(orderByPart);

    const sorted = [...dataset];
    sorted.sort((a, b) => {
      for (const crit of criteria) {
        const getRowVal = (row) => {
          if (/^\d+$/.test(crit.expr) && selectExpressions && selectExpressions.length > 0) {
            const pos = parseInt(crit.expr, 10);
            if (pos >= 1 && pos <= selectExpressions.length) {
              const targetAlias = selectExpressions[pos - 1].alias;
              return row[targetAlias];
            }
          }
          if (row[crit.expr] !== undefined) return row[crit.expr];
          const upper = crit.expr.toUpperCase();
          if (row[upper] !== undefined) return row[upper];
          const entry = Object.entries(row).find(([k]) => k.toUpperCase() === upper);
          if (entry) return entry[1];
          return this.evaluateExpression(crit.expr, row);
        };

        const valA = getRowVal(a);
        const valB = getRowVal(b);

        if (valA === valB) continue;
        if (valA === null || valA === undefined) return crit.nullsFirst ? -1 : 1;
        if (valB === null || valB === undefined) return crit.nullsFirst ? 1 : -1;

        if (typeof valA === 'number' && typeof valB === 'number') {
          return crit.dir === 'ASC' ? valA - valB : valB - valA;
        }

        const comp = String(valA).localeCompare(String(valB));
        return crit.dir === 'ASC' ? comp : -comp;
      }
      return 0;
    });

    return sorted;
  }

  splitCommaExpressions(str) {
    const items = [];
    let current = '';
    let depth = 0;
    let inQuote = false;

    for (let i = 0; i < str.length; i++) {
      const char = str[i];
      if (char === "'") inQuote = !inQuote;
      if (!inQuote) {
        if (char === '(') depth++;
        else if (char === ')') depth--;

        if (char === ',' && depth === 0) {
          items.push(current.trim());
          current = '';
          continue;
        }
      }
      current += char;
    }

    if (current.trim()) items.push(current.trim());
    return items;
  }

  validateValueExpression(expr) {
    const trimmed = expr.trim();
    if (!trimmed) {
      throw new OracleError('ORA-00936', 'missing expression');
    }

    const tokens = [];
    let i = 0;
    while (i < trimmed.length) {
      if (/\s/.test(trimmed[i])) {
        i++;
        continue;
      }

      // String literal
      if (trimmed[i] === "'") {
        let str = "'";
        i++;
        while (i < trimmed.length) {
          if (trimmed[i] === "'") {
            str += "'";
            i++;
            if (i < trimmed.length && trimmed[i] === "'") {
              str += "'";
              i++;
            } else {
              break;
            }
          } else {
            str += trimmed[i];
            i++;
          }
        }
        tokens.push({ type: 'LITERAL', val: str });
        continue;
      }

      // Parentheses
      if (trimmed[i] === '(') {
        let depth = 1;
        let sub = '(';
        i++;
        let inSingle = false;
        while (i < trimmed.length && depth > 0) {
          const char = trimmed[i];
          if (char === "'") inSingle = !inSingle;
          if (!inSingle) {
            if (char === '(') depth++;
            else if (char === ')') depth--;
          }
          sub += char;
          i++;
        }
        tokens.push({ type: 'PAREN', val: sub });
        continue;
      }

      // Concatenation operator ||
      if (trimmed.startsWith('||', i)) {
        tokens.push({ type: 'OP', val: '||' });
        i += 2;
        continue;
      }

      // Arithmetic operators +, -, *, /
      if (['+', '-', '*', '/'].includes(trimmed[i])) {
        const prev = tokens[tokens.length - 1];
        if ((trimmed[i] === '+' || trimmed[i] === '-') && (!prev || prev.type === 'OP')) {
          tokens.push({ type: 'UNARY_OP', val: trimmed[i] });
        } else {
          tokens.push({ type: 'OP', val: trimmed[i] });
        }
        i++;
        continue;
      }

      // Atom (identifier, keyword, number)
      const wordMatch = trimmed.slice(i).match(/^[a-zA-Z0-9_$#.]+/);
      if (wordMatch) {
        tokens.push({ type: 'ATOM', val: wordMatch[0] });
        i += wordMatch[0].length;
        continue;
      }

      tokens.push({ type: 'CHAR', val: trimmed[i] });
      i++;
    }

    const isValTerm = (t) => t.type === 'LITERAL' || t.type === 'ATOM' || t.type === 'PAREN';

    for (let k = 0; k < tokens.length - 1; k++) {
      const cur = tokens[k];
      const next = tokens[k + 1];

      // Identifier followed by '(' is a function call; DATE/TIMESTAMP followed by '...' is an ANSI datetime literal
      if (cur.type === 'ATOM' && (next.type === 'PAREN' || (/^(?:DATE|TIMESTAMP)$/i.test(cur.val) && next.type === 'LITERAL'))) {
        continue;
      }

      if (isValTerm(cur) && isValTerm(next)) {
        throw new OracleError('ORA-00917', 'missing comma');
      }
    }
  }

  splitValuesList(str) {
    const trimmed = str.trim();
    if (trimmed.startsWith(',') || trimmed.endsWith(',')) {
      throw new OracleError('ORA-00936', 'missing expression');
    }
    const items = this.splitCommaExpressions(trimmed);
    for (const item of items) {
      if (!item.trim()) {
        throw new OracleError('ORA-00936', 'missing expression');
      }
      this.validateValueExpression(item);
    }
    return items;
  }

  parseLiteralValue(valStr, colMeta = null) {
    const trimmed = valStr.trim();

    // 1. Single-quoted string literal: '...' (handle escaped '' inside)
    if (/^'([\s\S]*)'$/.test(trimmed)) {
      return trimmed.slice(1, -1).replace(/''/g, "'");
    }

    // 1b. ANSI DATE 'YYYY-MM-DD' / TIMESTAMP 'YYYY-MM-DD HH:MI:SS' literals
    const ansiDt = this.parseAnsiDateTimeLiteral(trimmed);
    if (ansiDt) {
      return colMeta ? this.formatDateForColumn(colMeta, ansiDt.kind, ansiDt.dateObj) : ansiDt.value;
    }

    // 2. Numeric literal (integers, decimals: e.g. 1, 47000.98, -10, +5.5, .5)
    if (/^[+-]?(\d+(\.\d*)?|\.\d+)$/.test(trimmed)) {
      return Number(trimmed);
    }

    // 3. NULL (case-insensitive)
    if (/^null$/i.test(trimmed)) {
      return null;
    }

    // 4. DEFAULT (case-insensitive)
    if (/^default$/i.test(trimmed)) {
      if (colMeta && colMeta.hasDefault && colMeta.defaultValue !== undefined) {
        return colMeta.defaultValue;
      }
      return null;
    }

    // 5. TRUE / FALSE (case-insensitive) -> stored as 1 or 0
    if (/^true$/i.test(trimmed)) {
      return 1;
    }
    if (/^false$/i.test(trimmed)) {
      return 0;
    }

    // 6. SYSDATE / CURRENT_DATE (case-insensitive) -> system date/time
    if (/^(sysdate|current_date)$/i.test(trimmed)) {
      return this.formatDateForColumn(colMeta, 'DATE');
    }

    // 7. CURRENT_TIME / LOCALTIME (case-insensitive)
    if (/^(current_time|localtime)$/i.test(trimmed)) {
      return this.formatDateForColumn(colMeta, 'TIME');
    }

    // 8. CURRENT_TIMESTAMP / SYSTIMESTAMP (case-insensitive)
    if (/^(current_timestamp|systimestamp)$/i.test(trimmed)) {
      return this.formatDateForColumn(colMeta, 'TIMESTAMP');
    }

    // 9. LOCALTIMESTAMP (case-insensitive)
    if (/^localtimestamp$/i.test(trimmed)) {
      return this.formatDateForColumn(colMeta, 'LOCALTIMESTAMP');
    }

    // 10. SESSIONTIMEZONE (case-insensitive)
    if (/^sessiontimezone$/i.test(trimmed)) {
      return this.getSessionTimeZone();
    }

    // 11. DBTIMEZONE (case-insensitive)
    if (/^dbtimezone$/i.test(trimmed)) {
      return '+00:00';
    }

    // 12. USER (case-insensitive)
    if (/^user$/i.test(trimmed)) {
      return (this.db.currentUser || 'SYS').toUpperCase();
    }

    // 8. SQL Function calls / arithmetic expressions: UPPER('...'), 10 + 5, ROUND(...), etc.
    // In Oracle VALUES clause, column references are forbidden and result in ORA-00984.
    if (/^[A-Za-z_]\w*\s*\(/.test(trimmed) || /[-+*/]/.test(trimmed) || trimmed.includes('||')) {
      try {
        return this.evaluateExpression(trimmed, { __IS_VALUES_CLAUSE__: true });
      } catch (e) {
        if (e instanceof OracleError && e.code === 'ORA-00904') {
          throw new OracleError('ORA-00984', 'column not allowed here');
        }
        throw e;
      }
    }

    // 9. Any unquoted identifier or double-quoted identifier in VALUES is treated as a column reference
    // In Oracle SQL: ORA-00984: column not allowed here
    throw new OracleError('ORA-00984', 'column not allowed here');
  }
}

