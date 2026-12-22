import { beforeEach, describe, expect, it } from 'vitest';
import {
  clearInternalClipboard,
  pasteFromClipboardData,
  serializeNodesForClipboard,
} from '../../src/store/clipboard';
import { useMindStore } from '../../src/store/useMindStore';
import { computeDimmedNodeSet } from '../../src/utils/focusFilter';

describe('store & clipboard', () => {
  beforeEach(() => {
    clearInternalClipboard();
    useMindStore.getState().newDocument('Test Root');
  });

  it('supports undo, redo, and transaction coalescing', () => {
    const store = useMindStore.getState();
    const rootId = store.document.roots[0];

    const c1 = store.addChild(rootId, { title: 'Child 1' });
    expect(useMindStore.getState().document.nodes[c1]).toBeDefined();
    expect(useMindStore.getState().past).toHaveLength(1);

    // Transaction coalesces multiple silent updates into 1 undo step
    store.beginTransaction();
    store.updateNodeById(c1, { position: { x: 10, y: 10 } }, false);
    store.updateNodeById(c1, { position: { x: 50, y: 60 } }, false);
    store.commitTransaction();

    expect(useMindStore.getState().past).toHaveLength(2);
    useMindStore.getState().undo();
    expect(useMindStore.getState().document.nodes[c1].position).toBeUndefined();

    useMindStore.getState().undo();
    expect(useMindStore.getState().document.nodes[c1]).toBeUndefined();

    useMindStore.getState().redo();
    expect(useMindStore.getState().document.nodes[c1].title).toBe('Child 1');
  });

  it('copies subtrees cleanly and parses pasted indented text into nested nodes', () => {
    const store = useMindStore.getState();
    const rootId = store.document.roots[0];
    const c1 = store.addChild(rootId, { title: 'Alpha' });
    store.addChild(c1, { title: 'Nested A' });

    const { markdownText } = serializeNodesForClipboard(
      useMindStore.getState().document,
      [c1],
    );
    expect(markdownText).toContain('Alpha');
    expect(markdownText).toContain('Nested A');

    // Paste internal subtree
    const pastedIds = useMindStore.getState().pasteIntoSelected();
    expect(pastedIds).toHaveLength(1);
    const updatedDoc = useMindStore.getState().document;
    expect(updatedDoc.nodes[pastedIds[0]].title).toBe('Alpha');
    expect(updatedDoc.nodes[pastedIds[0]].children).toHaveLength(1);

    // Paste external indented text
    const extRes = pasteFromClipboardData(
      updatedDoc,
      rootId,
      'External Parent\n  External Child\n    Grandchild',
    );
    expect(extRes.insertedRootIds).toHaveLength(1);
    const extRoot = extRes.doc.nodes[extRes.insertedRootIds[0]];
    expect(extRoot.title).toBe('External Parent');
    expect(extRes.doc.nodes[extRoot.children[0]].title).toBe('External Child');
  });

  it('computes Focus Mode & Tag Filter dimming and Quick Entry + Search stepping', () => {
    const store = useMindStore.getState();
    const rootId = store.document.roots[0];
    store.selectNodes([rootId]);
    store.applyQuickEntry('Sprint 1\n  Design Tokens\n  [ ] E2E Tests #qa', 'child');

    const doc = useMindStore.getState().document;
    const sprintId = doc.nodes[rootId].children[0];
    const designId = doc.nodes[sprintId].children[0];
    const e2eId = doc.nodes[sprintId].children[1];

    const dimmedFocus = computeDimmedNodeSet(doc, [designId], [], true);
    expect(dimmedFocus.has(rootId)).toBe(false);
    expect(dimmedFocus.has(sprintId)).toBe(false);
    expect(dimmedFocus.has(designId)).toBe(false);
    expect(dimmedFocus.has(e2eId)).toBe(true);

    // Search stepping
    useMindStore.getState().setSearchQuery('E2E');
    expect(useMindStore.getState().searchMatchIds).toEqual([e2eId]);
  });

  it('tracks pending style edits, propagates across whole map with 1-step undo, and persists Map Presets for new maps', () => {
    const store = useMindStore.getState();
    const rootId = store.document.roots[0];
    const a = store.addChild(rootId, { title: 'Branch A' });
    const b = store.addChild(rootId, { title: 'Branch B' });

    // Editing a node style populates pendingStyleChange
    useMindStore.getState().updateNodeById(a, { style: { branchColor: '#B22820' } });
    const pending = useMindStore.getState().pendingStyleChange;
    expect(pending).not.toBeNull();
    expect(pending?.sourceNodeId).toBe(a);
    expect(pending?.label).toBe('Branch ink');

    // Propagate to Whole Map in 1 click
    useMindStore.getState().applyPendingStyleToScope('whole-map');
    expect(useMindStore.getState().pendingStyleChange).toBeNull();
    expect(useMindStore.getState().document.nodes[rootId].style?.branchColor).toBe('#B22820');
    expect(useMindStore.getState().document.nodes[a].style?.branchColor).toBe('#B22820');
    expect(useMindStore.getState().document.nodes[b].style?.branchColor).toBe('#B22820');

    // Single undo reverts the whole-map propagation cleanly
    useMindStore.getState().undo();
    expect(useMindStore.getState().document.nodes[b].style?.branchColor).toBeUndefined();
    expect(useMindStore.getState().document.nodes[a].style?.branchColor).toBe('#B22820');

    // Unify All Nodes clears stray custom overrides
    useMindStore.getState().unifyMapStyles();
    expect(useMindStore.getState().document.nodes[a].style).toBeUndefined();

    // Applying a Map Preset applies cohesive settings and persists for New Maps
    useMindStore.getState().applyMapPreset('architect-mono');
    const styledDoc = useMindStore.getState().document;
    expect(styledDoc.themeId).toBe('eink-grey');
    expect(styledDoc.fontPreset).toBe('ibm-mono');
    expect(styledDoc.mapSkin).toBe('wireframe');
    expect(styledDoc.canvasBackground).toBe('grid');
    expect(styledDoc.branchStyle).toBe('orthogonal');

    useMindStore.getState().newDocument('Fresh Consistent Map');
    const freshDoc = useMindStore.getState().document;
    expect(freshDoc.themeId).toBe('eink-grey');
    expect(freshDoc.fontPreset).toBe('ibm-mono');
    expect(freshDoc.mapSkin).toBe('wireframe');
    expect(freshDoc.canvasBackground).toBe('grid');

    // Reset persisted preset back to editorial-plates for clean isolation
    useMindStore.getState().applyMapPreset('editorial-plates');
  });
});
