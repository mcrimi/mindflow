import { DrawingStroke, StrokePoint, StrokeTool } from '../model/types';

export interface StrokeBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
}

export interface RenderedStrokeGeometry {
  kind: 'fill' | 'stroke' | 'pencil' | 'shape';
  /** Primary SVG path d string (for fill, stroke, pencil, or shape body). */
  d: string;
  /** Optional secondary path (arrowhead for arrow, texture pass for pencil). */
  secondaryD?: string;
  strokeWidth: number;
  opacity: number;
  lineCap?: 'round' | 'butt' | 'square';
  lineJoin?: 'round' | 'miter' | 'bevel';
  isHighlighter?: boolean;
  isPencil?: boolean;
}

export function isShapeTool(tool: StrokeTool): boolean {
  return tool === 'line' || tool === 'arrow' || tool === 'rectangle' || tool === 'ellipse';
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function dist(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(bx - ax, by - ay);
}

function fmt(n: number): string {
  return Number.isFinite(n) ? n.toFixed(2) : '0';
}

/**
 * Constrain shape end-point when holding Shift:
 * - line / arrow: snap to nearest 15-degree angle
 * - rectangle / ellipse: lock to 1:1 square / circle
 */
export function constrainShapeEndpoint(
  tool: StrokeTool,
  start: StrokePoint,
  end: StrokePoint,
  shiftHeld: boolean,
): StrokePoint {
  if (!shiftHeld) return end;
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  if (tool === 'line' || tool === 'arrow') {
    const len = Math.hypot(dx, dy);
    if (len < 1e-4) return end;
    const step = Math.PI / 12; // 15°
    const angle = Math.round(Math.atan2(dy, dx) / step) * step;
    return {
      ...end,
      x: start.x + Math.cos(angle) * len,
      y: start.y + Math.sin(angle) * len,
    };
  }
  if (tool === 'rectangle' || tool === 'ellipse') {
    const side = Math.max(Math.abs(dx), Math.abs(dy));
    return {
      ...end,
      x: start.x + Math.sign(dx || 1) * side,
      y: start.y + Math.sign(dy || 1) * side,
    };
  }
  return end;
}

/**
 * Exponential streamline smoother to eliminate trackpad/mouse micro-jitter
 * while preserving crisp intentional corners.
 */
export function smoothStrokePoints(
  points: StrokePoint[],
  streamline = 0.42,
): StrokePoint[] {
  if (points.length <= 2) return points;
  const t = clamp(1 - streamline * 0.72, 0.22, 0.95);
  const out: StrokePoint[] = [{ ...points[0] }];
  for (let i = 1; i < points.length; i += 1) {
    const prev = out[out.length - 1];
    const curr = points[i];
    const d = dist(prev.x, prev.y, curr.x, curr.y);
    // Keep very close final point, skip redundant sub-pixel samples in middle
    if (d < 0.75 && i < points.length - 1) continue;
    out.push({
      x: prev.x + (curr.x - prev.x) * t,
      y: prev.y + (curr.y - prev.y) * t,
      p: prev.p + (curr.p - prev.p) * 0.5,
      t: curr.t,
    });
  }
  // Anchor final point cleanly to user's lift location
  const lastRaw = points[points.length - 1];
  const lastOut = out[out.length - 1];
  if (dist(lastOut.x, lastOut.y, lastRaw.x, lastRaw.y) > 0.4) {
    out.push({ ...lastRaw });
  }
  return out;
}

/**
 * Detect whether a stroke carries real stylus pressure variation (Apple Pencil / Wacom)
 * vs. synthetic uniform mouse/trackpad pressure (0.5).
 */
function hasRealPressureVariation(points: StrokePoint[]): boolean {
  if (points.length < 3) return false;
  let minP = 1;
  let maxP = 0;
  for (const pt of points) {
    if (pt.p < minP) minP = pt.p;
    if (pt.p > maxP) maxP = pt.p;
  }
  return maxP - minP > 0.08;
}

/**
 * Compute per-point nib radii for fountain pen strokes.
 * Combines real stylus pressure (if present) or trackpad velocity with
 * gentle start/end nib tapers for tactile calligraphic ink flow.
 */
function computeFountainRadii(points: StrokePoint[], baseSize: number): number[] {
  const n = points.length;
  if (n === 0) return [];
  const half = Math.max(0.5, baseSize * 0.56);
  if (n === 1) return [half * 1.05];

  const useHardwarePressure = hasRealPressureVariation(points);
  const cumLen: number[] = [0];
  for (let i = 1; i < n; i += 1) {
    cumLen.push(cumLen[i - 1] + dist(points[i - 1].x, points[i - 1].y, points[i].x, points[i].y));
  }
  const totalLen = cumLen[n - 1];

  const startTaperDist = Math.min(18, totalLen * 0.25);
  const endTaperDist = Math.min(24, totalLen * 0.32);

  const radii: number[] = new Array(n);
  let smoothedPressure = useHardwarePressure ? points[0].p : 0.62;

  for (let i = 0; i < n; i += 1) {
    let targetPressure = 0.62;
    if (useHardwarePressure) {
      targetPressure = clamp(points[i].p, 0.12, 1);
    } else if (i > 0) {
      const ds = cumLen[i] - cumLen[i - 1];
      const dt = Math.max(6, points[i].t - points[i - 1].t);
      const velocity = ds / dt; // world px per ms (~0.05 slow .. ~2.2 fast)
      // Slower strokes pool richer ink; fast sweeps thin gracefully
      targetPressure = clamp(1.0 - velocity * 0.42, 0.34, 1.0);
    }
    smoothedPressure = smoothedPressure * 0.68 + targetPressure * 0.32;

    let r = half * (0.48 + smoothedPressure * 0.88);

    // Gentle calligraphy start & exit tapers
    if (startTaperDist > 1 && cumLen[i] < startTaperDist) {
      const k = cumLen[i] / startTaperDist;
      r *= 0.45 + 0.55 * Math.sin((k * Math.PI) / 2);
    }
    const distFromEnd = totalLen - cumLen[i];
    if (endTaperDist > 1 && distFromEnd < endTaperDist) {
      const k = distFromEnd / endTaperDist;
      r *= 0.24 + 0.76 * Math.sin((k * Math.PI) / 2);
    }

    radii[i] = Math.max(0.32, r);
  }
  return radii;
}

/**
 * Generates a closed smooth SVG outline path for a variable-width calligraphic stroke.
 */
export function buildFountainOutlinePath(rawPoints: StrokePoint[], baseSize: number): string {
  const pts = smoothStrokePoints(rawPoints, 0.46);
  if (pts.length === 0) return '';

  // Single dot / tap -> crisp filled ink dot
  if (pts.length === 1 || (pts.length === 2 && dist(pts[0].x, pts[0].y, pts[1].x, pts[1].y) < 1.2)) {
    const p = pts[0];
    const r = Math.max(0.9, baseSize * 0.58);
    return `M ${fmt(p.x - r)} ${fmt(p.y)} A ${fmt(r)} ${fmt(r)} 0 1 0 ${fmt(p.x + r)} ${fmt(p.y)} A ${fmt(r)} ${fmt(r)} 0 1 0 ${fmt(p.x - r)} ${fmt(p.y)} Z`;
  }

  const radii = computeFountainRadii(pts, baseSize);
  const left: { x: number; y: number }[] = [];
  const right: { x: number; y: number }[] = [];

  for (let i = 0; i < pts.length; i += 1) {
    const prev = pts[Math.max(0, i - 1)];
    const next = pts[Math.min(pts.length - 1, i + 1)];
    let tx = next.x - prev.x;
    let ty = next.y - prev.y;
    const len = Math.hypot(tx, ty);
    if (len < 1e-5) {
      tx = 1;
      ty = 0;
    } else {
      tx /= len;
      ty /= len;
    }
    const nx = -ty;
    const ny = tx;
    const r = radii[i];
    left.push({ x: pts[i].x + nx * r, y: pts[i].y + ny * r });
    right.push({ x: pts[i].x - nx * r, y: pts[i].y - ny * r });
  }

  const parts: string[] = [];
  parts.push(`M ${fmt(left[0].x)} ${fmt(left[0].y)}`);

  // Smooth left contour via quadratic midpoints
  for (let i = 1; i < left.length - 1; i += 1) {
    const mx = (left[i].x + left[i + 1].x) / 2;
    const my = (left[i].y + left[i + 1].y) / 2;
    parts.push(`Q ${fmt(left[i].x)} ${fmt(left[i].y)} ${fmt(mx)} ${fmt(my)}`);
  }
  const lastL = left[left.length - 1];
  const lastR = right[right.length - 1];
  const lastP = pts[pts.length - 1];
  parts.push(`L ${fmt(lastL.x)} ${fmt(lastL.y)}`);

  // Rounded endcap
  const endTx = lastP.x - pts[pts.length - 2].x;
  const endTy = lastP.y - pts[pts.length - 2].y;
  const endLen = Math.hypot(endTx, endTy) || 1;
  const endTipX = lastP.x + (endTx / endLen) * radii[radii.length - 1] * 0.9;
  const endTipY = lastP.y + (endTy / endLen) * radii[radii.length - 1] * 0.9;
  parts.push(`Q ${fmt(endTipX)} ${fmt(endTipY)} ${fmt(lastR.x)} ${fmt(lastR.y)}`);

  // Smooth right contour in reverse
  for (let i = right.length - 2; i >= 1; i -= 1) {
    const mx = (right[i].x + right[i - 1].x) / 2;
    const my = (right[i].y + right[i - 1].y) / 2;
    parts.push(`Q ${fmt(right[i].x)} ${fmt(right[i].y)} ${fmt(mx)} ${fmt(my)}`);
  }
  parts.push(`L ${fmt(right[0].x)} ${fmt(right[0].y)}`);

  // Rounded startcap
  const startTx = pts[0].x - pts[1].x;
  const startTy = pts[0].y - pts[1].y;
  const startLen = Math.hypot(startTx, startTy) || 1;
  const startTipX = pts[0].x + (startTx / startLen) * radii[0] * 0.9;
  const startTipY = pts[0].y + (startTy / startLen) * radii[0] * 0.9;
  parts.push(`Q ${fmt(startTipX)} ${fmt(startTipY)} ${fmt(left[0].x)} ${fmt(left[0].y)}`);
  parts.push('Z');

  return parts.join(' ');
}

/**
 * Generates a smooth quadratic centerline SVG path (used by fineliner, pencil, highlighter).
 */
export function buildSmoothCenterlinePath(
  rawPoints: StrokePoint[],
  streamline = 0.34,
): string {
  const pts = smoothStrokePoints(rawPoints, streamline);
  if (pts.length === 0) return '';
  if (pts.length === 1) {
    const p = pts[0];
    return `M ${fmt(p.x)} ${fmt(p.y)} L ${fmt(p.x + 0.01)} ${fmt(p.y + 0.01)}`;
  }
  if (pts.length === 2) {
    return `M ${fmt(pts[0].x)} ${fmt(pts[0].y)} L ${fmt(pts[1].x)} ${fmt(pts[1].y)}`;
  }

  const parts: string[] = [`M ${fmt(pts[0].x)} ${fmt(pts[0].y)}`];
  for (let i = 1; i < pts.length - 1; i += 1) {
    const mx = (pts[i].x + pts[i + 1].x) / 2;
    const my = (pts[i].y + pts[i + 1].y) / 2;
    parts.push(`Q ${fmt(pts[i].x)} ${fmt(pts[i].y)} ${fmt(mx)} ${fmt(my)}`);
  }
  const last = pts[pts.length - 1];
  parts.push(`L ${fmt(last.x)} ${fmt(last.y)}`);
  return parts.join(' ');
}

/** Deterministic fast hash for organic pencil grain offsets (zero re-render jitter). */
function seededJitter(seed: number, idx: number): number {
  const x = Math.sin(seed * 12.9898 + idx * 78.233) * 43758.5453;
  return (x - Math.floor(x)) * 2 - 1;
}

function hashId(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i += 1) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) % 10000;
}

function buildPencilGrainPath(rawPoints: StrokePoint[], size: number, id: string): string {
  const pts = smoothStrokePoints(rawPoints, 0.25);
  if (pts.length < 2) return '';
  const seed = hashId(id);
  const spread = Math.max(0.7, size * 0.45);
  const shifted: StrokePoint[] = pts.map((pt, i) => ({
    ...pt,
    x: pt.x + seededJitter(seed, i * 2) * spread,
    y: pt.y + seededJitter(seed, i * 2 + 1) * spread,
  }));
  return buildSmoothCenterlinePath(shifted, 0.15);
}

/**
 * Generates clean geometric ink paths for shape assist tools (line, arrow, rectangle, ellipse).
 */
export function buildShapeAssistPaths(
  tool: StrokeTool,
  start: StrokePoint,
  end: StrokePoint,
  size: number,
): { d: string; secondaryD?: string } {
  const x1 = start.x;
  const y1 = start.y;
  const x2 = end.x;
  const y2 = end.y;

  if (tool === 'line') {
    return { d: `M ${fmt(x1)} ${fmt(y1)} L ${fmt(x2)} ${fmt(y2)}` };
  }

  if (tool === 'arrow') {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    const shaft = `M ${fmt(x1)} ${fmt(y1)} L ${fmt(x2)} ${fmt(y2)}`;
    if (len < 4) return { d: shaft };
    const angle = Math.atan2(dy, dx);
    const headLen = Math.min(len * 0.45, Math.max(10, size * 4.4));
    const spread = Math.PI / 6.2; // ~29°
    const lx = x2 - headLen * Math.cos(angle - spread);
    const ly = y2 - headLen * Math.sin(angle - spread);
    const rx = x2 - headLen * Math.cos(angle + spread);
    const ry = y2 - headLen * Math.sin(angle + spread);
    return {
      d: shaft,
      secondaryD: `M ${fmt(lx)} ${fmt(ly)} L ${fmt(x2)} ${fmt(y2)} L ${fmt(rx)} ${fmt(ry)}`,
    };
  }

  if (tool === 'rectangle') {
    const minX = Math.min(x1, x2);
    const minY = Math.min(y1, y2);
    const maxX = Math.max(x1, x2);
    const maxY = Math.max(y1, y2);
    return {
      d: `M ${fmt(minX)} ${fmt(minY)} L ${fmt(maxX)} ${fmt(minY)} L ${fmt(maxX)} ${fmt(maxY)} L ${fmt(minX)} ${fmt(maxY)} Z`,
    };
  }

  // ellipse
  const cx = (x1 + x2) / 2;
  const cy = (y1 + y2) / 2;
  const rx = Math.max(0.5, Math.abs(x2 - x1) / 2);
  const ry = Math.max(0.5, Math.abs(y2 - y1) / 2);
  return {
    d: `M ${fmt(cx - rx)} ${fmt(cy)} A ${fmt(rx)} ${fmt(ry)} 0 1 0 ${fmt(cx + rx)} ${fmt(cy)} A ${fmt(rx)} ${fmt(ry)} 0 1 0 ${fmt(cx - rx)} ${fmt(cy)} Z`,
  };
}

/**
 * Shared render descriptor consumed by both live interactive SVG canvas
 * and headless SVG / PNG / PDF exporters so output is 100% identical.
 */
export function getStrokeRenderData(stroke: DrawingStroke): RenderedStrokeGeometry {
  const { tool, size, points, id } = stroke;

  if (isShapeTool(tool)) {
    const start = points[0];
    const end = points[points.length - 1] ?? start;
    if (!start) {
      return { kind: 'shape', d: '', strokeWidth: size, opacity: 1 };
    }
    const { d, secondaryD } = buildShapeAssistPaths(tool, start, end, size);
    return {
      kind: 'shape',
      d,
      secondaryD,
      strokeWidth: Math.max(1.2, size * 0.9),
      opacity: 0.96,
      lineCap: 'round',
      lineJoin: tool === 'rectangle' ? 'miter' : 'round',
    };
  }

  if (tool === 'fountain') {
    return {
      kind: 'fill',
      d: buildFountainOutlinePath(points, size),
      strokeWidth: size,
      opacity: 0.96,
    };
  }

  if (tool === 'highlighter') {
    return {
      kind: 'stroke',
      d: buildSmoothCenterlinePath(points, 0.5),
      strokeWidth: Math.max(12, size * 5.2),
      opacity: 0.22,
      lineCap: 'butt',
      lineJoin: 'round',
      isHighlighter: true,
    };
  }

  if (tool === 'pencil') {
    return {
      kind: 'pencil',
      d: buildSmoothCenterlinePath(points, 0.3),
      secondaryD: buildPencilGrainPath(points, size, id),
      strokeWidth: Math.max(1.1, size * 0.85),
      opacity: 0.72,
      lineCap: 'round',
      lineJoin: 'round',
      isPencil: true,
    };
  }

  // fineliner
  return {
    kind: 'stroke',
    d: buildSmoothCenterlinePath(points, 0.34),
    strokeWidth: Math.max(0.9, size * 0.78),
    opacity: 0.96,
    lineCap: 'round',
    lineJoin: 'round',
  };
}

/**
 * Compute world-space axis-aligned bounding box of a single stroke.
 */
export function getStrokeBounds(stroke: DrawingStroke): StrokeBounds {
  if (stroke.points.length === 0) {
    return { minX: 0, minY: 0, maxX: 0, maxY: 0, width: 0, height: 0 };
  }
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const pt of stroke.points) {
    if (pt.x < minX) minX = pt.x;
    if (pt.y < minY) minY = pt.y;
    if (pt.x > maxX) maxX = pt.x;
    if (pt.y > maxY) maxY = pt.y;
  }
  const pad = stroke.tool === 'highlighter' ? Math.max(8, stroke.size * 2.8) : Math.max(3, stroke.size * 1.1);
  minX -= pad;
  minY -= pad;
  maxX += pad;
  maxY += pad;
  return {
    minX,
    minY,
    maxX,
    maxY,
    width: Math.max(1, maxX - minX),
    height: Math.max(1, maxY - minY),
  };
}

export function getStrokesBounds(strokes: DrawingStroke[]): StrokeBounds | null {
  if (strokes.length === 0) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const st of strokes) {
    const b = getStrokeBounds(st);
    if (b.minX < minX) minX = b.minX;
    if (b.minY < minY) minY = b.minY;
    if (b.maxX > maxX) maxX = b.maxX;
    if (b.maxY > maxY) maxY = b.maxY;
  }
  return {
    minX,
    minY,
    maxX,
    maxY,
    width: Math.max(1, maxX - minX),
    height: Math.max(1, maxY - minY),
  };
}

function pointToSegmentDist(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
): number {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-6) return Math.hypot(px - ax, py - ay);
  const t = clamp(((px - ax) * dx + (py - ay) * dy) / lenSq, 0, 1);
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

/**
 * Sample stroke contour segments for accurate eraser hit-testing & lasso containment.
 */
function sampleStrokeOutlinePoints(stroke: DrawingStroke): { x: number; y: number }[] {
  const pts = stroke.points;
  if (pts.length === 0) return [];
  if (stroke.tool === 'rectangle' && pts.length >= 2) {
    const a = pts[0];
    const b = pts[pts.length - 1];
    const minX = Math.min(a.x, b.x);
    const minY = Math.min(a.y, b.y);
    const maxX = Math.max(a.x, b.x);
    const maxY = Math.max(a.y, b.y);
    return [
      { x: minX, y: minY },
      { x: maxX, y: minY },
      { x: maxX, y: maxY },
      { x: minX, y: maxY },
      { x: minX, y: minY },
    ];
  }
  if (stroke.tool === 'ellipse' && pts.length >= 2) {
    const a = pts[0];
    const b = pts[pts.length - 1];
    const cx = (a.x + b.x) / 2;
    const cy = (a.y + b.y) / 2;
    const rx = Math.abs(b.x - a.x) / 2;
    const ry = Math.abs(b.y - a.y) / 2;
    const sampled: { x: number; y: number }[] = [];
    const steps = 28;
    for (let i = 0; i <= steps; i += 1) {
      const ang = (i / steps) * Math.PI * 2;
      sampled.push({ x: cx + Math.cos(ang) * rx, y: cy + Math.sin(ang) * ry });
    }
    return sampled;
  }
  return pts;
}

/**
 * Check whether an eraser point `(px, py)` with world-space `radius` touches `stroke`.
 */
export function doesPointHitStroke(
  stroke: DrawingStroke,
  px: number,
  py: number,
  radius: number,
): boolean {
  const b = getStrokeBounds(stroke);
  const hitRadius =
    radius + (stroke.tool === 'highlighter' ? Math.max(6, stroke.size * 2.5) : stroke.size * 0.7);
  if (
    px < b.minX - hitRadius ||
    px > b.maxX + hitRadius ||
    py < b.minY - hitRadius ||
    py > b.maxY + hitRadius
  ) {
    return false;
  }

  const sampled = sampleStrokeOutlinePoints(stroke);
  if (sampled.length === 0) return false;
  if (sampled.length === 1) {
    return dist(px, py, sampled[0].x, sampled[0].y) <= hitRadius;
  }
  for (let i = 0; i < sampled.length - 1; i += 1) {
    const d = pointToSegmentDist(
      px,
      py,
      sampled[i].x,
      sampled[i].y,
      sampled[i + 1].x,
      sampled[i + 1].y,
    );
    if (d <= hitRadius) return true;
  }
  return false;
}

/**
 * Ray-casting point-in-polygon test for freehand Ink Lasso selection.
 */
export function isPointInPolygon(
  px: number,
  py: number,
  polygon: { x: number; y: number }[],
): boolean {
  if (polygon.length < 3) return false;
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i, i += 1) {
    const xi = polygon[i].x;
    const yi = polygon[i].y;
    const xj = polygon[j].x;
    const yj = polygon[j].y;
    const intersect =
      yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Returns true if a stroke is captured by a freehand lasso polygon
 * (at least 40% of its outline points or its visual center are inside).
 */
export function isStrokeInsideLasso(
  stroke: DrawingStroke,
  lassoPolygon: { x: number; y: number }[],
): boolean {
  if (lassoPolygon.length < 3) return false;
  const sampled = sampleStrokeOutlinePoints(stroke);
  if (sampled.length === 0) return false;
  let insideCount = 0;
  for (const pt of sampled) {
    if (isPointInPolygon(pt.x, pt.y, lassoPolygon)) insideCount += 1;
  }
  if (insideCount / sampled.length >= 0.4) return true;
  const b = getStrokeBounds(stroke);
  return isPointInPolygon((b.minX + b.maxX) / 2, (b.minY + b.maxY) / 2, lassoPolygon);
}
