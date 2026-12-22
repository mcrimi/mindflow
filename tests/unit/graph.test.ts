import { describe, expect, it } from 'vitest';
import { BUILTIN_THEMES, createEmptyDocument } from '../../src/model/defaults';
import {
  addChildNode,
  addConnection,
  addRootNode,
  addSiblingNode,
  addTag,
  applyDropTargetToDocument,
  applyStyleToSubtree,
  computeTaskProgress,
  cycleTaskStatus,
  deleteConnection,
  deleteNodes,
  deleteTag,
  detachNodeAsRoot,
  getBranchColor,
  getTaskStatus,
  reorderSibling,
  reparentNode,
  setNodesTag,
  setNodesTask,
  setTaskStatus,
  sortChildren,
  toggleFold,
  toggleNodeTag,
  toggleSubtreeTasks,
  toggleTask,
  toggleTaskCompleted,
  updateNodes,
} from '../../src/model/graph';

describe('model/graph', () => {
  it('adds children, siblings, and floating roots immutably', () => {
    const base = createEmptyDocument('Root');
    const rootId = base.roots[0];

    const r1 = addChildNode(base, rootId, { title: 'Branch A', side: 'right' });
    const r2 = addSiblingNode(r1.doc, r1.nodeId, { title: 'Branch B' });
    const r3 = addRootNode(r2.doc, { x: 400, y: 300 }, { title: 'Second Root' });

    expect(Object.keys(base.nodes)).toHaveLength(1);
    expect(r3.doc.roots).toHaveLength(2);
    expect(r3.doc.nodes[rootId].children).toEqual([r1.nodeId, r2.nodeId]);
    expect(r3.doc.nodes[r2.nodeId].side).toBe('right');
  });

  it('prevents cycles during reparentNode and propagates side', () => {
    let doc = createEmptyDocument('Root');
    const rootId = doc.roots[0];
    const a = addChildNode(doc, rootId, { title: 'A', side: 'left' });
    doc = a.doc;
    const b = addChildNode(doc, a.nodeId, { title: 'B' });
    doc = b.doc;
    const c = addChildNode(doc, rootId, { title: 'C', side: 'right' });
    doc = c.doc;

    // Attempt cycle: reparent A under its child B -> must be no-op
    const cycleAttempt = reparentNode(doc, a.nodeId, b.nodeId);
    expect(cycleAttempt).toBe(doc);

    // Valid reparent: move A under C (which is on right side)
    const moved = reparentNode(doc, a.nodeId, c.nodeId);
    expect(moved.nodes[a.nodeId].parentId).toBe(c.nodeId);
    expect(moved.nodes[a.nodeId].side).toBe('right');
    expect(moved.nodes[b.nodeId].side).toBe('right');
    expect(moved.nodes[rootId].children).toEqual([c.nodeId]);
  });

  it('deletes subtrees or reparents children when requested while protecting sole root', () => {
    let doc = createEmptyDocument('Root');
    const rootId = doc.roots[0];
    const a = addChildNode(doc, rootId, { title: 'A' });
    doc = a.doc;
    const b = addChildNode(doc, a.nodeId, { title: 'B' });
    doc = b.doc;

    // Deleting sole root directly is prevented
    expect(deleteNodes(doc, [rootId])).toBe(doc);

    // Delete A keeping children -> B moves under Root
    const reparented = deleteNodes(doc, [a.nodeId], { reparentChildren: true });
    expect(reparented.nodes[a.nodeId]).toBeUndefined();
    expect(reparented.nodes[b.nodeId].parentId).toBe(rootId);
    expect(reparented.nodes[rootId].children).toEqual([b.nodeId]);

    // Delete B cascades cleanly
    const pruned = deleteNodes(reparented, [b.nodeId]);
    expect(pruned.nodes[b.nodeId]).toBeUndefined();
    expect(pruned.nodes[rootId].children).toEqual([]);
  });

  it('detaches node as root, reorders siblings, and sorts children alphabetically', () => {
    let doc = createEmptyDocument('Root');
    const rootId = doc.roots[0];
    const z = addChildNode(doc, rootId, { title: 'Zebra' });
    const a = addChildNode(z.doc, rootId, { title: 'Alpha' });
    const m = addChildNode(a.doc, rootId, { title: 'Mango' });
    doc = m.doc;

    const reordered = reorderSibling(doc, m.nodeId, 0);
    expect(reordered.nodes[rootId].children).toEqual([m.nodeId, z.nodeId, a.nodeId]);

    const sorted = sortChildren(reordered, rootId);
    expect(sorted.nodes[rootId].children).toEqual([a.nodeId, m.nodeId, z.nodeId]);

    const detached = detachNodeAsRoot(sorted, a.nodeId, { x: 250, y: 200 });
    expect(detached.roots).toContain(a.nodeId);
    expect(detached.nodes[a.nodeId].parentId).toBeNull();
    expect(detached.nodes[rootId].children).toEqual([m.nodeId, z.nodeId]);
  });

  it('computes recursive task progress across nested depths and handles fold/tags/connections', () => {
    let doc = createEmptyDocument('Root');
    const rootId = doc.roots[0];
    const parent = addChildNode(doc, rootId, { title: 'Parent' });
    const t1 = addChildNode(parent.doc, parent.nodeId, { title: 'T1' });
    const t2 = addChildNode(t1.doc, parent.nodeId, { title: 'T2' });
    const sub = addChildNode(t2.doc, t2.nodeId, { title: 'Nested T3' });
    const sub2 = addChildNode(sub.doc, t2.nodeId, { title: 'Nested T4' });
    doc = sub2.doc;

    doc = toggleTask(doc, t1.nodeId, true);
    doc = toggleTaskCompleted(doc, t1.nodeId, true);
    doc = toggleTask(doc, t2.nodeId, true);
    doc = toggleTask(doc, sub.nodeId, true);
    doc = toggleTaskCompleted(doc, sub.nodeId, true);
    doc = toggleTask(doc, sub2.nodeId, true);

    // t2 wraps active subtasks (sub, sub2) so it acts as a progress group rather than an extra leaf task
    expect(computeTaskProgress(doc, t2.nodeId)).toEqual({ total: 2, completed: 1 });
    expect(computeTaskProgress(doc, parent.nodeId)).toEqual({ total: 3, completed: 2 });
    expect(computeTaskProgress(doc, rootId)).toEqual({ total: 3, completed: 2 });

    // Clicking a task group's progress ring toggles all descendant subtasks
    const allDone = toggleSubtreeTasks(doc, t2.nodeId);
    expect(computeTaskProgress(allDone, t2.nodeId)).toEqual({ total: 2, completed: 2 });
    expect(computeTaskProgress(allDone, parent.nodeId)).toEqual({ total: 3, completed: 3 });
    const resetSubtree = toggleSubtreeTasks(allDone, t2.nodeId);
    expect(computeTaskProgress(resetSubtree, t2.nodeId)).toEqual({ total: 2, completed: 0 });

    const folded = toggleFold(doc, parent.nodeId, true);
    expect(folded.nodes[parent.nodeId].folded).toBe(true);

    const tagRes = addTag(folded, 'Urgent', '#EF4444');
    doc = toggleNodeTag(tagRes.doc, t1.nodeId, tagRes.tagId);
    expect(doc.nodes[t1.nodeId].tagIds).toEqual([tagRes.tagId]);

    doc = deleteTag(doc, tagRes.tagId);
    expect(doc.nodes[t1.nodeId].tagIds).toEqual([]);

    const connRes = addConnection(doc, t1.nodeId, sub.nodeId, { label: 'Relates' });
    expect(Object.keys(connRes.doc.connections)).toHaveLength(1);
    const deletedConn = deleteConnection(connRes.doc, connRes.connectionId);
    expect(Object.keys(deletedConn.connections)).toHaveLength(0);

    // Branch color inheritance
    const color = getBranchColor(doc, sub.nodeId, BUILTIN_THEMES[0]);
    expect(color).toBe(BUILTIN_THEMES[0].branchPalette[0]);
  });

  it('cycles 4-state workflow tasks, excludes cancelled from progress, and auto-completes parents when enabled', () => {
    let doc = createEmptyDocument('Root');
    doc = {
      ...doc,
      taskOptions: {
        checkboxStyle: 'diamond',
        taskMode: 'workflow',
        progressStyle: 'pill',
        autoCompleteParent: true,
        strikethroughCompleted: true,
        dimCompleted: true,
      },
    };
    const rootId = doc.roots[0];
    const parent = addChildNode(doc, rootId, { title: 'Parent' });
    const t1 = addChildNode(parent.doc, parent.nodeId, { title: 'Task 1' });
    const t2 = addChildNode(t1.doc, parent.nodeId, { title: 'Task 2' });
    doc = toggleTask(t2.doc, parent.nodeId, true);
    doc = toggleTask(doc, t1.nodeId, true);
    doc = toggleTask(doc, t2.nodeId, true);

    expect(getTaskStatus(doc.nodes[t1.nodeId].task)).toBe('todo');
    doc = cycleTaskStatus(doc, t1.nodeId);
    expect(getTaskStatus(doc.nodes[t1.nodeId].task)).toBe('in-progress');
    doc = cycleTaskStatus(doc, t1.nodeId);
    expect(getTaskStatus(doc.nodes[t1.nodeId].task)).toBe('done');
    expect(doc.nodes[parent.nodeId].task?.completed).toBe(false);

    // Marking sibling t2 as cancelled excludes it from denominator -> parent reaches 1/1 and auto-completes
    doc = setTaskStatus(doc, t2.nodeId, 'cancelled');
    expect(computeTaskProgress(doc, parent.nodeId)).toEqual({ total: 1, completed: 1 });
    expect(getTaskStatus(doc.nodes[parent.nodeId].task)).toBe('done');

    // Cycling t1 from done -> cancelled excludes both (total 0); resetting t1 -> todo uncompletes parent
    doc = cycleTaskStatus(doc, t1.nodeId);
    expect(getTaskStatus(doc.nodes[t1.nodeId].task)).toBe('cancelled');
    doc = cycleTaskStatus(doc, t1.nodeId);
    expect(getTaskStatus(doc.nodes[t1.nodeId].task)).toBe('todo');
    expect(getTaskStatus(doc.nodes[parent.nodeId].task)).toBe('todo');
  });

  it('applies drop targets for before, after, and inside reparenting without sibling index drift', () => {
    let doc = createEmptyDocument('Root');
    const rootId = doc.roots[0];
    const a = addChildNode(doc, rootId, { title: 'A', side: 'right' });
    const b = addChildNode(a.doc, rootId, { title: 'B', side: 'right' });
    const c = addChildNode(b.doc, rootId, { title: 'C', side: 'right' });
    doc = c.doc;

    // Move A after B -> should produce [B, A, C]
    const afterB = applyDropTargetToDocument(doc, a.nodeId, {
      type: 'after',
      targetId: b.nodeId,
    });
    expect(afterB.nodes[rootId].children).toEqual([b.nodeId, a.nodeId, c.nodeId]);

    // Move C before B -> should produce [C, B, A]
    const beforeB = applyDropTargetToDocument(afterB, c.nodeId, {
      type: 'before',
      targetId: b.nodeId,
    });
    expect(beforeB.nodes[rootId].children).toEqual([c.nodeId, b.nodeId, a.nodeId]);

    // Move C inside A on right -> A becomes parent of C
    const insideA = applyDropTargetToDocument(beforeB, c.nodeId, {
      type: 'inside',
      targetId: a.nodeId,
      side: 'right',
    });
    expect(insideA.nodes[a.nodeId].children).toEqual([c.nodeId]);
    expect(insideA.nodes[rootId].children).toEqual([b.nodeId, a.nodeId]);
  });

  it('balances new root branches by subtree node weight and supports explicit insertIndex', () => {
    let doc = createEmptyDocument('Balanced Root');
    const rootId = doc.roots[0];

    const rightBranch = addChildNode(doc, rootId, { title: 'Heavy Right', side: 'right' });
    doc = rightBranch.doc;
    for (let i = 0; i < 3; i += 1) {
      doc = addChildNode(doc, rightBranch.nodeId, { title: `R${i}` }).doc;
    }

    const leftBranch = addChildNode(doc, rootId, { title: 'Light Left', side: 'left' });
    doc = leftBranch.doc;

    // Equal direct child count (1 vs 1), but right subtree weight is 4 vs left weight 1 -> new child goes left
    const autoBalanced = addChildNode(doc, rootId, { title: 'Auto Balanced' });
    expect(autoBalanced.doc.nodes[autoBalanced.nodeId].side).toBe('left');

    // Explicit insertIndex inserts at exact sibling position
    const insertedAtZero = addChildNode(
      autoBalanced.doc,
      rootId,
      { title: 'Inserted First', side: 'right' },
      0,
    );
    expect(insertedAtZero.doc.nodes[rootId].children[0]).toBe(insertedAtZero.nodeId);
  });

  it('defaults new children and siblings under a task parent to tasks and supports before-placement siblings', () => {
    let doc = createEmptyDocument('Task Root');
    doc = {
      ...doc,
      taskOptions: { ...doc.taskOptions, autoCompleteParent: true },
    };
    const rootId = doc.roots[0];
    const parent = addChildNode(doc, rootId, { title: 'Sprint Goal', side: 'right' });
    doc = toggleTask(parent.doc, parent.nodeId, true);
    doc = toggleTaskCompleted(doc, parent.nodeId, true);
    expect(doc.nodes[parent.nodeId].task?.completed).toBe(true);

    // Adding a child to a task parent automatically enables task and un-completes autoComplete parent
    const c1 = addChildNode(doc, parent.nodeId, { title: 'Subtask 1' });
    expect(c1.doc.nodes[c1.nodeId].task).toEqual({
      enabled: true,
      completed: false,
      status: 'todo',
    });
    expect(c1.doc.nodes[parent.nodeId].task?.completed).toBe(false);

    // Adding a sibling before Subtask 1 also inherits task from the task parent and inserts before it
    const c0 = addSiblingNode(c1.doc, c1.nodeId, { title: 'Subtask 0' }, 'before');
    expect(c0.doc.nodes[c0.nodeId].task?.enabled).toBe(true);
    expect(c0.doc.nodes[parent.nodeId].children).toEqual([c0.nodeId, c1.nodeId]);
  });

  it('batch-updates styles, tasks, and tags across a selection of nodes without clobbering individual props', () => {
    let doc = createEmptyDocument('Batch Root');
    const rootId = doc.roots[0];
    const a = addChildNode(doc, rootId, { title: 'A', style: { width: 140 } });
    const b = addChildNode(a.doc, rootId, { title: 'B', style: { textAlign: 'left' } });
    const tagRes = addTag(b.doc, 'Highlight', '#F8FAFC');
    doc = tagRes.doc;

    const styled = updateNodes(doc, [a.nodeId, b.nodeId], {
      style: { shape: 'pill', branchColor: '#1B1B19', fontPreset: 'garamond' },
    });
    expect(styled.nodes[a.nodeId].style).toEqual({
      width: 140,
      shape: 'pill',
      branchColor: '#1B1B19',
      fontPreset: 'garamond',
    });
    expect(styled.nodes[b.nodeId].style).toEqual({
      textAlign: 'left',
      shape: 'pill',
      branchColor: '#1B1B19',
      fontPreset: 'garamond',
    });

    const reset = updateNodes(
      styled,
      [a.nodeId, b.nodeId],
      { style: undefined },
      { replaceStyle: true },
    );
    expect(reset.nodes[a.nodeId].style).toBeUndefined();
    expect(reset.nodes[b.nodeId].style).toBeUndefined();

    const withTasks = setNodesTask(reset, [a.nodeId, b.nodeId], true);
    expect(withTasks.nodes[a.nodeId].task?.enabled).toBe(true);
    expect(withTasks.nodes[b.nodeId].task?.enabled).toBe(true);

    const tagged = setNodesTag(withTasks, [a.nodeId, b.nodeId], tagRes.tagId, true);
    expect(tagged.nodes[a.nodeId].tagIds).toEqual([tagRes.tagId]);
    expect(tagged.nodes[b.nodeId].tagIds).toEqual([tagRes.tagId]);
    const untagged = setNodesTag(tagged, [a.nodeId, b.nodeId], tagRes.tagId, false);
    expect(untagged.nodes[a.nodeId].tagIds).toEqual([]);
    expect(untagged.nodes[b.nodeId].tagIds).toEqual([]);
  });

  it('inherits parent visual styles on new children and siblings by default while ignoring width and default root style', () => {
    let doc = createEmptyDocument('Fresh Root');
    const rootId = doc.roots[0];

    // Default unstyled root does not pollute depth-1 children with hardcoded card styles
    const branch = addChildNode(doc, rootId, { title: 'Styled Branch', side: 'right' });
    expect(branch.doc.nodes[branch.nodeId].style).toBeUndefined();

    // Legacy saved root with default { rounded, bold, 17 } also does not pollute children
    const legacyDoc = {
      ...branch.doc,
      nodes: {
        ...branch.doc.nodes,
        [rootId]: {
          ...branch.doc.nodes[rootId],
          style: { shape: 'rounded' as const, fontWeight: 'bold' as const, fontSize: 17 },
        },
      },
    };
    const fromLegacy = addChildNode(legacyDoc, rootId, { title: 'From Legacy Root' });
    expect(fromLegacy.doc.nodes[fromLegacy.nodeId].style).toBeUndefined();

    // Style the branch node and verify children & siblings inherit visual styles (excluding width & non-root branchColor)
    doc = updateNodes(branch.doc, [branch.nodeId], {
      style: {
        shape: 'pill',
        fillColor: '#1B1B19',
        textColor: '#ECEBE6',
        fontPreset: 'garamond',
        fontSize: 16,
        fontWeight: 'bold',
        textAlign: 'left',
        branchStroke: 'dashed',
        branchColor: '#B22820',
        width: 260,
      },
    });

    const child = addChildNode(doc, branch.nodeId, { title: 'Inherited Child' });
    expect(child.doc.nodes[child.nodeId].style).toEqual({
      shape: 'pill',
      fillColor: '#1B1B19',
      textColor: '#ECEBE6',
      fontPreset: 'garamond',
      fontSize: 16,
      fontWeight: 'bold',
      textAlign: 'left',
      branchStroke: 'dashed',
    });
    expect(getBranchColor(child.doc, child.nodeId, BUILTIN_THEMES[0])).toBe('#B22820');

    // Sibling added under the same styled parent also inherits parent style
    const sib = addSiblingNode(child.doc, child.nodeId, { title: 'Inherited Sibling' });
    expect(sib.doc.nodes[sib.nodeId].style).toEqual(child.doc.nodes[child.nodeId].style);

    // Explicit partial.style overrides merge cleanly on top of inherited parent style
    const overridden = addChildNode(sib.doc, branch.nodeId, {
      title: 'Box Child',
      style: { shape: 'rectangle' },
    });
    expect(overridden.doc.nodes[overridden.nodeId].style?.shape).toBe('rectangle');
    expect(overridden.doc.nodes[overridden.nodeId].style?.fontPreset).toBe('garamond');

    // applyStyleToSubtree propagates a parent's updated style to existing children
    const restyledParent = updateNodes(overridden.doc, [branch.nodeId], {
      style: { shape: 'diamond', fillColor: '#064E3B' },
    });
    const cascaded = applyStyleToSubtree(restyledParent, branch.nodeId);
    expect(cascaded.nodes[child.nodeId].style?.shape).toBe('diamond');
    expect(cascaded.nodes[child.nodeId].style?.fillColor).toBe('#064E3B');
    expect(cascaded.nodes[sib.nodeId].style?.shape).toBe('diamond');
  });

  it('propagates styles across branch, same-level, and whole-map scopes and unifies all node overrides cleanly', async () => {
    const {
      applyStylePatchByScope,
      countCustomStyledNodes,
      getNodeIdsByScope,
      unifyDocumentStyles,
    } = await import('../../src/model/graph');

    let doc = createEmptyDocument('Consistent Root');
    const rootId = doc.roots[0];
    const b1 = addChildNode(doc, rootId, { title: 'Branch 1', side: 'right' });
    const b2 = addChildNode(b1.doc, rootId, { title: 'Branch 2', side: 'left' });
    const c1 = addChildNode(b2.doc, b1.nodeId, { title: 'Child 1A' });
    const c2 = addChildNode(c1.doc, b2.nodeId, { title: 'Child 2A' });
    doc = c2.doc;

    // Built-in E-Ink themes use unified primary ink across sibling branches
    expect(getBranchColor(doc, b1.nodeId, BUILTIN_THEMES[0])).toBe(
      getBranchColor(doc, b2.nodeId, BUILTIN_THEMES[0]),
    );
    expect(countCustomStyledNodes(doc)).toBe(0);

    // Scope IDs resolve accurately
    expect(getNodeIdsByScope(doc, b1.nodeId, 'branch').sort()).toEqual([b1.nodeId, c1.nodeId].sort());
    expect(getNodeIdsByScope(doc, b1.nodeId, 'same-level').sort()).toEqual(
      [b1.nodeId, b2.nodeId].sort(),
    );
    expect(getNodeIdsByScope(doc, b1.nodeId, 'whole-map')).toHaveLength(5);

    // Apply branch ink across same-level siblings only
    const levelStyled = applyStylePatchByScope(
      doc,
      b1.nodeId,
      { branchColor: '#B22820' },
      'same-level',
    );
    expect(levelStyled.affectedCount).toBe(2);
    expect(levelStyled.doc.nodes[b1.nodeId].style?.branchColor).toBe('#B22820');
    expect(levelStyled.doc.nodes[b2.nodeId].style?.branchColor).toBe('#B22820');
    expect(levelStyled.doc.nodes[rootId].style?.branchColor).toBeUndefined();

    // Apply font across whole map syncs document.fontPreset and clears per-node font overrides
    const mapFont = applyStylePatchByScope(
      levelStyled.doc,
      c1.nodeId,
      { fontPreset: 'garamond' },
      'whole-map',
    );
    expect(mapFont.doc.fontPreset).toBe('garamond');
    expect(
      Object.values(mapFont.doc.nodes).every((n) => n.style?.fontPreset === undefined),
    ).toBe(true);

    // Unify all nodes clears every stray node style override cleanly
    expect(countCustomStyledNodes(mapFont.doc)).toBe(2);
    const unified = unifyDocumentStyles(mapFont.doc);
    expect(unified.clearedCount).toBe(2);
    expect(countCustomStyledNodes(unified.doc)).toBe(0);
  });
});
