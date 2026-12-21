import { MindDocument } from '../model/types';
import { LayoutNode, LayoutResult } from './engine';

export type NavDirection = 'up' | 'down' | 'left' | 'right';

export interface NavOptions {
  lastVisitedChildByParent?: Record<string, string>;
}

function centerOf(ln: LayoutNode): { x: number; y: number } {
  return { x: ln.x + ln.width / 2, y: ln.y + ln.height / 2 };
}

function pickPreferredChild(
  key: string,
  candidates: string[],
  lastVisited?: Record<string, string>,
): string {
  const remembered = lastVisited?.[key];
  if (remembered && candidates.includes(remembered)) {
    return remembered;
  }
  return candidates[Math.floor(candidates.length / 2)];
}

export function findSpatialNeighbor(
  doc: MindDocument,
  layout: LayoutResult,
  currentId: string,
  direction: NavDirection,
  options: NavOptions = {},
): string | null {
  const current = doc.nodes[currentId];
  const currentLayout = layout.nodes[currentId];
  if (!current || !currentLayout || currentLayout.hidden) return null;

  const isVerticalLayout = doc.defaultLayout === 'vertical-down';
  const lastVisited = options.lastVisitedChildByParent;

  // Logical tree navigation first (predictable parent / remembered-child / sibling / cousin walking)
  if (!isVerticalLayout) {
    if (current.parentId === null) {
      const visibleChildren = current.folded
        ? []
        : current.children.filter((cid) => layout.nodes[cid] && !layout.nodes[cid].hidden);

      if (direction === 'right') {
        const rightChildren = visibleChildren.filter((cid) => layout.nodes[cid].side === 'right');
        if (rightChildren.length > 0) {
          return pickPreferredChild(`${currentId}:right`, rightChildren, lastVisited);
        }
      }
      if (direction === 'left') {
        const leftChildren = visibleChildren.filter((cid) => layout.nodes[cid].side === 'left');
        if (leftChildren.length > 0) {
          return pickPreferredChild(`${currentId}:left`, leftChildren, lastVisited);
        }
      }
    } else {
      const side = currentLayout.side;
      const forwardDir: NavDirection = side === 'right' ? 'right' : 'left';
      const backDir: NavDirection = side === 'right' ? 'left' : 'right';

      if (direction === forwardDir) {
        const visibleChildren = current.folded
          ? []
          : current.children.filter((cid) => layout.nodes[cid] && !layout.nodes[cid].hidden);
        if (visibleChildren.length > 0) {
          return pickPreferredChild(currentId, visibleChildren, lastVisited);
        }
      }

      if (direction === backDir) {
        return current.parentId;
      }

      if (direction === 'up' || direction === 'down') {
        const parent = doc.nodes[current.parentId];
        if (parent) {
          const sameSideSiblings = parent.children.filter((cid) => {
            const ln = layout.nodes[cid];
            return ln && !ln.hidden && ln.side === side;
          });
          const idx = sameSideSiblings.indexOf(currentId);
          if (idx !== -1) {
            const nextIdx = direction === 'up' ? idx - 1 : idx + 1;
            if (nextIdx >= 0 && nextIdx < sameSideSiblings.length) {
              return sameSideSiblings[nextIdx];
            }
          }
        }

        // Seamless cousin column walking at same depth and side before geometric fallback
        const curCy = currentLayout.y + currentLayout.height / 2;
        let bestCousin: string | null = null;
        let bestDy = Infinity;
        for (const ln of Object.values(layout.nodes)) {
          if (
            ln.id === currentId ||
            ln.hidden ||
            ln.rootId !== currentLayout.rootId ||
            ln.depth !== currentLayout.depth ||
            ln.side !== side
          ) {
            continue;
          }
          const cy = ln.y + ln.height / 2;
          const dy = direction === 'down' ? cy - curCy : curCy - cy;
          if (dy > 4 && dy < bestDy) {
            bestDy = dy;
            bestCousin = ln.id;
          }
        }
        if (bestCousin) return bestCousin;
      }
    }
  } else {
    // Vertical top-down layout logical navigation
    if (direction === 'down') {
      const visibleChildren = current.folded
        ? []
        : current.children.filter((cid) => layout.nodes[cid] && !layout.nodes[cid].hidden);
      if (visibleChildren.length > 0) {
        return pickPreferredChild(currentId, visibleChildren, lastVisited);
      }
    }
    if (direction === 'up' && current.parentId) {
      return current.parentId;
    }
    if ((direction === 'left' || direction === 'right') && current.parentId) {
      const parent = doc.nodes[current.parentId];
      if (parent) {
        const siblings = parent.children.filter((cid) => layout.nodes[cid] && !layout.nodes[cid].hidden);
        const idx = siblings.indexOf(currentId);
        if (idx !== -1) {
          const nextIdx = direction === 'left' ? idx - 1 : idx + 1;
          if (nextIdx >= 0 && nextIdx < siblings.length) {
            return siblings[nextIdx];
          }
        }
      }

      // Cousin row walking at same depth in vertical-down mode
      const curCx = currentLayout.x + currentLayout.width / 2;
      let bestCousin: string | null = null;
      let bestDx = Infinity;
      for (const ln of Object.values(layout.nodes)) {
        if (
          ln.id === currentId ||
          ln.hidden ||
          ln.rootId !== currentLayout.rootId ||
          ln.depth !== currentLayout.depth
        ) {
          continue;
        }
        const cx = ln.x + ln.width / 2;
        const dx = direction === 'right' ? cx - curCx : curCx - cx;
        if (dx > 4 && dx < bestDx) {
          bestDx = dx;
          bestCousin = ln.id;
        }
      }
      if (bestCousin) return bestCousin;
    }
  }

  // Fallback: geometric nearest visible neighbor in requested direction (works across multiple roots)
  const origin = centerOf(currentLayout);
  let bestId: string | null = null;
  let bestScore = Infinity;

  for (const ln of Object.values(layout.nodes)) {
    if (ln.id === currentId || ln.hidden) continue;
    const c = centerOf(ln);
    const dx = c.x - origin.x;
    const dy = c.y - origin.y;

    let primary = 0;
    let secondary = 0;
    if (direction === 'right') {
      if (dx <= 6) continue;
      primary = dx;
      secondary = Math.abs(dy);
    } else if (direction === 'left') {
      if (dx >= -6) continue;
      primary = -dx;
      secondary = Math.abs(dy);
    } else if (direction === 'down') {
      if (dy <= 6) continue;
      primary = dy;
      secondary = Math.abs(dx);
    } else {
      if (dy >= -6) continue;
      primary = -dy;
      secondary = Math.abs(dx);
    }

    const conePenalty = secondary > primary * 1.4 ? secondary * 4 : 0;
    const score = primary + secondary * 2.1 + conePenalty;
    if (score < bestScore) {
      bestScore = score;
      bestId = ln.id;
    }
  }

  return bestId;
}
