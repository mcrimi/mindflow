import { createId, createNodeRecord } from './defaults';
import {
  CrossConnection,
  MindDocument,
  MindNode,
  NodeStyle,
  NodeTask,
  Side,
  StyleApplyScope,
  TaskProgress,
  TaskStatus,
  ThemeDefinition,
  VisualTag,
} from './types';

function touchDoc(
  doc: MindDocument,
  nodes: Record<string, MindNode> = doc.nodes,
  extra: Partial<MindDocument> = {},
): MindDocument {
  return {
    ...doc,
    ...extra,
    nodes,
    updatedAt: new Date().toISOString(),
  };
}

export function getRootId(doc: MindDocument, nodeId: string): string {
  let curr: MindNode | undefined = doc.nodes[nodeId];
  const visited = new Set<string>();
  while (curr && curr.parentId && !visited.has(curr.id)) {
    visited.add(curr.id);
    curr = doc.nodes[curr.parentId];
  }
  return curr?.id ?? nodeId;
}

export function getAncestorIds(doc: MindDocument, nodeId: string): string[] {
  const result: string[] = [];
  let curr = doc.nodes[nodeId];
  const visited = new Set<string>([nodeId]);
  while (curr?.parentId && !visited.has(curr.parentId)) {
    visited.add(curr.parentId);
    result.push(curr.parentId);
    curr = doc.nodes[curr.parentId];
  }
  return result;
}

export function getSubtreeIds(doc: MindDocument, nodeId: string): string[] {
  const result: string[] = [];
  const stack = [nodeId];
  const visited = new Set<string>();
  while (stack.length > 0) {
    const id = stack.pop()!;
    if (visited.has(id)) continue;
    const node = doc.nodes[id];
    if (!node) continue;
    visited.add(id);
    result.push(id);
    for (let i = node.children.length - 1; i >= 0; i -= 1) {
      stack.push(node.children[i]);
    }
  }
  return result;
}

export function getDepth(doc: MindDocument, nodeId: string): number {
  return getAncestorIds(doc, nodeId).length;
}

export function isDescendant(doc: MindDocument, candidateId: string, ancestorId: string): boolean {
  if (candidateId === ancestorId) return true;
  return getAncestorIds(doc, candidateId).includes(ancestorId);
}

function countVisibleSubtreeNodes(doc: MindDocument, nodeId: string): number {
  const visited = new Set<string>();
  const stack = [nodeId];
  while (stack.length > 0) {
    const id = stack.pop()!;
    if (visited.has(id)) continue;
    const node = doc.nodes[id];
    if (!node) continue;
    visited.add(id);
    if (!node.folded) {
      for (const cid of node.children) {
        stack.push(cid);
      }
    }
  }
  return visited.size;
}

export function resolveSideForNewChild(doc: MindDocument, parent: MindNode): Side {
  if (parent.parentId !== null) {
    return parent.side ?? 'right';
  }
  if (doc.defaultLayout === 'horizontal-left') return 'left';
  if (doc.defaultLayout === 'horizontal-right' || doc.defaultLayout === 'vertical-down') {
    return 'right';
  }
  let leftWeight = 0;
  let rightWeight = 0;
  let leftCount = 0;
  let rightCount = 0;
  for (const cid of parent.children) {
    const child = doc.nodes[cid];
    if (!child) continue;
    const weight = countVisibleSubtreeNodes(doc, cid);
    if (child.side === 'left') {
      leftWeight += weight;
      leftCount += 1;
    } else {
      rightWeight += weight;
      rightCount += 1;
    }
  }
  if (rightWeight !== leftWeight) {
    return rightWeight < leftWeight ? 'right' : 'left';
  }
  return rightCount <= leftCount ? 'right' : 'left';
}

export function getBranchColor(
  doc: MindDocument,
  nodeId: string,
  theme: ThemeDefinition,
): string {
  const node = doc.nodes[nodeId];
  if (!node) return theme.branchPalette[0];
  if (node.style?.branchColor) return node.style.branchColor;

  if (node.parentId === null) {
    const rootIdx = Math.max(0, doc.roots.indexOf(nodeId));
    return theme.branchPalette[rootIdx % theme.branchPalette.length];
  }

  // Walk up until depth 1 (child of a root) to inherit top-level branch color
  let curr: MindNode | undefined = node;
  const visited = new Set<string>();
  while (curr && curr.parentId && !visited.has(curr.id)) {
    visited.add(curr.id);
    if (curr.style?.branchColor) return curr.style.branchColor;
    const parent: MindNode | undefined = doc.nodes[curr.parentId];
    if (!parent || parent.parentId === null) {
      // curr is depth 1
      const siblingIdx = parent ? Math.max(0, parent.children.indexOf(curr.id)) : 0;
      return theme.branchPalette[siblingIdx % theme.branchPalette.length];
    }
    curr = parent;
  }
  return theme.branchPalette[0];
}

const INHERITABLE_STYLE_KEYS: (keyof NodeStyle)[] = [
  'shape',
  'fillColor',
  'textColor',
  'borderColor',
  'branchStroke',
  'fontPreset',
  'fontSize',
  'fontWeight',
  'textAlign',
];

function isLegacyDefaultRootStyle(parent: MindNode): boolean {
  if (parent.parentId !== null || !parent.style) return false;
  const definedEntries = Object.entries(parent.style).filter(([, v]) => v !== undefined);
  if (definedEntries.length === 0) return true;
  const legacyKeys = new Set(['shape', 'fontWeight', 'fontSize']);
  if (!definedEntries.every(([k]) => legacyKeys.has(k))) return false;
  const s = parent.style;
  return (
    (s.shape === undefined || s.shape === 'rounded') &&
    (s.fontWeight === undefined || s.fontWeight === 'bold') &&
    (s.fontSize === undefined || s.fontSize === 17 || s.fontSize === 16)
  );
}

export function extractInheritableParentStyle(parent: MindNode): NodeStyle | undefined {
  if (!parent.style || isLegacyDefaultRootStyle(parent)) return undefined;
  const inherited: NodeStyle = {};
  let hasAny = false;
  for (const key of INHERITABLE_STYLE_KEYS) {
    const val = parent.style[key];
    if (val !== undefined) {
      (inherited as Record<string, unknown>)[key] = val;
      hasAny = true;
    }
  }
  // Non-root descendants already inherit ancestor branchColor dynamically via getBranchColor;
  // for a root with an explicit custom branchColor, copy it so new top-level branches match.
  if (parent.parentId === null && parent.style.branchColor !== undefined) {
    inherited.branchColor = parent.style.branchColor;
    hasAny = true;
  }
  return hasAny ? inherited : undefined;
}

export function cleanNodeStyle(style?: NodeStyle): NodeStyle | undefined {
  if (!style) return undefined;
  const cleaned: NodeStyle = {};
  let hasAny = false;
  for (const [k, v] of Object.entries(style)) {
    if (v !== undefined) {
      (cleaned as Record<string, unknown>)[k] = v;
      hasAny = true;
    }
  }
  return hasAny ? cleaned : undefined;
}

export function hasCustomNodeStyle(node: MindNode): boolean {
  if (!node.style) return false;
  return Object.values(node.style).some((v) => v !== undefined);
}

export function countCustomStyledNodes(doc: MindDocument): number {
  let count = 0;
  for (const node of Object.values(doc.nodes)) {
    if (hasCustomNodeStyle(node)) count += 1;
  }
  return count;
}

export function getNodeIdsByScope(
  doc: MindDocument,
  sourceNodeId: string,
  scope: StyleApplyScope,
): string[] {
  if (!doc.nodes[sourceNodeId]) return [];
  if (scope === 'whole-map') {
    return Object.keys(doc.nodes);
  }
  if (scope === 'branch') {
    return getSubtreeIds(doc, sourceNodeId);
  }
  const sourceDepth = getDepth(doc, sourceNodeId);
  return Object.keys(doc.nodes).filter((id) => getDepth(doc, id) === sourceDepth);
}

export function unifyDocumentStyles(doc: MindDocument): {
  doc: MindDocument;
  clearedCount: number;
} {
  let clearedCount = 0;
  const now = new Date().toISOString();
  const nextNodes: Record<string, MindNode> = { ...doc.nodes };
  for (const [id, node] of Object.entries(doc.nodes)) {
    if (hasCustomNodeStyle(node)) {
      clearedCount += 1;
      nextNodes[id] = {
        ...node,
        style: undefined,
        updatedAt: now,
      };
    }
  }
  if (clearedCount === 0) return { doc, clearedCount: 0 };
  return {
    doc: touchDoc(doc, nextNodes),
    clearedCount,
  };
}

export function applyStylePatchByScope(
  doc: MindDocument,
  sourceNodeId: string,
  stylePatch: Partial<NodeStyle>,
  scope: StyleApplyScope,
  options: { clearedAll?: boolean } = {},
): { doc: MindDocument; affectedCount: number } {
  const targetIds = getNodeIdsByScope(doc, sourceNodeId, scope);
  if (targetIds.length === 0) return { doc, affectedCount: 0 };

  if (options.clearedAll) {
    if (scope === 'whole-map') {
      const res = unifyDocumentStyles(doc);
      return { doc: res.doc, affectedCount: targetIds.length };
    }
    return {
      doc: updateNodes(doc, targetIds, { style: undefined }, { replaceStyle: true }),
      affectedCount: targetIds.length,
    };
  }

  const patchCopy: Partial<NodeStyle> = { ...stylePatch };
  const docExtra: Partial<MindDocument> = {};

  if (scope === 'whole-map') {
    if ('fontPreset' in patchCopy && patchCopy.fontPreset) {
      docExtra.fontPreset = patchCopy.fontPreset;
      patchCopy.fontPreset = undefined;
    }
    if (patchCopy.shape === 'underline' && getDepth(doc, sourceNodeId) > 0) {
      docExtra.mapSkin = 'underline';
      patchCopy.shape = undefined;
    } else if (patchCopy.shape === 'rectangle') {
      docExtra.mapSkin = 'cards';
      patchCopy.shape = undefined;
    }
  }

  let nextDoc = updateNodes(doc, targetIds, { style: patchCopy });
  if (Object.keys(docExtra).length > 0) {
    nextDoc = touchDoc(nextDoc, nextDoc.nodes, docExtra);
  }
  return { doc: nextDoc, affectedCount: targetIds.length };
}

export function applyStyleToSubtree(doc: MindDocument, parentId: string): MindDocument {
  const parent = doc.nodes[parentId];
  if (!parent) return doc;
  const descendants = getSubtreeIds(doc, parentId).filter((id) => id !== parentId);
  if (descendants.length === 0) return doc;

  const inherited = extractInheritableParentStyle(parent);
  const nextStylePatch: Partial<NodeStyle> = inherited ? { ...inherited } : {};
  if (parent.parentId !== null && parent.style?.branchColor !== undefined) {
    // Clear conflicting descendant overrides so the subtree dynamically follows the parent's branch color
    nextStylePatch.branchColor = undefined;
  }
  if (Object.keys(nextStylePatch).length === 0) return doc;

  return updateNodes(doc, descendants, { style: nextStylePatch });
}

export function addChildNode(
  doc: MindDocument,
  parentId: string,
  partial: Partial<MindNode> = {},
  insertIndex?: number,
): { doc: MindDocument; nodeId: string } {
  const parent = doc.nodes[parentId];
  if (!parent) {
    return { doc, nodeId: '' };
  }
  const side = partial.side ?? resolveSideForNewChild(doc, parent);
  const inheritedTask =
    partial.task !== undefined
      ? partial.task
      : parent.task?.enabled
        ? { enabled: true, completed: false, status: 'todo' as const }
        : undefined;
  const inheritedStyle = extractInheritableParentStyle(parent);
  const resolvedStyle: NodeStyle | undefined =
    inheritedStyle && partial.style
      ? { ...inheritedStyle, ...partial.style }
      : partial.style ?? inheritedStyle;
  const newNode = createNodeRecord(partial.title ?? 'New Topic', parentId, {
    ...partial,
    side,
    task: inheritedTask,
    style: resolvedStyle,
  });

  const nextChildren = [...parent.children];
  if (insertIndex !== undefined && insertIndex >= 0 && insertIndex <= nextChildren.length) {
    nextChildren.splice(insertIndex, 0, newNode.id);
  } else {
    nextChildren.push(newNode.id);
  }

  const nextNodes: Record<string, MindNode> = {
    ...doc.nodes,
    [parentId]: {
      ...parent,
      folded: false,
      children: nextChildren,
      updatedAt: new Date().toISOString(),
    },
    [newNode.id]: newNode,
  };

  let nextDoc = touchDoc(doc, nextNodes);
  if (inheritedTask?.enabled) {
    nextDoc = applyAutoCompleteAncestors(nextDoc, parentId);
  }

  return { doc: nextDoc, nodeId: newNode.id };
}

export function addSiblingNode(
  doc: MindDocument,
  nodeId: string,
  partial: Partial<MindNode> = {},
  placement: 'after' | 'before' = 'after',
): { doc: MindDocument; nodeId: string } {
  const node = doc.nodes[nodeId];
  if (!node) return { doc, nodeId: '' };

  if (node.parentId === null) {
    const basePos = node.position ?? { x: 0, y: 0 };
    const dy = placement === 'before' ? -220 : 220;
    return addRootNode(doc, { x: basePos.x, y: basePos.y + dy }, partial);
  }

  const parent = doc.nodes[node.parentId];
  if (!parent) return { doc, nodeId: '' };

  const idx = parent.children.indexOf(nodeId);
  const insertAt =
    idx >= 0
      ? placement === 'before'
        ? idx
        : idx + 1
      : parent.children.length;
  return addChildNode(doc, parent.id, { side: node.side, ...partial }, insertAt);
}

export function addRootNode(
  doc: MindDocument,
  position: { x: number; y: number },
  partial: Partial<MindNode> = {},
): { doc: MindDocument; nodeId: string } {
  const newRoot = createNodeRecord(partial.title ?? 'Central Topic', null, {
    ...partial,
    position,
    style: partial.style,
  });

  const nextNodes: Record<string, MindNode> = {
    ...doc.nodes,
    [newRoot.id]: newRoot,
  };

  return {
    doc: touchDoc(doc, nextNodes, { roots: [...doc.roots, newRoot.id] }),
    nodeId: newRoot.id,
  };
}

export function updateNode(
  doc: MindDocument,
  nodeId: string,
  patch: Partial<MindNode>,
): MindDocument {
  const existing = doc.nodes[nodeId];
  if (!existing) return doc;
  const nextNode: MindNode = {
    ...existing,
    ...patch,
    style:
      patch.style !== undefined
        ? cleanNodeStyle({ ...existing.style, ...patch.style })
        : existing.style,
    updatedAt: new Date().toISOString(),
  };
  return touchDoc(doc, { ...doc.nodes, [nodeId]: nextNode });
}

export function updateNodes(
  doc: MindDocument,
  nodeIds: string[],
  patch: Partial<MindNode>,
  options: { replaceStyle?: boolean } = {},
): MindDocument {
  const uniqueIds = Array.from(new Set(nodeIds)).filter((id) => Boolean(doc.nodes[id]));
  if (uniqueIds.length === 0) return doc;
  const now = new Date().toISOString();
  const nextNodes: Record<string, MindNode> = { ...doc.nodes };
  for (const id of uniqueIds) {
    const existing = nextNodes[id];
    const nextStyle = options.replaceStyle
      ? cleanNodeStyle(patch.style)
      : patch.style !== undefined
        ? cleanNodeStyle({ ...existing.style, ...patch.style })
        : existing.style;
    nextNodes[id] = {
      ...existing,
      ...patch,
      style: nextStyle,
      updatedAt: now,
    };
  }
  return touchDoc(doc, nextNodes);
}

export function setNodesTask(
  doc: MindDocument,
  nodeIds: string[],
  enabled: boolean,
): MindDocument {
  const uniqueIds = Array.from(new Set(nodeIds)).filter((id) => Boolean(doc.nodes[id]));
  if (uniqueIds.length === 0) return doc;
  const now = new Date().toISOString();
  const nextNodes: Record<string, MindNode> = { ...doc.nodes };
  for (const id of uniqueIds) {
    const existing = nextNodes[id];
    const currentStatus = getTaskStatus(existing.task);
    nextNodes[id] = {
      ...existing,
      task: enabled
        ? {
            enabled: true,
            completed: currentStatus === 'done',
            status: currentStatus,
          }
        : undefined,
      updatedAt: now,
    };
  }
  return touchDoc(doc, nextNodes);
}

export function setNodesTag(
  doc: MindDocument,
  nodeIds: string[],
  tagId: string,
  assigned: boolean,
): MindDocument {
  if (!doc.tags[tagId]) return doc;
  const uniqueIds = Array.from(new Set(nodeIds)).filter((id) => Boolean(doc.nodes[id]));
  if (uniqueIds.length === 0) return doc;
  const now = new Date().toISOString();
  const nextNodes: Record<string, MindNode> = { ...doc.nodes };
  for (const id of uniqueIds) {
    const existing = nextNodes[id];
    const hasTag = existing.tagIds.includes(tagId);
    if (assigned && !hasTag) {
      nextNodes[id] = { ...existing, tagIds: [...existing.tagIds, tagId], updatedAt: now };
    } else if (!assigned && hasTag) {
      nextNodes[id] = {
        ...existing,
        tagIds: existing.tagIds.filter((tid) => tid !== tagId),
        updatedAt: now,
      };
    }
  }
  return touchDoc(doc, nextNodes);
}

export function deleteNodes(
  doc: MindDocument,
  nodeIds: string[],
  options: { reparentChildren?: boolean } = {},
): MindDocument {
  const toDelete = new Set<string>();
  const reparentChildren = options.reparentChildren ?? false;

  for (const id of nodeIds) {
    const node = doc.nodes[id];
    if (!node) continue;
    // Prevent deleting the very last root node of the document unless there are other roots
    if (node.parentId === null && doc.roots.length <= 1 && !reparentChildren) {
      continue;
    }
    if (reparentChildren) {
      toDelete.add(id);
    } else {
      for (const subId of getSubtreeIds(doc, id)) {
        toDelete.add(subId);
      }
    }
  }

  if (toDelete.size === 0) return doc;

  const nextNodes: Record<string, MindNode> = { ...doc.nodes };
  let nextRoots = [...doc.roots];

  if (reparentChildren) {
    for (const id of Array.from(toDelete)) {
      const node = nextNodes[id];
      if (!node) continue;
      const survivingChildren = node.children.filter((c) => !toDelete.has(c));
      if (node.parentId && nextNodes[node.parentId] && !toDelete.has(node.parentId)) {
        const parent = nextNodes[node.parentId];
        const idx = parent.children.indexOf(id);
        const updatedChildren = [...parent.children];
        if (idx >= 0) {
          updatedChildren.splice(idx, 1, ...survivingChildren);
        }
        nextNodes[parent.id] = { ...parent, children: updatedChildren };
        for (const cid of survivingChildren) {
          if (nextNodes[cid]) {
            nextNodes[cid] = { ...nextNodes[cid], parentId: parent.id, side: node.side };
          }
        }
      } else {
        // Root being deleted with reparent: promote surviving children as roots
        for (const cid of survivingChildren) {
          if (nextNodes[cid]) {
            nextNodes[cid] = {
              ...nextNodes[cid],
              parentId: null,
              position: nextNodes[cid].position ?? node.position ?? { x: 0, y: 0 },
            };
            nextRoots.push(cid);
          }
        }
      }
    }
  }

  for (const id of toDelete) {
    const node = nextNodes[id];
    if (node?.parentId && nextNodes[node.parentId] && !toDelete.has(node.parentId)) {
      const parent = nextNodes[node.parentId];
      nextNodes[parent.id] = {
        ...parent,
        children: parent.children.filter((cid) => cid !== id),
      };
    }
    delete nextNodes[id];
  }

  nextRoots = nextRoots.filter((rid) => !toDelete.has(rid) && Boolean(nextNodes[rid]));

  // Ensure at least one root always exists
  if (nextRoots.length === 0) {
    const fallbackRoot = createNodeRecord(doc.title || 'Central Topic', null, {
      position: { x: 0, y: 0 },
    });
    nextNodes[fallbackRoot.id] = fallbackRoot;
    nextRoots = [fallbackRoot.id];
  }

  const nextConnections: Record<string, CrossConnection> = {};
  for (const [cid, conn] of Object.entries(doc.connections)) {
    if (!toDelete.has(conn.fromId) && !toDelete.has(conn.toId)) {
      nextConnections[cid] = conn;
    }
  }

  return touchDoc(doc, nextNodes, {
    roots: nextRoots,
    connections: nextConnections,
  });
}

export function reparentNode(
  doc: MindDocument,
  nodeId: string,
  newParentId: string,
  options: { index?: number; side?: Side } = {},
): MindDocument {
  const node = doc.nodes[nodeId];
  const newParent = doc.nodes[newParentId];
  if (!node || !newParent) return doc;
  if (nodeId === newParentId || isDescendant(doc, newParentId, nodeId)) {
    return doc;
  }
  // Do not allow the sole root to lose root status unless another root exists
  if (node.parentId === null && doc.roots.length <= 1) {
    return doc;
  }

  const nextNodes: Record<string, MindNode> = { ...doc.nodes };
  let nextRoots = [...doc.roots];

  if (node.parentId === null) {
    nextRoots = nextRoots.filter((id) => id !== nodeId);
  } else if (nextNodes[node.parentId]) {
    const oldParent = nextNodes[node.parentId];
    nextNodes[oldParent.id] = {
      ...oldParent,
      children: oldParent.children.filter((id) => id !== nodeId),
      updatedAt: new Date().toISOString(),
    };
  }

  const resolvedSide =
    options.side ?? (newParent.parentId === null ? resolveSideForNewChild(doc, newParent) : newParent.side);

  const refreshedParent = nextNodes[newParentId];
  const nextParentChildren = refreshedParent.children.filter((id) => id !== nodeId);
  const insertAt =
    options.index !== undefined
      ? Math.max(0, Math.min(options.index, nextParentChildren.length))
      : nextParentChildren.length;
  nextParentChildren.splice(insertAt, 0, nodeId);

  nextNodes[newParentId] = {
    ...refreshedParent,
    folded: false,
    children: nextParentChildren,
    updatedAt: new Date().toISOString(),
  };

  // Update moved node and propagate side to descendants
  const subtree = getSubtreeIds(doc, nodeId);
  for (const subId of subtree) {
    const sub = nextNodes[subId];
    if (!sub) continue;
    if (subId === nodeId) {
      nextNodes[subId] = {
        ...sub,
        parentId: newParentId,
        side: resolvedSide,
        position: undefined,
        manualOffset: undefined,
        updatedAt: new Date().toISOString(),
      };
    } else {
      nextNodes[subId] = {
        ...sub,
        side: resolvedSide,
      };
    }
  }

  return touchDoc(doc, nextNodes, { roots: nextRoots });
}

export function applyDropTargetToDocument(
  doc: MindDocument,
  nodeId: string,
  target:
    | { type: 'inside'; targetId: string; side?: Side }
    | { type: 'before' | 'after'; targetId: string },
): MindDocument {
  if (target.type === 'inside') {
    return reparentNode(doc, nodeId, target.targetId, { side: target.side });
  }
  const targetNode = doc.nodes[target.targetId];
  if (!targetNode?.parentId) return doc;
  const parent = doc.nodes[targetNode.parentId];
  if (!parent) return doc;
  const siblingsWithoutDragged = parent.children.filter((id) => id !== nodeId);
  const targetIdx = siblingsWithoutDragged.indexOf(targetNode.id);
  if (targetIdx < 0) return doc;
  const insertIdx = target.type === 'before' ? targetIdx : targetIdx + 1;
  return reparentNode(doc, nodeId, targetNode.parentId, {
    index: insertIdx,
    side: targetNode.side,
  });
}

export function detachNodeAsRoot(
  doc: MindDocument,
  nodeId: string,
  position: { x: number; y: number },
): MindDocument {
  const node = doc.nodes[nodeId];
  if (!node || node.parentId === null) return doc;
  const oldParent = doc.nodes[node.parentId];
  const nextNodes: Record<string, MindNode> = { ...doc.nodes };
  if (oldParent) {
    nextNodes[oldParent.id] = {
      ...oldParent,
      children: oldParent.children.filter((id) => id !== nodeId),
      updatedAt: new Date().toISOString(),
    };
  }
  nextNodes[nodeId] = {
    ...node,
    parentId: null,
    side: undefined,
    manualOffset: undefined,
    position,
    style: { ...node.style, fontWeight: 'bold', fontSize: node.style?.fontSize ?? 16 },
    updatedAt: new Date().toISOString(),
  };

  return touchDoc(doc, nextNodes, {
    roots: doc.roots.includes(nodeId) ? doc.roots : [...doc.roots, nodeId],
  });
}

export function reorderSibling(doc: MindDocument, nodeId: string, newIndex: number): MindDocument {
  const node = doc.nodes[nodeId];
  if (!node || !node.parentId) return doc;
  const parent = doc.nodes[node.parentId];
  if (!parent) return doc;
  const currentIdx = parent.children.indexOf(nodeId);
  if (currentIdx === -1) return doc;
  const clampedIdx = Math.max(0, Math.min(newIndex, parent.children.length - 1));
  if (clampedIdx === currentIdx) return doc;

  const nextChildren = [...parent.children];
  nextChildren.splice(currentIdx, 1);
  nextChildren.splice(clampedIdx, 0, nodeId);

  return touchDoc(doc, {
    ...doc.nodes,
    [parent.id]: {
      ...parent,
      children: nextChildren,
      updatedAt: new Date().toISOString(),
    },
  });
}

export function toggleFold(doc: MindDocument, nodeId: string, forced?: boolean): MindDocument {
  const node = doc.nodes[nodeId];
  if (!node || node.children.length === 0) return doc;
  const nextFolded = forced !== undefined ? forced : !node.folded;
  return updateNode(doc, nodeId, { folded: nextFolded });
}

export function getTaskStatus(task?: NodeTask): TaskStatus {
  if (!task || !task.enabled) return 'todo';
  if (task.status) return task.status;
  return task.completed ? 'done' : 'todo';
}

export function toggleTask(doc: MindDocument, nodeId: string, enabled?: boolean): MindDocument {
  const node = doc.nodes[nodeId];
  if (!node) return doc;
  const nextEnabled = enabled !== undefined ? enabled : !node.task?.enabled;
  const currentStatus = getTaskStatus(node.task);
  return updateNode(doc, nodeId, {
    task: nextEnabled
      ? {
          enabled: true,
          completed: currentStatus === 'done',
          status: currentStatus,
        }
      : undefined,
  });
}

function applyAutoCompleteAncestors(doc: MindDocument, startParentId: string | null): MindDocument {
  if (!doc.taskOptions?.autoCompleteParent || !startParentId) return doc;
  let currDoc = doc;
  let currId: string | null = startParentId;
  const visited = new Set<string>();

  while (currId && !visited.has(currId)) {
    visited.add(currId);
    const parent: MindNode | undefined = currDoc.nodes[currId];
    if (!parent) break;
    if (parent.task?.enabled) {
      const progress = computeTaskProgress(currDoc, parent.id);
      if (progress.total > 0) {
        const allDone = progress.completed === progress.total;
        const currStatus = getTaskStatus(parent.task);
        if (allDone && currStatus !== 'done') {
          currDoc = updateNode(currDoc, parent.id, {
            task: { enabled: true, completed: true, status: 'done' },
          });
        } else if (!allDone && currStatus === 'done') {
          currDoc = updateNode(currDoc, parent.id, {
            task: { enabled: true, completed: false, status: 'todo' },
          });
        }
      }
    }
    currId = parent.parentId;
  }
  return currDoc;
}

export function setTaskStatus(
  doc: MindDocument,
  nodeId: string,
  status: TaskStatus,
): MindDocument {
  const node = doc.nodes[nodeId];
  if (!node) return doc;
  const nextDoc = updateNode(doc, nodeId, {
    task: {
      enabled: true,
      completed: status === 'done',
      status,
    },
  });
  return applyAutoCompleteAncestors(nextDoc, node.parentId);
}

export function cycleTaskStatus(doc: MindDocument, nodeId: string): MindDocument {
  const node = doc.nodes[nodeId];
  if (!node) return doc;
  const curr = getTaskStatus(node.task);
  const mode = doc.taskOptions?.taskMode ?? 'simple';
  if (mode === 'workflow') {
    const order: TaskStatus[] = ['todo', 'in-progress', 'done', 'cancelled'];
    const idx = order.indexOf(curr);
    const next = order[(idx + 1) % order.length];
    return setTaskStatus(doc, nodeId, next);
  }
  return setTaskStatus(doc, nodeId, curr === 'done' ? 'todo' : 'done');
}

export function toggleTaskCompleted(
  doc: MindDocument,
  nodeId: string,
  completed?: boolean,
): MindDocument {
  const node = doc.nodes[nodeId];
  if (!node) return doc;
  const nextCompleted = completed !== undefined ? completed : !(node.task?.completed ?? false);
  return setTaskStatus(doc, nodeId, nextCompleted ? 'done' : 'todo');
}

function hasActiveTaskDescendant(
  doc: MindDocument,
  nodeId: string,
  visited = new Set<string>(),
): boolean {
  const node = doc.nodes[nodeId];
  if (!node) return false;
  for (const cid of node.children) {
    if (visited.has(cid)) continue;
    visited.add(cid);
    const child = doc.nodes[cid];
    if (!child) continue;
    if (child.task?.enabled && getTaskStatus(child.task) !== 'cancelled') {
      return true;
    }
    if (hasActiveTaskDescendant(doc, cid, visited)) {
      return true;
    }
  }
  return false;
}

export function computeTaskProgress(doc: MindDocument, nodeId: string): TaskProgress {
  const node = doc.nodes[nodeId];
  if (!node) return { total: 0, completed: 0 };

  let total = 0;
  let completed = 0;
  const stack = [...node.children];
  const visited = new Set<string>([nodeId]);

  while (stack.length > 0) {
    const id = stack.pop()!;
    if (visited.has(id)) continue;
    visited.add(id);
    const curr = doc.nodes[id];
    if (!curr) continue;
    if (curr.task?.enabled) {
      const status = getTaskStatus(curr.task);
      // Task containers that have active subtasks act as progress groups rather than extra leaf items
      if (status !== 'cancelled' && !hasActiveTaskDescendant(doc, curr.id)) {
        total += 1;
        if (status === 'done') completed += 1;
      }
    }
    for (const cid of curr.children) {
      stack.push(cid);
    }
  }

  return { total, completed };
}

export function toggleSubtreeTasks(doc: MindDocument, nodeId: string): MindDocument {
  const node = doc.nodes[nodeId];
  if (!node) return doc;
  const progress = computeTaskProgress(doc, nodeId);
  if (progress.total === 0) {
    return node.task?.enabled ? cycleTaskStatus(doc, nodeId) : doc;
  }

  const markDone = progress.completed < progress.total;
  const nextStatus: TaskStatus = markDone ? 'done' : 'todo';
  const nextNodes: Record<string, MindNode> = { ...doc.nodes };
  const now = new Date().toISOString();
  const ids = getSubtreeIds(doc, nodeId);

  for (const id of ids) {
    const curr = nextNodes[id];
    if (!curr?.task?.enabled) continue;
    if (getTaskStatus(curr.task) === 'cancelled') continue;
    nextNodes[id] = {
      ...curr,
      task: {
        enabled: true,
        completed: markDone,
        status: nextStatus,
      },
      updatedAt: now,
    };
  }

  const touched = touchDoc(doc, nextNodes);
  return applyAutoCompleteAncestors(touched, node.parentId);
}

export function computeDescendantCount(doc: MindDocument, nodeId: string): number {
  return Math.max(0, getSubtreeIds(doc, nodeId).length - 1);
}

export function sortChildren(
  doc: MindDocument,
  nodeId: string,
  comparator?: (a: MindNode, b: MindNode) => number,
): MindDocument {
  const node = doc.nodes[nodeId];
  if (!node || node.children.length < 2) return doc;

  const cmp =
    comparator ??
    ((a: MindNode, b: MindNode) => a.title.localeCompare(b.title, undefined, { sensitivity: 'base' }));

  const sorted = [...node.children].sort((idA, idB) => {
    const nodeA = doc.nodes[idA];
    const nodeB = doc.nodes[idB];
    if (!nodeA || !nodeB) return 0;
    return cmp(nodeA, nodeB);
  });

  return touchDoc(doc, {
    ...doc.nodes,
    [nodeId]: {
      ...node,
      children: sorted,
      updatedAt: new Date().toISOString(),
    },
  });
}

export function addConnection(
  doc: MindDocument,
  fromId: string,
  toId: string,
  partial: Partial<CrossConnection> = {},
): { doc: MindDocument; connectionId: string } {
  if (!doc.nodes[fromId] || !doc.nodes[toId] || fromId === toId) {
    return { doc, connectionId: '' };
  }
  const connection: CrossConnection = {
    id: partial.id ?? createId('conn'),
    fromId,
    toId,
    label: partial.label,
    color: partial.color,
    strokeStyle: partial.strokeStyle ?? 'dashed',
    arrowHead: partial.arrowHead ?? 'end',
    controlOffset: partial.controlOffset,
  };
  return {
    doc: touchDoc(doc, doc.nodes, {
      connections: {
        ...doc.connections,
        [connection.id]: connection,
      },
    }),
    connectionId: connection.id,
  };
}

export function updateConnection(
  doc: MindDocument,
  connectionId: string,
  patch: Partial<CrossConnection>,
): MindDocument {
  const existing = doc.connections[connectionId];
  if (!existing) return doc;
  return touchDoc(doc, doc.nodes, {
    connections: {
      ...doc.connections,
      [connectionId]: { ...existing, ...patch },
    },
  });
}

export function deleteConnection(doc: MindDocument, connectionId: string): MindDocument {
  if (!doc.connections[connectionId]) return doc;
  const nextConnections = { ...doc.connections };
  delete nextConnections[connectionId];
  return touchDoc(doc, doc.nodes, { connections: nextConnections });
}

export function addTag(
  doc: MindDocument,
  name: string,
  color: string,
): { doc: MindDocument; tagId: string } {
  const cleanName = name.trim();
  if (!cleanName) return { doc, tagId: '' };
  const tag: VisualTag = {
    id: createId('tag'),
    name: cleanName,
    color,
  };
  return {
    doc: touchDoc(doc, doc.nodes, {
      tags: { ...doc.tags, [tag.id]: tag },
    }),
    tagId: tag.id,
  };
}

export function updateTag(
  doc: MindDocument,
  tagId: string,
  patch: Partial<VisualTag>,
): MindDocument {
  const existing = doc.tags[tagId];
  if (!existing) return doc;
  return touchDoc(doc, doc.nodes, {
    tags: {
      ...doc.tags,
      [tagId]: { ...existing, ...patch },
    },
  });
}

export function deleteTag(doc: MindDocument, tagId: string): MindDocument {
  if (!doc.tags[tagId]) return doc;
  const nextTags = { ...doc.tags };
  delete nextTags[tagId];
  const nextNodes: Record<string, MindNode> = {};
  for (const [nid, node] of Object.entries(doc.nodes)) {
    nextNodes[nid] = node.tagIds.includes(tagId)
      ? { ...node, tagIds: node.tagIds.filter((id) => id !== tagId) }
      : node;
  }
  return touchDoc(doc, nextNodes, { tags: nextTags });
}

export function toggleNodeTag(doc: MindDocument, nodeId: string, tagId: string): MindDocument {
  const node = doc.nodes[nodeId];
  if (!node || !doc.tags[tagId]) return doc;
  const exists = node.tagIds.includes(tagId);
  return updateNode(doc, nodeId, {
    tagIds: exists ? node.tagIds.filter((id) => id !== tagId) : [...node.tagIds, tagId],
  });
}
