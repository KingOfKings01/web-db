/**
 * Doomsday Index Lab Engine
 * Isolated 100,000,000-row virtual PERSON table (Socratica indexing demo schema)
 * powered by deterministic Minecraft-seed generation + sparse delta nodes + B+ Tree precedence.
 */

export const LAB_STORAGE_KEY = 'ORACLE_WEB_DB_INDEX_LAB_V1';
export const VIRTUAL_ROW_COUNT = 100_000_000;
export const LAB_PAGE_SIZE = 20;

export const LAB_TABLE_SCHEMA = {
  tableName: 'PERSON',
  rowCount: VIRTUAL_ROW_COUNT,
  columns: [
    { name: 'PERSON_ID', type: 'NUMBER', isPk: false, nullable: false },
    { name: 'FIRST_NAME', type: 'VARCHAR2(50)', isPk: false, nullable: false },
    { name: 'LAST_NAME', type: 'VARCHAR2(50)', isPk: false, nullable: false },
    { name: 'AGE', type: 'NUMBER', isPk: false, nullable: false }
  ]
};

/**
 * Community-coherent Indian name pools: first names and last names are paired strictly within
 * their matching cultural/religious/regional pool so different communities or castes are never mixed.
 * Every pool has coprime (firstCount, lastCount) sizes for O(1) modular bijection & composite seek.
 */
const RAW_COMMUNITY_POOLS = [
  {
    id: 'north_hindu',
    a1: 11, b1: 3,
    a2: 7, b2: 5,
    firstNames: [
      'Rohan', 'Priya', 'Aarav', 'Aditya', 'Akash', 'Aman', 'Amit', 'Anil', 'Ankit', 'Arjun',
      'Deepak', 'Gaurav', 'Harsh', 'Karan', 'Kunal', 'Manish', 'Mohit', 'Nikhil', 'Nitin', 'Pranav',
      'Rahul', 'Rajat', 'Rohit', 'Vikram', 'Vivek', 'Ananya', 'Neha', 'Pooja', 'Sneha'
    ],
    lastNames: [
      'Sharma', 'Verma', 'Gupta', 'Agarwal', 'Kapoor', 'Malhotra', 'Khanna', 'Bhatia', 'Mishra', 'Tiwari',
      'Pandey', 'Shukla', 'Dubey', 'Saxena', 'Srivastava', 'Mathur', 'Sinha', 'Chauhan', 'Yadav', 'Bansal',
      'Mittal', 'Arora', 'Chopra'
    ]
  },
  {
    id: 'muslim',
    a1: 7, b1: 5,
    a2: 5, b2: 2,
    firstNames: [
      'Aasif', 'Imran', 'Salman', 'Farhan', 'Tariq', 'Arif', 'Rehan', 'Danish', 'Faizan', 'Irfan',
      'Sohail', 'Wasim', 'Zaid', 'Ayesha', 'Sana', 'Zara', 'Zoya', 'Farah', 'Hina', 'Nadia',
      'Sadia', 'Heena', 'Nafisa'
    ],
    lastNames: [
      'Khan', 'Shaikh', 'Ansari', 'Qureshi', 'Siddiqui', 'Mirza', 'Syed', 'Hussain', 'Farooqui', 'Pathan',
      'Hashmi', 'Usmani', 'Mansoori'
    ]
  },
  {
    id: 'south_hindu',
    a1: 9, b1: 4,
    a2: 7, b2: 3,
    firstNames: [
      'Karthik', 'Aravind', 'Ashwin', 'Balaji', 'Ganesh', 'Harish', 'Madhav', 'Murali', 'Naveen', 'Prakash',
      'Raghav', 'Ramesh', 'Sridhar', 'Srinivas', 'Suresh', 'Venkat', 'Vignesh', 'Divya', 'Kavya', 'Lakshmi',
      'Meenakshi', 'Nandini', 'Ramya'
    ],
    lastNames: [
      'Iyer', 'Iyengar', 'Nair', 'Menon', 'Pillai', 'Reddy', 'Rao', 'Naidu', 'Murthy', 'Subramanian',
      'Krishnan', 'Venkatesh', 'Gowda', 'Hegde', 'Narayanan', 'Natarajan', 'Ramachandran', 'Sundaram', 'Shetty'
    ]
  },
  {
    id: 'marathi',
    a1: 5, b1: 7,
    a2: 11, b2: 4,
    firstNames: [
      'Ajinkya', 'Amol', 'Aniket', 'Atharv', 'Chaitanya', 'Chinmay', 'Kedar', 'Mandar', 'Milind', 'Omkar',
      'Prashant', 'Prathamesh', 'Sachin', 'Sanket', 'Shreyas', 'Soham', 'Swapnil', 'Tushar', 'Vaibhav',
      'Prajakta', 'Sayali', 'Shraddha', 'Vaishali'
    ],
    lastNames: [
      'Kulkarni', 'Deshmukh', 'Deshpande', 'Jadhav', 'Patil', 'Pawar', 'Shinde', 'Sawant', 'Chavan', 'Kadam',
      'Bhosale', 'Gokhale', 'Phadke', 'Kale', 'Mhatre', 'Salunkhe', 'Gaikwad', 'Rane', 'Naik'
    ]
  },
  {
    id: 'gujarati',
    a1: 7, b1: 2,
    a2: 5, b2: 6,
    firstNames: [
      'Bhavesh', 'Chirag', 'Darshan', 'Dhaval', 'Hardik', 'Hitesh', 'Jignesh', 'Kalpesh', 'Ketan', 'Krunal',
      'Mayur', 'Mehul', 'Nilesh', 'Nirav', 'Paresh', 'Pratik', 'Sagar', 'Tejas', 'Bhumi', 'Foram',
      'Hetal', 'Kinjal', 'Riddhi'
    ],
    lastNames: [
      'Patel', 'Shah', 'Mehta', 'Desai', 'Parikh', 'Parekh', 'Gandhi', 'Modi', 'Bhatt', 'Pandya',
      'Trivedi', 'Dave', 'Vyas', 'Thakkar', 'Zaveri', 'Kothari', 'Doshi'
    ]
  },
  {
    id: 'bengali',
    a1: 11, b1: 6,
    a2: 5, b2: 3,
    firstNames: [
      'Abhijit', 'Anirban', 'Arindam', 'Debashis', 'Dipankar', 'Gautam', 'Indranil', 'Kaushik', 'Partha',
      'Prosenjit', 'Ritwik', 'Saurav', 'Somnath', 'Subhajit', 'Subrata', 'Suman', 'Tapas', 'Anindita',
      'Arpita', 'Debjani', 'Moumita', 'Poulomi', 'Sohini'
    ],
    lastNames: [
      'Banerjee', 'Chatterjee', 'Mukherjee', 'Bhattacharya', 'Ganguly', 'Chakraborty', 'Bose', 'Ghosh', 'Sen',
      'Dutta', 'Das', 'Basu', 'Roy', 'Saha', 'Biswas', 'Majumdar', 'Sarkar'
    ]
  },
  {
    id: 'sikh',
    a1: 5, b1: 1,
    a2: 7, b2: 4,
    firstNames: [
      'Amrit', 'Gurpreet', 'Harman', 'Harpreet', 'Jaspreet', 'Kulwinder', 'Manpreet', 'Navdeep', 'Navjot',
      'Paramjit', 'Prabhjot', 'Rajveer', 'Simran', 'Sukhdeep', 'Gurneet', 'Baljit', 'Jaswinder'
    ],
    lastNames: [
      'Gill', 'Sandhu', 'Dhillon', 'Grewal', 'Sodhi', 'Bedi', 'Sidhu', 'Virk', 'Brar', 'Chahal',
      'Randhawa', 'Bhullar', 'Sekhon'
    ]
  },
  {
    id: 'indian_christian',
    a1: 7, b1: 4,
    a2: 5, b2: 1,
    firstNames: [
      'Anthony', 'Daniel', 'David', 'George', 'John', 'Joseph', 'Kevin', 'Paul', 'Peter', 'Ryan',
      'Samuel', 'Stephen', 'Thomas', 'Claire', 'Grace', 'Maria', 'Rachel', 'Rebecca', 'Sarah'
    ],
    lastNames: [
      'Fernandes', 'Dsouza', 'Rodrigues', 'Pereira', 'Gomes', 'Mascarenhas', 'Lobo', 'Sequeira', 'Mathews',
      'Varghese', 'Kurian', 'Almeida', 'Pinto'
    ]
  }
];

function sanitizeAlphaList(names, seenGlobal) {
  const out = [];
  for (const name of names) {
    const key = name.toLowerCase();
    if (/^[A-Za-z]+$/.test(name) && !seenGlobal.has(key)) {
      seenGlobal.add(key);
      out.push(name);
    }
  }
  return out;
}

export const NUM_COMMUNITY_POOLS = RAW_COMMUNITY_POOLS.length; // 8
const BUCKET_A = 5; // gcd(5, 8) = 1
const BUCKET_B = 3;
const INV_BUCKET_A = modInverse(BUCKET_A, NUM_COMMUNITY_POOLS);

const SEEN_FIRST_GLOBAL = new Set();
const SEEN_LAST_GLOBAL = new Set();

export const COMMUNITY_POOLS = RAW_COMMUNITY_POOLS.map((raw, bucketIdx) => {
  const firstNames = sanitizeAlphaList(raw.firstNames, SEEN_FIRST_GLOBAL);
  const lastNames = sanitizeAlphaList(raw.lastNames, SEEN_LAST_GLOBAL);
  const firstCount = firstNames.length;
  const lastCount = lastNames.length;
  const bucketResidue = (((bucketIdx - BUCKET_B) * INV_BUCKET_A) % NUM_COMMUNITY_POOLS + NUM_COMMUNITY_POOLS) % NUM_COMMUNITY_POOLS;
  return {
    id: raw.id,
    bucketIdx,
    bucketResidue,
    firstNames,
    lastNames,
    firstCount,
    lastCount,
    a1: raw.a1,
    b1: raw.b1,
    invA1: modInverse(raw.a1, firstCount),
    a2: raw.a2,
    b2: raw.b2,
    invA2: modInverse(raw.a2, lastCount)
  };
});

const FIRST_NAME_MAP = new Map();
const LAST_NAME_MAP = new Map();
const ALL_FIRST_ENTRIES = [];
const ALL_LAST_ENTRIES = [];

for (const pool of COMMUNITY_POOLS) {
  pool.firstNames.forEach((name, fIdx) => {
    const entry = { name, lower: name.toLowerCase(), bucketIdx: pool.bucketIdx, fIdx };
    FIRST_NAME_MAP.set(entry.lower, entry);
    ALL_FIRST_ENTRIES.push(entry);
  });
  pool.lastNames.forEach((name, lIdx) => {
    const entry = { name, lower: name.toLowerCase(), bucketIdx: pool.bucketIdx, lIdx };
    LAST_NAME_MAP.set(entry.lower, entry);
    ALL_LAST_ENTRIES.push(entry);
  });
}

export const FIRST_NAME_POOL_SIZE = ALL_FIRST_ENTRIES.length;
export const LAST_NAME_POOL_SIZE = ALL_LAST_ENTRIES.length;
export const AGE_POOL_SIZE = 68;         // Ages 18..85

// Coprime multiplier for AGE O(1) modular bijection & inverse lookup
const A3 = 29;  const B3 = 11;  // gcd(29, 68) = 1

function modInverse(a, m) {
  let m0 = m;
  let x0 = 0;
  let x1 = 1;
  let aa = ((a % m) + m) % m;
  while (aa > 1) {
    const q = Math.floor(aa / m0);
    [aa, m0] = [m0, aa % m0];
    [x0, x1] = [x1 - q * x0, x0];
  }
  return x1 < 0 ? x1 + m : x1;
}

const INV_A3 = modInverse(A3, AGE_POOL_SIZE);

export function createInitialLabState() {
  return {
    nextInsertId: VIRTUAL_ROW_COUNT + 1,
    updates: {},   // { [personId]: { FIRST_NAME?, LAST_NAME?, AGE? } }
    deletes: [],   // [ personId, ... ]
    inserts: [],   // [ { PERSON_ID, FIRST_NAME, LAST_NAME, AGE }, ... ]
    indexes: []    // [ { name, tableName: 'PERSON', columns: [...], isUnique, createdOrder, createdAt, treeSummary } ]
  };
}

export function normalizeLabState(raw) {
  const base = createInitialLabState();
  if (!raw || typeof raw !== 'object') return base;
  const normalized = {
    nextInsertId: Number.isFinite(raw.nextInsertId) ? raw.nextInsertId : VIRTUAL_ROW_COUNT + 1,
    updates: (raw.updates && typeof raw.updates === 'object') ? raw.updates : {},
    deletes: Array.isArray(raw.deletes) ? raw.deletes : [],
    inserts: Array.isArray(raw.inserts) ? raw.inserts : [],
    indexes: []
  };
  normalized.indexes = Array.isArray(raw.indexes)
    ? raw.indexes.map((idx, i) => ({
        ...idx,
        createdOrder: idx.createdOrder || i + 1,
        treeSummary: Array.isArray(idx.columns)
          ? buildDummyBPlusTree(idx.columns, normalized, idx.createdOrder || i + 1)
          : idx.treeSummary
      }))
    : [];
  return normalized;
}

export function loadLabState() {
  try {
    if (typeof localStorage === 'undefined') return createInitialLabState();
    const raw = localStorage.getItem(LAB_STORAGE_KEY);
    if (!raw) return createInitialLabState();
    return normalizeLabState(JSON.parse(raw));
  } catch (_) {
    return createInitialLabState();
  }
}

export function saveLabState(state) {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(LAB_STORAGE_KEY, JSON.stringify(state));
    }
  } catch (_) {}
}

export function getLabStorageBytes(state) {
  try {
    return new Blob([JSON.stringify(state)]).size;
  } catch (_) {
    return JSON.stringify(state).length;
  }
}

export function getLabDeleteSet(state) {
  if (state._deleteSet instanceof Set && state._deleteSetSize === state.deletes.length) {
    return state._deleteSet;
  }
  const s = new Set(state.deletes);
  state._deleteSet = s;
  state._deleteSetSize = state.deletes.length;
  return s;
}

export function getLabInsertMap(state) {
  if (state._insertMap instanceof Map && state._insertMapSize === state.inserts.length) {
    return state._insertMap;
  }
  const m = new Map();
  for (const row of state.inserts) {
    m.set(row.PERSON_ID, row);
  }
  state._insertMap = m;
  state._insertMapSize = state.inserts.length;
  return m;
}

/**
 * Minecraft Seed Row Generator: computes any row in O(1) math with zero stored base rows,
 * then applies sparse delta nodes (deletes + updates).
 */
export function generateSeedRow(personId) {
  const zeroBased = personId - 1;
  const bucketIdx = (zeroBased * BUCKET_A + BUCKET_B) % NUM_COMMUNITY_POOLS;
  const slot = Math.floor(zeroBased / NUM_COMMUNITY_POOLS);
  const pool = COMMUNITY_POOLS[bucketIdx];
  const fIdx = (slot * pool.a1 + pool.b1) % pool.firstCount;
  const lIdx = (slot * pool.a2 + pool.b2) % pool.lastCount;
  const age = 18 + ((zeroBased * A3 + B3) % AGE_POOL_SIZE);
  return {
    PERSON_ID: personId,
    FIRST_NAME: pool.firstNames[fIdx],
    LAST_NAME: pool.lastNames[lIdx],
    AGE: age
  };
}

export function getLabRowAt(personId, state) {
  if (!Number.isInteger(personId) || personId < 1) return null;
  const delSet = getLabDeleteSet(state);
  if (delSet.has(personId)) return null;

  let base = null;
  if (personId <= VIRTUAL_ROW_COUNT) {
    base = generateSeedRow(personId);
  } else {
    const ins = getLabInsertMap(state).get(personId);
    if (!ins) return null;
    base = { ...ins };
  }

  const delta = state.updates[personId];
  if (delta) {
    return { ...base, ...delta, _modified: true };
  }
  return base;
}

export function getEffectiveLabRowCount(state) {
  return VIRTUAL_ROW_COUNT + state.inserts.length - state.deletes.length;
}

const ROWID_ORDER = ['r7', 'r3', 'r12', 'r1', 'r9', 'r5', 'r10', 'r4', 'r8', 'r2', 'r11', 'r6'];

function buildFlatSamples12(columns) {
  const c0 = columns[0];
  const c1 = columns[1];

  if (!c1) {
    if (c0 === 'FIRST_NAME') {
      return ['Aarav', 'Ananya', 'Deepak', 'Harpreet', 'Imran', 'Jignesh', 'Karthik', 'Kavya', 'Neha', 'Priya', 'Rohan', 'Zoya'];
    }
    if (c0 === 'LAST_NAME') {
      return ['Agarwal', 'Banerjee', 'Deshmukh', 'Iyer', 'Jadhav', 'Khan', 'Patel', 'Patil', 'Sandhu', 'Sharma', 'Verma', 'Yadav'];
    }
    if (c0 === 'AGE') {
      return ['18', '22', '25', '29', '33', '37', '41', '46', '51', '56', '64', '78'];
    }
    return ['1', '8,400,120', '16,900,004', '25,000,001', '33,100,450', '41,800,009', '50,000,001', '61,200,330', '69,500,018', '75,000,001', '88,400,200', '99,999,999'];
  }

  if (c0 === 'LAST_NAME' && c1 === 'FIRST_NAME') {
    return [
      'Ansari, Zoya', 'Deshmukh, Amol', 'Iyer, Karthik',
      'Khan, Aasif', 'Khan, Sana', 'Mehta, Nirav',
      'Patel, Hardik', 'Patil, Sayali', 'Sharma, Amit',
      'Sharma, Priya', 'Sharma, Rohan', 'Verma, Rahul'
    ];
  }
  if (c0 === 'FIRST_NAME' && c1 === 'LAST_NAME') {
    return [
      'Aarav, Agarwal', 'Aarav, Sharma', 'Deepak, Verma',
      'Karthik, Iyer', 'Kavya, Nair', 'Nirav, Mehta',
      'Priya, Malhotra', 'Priya, Sharma', 'Rahul, Verma',
      'Rohan, Gupta', 'Rohan, Sharma', 'Zoya, Khan'
    ];
  }

  const left12 = {
    FIRST_NAME: ['Aarav', 'Aarav', 'Deepak', 'Karthik', 'Kavya', 'Nirav', 'Priya', 'Priya', 'Rahul', 'Rohan', 'Rohan', 'Zoya'],
    LAST_NAME: ['Ansari', 'Deshmukh', 'Iyer', 'Khan', 'Khan', 'Mehta', 'Patel', 'Patil', 'Sharma', 'Sharma', 'Sharma', 'Verma'],
    AGE: ['21', '21', '24', '28', '28', '32', '36', '36', '42', '48', '48', '55'],
    PERSON_ID: ['12', '12', '104', '25,000,001', '25,000,001', '41,200,010', '55,000,001', '55,000,001', '68,000,300', '78,500,001', '78,500,001', '99,999,999']
  }[c0] || ['12', '12', '104', '25M', '25M', '41M', '55M', '55M', '68M', '78M', '78M', '99M'];

  const right12 = {
    FIRST_NAME: ['Aarav', 'Rohan', 'Deepak', 'Karthik', 'Kavya', 'Nirav', 'Amit', 'Priya', 'Rahul', 'Amit', 'Rohan', 'Zoya'],
    LAST_NAME: ['Agarwal', 'Sharma', 'Verma', 'Iyer', 'Nair', 'Mehta', 'Gupta', 'Sharma', 'Kapoor', 'Malhotra', 'Sharma', 'Khan'],
    AGE: ['19', '27', '24', '31', '39', '33', '26', '42', '35', '29', '44', '51'],
    PERSON_ID: ['105', '8,412', '9,104', '14,002', '29,880', '33,400', '5,000,001', '6,100,220', '18,900', '44,012', '71,200', '98,100']
  }[c1] || ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'];

  const suffix = columns.length > 2 ? ', …' : '';
  return left12.map((v, i) => `${v}, ${right12[i]}${suffix}`);
}

/**
 * Builds a textbook-style 4-leaf B+ Tree diagram with 3 root separator keys,
 * non-sequential ROWID pointers (r#), and linked leaf pages.
 */
export function buildDummyBPlusTree(columns, state, createdOrder = 1) {
  const keys12 = buildFlatSamples12(columns);
  const deltaCount = Object.keys(state.updates).length + state.deletes.length + state.inserts.length;
  const entries = keys12.map((key, idx) => ({
    key,
    rowid: ROWID_ORDER[idx]
  }));

  const leaves = [
    { id: 'L0', items: entries.slice(0, 3) },
    { id: 'L1', items: entries.slice(3, 6) },
    { id: 'L2', items: entries.slice(6, 9) },
    { id: 'L3', items: entries.slice(9, 12) }
  ];

  // Classic B+ Tree divider keys: smallest entry of Leaf 1, Leaf 2, Leaf 3
  const rootKeys = [
    leaves[1].items[0].key,
    leaves[2].items[0].key,
    leaves[3].items[0].key
  ];

  const colSummary = columns.map(c => c.toLowerCase()).join(', then ');
  const caption = `Leaves: sorted by ${colSummary}, with ROWID (r#), linked left to right`;

  return {
    columns,
    isComposite: columns.length > 1,
    createdOrder,
    height: 2,
    fanout: 'Root → 4 linked leaves',
    root: { id: 'ROOT', keys: rootKeys },
    leaves,
    deltaCount,
    caption
  };
}

/**
 * Simple WHERE predicate parser for the fixed PERSON table.
 * Supports AND / OR combinations of:
 *   col = val, col != val, col <> val, col > val, col >= val, col < val, col <= val,
 *   col BETWEEN a AND b, col IN (...), col LIKE '...'
 */
function stripWrappingQuotes(raw) {
  const s = raw.trim();
  if (s.startsWith("'") && s.endsWith("'") && s.length >= 2) {
    return s.slice(1, -1).replace(/''/g, "'");
  }
  if (/^-?\d+(\.\d+)?$/.test(s)) return Number(s);
  return s;
}

export const USER_INDEXES_COLUMNS = ['PRECEDENCE', 'INDEX_NAME', 'TABLE_NAME', 'COLUMNS', 'UNIQUENESS', 'STATUS'];
export const USER_IND_COLUMNS_COLUMNS = ['INDEX_NAME', 'TABLE_NAME', 'COLUMN_NAME', 'COLUMN_POSITION'];

function splitTopLevelKeyword(str, keyword) {
  const parts = [];
  let current = '';
  let depth = 0;
  let inSingle = false;
  let inBetween = false;
  const kwRegex = new RegExp(`^\\s+${keyword}\\s+`, 'i');

  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (ch === "'") {
      if (inSingle && str[i + 1] === "'") {
        current += "''";
        i++;
        continue;
      }
      inSingle = !inSingle;
      current += ch;
      continue;
    }
    if (!inSingle) {
      if (ch === '(') depth++;
      else if (ch === ')' && depth > 0) depth--;
      if (depth === 0) {
        if (/^\s+BETWEEN\s+/i.test(str.slice(i))) {
          inBetween = true;
        }
        const m = str.slice(i).match(kwRegex);
        if (m) {
          if (keyword.toUpperCase() === 'AND' && inBetween) {
            inBetween = false;
          } else {
            parts.push(current.trim());
            current = '';
            i += m[0].length - 1;
            continue;
          }
        }
      }
    }
    current += ch;
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

function validateColumnName(colRaw, allowedCols = LAB_TABLE_SCHEMA.columns.map(c => c.name)) {
  const col = colRaw.trim().replace(/^"|"$/g, '').toUpperCase();
  if (!allowedCols.includes(col)) {
    throw new Error(`ORA-00904: "${col}": invalid identifier`);
  }
  return col;
}

export function parseLabWhere(whereStr, allowedCols = LAB_TABLE_SCHEMA.columns.map(c => c.name)) {
  if (!whereStr || !whereStr.trim()) return null;
  const trimmed = whereStr.trim();

  const orParts = splitTopLevelKeyword(trimmed, 'OR');
  if (orParts.length > 1) {
    return { type: 'OR', children: orParts.map(p => parseLabWhere(p, allowedCols)) };
  }

  const andParts = splitTopLevelKeyword(trimmed, 'AND');
  if (andParts.length > 1) {
    return { type: 'AND', children: andParts.map(p => parseLabWhere(p, allowedCols)) };
  }

  const betMatch = trimmed.match(/^([a-zA-Z_][a-zA-Z0-9_$#]*)\s+BETWEEN\s+([\s\S]+?)\s+AND\s+([\s\S]+)$/i);
  if (betMatch) {
    return {
      type: 'BETWEEN',
      column: validateColumnName(betMatch[1], allowedCols),
      low: stripWrappingQuotes(betMatch[2]),
      high: stripWrappingQuotes(betMatch[3])
    };
  }

  const inMatch = trimmed.match(/^([a-zA-Z_][a-zA-Z0-9_$#]*)\s+IN\s*\(([\s\S]+)\)$/i);
  if (inMatch) {
    const vals = inMatch[2].split(',').map(v => stripWrappingQuotes(v));
    return {
      type: 'IN',
      column: validateColumnName(inMatch[1], allowedCols),
      values: vals
    };
  }

  const likeMatch = trimmed.match(/^([a-zA-Z_][a-zA-Z0-9_$#]*)\s+LIKE\s+'([\s\S]*)'$/i);
  if (likeMatch) {
    return {
      type: 'LIKE',
      column: validateColumnName(likeMatch[1], allowedCols),
      pattern: likeMatch[2]
    };
  }

  const opMatch = trimmed.match(/^([a-zA-Z_][a-zA-Z0-9_$#]*)\s*(<=|>=|!=|<>|=|<|>)\s*([\s\S]+)$/);
  if (opMatch) {
    return {
      type: 'CMP',
      column: validateColumnName(opMatch[1], allowedCols),
      op: opMatch[2] === '<>' ? '!=' : opMatch[2],
      value: stripWrappingQuotes(opMatch[3])
    };
  }

  throw new Error(`ORA-00920: invalid relational operator near "${trimmed}"`);
}

export function evaluateLabWhere(ast, row) {
  if (!ast) return true;
  if (ast.type === 'AND') return ast.children.every(c => evaluateLabWhere(c, row));
  if (ast.type === 'OR') return ast.children.some(c => evaluateLabWhere(c, row));

  const val = row[ast.column];
  if (ast.type === 'BETWEEN') {
    return val >= ast.low && val <= ast.high;
  }
  if (ast.type === 'IN') {
    return ast.values.some(v => String(v).toLowerCase() === String(val).toLowerCase());
  }
  if (ast.type === 'LIKE') {
    const escaped = ast.pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*').replace(/_/g, '.');
    return new RegExp(`^${escaped}$`, 'i').test(String(val));
  }
  if (ast.type === 'CMP') {
    const lhs = typeof val === 'number' ? val : String(val).toLowerCase();
    const rhs = typeof val === 'number' ? Number(ast.value) : String(ast.value).toLowerCase();
    switch (ast.op) {
      case '=': return lhs === rhs;
      case '!=': return lhs !== rhs;
      case '<': return lhs < rhs;
      case '<=': return lhs <= rhs;
      case '>': return lhs > rhs;
      case '>=': return lhs >= rhs;
    }
  }
  return false;
}

function collectAndPredicates(ast) {
  if (!ast) return [];
  if (ast.type === 'AND') {
    return ast.children.flatMap(collectAndPredicates);
  }
  if (ast.type === 'OR') {
    // Disjunction cannot use a single index seek unless all branches share an index; keep simple & educational
    return [];
  }
  return [ast];
}

function isSargableForColumn(pred, colName) {
  if (!pred || pred.column !== colName) return false;
  if (pred.type === 'CMP') return pred.op !== '!=';
  if (pred.type === 'BETWEEN' || pred.type === 'IN') return true;
  if (pred.type === 'LIKE') {
    // Prefix 'Ad%' is indexable; leading '%da%' forces Full Table Scan
    return !pred.pattern.startsWith('%') && !pred.pattern.startsWith('_');
  }
  return false;
}

/**
 * Checks B+ Tree indexes STRICTLY IN CREATION ORDER (first created checked first).
 * Returns the chosen access plan AND the ordered precedence trace for the Lab HUD.
 */
export function chooseIndexPlan(whereAst, indexes) {
  const preds = collectAndPredicates(whereAst);
  const precedenceTrace = [];

  if (!whereAst || !indexes || indexes.length === 0) {
    return {
      accessType: 'TABLE ACCESS FULL',
      matchedIndex: null,
      matchedPredicates: [],
      precedenceTrace: indexes && indexes.length > 0
        ? indexes.map((idx, i) => ({
            order: i + 1,
            indexName: idx.name,
            columns: idx.columns,
            status: 'SKIPPED',
            reason: 'No WHERE filter on query'
          }))
        : []
    };
  }

  for (let i = 0; i < indexes.length; i++) {
    const idx = indexes[i];
    const leadCol = idx.columns[0];
    const leadPred = preds.find(p => isSargableForColumn(p, leadCol));

    if (leadPred) {
      const usedCols = [leadPred];
      // If composite index (e.g. FIRST_NAME, LAST_NAME), check subsequent columns if equality matched on lead
      if (idx.columns.length > 1 && leadPred.type === 'CMP' && leadPred.op === '=') {
        for (let c = 1; c < idx.columns.length; c++) {
          const nextPred = preds.find(p => isSargableForColumn(p, idx.columns[c]));
          if (nextPred) usedCols.push(nextPred);
          else break;
        }
      }

      precedenceTrace.push({
        order: i + 1,
        indexName: idx.name,
        columns: idx.columns,
        status: 'SELECTED',
        reason: i === 0
          ? `Checked 1st (earliest B+ Tree) -> matched ${usedCols.map(p => p.column).join(', ')}`
          : `Checked #${i + 1} -> matched ${usedCols.map(p => p.column).join(', ')}`
      });

      // Note later indexes were NOT selected because earlier index took precedence
      for (let j = i + 1; j < indexes.length; j++) {
        precedenceTrace.push({
          order: j + 1,
          indexName: indexes[j].name,
          columns: indexes[j].columns,
          status: 'PREEMPTED',
          reason: `Not used — #${i + 1} (${idx.name}) took precedence`
        });
      }

      const isUniqueSeek =
        idx.isUnique ||
        (leadCol === 'PERSON_ID' && leadPred.type === 'CMP' && leadPred.op === '=');

      return {
        accessType: isUniqueSeek ? 'INDEX UNIQUE SCAN' : 'INDEX RANGE SCAN',
        matchedIndex: idx,
        matchedPredicates: usedCols,
        precedenceTrace
      };
    }

    const leadingNonSarg = preds.find(p => p.column === leadCol);
    const reason = leadingNonSarg
      ? `Non-sargable filter on ${leadCol} (${leadingNonSarg.type === 'LIKE' ? "leading '%'" : leadingNonSarg.op})`
      : `Query has no usable filter on leading column ${leadCol}`;

    precedenceTrace.push({
      order: i + 1,
      indexName: idx.name,
      columns: idx.columns,
      status: 'MISS',
      reason
    });
  }

  return {
    accessType: 'TABLE ACCESS FULL',
    matchedIndex: null,
    matchedPredicates: [],
    precedenceTrace
  };
}

/**
 * Computes arithmetic ID progression for a community-scoped first or last name entry.
 */
function progressionForNameEntry(entry, isLast) {
  if (!entry) return null;
  const pool = COMMUNITY_POOLS[entry.bucketIdx];
  const idx = isLast ? entry.lIdx : entry.fIdx;
  const count = isLast ? pool.lastCount : pool.firstCount;
  const invA = isLast ? pool.invA2 : pool.invA1;
  const b = isLast ? pool.b2 : pool.b1;
  const slot = (((idx - b) * invA) % count + count) % count;
  return {
    firstId: slot * NUM_COMMUNITY_POOLS + pool.bucketResidue + 1,
    stride: count * NUM_COMMUNITY_POOLS,
    otherCount: isLast ? pool.firstCount : pool.lastCount,
    bucketIdx: pool.bucketIdx,
    pool
  };
}

function resolveNameCandidateIds(lead, preds, isLast) {
  const map = isLast ? LAST_NAME_MAP : FIRST_NAME_MAP;
  const entries = isLast ? ALL_LAST_ENTRIES : ALL_FIRST_ENTRIES;
  const otherCol = isLast ? 'FIRST_NAME' : 'LAST_NAME';
  const otherMap = isLast ? FIRST_NAME_MAP : LAST_NAME_MAP;
  const secondPred = preds.find(p => p.column === otherCol && p.type === 'CMP' && p.op === '=');
  const out = [];

  if (lead.type === 'CMP' && lead.op === '=') {
    const s = progressionForNameEntry(map.get(String(lead.value).toLowerCase()), isLast);
    if (!s) return out;
    if (!secondPred) return enumerateStrideIds(s.firstId, s.stride);

    // Composite lookup using bucket alignment + Chinese Remainder stride intersection
    const s2 = progressionForNameEntry(otherMap.get(String(secondPred.value).toLowerCase()), !isLast);
    if (!s2 || s.bucketIdx !== s2.bucketIdx) return out;
    let id = s.firstId;
    let aligned = false;
    for (let step = 0; step < s.otherCount && id <= VIRTUAL_ROW_COUNT; step++) {
      if ((id - s2.firstId) % s2.stride === 0) {
        aligned = true;
        break;
      }
      id += s.stride;
    }
    if (!aligned) return out;
    const compositeStride = s.pool.firstCount * s.pool.lastCount * NUM_COMMUNITY_POOLS;
    return enumerateStrideIds(id, compositeStride);
  }

  if (lead.type === 'IN') {
    for (const v of lead.values) {
      const s = progressionForNameEntry(map.get(String(v).toLowerCase()), isLast);
      if (s) out.push(...enumerateStrideIds(s.firstId, s.stride));
    }
  } else if (lead.type === 'LIKE') {
    const prefix = lead.pattern.split(/[%_]/)[0].toLowerCase();
    for (const entry of entries) {
      if (entry.lower.startsWith(prefix)) {
        const s = progressionForNameEntry(entry, isLast);
        out.push(...enumerateStrideIds(s.firstId, s.stride));
      }
    }
  } else if (lead.type === 'CMP') {
    const target = String(lead.value).toLowerCase();
    for (const entry of entries) {
      const nm = entry.lower;
      const match =
        (lead.op === '<' && nm < target) ||
        (lead.op === '<=' && nm <= target) ||
        (lead.op === '>' && nm > target) ||
        (lead.op === '>=' && nm >= target);
      if (match) {
        const s = progressionForNameEntry(entry, isLast);
        out.push(...enumerateStrideIds(s.firstId, s.stride));
      }
    }
  }
  out.sort((a, b) => a - b);
  return out;
}

function enumerateStrideIds(firstId, stride, limit = Infinity) {
  const ids = [];
  for (let id = firstId; id <= VIRTUAL_ROW_COUNT; id += stride) {
    ids.push(id);
    if (ids.length >= limit) break;
  }
  return ids;
}

/**
 * Computes all matching row IDs for an index-backed lookup, including any sparse delta nodes
 * whose updated/inserted value might now satisfy the query.
 */
export function resolveIndexedRowIds(plan, whereAst, state) {
  const preds = plan.matchedPredicates;
  const lead = preds[0];
  let idSet = new Set();
  let candidateBaseIds = [];

  if (lead.column === 'PERSON_ID') {
    if (lead.type === 'CMP' && lead.op === '=') {
      const targetId = Number(lead.value);
      if (Number.isInteger(targetId) && targetId >= 1) candidateBaseIds.push(targetId);
    } else if (lead.type === 'IN') {
      for (const v of lead.values) {
        const n = Number(v);
        if (Number.isInteger(n) && n >= 1) candidateBaseIds.push(n);
      }
    } else if (lead.type === 'BETWEEN') {
      const lo = Math.max(1, Math.ceil(Number(lead.low)));
      const hi = Math.min(VIRTUAL_ROW_COUNT, Math.floor(Number(lead.high)));
      for (let id = lo; id <= hi; id++) {
        candidateBaseIds.push(id);
        if (candidateBaseIds.length >= 200000) break;
      }
    } else if (lead.type === 'CMP') {
      const n = Number(lead.value);
      let lo = 1;
      let hi = VIRTUAL_ROW_COUNT;
      if (lead.op === '>') lo = Math.floor(n) + 1;
      else if (lead.op === '>=') lo = Math.ceil(n);
      else if (lead.op === '<') hi = Math.ceil(n) - 1;
      else if (lead.op === '<=') hi = Math.floor(n);
      for (let id = Math.max(1, lo); id <= hi; id++) {
        candidateBaseIds.push(id);
        if (candidateBaseIds.length >= 200000) break;
      }
    }
  } else if (lead.column === 'FIRST_NAME' || lead.column === 'LAST_NAME') {
    candidateBaseIds = resolveNameCandidateIds(lead, preds, lead.column === 'LAST_NAME');
  } else if (lead.column === 'AGE') {
    let lo = 18;
    let hi = 85;
    let explicitAges = null;
    if (lead.type === 'CMP' && lead.op === '=') {
      const n = Number(lead.value);
      explicitAges = Number.isInteger(n) ? [n] : [];
    } else if (lead.type === 'IN') {
      explicitAges = lead.values.map(Number).filter(Number.isInteger);
    } else if (lead.type === 'BETWEEN') {
      lo = Math.max(18, Math.ceil(Number(lead.low)));
      hi = Math.min(85, Math.floor(Number(lead.high)));
    } else if (lead.type === 'CMP') {
      const n = Number(lead.value);
      if (lead.op === '>') lo = Math.max(18, Math.floor(n) + 1);
      else if (lead.op === '>=') lo = Math.max(18, Math.ceil(n));
      else if (lead.op === '<') hi = Math.min(85, Math.ceil(n) - 1);
      else if (lead.op === '<=') hi = Math.min(85, Math.floor(n));
    }
    const agesToScan = explicitAges || Array.from({ length: Math.max(0, hi - lo + 1) }, (_, idx) => lo + idx);
    for (const ageVal of agesToScan) {
      if (ageVal < 18 || ageVal > 85) continue;
      const offset = (ageVal - 18 - B3) * INV_A3;
      const startOffset = ((offset % AGE_POOL_SIZE) + AGE_POOL_SIZE) % AGE_POOL_SIZE;
      candidateBaseIds.push(...enumerateStrideIds(startOffset + 1, AGE_POOL_SIZE, 200000));
    }
    candidateBaseIds.sort((a, b) => a - b);
  }

  for (const id of candidateBaseIds) idSet.add(id);
  // Include delta updated/inserted IDs so modified B+ Tree entries are always included cleanly
  for (const modIdStr of Object.keys(state.updates)) idSet.add(Number(modIdStr));
  for (const insRow of state.inserts) idSet.add(insRow.PERSON_ID);

  const delSet = getLabDeleteSet(state);
  const matchedIds = [];
  for (const id of idSet) {
    if (delSet.has(id)) continue;
    const row = getLabRowAt(id, state);
    if (row && evaluateLabWhere(whereAst, row)) {
      matchedIds.push(id);
    }
  }
  matchedIds.sort((a, b) => a - b);
  return { matchedIds, nodesVisited: 3 + Math.min(matchedIds.length, 40) };
}

/**
 * Slices strictly `pageSize` (default 20) rows for any browse/query result
 * without materializing huge arrays in DOM or storage.
 */
export function fetchLabPage({ mode, matchedIds = null, state, page = 1, pageSize = LAB_PAGE_SIZE, orderBy = null }) {
  const safePage = Math.max(1, Math.floor(page));
  const delSet = getLabDeleteSet(state);

  if (mode === 'FILTERED' && Array.isArray(matchedIds)) {
    const totalMatches = matchedIds.length;
    const totalPages = Math.max(1, Math.ceil(totalMatches / pageSize));
    const clampedPage = Math.min(safePage, totalPages);
    const start = (clampedPage - 1) * pageSize;

    // Only sort when requested on filtered subset
    let orderedIds = matchedIds;
    if (orderBy) {
      if (orderBy.column === 'PERSON_ID') {
        orderedIds = orderBy.dir === 'DESC' ? [...matchedIds].reverse() : matchedIds;
      } else {
        const sample = matchedIds.map(id => getLabRowAt(id, state)).filter(Boolean);
        sample.sort((a, b) => {
          const va = a[orderBy.column];
          const vb = b[orderBy.column];
          const cmp = typeof va === 'number' && typeof vb === 'number'
            ? va - vb
            : String(va).localeCompare(String(vb));
          return orderBy.dir === 'DESC' ? -cmp : cmp;
        });
        return {
          rows: sample.slice(start, start + pageSize),
          page: clampedPage,
          totalPages,
          totalMatches
        };
      }
    }

    const sliceIds = orderedIds.slice(start, start + pageSize);
    const rows = sliceIds.map(id => getLabRowAt(id, state)).filter(Boolean);
    return { rows, page: clampedPage, totalPages, totalMatches };
  }

  // Unfiltered browse across all 100,000,000+ rows (Minecraft chunk window)
  const totalMatches = getEffectiveLabRowCount(state);
  const totalPages = Math.max(1, Math.ceil(totalMatches / pageSize));
  const clampedPage = Math.min(safePage, totalPages);
  const startIdx = (clampedPage - 1) * pageSize;

  // Map virtual sequential position accounting cleanly for sparse deletes & tail inserts
  const rows = [];
  if (orderBy && orderBy.dir === 'DESC' && orderBy.column === 'PERSON_ID') {
    let curId = state.nextInsertId - 1 - startIdx;
    while (rows.length < pageSize && curId >= 1) {
      const r = getLabRowAt(curId, state);
      if (r) rows.push(r);
      curId--;
    }
  } else {
    let curId = startIdx + 1;
    // Compensate for any deletes strictly before curId
    let deletedBefore = 0;
    for (const d of delSet) {
      if (d <= curId) deletedBefore++;
    }
    curId += deletedBefore;
    let safety = 0;
    while (rows.length < pageSize && curId < state.nextInsertId && safety < pageSize + delSet.size + 5) {
      const r = getLabRowAt(curId, state);
      if (r) rows.push(r);
      curId++;
      safety++;
    }
  }

  return { rows, page: clampedPage, totalPages, totalMatches };
}

/**
 * Splits a multi-statement Doomsday SQL script by top-level semicolons while stripping
 * inline/line comments (--) and block comments (/* ... *\/) outside string literals.
 */
export function splitLabStatements(sqlScript) {
  const src = String(sqlScript || '');
  const statements = [];
  let buf = '';
  let inSingle = false;
  let inDouble = false;

  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    const next = src[i + 1];

    if (!inSingle && !inDouble) {
      if (ch === '-' && next === '-') {
        while (i < src.length && src[i] !== '\n') i++;
        buf += ' ';
        continue;
      }
      if (ch === '/' && next === '*') {
        i += 2;
        while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) i++;
        i++;
        buf += ' ';
        continue;
      }
    }

    if (ch === "'" && !inDouble) {
      if (inSingle && next === "'") {
        buf += "''";
        i++;
        continue;
      }
      inSingle = !inSingle;
      buf += ch;
      continue;
    }

    if (ch === '"' && !inSingle) {
      inDouble = !inDouble;
      buf += ch;
      continue;
    }

    if (ch === ';' && !inSingle && !inDouble) {
      const trimmed = buf.trim();
      if (trimmed) statements.push(trimmed);
      buf = '';
      continue;
    }

    buf += ch;
  }

  const tail = buf.trim();
  if (tail) statements.push(tail);
  return statements;
}

/**
 * Parses a single SQL command inside the Doomsday Lab.
 * Blocks creating/altering/dropping tables so only the fixed 100M-row PERSON table exists.
 */
export function parseLabCommand(rawSql) {
  const clean = (rawSql || '')
    .split(/\r?\n/)
    .map(l => {
      const idx = l.indexOf('--');
      return idx === -1 ? l : l.slice(0, idx);
    })
    .join(' ')
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .trim()
    .replace(/;+$/, '')
    .trim();

  if (!clean) {
    throw new Error('Empty SQL command.');
  }

  // Block creating / altering / dropping tables or inserting new rows/columns in Index Lab
  if (/^\s*(CREATE\s+TABLE|DROP\s+TABLE|ALTER\s+TABLE|TRUNCATE\s+TABLE|CREATE\s+VIEW|DROP\s+VIEW|CREATE\s+DATABASE)\b/i.test(clean)) {
    throw new Error('LAB-0001: Index Lab schema is fixed to PERSON (100,000,000 rows). Creating or altering tables/columns is disabled here.');
  }

  if (/^\s*INSERT\b/i.test(clean)) {
    throw new Error('LAB-0004: INSERT is disabled in Index Lab to keep the 100M-row dataset fixed. Use SELECT, UPDATE, DELETE, CREATE INDEX, or DROP INDEX.');
  }

  // SHOW INDEX / SHOW INDEXES [FROM person]
  const showIdxMatch = clean.match(/^SHOW\s+INDEX(?:ES)?(?:\s+(?:FROM|ON)\s+([a-zA-Z0-9_$#]+))?$/i);
  if (showIdxMatch) {
    if (showIdxMatch[1] && showIdxMatch[1].toUpperCase() !== 'PERSON') {
      throw new Error(`ORA-00942: table or view "${showIdxMatch[1].toUpperCase()}" does not exist`);
    }
    return {
      kind: 'SELECT_USER_INDEXES',
      selectCols: USER_INDEXES_COLUMNS,
      isCount: false,
      whereAst: null,
      orderBy: null,
      fetchLimit: null
    };
  }

  // DESC / DESCRIBE person
  const descMatch = clean.match(/^(?:DESC|DESCRIBE)\s+([a-zA-Z0-9_$#]+)$/i);
  if (descMatch) {
    if (descMatch[1].toUpperCase() !== 'PERSON') {
      throw new Error(`ORA-04043: object ${descMatch[1].toUpperCase()} does not exist (only PERSON exists in Index Lab)`);
    }
    return { kind: 'DESCRIBE' };
  }

  // CREATE [UNIQUE] INDEX idx ON person(col1 [, col2])
  const createIdxMatch = clean.match(/^CREATE\s+(UNIQUE\s+)?INDEX\s+([a-zA-Z_][a-zA-Z0-9_$#]*)\s+ON\s+([a-zA-Z_][a-zA-Z0-9_$#]*)\s*\(([^)]+)\)$/i);
  if (createIdxMatch) {
    if (createIdxMatch[3].toUpperCase() !== 'PERSON') {
      throw new Error(`ORA-00942: table or view does not exist (only PERSON exists in Index Lab)`);
    }
    const cols = createIdxMatch[4].split(',').map(c => validateColumnName(c.replace(/\s+(ASC|DESC)\s*$/i, '')));
    return {
      kind: 'CREATE_INDEX',
      isUnique: !!createIdxMatch[1],
      indexName: createIdxMatch[2].toUpperCase(),
      columns: cols
    };
  }

  // DROP INDEX idx
  const dropIdxMatch = clean.match(/^DROP\s+INDEX\s+([a-zA-Z_][a-zA-Z0-9_$#]*)$/i);
  if (dropIdxMatch) {
    return {
      kind: 'DROP_INDEX',
      indexName: dropIdxMatch[1].toUpperCase()
    };
  }

  // INSERT INTO person [(cols)] VALUES (...)
  const insertMatch = clean.match(/^INSERT\s+INTO\s+([a-zA-Z_][a-zA-Z0-9_$#]*)(?:\s*\(([^)]+)\))?\s+VALUES\s*\(([\s\S]+)\)$/i);
  if (insertMatch) {
    if (insertMatch[1].toUpperCase() !== 'PERSON') {
      throw new Error(`ORA-00942: table or view does not exist (only PERSON exists in Doomsday Lab)`);
    }
    const cols = insertMatch[2]
      ? insertMatch[2].split(',').map(c => validateColumnName(c))
      : LAB_TABLE_SCHEMA.columns.map(c => c.name);
    const vals = [];
    let cur = '';
    let inQ = false;
    const rawV = insertMatch[3];
    for (let i = 0; i < rawV.length; i++) {
      const ch = rawV[i];
      if (ch === "'") { inQ = !inQ; cur += ch; continue; }
      if (ch === ',' && !inQ) { vals.push(stripWrappingQuotes(cur)); cur = ''; continue; }
      cur += ch;
    }
    if (cur.trim()) vals.push(stripWrappingQuotes(cur));
    if (cols.length !== vals.length) throw new Error('ORA-00947: not enough values');
    const record = {};
    cols.forEach((c, i) => {
      record[c] = (c === 'PERSON_ID' || c === 'AGE') ? Number(vals[i]) : String(vals[i]);
    });
    return { kind: 'INSERT', record };
  }

  // UPDATE person SET ... [WHERE ...]
  const updateMatch = clean.match(/^UPDATE\s+([a-zA-Z_][a-zA-Z0-9_$#]*)\s+SET\s+([\s\S]+?)(?:\s+WHERE\s+([\s\S]+))?$/i);
  if (updateMatch) {
    if (updateMatch[1].toUpperCase() !== 'PERSON') {
      throw new Error(`ORA-00942: table or view does not exist (only PERSON exists in Doomsday Lab)`);
    }
    const assignments = {};
    const pairs = [];
    let curPair = '';
    let inQ = false;
    const rawSet = updateMatch[2];
    for (let i = 0; i < rawSet.length; i++) {
      const ch = rawSet[i];
      if (ch === "'") { inQ = !inQ; curPair += ch; continue; }
      if (ch === ',' && !inQ) { if (curPair.trim()) pairs.push(curPair.trim()); curPair = ''; continue; }
      curPair += ch;
    }
    if (curPair.trim()) pairs.push(curPair.trim());
    for (const p of pairs) {
      const eqIdx = p.indexOf('=');
      if (eqIdx === -1) throw new Error('ORA-00927: missing equal sign');
      const col = validateColumnName(p.slice(0, eqIdx));
      if (col === 'PERSON_ID') throw new Error('LAB-0002: Updating PERSON_ID is disabled in Doomsday Lab.');
      const val = stripWrappingQuotes(p.slice(eqIdx + 1));
      assignments[col] = col === 'AGE' ? Number(val) : String(val);
    }
    const whereAst = updateMatch[3] ? parseLabWhere(updateMatch[3]) : null;
    return { kind: 'UPDATE', assignments, whereAst };
  }

  // DELETE [FROM] person [WHERE ...]
  const deleteMatch = clean.match(/^DELETE\s+(?:FROM\s+)?([a-zA-Z_][a-zA-Z0-9_$#]*)(?:\s+WHERE\s+([\s\S]+))?$/i);
  if (deleteMatch) {
    if (deleteMatch[1].toUpperCase() !== 'PERSON') {
      throw new Error(`ORA-00942: table or view does not exist (only PERSON exists in Doomsday Lab)`);
    }
    const whereAst = deleteMatch[2] ? parseLabWhere(deleteMatch[2]) : null;
    return { kind: 'DELETE', whereAst };
  }

  // SELECT ... FROM person|user_indexes|all_indexes|user_ind_columns [WHERE ...] [ORDER BY ...] [FETCH FIRST n ROWS ONLY]
  const selectMatch = clean.match(/^SELECT\s+([\s\S]+?)\s+FROM\s+([a-zA-Z_][a-zA-Z0-9_$#]*)(?:\s+WHERE\s+([\s\S]+?))?(?:\s+ORDER\s+BY\s+([a-zA-Z0-9_$#]+)(?:\s+(ASC|DESC))?)?(?:\s+FETCH\s+FIRST\s+(\d+)\s+ROWS?\s+ONLY)?$/i);
  if (selectMatch) {
    const targetObj = selectMatch[2].toUpperCase();
    const isUserIdx = targetObj === 'USER_INDEXES' || targetObj === 'ALL_INDEXES';
    const isUserIndCols = targetObj === 'USER_IND_COLUMNS' || targetObj === 'ALL_IND_COLUMNS';
    if (targetObj !== 'PERSON' && !isUserIdx && !isUserIndCols) {
      throw new Error(`ORA-00942: table or view "${targetObj}" does not exist (try PERSON, USER_INDEXES, or USER_IND_COLUMNS)`);
    }
    const allowedCols = isUserIdx
      ? USER_INDEXES_COLUMNS
      : isUserIndCols
        ? USER_IND_COLUMNS_COLUMNS
        : LAB_TABLE_SCHEMA.columns.map(c => c.name);
    const rawCols = selectMatch[1].trim();
    const isCount = /^COUNT\s*\(\s*\*\s*\)$/i.test(rawCols);
    const selectCols = rawCols === '*' || isCount
      ? allowedCols
      : rawCols.split(',').map(c => validateColumnName(c, allowedCols));
    const whereAst = selectMatch[3] ? parseLabWhere(selectMatch[3], allowedCols) : null;
    const orderBy = selectMatch[4]
      ? { column: validateColumnName(selectMatch[4], allowedCols), dir: (selectMatch[5] || 'ASC').toUpperCase() }
      : null;
    const fetchLimit = selectMatch[6] ? Math.max(1, parseInt(selectMatch[6], 10)) : null;
    const kind = isUserIdx ? 'SELECT_USER_INDEXES' : isUserIndCols ? 'SELECT_USER_IND_COLUMNS' : 'SELECT';
    return { kind, selectCols, isCount, whereAst, orderBy, fetchLimit };
  }

  throw new Error('ORA-00900: Unsupported SQL in Index Lab. Try SELECT, UPDATE, DELETE, DESC person, SHOW INDEXES, USER_INDEXES, CREATE INDEX, or DROP INDEX.');
}

/**
 * Classroom walkthrough steps matching Socratica's video + B+ Tree trade-offs.
 */
export const LAB_DEMO_STEPS = [
  {
    step: 1,
    title: 'Inspect Global Population Registry',
    badge: 'BASELINE',
    sql: 'DESC person;\n-- Run next:\n-- SELECT * FROM person;',
    runSql: 'SELECT * FROM person;',
    note: 'Streams 20 archive entries per sector chunk via deterministic math; localStorage stays under a few KB.'
  },
  {
    step: 2,
    title: 'Protocol Guardrail: Schema Locked',
    badge: 'LOCKED SCHEMA',
    sql: 'CREATE TABLE rogue_node (id NUMBER);',
    runSql: 'CREATE TABLE rogue_node (id NUMBER);',
    note: 'Only the fixed PERSON archive exists in Doomsday Index Command.'
  },
  {
    step: 3,
    title: 'Pre-Index Write Speed (0 Indexes)',
    badge: 'DIRECT DELTA',
    sql: 'UPDATE person SET age = 42 WHERE person_id = 5000001;',
    runSql: 'UPDATE person SET age = 42 WHERE person_id = 5000001;',
    note: 'Baseline write with zero B+ Trees: commits 1 sparse delta node in milliseconds.'
  },
  {
    step: 4,
    title: 'Trigger Full Table Sweep (No Index)',
    badge: 'FULL TABLE SWEEP',
    sql: "SELECT * FROM person WHERE first_name = 'Ada';",
    runSql: "SELECT * FROM person WHERE first_name = 'Ada';",
    note: 'No B+ Tree active. Sweeps all 100,000,000 archive entries sequentially, elevating THREAT LEVEL.'
  },
  {
    step: 5,
    title: 'Initialize Primary B+ Tree Node',
    badge: 'INDEX #1 ONLINE',
    sql: 'CREATE INDEX person_first_name_idx ON person (first_name);',
    runSql: 'CREATE INDEX person_first_name_idx ON person (first_name);',
    note: 'Unlocks INDEX NETWORK STATUS on the right and restores THREAT LEVEL: LOW.'
  },
  {
    step: 6,
    title: 'Deploy Instant Index Seek',
    badge: 'B+ TREE SEEK',
    sql: "SELECT * FROM person WHERE first_name = 'Ada';",
    runSql: "SELECT * FROM person WHERE first_name = 'Ada';",
    note: 'Same 100M-entry lookup routes Root -> Branch -> Leaf in milliseconds.'
  },
  {
    step: 7,
    title: 'Observe Indexed Write Degradation',
    badge: 'WRITE OVERHEAD',
    sql: "UPDATE person SET first_name = 'Grace' WHERE person_id = 5000010;",
    runSql: "UPDATE person SET first_name = 'Grace' WHERE person_id = 5000010;",
    note: 'Write is noticeably slower than Brief 03: B+ Tree leaf keys must rebalance on UPDATE/DELETE.'
  },
  {
    step: 8,
    title: 'Expand Network + Creation Precedence',
    badge: 'MULTI-INDEX',
    sql: 'CREATE INDEX person_age_idx ON person (age);',
    runSql: 'CREATE INDEX person_age_idx ON person (age);',
    note: 'Brings B+ Tree #2 online. Writes get slower, while #1 retains first-check precedence.'
  },
  {
    step: 9,
    title: 'Verify Multi-Index Precedence',
    badge: 'PRECEDENCE #1 -> #2',
    sql: "SELECT * FROM person WHERE first_name = 'Ada' AND age = 30;",
    runSql: "SELECT * FROM person WHERE first_name = 'Ada' AND age = 30;",
    note: 'Checks B+ Tree #1 first by creation order before #2. Try DELETE FROM person WHERE person_id = 5000011; next.'
  }
];
