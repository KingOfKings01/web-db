<script>
  export let tree;
  export let isSeek = false;
  export let isRebalance = false;

  // Match 4 leaf centers in viewBox="0 0 600 62" for grid: 1fr 16px 1fr 16px 1fr 16px 1fr
  // Leaf width = (600 - 48) / 4 = 138; centers = 69, 223, 377, 531
  // Root bar sits centered at 60% width (x = 120..480), so slot dividers are 120, 240, 360, 480
  const branchArrows = [
    { x1: 120, y1: 2, x2: 69, y2: 58 },
    { x1: 240, y1: 2, x2: 223, y2: 58 },
    { x1: 360, y1: 2, x2: 377, y2: 58 },
    { x1: 480, y1: 2, x2: 531, y2: 58 }
  ];

  function chevronPoints(x1, y1, x2, y2) {
    const angle = Math.atan2(y2 - y1, x2 - x1);
    const len = 7;
    const spread = Math.PI / 6;
    const ax = x2 - len * Math.cos(angle - spread);
    const ay = y2 - len * Math.sin(angle - spread);
    const bx = x2 - len * Math.cos(angle + spread);
    const by = y2 - len * Math.sin(angle + spread);
    return `M ${ax.toFixed(1)} ${ay.toFixed(1)} L ${x2} ${y2} L ${bx.toFixed(1)} ${by.toFixed(1)}`;
  }
</script>

<div class="bt-scroll">
  <div class="bt-stage" class:seek={isSeek} class:rebalance={isRebalance}>
    <div class="bt-root-row">
      <span class="bt-root-label">Root node</span>
      <div class="bt-root-box">
        {#each tree.root.keys as k}
          <div class="bt-root-cell">{k}</div>
        {/each}
      </div>
    </div>

    <svg class="bt-arrows-svg" viewBox="0 0 600 62" preserveAspectRatio="none" aria-hidden="true">
      {#each branchArrows as a}
        <line x1={a.x1} y1={a.y1} x2={a.x2} y2={a.y2} class="bt-line" />
        <path d={chevronPoints(a.x1, a.y1, a.x2, a.y2)} class="bt-head" />
      {/each}
    </svg>

    <div class="bt-leaves-grid">
      {#each tree.leaves as leaf, li}
        <div class="bt-leaf-box">
          {#each leaf.items as item}
            <div class="bt-leaf-item">
              <span class="bt-item-key">{item.key}</span>
              <span class="bt-item-rowid">{item.rowid}</span>
            </div>
          {/each}
        </div>
        {#if li < tree.leaves.length - 1}
          <svg class="bt-link-arrow" viewBox="0 0 18 16" aria-hidden="true">
            <line x1="1" y1="8" x2="15" y2="8" class="bt-line" />
            <path d="M 11 4 L 16 8 L 11 12" class="bt-head" />
          </svg>
        {/if}
      {/each}
    </div>

    <div class="bt-caption">
      {tree.caption}{#if tree.deltaCount > 0} • +{tree.deltaCount} delta{/if}
    </div>
  </div>
</div>

<style>
  .bt-scroll {
    width: 100%;
    overflow-x: auto;
    padding-bottom: 4px;
  }

  .bt-stage {
    min-width: 530px;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .bt-root-row {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .bt-root-label {
    position: absolute;
    left: 4px;
    font-size: 11px;
    font-weight: 500;
    color: var(--text-muted);
    white-space: nowrap;
  }

  .bt-root-box {
    width: 60%;
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    border: 1px solid #a5b4fc;
    border-radius: 7px;
    background: #eef2ff;
    overflow: hidden;
  }

  :global(body.theme-dark) .bt-root-box {
    border-color: rgba(129, 140, 248, 0.55);
    background: rgba(67, 56, 202, 0.2);
  }

  .bt-root-cell {
    padding: 7px 6px;
    text-align: center;
    font-size: 11.5px;
    font-weight: 700;
    color: #3730a3;
    border-right: 1px solid #c7d2fe;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .bt-root-cell:last-child {
    border-right: none;
  }

  :global(body.theme-dark) .bt-root-cell {
    color: #c7d2fe;
    border-right-color: rgba(129, 140, 248, 0.35);
  }

  .bt-arrows-svg {
    width: 100%;
    height: 54px;
    display: block;
  }

  .bt-line {
    stroke: #8c8c8c;
    stroke-width: 1.5;
    fill: none;
  }

  .bt-head {
    stroke: #8c8c8c;
    stroke-width: 1.5;
    stroke-linecap: round;
    stroke-linejoin: round;
    fill: none;
  }

  .bt-stage.seek .bt-line,
  .bt-stage.seek .bt-head {
    stroke: var(--lab-accent, #0d9488);
  }

  .bt-stage.rebalance .bt-line,
  .bt-stage.rebalance .bt-head {
    stroke: var(--warning-amber, #d97706);
  }

  .bt-leaves-grid {
    display: grid;
    grid-template-columns: 1fr 16px 1fr 16px 1fr 16px 1fr;
    align-items: center;
  }

  .bt-leaf-box {
    border: 1px solid #5eead4;
    border-radius: 7px;
    background: #f0fdfa;
    overflow: hidden;
    display: flex;
    flex-direction: column;
  }

  :global(body.theme-dark) .bt-leaf-box {
    border-color: rgba(20, 184, 166, 0.45);
    background: rgba(13, 148, 136, 0.12);
  }

  .bt-leaf-item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    padding: 5px 8px;
    border-bottom: 1px solid rgba(13, 148, 136, 0.22);
    font-size: 11px;
  }

  .bt-leaf-item:last-child {
    border-bottom: none;
  }

  .bt-item-key {
    font-weight: 600;
    color: #115e59;
    white-space: nowrap;
  }

  :global(body.theme-dark) .bt-item-key {
    color: #5eead4;
  }

  .bt-item-rowid {
    font-family: var(--font-mono);
    font-size: 10px;
    color: #0d9488;
    flex-shrink: 0;
  }

  :global(body.theme-dark) .bt-item-rowid {
    color: #2dd4bf;
  }

  .bt-link-arrow {
    width: 16px;
    height: 16px;
    display: block;
  }

  .bt-caption {
    margin-top: 8px;
    font-size: 11px;
    color: var(--text-muted);
    line-height: 1.35;
  }
</style>
