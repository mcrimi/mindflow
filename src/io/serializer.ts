import {
  DEFAULT_TASK_OPTIONS,
  createId,
  createNodeRecord,
  normalizeCanvasBackground,
  normalizeFontPreset,
  normalizeThemeId,
} from '../model/defaults';
import { MindDocument, MindNode } from '../model/types';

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
    viewport: obj.viewport ?? { x: 0, y: 0, zoom: 1 },
    metadata: obj.metadata,
  };
}
