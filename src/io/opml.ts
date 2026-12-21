import { createEmptyDocument, createNodeRecord } from '../model/defaults';
import { MindDocument, MindNode } from '../model/types';

function escapeXmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\r?\n/g, '&#10;');
}

function escapeXmlText(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function exportToOpml(doc: MindDocument): string {
  function renderOutline(nodeId: string, indent: string): string {
    const node = doc.nodes[nodeId];
    if (!node) return '';

    const attrs: string[] = [`text="${escapeXmlAttr(node.title)}"`];
    if (node.notes && node.notes.trim()) {
      attrs.push(`_note="${escapeXmlAttr(node.notes)}"`);
    }
    if (node.task?.enabled) {
      attrs.push(`_status="${node.task.completed ? 'checked' : 'unchecked'}"`);
    }

    if (node.children.length === 0) {
      return `${indent}<outline ${attrs.join(' ')} />`;
    }

    const childrenXml = node.children
      .map((cid) => renderOutline(cid, indent + '  '))
      .filter(Boolean)
      .join('\n');

    return `${indent}<outline ${attrs.join(' ')}>\n${childrenXml}\n${indent}</outline>`;
  }

  const bodyLines = doc.roots
    .map((rid) => renderOutline(rid, '    '))
    .filter(Boolean)
    .join('\n');

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<opml version="2.0">',
    '  <head>',
    `    <title>${escapeXmlText(doc.title)}</title>`,
    `    <dateModified>${escapeXmlText(doc.updatedAt)}</dateModified>`,
    '  </head>',
    '  <body>',
    bodyLines,
    '  </body>',
    '</opml>',
    '',
  ].join('\n');
}

export function importFromOpml(xmlText: string, fallbackTitle = 'Imported OPML'): MindDocument {
  const parser = new DOMParser();
  const xml = parser.parseFromString(xmlText, 'text/xml');
  const parserErr = xml.querySelector('parsererror');
  if (parserErr) {
    throw new Error('Invalid OPML file: XML parse error');
  }

  const headTitle = xml.querySelector('opml > head > title')?.textContent?.trim();
  const body = xml.querySelector('opml > body') ?? xml.querySelector('body');
  if (!body) {
    throw new Error('Invalid OPML file: missing <body>');
  }

  const topOutlines = Array.from(body.children).filter(
    (el) => el.tagName.toLowerCase() === 'outline',
  );
  if (topOutlines.length === 0) {
    return createEmptyDocument(headTitle || fallbackTitle);
  }

  const doc = createEmptyDocument(headTitle || fallbackTitle);
  doc.roots = [];
  doc.nodes = {};

  function walkOutline(
    el: Element,
    parentId: string | null,
    rootIndex: number,
    siblingIndex: number,
    parentSide?: 'left' | 'right',
  ): MindNode {
    const text =
      el.getAttribute('text') ??
      el.getAttribute('title') ??
      'Untitled';
    const note = el.getAttribute('_note') ?? el.getAttribute('note') ?? undefined;
    const status = el.getAttribute('_status') ?? el.getAttribute('checked');

    let task: { enabled: boolean; completed: boolean } | undefined;
    if (status === 'checked' || status === 'true' || status === '1') {
      task = { enabled: true, completed: true };
    } else if (status === 'unchecked' || status === 'false' || status === '0') {
      task = { enabled: true, completed: false };
    }

    const side: 'left' | 'right' | undefined =
      parentId === null
        ? undefined
        : parentSide ?? (siblingIndex % 2 === 0 ? 'right' : 'left');

    const node = createNodeRecord(text, parentId, {
      side,
      notes: note && note.trim() ? note : undefined,
      task,
      position: parentId === null ? { x: 0, y: rootIndex * 340 } : undefined,
      style:
        parentId === null
          ? { shape: 'rounded', fontWeight: 'bold', fontSize: 17 }
          : undefined,
    });

    doc.nodes[node.id] = node;
    const childElements = Array.from(el.children).filter(
      (c) => c.tagName.toLowerCase() === 'outline',
    );
    childElements.forEach((childEl, idx) => {
      const childNode = walkOutline(childEl, node.id, rootIndex, idx, side);
      node.children.push(childNode.id);
    });

    return node;
  }

  topOutlines.forEach((el, idx) => {
    const rootNode = walkOutline(el, null, idx, 0);
    doc.roots.push(rootNode.id);
  });

  doc.title = headTitle || doc.nodes[doc.roots[0]]?.title || fallbackTitle;
  return doc;
}
