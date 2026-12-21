import { describe, expect, it } from 'vitest';
import { exportToSvg } from '../../src/io/svgExport';
import {
  UNDERLINE_STROKE_CENTER_INSET,
  computeLayout,
  findSmartDropTarget,
  LayoutNode,
} from '../../src/layout/engine';
import { computeBranchPath, computeConnectionPath } from '../../src/layout/geometry';
import { findSpatialNeighbor } from '../../src/layout/navigation';
import { BUILTIN_THEMES, createEmptyDocument } from '../../src/model/defaults';
import { addChildNode, addRootNode, toggleFold } from '../../src/model/graph';
import { LayoutMode } from '../../src/model/types';

function boxesOverlap(a: LayoutNode, b: LayoutNode): boolean {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

function buildMultiBranchDoc() {
  let doc = createEmptyDocument('Architecture');
  const rootId = doc.roots[0];
  for (let i = 0; i < 6; i += 1) {
    const branch = addChildNode(doc, rootId, {
      title: `Branch ${i + 1}`,
      side: i % 2 === 0 ? 'right' : 'left',
    });
    doc = branch.doc;
    for (let j = 0; j < 3; j += 1) {
      const child = addChildNode(doc, branch.nodeId, {
        title: `Topic ${i + 1}.${j + 1} with longer wrapped description`,
      });
      doc = child.doc;
    }
  }
  return doc;
}

describe('layout/engine, geometry, and navigation', () => {
  const theme = BUILTIN_THEMES[0];

  it.each<LayoutMode>([
    'horizontal-balanced',
    'horizontal-right',
    'horizontal-left',
    'vertical-down',
  ])('guarantees zero node bounding-box overlaps in %s mode', (mode) => {
    const doc = { ...buildMultiBranchDoc(), defaultLayout: mode };
    const layout = computeLayout(doc, theme);
    const visible = Object.values(layout.nodes).filter((n) => !n.hidden);

    expect(visible.length).toBe(25);
    for (let i = 0; i < visible.length; i += 1) {
      for (let j = i + 1; j < visible.length; j += 1) {
        expect(boxesOverlap(visible[i], visible[j])).toBe(false);
      }
    }
  });

  it('hides folded descendants and omits their branches', () => {
    let doc = createEmptyDocument('Root');
    const rootId = doc.roots[0];
    const b1 = addChildNode(doc, rootId, { title: 'B1', side: 'right' });
    const c1 = addChildNode(b1.doc, b1.nodeId, { title: 'Hidden Child' });
    const c2 = addChildNode(c1.doc, c1.nodeId, { title: 'Hidden Grandchild' });
    doc = toggleFold(c2.doc, b1.nodeId, true);

    const layout = computeLayout(doc, theme);
    expect(layout.nodes[b1.nodeId].hidden).toBe(false);
    expect(layout.nodes[c1.nodeId].hidden).toBe(true);
    expect(layout.nodes[c2.nodeId].hidden).toBe(true);
    expect(layout.branches.map((b) => b.toId)).toEqual([b1.nodeId]);
  });

  it('generates tapered organic fill ribbon for depth 1 and stroke for deeper levels', () => {
    let doc = createEmptyDocument('Root');
    const rootId = doc.roots[0];
    const b1 = addChildNode(doc, rootId, { title: 'B1', side: 'right' });
    const c1 = addChildNode(b1.doc, b1.nodeId, { title: 'C1' });
    doc = c1.doc;

    const layout = computeLayout(doc, theme);
    const depth1Branch = layout.branches.find((b) => b.toId === b1.nodeId)!;
    const depth2Branch = layout.branches.find((b) => b.toId === c1.nodeId)!;

    const shape1 = computeBranchPath(depth1Branch, 'organic');
    const shape2 = computeBranchPath(depth2Branch, 'organic');
    expect(shape1.kind).toBe('fill');
    expect(shape1.d).toContain('Z');
    expect(shape2.kind).toBe('stroke');

    const connGeom = computeConnectionPath(layout.nodes[b1.nodeId], layout.nodes[c1.nodeId]);
    expect(connGeom.d).toContain('Q ');
  });

  it('navigates spatially across balanced branches and multiple roots', () => {
    let doc = createEmptyDocument('Main');
    const root1 = doc.roots[0];
    const right1 = addChildNode(doc, root1, { title: 'Right 1', side: 'right' });
    const right2 = addChildNode(right1.doc, root1, { title: 'Right 2', side: 'right' });
    const left1 = addChildNode(right2.doc, root1, { title: 'Left 1', side: 'left' });
    const root2 = addRootNode(left1.doc, { x: 0, y: 400 }, { title: 'Second Root' });
    doc = root2.doc;

    const layout = computeLayout(doc, theme);

    expect(findSpatialNeighbor(doc, layout, root1, 'left')).toBe(left1.nodeId);
    const steppedRight = findSpatialNeighbor(doc, layout, root1, 'right');
    expect([right1.nodeId, right2.nodeId]).toContain(steppedRight);
    expect(findSpatialNeighbor(doc, layout, right1.nodeId, 'left')).toBe(root1);
    expect(findSpatialNeighbor(doc, layout, right1.nodeId, 'down')).toBe(right2.nodeId);
    expect(findSpatialNeighbor(doc, layout, right2.nodeId, 'up')).toBe(right1.nodeId);
    // Jump down from root1 towards second floating root
    expect(findSpatialNeighbor(doc, layout, root1, 'down')).toBe(root2.nodeId);
  });

  it('scales branch spacing monotonically across compact, balanced, and airy densities without overlaps', () => {
    const base = buildMultiBranchDoc();
    const rootId = base.roots[0];
    const firstRightId = base.nodes[rootId].children[0];

    const compactLayout = computeLayout({ ...base, density: 'compact' }, theme);
    const balancedLayout = computeLayout({ ...base, density: 'balanced' }, theme);
    const airyLayout = computeLayout({ ...base, density: 'airy' }, theme);

    for (const lay of [compactLayout, balancedLayout, airyLayout]) {
      const visible = Object.values(lay.nodes).filter((n) => !n.hidden);
      for (let i = 0; i < visible.length; i += 1) {
        for (let j = i + 1; j < visible.length; j += 1) {
          expect(boxesOverlap(visible[i], visible[j])).toBe(false);
        }
      }
    }

    const gapOf = (lay: typeof compactLayout) =>
      lay.nodes[firstRightId].x - (lay.nodes[rootId].x + lay.nodes[rootId].width);

    expect(gapOf(compactLayout)).toBeLessThan(gapOf(balancedLayout));
    expect(gapOf(balancedLayout)).toBeLessThan(gapOf(airyLayout));
  });

  it('draws seamless continuous SVG underline branches with single-child baseline alignment', () => {
    let doc = createEmptyDocument('Mind Map');
    const rootId = doc.roots[0];
    const b1 = addChildNode(doc, rootId, { title: 'Parent Underline', side: 'right' });
    const c1 = addChildNode(b1.doc, b1.nodeId, { title: 'Child Underline' });
    doc = { ...c1.doc, mapSkin: 'underline' };

    const underlineLayout = computeLayout(doc, theme);
    const parentBox = underlineLayout.nodes[b1.nodeId];
    const childBox = underlineLayout.nodes[c1.nodeId];
    const depth1Branch = underlineLayout.branches.find((b) => b.toId === b1.nodeId)!;
    const depth2Branch = underlineLayout.branches.find((b) => b.toId === c1.nodeId)!;

    expect(depth1Branch.toUnderline).toBe(true);
    expect(depth1Branch.toEndX).toBeCloseTo(parentBox.x + parentBox.width, 2);
    expect(depth1Branch.toY).toBeCloseTo(
      parentBox.y + parentBox.height - UNDERLINE_STROKE_CENTER_INSET,
      2,
    );
    expect(depth2Branch.fromUnderline).toBe(true);
    expect(depth2Branch.toUnderline).toBe(true);
    expect(depth2Branch.toEndX).toBeCloseTo(childBox.x + childBox.width, 2);
    // Single-child underline continuation aligns flush on the exact same baseline Y
    expect(depth2Branch.fromY).toBeCloseTo(depth2Branch.toY, 2);

    const straightShape = computeBranchPath(depth2Branch, 'organic');
    expect(straightShape.kind).toBe('stroke');
    expect(straightShape.d).toContain(`L ${(childBox.x + childBox.width).toFixed(1)} ${depth2Branch.toY.toFixed(1)}`);

    const cardsLayout = computeLayout({ ...doc, mapSkin: 'cards' }, theme);
    const cardsBranch = cardsLayout.branches.find((b) => b.toId === c1.nodeId)!;
    const cardsChildBox = cardsLayout.nodes[c1.nodeId];
    expect(cardsBranch.toY).toBeCloseTo(cardsChildBox.y + cardsChildBox.height / 2, 2);

    const svg = exportToSvg(doc, theme);
    expect(svg).toContain('stroke-linecap="round"');
    expect(svg).toContain('stroke-linejoin="round"');
    expect(svg).toContain(`L ${(childBox.x + childBox.width).toFixed(1)} ${depth2Branch.toY.toFixed(1)}`);
  });

  it('honors explicit node style.width by wrapping lines cleanly without overlaps', () => {
    let doc = createEmptyDocument('Root');
    const rootId = doc.roots[0];
    const longNode = addChildNode(doc, rootId, {
      title: 'Writing differentiation integration and recursion cleanly',
      side: 'right',
    });
    const wideDoc = { ...longNode.doc, mapSkin: 'underline' as const };
    const narrowDoc = {
      ...wideDoc,
      nodes: {
        ...wideDoc.nodes,
        [longNode.nodeId]: {
          ...wideDoc.nodes[longNode.nodeId],
          style: { width: 120 },
        },
      },
    };

    const wideLayout = computeLayout(wideDoc, theme);
    const narrowLayout = computeLayout(narrowDoc, theme);

    expect(narrowLayout.nodes[longNode.nodeId].width).toBe(120);
    expect(narrowLayout.nodes[longNode.nodeId].width).toBeLessThan(
      wideLayout.nodes[longNode.nodeId].width,
    );
    expect(narrowLayout.nodes[longNode.nodeId].height).toBeGreaterThan(
      wideLayout.nodes[longNode.nodeId].height,
    );
  });

  it('remembers last-visited child and walks seamlessly across cousins at the same depth', () => {
    let doc = createEmptyDocument('Root');
    const rootId = doc.roots[0];
    const b1 = addChildNode(doc, rootId, { title: 'Branch 1', side: 'right' });
    const b1c1 = addChildNode(b1.doc, b1.nodeId, { title: 'B1 Child 1' });
    const b1c2 = addChildNode(b1c1.doc, b1.nodeId, { title: 'B1 Child 2' });
    const b2 = addChildNode(b1c2.doc, rootId, { title: 'Branch 2', side: 'right' });
    const b2c1 = addChildNode(b2.doc, b2.nodeId, { title: 'B2 Child 1' });
    doc = b2c1.doc;

    const layout = computeLayout(doc, theme);
    // Remembered child takes priority over middle default when stepping right into Branch 1
    expect(
      findSpatialNeighbor(doc, layout, b1.nodeId, 'right', {
        lastVisitedChildByParent: { [b1.nodeId]: b1c1.nodeId },
      }),
    ).toBe(b1c1.nodeId);

    // Pressing down from the last child of Branch 1 walks seamlessly to the first cousin in Branch 2
    expect(findSpatialNeighbor(doc, layout, b1c2.nodeId, 'down')).toBe(b2c1.nodeId);
    expect(findSpatialNeighbor(doc, layout, b2c1.nodeId, 'up')).toBe(b1c2.nodeId);
  });

  it('ignores stray child manualOffset when smartLayout is enabled and honors it in freeform mode', () => {
    let doc = createEmptyDocument('Smart Root');
    const rootId = doc.roots[0];
    const b1 = addChildNode(doc, rootId, {
      title: 'Offset Child',
      side: 'right',
      manualOffset: { dx: 180, dy: 120 },
    });
    doc = b1.doc;

    const smartLayout = computeLayout({ ...doc, smartLayout: true }, theme);
    const cleanDoc = {
      ...doc,
      smartLayout: false,
      nodes: {
        ...doc.nodes,
        [b1.nodeId]: { ...doc.nodes[b1.nodeId], manualOffset: undefined },
      },
    };
    const naturalLayout = computeLayout(cleanDoc, theme);
    const freeformLayout = computeLayout({ ...doc, smartLayout: false }, theme);

    expect(smartLayout.nodes[b1.nodeId].x).toBeCloseTo(naturalLayout.nodes[b1.nodeId].x, 2);
    expect(smartLayout.nodes[b1.nodeId].y).toBeCloseTo(naturalLayout.nodes[b1.nodeId].y, 2);
    expect(freeformLayout.nodes[b1.nodeId].x).toBeCloseTo(naturalLayout.nodes[b1.nodeId].x + 180, 2);
    expect(freeformLayout.nodes[b1.nodeId].y).toBeCloseTo(naturalLayout.nodes[b1.nodeId].y + 120, 2);
  });

  it('magnetically snaps findSmartDropTarget to nearest sibling slot in smart layout mode', () => {
    let doc = createEmptyDocument('Root');
    const rootId = doc.roots[0];
    const a = addChildNode(doc, rootId, { title: 'Branch A', side: 'right' });
    const b = addChildNode(a.doc, rootId, { title: 'Branch B', side: 'right' });
    doc = { ...b.doc, smartLayout: true };

    const layout = computeLayout(doc, theme);
    const boxB = layout.nodes[b.nodeId];
    // Point 55px below Branch B (outside direct padY=18, inside smart magnetic radius=115)
    const snapped = findSmartDropTarget(
      { x: boxB.x + boxB.width / 2, y: boxB.y + boxB.height + 55 },
      new Set([a.nodeId]),
      layout,
      doc,
    );
    expect(snapped).toEqual({ type: 'after', targetId: b.nodeId });

    // Point far away falls back to canvas
    const farAway = findSmartDropTarget(
      { x: boxB.x + 800, y: boxB.y + 800 },
      new Set([a.nodeId]),
      layout,
      doc,
    );
    expect(farAway.type).toBe('canvas');
  });
});
