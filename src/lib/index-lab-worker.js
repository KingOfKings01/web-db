import {
  LAB_TABLE_SCHEMA,
  VIRTUAL_ROW_COUNT,
  LAB_PAGE_SIZE,
  splitLabStatements,
  parseLabCommand,
  chooseIndexPlan,
  resolveIndexedRowIds,
  evaluateLabWhere,
  getLabRowAt,
  getLabDeleteSet,
  fetchLabPage,
  buildDummyBPlusTree
} from './index-lab-engine.js';

const cancelledJobs = new Set();

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function projectRow(row, selectCols) {
  const out = {};
  for (const col of selectCols) {
    out[col] = row[col];
  }
  if (row._modified) out._modified = true;
  return out;
}

/**
 * Performs an asynchronous chunked sequential full-table scan across 100,000,000 rows
 * using the Minecraft deterministic seed generator + sparse delta nodes.
 */
async function runFullTableScan({ jobId, whereAst, state, targetDurationMs, phaseLabel = 'FULL TABLE SWEEP' }) {
  const startTime = performance.now();
  const totalRows = VIRTUAL_ROW_COUNT;
  const matchedIds = [];
  const delSet = getLabDeleteSet(state);

  const tickIntervalMs = 80;
  const totalTicks = Math.max(1, Math.round(targetDurationMs / tickIntervalMs));
  const virtualChunkPerTick = Math.ceil(totalRows / totalTicks);
  const sampleEvalPerTick = 8000;

  for (let tick = 0; tick < totalTicks; tick++) {
    if (cancelledJobs.has(jobId)) {
      throw new Error('LAB-ABORT: Scan cancelled by operator.');
    }

    const rangeStart = tick * virtualChunkPerTick + 1;
    const rangeEnd = Math.min(totalRows, (tick + 1) * virtualChunkPerTick);
    const stride = Math.max(1, Math.floor((rangeEnd - rangeStart + 1) / sampleEvalPerTick));

    for (let id = rangeStart; id <= rangeEnd; id += stride) {
      if (delSet.has(id)) continue;
      const row = getLabRowAt(id, state);
      if (row && (!whereAst || evaluateLabWhere(whereAst, row))) {
        matchedIds.push(id);
      }
    }

    const elapsedMs = performance.now() - startTime;
    const pct = Math.min(99, Math.round((rangeEnd / totalRows) * 100));

    self.postMessage({
      type: 'PROGRESS',
      jobId,
      phase: phaseLabel,
      rowsScanned: rangeEnd,
      totalRows,
      blocksRead: Math.ceil(rangeEnd / 128),
      elapsedMs: Math.round(elapsedMs),
      pct
    });

    if (targetDurationMs > 0) {
      await sleep(tickIntervalMs);
    }
  }

  if (cancelledJobs.has(jobId)) {
    throw new Error('LAB-ABORT: Scan cancelled by operator.');
  }

  let finalMatchedIds = matchedIds;
  if (whereAst) {
    const exactSet = new Set(matchedIds);
    for (const insRow of state.inserts) {
      if (!delSet.has(insRow.PERSON_ID) && evaluateLabWhere(whereAst, insRow)) {
        exactSet.add(insRow.PERSON_ID);
      }
    }
    for (const modIdStr of Object.keys(state.updates)) {
      const modId = Number(modIdStr);
      const r = getLabRowAt(modId, state);
      if (r && evaluateLabWhere(whereAst, r)) {
        exactSet.add(modId);
      } else {
        exactSet.delete(modId);
      }
    }
    const directPlan = chooseIndexPlan(whereAst, [
      { name: '__FULL_RECONCILE__', columns: ['FIRST_NAME', 'LAST_NAME'] },
      { name: '__AGE__', columns: ['AGE'] },
      { name: '__ID__', columns: ['PERSON_ID'] },
      { name: '__LN__', columns: ['LAST_NAME'] }
    ]);
    if (directPlan.matchedIndex) {
      const exactRes = resolveIndexedRowIds(directPlan, whereAst, state);
      finalMatchedIds = exactRes.matchedIds;
    } else {
      finalMatchedIds = Array.from(exactSet).sort((a, b) => a - b);
    }
  }

  return finalMatchedIds;
}

async function maintainBPlusTrees({ jobId, indexes, operationLabel, perIndexDelayMs = 1150 }) {
  const log = [];
  for (let i = 0; i < indexes.length; i++) {
    if (cancelledJobs.has(jobId)) {
      throw new Error('LAB-ABORT: Write operation cancelled.');
    }
    const idx = indexes[i];
    self.postMessage({
      type: 'PROGRESS',
      jobId,
      phase: `REBALANCING B+ TREE #${i + 1}: ${idx.name}`,
      rowsScanned: i + 1,
      totalRows: indexes.length,
      blocksRead: (i + 1) * 14,
      elapsedMs: Math.round((i + 1) * perIndexDelayMs),
      pct: Math.round(((i + 1) / indexes.length) * 100)
    });
    if (perIndexDelayMs > 0) {
      await sleep(perIndexDelayMs);
    }
    log.push(`Updated B+ Tree #${i + 1} (${idx.name} on ${idx.columns.join(', ')}) [${operationLabel}]`);
  }
  return log;
}

async function executeOneLabStatement({ jobId, stmtSql, state, demoScanSeconds }) {
  const t0 = performance.now();
  const cmd = parseLabCommand(stmtSql);

  if (cmd.kind === 'SELECT_USER_INDEXES' || cmd.kind === 'SELECT_USER_IND_COLUMNS') {
    let metaRows = cmd.kind === 'SELECT_USER_INDEXES'
      ? state.indexes.map((idx, i) => ({
          PRECEDENCE: idx.createdOrder || i + 1,
          INDEX_NAME: idx.name,
          TABLE_NAME: 'PERSON',
          COLUMNS: idx.columns.join(', '),
          UNIQUENESS: idx.isUnique ? 'UNIQUE' : 'NONUNIQUE',
          STATUS: 'VALID'
        }))
      : state.indexes.flatMap(idx =>
          idx.columns.map((col, pos) => ({
            INDEX_NAME: idx.name,
            TABLE_NAME: 'PERSON',
            COLUMN_NAME: col,
            COLUMN_POSITION: pos + 1
          }))
        );

    if (cmd.whereAst) {
      metaRows = metaRows.filter(r => evaluateLabWhere(cmd.whereAst, r));
    }
    if (cmd.orderBy) {
      const { column, dir } = cmd.orderBy;
      const sign = dir === 'DESC' ? -1 : 1;
      metaRows.sort((a, b) => {
        const va = a[column];
        const vb = b[column];
        if (typeof va === 'number' && typeof vb === 'number') return (va - vb) * sign;
        return String(va).localeCompare(String(vb)) * sign;
      });
    }
    if (cmd.fetchLimit) {
      metaRows = metaRows.slice(0, cmd.fetchLimit);
    }

    if (cmd.isCount) {
      return {
        result: {
          kind: 'SELECT',
          command: stmtSql,
          mode: 'COUNT',
          columns: ['COUNT(*)'],
          rows: [{ 'COUNT(*)': metaRows.length }],
          page: 1,
          totalPages: 1,
          totalMatches: 1,
          matchedIds: null,
          accessType: 'INDEX DICTIONARY LOOKUP',
          rowsExamined: state.indexes.length,
          precedenceTrace: [],
          activeIndexName: null,
          elapsedMs: Number((performance.now() - t0).toFixed(2))
        },
        nextState: state
      };
    }

    return {
      result: {
        kind: 'SELECT',
        command: stmtSql,
        mode: 'METADATA',
        columns: cmd.selectCols,
        rows: metaRows.map(r => projectRow(r, cmd.selectCols)),
        page: 1,
        totalPages: 1,
        totalMatches: metaRows.length,
        matchedIds: null,
        accessType: 'INDEX DICTIONARY LOOKUP',
        rowsExamined: state.indexes.length,
        precedenceTrace: [],
        activeIndexName: null,
        elapsedMs: Number((performance.now() - t0).toFixed(2))
      },
      nextState: state
    };
  }

  if (cmd.kind === 'DESCRIBE') {
    return {
      result: {
        kind: 'DESCRIBE',
        command: stmtSql,
        columns: ['Name', 'Null?', 'Type'],
        rows: LAB_TABLE_SCHEMA.columns.map(c => ({
          Name: c.name,
          'Null?': c.nullable ? '' : 'NOT NULL',
          Type: c.type
        })),
        accessType: 'METADATA DICTIONARY',
        rowsExamined: 4,
        elapsedMs: Number((performance.now() - t0).toFixed(2)),
        precedenceTrace: [],
        activeIndexName: null
      },
      nextState: state
    };
  }

  if (cmd.kind === 'CREATE_INDEX') {
    if (state.indexes.some(idx => idx.name === cmd.indexName)) {
      throw new Error('ORA-00955: name is already used by an existing index');
    }
    const colSig = cmd.columns.join(',');
    if (state.indexes.some(idx => idx.columns.join(',') === colSig)) {
      throw new Error('ORA-01408: such column list already indexed');
    }

    const buildSteps = 10;
    const stepDelay = demoScanSeconds > 0 ? 120 : 0;
    for (let s = 1; s <= buildSteps; s++) {
      if (cancelledJobs.has(jobId)) throw new Error('LAB-ABORT: CREATE INDEX cancelled.');
      self.postMessage({
        type: 'PROGRESS',
        jobId,
        phase: `INITIALIZING B+ TREE ${cmd.indexName} (${cmd.columns.join(', ')})`,
        rowsScanned: Math.round((VIRTUAL_ROW_COUNT / buildSteps) * s),
        totalRows: VIRTUAL_ROW_COUNT,
        blocksRead: s * 5120,
        elapsedMs: Math.round(performance.now() - t0),
        pct: Math.round((s / buildSteps) * 100)
      });
      if (stepDelay > 0) await sleep(stepDelay);
    }

    const createdOrder = state.indexes.length + 1;
    const newIndex = {
      name: cmd.indexName,
      tableName: 'PERSON',
      columns: cmd.columns,
      isUnique: cmd.isUnique,
      createdOrder,
      createdAt: new Date().toLocaleTimeString(),
      treeSummary: buildDummyBPlusTree(cmd.columns, state, createdOrder)
    };
    const nextState = { ...state, indexes: [...state.indexes, newIndex] };
    return {
      result: {
        kind: 'DDL',
        command: stmtSql,
        opKind: 'CREATE_INDEX',
        message: `Index ${cmd.indexName} online (#${createdOrder} in precedence stack).`,
        accessType: `B+ TREE INITIALIZED (#${createdOrder})`,
        rowsExamined: VIRTUAL_ROW_COUNT,
        elapsedMs: Number((performance.now() - t0).toFixed(2)),
        precedenceTrace: [],
        activeIndexName: cmd.indexName
      },
      nextState
    };
  }

  if (cmd.kind === 'DROP_INDEX') {
    const exists = state.indexes.some(idx => idx.name === cmd.indexName);
    if (!exists) {
      throw new Error(`ORA-01418: specified index "${cmd.indexName}" does not exist`);
    }
    const remaining = state.indexes
      .filter(idx => idx.name !== cmd.indexName)
      .map((idx, i) => ({
        ...idx,
        createdOrder: i + 1,
        treeSummary: buildDummyBPlusTree(idx.columns, state, i + 1)
      }));
    const nextState = { ...state, indexes: remaining };
    return {
      result: {
        kind: 'DDL',
        command: stmtSql,
        opKind: 'DROP_INDEX',
        message: `Index ${cmd.indexName} dropped. Remaining active indexes: ${remaining.length}.`,
        accessType: 'INDEX NETWORK DROP',
        rowsExamined: 0,
        elapsedMs: Number((performance.now() - t0).toFixed(2)),
        precedenceTrace: [],
        activeIndexName: null
      },
      nextState
    };
  }

  if (cmd.kind === 'INSERT') {
    const rec = { ...cmd.record };
    const id = Number.isInteger(rec.PERSON_ID) && rec.PERSON_ID > 0 ? rec.PERSON_ID : state.nextInsertId;
    if (getLabRowAt(id, state)) {
      throw new Error(`ORA-00001: row with PERSON_ID=${id} already exists`);
    }
    const newRow = {
      PERSON_ID: id,
      FIRST_NAME: rec.FIRST_NAME || 'Unknown',
      LAST_NAME: rec.LAST_NAME || 'User',
      AGE: Number.isFinite(rec.AGE) ? rec.AGE : 25
    };
    let maintenanceLog = [];
    if (state.indexes.length > 0) {
      maintenanceLog = await maintainBPlusTrees({
        jobId,
        indexes: state.indexes,
        operationLabel: 'INSERT LEAF KEY',
        perIndexDelayMs: demoScanSeconds > 0 ? 1100 : 0
      });
    }
    const nextState = {
      ...state,
      nextInsertId: Math.max(state.nextInsertId, id + 1),
      inserts: [...state.inserts, newRow]
    };
    nextState.indexes = nextState.indexes.map(idx => ({
      ...idx,
      treeSummary: buildDummyBPlusTree(idx.columns, nextState, idx.createdOrder)
    }));
    return {
      result: {
        kind: 'DML',
        command: stmtSql,
        opKind: 'INSERT',
        rowsAffected: 1,
        rowsExamined: 1,
        message: `1 row inserted (PERSON_ID=${id}).${state.indexes.length > 0 ? ` Maintained ${state.indexes.length} B+ Tree(s).` : ''}`,
        accessType: state.indexes.length > 0 ? `HEAP INSERT + ${state.indexes.length} B+ TREE REBALANCE(S)` : 'DIRECT DELTA INSERT (0 INDEXES)',
        maintenanceLog,
        indexedAtWriteTime: state.indexes.length > 0,
        elapsedMs: Math.max(1, Math.round(performance.now() - t0)),
        precedenceTrace: [],
        activeIndexName: state.indexes[0]?.name || null
      },
      nextState
    };
  }

  if (cmd.kind === 'UPDATE' || cmd.kind === 'DELETE') {
    const isUpdate = cmd.kind === 'UPDATE';
    if (!cmd.whereAst) {
      throw new Error(`LAB-0003: Always include a WHERE clause on 100M-row ${cmd.kind} (e.g. WHERE person_id = 5000001).`);
    }

    const directIdMatch = cmd.whereAst.type === 'CMP' && cmd.whereAst.column === 'PERSON_ID' && cmd.whereAst.op === '=';
    let targetIds = [];
    let lookupNote = '';
    let precedenceTrace = [];
    let rowsExamined = 1;

    if (directIdMatch) {
      const targetId = Number(cmd.whereAst.value);
      const row = getLabRowAt(targetId, state);
      if (row && evaluateLabWhere(cmd.whereAst, row)) {
        targetIds = [targetId];
      }
      lookupNote = 'Direct RowID Heap Seek';
    } else {
      const plan = chooseIndexPlan(cmd.whereAst, state.indexes);
      precedenceTrace = plan.precedenceTrace;
      if (plan.matchedIndex) {
        const idxRes = resolveIndexedRowIds(plan, cmd.whereAst, state);
        targetIds = idxRes.matchedIds;
        rowsExamined = targetIds.length + idxRes.nodesVisited;
        lookupNote = `${plan.accessType} (${plan.matchedIndex.name})`;
      } else {
        const scanMs = Math.min(120000, Math.max(0, demoScanSeconds * 1000));
        targetIds = await runFullTableScan({
          jobId,
          whereAst: cmd.whereAst,
          state,
          targetDurationMs: scanMs,
          phaseLabel: `${cmd.kind} FULL TABLE SWEEP`
        });
        rowsExamined = VIRTUAL_ROW_COUNT;
        lookupNote = 'FULL TABLE SWEEP';
      }
    }

    const nextUpdates = { ...state.updates };
    const delSet = new Set(state.deletes);
    let nextInserts = [...state.inserts];

    if (isUpdate) {
      for (const id of targetIds) {
        if (id <= VIRTUAL_ROW_COUNT) {
          nextUpdates[id] = { ...(nextUpdates[id] || {}), ...cmd.assignments };
        } else {
          nextInserts = nextInserts.map(r => r.PERSON_ID === id ? { ...r, ...cmd.assignments } : r);
        }
      }
    } else {
      for (const id of targetIds) {
        delSet.add(id);
        delete nextUpdates[id];
      }
      nextInserts = nextInserts.filter(r => !delSet.has(r.PERSON_ID));
    }

    let maintenanceLog = [];
    if (state.indexes.length > 0 && targetIds.length > 0) {
      maintenanceLog = await maintainBPlusTrees({
        jobId,
        indexes: state.indexes,
        operationLabel: isUpdate ? 'DELETE OLD KEY + INSERT NEW KEY' : 'REMOVE LEAF ENTRY + REBALANCE',
        perIndexDelayMs: demoScanSeconds > 0 ? 1200 : 0
      });
    }

    const nextState = {
      ...state,
      updates: nextUpdates,
      deletes: Array.from(delSet),
      inserts: nextInserts
    };
    nextState.indexes = nextState.indexes.map(idx => ({
      ...idx,
      treeSummary: buildDummyBPlusTree(idx.columns, nextState, idx.createdOrder)
    }));

    const idxCount = nextState.indexes.length;
    const accessLabel = idxCount > 0
      ? `${lookupNote} + ${idxCount} B+ TREE REBALANCE(S)`
      : `${lookupNote} (0 INDEXES)`;

    return {
      result: {
        kind: 'DML',
        command: stmtSql,
        opKind: cmd.kind,
        rowsAffected: targetIds.length,
        rowsExamined,
        message: `${targetIds.length} row${targetIds.length === 1 ? '' : 's'} ${isUpdate ? 'updated' : 'deleted'}.${idxCount > 0 ? ` Maintained ${idxCount} B+ Tree(s) -> slower write vs pre-index!` : ''}`,
        accessType: accessLabel,
        maintenanceLog,
        indexedAtWriteTime: idxCount > 0,
        elapsedMs: Math.max(1, Math.round(performance.now() - t0)),
        precedenceTrace,
        activeIndexName: idxCount > 0 ? nextState.indexes[0].name : null
      },
      nextState
    };
  }

  // SELECT
  const plan = chooseIndexPlan(cmd.whereAst, state.indexes);
  let mode = 'BROWSE';
  let matchedIds = null;
  let scanType = 'MINECRAFT CHUNK WINDOW (20 ENTRIES)';
  let rowsExamined = LAB_PAGE_SIZE;

  if (!cmd.whereAst) {
    if (cmd.isCount) {
      const total = VIRTUAL_ROW_COUNT + state.inserts.length - state.deletes.length;
      return {
        result: {
          kind: 'SELECT',
          command: stmtSql,
          mode: 'COUNT',
          columns: ['COUNT(*)'],
          rows: [{ 'COUNT(*)': total }],
          page: 1,
          totalPages: 1,
          totalMatches: 1,
          matchedIds: null,
          accessType: 'REGISTRY METADATA COUNT',
          rowsExamined: 0,
          precedenceTrace: plan.precedenceTrace,
          activeIndexName: null,
          elapsedMs: Number((performance.now() - t0).toFixed(2))
        },
        nextState: state
      };
    }
    mode = 'BROWSE';
  } else if (plan.matchedIndex) {
    mode = 'FILTERED';
    const idxRes = resolveIndexedRowIds(plan, cmd.whereAst, state);
    matchedIds = cmd.fetchLimit ? idxRes.matchedIds.slice(0, cmd.fetchLimit) : idxRes.matchedIds;
    scanType = `${plan.accessType} (${plan.matchedIndex.name})`;
    rowsExamined = matchedIds.length + idxRes.nodesVisited;
  } else {
    mode = 'FILTERED';
    const scanMs = Math.min(120000, Math.max(0, demoScanSeconds * 1000));
    const fullMatched = await runFullTableScan({
      jobId,
      whereAst: cmd.whereAst,
      state,
      targetDurationMs: scanMs,
      phaseLabel: 'FULL TABLE SWEEP'
    });
    matchedIds = cmd.fetchLimit ? fullMatched.slice(0, cmd.fetchLimit) : fullMatched;
    scanType = 'FULL TABLE SWEEP';
    rowsExamined = VIRTUAL_ROW_COUNT;
  }

  if (cmd.isCount && mode === 'FILTERED') {
    const total = matchedIds.length;
    return {
      result: {
        kind: 'SELECT',
        command: stmtSql,
        mode: 'COUNT',
        columns: ['COUNT(*)'],
        rows: [{ 'COUNT(*)': total }],
        page: 1,
        totalPages: 1,
        totalMatches: 1,
        matchedIds: null,
        accessType: scanType,
        rowsExamined,
        precedenceTrace: plan.precedenceTrace,
        activeIndexName: plan.matchedIndex?.name || null,
        usedIndex: !!plan.matchedIndex,
        elapsedMs: Number((performance.now() - t0).toFixed(2))
      },
      nextState: state
    };
  }

  const pageData = fetchLabPage({
    mode,
    matchedIds,
    state,
    page: 1,
    pageSize: cmd.fetchLimit ? Math.min(LAB_PAGE_SIZE, cmd.fetchLimit) : LAB_PAGE_SIZE,
    orderBy: cmd.orderBy
  });

  return {
    result: {
      kind: 'SELECT',
      command: stmtSql,
      mode,
      columns: cmd.selectCols,
      rows: pageData.rows.map(r => projectRow(r, cmd.selectCols)),
      page: pageData.page,
      totalPages: pageData.totalPages,
      totalMatches: pageData.totalMatches,
      matchedIds,
      orderBy: cmd.orderBy,
      selectCols: cmd.selectCols,
      accessType: scanType,
      rowsExamined,
      precedenceTrace: plan.precedenceTrace,
      activeIndexName: plan.matchedIndex?.name || null,
      usedIndex: !!plan.matchedIndex,
      elapsedMs: Number((performance.now() - t0).toFixed(2))
    },
    nextState: state
  };
}

self.onmessage = async (event) => {
  const msg = event.data;
  if (!msg) return;

  if (msg.type === 'ABORT') {
    cancelledJobs.add(msg.jobId);
    return;
  }

  if (msg.type === 'FETCH_PAGE') {
    const { jobId, mode, matchedIds, state, page, pageSize = LAB_PAGE_SIZE, orderBy = null, selectCols = null } = msg;
    try {
      const t0 = performance.now();
      const pageData = fetchLabPage({ mode, matchedIds, state, page, pageSize, orderBy });
      const rows = selectCols
        ? pageData.rows.map(r => projectRow(r, selectCols))
        : pageData.rows;
      self.postMessage({
        type: 'PAGE_RESULT',
        jobId,
        rows,
        page: pageData.page,
        totalPages: pageData.totalPages,
        totalMatches: pageData.totalMatches,
        elapsedMs: Number((performance.now() - t0).toFixed(2))
      });
    } catch (err) {
      self.postMessage({ type: 'ERROR', jobId, message: err.message });
    }
    return;
  }

  if (msg.type === 'RUN_SQL') {
    const { jobId, sql, state, demoScanSeconds = 45 } = msg;
    try {
      const stmts = splitLabStatements(sql);
      if (stmts.length === 0) {
        throw new Error('Empty SQL script. Enter a query to deploy.');
      }

      let curState = state;
      const results = [];
      for (const stmtSql of stmts) {
        if (cancelledJobs.has(jobId)) {
          throw new Error('LAB-ABORT: Operation cancelled by operator.');
        }
        const { result, nextState } = await executeOneLabStatement({
          jobId,
          stmtSql,
          state: curState,
          demoScanSeconds
        });
        curState = nextState;
        results.push(result);
      }

      const last = results[results.length - 1];
      self.postMessage({
        type: 'RESULT',
        jobId,
        ...last,
        results,
        state: curState
      });
    } catch (err) {
      self.postMessage({
        type: 'ERROR',
        jobId,
        message: err?.message || String(err),
        aborted: String(err?.message || '').startsWith('LAB-ABORT')
      });
    } finally {
      cancelledJobs.delete(jobId);
    }
  }
};
