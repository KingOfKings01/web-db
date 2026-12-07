<script>
  import { onMount, onDestroy } from "svelte";
  import SqlEditor from "./SqlEditor.svelte";
  import BTreeDiagram from "./BTreeDiagram.svelte";
  import {
    LAB_TABLE_SCHEMA,
    USER_INDEXES_COLUMNS,
    USER_IND_COLUMNS_COLUMNS,
    VIRTUAL_ROW_COUNT,
    LAB_PAGE_SIZE,
    createInitialLabState,
    loadLabState,
    saveLabState,
    getLabStorageBytes,
    getEffectiveLabRowCount,
    fetchLabPage,
  } from "../lib/index-lab-engine.js";

  export let theme = 'theme-light';
  export let onToggleTheme = () => {};
  export let onExitLab = () => {};

  let labState = loadLabState();
  let demoScanSeconds = 45;
  let sqlInput = `-- 100M-Row Indexing Lab (Socratica PERSON Schema)\n-- Import script.sql or run queries below:\nSELECT * FROM person WHERE first_name = 'Rohan';`;

  let worker = null;
  let jobCounter = 0;
  let currentJobId = null;
  let isRunning = false;
  let progress = null;

  let lastResult = null;
  let allResults = [];
  let lastError = "";
  let inspectedIndexName = null;

  // Regular Studio 3-Pane Frame State
  let isLeftCollapsed = false;
  let isRightCollapsed = false;
  let isOutputCollapsed = false;
  let leftSidebarWidth = 340;
  let rightSidebarWidth = 320;
  let isBTreeExpanded = false;
  let editorHeight = null;
  let appBodyEl;
  let mainWorkspaceEl;
  let isResizing = false;
  let resizingSidebar = null;
  let fileInputEl;

  let statusLabel = 'Ready';
  const LAB_HISTORY_SESSION_KEY = 'ORACLE_WEB_DB_INDEX_LAB_HISTORY_V1';
  let lastSubmittedSql = '';

  function loadLabHistory() {
    try {
      if (typeof sessionStorage === 'undefined') return [];
      const raw = sessionStorage.getItem(LAB_HISTORY_SESSION_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function saveLabHistory(items) {
    try {
      if (typeof sessionStorage === 'undefined') return;
      if (!items || items.length === 0) {
        sessionStorage.removeItem(LAB_HISTORY_SESSION_KEY);
      } else {
        sessionStorage.setItem(LAB_HISTORY_SESSION_KEY, JSON.stringify(items));
      }
    } catch (_) {}
  }

  function recordLabHistory(sqlText, hasError, status) {
    const cleanSql = String(sqlText || '').trim();
    if (!cleanSql) return;
    const item = {
      id: Date.now() + Math.random().toString(36).slice(2, 6),
      sql: cleanSql,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      hasError: !!hasError,
      status
    };
    const deduped = labHistory.filter(h => h.sql !== cleanSql);
    labHistory = [item, ...deduped].slice(0, 25);
    saveLabHistory(labHistory);
  }

  function clearLabHistory() {
    labHistory = [];
    saveLabHistory([]);
  }

  let labHistory = loadLabHistory();
  let browsePage = 1;
  let jumpRowIdInput = "5000001";
  let outputPageInput = "1";
  let browseData = {
    rows: [],
    page: 1,
    totalPages: 1,
    totalMatches: VIRTUAL_ROW_COUNT,
  };

  $: storageBytes = getLabStorageBytes(labState);
  $: effectiveRows = getEffectiveLabRowCount(labState);
  $: deltaCount = Object.keys(labState.updates).length + labState.deletes.length + labState.inserts.length;

  $: activeIndexObj =
    labState.indexes.find((i) => i.name === inspectedIndexName) ||
    labState.indexes.find((i) => i.name === lastResult?.activeIndexName) ||
    labState.indexes[0] ||
    null;

  function refreshBrowseChunk(pageNum = browsePage) {
    const res = fetchLabPage({
      mode: "BROWSE",
      state: labState,
      page: pageNum,
      pageSize: LAB_PAGE_SIZE,
    });
    browseData = res;
    browsePage = res.page;
  }

  function initWorker() {
    if (worker) worker.terminate();
    worker = new Worker(
      new URL("../lib/index-lab-worker.js", import.meta.url),
      { type: "module" },
    );

    worker.onerror = (err) => {
      isRunning = false;
      progress = null;
      statusLabel = 'Worker Error';
      lastError = `Execution fault: ${err?.message || 'Worker crashed'}`;
    };

    worker.onmessage = (event) => {
      const msg = event.data;
      if (!msg || msg.jobId !== currentJobId) return;

      if (msg.type === "PROGRESS") {
        progress = msg;
        return;
      }

      if (msg.type === "PAGE_RESULT") {
        isRunning = false;
        if (lastResult && lastResult.kind === "SELECT") {
          lastResult = {
            ...lastResult,
            rows: msg.rows,
            page: msg.page,
            totalPages: msg.totalPages,
            totalMatches: msg.totalMatches,
          };
          outputPageInput = String(msg.page || 1);
        }
        return;
      }

      if (msg.type === "ERROR") {
        isRunning = false;
        progress = null;
        lastError = msg.message || "Execution failed.";
        statusLabel = msg.aborted ? 'Cancelled' : 'Oracle Error';
        if (!msg.aborted) {
          recordLabHistory(lastSubmittedSql, true, 'Error');
        }
        return;
      }

      if (msg.type === "RESULT") {
        isRunning = false;
        progress = null;
        lastError = "";

        if (msg.state) {
          labState = msg.state;
          saveLabState(labState);
        }

        lastResult = msg;
        allResults = Array.isArray(msg.results) ? msg.results : [msg];
        outputPageInput = String(msg.page || 1);
        isOutputCollapsed = false;
        statusLabel = `Completed (${formatDuration(msg.elapsedMs)})`;

        recordLabHistory(lastSubmittedSql || lastResult?.command || sqlInput, false, statusLabel);

        if (msg.activeIndexName) {
          inspectedIndexName = msg.activeIndexName;
        }

        refreshBrowseChunk(browsePage);
      }
    };
  }

  onMount(() => {
    initWorker();
    refreshBrowseChunk(1);

    function handleResizeCleanup() {
      stopSplitterResize();
      stopSidebarResize();
    }
    window.addEventListener("mouseup", handleResizeCleanup);
    window.addEventListener("pointerup", handleResizeCleanup);
    window.addEventListener("blur", handleResizeCleanup);

    return () => {
      window.removeEventListener("mouseup", handleResizeCleanup);
      window.removeEventListener("pointerup", handleResizeCleanup);
      window.removeEventListener("blur", handleResizeCleanup);
    };
  });

  onDestroy(() => {
    if (worker) {
      worker.terminate();
      worker = null;
    }
  });

  function runSql(customSql = null) {
    const query = (customSql ?? sqlInput).trim();
    if (!query || isRunning) return;
    if (customSql !== null) sqlInput = customSql;
    lastSubmittedSql = query;

    lastError = '';
    statusLabel = 'Executing...';
    isOutputCollapsed = false;
    progress = { phase: 'Running query...', rowsScanned: 0, totalRows: VIRTUAL_ROW_COUNT, blocksRead: 0, elapsedMs: 0, pct: 0 };
    isRunning = true;
    jobCounter += 1;
    currentJobId = jobCounter;

    worker.postMessage({
      type: "RUN_SQL",
      jobId: currentJobId,
      sql: query,
      state: JSON.parse(JSON.stringify(labState)),
      demoScanSeconds,
    });
  }

  function abortCurrentJob() {
    if (!isRunning || currentJobId === null) return;
    worker.postMessage({ type: "ABORT", jobId: currentJobId });
  }

  function loadOutputPage(targetPage) {
    if (!lastResult || lastResult.kind !== "SELECT" || isRunning) return;
    const parsed = Number.parseInt(targetPage, 10);
    if (!Number.isFinite(parsed)) return;
    const clamped = Math.max(
      1,
      Math.min(lastResult.totalPages || 1, parsed),
    );
    outputPageInput = String(clamped);
    jobCounter += 1;
    currentJobId = jobCounter;
    isRunning = true;
    worker.postMessage({
      type: "FETCH_PAGE",
      jobId: currentJobId,
      mode: lastResult.mode,
      matchedIds: lastResult.matchedIds,
      state: JSON.parse(JSON.stringify(labState)),
      page: clamped,
      pageSize: LAB_PAGE_SIZE,
      orderBy: lastResult.orderBy,
      selectCols: lastResult.selectCols,
    });
  }

  function jumpToOutputPage() {
    loadOutputPage(outputPageInput);
  }

  function jumpToRowId() {
    const targetId = parseInt(jumpRowIdInput, 10);
    if (!Number.isFinite(targetId) || targetId < 1) return;
    const clamped = Math.min(labState.nextInsertId - 1, targetId);
    const targetPage = Math.max(1, Math.ceil(clamped / LAB_PAGE_SIZE));
    refreshBrowseChunk(targetPage);
  }

  function handleImportFile(event) {
    const file = event.target?.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        sqlInput = reader.result;
      }
      if (fileInputEl) fileInputEl.value = "";
    };
    reader.readAsText(file);
  }

  function resetLab() {
    if (isRunning) abortCurrentJob();
    labState = createInitialLabState();
    saveLabState(labState);
    clearLabHistory();
    lastResult = null;
    allResults = [];
    lastError = "";
    inspectedIndexName = null;
    statusLabel = 'Ready';
    refreshBrowseChunk(1);
  }

  function handleEditorKeydown(e) {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
      e.preventDefault();
      runSql();
    }
  }

  function startSplitterResize(e) {
    if (e.button !== 0) return;
    e.preventDefault();
    isResizing = true;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch (_) {}
  }

  function onSplitterMove(e) {
    if (!isResizing || !mainWorkspaceEl || e.buttons === 0) return;
    const rect = mainWorkspaceEl.getBoundingClientRect();
    const minTop = 120;
    const maxTop = Math.max(minTop, rect.height - 140);
    editorHeight = Math.min(maxTop, Math.max(minTop, e.clientY - rect.top));
  }

  function stopSplitterResize(e) {
    if (!isResizing) return;
    try {
      if (e?.currentTarget?.hasPointerCapture?.(e.pointerId))
        e.currentTarget.releasePointerCapture(e.pointerId);
    } catch (_) {}
    isResizing = false;
  }

  function startSidebarResize(e, side) {
    if (e.button !== 0) return;
    e.preventDefault();
    resizingSidebar = side;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch (_) {}
  }

  function onSidebarResize(e) {
    if (!resizingSidebar || !appBodyEl || e.buttons === 0) return;
    const rect = appBodyEl.getBoundingClientRect();
    if (resizingSidebar === "left") {
      const maxW = Math.max(200, rect.width - rightSidebarWidth - 360);
      leftSidebarWidth = Math.min(maxW, Math.max(200, e.clientX - rect.left));
    } else {
      const maxW = Math.max(220, rect.width - leftSidebarWidth - 360);
      rightSidebarWidth = Math.min(maxW, Math.max(220, rect.right - e.clientX));
    }
  }

  function stopSidebarResize(e) {
    if (!resizingSidebar) return;
    try {
      if (e?.currentTarget?.hasPointerCapture?.(e.pointerId))
        e.currentTarget.releasePointerCapture(e.pointerId);
    } catch (_) {}
    resizingSidebar = null;
  }

  function formatDuration(ms) {
    if (ms === null || ms === undefined) return "—";
    if (ms >= 1000) return `${(ms / 1000).toFixed(2)} s`;
    return `${ms} ms`;
  }

  function formatInt(n) {
    return Number(n || 0).toLocaleString();
  }
</script>

<div class="app-container index-lab-shell {theme}">
  <!-- HEADER BAR (Matches Regular Studio Header with Subtle Teal Lab Accent) -->
  <header class="app-header lab-header-tint">
    <div class="brand">
      <div class="brand-badge lab-brand-badge">INDEX LAB</div>
      <div class="brand-text">
        <h1>SQL Index Sandbox</h1>
      </div>
      <span class="lab-scale-pill">PERSON • {formatInt(effectiveRows)} rows • {(storageBytes / 1024).toFixed(2)} KB</span>
    </div>

    <div class="header-actions">
      <label class="lab-scan-select" title="Full scan wait duration cap">
        <span>Scan Time:</span>
        <select bind:value={demoScanSeconds} disabled={isRunning}>
          <option value={15}>15s</option>
          <option value={45}>45s</option>
          <option value={90}>90s</option>
        </select>
      </label>

      <button class="btn btn-secondary" on:click={resetLab} title="Clear indexes and modified rows">
        Reset Lab
      </button>

      <button class="btn btn-icon" on:click={onToggleTheme} title="Toggle Light / Dark mode">
        {#if theme === 'theme-light'}
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path>
          </svg>
        {:else}
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="12" cy="12" r="5"></circle>
            <line x1="12" y1="1" x2="12" y2="3"></line>
            <line x1="12" y1="21" x2="12" y2="23"></line>
            <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line>
            <line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line>
            <line x1="1" y1="12" x2="3" y2="12"></line>
            <line x1="21" y1="12" x2="23" y2="12"></line>
            <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line>
            <line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line>
          </svg>
        {/if}
      </button>

      <button class="btn btn-lab-primary" on:click={onExitLab}>
        ← Back to Studio
      </button>
    </div>
  </header>

  <!-- MAIN 3-PANE WORKSPACE -->
  <main class="app-body" bind:this={appBodyEl}>
    <!-- LEFT SIDEBAR: INDEXES & B+ TREE REPLICA -->
    <aside class="sidebar sidebar-left" class:collapsed={isLeftCollapsed} style="width: {isLeftCollapsed ? 0 : leftSidebarWidth}px;">
      <div class="sidebar-header">
        <div class="sidebar-title">
          <span>B+ Tree</span>
        </div>
        <button class="btn-sidebar-toggle" on:click={() => isLeftCollapsed = true} title="Collapse Sidebar">‹</button>
      </div>

      <div class="lab-sidebar-scroll">
        {#if !activeIndexObj?.treeSummary}
          <div class="lab-empty-card">
            <strong>No B+ Tree Active</strong>
            <p>Full Table Scan runs across 100M rows until you run <code>CREATE INDEX</code>.</p>
          </div>
        {:else}
          {@const tree = activeIndexObj.treeSummary}
          {@const isSeek =
            lastResult?.usedIndex &&
            lastResult?.activeIndexName === activeIndexObj.name}
          {@const isRebalance =
            lastResult?.indexedAtWriteTime && lastResult?.kind === "DML"}
          {@const missTrace = !isSeek && !isRebalance
            ? lastResult?.precedenceTrace?.find(t => t.indexName === activeIndexObj.name && t.status === 'MISS')
            : null}

          <div class="btree-card" class:seek={isSeek} class:rebalance={isRebalance} class:miss={!!missTrace}>
            <div class="btree-head">
              <div class="btree-head-top">
                <strong>{activeIndexObj.name}</strong>
                <button
                  class="btn btn-secondary btn-xs"
                  on:click={() => (isBTreeExpanded = true)}
                  title="Expand B+ Tree view"
                >⤢ Expand</button>
              </div>
              <small>ON PERSON ({tree.columns.join(', ')})</small>
            </div>
            {#if isSeek}
              <div class="btree-banner seek">Index Seek: Root → Leaf</div>
            {:else if isRebalance}
              <div class="btree-banner rebalance">Rebalancing Leaves (Write Overhead)</div>
            {:else if missTrace}
              <div class="btree-banner miss">Index Miss: {missTrace.reason}</div>
            {/if}

            <BTreeDiagram {tree} {isSeek} {isRebalance} />
          </div>
        {/if}
      </div>
    </aside>

    {#if !isLeftCollapsed}
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <div
        class="sidebar-splitter"
        on:pointerdown={(e) => startSidebarResize(e, "left")}
        on:pointermove={onSidebarResize}
        on:pointerup={stopSidebarResize}
        on:pointercancel={stopSidebarResize}
      ></div>
    {/if}

    <!-- CENTER WORKSPACE -->
    <section class="main-workspace" bind:this={mainWorkspaceEl}>
      <div
        class="editor-panel"
        style={isOutputCollapsed
          ? "flex: 1; min-height: 0;"
          : editorHeight
            ? `height: ${editorHeight}px; flex: none;`
            : "height: 44%; flex: none;"}
      >
        <input type="file" accept=".sql,.txt" bind:this={fileInputEl} on:change={handleImportFile} style="display: none;" />
        <SqlEditor
          bind:code={sqlInput}
          onRun={runSql}
          onCancel={abortCurrentJob}
          {isRunning}
          outputCollapsed={isOutputCollapsed}
          onToggleOutput={() => isOutputCollapsed = !isOutputCollapsed}
          {theme}
          {isLeftCollapsed}
          onUncollapseLeft={() => isLeftCollapsed = false}
          onOpenImport={() => fileInputEl?.click()}
          showExport={false}
          activeConnection="PERSON (100M)"
          history={labHistory}
          onClearHistory={clearLabHistory}
          onLoadHistoryItem={(sql) => sqlInput = sql}
          customSchema={[
            { name: 'PERSON', columns: LAB_TABLE_SCHEMA.columns },
            { name: 'USER_INDEXES', columns: USER_INDEXES_COLUMNS.map(name => ({ name })) },
            { name: 'USER_IND_COLUMNS', columns: USER_IND_COLUMNS_COLUMNS.map(name => ({ name })) }
          ]}
        />
      </div>

      {#if !isOutputCollapsed}
        <!-- svelte-ignore a11y_no_static_element_interactions -->
        <div
          class="workspace-splitter"
          on:pointerdown={startSplitterResize}
          on:pointermove={onSplitterMove}
          on:pointerup={stopSplitterResize}
          on:pointercancel={stopSplitterResize}
        ></div>

        <div class="output-section">
          <div class="section-toolbar">
            <div class="toolbar-left">
              <span class="section-heading">Query Output</span>
              <span class="query-meta-badge">{statusLabel}</span>
              {#if lastResult}
                <span class="lab-path-badge" class:fast={lastResult.usedIndex} class:slow={!lastResult.usedIndex && lastResult.accessType?.includes('FULL') || lastResult.indexedAtWriteTime}>
                  {lastResult.accessType} • Examined: {formatInt(lastResult.rowsExamined ?? 1)} • {formatDuration(lastResult.elapsedMs)}
                </span>
              {/if}
            </div>
            <div class="toolbar-right">
              {#if allResults.length > 1}
                <span class="lab-muted-sm">{allResults.length} statements</span>
              {/if}
              <button class="btn btn-secondary" on:click={() => { lastResult = null; allResults = []; lastError = ''; statusLabel = 'Ready'; }}>Clear</button>
            </div>
          </div>

          <div class="lab-output-body">
            {#if isRunning && progress}
              <div class="lab-progress-box">
                <div class="lab-prog-row">
                  <strong>{progress.phase}</strong>
                  <span>
                    {progress.pct}% • {formatDuration(progress.elapsedMs)}
                  </span>
                </div>
                <div class="lab-prog-track"><div class="lab-prog-fill" style="width: {progress.pct}%"></div></div>
                <div class="lab-prog-sub">
                  <span>Rows Scanned: {formatInt(progress.rowsScanned)} / {formatInt(progress.totalRows)}</span>
                  <span>Blocks Read: {formatInt(progress.blocksRead)}</span>
                </div>
              </div>
            {/if}

            {#if lastError}
              <div class="lab-error-box">{lastError}</div>
            {/if}

            {#if lastResult}
              {#if lastResult.precedenceTrace?.length > 0}
                <div class="lab-trace-bar">
                  <strong>Index Precedence:</strong>
                  {#each lastResult.precedenceTrace as s}
                    <span class="lab-trace-chip {s.status.toLowerCase()}">#{s.order} {s.indexName} ({s.status})</span>
                  {/each}
                </div>
              {/if}

              {#if lastResult.maintenanceLog?.length > 0}
                <div class="lab-trace-bar warn">
                  <strong>Index Maintenance:</strong> {lastResult.maintenanceLog.join(' • ')}
                </div>
              {/if}

              {#if lastResult.message}
                <div class="lab-dml-banner">{lastResult.message}</div>
              {/if}

              {#if lastResult.kind === "SELECT" || lastResult.kind === "DESCRIBE"}
                <div class="lab-table-wrap">
                  <table class="output-data-table">
                    <thead>
                      <tr>
                        {#each lastResult.columns as col}
                          <th>{col.toLowerCase()}</th>
                        {/each}
                      </tr>
                    </thead>
                    <tbody>
                      {#if lastResult.rows.length === 0}
                        <tr><td colspan={lastResult.columns.length} class="lab-empty-td">0 rows selected.</td></tr>
                      {:else}
                        {#each lastResult.rows as row}
                          <tr class:lab-delta-row={row._modified}>
                            {#each lastResult.columns as col}
                              <td>
                                {row[col]}
                                {#if col === "PERSON_ID" && row._modified}
                                  <span class="lab-delta-pill">DELTA</span>
                                {/if}
                              </td>
                            {/each}
                          </tr>
                        {/each}
                      {/if}
                    </tbody>
                  </table>
                </div>

                {#if lastResult.kind === "SELECT" && lastResult.mode !== "COUNT"}
                  {@const startIdx = lastResult.totalMatches > 0 ? ((lastResult.page - 1) * LAB_PAGE_SIZE) + 1 : 0}
                  {@const endIdx = lastResult.totalMatches > 0 ? startIdx + lastResult.rows.length - 1 : 0}
                  <div class="lab-pager">
                    <span class="lab-pager-summary">
                      Rows {formatInt(startIdx)}–{formatInt(endIdx)} of {formatInt(lastResult.totalMatches)} • Page {formatInt(lastResult.page)} of {formatInt(lastResult.totalPages)}
                    </span>
                    <div class="lab-pager-btns">
                      <button class="btn btn-secondary btn-xs" disabled={lastResult.page <= 1 || isRunning} on:click={() => loadOutputPage(1)}>« First</button>
                      <button class="btn btn-secondary btn-xs" disabled={lastResult.page <= 1 || isRunning} on:click={() => loadOutputPage(lastResult.page - 1)}>‹ Prev</button>
                      <span class="lab-pager-jump">
                        Page
                        <input
                          type="number"
                          min="1"
                          max={lastResult.totalPages || 1}
                          bind:value={outputPageInput}
                          disabled={isRunning || (lastResult.totalPages || 1) <= 1}
                          on:keydown={(e) => { if (e.key === 'Enter') jumpToOutputPage(); }}
                          aria-label="Query output page number"
                        />
                        <button class="btn btn-secondary btn-xs" disabled={isRunning || (lastResult.totalPages || 1) <= 1} on:click={jumpToOutputPage}>Go</button>
                      </span>
                      <button class="btn btn-secondary btn-xs" disabled={lastResult.page >= lastResult.totalPages || isRunning} on:click={() => loadOutputPage(lastResult.page + 1)}>Next ›</button>
                      <button class="btn btn-secondary btn-xs" disabled={lastResult.page >= lastResult.totalPages || isRunning} on:click={() => loadOutputPage(lastResult.totalPages)}>Last »</button>
                    </div>
                  </div>
                {/if}
              {/if}
            {:else if !isRunning && !lastError}
              <div class="lab-empty-td" style="padding: 36px;">
                Run a query or import <code>script.sql</code> to inspect 100,000,000-row Full Table Scans vs B+ Tree Index Seeks.
              </div>
            {/if}
          </div>
        </div>
      {/if}
    </section>

    {#if !isRightCollapsed}
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <div
        class="sidebar-splitter"
        on:pointerdown={(e) => startSidebarResize(e, "right")}
        on:pointermove={onSidebarResize}
        on:pointerup={stopSidebarResize}
        on:pointercancel={stopSidebarResize}
      ></div>
    {/if}

    <!-- RIGHT SIDEBAR: AVAILABLE TABLE PREVIEW (20 ROWS/PAGE) -->
    <aside class="sidebar sidebar-right" class:collapsed={isRightCollapsed} style="width: {isRightCollapsed ? 34 : rightSidebarWidth}px;">
      <div class="sidebar-header">
        <button class="btn-sidebar-toggle" on:click={() => isRightCollapsed = !isRightCollapsed} title={isRightCollapsed ? 'Show Available Table' : 'Collapse Sidebar'}>
          {isRightCollapsed ? '‹' : '›'}
        </button>
        {#if !isRightCollapsed}
          <div class="sidebar-title"><span>Available Table</span></div>
          <span class="lab-muted-sm">Live</span>
        {/if}
      </div>

      {#if !isRightCollapsed}
        <div class="sidebar-content right-tables-container">
          <div class="available-table-card lab-reg-card">
            <div class="card-head">
              <span class="table-name">Person</span>
              <span class="table-count">{formatInt(effectiveRows)} rows</span>
            </div>

            <div class="lab-jump-bar">
              <label for="jump-id">Go to ID:</label>
              <input
                id="jump-id"
                type="number"
                min="1"
                max={labState.nextInsertId - 1}
                bind:value={jumpRowIdInput}
              />
              <button class="btn btn-secondary btn-xs" on:click={jumpToRowId}>Go</button>
            </div>

            <div class="available-table-scroll lab-reg-scroll">
              <table>
                <thead>
                  <tr>
                    {#each LAB_TABLE_SCHEMA.columns as col}
                      <th>{col.name.toLowerCase()}</th>
                    {/each}
                  </tr>
                </thead>
                <tbody>
                  {#each browseData.rows as row}
                    <tr class:lab-delta-row={row._modified}>
                      <td>{row.PERSON_ID}{#if row._modified}<span class="lab-delta-pill">Δ</span>{/if}</td>
                      <td>{row.FIRST_NAME}</td>
                      <td>{row.LAST_NAME}</td>
                      <td>{row.AGE}</td>
                    </tr>
                  {/each}
                </tbody>
              </table>
            </div>

            <div class="lab-reg-pager">
              <span>
                Pg {formatInt(browseData.page)}/{formatInt(
                  browseData.totalPages,
                )} (20/pg)
              </span>
              <div class="lab-pager-btns">
                <button class="btn btn-secondary btn-xs" disabled={browseData.page <= 1} on:click={() => refreshBrowseChunk(1)}>«</button>
                <button class="btn btn-secondary btn-xs" disabled={browseData.page <= 1} on:click={() => refreshBrowseChunk(browseData.page - 1)}>‹</button>
                <button class="btn btn-secondary btn-xs" disabled={browseData.page >= browseData.totalPages} on:click={() => refreshBrowseChunk(browseData.page + 1)}>›</button>
              </div>
            </div>
          </div>

          <div class="lab-storage-meta">
            Procedural seed • {deltaCount} delta(s) • {(storageBytes / 1024).toFixed(2)} KB saved
          </div>
        </div>
      {/if}
    </aside>
  </main>

  {#if isBTreeExpanded && activeIndexObj?.treeSummary}
    {@const modalTree = activeIndexObj.treeSummary}
    {@const modalSeek = lastResult?.usedIndex && lastResult?.activeIndexName === activeIndexObj.name}
    {@const modalRebalance = lastResult?.indexedAtWriteTime && lastResult?.kind === "DML"}
    <!-- svelte-ignore a11y_click_events_have_key_events -->
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div class="btree-modal-backdrop" on:click={() => (isBTreeExpanded = false)}>
      <div class="btree-modal-card" on:click|stopPropagation>
        <div class="btree-modal-head">
          <div>
            <strong>B+ Tree: {activeIndexObj.name}</strong>
            <small>ON PERSON ({modalTree.columns.join(', ')})</small>
          </div>
          <button class="btn btn-secondary btn-xs" on:click={() => (isBTreeExpanded = false)}>✕ Close</button>
        </div>
        <BTreeDiagram tree={modalTree} isSeek={modalSeek} isRebalance={modalRebalance} />
      </div>
    </div>
  {/if}
</div>

<style>
  /* Subtle Teal/Emerald Accent Tint on Regular Studio Theme */
  .index-lab-shell {
    --lab-accent: #0d9488;
    --lab-accent-hover: #0f766e;
    --lab-accent-soft: rgba(13, 148, 136, 0.12);
  }

  .lab-header-tint {
    border-bottom: 2px solid var(--lab-accent) !important;
  }

  .lab-brand-badge {
    background: linear-gradient(135deg, #0d9488, #059669) !important;
    color: #ffffff !important;
    font-size: 11px !important;
    letter-spacing: 0.05em;
  }

  .lab-scale-pill {
    font-size: 11px;
    font-weight: 600;
    color: var(--lab-accent);
    background: var(--lab-accent-soft);
    padding: 3px 9px;
    border-radius: 999px;
    border: 1px solid rgba(13, 148, 136, 0.25);
  }

  .lab-scan-select {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    font-size: 12px;
    color: var(--text-muted);
    background: var(--bg-subtle);
    border: 1px solid var(--border-light);
    border-radius: 6px;
    padding: 4px 8px;
  }

  .lab-scan-select select {
    background: transparent;
    border: none;
    color: var(--text-main);
    font-weight: 600;
    font-size: 12px;
    outline: none;
  }

  .btn-lab-primary {
    background-color: var(--lab-accent);
    color: #ffffff;
    border: 1px solid var(--lab-accent);
    font-weight: 600;
  }

  .btn-lab-primary:hover:not(:disabled) {
    background-color: var(--lab-accent-hover);
    border-color: var(--lab-accent-hover);
  }

  .btn-xs {
    padding: 2px 7px !important;
    font-size: 11px !important;
  }

  .lab-output-body {
    flex: 1;
    display: flex;
    flex-direction: column;
    min-height: 0;
    overflow-y: auto;
    background: var(--bg-surface);
  }

  .lab-path-badge {
    font-size: 11px;
    font-weight: 600;
    padding: 2px 8px;
    border-radius: 4px;
    background: var(--bg-subtle);
    color: var(--text-muted);
  }
  .lab-path-badge.fast { background: var(--success-bg); color: var(--success-green); }
  .lab-path-badge.slow { background: var(--error-bg); color: var(--error-red); }

  .lab-progress-box {
    padding: 10px 14px;
    background: var(--bg-subtle);
    border-bottom: 1px solid var(--border-light);
    display: flex;
    flex-direction: column;
    gap: 5px;
    font-size: 12px;
  }
  .lab-prog-row, .lab-prog-sub { display: flex; justify-content: space-between; }
  .lab-prog-sub { font-size: 11px; color: var(--text-muted); }
  .lab-prog-track { height: 7px; border-radius: 99px; background: var(--border-light); overflow: hidden; }
  .lab-prog-fill { height: 100%; background: var(--lab-accent); transition: width 0.08s linear; }

  .lab-error-box {
    margin: 10px 14px;
    padding: 10px 12px;
    border-radius: 6px;
    background: var(--error-bg);
    color: var(--error-red);
    border: 1px solid rgba(239, 68, 68, 0.3);
    font-family: var(--font-mono);
    font-size: 12px;
  }

  .lab-trace-bar {
    padding: 6px 14px;
    border-bottom: 1px solid var(--border-light);
    background: var(--bg-subtle);
    font-size: 11px;
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
    color: var(--text-muted);
  }
  .lab-trace-bar.warn { color: var(--warning-amber); }
  .lab-trace-chip { padding: 1px 6px; border-radius: 4px; border: 1px solid var(--border-medium); font-size: 10.5px; font-weight: 600; }
  .lab-trace-chip.selected { border-color: var(--success-green); color: var(--success-green); }
  .lab-trace-chip.miss { border-color: var(--warning-amber); color: var(--warning-amber); }

  .lab-dml-banner {
    padding: 8px 14px;
    font-size: 12px;
    color: var(--success-green);
    background: var(--success-bg);
    border-bottom: 1px solid var(--border-light);
    font-weight: 600;
  }

  .lab-table-wrap {
    flex: 1;
    overflow: auto;
    min-height: 0;
  }
  .lab-table-wrap th {
    position: sticky;
    top: 0;
    z-index: 2;
  }
  .lab-empty-td { text-align: center; padding: 18px; color: var(--text-muted); font-size: 12px; }
  .lab-progress-box,
  .lab-error-box,
  .lab-trace-bar,
  .lab-dml-banner {
    flex-shrink: 0;
  }
  .lab-pager {
    flex-shrink: 0;
    padding: 7px 14px;
    border-top: 1px solid var(--border-light);
    background: var(--bg-subtle);
    display: flex;
    justify-content: space-between;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
    font-size: 11.5px;
    color: var(--text-muted);
  }
  .lab-pager-btns { display: flex; align-items: center; gap: 5px; flex-wrap: wrap; }
  .lab-pager-jump { display: inline-flex; align-items: center; gap: 4px; margin: 0 3px; font-size: 11px; }
  .lab-pager-jump input {
    width: 68px;
    padding: 2px 5px;
    border: 1px solid var(--border-medium);
    border-radius: 4px;
    background: var(--bg-surface);
    color: var(--text-main);
    font-size: 11px;
    text-align: center;
  }

  /* Left Sidebar */
  .lab-sidebar-scroll { flex: 1; overflow-y: auto; padding: 10px; display: flex; flex-direction: column; gap: 10px; }
  .lab-empty-card {
    padding: 14px 12px;
    border: 1px dashed var(--border-medium);
    border-radius: 8px;
    background: var(--bg-surface);
    text-align: center;
    font-size: 12px;
    color: var(--text-muted);
  }
  .lab-empty-card strong { display: block; color: var(--text-main); margin-bottom: 4px; }

  .btree-card {
    padding: 10px;
    border-radius: 8px;
    border: 1px solid var(--border-light);
    background: var(--bg-surface);
    display: flex;
    flex-direction: column;
    gap: 5px;
  }
  .btree-card.seek { border-color: var(--success-green); }
  .btree-card.rebalance { border-color: var(--warning-amber); }
  .btree-card.miss { border-color: var(--error-red); }
  .btree-head { display: flex; flex-direction: column; gap: 2px; font-size: 11px; }
  .btree-head-top { display: flex; justify-content: space-between; align-items: center; gap: 6px; }
  .btree-head small { color: var(--text-muted); font-size: 10px; }
  .btree-banner { font-size: 10px; font-weight: 700; padding: 3px 6px; border-radius: 4px; text-align: center; }
  .btree-banner.seek { background: var(--success-bg); color: var(--success-green); }
  .btree-banner.rebalance { background: rgba(245, 158, 11, 0.15); color: var(--warning-amber); }
  .btree-banner.miss { background: var(--error-bg); color: var(--error-red); }

  .btree-modal-backdrop {
    position: fixed;
    inset: 0;
    z-index: 900;
    background: rgba(15, 23, 42, 0.55);
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 24px;
  }
  .btree-modal-card {
    width: min(760px, 100%);
    background: var(--bg-surface);
    border: 1px solid var(--border-medium);
    border-radius: 10px;
    padding: 16px 18px;
    box-shadow: 0 20px 50px rgba(0, 0, 0, 0.28);
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .btree-modal-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
    border-bottom: 1px solid var(--border-light);
    padding-bottom: 8px;
  }
  .btree-modal-head strong { display: block; font-size: 14px; }
  .btree-modal-head small { font-size: 11px; color: var(--text-muted); }

  /* Right Sidebar Table Card */
  .lab-muted-sm { font-size: 11px; color: var(--text-muted); font-weight: 600; }
  .lab-reg-card { display: flex; flex-direction: column; flex: 1; min-height: 0; }
  .lab-jump-bar { padding: 6px 8px; border-bottom: 1px solid var(--border-light); display: flex; align-items: center; gap: 6px; font-size: 11px; color: var(--text-muted); }
  .lab-jump-bar input { flex: 1; min-width: 0; padding: 3px 6px; border: 1px solid var(--border-medium); border-radius: 4px; background: var(--bg-surface); color: var(--text-main); font-size: 11px; }
  .lab-reg-scroll { flex: 1; max-height: none !important; min-height: 0; }
  .lab-reg-pager { padding: 6px 8px; border-top: 1px solid var(--border-light); background: var(--bg-subtle); display: flex; justify-content: space-between; align-items: center; font-size: 11px; color: var(--text-muted); }
  .lab-storage-meta { font-size: 10.5px; color: var(--text-muted); text-align: center; padding-top: 4px; }

  .lab-delta-row td { background: rgba(245, 158, 11, 0.12) !important; }
  .lab-delta-pill { margin-left: 5px; font-size: 9px; font-weight: 700; padding: 0 4px; border-radius: 3px; background: rgba(245, 158, 11, 0.25); color: var(--warning-amber); }
</style>
