import { getBranchColor } from '../model/graph';
import {
  BranchStyle,
  LayoutMode,
  MindDocument,
  MindNode,
  Side,
  StrokeStyle,
  ThemeDefinition,
} from '../model/types';
import { measureNode } from './measure';

export interface LayoutNode {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  depth: number;
  rootId: string;
  side: Side;
  branchColor: string;
  hidden: boolean;
}

export interface LayoutBranch {
  id: string;
  fromId: string;
  toId: string;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  toEndX?: number;
  depth: number;
  side: Side;
  color: string;
  strokeStyle: StrokeStyle;
  layoutMode: LayoutMode;
  fromUnderline?: boolean;
  toUnderline?: boolean;
}

export const UNDERLINE_STROKE_CENTER_INSET = 1.75;

export function isUnderlineNode(
  doc: MindDocument,
  node: MindNode,
  depth: number,
): boolean {
  if (depth === 0) return false;
  if (node.style?.shape) return node.style.shape === 'underline';
  return doc.mapSkin === 'underline';
}

export interface RectBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
}

export interface LayoutResult {
  nodes: Record<string, LayoutNode>;
  branches: LayoutBranch[];
  bounds: RectBounds;
}

export type DropTarget =
  | { type: 'inside'; targetId: string; side?: Side }
  | { type: 'before'; targetId: string }
  | { type: 'after'; targetId: string }
  | { type: 'canvas'; worldPoint: { x: number; y: number } };

const H_GAP_ROOT = 56;
const H_GAP_DEEP = 38;
const H_GAP_ROOT_UNDERLINE = 50;
const H_GAP_DEEP_UNDERLINE = 34;
const V_GAP = 16;
const V_GAP_VERTICAL = 58;
const H_GAP_VERTICAL = 22;

interface MeasureEntry {
  width: number;
  height: number;
  subtreeSize: number;
}

const layoutCache = new WeakMap<
  MindDocument,
  WeakMap<ThemeDefinition, { countsKey: string; result: LayoutResult }>
>();

function serializeDecoratorCounts(counts?: Record<string, number>): string {
  if (!counts) return '';
  const keys = Object.keys(counts);
  if (keys.length === 0) return '';
  return keys
    .sort()
    .map((k) => `${k}:${counts[k]}`)
    .join(',');
}

export function computeLayout(
  doc: MindDocument,
  theme: ThemeDefinition,
  options: {
    decoratorCounts?: Record<string, number>;
  } = {},
): LayoutResult {
  const countsKey = serializeDecoratorCounts(options.decoratorCounts);
  let themeCache = layoutCache.get(doc);
  const cached = themeCache?.get(theme);
  if (cached && cached.countsKey === countsKey) {
    return cached.result;
  }

  const layoutNodes: Record<string, LayoutNode> = {};
  const branches: LayoutBranch[] = [];
  const mode = doc.defaultLayout;
  const decoratorCounts = options.decoratorCounts ?? {};
  const isSmartLayout = doc.smartLayout !== false;
  const isUnderlineSkin = doc.mapSkin === 'underline';

  const visited = new Set<string>();
  const densityScale =
    doc.density === 'compact' ? 0.74 : doc.density === 'airy' ? 1.38 : 1;
  const hGapRoot = Math.round(
    (isUnderlineSkin ? H_GAP_ROOT_UNDERLINE : H_GAP_ROOT) * densityScale,
  );
  const hGapDeep = Math.round(
    (isUnderlineSkin ? H_GAP_DEEP_UNDERLINE : H_GAP_DEEP) * densityScale,
  );
  const vGap = Math.round(V_GAP * densityScale);
  const vGapVertical = Math.round(V_GAP_VERTICAL * densityScale);
  const hGapVertical = Math.round(H_GAP_VERTICAL * densityScale);

  function getActiveChildren(node: MindNode): string[] {
    if (node.folded) return [];
    return node.children.filter((cid) => Boolean(doc.nodes[cid]));
  }

  function markHiddenSubtree(
    nodeId: string,
    rootId: string,
    depth: number,
    anchorX: number,
    anchorY: number,
    side: Side,
    color: string,
  ): void {
    const node = doc.nodes[nodeId];
    if (!node || visited.has(nodeId)) return;
    visited.add(nodeId);
    const m = measureNode(doc, node, depth, {
      decoratorCount: decoratorCounts[nodeId] ?? 0,
    });
    layoutNodes[nodeId] = {
      id: nodeId,
      x: anchorX,
      y: anchorY,
      width: m.width,
      height: m.height,
      depth,
      rootId,
      side,
      branchColor: color,
      hidden: true,
    };
    for (const cid of node.children) {
      markHiddenSubtree(cid, rootId, depth + 1, anchorX, anchorY, side, color);
    }
  }

  function layoutHorizontalSubtree(
    rootId: string,
    rootNode: MindNode,
    rootPos: { x: number; y: number },
  ): void {
    const measures: Record<string, MeasureEntry> = {};

    function measureTree(nodeId: string, depth: number): MeasureEntry {
      const node = doc.nodes[nodeId];
      const dim = measureNode(doc, node, depth, {
        decoratorCount: decoratorCounts[nodeId] ?? 0,
      });
      const children = getActiveChildren(node);
      if (children.length === 0) {
        const entry = { width: dim.width, height: dim.height, subtreeSize: dim.height };
        measures[nodeId] = entry;
        return entry;
      }
      let totalChildHeight = 0;
      for (let i = 0; i < children.length; i += 1) {
        const childEntry = measureTree(children[i], depth + 1);
        totalChildHeight += childEntry.subtreeSize;
        if (i > 0) totalChildHeight += vGap;
      }
      const subtreeSize = Math.max(dim.height, totalChildHeight);
      const entry = { width: dim.width, height: dim.height, subtreeSize };
      measures[nodeId] = entry;
      return entry;
    }

    const rootDim = measureNode(doc, rootNode, 0, {
      decoratorCount: decoratorCounts[rootId] ?? 0,
    });
    const rootX = rootPos.x - rootDim.width / 2;
    const rootY = rootPos.y - rootDim.height / 2;
    const rootColor = getBranchColor(doc, rootId, theme);
    visited.add(rootId);

    layoutNodes[rootId] = {
      id: rootId,
      x: rootX,
      y: rootY,
      width: rootDim.width,
      height: rootDim.height,
      depth: 0,
      rootId,
      side: 'right',
      branchColor: rootColor,
      hidden: false,
    };

    const rootChildren = getActiveChildren(rootNode);
    const leftChildren: string[] = [];
    const rightChildren: string[] = [];

    for (const cid of rootChildren) {
      const child = doc.nodes[cid];
      if (!child) continue;
      let side: Side = child.side ?? 'right';
      if (mode === 'horizontal-right') side = 'right';
      else if (mode === 'horizontal-left') side = 'left';

      measureTree(cid, 1);
      if (side === 'left') leftChildren.push(cid);
      else rightChildren.push(cid);
    }

    function placeChildrenColumn(
      parentId: string,
      childIds: string[],
      side: Side,
      parentDepth: number,
      anchorCenterY: number,
    ): void {
      if (childIds.length === 0) return;
      const parentLayout = layoutNodes[parentId];
      const parentNode = doc.nodes[parentId];
      const parentIsUnderline = Boolean(parentNode) && isUnderlineNode(doc, parentNode, parentDepth);
      const hGap = parentDepth === 0 ? hGapRoot : hGapDeep;

      let totalH = 0;
      for (let i = 0; i < childIds.length; i += 1) {
        totalH += measures[childIds[i]].subtreeSize;
        if (i > 0) totalH += vGap;
      }

      let cursorY = anchorCenterY - totalH / 2;
      for (const cid of childIds) {
        const child = doc.nodes[cid];
        const m = measures[cid];
        if (!child || !m || visited.has(cid)) continue;
        visited.add(cid);

        const offsetDx = isSmartLayout ? 0 : (child.manualOffset?.dx ?? 0);
        const offsetDy = isSmartLayout ? 0 : (child.manualOffset?.dy ?? 0);

        const childX =
          (side === 'right'
            ? parentLayout.x + parentLayout.width + hGap
            : parentLayout.x - hGap - m.width) + offsetDx;
        let childCenterY = cursorY + m.subtreeSize / 2 + offsetDy;
        let childY = childCenterY - m.height / 2;

        // MindNode straight-line continuation: align single underline child's baseline flush with its underline parent
        if (
          childIds.length === 1 &&
          parentIsUnderline &&
          isUnderlineNode(doc, child, parentDepth + 1) &&
          offsetDy === 0
        ) {
          const desiredY = parentLayout.y + parentLayout.height - m.height;
          const slotTop = cursorY;
          const slotMaxY = cursorY + Math.max(0, m.subtreeSize - m.height);
          childY = Math.max(slotTop, Math.min(slotMaxY, desiredY));
          childCenterY = childY + m.height / 2;
        }

        const branchColor = getBranchColor(doc, cid, theme);

        layoutNodes[cid] = {
          id: cid,
          x: childX,
          y: childY,
          width: m.width,
          height: m.height,
          depth: parentDepth + 1,
          rootId,
          side,
          branchColor,
          hidden: false,
        };

        const activeGrandChildren = getActiveChildren(child);
        if (activeGrandChildren.length > 0) {
          placeChildrenColumn(cid, activeGrandChildren, side, parentDepth + 1, childCenterY);
        } else if (child.folded && child.children.length > 0) {
          for (const hiddenCid of child.children) {
            markHiddenSubtree(
              hiddenCid,
              rootId,
              parentDepth + 2,
              childX,
              childY,
              side,
              branchColor,
            );
          }
        }

        cursorY += m.subtreeSize + vGap;
      }
    }

    placeChildrenColumn(rootId, rightChildren, 'right', 0, rootPos.y);
    placeChildrenColumn(rootId, leftChildren, 'left', 0, rootPos.y);

    if (rootNode.folded && rootNode.children.length > 0) {
      for (const hiddenCid of rootNode.children) {
        markHiddenSubtree(
          hiddenCid,
          rootId,
          1,
          rootX,
          rootY,
          'right',
          getBranchColor(doc, hiddenCid, theme),
        );
      }
    }
  }

  function layoutVerticalSubtree(
    rootId: string,
    _rootNode: MindNode,
    rootPos: { x: number; y: number },
  ): void {
    const measures: Record<string, MeasureEntry> = {};

    function measureVert(nodeId: string, depth: number): MeasureEntry {
      const node = doc.nodes[nodeId];
      const dim = measureNode(doc, node, depth, {
        decoratorCount: decoratorCounts[nodeId] ?? 0,
      });
      const children = getActiveChildren(node);
      if (children.length === 0) {
        const entry = { width: dim.width, height: dim.height, subtreeSize: dim.width };
        measures[nodeId] = entry;
        return entry;
      }
      let totalW = 0;
      for (let i = 0; i < children.length; i += 1) {
        const ce = measureVert(children[i], depth + 1);
        totalW += ce.subtreeSize;
        if (i > 0) totalW += hGapVertical;
      }
      const entry = {
        width: dim.width,
        height: dim.height,
        subtreeSize: Math.max(dim.width, totalW),
      };
      measures[nodeId] = entry;
      return entry;
    }

    const rootMeasure = measureVert(rootId, 0);
    const rootColor = getBranchColor(doc, rootId, theme);
    const rootX = rootPos.x - rootMeasure.width / 2;
    const rootY = rootPos.y - rootMeasure.height / 2;
    visited.add(rootId);

    layoutNodes[rootId] = {
      id: rootId,
      x: rootX,
      y: rootY,
      width: rootMeasure.width,
      height: rootMeasure.height,
      depth: 0,
      rootId,
      side: 'right',
      branchColor: rootColor,
      hidden: false,
    };

    function placeRow(parentId: string, depth: number, centerX: number): void {
      const parent = doc.nodes[parentId];
      const parentLayout = layoutNodes[parentId];
      const children = getActiveChildren(parent);
      if (children.length === 0) {
        if (parent.folded && parent.children.length > 0) {
          for (const hiddenCid of parent.children) {
            markHiddenSubtree(
              hiddenCid,
              rootId,
              depth + 1,
              parentLayout.x,
              parentLayout.y,
              'right',
              getBranchColor(doc, hiddenCid, theme),
            );
          }
        }
        return;
      }

      let totalW = 0;
      for (let i = 0; i < children.length; i += 1) {
        totalW += measures[children[i]].subtreeSize;
        if (i > 0) totalW += hGapVertical;
      }

      let cursorX = centerX - totalW / 2;
      for (const cid of children) {
        const child = doc.nodes[cid];
        const m = measures[cid];
        if (!child || !m || visited.has(cid)) continue;
        visited.add(cid);

        const offsetDx = isSmartLayout ? 0 : (child.manualOffset?.dx ?? 0);
        const offsetDy = isSmartLayout ? 0 : (child.manualOffset?.dy ?? 0);

        const childCenterX = cursorX + m.subtreeSize / 2 + offsetDx;
        const childX = childCenterX - m.width / 2;
        const childY = parentLayout.y + parentLayout.height + vGapVertical + offsetDy;
        const branchColor = getBranchColor(doc, cid, theme);

        layoutNodes[cid] = {
          id: cid,
          x: childX,
          y: childY,
          width: m.width,
          height: m.height,
          depth: depth + 1,
          rootId,
          side: 'right',
          branchColor,
          hidden: false,
        };

        placeRow(cid, depth + 1, childCenterX);
        cursorX += m.subtreeSize + hGapVertical;
      }
    }

    placeRow(rootId, 0, rootPos.x);
  }

  const placedRootBoxes: { minX: number; minY: number; maxX: number; maxY: number }[] = [];

  doc.roots.forEach((rootId, idx) => {
    const rootNode = doc.nodes[rootId];
    if (!rootNode) return;
    const pos = rootNode.position ?? { x: 0, y: idx * 320 };
    if (mode === 'vertical-down') {
      layoutVerticalSubtree(rootId, rootNode, pos);
    } else {
      layoutHorizontalSubtree(rootId, rootNode, pos);
    }

    const subtreeNodes = Object.values(layoutNodes).filter(
      (ln) => ln.rootId === rootId && !ln.hidden,
    );
    if (subtreeNodes.length === 0) return;

    let sMinX = Infinity;
    let sMinY = Infinity;
    let sMaxX = -Infinity;
    let sMaxY = -Infinity;
    for (const ln of subtreeNodes) {
      if (ln.x < sMinX) sMinX = ln.x;
      if (ln.y < sMinY) sMinY = ln.y;
      if (ln.x + ln.width > sMaxX) sMaxX = ln.x + ln.width;
      if (ln.y + ln.height > sMaxY) sMaxY = ln.y + ln.height;
    }

    const collides = (minX: number, minY: number, maxX: number, maxY: number) =>
      placedRootBoxes.some(
        (b) => minX - 24 < b.maxX && maxX + 24 > b.minX && minY - 36 < b.maxY && maxY + 36 > b.minY,
      );

    if (placedRootBoxes.length > 0 && collides(sMinX, sMinY, sMaxX, sMaxY)) {
      const prevMaxY = Math.max(
        ...placedRootBoxes
          .filter((b) => sMinX - 24 < b.maxX && sMaxX + 24 > b.minX)
          .map((b) => b.maxY),
      );
      const shiftY = prevMaxY + 64 - sMinY;
      if (shiftY > 0) {
        for (const ln of Object.values(layoutNodes)) {
          if (ln.rootId === rootId) {
            ln.y += shiftY;
          }
        }
        sMinY += shiftY;
        sMaxY += shiftY;
      }
    }

    placedRootBoxes.push({ minX: sMinX, minY: sMinY, maxX: sMaxX, maxY: sMaxY });
  });

  // Build branch descriptors for all visible parent -> child edges
  for (const node of Object.values(doc.nodes)) {
    if (!node.parentId) continue;
    const childLayout = layoutNodes[node.id];
    const parentLayout = layoutNodes[node.parentId];
    if (!childLayout || !parentLayout || childLayout.hidden || parentLayout.hidden) continue;

    let fromX = parentLayout.x + parentLayout.width / 2;
    let fromY = parentLayout.y + parentLayout.height / 2;
    let toX = childLayout.x;
    let toY = childLayout.y + childLayout.height / 2;

    if (mode === 'vertical-down') {
      fromX = parentLayout.x + parentLayout.width / 2;
      fromY = parentLayout.y + parentLayout.height;
      toX = childLayout.x + childLayout.width / 2;
      toY = childLayout.y;
    } else {
      const parentNode = doc.nodes[node.parentId];
      const fromUnderline =
        parentLayout.depth > 0 &&
        Boolean(parentNode) &&
        isUnderlineNode(doc, parentNode, parentLayout.depth);
      const toUnderline =
        childLayout.depth > 0 && isUnderlineNode(doc, node, childLayout.depth);

      if (parentLayout.depth === 0) {
        // Organic MindNode branch emanates slightly inside the root pill edge
        const inset = toUnderline ? 6 : 10;
        fromX =
          childLayout.side === 'right'
            ? parentLayout.x + parentLayout.width - inset
            : parentLayout.x + inset;
        fromY = parentLayout.y + parentLayout.height / 2;
      } else {
        fromX =
          childLayout.side === 'right'
            ? parentLayout.x + parentLayout.width
            : parentLayout.x;
        fromY = fromUnderline
          ? parentLayout.y + parentLayout.height - UNDERLINE_STROKE_CENTER_INSET
          : parentLayout.y + parentLayout.height / 2;
      }
      toX =
        childLayout.side === 'right'
          ? childLayout.x
          : childLayout.x + childLayout.width;
      toY = toUnderline
        ? childLayout.y + childLayout.height - UNDERLINE_STROKE_CENTER_INSET
        : childLayout.y + childLayout.height / 2;
      const toEndX = toUnderline
        ? childLayout.side === 'right'
          ? childLayout.x + childLayout.width
          : childLayout.x
        : undefined;

      branches.push({
        id: `${node.parentId}->${node.id}`,
        fromId: node.parentId,
        toId: node.id,
        fromX,
        fromY,
        toX,
        toY,
        toEndX,
        depth: childLayout.depth,
        side: childLayout.side,
        color: childLayout.branchColor,
        strokeStyle: node.style?.branchStroke ?? 'solid',
        layoutMode: mode,
        fromUnderline,
        toUnderline,
      });
      continue;
    }

    branches.push({
      id: `${node.parentId}->${node.id}`,
      fromId: node.parentId,
      toId: node.id,
      fromX,
      fromY,
      toX,
      toY,
      depth: childLayout.depth,
      side: childLayout.side,
      color: childLayout.branchColor,
      strokeStyle: node.style?.branchStroke ?? 'solid',
      layoutMode: mode,
    });
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const ln of Object.values(layoutNodes)) {
    if (ln.hidden) continue;
    if (ln.x < minX) minX = ln.x;
    if (ln.y < minY) minY = ln.y;
    if (ln.x + ln.width > maxX) maxX = ln.x + ln.width;
    if (ln.y + ln.height > maxY) maxY = ln.y + ln.height;
  }

  if (!Number.isFinite(minX)) {
    minX = -200;
    minY = -120;
    maxX = 200;
    maxY = 120;
  }

  const result: LayoutResult = {
    nodes: layoutNodes,
    branches,
    bounds: {
      minX,
      minY,
      maxX,
      maxY,
      width: maxX - minX,
      height: maxY - minY,
    },
  };

  if (!themeCache) {
    themeCache = new WeakMap();
    layoutCache.set(doc, themeCache);
  }
  themeCache.set(theme, { countsKey, result });

  return result;
}

export function findDropTarget(
  worldPoint: { x: number; y: number },
  draggedIds: Set<string>,
  layout: LayoutResult,
  doc: MindDocument,
): DropTarget {
  // Exclude dragged nodes and their descendants
  const excluded = new Set<string>(draggedIds);
  for (const id of draggedIds) {
    const stack = [id];
    while (stack.length > 0) {
      const curr = stack.pop()!;
      const n = doc.nodes[curr];
      if (!n) continue;
      for (const cid of n.children) {
        excluded.add(cid);
        stack.push(cid);
      }
    }
  }

  for (const ln of Object.values(layout.nodes)) {
    if (ln.hidden || excluded.has(ln.id)) continue;
    const padX = 26;
    const padY = 18;
    if (
      worldPoint.x >= ln.x - padX &&
      worldPoint.x <= ln.x + ln.width + padX &&
      worldPoint.y >= ln.y - padY &&
      worldPoint.y <= ln.y + ln.height + padY
    ) {
      const node = doc.nodes[ln.id];
      if (!node || node.parentId === null) {
        const centerX = ln.x + ln.width / 2;
        const side: Side =
          doc.defaultLayout === 'horizontal-left'
            ? 'left'
            : doc.defaultLayout === 'horizontal-right' || doc.defaultLayout === 'vertical-down'
              ? 'right'
              : worldPoint.x < centerX
                ? 'left'
                : 'right';
        return { type: 'inside', targetId: ln.id, side };
      }

      const relY = (worldPoint.y - ln.y) / Math.max(1, ln.height);
      if (relY < 0.28) return { type: 'before', targetId: ln.id };
      if (relY > 0.72) return { type: 'after', targetId: ln.id };
      return { type: 'inside', targetId: ln.id };
    }
  }

  return { type: 'canvas', worldPoint };
}

export function findSmartDropTarget(
  worldPoint: { x: number; y: number },
  draggedIds: Set<string>,
  layout: LayoutResult,
  doc: MindDocument,
): DropTarget {
  const direct = findDropTarget(worldPoint, draggedIds, layout, doc);
  if (direct.type !== 'canvas' || doc.smartLayout === false) {
    return direct;
  }

  // Exclude dragged nodes and their descendants
  const excluded = new Set<string>(draggedIds);
  for (const id of draggedIds) {
    const stack = [id];
    while (stack.length > 0) {
      const curr = stack.pop()!;
      const n = doc.nodes[curr];
      if (!n) continue;
      for (const cid of n.children) {
        excluded.add(cid);
        stack.push(cid);
      }
    }
  }

  let bestNode: LayoutNode | null = null;
  let bestDist = 115;

  for (const ln of Object.values(layout.nodes)) {
    if (ln.hidden || excluded.has(ln.id)) continue;
    const cx = Math.max(ln.x, Math.min(worldPoint.x, ln.x + ln.width));
    const cy = Math.max(ln.y, Math.min(worldPoint.y, ln.y + ln.height));
    const dist = Math.hypot(worldPoint.x - cx, worldPoint.y - cy);
    if (dist < bestDist) {
      bestDist = dist;
      bestNode = ln;
    }
  }

  if (!bestNode) {
    return direct;
  }

  const targetModel = doc.nodes[bestNode.id];
  if (!targetModel || targetModel.parentId === null) {
    const centerX = bestNode.x + bestNode.width / 2;
    const side: Side =
      doc.defaultLayout === 'horizontal-left'
        ? 'left'
        : doc.defaultLayout === 'horizontal-right' || doc.defaultLayout === 'vertical-down'
          ? 'right'
          : worldPoint.x < centerX
            ? 'left'
            : 'right';
    return { type: 'inside', targetId: bestNode.id, side };
  }

  const centerX = bestNode.x + bestNode.width / 2;
  const centerY = bestNode.y + bestNode.height / 2;
  if (Math.abs(worldPoint.x - centerX) <= bestNode.width / 2 + 95) {
    return {
      type: worldPoint.y < centerY ? 'before' : 'after',
      targetId: bestNode.id,
    };
  }

  return { type: 'inside', targetId: bestNode.id };
}

export type { BranchStyle };
