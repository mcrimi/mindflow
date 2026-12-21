import JSZip from 'jszip';
import { createEmptyDocument, createNodeRecord } from '../model/defaults';
import { MindDocument, MindNode, Side } from '../model/types';

function parsePlistElement(el: Element): unknown {
  const tag = el.tagName;
  if (tag === 'dict') {
    const obj: Record<string, unknown> = {};
    const children = Array.from(el.children);
    for (let i = 0; i < children.length; i += 1) {
      if (children[i].tagName === 'key' && children[i + 1]) {
        const key = children[i].textContent ?? '';
        obj[key] = parsePlistElement(children[i + 1]);
        i += 1;
      }
    }
    return obj;
  }
  if (tag === 'array') {
    return Array.from(el.children).map(parsePlistElement);
  }
  if (tag === 'string' || tag === 'date' || tag === 'data') {
    return el.textContent ?? '';
  }
  if (tag === 'integer' || tag === 'real') {
    return Number(el.textContent ?? 0);
  }
  if (tag === 'true') return true;
  if (tag === 'false') return false;
  return el.textContent ?? null;
}

function extractMindNodeText(raw: unknown): string {
  if (typeof raw === 'string') return raw.trim();
  if (raw && typeof raw === 'object') {
    const r = raw as Record<string, unknown>;
    if (typeof r.text === 'string') return r.text.trim();
    if (typeof r.string === 'string') return r.string.trim();
  }
  return '';
}

function parsePoint(raw: unknown, fallback: { x: number; y: number }): { x: number; y: number } {
  if (typeof raw === 'string') {
    const m = raw.match(/\{\s*([-0-9.]+)\s*,\s*([-0-9.]+)\s*\}/);
    if (m) {
      return { x: Number(m[1]) || 0, y: Number(m[2]) || 0 };
    }
  }
  if (raw && typeof raw === 'object') {
    const o = raw as Record<string, unknown>;
    if (typeof o.x === 'number' && typeof o.y === 'number') {
      return { x: o.x, y: o.y };
    }
  }
  return fallback;
}

function buildMindNodeSubtree(
  rawNode: Record<string, unknown>,
  doc: MindDocument,
  parentId: string | null,
  rootIndex: number,
  siblingIndex: number,
  inheritedSide?: Side,
): MindNode {
  const title =
    extractMindNodeText(rawNode.title) ||
    extractMindNodeText(rawNode.text) ||
    'Untitled';

  const note =
    extractMindNodeText(rawNode.note) ||
    extractMindNodeText(rawNode.notes) ||
    undefined;

  const folded = Boolean(rawNode.isCollapsed || rawNode.folded);

  let task: { enabled: boolean; completed: boolean } | undefined;
  const rawTask = rawNode.task;
  if (rawTask && typeof rawTask === 'object') {
    const t = rawTask as Record<string, unknown>;
    task = {
      enabled: true,
      completed: Boolean(t.state === 1 || t.completed === true || t.isCompleted === true),
    };
  } else if (typeof rawNode.taskState === 'number') {
    task = { enabled: true, completed: rawNode.taskState === 1 };
  }

  let side: Side | undefined = undefined;
  if (parentId !== null) {
    if (rawNode.side === 'left' || rawNode.side === 'right') {
      side = rawNode.side;
    } else if (rawNode.location && typeof rawNode.location === 'string') {
      const pt = parsePoint(rawNode.location, { x: 0, y: 0 });
      side = pt.x < 0 ? 'left' : 'right';
    } else if (inheritedSide) {
      side = inheritedSide;
    } else {
      side = siblingIndex % 2 === 0 ? 'right' : 'left';
    }
  }

  const node = createNodeRecord(title, parentId, {
    side,
    notes: note || undefined,
    folded: folded || undefined,
    task,
    position:
      parentId === null
        ? parsePoint(rawNode.location, { x: 0, y: rootIndex * 340 })
        : undefined,
    style:
      parentId === null
        ? { shape: 'rounded', fontWeight: 'bold', fontSize: 17 }
        : undefined,
  });

  doc.nodes[node.id] = node;

  const rawSubnodes = Array.isArray(rawNode.subnodes)
    ? rawNode.subnodes
    : Array.isArray(rawNode.children)
      ? rawNode.children
      : [];

  rawSubnodes.forEach((childRaw, idx) => {
    if (!childRaw || typeof childRaw !== 'object') return;
    const child = buildMindNodeSubtree(
      childRaw as Record<string, unknown>,
      doc,
      node.id,
      rootIndex,
      idx,
      side,
    );
    node.children.push(child.id);
  });

  return node;
}

export function parseMindNodeContentsXml(
  xmlText: string,
  fallbackTitle = 'Imported MindNode',
): MindDocument {
  const parser = new DOMParser();
  const xml = parser.parseFromString(xmlText, 'text/xml');
  if (xml.querySelector('parsererror')) {
    throw new Error('Invalid MindNode contents.xml: XML parse error');
  }

  const rootPlistChild = xml.querySelector('plist > dict, plist > array') ?? xml.documentElement.firstElementChild;
  if (!rootPlistChild) {
    throw new Error('Invalid MindNode contents.xml: missing plist payload');
  }

  const parsed = parsePlistElement(rootPlistChild) as Record<string, unknown>;
  const mindMap =
    (parsed.mindMap as Record<string, unknown> | undefined) ?? parsed;

  const mainNodes = Array.isArray(mindMap.mainNodes)
    ? (mindMap.mainNodes as Record<string, unknown>[])
    : [];

  if (mainNodes.length === 0) {
    return createEmptyDocument(fallbackTitle);
  }

  const doc = createEmptyDocument(fallbackTitle);
  doc.roots = [];
  doc.nodes = {};

  mainNodes.forEach((rawMain, idx) => {
    const rootNode = buildMindNodeSubtree(rawMain, doc, null, idx, 0);
    doc.roots.push(rootNode.id);
  });

  doc.title = doc.nodes[doc.roots[0]]?.title || fallbackTitle;
  return doc;
}

export async function importFromMindNode(
  input: ArrayBuffer | Uint8Array | string,
  fallbackTitle = 'Imported MindNode',
): Promise<MindDocument> {
  if (typeof input === 'string') {
    return parseMindNodeContentsXml(input, fallbackTitle);
  }

  const zip = await JSZip.loadAsync(input);
  const candidates = Object.keys(zip.files).filter((name) =>
    /(^|\/)contents\.xml$/i.test(name),
  );

  if (candidates.length === 0) {
    throw new Error(
      'This .mindnode package uses a binary MindNode Next database rather than XML. Export the map as OPML (.opml) or Markdown (.md) from MindNode to import it into MindFlow.',
    );
  }

  const xmlText = await zip.file(candidates[0])!.async('string');
  return parseMindNodeContentsXml(xmlText, fallbackTitle);
}
