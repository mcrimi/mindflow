import { createId } from '../model/defaults';
import { getSubtreeIds } from '../model/graph';
import { MindDocument, MindNode, VisualTag } from '../model/types';
import {
  exportSubtreeToMarkdown,
  parseOutlineText,
  subtreeItemsToNodes,
} from '../io/markdown';

export interface ClipboardSubtreeBuffer {
  roots: string[];
  nodes: Record<string, MindNode>;
  tags: Record<string, VisualTag>;
  textFingerprint: string;
}

let internalClipboard: ClipboardSubtreeBuffer | null = null;

export function serializeNodesForClipboard(
  doc: MindDocument,
  selectedIds: string[],
): { buffer: ClipboardSubtreeBuffer; markdownText: string } {
  // Filter out nodes whose ancestor is already in selectedIds
  const selectedSet = new Set(selectedIds);
  const topIds = selectedIds.filter((id) => {
    let curr = doc.nodes[id]?.parentId;
    while (curr) {
      if (selectedSet.has(curr)) return false;
      curr = doc.nodes[curr]?.parentId ?? null;
    }
    return Boolean(doc.nodes[id]);
  });

  const nodes: Record<string, MindNode> = {};
  const tags: Record<string, VisualTag> = {};

  for (const rootId of topIds) {
    for (const nid of getSubtreeIds(doc, rootId)) {
      const node = doc.nodes[nid];
      if (!node) continue;
      nodes[nid] = structuredClone(node);
      for (const tid of node.tagIds) {
        if (doc.tags[tid]) {
          tags[tid] = structuredClone(doc.tags[tid]);
        }
      }
    }
  }

  const markdownText = topIds
    .map((id) => exportSubtreeToMarkdown(doc, id, 1))
    .filter(Boolean)
    .join('\n');

  const buffer: ClipboardSubtreeBuffer = {
    roots: topIds,
    nodes,
    tags,
    textFingerprint: markdownText.trim(),
  };
  internalClipboard = buffer;

  return { buffer, markdownText };
}

export function clearInternalClipboard(): void {
  internalClipboard = null;
}

export function getInternalClipboard(): ClipboardSubtreeBuffer | null {
  return internalClipboard;
}

export function pasteFromClipboardData(
  doc: MindDocument,
  targetParentId: string,
  systemText?: string,
): { doc: MindDocument; insertedRootIds: string[] } {
  const parent = doc.nodes[targetParentId];
  if (!parent) return { doc, insertedRootIds: [] };

  const normalizedSystem = systemText?.trim() ?? '';

  // If system text differs from our internal buffer's fingerprint (user copied outside or copied new text), parse system text
  if (
    normalizedSystem &&
    (!internalClipboard || normalizedSystem !== internalClipboard.textFingerprint)
  ) {
    const parsed = parseOutlineText(normalizedSystem);
    if (parsed.length > 0) {
      return subtreeItemsToNodes(doc, targetParentId, parsed);
    }
  }

  if (internalClipboard && internalClipboard.roots.length > 0) {
    const nextNodes: Record<string, MindNode> = { ...doc.nodes };
    const nextTags: Record<string, VisualTag> = { ...doc.tags };
    const idMap = new Map<string, string>();
    const tagMap = new Map<string, string>();

    // Map tags by name or id
    for (const tag of Object.values(internalClipboard.tags)) {
      const existing = Object.values(nextTags).find(
        (t) => t.name.toLowerCase() === tag.name.toLowerCase(),
      );
      if (existing) {
        tagMap.set(tag.id, existing.id);
      } else {
        const newTagId = createId('tag');
        nextTags[newTagId] = { ...tag, id: newTagId };
        tagMap.set(tag.id, newTagId);
      }
    }

    for (const oldId of Object.keys(internalClipboard.nodes)) {
      idMap.set(oldId, createId('node'));
    }

    const parentSide =
      parent.parentId === null
        ? doc.defaultLayout === 'horizontal-left'
          ? 'left'
          : 'right'
        : parent.side ?? 'right';

    const insertedRootIds: string[] = [];

    for (const oldId of Object.keys(internalClipboard.nodes)) {
      const src = internalClipboard.nodes[oldId];
      const newId = idMap.get(oldId)!;
      const isClipRoot = internalClipboard.roots.includes(oldId);
      const mappedParentId = isClipRoot
        ? targetParentId
        : src.parentId
          ? idMap.get(src.parentId) ?? targetParentId
          : targetParentId;

      const now = new Date().toISOString();
      nextNodes[newId] = {
        ...structuredClone(src),
        id: newId,
        parentId: mappedParentId,
        side: parentSide,
        position: undefined,
        manualOffset: undefined,
        children: src.children
          .map((cid) => idMap.get(cid))
          .filter((cid): cid is string => Boolean(cid)),
        tagIds: src.tagIds
          .map((tid) => tagMap.get(tid) ?? tid)
          .filter((tid) => Boolean(nextTags[tid])),
        createdAt: now,
        updatedAt: now,
      };
      if (isClipRoot) {
        insertedRootIds.push(newId);
      }
    }

    nextNodes[targetParentId] = {
      ...nextNodes[targetParentId],
      folded: false,
      children: [...nextNodes[targetParentId].children, ...insertedRootIds],
      updatedAt: new Date().toISOString(),
    };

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

  if (normalizedSystem) {
    const parsed = parseOutlineText(normalizedSystem);
    if (parsed.length > 0) {
      return subtreeItemsToNodes(doc, targetParentId, parsed);
    }
  }

  return { doc, insertedRootIds: [] };
}
