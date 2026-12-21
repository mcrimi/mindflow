import { createEmptyDocument, createNodeRecord } from '../model/defaults';
import { MindDocument, MindNode, Side } from '../model/types';

export function importFromFreemind(
  xmlText: string,
  fallbackTitle = 'Imported FreeMind',
): MindDocument {
  const parser = new DOMParser();
  const xml = parser.parseFromString(xmlText, 'text/xml');
  if (xml.querySelector('parsererror')) {
    throw new Error('Invalid FreeMind (.mm) file: XML parse error');
  }

  const rootEl = xml.querySelector('map > node') ?? xml.querySelector('node');
  if (!rootEl) {
    return createEmptyDocument(fallbackTitle);
  }

  const doc = createEmptyDocument(rootEl.getAttribute('TEXT') || fallbackTitle);
  doc.roots = [];
  doc.nodes = {};

  function walkNode(
    el: Element,
    parentId: string | null,
    siblingIndex: number,
    inheritedSide?: Side,
  ): MindNode {
    const title = el.getAttribute('TEXT')?.trim() || 'Untitled';
    const posAttr = el.getAttribute('POSITION');
    const folded = el.getAttribute('FOLDED') === 'true';

    let side: Side | undefined = undefined;
    if (parentId !== null) {
      if (posAttr === 'left' || posAttr === 'right') {
        side = posAttr;
      } else if (inheritedSide) {
        side = inheritedSide;
      } else {
        side = siblingIndex % 2 === 0 ? 'right' : 'left';
      }
    }

    const richNote = Array.from(el.children)
      .find((c) => c.tagName.toLowerCase() === 'richcontent' && c.getAttribute('TYPE') === 'NOTE')
      ?.textContent?.trim();

    const node = createNodeRecord(title, parentId, {
      side,
      folded: folded || undefined,
      notes: richNote || undefined,
      position: parentId === null ? { x: 0, y: 0 } : undefined,
      style:
        parentId === null
          ? { shape: 'rounded', fontWeight: 'bold', fontSize: 17 }
          : undefined,
    });

    doc.nodes[node.id] = node;
    const children = Array.from(el.children).filter(
      (c) => c.tagName.toLowerCase() === 'node',
    );
    children.forEach((childEl, idx) => {
      const child = walkNode(childEl, node.id, idx, side);
      node.children.push(child.id);
    });

    return node;
  }

  const rootNode = walkNode(rootEl, null, 0);
  doc.roots.push(rootNode.id);
  doc.title = rootNode.title || fallbackTitle;
  return doc;
}
