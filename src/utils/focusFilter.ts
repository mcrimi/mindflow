import { getAncestorIds, getSubtreeIds } from '../model/graph';
import { MindDocument } from '../model/types';

export function computeDimmedNodeSet(
  doc: MindDocument,
  selectedNodeIds: string[],
  activeTagFilterIds: string[],
  focusMode: boolean,
): Set<string> {
  const dimmed = new Set<string>();
  const allIds = Object.keys(doc.nodes);

  if (focusMode && selectedNodeIds.length > 0) {
    const keep = new Set<string>();
    for (const id of selectedNodeIds) {
      if (!doc.nodes[id]) continue;
      keep.add(id);
      for (const anc of getAncestorIds(doc, id)) keep.add(anc);
      for (const desc of getSubtreeIds(doc, id)) keep.add(desc);
    }
    for (const id of allIds) {
      if (!keep.has(id)) dimmed.add(id);
    }
  }

  if (activeTagFilterIds.length > 0) {
    const tagSet = new Set(activeTagFilterIds);
    for (const id of allIds) {
      const node = doc.nodes[id];
      const matches = node.tagIds.some((tid) => tagSet.has(tid));
      if (!matches) {
        dimmed.add(id);
      }
    }
  }

  return dimmed;
}
