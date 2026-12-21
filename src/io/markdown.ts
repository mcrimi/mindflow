import {
  SWATCH_PALETTE,
  createEmptyDocument,
  createId,
  createNodeRecord,
} from '../model/defaults';
import { extractInheritableParentStyle } from '../model/graph';
import { MindDocument, MindNode, VisualTag } from '../model/types';

export interface ParsedOutlineItem {
  title: string;
  depth: number;
  task?: { enabled: boolean; completed: boolean };
  notes: string[];
  tagNames: string[];
}

function extractInlineTags(rawText: string): { cleanTitle: string; tagNames: string[] } {
  const tagNames: string[] = [];
  const cleanTitle = rawText
    .replace(/(^|\s)#([A-Za-z][A-Za-z0-9_-]*)/g, (_full, lead: string, tag: string) => {
      if (!tagNames.includes(tag)) tagNames.push(tag);
      return lead ? lead : '';
    })
    .replace(/\s{2,}/g, ' ')
    .trim();
  return { cleanTitle: cleanTitle || rawText.trim(), tagNames };
}

export function parseOutlineText(text: string): ParsedOutlineItem[] {
  const rawLines = text.replace(/\r\n/g, '\n').split('\n');
  const items: ParsedOutlineItem[] = [];
  let maxHeadingDepth = 0;

  for (const rawLine of rawLines) {
    if (!rawLine.trim()) continue;

    // Quote note attached to previous node
    const noteMatch = rawLine.match(/^\s*>\s?(.*)$/);
    if (noteMatch && items.length > 0) {
      items[items.length - 1].notes.push(noteMatch[1]);
      continue;
    }

    // Markdown heading (# ... ######)
    const headingMatch = rawLine.match(/^(#{1,6})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length - 1;
      maxHeadingDepth = Math.max(maxHeadingDepth, level);
      let body = headingMatch[2].trim();
      let task: { enabled: boolean; completed: boolean } | undefined;
      const taskMatch = body.match(/^\[( |x|X)\]\s+(.+)$/);
      if (taskMatch) {
        task = { enabled: true, completed: taskMatch[1].toLowerCase() === 'x' };
        body = taskMatch[2].trim();
      }
      const { cleanTitle, tagNames } = extractInlineTags(body);
      items.push({ title: cleanTitle, depth: level, task, notes: [], tagNames });
      continue;
    }

    // Bullet or numbered list item
    const listMatch = rawLine.match(/^(\s*)(?:[-*+]|\d+[.)])\s+(.+)$/);
    if (listMatch) {
      const indentCols = listMatch[1].replace(/\t/g, '  ').length;
      const listLevel = Math.floor(indentCols / 2);
      const baseDepth = items.some((it) => it.depth === 0 && maxHeadingDepth >= 0) && maxHeadingDepth > 0
        ? maxHeadingDepth + 1
        : items.length > 0 && rawLines.some((l) => /^#{1,6}\s+/.test(l))
          ? maxHeadingDepth + 1
          : 0;
      let body = listMatch[2].trim();
      let task: { enabled: boolean; completed: boolean } | undefined;
      const taskMatch = body.match(/^\[( |x|X)\]\s+(.+)$/);
      if (taskMatch) {
        task = { enabled: true, completed: taskMatch[1].toLowerCase() === 'x' };
        body = taskMatch[2].trim();
      }
      const { cleanTitle, tagNames } = extractInlineTags(body);
      items.push({
        title: cleanTitle,
        depth: baseDepth + listLevel,
        task,
        notes: [],
        tagNames,
      });
      continue;
    }

    // Plain indented text line (used in Quick Entry or pasted outlines)
    const plainMatch = rawLine.match(/^(\s*)(.+)$/);
    if (plainMatch) {
      const indentCols = plainMatch[1].replace(/\t/g, '  ').length;
      const depth = Math.floor(indentCols / 2);
      let body = plainMatch[2].trim();
      let task: { enabled: boolean; completed: boolean } | undefined;
      const taskMatch = body.match(/^\[( |x|X)\]\s+(.+)$/);
      if (taskMatch) {
        task = { enabled: true, completed: taskMatch[1].toLowerCase() === 'x' };
        body = taskMatch[2].trim();
      }
      const { cleanTitle, tagNames } = extractInlineTags(body);
      items.push({ title: cleanTitle, depth, task, notes: [], tagNames });
    }
  }

  return items;
}

export function importFromMarkdown(markdown: string, fallbackTitle = 'Imported Map'): MindDocument {
  const items = parseOutlineText(markdown);
  if (items.length === 0) {
    return createEmptyDocument(fallbackTitle);
  }

  // Normalize depths cleanly
  const minDepth = Math.min(...items.map((i) => i.depth));
  const normalized = items.map((i) => ({ ...i, depth: i.depth - minDepth }));

  const topLevelCount = normalized.filter((i) => i.depth === 0).length;
  const hasExplicitHeadings = /^#\s+/m.test(markdown);

  // If multiple top-level bullets without headings, wrap under fallbackTitle root
  const finalItems: ParsedOutlineItem[] =
    !hasExplicitHeadings && topLevelCount > 1
      ? [
          { title: fallbackTitle, depth: 0, notes: [], tagNames: [] },
          ...normalized.map((i) => ({ ...i, depth: i.depth + 1 })),
        ]
      : normalized;

  const doc = createEmptyDocument(finalItems[0]?.title || fallbackTitle);
  doc.roots = [];
  doc.nodes = {};
  doc.tags = {};

  const tagByName = new Map<string, VisualTag>();
  let tagColorIdx = 0;

  function ensureTag(name: string): string {
    const key = name.toLowerCase();
    const existing = tagByName.get(key);
    if (existing) return existing.id;
    const tag: VisualTag = {
      id: createId('tag'),
      name,
      color: SWATCH_PALETTE[tagColorIdx % SWATCH_PALETTE.length],
    };
    tagColorIdx += 1;
    tagByName.set(key, tag);
    doc.tags[tag.id] = tag;
    return tag.id;
  }

  const stack: { depth: number; nodeId: string }[] = [];
  let rootIdx = 0;

  for (const item of finalItems) {
    while (stack.length > 0 && stack[stack.length - 1].depth >= item.depth) {
      stack.pop();
    }

    const parentEntry = stack[stack.length - 1];
    const tagIds = item.tagNames.map(ensureTag);
    const notesText = item.notes.length > 0 ? item.notes.join('\n') : undefined;

    if (!parentEntry) {
      const rootNode = createNodeRecord(item.title, null, {
        position: { x: 0, y: rootIdx * 340 },
        task: item.task,
        notes: notesText,
        tagIds,
        style: { shape: 'rounded', fontWeight: 'bold', fontSize: 17 },
      });
      rootIdx += 1;
      doc.roots.push(rootNode.id);
      doc.nodes[rootNode.id] = rootNode;
      stack.push({ depth: item.depth, nodeId: rootNode.id });
    } else {
      const parent = doc.nodes[parentEntry.nodeId];
      const side =
        parent.parentId === null
          ? parent.children.length % 2 === 0
            ? 'right'
            : 'left'
          : parent.side ?? 'right';
      const childNode = createNodeRecord(item.title, parent.id, {
        side,
        task: item.task,
        notes: notesText,
        tagIds,
      });
      parent.children.push(childNode.id);
      doc.nodes[childNode.id] = childNode;
      stack.push({ depth: item.depth, nodeId: childNode.id });
    }
  }

  doc.title = doc.nodes[doc.roots[0]]?.title ?? fallbackTitle;
  return doc;
}

export function exportSubtreeToMarkdown(
  doc: MindDocument,
  nodeId: string,
  depth = 0,
): string {
  const node = doc.nodes[nodeId];
  if (!node) return '';

  const tagSuffix =
    node.tagIds.length > 0
      ? ' ' +
        node.tagIds
          .map((tid) => doc.tags[tid]?.name)
          .filter(Boolean)
          .map((name) => `#${name!.replace(/\s+/g, '_')}`)
          .join(' ')
      : '';

  const taskPrefix = node.task?.enabled
    ? node.task.completed
      ? '[x] '
      : '[ ] '
    : '';

  const lines: string[] = [];
  if (depth === 0) {
    lines.push(`# ${taskPrefix}${node.title}${tagSuffix}`);
  } else {
    const indent = '  '.repeat(depth - 1);
    lines.push(`${indent}- ${taskPrefix}${node.title}${tagSuffix}`);
  }

  if (node.notes && node.notes.trim()) {
    const noteIndent = depth === 0 ? '' : '  '.repeat(depth);
    for (const noteLine of node.notes.split(/\r?\n/)) {
      lines.push(`${noteIndent}> ${noteLine}`);
    }
  }

  for (const cid of node.children) {
    const childMd = exportSubtreeToMarkdown(doc, cid, depth + 1);
    if (childMd) lines.push(childMd);
  }

  return lines.join('\n');
}

export function exportToMarkdown(doc: MindDocument): string {
  const sections: string[] = [];
  for (const rootId of doc.roots) {
    const md = exportSubtreeToMarkdown(doc, rootId, 0);
    if (md) sections.push(md);
  }
  return sections.join('\n\n') + '\n';
}

export function subtreeItemsToNodes(
  doc: MindDocument,
  parentId: string,
  items: ParsedOutlineItem[],
): { doc: MindDocument; insertedRootIds: string[] } {
  if (items.length === 0) return { doc, insertedRootIds: [] };

  const minDepth = Math.min(...items.map((i) => i.depth));
  const normalized = items.map((i) => ({ ...i, depth: i.depth - minDepth }));

  const nextNodes: Record<string, MindNode> = { ...doc.nodes };
  const nextTags: Record<string, VisualTag> = { ...doc.tags };
  const tagLookup = new Map<string, string>();
  for (const tag of Object.values(nextTags)) {
    tagLookup.set(tag.name.toLowerCase(), tag.id);
  }
  let colorIdx = Object.keys(nextTags).length;

  function ensureTag(name: string): string {
    const existing = tagLookup.get(name.toLowerCase());
    if (existing) return existing;
    const tag: VisualTag = {
      id: createId('tag'),
      name,
      color: SWATCH_PALETTE[colorIdx % SWATCH_PALETTE.length],
    };
    colorIdx += 1;
    nextTags[tag.id] = tag;
    tagLookup.set(name.toLowerCase(), tag.id);
    return tag.id;
  }

  const targetParent = nextNodes[parentId];
  if (!targetParent) return { doc, insertedRootIds: [] };

  const stack: { depth: number; nodeId: string }[] = [{ depth: -1, nodeId: parentId }];
  const insertedRootIds: string[] = [];

  for (const item of normalized) {
    while (stack.length > 1 && stack[stack.length - 1].depth >= item.depth) {
      stack.pop();
    }
    const currParentId = stack[stack.length - 1].nodeId;
    const currParent = nextNodes[currParentId];
    const side =
      currParent.parentId === null
        ? doc.defaultLayout === 'horizontal-left'
          ? 'left'
          : doc.defaultLayout === 'horizontal-right' || doc.defaultLayout === 'vertical-down'
            ? 'right'
            : currParent.children.length % 2 === 0
              ? 'right'
              : 'left'
        : currParent.side ?? 'right';

    const inheritedStyle = extractInheritableParentStyle(currParent);
    const inheritedTask =
      item.task !== undefined
        ? item.task
        : currParent.task?.enabled
          ? { enabled: true, completed: false, status: 'todo' as const }
          : undefined;
    const newNode = createNodeRecord(item.title, currParentId, {
      side,
      task: inheritedTask,
      style: inheritedStyle,
      notes: item.notes.length > 0 ? item.notes.join('\n') : undefined,
      tagIds: item.tagNames.map(ensureTag),
    });

    nextNodes[currParentId] = {
      ...currParent,
      folded: false,
      children: [...currParent.children, newNode.id],
      updatedAt: new Date().toISOString(),
    };
    nextNodes[newNode.id] = newNode;
    if (currParentId === parentId) {
      insertedRootIds.push(newNode.id);
    }
    stack.push({ depth: item.depth, nodeId: newNode.id });
  }

  return {
    doc: {
      ...doc,
      nodes: nextNodes,
      tags: nextTags,
      updatedAt: new Date().toISOString(),
    },
    insertedRootIds,
  };
}
