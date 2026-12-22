import { beforeEach, describe, expect, it } from 'vitest';
import {
  buildFountainOutlinePath,
  constrainShapeEndpoint,
  doesPointHitStroke,
  getStrokeBounds,
  getStrokeRenderData,
  isStrokeInsideLasso,
} from '../../src/drawing/inkEngine';
import { BUILTIN_THEMES, resolveInkToneColor } from '../../src/model/defaults';
import { DrawingStroke } from '../../src/model/types';
import { useMindStore } from '../../src/store/useMindStore';

describe('tactile ink drawing engine & store', () => {
  beforeEach(() => {
    useMindStore.getState().newDocument('Sketch Test');
  });

  it('builds closed variable-width calligraphy outlines for fountain pen strokes and taps', () => {
    const tapPath = buildFountainOutlinePath([{ x: 10, y: 20, p: 0.5, t: 0 }], 3);
    expect(tapPath).toContain('A ');
    expect(tapPath.endsWith('Z')).toBe(true);

    const sweepPath = buildFountainOutlinePath(
      [
        { x: 0, y: 0, p: 0.5, t: 0 },
        { x: 12, y: 4, p: 0.5, t: 25 },
        { x: 34, y: 12, p: 0.5, t: 50 },
        { x: 70, y: 14, p: 0.5, t: 75 },
      ],
      3.2,
    );
    expect(sweepPath.startsWith('M ')).toBe(true);
    expect(sweepPath).toContain('Q ');
    expect(sweepPath.endsWith('Z')).toBe(true);
  });

  it('renders distinct geometries for fineliner, textured pencil, highlighter, and shape assist', () => {
    const pts = [
      { x: 0, y: 0, p: 0.5, t: 0 },
      { x: 80, y: 40, p: 0.5, t: 80 },
    ];
    const base = { id: 's1', tone: 'ink' as const, size: 2.5, points: pts, createdAt: 'now' };

    const pencil = getStrokeRenderData({ ...base, tool: 'pencil' });
    expect(pencil.kind).toBe('pencil');
    expect(pencil.secondaryD).toBeTruthy();

    const hl = getStrokeRenderData({ ...base, tool: 'highlighter' });
    expect(hl.isHighlighter).toBe(true);
    expect(hl.strokeWidth).toBeGreaterThanOrEqual(12);
    expect(hl.opacity).toBeLessThan(0.35);

    const arrow = getStrokeRenderData({ ...base, tool: 'arrow' });
    expect(arrow.kind).toBe('shape');
    expect(arrow.secondaryD).toContain('M ');

    // Shift constrains line/arrow angles to 15-degree increments and boxes to 1:1 squares
    const snappedLine = constrainShapeEndpoint('line', pts[0], { x: 100, y: 6, p: 0.5, t: 10 }, true);
    expect(Math.abs(snappedLine.y)).toBeLessThan(0.5);

    const snappedBox = constrainShapeEndpoint(
      'rectangle',
      pts[0],
      { x: 100, y: 40, p: 0.5, t: 10 },
      true,
    );
    expect(Math.abs(snappedBox.x)).toBeCloseTo(Math.abs(snappedBox.y), 3);
  });

  it('accurately hit-tests eraser sweeps and freehand lasso polygons', () => {
    const rectStroke: DrawingStroke = {
      id: 'rect1',
      tool: 'rectangle',
      tone: 'ink',
      size: 2,
      createdAt: 'now',
      points: [
        { x: 100, y: 100, p: 0.5, t: 0 },
        { x: 200, y: 180, p: 0.5, t: 50 },
      ],
    };

    // Hits top edge, misses far outside & hollow center
    expect(doesPointHitStroke(rectStroke, 150, 102, 8)).toBe(true);
    expect(doesPointHitStroke(rectStroke, 150, 140, 8)).toBe(false);
    expect(doesPointHitStroke(rectStroke, 30, 30, 8)).toBe(false);

    const bounds = getStrokeBounds(rectStroke);
    expect(bounds.minX).toBeLessThan(100);
    expect(bounds.maxX).toBeGreaterThan(200);

    const enclosingLasso = [
      { x: 80, y: 80 },
      { x: 220, y: 80 },
      { x: 220, y: 200 },
      { x: 80, y: 200 },
    ];
    expect(isStrokeInsideLasso(rectStroke, enclosingLasso)).toBe(true);

    const distantLasso = [
      { x: -100, y: -100 },
      { x: -10, y: -100 },
      { x: -10, y: -10 },
      { x: -100, y: -10 },
    ];
    expect(isStrokeInsideLasso(rectStroke, distantLasso)).toBe(false);
  });

  it('supports semantic ink tone adaptation across Warm, Grey, and Night E-Ink paper', () => {
    const warm = BUILTIN_THEMES.find((t) => t.id === 'eink-warm')!;
    const night = BUILTIN_THEMES.find((t) => t.id === 'eink-night')!;

    expect(resolveInkToneColor('ink', warm, true)).toBe('#1B1B19');
    expect(resolveInkToneColor('ink', night, true)).toBe('#E4E2DB');
    expect(resolveInkToneColor('red', warm, true)).toBe('#B22820');
    expect(resolveInkToneColor('red', night, true)).toBe('#D9483B');
    // Pure B&W mode collapses editorial red back to primary ink
    expect(resolveInkToneColor('red', warm, false)).toBe('#1B1B19');
  });

  it('performs full drawing CRUD with unified undo/redo in useMindStore', () => {
    const store = useMindStore.getState();
    const id1 = store.addStroke({
      tool: 'fountain',
      tone: 'ink',
      size: 2.5,
      points: [
        { x: 10, y: 10, p: 0.5, t: 0 },
        { x: 50, y: 20, p: 0.5, t: 30 },
      ],
    });
    expect(useMindStore.getState().document.strokes).toHaveLength(1);

    useMindStore.getState().moveStrokes([id1], 25, -10);
    expect(useMindStore.getState().document.strokes?.[0].points[0]).toMatchObject({
      x: 35,
      y: 0,
    });

    useMindStore.getState().recolorStrokes([id1], 'red');
    expect(useMindStore.getState().document.strokes?.[0].tone).toBe('red');

    const dupIds = useMindStore.getState().duplicateStrokes([id1]);
    expect(dupIds).toHaveLength(1);
    expect(useMindStore.getState().document.strokes).toHaveLength(2);

    useMindStore.getState().deleteStrokes([dupIds[0]]);
    expect(useMindStore.getState().document.strokes).toHaveLength(1);

    // Undo restores deleted duplicate
    useMindStore.getState().undo();
    expect(useMindStore.getState().document.strokes).toHaveLength(2);

    // Clear removes all strokes and undo brings them back
    useMindStore.getState().clearStrokes();
    expect(useMindStore.getState().document.strokes).toHaveLength(0);
    useMindStore.getState().undo();
    expect(useMindStore.getState().document.strokes).toHaveLength(2);
  });
});
