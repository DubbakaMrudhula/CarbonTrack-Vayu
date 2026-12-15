/**
 * Pure geometric layout helper for the 4-column Footprint Flow Sankey diagram.
 * Computes exact column X coordinates, proportional non-overlapping node boxes,
 * and sorted cubic Bezier ribbon paths from backend flow nodes & links.
 */

export function computeSankeyLayout({
  nodes = [],
  links = [],
  width = 880,
  height = 460,
  paddingX = 24,
  paddingTop = 36,
  paddingBottom = 24,
  nodeWidth = 18,
  nodeGap = 12,
  minNodeHeight = 8
} = {}) {
  if (!Array.isArray(nodes) || nodes.length === 0) {
    return {
      width,
      height,
      columns: [],
      layoutNodes: [],
      layoutLinks: []
    };
  }

  const levels = [0, 1, 2, 3].filter((lvl) => nodes.some((n) => n.level === lvl));
  const maxLevel = levels.length > 0 ? Math.max(...levels) : 3;
  const colCount = Math.max(2, maxLevel + 1);
  const innerWidth = Math.max(100, width - paddingX * 2 - nodeWidth);
  const innerHeight = Math.max(120, height - paddingTop - paddingBottom);

  const byId = new Map();
  const colNodesMap = new Map();
  for (let lvl = 0; lvl <= maxLevel; lvl += 1) {
    colNodesMap.set(lvl, []);
  }
  nodes.forEach((n) => {
    const col = Math.max(0, Math.min(maxLevel, Number(n.level) || 0));
    colNodesMap.get(col).push(n);
  });

  const layoutNodes = [];
  for (let lvl = 0; lvl <= maxLevel; lvl += 1) {
    const colList = colNodesMap.get(lvl) || [];
    const x = paddingX + (lvl / (colCount - 1)) * innerWidth;
    if (colList.length === 0) continue;

    const colKgSum = colList.reduce((acc, item) => acc + Math.max(0, Number(item.kg) || 0), 0);
    const totalGaps = Math.max(0, colList.length - 1) * nodeGap;
    const availableForBars = Math.max(colList.length * minNodeHeight, innerHeight - totalGaps);

    const rawHeights = colList.map((item) => {
      if (colKgSum <= 0) return availableForBars / colList.length;
      const frac = Math.max(0, Number(item.kg) || 0) / colKgSum;
      return Math.max(minNodeHeight, frac * availableForBars);
    });

    const sumHeights = rawHeights.reduce((a, b) => a + b, 0);
    const scale = sumHeights > 0 ? availableForBars / sumHeights : 1;

    let cursorY = paddingTop;
    colList.forEach((item, idx) => {
      const h = rawHeights[idx] * scale;
      const laid = {
        ...item,
        x,
        y: cursorY,
        width: nodeWidth,
        height: h,
        centerY: cursorY + h / 2,
        outOffset: 0,
        inOffset: 0
      };
      byId.set(item.id, laid);
      layoutNodes.push(laid);
      cursorY += h + nodeGap;
    });
  }

  // Sort links cleanly so ribbons leave each source in target Y order (minimizes crossings)
  const validLinks = (Array.isArray(links) ? links : [])
    .filter((l) => byId.has(l.source) && byId.has(l.target) && Number(l.kg) > 0)
    .slice()
    .sort((a, b) => {
      const srcA = byId.get(a.source);
      const srcB = byId.get(b.source);
      if (srcA.level !== srcB.level) return srcA.level - srcB.level;
      if (srcA.y !== srcB.y) return srcA.y - srcB.y;
      const tgtA = byId.get(a.target);
      const tgtB = byId.get(b.target);
      return tgtA.y - tgtB.y;
    });

  const layoutLinks = validLinks.map((link) => {
    const src = byId.get(link.source);
    const tgt = byId.get(link.target);
    const val = Number(link.kg) || 0;
    const srcTotal = Math.max(0.0001, Number(src.kg) || val);
    const tgtTotal = Math.max(0.0001, Number(tgt.kg) || val);

    const srcThickness = Math.max(1.5, Math.min(src.height - src.outOffset, (val / srcTotal) * src.height));
    const tgtThickness = Math.max(1.5, Math.min(tgt.height - tgt.inOffset, (val / tgtTotal) * tgt.height));

    const sy0 = src.y + src.outOffset;
    const sy1 = sy0 + srcThickness;
    const ty0 = tgt.y + tgt.inOffset;
    const ty1 = ty0 + tgtThickness;

    src.outOffset += srcThickness;
    tgt.inOffset += tgtThickness;

    const x0 = src.x + src.width;
    const x1 = tgt.x;
    const midX = (x0 + x1) / 2;

    const d = [
      `M ${x0.toFixed(2)} ${sy0.toFixed(2)}`,
      `C ${midX.toFixed(2)} ${sy0.toFixed(2)}, ${midX.toFixed(2)} ${ty0.toFixed(2)}, ${x1.toFixed(2)} ${ty0.toFixed(2)}`,
      `L ${x1.toFixed(2)} ${ty1.toFixed(2)}`,
      `C ${midX.toFixed(2)} ${ty1.toFixed(2)}, ${midX.toFixed(2)} ${sy1.toFixed(2)}, ${x0.toFixed(2)} ${sy1.toFixed(2)}`,
      'Z'
    ].join(' ');

    return {
      key: `${link.source}->${link.target}`,
      source: link.source,
      target: link.target,
      kg: val,
      sourceLevel: src.level,
      targetLevel: tgt.level,
      d
    };
  });

  const columns = [0, 1, 2, 3]
    .filter((lvl) => colNodesMap.has(lvl))
    .map((lvl) => ({
      level: lvl,
      x: paddingX + (lvl / (colCount - 1)) * innerWidth + nodeWidth / 2
    }));

  return {
    width,
    height,
    columns,
    layoutNodes,
    layoutLinks
  };
}

export function collectConnectedGraph(nodeId, links = []) {
  if (!nodeId) {
    return { nodeIds: new Set(), linkKeys: new Set() };
  }
  const nodeIds = new Set([nodeId]);
  const linkKeys = new Set();

  // Traverse upstream ancestors
  const upQueue = [nodeId];
  while (upQueue.length > 0) {
    const curr = upQueue.shift();
    links.forEach((l) => {
      if (l.target === curr) {
        linkKeys.add(`${l.source}->${l.target}`);
        if (!nodeIds.has(l.source)) {
          nodeIds.add(l.source);
          upQueue.push(l.source);
        }
      }
    });
  }

  // Traverse downstream descendants
  const downQueue = [nodeId];
  while (downQueue.length > 0) {
    const curr = downQueue.shift();
    links.forEach((l) => {
      if (l.source === curr) {
        linkKeys.add(`${l.source}->${l.target}`);
        if (!nodeIds.has(l.target)) {
          nodeIds.add(l.target);
          downQueue.push(l.target);
        }
      }
    });
  }

  return { nodeIds, linkKeys };
}
