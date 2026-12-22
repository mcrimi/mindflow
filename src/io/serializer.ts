import {
  DEFAULT_TASK_OPTIONS,
  createId,
  createNodeRecord,
  normalizeCanvasBackground,
  normalizeFontPreset,
  normalizeThemeId,
} from '../model/defaults';
import { DrawingStroke, InkTone, MindDocument, MindNode, StrokePoint, StrokeTool } from '../model/types';

const VALID_STROKE_TOOLS = new Set<StrokeTool>([
  'fountain',
  'fineliner',
  'pencil',
  'highlighter',
  'line',
  'arrow',
  'rectangle',
  'ellipse',
]);

const VALID_INK_TONES = new Set<InkTone>(['ink', 'graphite', 'light', 'red']);

function sanitizeStrokes(raw: unknown): DrawingStroke[] {
  if (!Array.isArray(raw)) return [];
  const out: DrawingStroke[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const s = item as Partial<DrawingStroke>;
    const tool: StrokeTool = VALID_STROKE_TOOLS.has(s.tool as StrokeTool)
      ? (s.tool as StrokeTool)
      : 'fountain';
    const tone: InkTone = VALID_INK_TONES.has(s.tone as InkTone) ? (s.tone as InkTone) : 'ink';
    const size = typeof s.size === 'number' && Number.isFinite(s.size) ? Math.max(0.5, Math.min(60, s.size)) : 2.4;
    if (!Array.isArray(s.points) || s.points.length === 0) continue;
    const points: StrokePoint[] = [];
    for (const pt of s.points) {
      if (!pt || typeof pt !== 'object') continue;
      const p = pt as Partial<StrokePoint>;
      if (typeof p.x !== 'number' || typeof p.y !== 'number') continue;
      if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) continue;
      points.push({
        x: p.x,
        y: p.y,
        p: typeof p.p === 'number' && Number.isFinite(p.p) ? Math.max(0.05, Math.min(1, p.p)) : 0.5,
        t: typeof p.t === 'number' && Number.isFinite(p.t) ? p.t : 0,
      });
    }
    if (points.length === 0) continue;
    out.push({
      id: typeof s.id === 'string' && s.id ? s.id : createId('stroke'),
      tool,
      tone,
      size,
      points,
      createdAt: typeof s.createdAt === 'string' ? s.createdAt : new Date().toISOString(),
    });
  }
  return out;
}

export function serializeDocument(doc: MindDocument): string {
  return JSON.stringify(doc, null, 2) + '\n';
}

export function deserializeDocument(raw: string): MindDocument {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('Invalid MindFlow file: malformed JSON');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Invalid MindFlow file: expected JSON object');
  }

  const obj = parsed as Partial<MindDocument>;
  if (obj.version !== 1) {
    throw new Error(`Unsupported MindFlow document version: ${String(obj.version)}`);
  }
  if (!obj.nodes || typeof obj.nodes !== 'object' || !Array.isArray(obj.roots)) {
    throw new Error('Invalid MindFlow file: missing roots or nodes');
  }

  const nodes: Record<string, MindNode> = {};
  for (const [id, rawNode] of Object.entries(obj.nodes)) {
    if (!rawNode || typeof rawNode !== 'object') continue;
    const n = rawNode as MindNode;
    nodes[id] = {
      ...n,
      id: n.id || id,
      parentId: n.parentId ?? null,
      children: Array.isArray(n.children) ? n.children : [],
      title: typeof n.title === 'string' ? n.title : 'Untitled',
      tagIds: Array.isArray(n.tagIds) ? n.tagIds : [],
      createdAt: n.createdAt ?? new Date().toISOString(),
      updatedAt: n.updatedAt ?? new Date().toISOString(),
    };
  }

  let roots = obj.roots.filter((rid) => Boolean(nodes[rid]));
  if (roots.length === 0) {
    const fallback = createNodeRecord(obj.title || 'Central Topic', null, {
      position: { x: 0, y: 0 },
    });
    nodes[fallback.id] = fallback;
    roots = [fallback.id];
  }

  // Clean dangling child references
  for (const node of Object.values(nodes)) {
    node.children = node.children.filter((cid) => Boolean(nodes[cid]) && cid !== node.id);
  }

  const now = new Date().toISOString();
  return {
    version: 1,
    id: obj.id ?? createId('doc'),
    title: typeof obj.title === 'string' && obj.title.trim() ? obj.title : 'Untitled Map',
    createdAt: obj.createdAt ?? now,
    updatedAt: obj.updatedAt ?? now,
    themeId: normalizeThemeId(obj.themeId),
    fontPreset: normalizeFontPreset(obj.fontPreset),
    mapSkin: obj.mapSkin ?? 'cards',
    density: obj.density ?? 'balanced',
    taskOptions: obj.taskOptions
      ? { ...DEFAULT_TASK_OPTIONS, ...obj.taskOptions }
      : { ...DEFAULT_TASK_OPTIONS },
    defaultLayout: obj.defaultLayout ?? 'horizontal-balanced',
    branchStyle: obj.branchStyle ?? 'organic',
    canvasBackground: normalizeCanvasBackground(obj.canvasBackground),
    smartLayout: obj.smartLayout ?? true,
    roots,
    nodes,
    connections: obj.connections && typeof obj.connections === 'object' ? obj.connections : {},
    tags: obj.tags && typeof obj.tags === 'object' ? obj.tags : {},
    strokes: sanitizeStrokes(obj.strokes),
    viewport: obj.viewport ?? { x: 0, y: 0, zoom: 1 },
    metadata: obj.metadata,
  };
}
