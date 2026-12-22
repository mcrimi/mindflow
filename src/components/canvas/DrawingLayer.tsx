import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Copy, Trash2 } from 'lucide-react';
import {
  constrainShapeEndpoint,
  doesPointHitStroke,
  getStrokeRenderData,
  getStrokesBounds,
  isShapeTool,
  isStrokeInsideLasso,
} from '../../drawing/inkEngine';
import { resolveInkToneColor } from '../../model/defaults';
import {
  DrawingStroke,
  EInkSettings,
  InkTone,
  StrokePoint,
  StrokeTool,
  ThemeDefinition,
} from '../../model/types';
import { useMindStore } from '../../store/useMindStore';

export interface ActiveLassoState {
  points: { x: number; y: number }[];
}

interface DrawingStrokesSvgProps {
  strokes: DrawingStroke[];
  activeStroke: DrawingStroke | null;
  lassoPolygon: { x: number; y: number }[] | null;
  selectedStrokeIds: string[];
  erasingStrokeIds: Set<string>;
  dragOffset: { dx: number; dy: number } | null;
  theme: ThemeDefinition;
  einkSettings: EInkSettings;
}

const StrokeSvgElement: React.FC<{
  stroke: DrawingStroke;
  color: string;
  isDark: boolean;
  dimmedForErase: boolean;
  offset?: { dx: number; dy: number } | null;
}> = React.memo(({ stroke, color, isDark, dimmedForErase, offset }) => {
  const geom = useMemo(() => getStrokeRenderData(stroke), [stroke]);
  if (!geom.d) return null;

  const transform =
    offset && (offset.dx !== 0 || offset.dy !== 0)
      ? `translate(${offset.dx.toFixed(1)} ${offset.dy.toFixed(1)})`
      : undefined;
  const opacity = dimmedForErase ? geom.opacity * 0.25 : geom.opacity;

  if (geom.kind === 'fill') {
    return (
      <path
        d={geom.d}
        fill={color}
        opacity={opacity}
        transform={transform}
        data-stroke-id={stroke.id}
      />
    );
  }

  if (geom.kind === 'pencil') {
    return (
      <g transform={transform} data-stroke-id={stroke.id}>
        <path
          d={geom.d}
          fill="none"
          stroke={color}
          strokeWidth={geom.strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity={opacity}
          filter="url(#mf-pencil-tooth)"
        />
        {geom.secondaryD && (
          <path
            d={geom.secondaryD}
            fill="none"
            stroke={color}
            strokeWidth={Math.max(0.7, geom.strokeWidth * 0.55)}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray="1.5 2.4"
            opacity={opacity * 0.52}
          />
        )}
      </g>
    );
  }

  if (geom.kind === 'shape') {
    return (
      <g transform={transform} data-stroke-id={stroke.id}>
        <path
          d={geom.d}
          fill="none"
          stroke={color}
          strokeWidth={geom.strokeWidth}
          strokeLinecap={geom.lineCap ?? 'round'}
          strokeLinejoin={geom.lineJoin ?? 'round'}
          opacity={opacity}
        />
        {geom.secondaryD && (
          <path
            d={geom.secondaryD}
            fill="none"
            stroke={color}
            strokeWidth={geom.strokeWidth}
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity={opacity}
          />
        )}
      </g>
    );
  }

  return (
    <path
      d={geom.d}
      fill="none"
      stroke={color}
      strokeWidth={geom.strokeWidth}
      strokeLinecap={geom.lineCap ?? 'round'}
      strokeLinejoin={geom.lineJoin ?? 'round'}
      opacity={opacity}
      transform={transform}
      style={
        geom.isHighlighter
          ? { mixBlendMode: isDark ? 'screen' : 'multiply' }
          : undefined
      }
      data-stroke-id={stroke.id}
    />
  );
});

export const DrawingStrokesSvg: React.FC<DrawingStrokesSvgProps> = React.memo(
  ({
    strokes,
    activeStroke,
    lassoPolygon,
    selectedStrokeIds,
    erasingStrokeIds,
    dragOffset,
    theme,
    einkSettings,
  }) => {
    const selectedSet = useMemo(() => new Set(selectedStrokeIds), [selectedStrokeIds]);
    const selectedStrokes = useMemo(
      () => strokes.filter((s) => selectedSet.has(s.id)),
      [strokes, selectedSet],
    );
    const selectionBounds = useMemo(() => getStrokesBounds(selectedStrokes), [selectedStrokes]);

    const lassoPath = useMemo(() => {
      if (!lassoPolygon || lassoPolygon.length < 2) return '';
      return (
        lassoPolygon
          .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
          .join(' ') + ' Z'
      );
    }, [lassoPolygon]);

    const isDark = theme.mode === 'dark';

    return (
      <svg className="mf-drawing-svg-layer" width="1" height="1" data-testid="drawing-svg-layer">
        <defs>
          <filter id="mf-pencil-tooth" x="-15%" y="-15%" width="130%" height="130%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.95"
              numOctaves="2"
              seed="7"
              result="noise"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="noise"
              scale="1.6"
              xChannelSelector="R"
              yChannelSelector="G"
            />
          </filter>
        </defs>

        {/* Highlighters underneath pen ink so ink always stays crisp */}
        {strokes
          .filter((s) => s.tool === 'highlighter')
          .map((stroke) => (
            <StrokeSvgElement
              key={stroke.id}
              stroke={stroke}
              color={resolveInkToneColor(stroke.tone, theme, einkSettings.editorialAccent)}
              isDark={isDark}
              dimmedForErase={erasingStrokeIds.has(stroke.id)}
              offset={selectedSet.has(stroke.id) ? dragOffset : null}
            />
          ))}

        {/* Pen, fineliner, pencil, and shape strokes */}
        {strokes
          .filter((s) => s.tool !== 'highlighter')
          .map((stroke) => (
            <StrokeSvgElement
              key={stroke.id}
              stroke={stroke}
              color={resolveInkToneColor(stroke.tone, theme, einkSettings.editorialAccent)}
              isDark={isDark}
              dimmedForErase={erasingStrokeIds.has(stroke.id)}
              offset={selectedSet.has(stroke.id) ? dragOffset : null}
            />
          ))}

        {/* Live in-progress stroke */}
        {activeStroke && (
          <StrokeSvgElement
            stroke={activeStroke}
            color={resolveInkToneColor(activeStroke.tone, theme, einkSettings.editorialAccent)}
            isDark={isDark}
            dimmedForErase={false}
          />
        )}

        {/* Selected strokes bounding frame */}
        {selectionBounds && (
          <rect
            x={selectionBounds.minX - 6 + (dragOffset?.dx ?? 0)}
            y={selectionBounds.minY - 6 + (dragOffset?.dy ?? 0)}
            width={selectionBounds.width + 12}
            height={selectionBounds.height + 12}
            fill="none"
            stroke="var(--editorial-red)"
            strokeWidth={1.25}
            strokeDasharray="5 4"
            data-testid="lasso-selection-box"
          />
        )}

        {/* Live lasso loop */}
        {lassoPath && (
          <path
            d={lassoPath}
            fill="color-mix(in srgb, var(--ink) 6%, transparent)"
            stroke="var(--ink)"
            strokeWidth={1.2}
            strokeDasharray="4 4"
          />
        )}
      </svg>
    );
  },
);

interface DrawingInteractionOverlayProps {
  active: boolean;
  containerRef: React.RefObject<HTMLDivElement | null>;
  containerSize: { width: number; height: number };
  clientToWorld: (clientX: number, clientY: number) => { x: number; y: number };
  getZoom: () => number;
  theme: ThemeDefinition;
  einkSettings: EInkSettings;
  onActiveStrokeChange: (stroke: DrawingStroke | null) => void;
  onLassoPolygonChange: (poly: { x: number; y: number }[] | null) => void;
  onErasingIdsChange: (ids: Set<string>) => void;
  onDragOffsetChange: (offset: { dx: number; dy: number } | null) => void;
}

const LASSO_TONES: { id: InkTone; label: string }[] = [
  { id: 'ink', label: 'Ink' },
  { id: 'graphite', label: 'Graphite' },
  { id: 'light', label: 'Light' },
  { id: 'red', label: 'Red Ink' },
];

export const DrawingInteractionOverlay: React.FC<DrawingInteractionOverlayProps> = ({
  active,
  containerRef,
  containerSize,
  clientToWorld,
  getZoom,
  theme,
  einkSettings,
  onActiveStrokeChange,
  onLassoPolygonChange,
  onErasingIdsChange,
  onDragOffsetChange,
}) => {
  const strokes = useMindStore((s) => s.document.strokes ?? []);
  const drawingTool = useMindStore((s) => s.drawingTool);
  const drawingTone = useMindStore((s) => s.drawingTone);
  const drawingSize = useMindStore((s) => s.drawingSize);
  const selectedStrokeIds = useMindStore((s) => s.selectedStrokeIds);
  const viewport = useMindStore((s) => s.viewport);

  const addStroke = useMindStore((s) => s.addStroke);
  const deleteStrokes = useMindStore((s) => s.deleteStrokes);
  const moveStrokes = useMindStore((s) => s.moveStrokes);
  const recolorStrokes = useMindStore((s) => s.recolorStrokes);
  const duplicateStrokes = useMindStore((s) => s.duplicateStrokes);
  const selectStrokes = useMindStore((s) => s.selectStrokes);

  const [eraserCursor, setEraserCursor] = useState<{ x: number; y: number } | null>(null);
  const [draggingLasso, setDraggingLasso] = useState(false);

  const activeStrokeRef = useRef<DrawingStroke | null>(null);
  const strokeStartTimeRef = useRef<number>(0);
  const lassoPointsRef = useRef<{ x: number; y: number }[] | null>(null);
  const erasingIdsRef = useRef<Set<string>>(new Set());
  const isErasingRef = useRef(false);
  const lassoDragStartRef = useRef<{ x: number; y: number } | null>(null);
  const lassoDragDeltaRef = useRef<{ dx: number; dy: number }>({ dx: 0, dy: 0 });

  useEffect(() => {
    if (!active) {
      setEraserCursor(null);
      setDraggingLasso(false);
      activeStrokeRef.current = null;
      lassoPointsRef.current = null;
      erasingIdsRef.current = new Set();
      isErasingRef.current = false;
      onActiveStrokeChange(null);
      onLassoPolygonChange(null);
      onErasingIdsChange(new Set());
      onDragOffsetChange(null);
    }
  }, [
    active,
    onActiveStrokeChange,
    onLassoPolygonChange,
    onErasingIdsChange,
    onDragOffsetChange,
  ]);

  const selectedStrokes = useMemo(() => {
    if (selectedStrokeIds.length === 0) return [];
    const set = new Set(selectedStrokeIds);
    return strokes.filter((s) => set.has(s.id));
  }, [strokes, selectedStrokeIds]);

  const selectionBounds = useMemo(() => getStrokesBounds(selectedStrokes), [selectedStrokes]);

  const extractPressure = (e: PointerEvent | React.PointerEvent): number => {
    if (e.pointerType === 'pen' && e.pressure > 0) {
      return Math.max(0.08, Math.min(1, e.pressure));
    }
    return 0.5;
  };

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!active) return;
      // Allow middle-button pan or right-click to fall through cleanly
      if (e.button !== 0) return;

      e.stopPropagation();
      e.currentTarget.setPointerCapture(e.pointerId);

      const worldPt = clientToWorld(e.clientX, e.clientY);

      if (drawingTool === 'eraser') {
        isErasingRef.current = true;
        const radius = 14 / Math.max(0.25, getZoom());
        const hitIds = new Set<string>();
        for (const st of strokes) {
          if (doesPointHitStroke(st, worldPt.x, worldPt.y, radius)) {
            hitIds.add(st.id);
          }
        }
        erasingIdsRef.current = hitIds;
        onErasingIdsChange(new Set(hitIds));
        return;
      }

      if (drawingTool === 'lasso') {
        // Check if dragging inside existing selected bounding box -> move selection
        if (
          selectionBounds &&
          selectedStrokeIds.length > 0 &&
          worldPt.x >= selectionBounds.minX - 10 &&
          worldPt.x <= selectionBounds.maxX + 10 &&
          worldPt.y >= selectionBounds.minY - 10 &&
          worldPt.y <= selectionBounds.maxY + 10
        ) {
          lassoDragStartRef.current = worldPt;
          lassoDragDeltaRef.current = { dx: 0, dy: 0 };
          setDraggingLasso(true);
          onDragOffsetChange({ dx: 0, dy: 0 });
          return;
        }
        // Start new freehand lasso loop
        selectStrokes([]);
        lassoPointsRef.current = [worldPt];
        onLassoPolygonChange([worldPt]);
        return;
      }

      // Freehand ink or geometric shape assist
      const nowMs = performance.now();
      strokeStartTimeRef.current = nowMs;
      const firstPt: StrokePoint = {
        x: worldPt.x,
        y: worldPt.y,
        p: extractPressure(e),
        t: 0,
      };
      const draft: DrawingStroke = {
        id: 'draft_live_stroke',
        tool: drawingTool as StrokeTool,
        tone: drawingTone,
        size: drawingSize,
        points: isShapeTool(drawingTool as StrokeTool) ? [firstPt, firstPt] : [firstPt],
        createdAt: new Date().toISOString(),
      };
      activeStrokeRef.current = draft;
      onActiveStrokeChange(draft);
    },
    [
      active,
      clientToWorld,
      drawingTool,
      drawingTone,
      drawingSize,
      getZoom,
      strokes,
      selectionBounds,
      selectedStrokeIds,
      selectStrokes,
      onActiveStrokeChange,
      onLassoPolygonChange,
      onErasingIdsChange,
      onDragOffsetChange,
    ],
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!active) return;

      if (drawingTool === 'eraser' && containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        setEraserCursor({ x: e.clientX - rect.left, y: e.clientY - rect.top });
      }

      if (isErasingRef.current) {
        const worldPt = clientToWorld(e.clientX, e.clientY);
        const radius = 14 / Math.max(0.25, getZoom());
        let changed = false;
        for (const st of strokes) {
          if (erasingIdsRef.current.has(st.id)) continue;
          if (doesPointHitStroke(st, worldPt.x, worldPt.y, radius)) {
            erasingIdsRef.current.add(st.id);
            changed = true;
          }
        }
        if (changed) {
          onErasingIdsChange(new Set(erasingIdsRef.current));
        }
        return;
      }

      if (lassoDragStartRef.current) {
        const worldPt = clientToWorld(e.clientX, e.clientY);
        const dx = worldPt.x - lassoDragStartRef.current.x;
        const dy = worldPt.y - lassoDragStartRef.current.y;
        lassoDragDeltaRef.current = { dx, dy };
        onDragOffsetChange({ dx, dy });
        return;
      }

      if (lassoPointsRef.current) {
        const worldPt = clientToWorld(e.clientX, e.clientY);
        const prev = lassoPointsRef.current[lassoPointsRef.current.length - 1];
        if (!prev || Math.hypot(worldPt.x - prev.x, worldPt.y - prev.y) >= 3) {
          const next = [...lassoPointsRef.current, worldPt];
          lassoPointsRef.current = next;
          onLassoPolygonChange(next);
        }
        return;
      }

      const draft = activeStrokeRef.current;
      if (!draft) return;

      if (isShapeTool(draft.tool)) {
        const worldPt = clientToWorld(e.clientX, e.clientY);
        const rawEnd: StrokePoint = {
          x: worldPt.x,
          y: worldPt.y,
          p: extractPressure(e),
          t: Math.max(0, performance.now() - strokeStartTimeRef.current),
        };
        const snappedEnd = constrainShapeEndpoint(draft.tool, draft.points[0], rawEnd, e.shiftKey);
        const nextDraft: DrawingStroke = {
          ...draft,
          points: [draft.points[0], snappedEnd],
        };
        activeStrokeRef.current = nextDraft;
        onActiveStrokeChange(nextDraft);
        return;
      }

      // Use coalesced high-frequency events when supported (120Hz trackpad / Apple Pencil)
      const nativeEvt = e.nativeEvent;
      const samples =
        typeof nativeEvt.getCoalescedEvents === 'function' && nativeEvt.getCoalescedEvents().length > 0
          ? nativeEvt.getCoalescedEvents()
          : [nativeEvt];

      const nextPoints = [...draft.points];
      const baseT = strokeStartTimeRef.current;
      for (const sample of samples) {
        const ptWorld = clientToWorld(sample.clientX, sample.clientY);
        const prev = nextPoints[nextPoints.length - 1];
        if (prev && Math.hypot(ptWorld.x - prev.x, ptWorld.y - prev.y) < 0.8) {
          continue;
        }
        nextPoints.push({
          x: ptWorld.x,
          y: ptWorld.y,
          p: extractPressure(sample),
          t: Math.max(0, performance.now() - baseT),
        });
      }

      if (nextPoints.length !== draft.points.length) {
        const nextDraft: DrawingStroke = { ...draft, points: nextPoints };
        activeStrokeRef.current = nextDraft;
        onActiveStrokeChange(nextDraft);
      }
    },
    [
      active,
      drawingTool,
      containerRef,
      clientToWorld,
      getZoom,
      strokes,
      onActiveStrokeChange,
      onLassoPolygonChange,
      onErasingIdsChange,
      onDragOffsetChange,
    ],
  );

  const finishInteraction = useCallback(() => {
    if (isErasingRef.current) {
      isErasingRef.current = false;
      const idsToDelete = Array.from(erasingIdsRef.current);
      erasingIdsRef.current = new Set();
      onErasingIdsChange(new Set());
      if (idsToDelete.length > 0) {
        deleteStrokes(idsToDelete, true);
      }
      return;
    }

    if (lassoDragStartRef.current) {
      const { dx, dy } = lassoDragDeltaRef.current;
      lassoDragStartRef.current = null;
      lassoDragDeltaRef.current = { dx: 0, dy: 0 };
      setDraggingLasso(false);
      onDragOffsetChange(null);
      if (Math.hypot(dx, dy) > 1 && selectedStrokeIds.length > 0) {
        moveStrokes(selectedStrokeIds, dx, dy, true);
      }
      return;
    }

    if (lassoPointsRef.current) {
      const poly = lassoPointsRef.current;
      lassoPointsRef.current = null;
      onLassoPolygonChange(null);
      if (poly.length >= 3) {
        const matched = strokes
          .filter((st) => isStrokeInsideLasso(st, poly))
          .map((st) => st.id);
        selectStrokes(matched);
      } else if (poly.length > 0) {
        // Click select single stroke under pointer
        const clickPt = poly[0];
        const radius = 12 / Math.max(0.25, getZoom());
        const hit = [...strokes]
          .reverse()
          .find((st) => doesPointHitStroke(st, clickPt.x, clickPt.y, radius));
        selectStrokes(hit ? [hit.id] : []);
      }
      return;
    }

    const draft = activeStrokeRef.current;
    if (!draft) return;
    activeStrokeRef.current = null;
    onActiveStrokeChange(null);

    // Ignore accidental zero-length shape clicks
    if (isShapeTool(draft.tool)) {
      const a = draft.points[0];
      const b = draft.points[draft.points.length - 1];
      if (!a || !b || Math.hypot(b.x - a.x, b.y - a.y) < 3) return;
    }

    addStroke(
      {
        tool: draft.tool,
        tone: draft.tone,
        size: draft.size,
        points: draft.points,
      },
      true,
    );
  }, [
    addStroke,
    deleteStrokes,
    moveStrokes,
    selectStrokes,
    selectedStrokeIds,
    strokes,
    getZoom,
    onActiveStrokeChange,
    onLassoPolygonChange,
    onErasingIdsChange,
    onDragOffsetChange,
  ]);

  if (!active) return null;

  // Screen position for Lasso floating action bar
  let lassoBarPos: { left: number; top: number } | null = null;
  if (
    drawingTool === 'lasso' &&
    selectionBounds &&
    selectedStrokeIds.length > 0 &&
    !draggingLasso
  ) {
    const cx =
      containerSize.width / 2 +
      viewport.x +
      ((selectionBounds.minX + selectionBounds.maxX) / 2) * viewport.zoom;
    const topY =
      containerSize.height / 2 + viewport.y + selectionBounds.minY * viewport.zoom;
    lassoBarPos = {
      left: Math.max(120, Math.min(containerSize.width - 120, cx)),
      top: Math.max(14, topY - 42),
    };
  }

  const availableLassoTones = einkSettings.editorialAccent
    ? LASSO_TONES
    : LASSO_TONES.filter((t) => t.id !== 'red');

  return (
    <>
      <div
        className={`mf-drawing-overlay ${drawingTool === 'eraser' ? 'is-eraser' : ''} ${draggingLasso ? 'is-lasso-drag' : ''}`}
        data-testid="drawing-overlay"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishInteraction}
        onPointerCancel={finishInteraction}
        onPointerLeave={() => setEraserCursor(null)}
      />

      {drawingTool === 'eraser' && eraserCursor && (
        <div
          className="mf-eraser-cursor"
          style={{
            left: eraserCursor.x,
            top: eraserCursor.y,
            width: 24,
            height: 24,
          }}
        />
      )}

      {lassoBarPos && (
        <div
          className="mf-lasso-bar"
          data-testid="lasso-action-bar"
          style={{ left: lassoBarPos.left, top: lassoBarPos.top }}
          onMouseDown={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <span>{selectedStrokeIds.length} ink</span>
          <span className="mf-ft-divider" />
          {availableLassoTones.map((t) => (
            <button
              key={t.id}
              type="button"
              className="mf-ink-swatch"
              style={{ width: 16, height: 16 }}
              title={`Recolor to ${t.label}`}
              data-testid={`lasso-tone-${t.id}`}
              onClick={() => recolorStrokes(selectedStrokeIds, t.id)}
            >
              <span
                className="mf-ink-swatch-fill"
                style={{
                  background: resolveInkToneColor(t.id, theme, einkSettings.editorialAccent),
                }}
              />
            </button>
          ))}
          <span className="mf-ft-divider" />
          <button
            type="button"
            className="mf-ft-btn"
            title="Duplicate selected ink"
            data-testid="lasso-duplicate-btn"
            onClick={() => duplicateStrokes(selectedStrokeIds)}
          >
            <Copy size={12.5} />
          </button>
          <button
            type="button"
            className="mf-ft-btn is-danger"
            title="Delete selected ink (⌫)"
            data-testid="lasso-delete-btn"
            onClick={() => deleteStrokes(selectedStrokeIds, true)}
          >
            <Trash2 size={12.5} />
          </button>
        </div>
      )}
    </>
  );
};
