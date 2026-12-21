import { BranchStyle } from '../model/types';
import { LayoutBranch, LayoutNode } from './engine';

export interface BranchRenderShape {
  kind: 'fill' | 'stroke';
  d: string;
  strokeWidth: number;
}

export function computeBranchPath(
  branch: LayoutBranch,
  branchStyle: BranchStyle,
): BranchRenderShape {
  const { fromX, fromY, toX, toY, depth, layoutMode, toUnderline, toEndX } = branch;
  const hasUnderlineExtension =
    Boolean(toUnderline) && typeof toEndX === 'number' && layoutMode !== 'vertical-down';
  const underlineSuffix = hasUnderlineExtension
    ? ` L ${toEndX!.toFixed(1)} ${toY.toFixed(1)}`
    : '';
  const underlineStrokeWidth =
    depth === 1 ? 3.4 : depth === 2 ? 2.75 : Math.max(2.1, 2.5 - (depth - 3) * 0.15);

  if (branchStyle === 'straight') {
    return {
      kind: 'stroke',
      d: `M ${fromX.toFixed(1)} ${fromY.toFixed(1)} L ${toX.toFixed(1)} ${toY.toFixed(1)}${underlineSuffix}`,
      strokeWidth: hasUnderlineExtension
        ? underlineStrokeWidth
        : depth === 1
          ? 3
          : Math.max(1.5, 2.5 - depth * 0.22),
    };
  }

  if (branchStyle === 'orthogonal') {
    if (layoutMode === 'vertical-down') {
      const midY = fromY + (toY - fromY) * 0.5;
      const r = Math.min(10, Math.abs(toX - fromX) / 2, Math.abs(toY - fromY) / 4);
      if (Math.abs(toX - fromX) < 1) {
        return {
          kind: 'stroke',
          d: `M ${fromX.toFixed(1)} ${fromY.toFixed(1)} L ${toX.toFixed(1)} ${toY.toFixed(1)}`,
          strokeWidth: depth === 1 ? 2.8 : 2,
        };
      }
      const dirX = toX > fromX ? 1 : -1;
      return {
        kind: 'stroke',
        d: [
          `M ${fromX.toFixed(1)} ${fromY.toFixed(1)}`,
          `L ${fromX.toFixed(1)} ${(midY - r).toFixed(1)}`,
          `Q ${fromX.toFixed(1)} ${midY.toFixed(1)} ${(fromX + dirX * r).toFixed(1)} ${midY.toFixed(1)}`,
          `L ${(toX - dirX * r).toFixed(1)} ${midY.toFixed(1)}`,
          `Q ${toX.toFixed(1)} ${midY.toFixed(1)} ${toX.toFixed(1)} ${(midY + r).toFixed(1)}`,
          `L ${toX.toFixed(1)} ${toY.toFixed(1)}`,
        ].join(' '),
        strokeWidth: depth === 1 ? 2.8 : Math.max(1.6, 2.4 - depth * 0.2),
      };
    }

    const midX = fromX + (toX - fromX) * 0.5;
    const r = Math.min(10, Math.abs(toY - fromY) / 2, Math.abs(toX - fromX) / 4);
    if (Math.abs(toY - fromY) < 1) {
      return {
        kind: 'stroke',
        d: `M ${fromX.toFixed(1)} ${fromY.toFixed(1)} L ${(hasUnderlineExtension ? toEndX! : toX).toFixed(1)} ${toY.toFixed(1)}`,
        strokeWidth: hasUnderlineExtension
          ? underlineStrokeWidth
          : depth === 1
            ? 2.8
            : 2,
      };
    }
    const dirY = toY > fromY ? 1 : -1;
    return {
      kind: 'stroke',
      d: [
        `M ${fromX.toFixed(1)} ${fromY.toFixed(1)}`,
        `L ${(midX - (toX > fromX ? r : -r)).toFixed(1)} ${fromY.toFixed(1)}`,
        `Q ${midX.toFixed(1)} ${fromY.toFixed(1)} ${midX.toFixed(1)} ${(fromY + dirY * r).toFixed(1)}`,
        `L ${midX.toFixed(1)} ${(toY - dirY * r).toFixed(1)}`,
        `Q ${midX.toFixed(1)} ${toY.toFixed(1)} ${(midX + (toX > fromX ? r : -r)).toFixed(1)} ${toY.toFixed(1)}`,
        `L ${toX.toFixed(1)} ${toY.toFixed(1)}${underlineSuffix}`,
      ].join(' '),
      strokeWidth: hasUnderlineExtension
        ? underlineStrokeWidth
        : depth === 1
          ? 2.8
          : Math.max(1.6, 2.4 - depth * 0.2),
    };
  }

  // Organic MindNode Bezier curves
  if (layoutMode === 'vertical-down') {
    const dy = toY - fromY;
    const c1y = fromY + dy * 0.5;
    const c2y = toY - dy * 0.5;
    if (depth === 1) {
      // Tapered organic ribbon vertically
      const halfStart = 3.6;
      const halfEnd = 1.15;
      const d = [
        `M ${(fromX - halfStart).toFixed(1)} ${fromY.toFixed(1)}`,
        `C ${(fromX - halfStart * 0.7).toFixed(1)} ${c1y.toFixed(1)}, ${(toX - halfEnd).toFixed(1)} ${c2y.toFixed(1)}, ${(toX - halfEnd).toFixed(1)} ${toY.toFixed(1)}`,
        `L ${(toX + halfEnd).toFixed(1)} ${toY.toFixed(1)}`,
        `C ${(toX + halfEnd).toFixed(1)} ${c2y.toFixed(1)}, ${(fromX + halfStart * 0.7).toFixed(1)} ${c1y.toFixed(1)}, ${(fromX + halfStart).toFixed(1)} ${fromY.toFixed(1)}`,
        'Z',
      ].join(' ');
      return { kind: 'fill', d, strokeWidth: 0 };
    }
    return {
      kind: 'stroke',
      d: `M ${fromX.toFixed(1)} ${fromY.toFixed(1)} C ${fromX.toFixed(1)} ${c1y.toFixed(1)}, ${toX.toFixed(1)} ${c2y.toFixed(1)}, ${toX.toFixed(1)} ${toY.toFixed(1)}`,
      strokeWidth: Math.max(1.6, 2.4 - depth * 0.2),
    };
  }

  const dx = toX - fromX;

  // MindNode-grade continuous single-stroke curve flowing seamlessly into underline bar
  if (hasUnderlineExtension) {
    if (Math.abs(toY - fromY) < 0.75) {
      return {
        kind: 'stroke',
        d: `M ${fromX.toFixed(1)} ${fromY.toFixed(1)} L ${toEndX!.toFixed(1)} ${toY.toFixed(1)}`,
        strokeWidth: underlineStrokeWidth,
      };
    }
    const c1x = fromX + dx * (depth === 1 ? 0.42 : 0.48);
    const c2x = depth === 1 ? fromX + dx * 0.48 : toX - dx * 0.48;
    return {
      kind: 'stroke',
      d: `M ${fromX.toFixed(1)} ${fromY.toFixed(1)} C ${c1x.toFixed(1)} ${fromY.toFixed(1)}, ${c2x.toFixed(1)} ${toY.toFixed(1)}, ${toX.toFixed(1)} ${toY.toFixed(1)} L ${toEndX!.toFixed(1)} ${toY.toFixed(1)}`,
      strokeWidth: underlineStrokeWidth,
    };
  }

  const c1x = fromX + dx * 0.48;
  const c2x = toX - dx * 0.48;

  if (depth === 1) {
    // Tapered organic MindNode ribbon from root into level-1 card topic
    const halfStart = 3.8;
    const halfEnd = 1.15;
    const c1TopY = fromY - halfStart * 0.65;
    const c1BotY = fromY + halfStart * 0.65;
    const d = [
      `M ${fromX.toFixed(1)} ${(fromY - halfStart).toFixed(1)}`,
      `C ${c1x.toFixed(1)} ${c1TopY.toFixed(1)}, ${c2x.toFixed(1)} ${(toY - halfEnd).toFixed(1)}, ${toX.toFixed(1)} ${(toY - halfEnd).toFixed(1)}`,
      `L ${toX.toFixed(1)} ${(toY + halfEnd).toFixed(1)}`,
      `C ${c2x.toFixed(1)} ${(toY + halfEnd).toFixed(1)}, ${c1x.toFixed(1)} ${c1BotY.toFixed(1)}, ${fromX.toFixed(1)} ${(fromY + halfStart).toFixed(1)}`,
      'Z',
    ].join(' ');
    return { kind: 'fill', d, strokeWidth: 0 };
  }

  return {
    kind: 'stroke',
    d: `M ${fromX.toFixed(1)} ${fromY.toFixed(1)} C ${c1x.toFixed(1)} ${fromY.toFixed(1)}, ${c2x.toFixed(1)} ${toY.toFixed(1)}, ${toX.toFixed(1)} ${toY.toFixed(1)}`,
    strokeWidth: Math.max(1.5, 2.5 - depth * 0.22),
  };
}

export interface ConnectionGeometry {
  d: string;
  start: { x: number; y: number };
  end: { x: number; y: number };
  control: { x: number; y: number };
  midpoint: { x: number; y: number };
}

function getBoxAnchor(
  box: LayoutNode,
  towardsX: number,
  towardsY: number,
): { x: number; y: number } {
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  const dx = towardsX - cx;
  const dy = towardsY - cy;
  if (Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01) {
    return { x: cx, y: cy };
  }
  const halfW = box.width / 2 + 2;
  const halfH = box.height / 2 + 2;
  const scaleX = Math.abs(dx) > 0.001 ? halfW / Math.abs(dx) : Infinity;
  const scaleY = Math.abs(dy) > 0.001 ? halfH / Math.abs(dy) : Infinity;
  const scale = Math.min(scaleX, scaleY);
  return {
    x: cx + dx * scale,
    y: cy + dy * scale,
  };
}

export function computeConnectionPath(
  fromBox: LayoutNode,
  toBox: LayoutNode,
  controlOffset?: { dx: number; dy: number },
): ConnectionGeometry {
  const fromCenter = { x: fromBox.x + fromBox.width / 2, y: fromBox.y + fromBox.height / 2 };
  const toCenter = { x: toBox.x + toBox.width / 2, y: toBox.y + toBox.height / 2 };

  const start = getBoxAnchor(fromBox, toCenter.x, toCenter.y);
  const end = getBoxAnchor(toBox, fromCenter.x, fromCenter.y);

  const vx = end.x - start.x;
  const vy = end.y - start.y;
  const dist = Math.hypot(vx, vy) || 1;
  const nx = -vy / dist;
  const ny = vx / dist;
  const arc = Math.min(72, Math.max(26, dist * 0.24));

  const baseCx = (start.x + end.x) / 2 + nx * arc;
  const baseCy = (start.y + end.y) / 2 + ny * arc;
  const control = {
    x: baseCx + (controlOffset?.dx ?? 0),
    y: baseCy + (controlOffset?.dy ?? 0),
  };

  // Quadratic Bezier midpoint at t = 0.5
  const midpoint = {
    x: 0.25 * start.x + 0.5 * control.x + 0.25 * end.x,
    y: 0.25 * start.y + 0.5 * control.y + 0.25 * end.y,
  };

  const d = `M ${start.x.toFixed(1)} ${start.y.toFixed(1)} Q ${control.x.toFixed(1)} ${control.y.toFixed(1)} ${end.x.toFixed(1)} ${end.y.toFixed(1)}`;
  return { d, start, end, control, midpoint };
}
