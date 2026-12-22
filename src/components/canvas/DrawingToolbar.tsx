import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Circle,
  Eraser,
  Highlighter,
  Lasso,
  Minus,
  MousePointer2,
  PenTool,
  Pencil,
  Shapes,
  Square,
  Trash2,
} from 'lucide-react';
import { usePluginSnapshot } from '../../hooks/usePluginSnapshot';
import { getThemeById, resolveInkToneColor } from '../../model/defaults';
import { DrawingTool, InkTone, StrokeTool } from '../../model/types';
import { useMindStore } from '../../store/useMindStore';

const SHAPE_TOOLS: { id: StrokeTool; label: string; icon: React.ReactNode }[] = [
  { id: 'line', label: 'Line', icon: <Minus size={13} /> },
  { id: 'arrow', label: 'Arrow', icon: <ArrowUpRight size={13} /> },
  { id: 'rectangle', label: 'Box', icon: <Square size={12.5} /> },
  { id: 'ellipse', label: 'Oval', icon: <Circle size={12.5} /> },
];

const STROKE_WEIGHTS: { size: number; dot: number; label: string }[] = [
  { size: 1.5, dot: 4, label: 'Fine nib' },
  { size: 2.6, dot: 6, label: 'Medium nib' },
  { size: 4.6, dot: 9, label: 'Bold nib' },
];

const INK_TONES: { id: InkTone; label: string }[] = [
  { id: 'ink', label: 'Primary Ink' },
  { id: 'graphite', label: 'Graphite' },
  { id: 'light', label: 'Light Wash' },
  { id: 'red', label: 'Editorial Red Ink' },
];

export const DrawingToolbar: React.FC = () => {
  const [shapesOpen, setShapesOpen] = useState(false);
  const railRef = useRef<HTMLDivElement | null>(null);

  const pluginSnap = usePluginSnapshot();
  const doc = useMindStore((s) => s.document);
  const canvasMode = useMindStore((s) => s.canvasMode);
  const drawingTool = useMindStore((s) => s.drawingTool);
  const drawingTone = useMindStore((s) => s.drawingTone);
  const drawingSize = useMindStore((s) => s.drawingSize);
  const einkSettings = useMindStore((s) => s.einkSettings);

  const setCanvasMode = useMindStore((s) => s.setCanvasMode);
  const setDrawingTool = useMindStore((s) => s.setDrawingTool);
  const setDrawingTone = useMindStore((s) => s.setDrawingTone);
  const setDrawingSize = useMindStore((s) => s.setDrawingSize);
  const clearStrokes = useMindStore((s) => s.clearStrokes);
  const pushToast = useMindStore((s) => s.pushToast);

  const theme = getThemeById(doc.themeId, pluginSnap.themes);
  const strokeCount = doc.strokes?.length ?? 0;

  useEffect(() => {
    if (!shapesOpen) return;
    const onDown = (e: MouseEvent) => {
      if (railRef.current && !railRef.current.contains(e.target as Node)) {
        setShapesOpen(false);
      }
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, [shapesOpen]);

  const isShapeActive =
    drawingTool === 'line' ||
    drawingTool === 'arrow' ||
    drawingTool === 'rectangle' ||
    drawingTool === 'ellipse';

  const selectTool = (tool: DrawingTool) => {
    setDrawingTool(tool);
    setShapesOpen(false);
  };

  // Compact serene dock when in Map mode: 1-click entry to Fountain Pen, Highlighter, or Shapes
  if (canvasMode === 'map') {
    return (
      <div
        ref={railRef}
        className="mf-pen-rail"
        data-testid="drawing-toolbar"
        data-expanded="false"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="mf-pen-rail-btn"
          data-testid="pen-rail-enter-draw"
          title="Start Drawing (D)"
          aria-label="Start Drawing"
          onClick={() => setCanvasMode('draw')}
        >
          <PenTool size={15} strokeWidth={1.7} />
        </button>
        <button
          type="button"
          className="mf-pen-rail-btn"
          data-testid="pen-rail-quick-pencil"
          title="Pencil Sketch (C)"
          aria-label="Pencil Sketch"
          onClick={() => selectTool('pencil')}
        >
          <Pencil size={14.5} strokeWidth={1.7} />
        </button>
        <button
          type="button"
          className="mf-pen-rail-btn"
          data-testid="pen-rail-quick-highlighter"
          title="Highlighter Wash (H)"
          aria-label="Highlighter Wash"
          onClick={() => selectTool('highlighter')}
        >
          <Highlighter size={14.5} strokeWidth={1.7} />
        </button>
      </div>
    );
  }

  const availableTones = einkSettings.editorialAccent
    ? INK_TONES
    : INK_TONES.filter((t) => t.id !== 'red');

  return (
    <div
      ref={railRef}
      className="mf-pen-rail"
      data-testid="drawing-toolbar"
      data-expanded="true"
      onMouseDown={(e) => e.stopPropagation()}
    >
      {/* Return to Map pointer mode */}
      <button
        type="button"
        className="mf-pen-rail-btn"
        data-testid="pen-tool-map"
        title="Return to Map Mode (V)"
        aria-label="Return to Map Mode"
        onClick={() => setCanvasMode('map')}
      >
        <MousePointer2 size={14.5} strokeWidth={1.75} />
      </button>

      <div className="mf-pen-rail-divider" />

      {/* Primary Pen Kit */}
      <button
        type="button"
        className={`mf-pen-rail-btn ${drawingTool === 'fountain' ? 'is-active' : ''}`}
        data-testid="pen-tool-fountain"
        title="Fountain Pen — velocity & pressure tapered (P)"
        aria-label="Fountain Pen"
        onClick={() => selectTool('fountain')}
      >
        <PenTool size={14.5} strokeWidth={1.7} />
      </button>

      <button
        type="button"
        className={`mf-pen-rail-btn ${drawingTool === 'fineliner' ? 'is-active' : ''}`}
        data-testid="pen-tool-fineliner"
        title="Fineliner — crisp technical ink (N)"
        aria-label="Fineliner"
        onClick={() => selectTool('fineliner')}
      >
        <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
          <path d="M3 13l2.2-.6L13.5 4.1 11.9 2.5 3.6 10.8 3 13z" />
          <path d="M9.8 4.6l1.6 1.6" />
        </svg>
      </button>

      <button
        type="button"
        className={`mf-pen-rail-btn ${drawingTool === 'pencil' ? 'is-active' : ''}`}
        data-testid="pen-tool-pencil"
        title="Graphite Pencil — textured paper grain (C)"
        aria-label="Graphite Pencil"
        onClick={() => selectTool('pencil')}
      >
        <Pencil size={14.5} strokeWidth={1.7} />
      </button>

      <button
        type="button"
        className={`mf-pen-rail-btn ${drawingTool === 'highlighter' ? 'is-active' : ''}`}
        data-testid="pen-tool-highlighter"
        title="Highlighter — translucent wash (H)"
        aria-label="Highlighter"
        onClick={() => selectTool('highlighter')}
      >
        <Highlighter size={14.5} strokeWidth={1.7} />
      </button>

      {/* Shape Assist Flyout */}
      <div style={{ position: 'relative' }}>
        <button
          type="button"
          className={`mf-pen-rail-btn ${isShapeActive ? 'is-active' : ''}`}
          data-testid="pen-tool-shapes"
          title="Shape Assist: Line, Arrow, Box, Oval (L)"
          aria-label="Shape Assist"
          onClick={() => setShapesOpen((v) => !v)}
        >
          <Shapes size={14.5} strokeWidth={1.7} />
        </button>

        {shapesOpen && (
          <div className="mf-shape-flyout" data-testid="pen-shape-flyout">
            {SHAPE_TOOLS.map((sh) => (
              <button
                key={sh.id}
                type="button"
                data-testid={`pen-tool-${sh.id}`}
                className={`mf-shape-flyout-btn ${drawingTool === sh.id ? 'is-active' : ''}`}
                onClick={() => selectTool(sh.id)}
              >
                {sh.icon}
                <span>{sh.label}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Lasso & Eraser */}
      <button
        type="button"
        className={`mf-pen-rail-btn ${drawingTool === 'lasso' ? 'is-active' : ''}`}
        data-testid="pen-tool-lasso"
        title="Ink Lasso — select & move strokes (S)"
        aria-label="Ink Lasso"
        onClick={() => selectTool('lasso')}
      >
        <Lasso size={14.5} strokeWidth={1.7} />
      </button>

      <button
        type="button"
        className={`mf-pen-rail-btn ${drawingTool === 'eraser' ? 'is-active' : ''}`}
        data-testid="pen-tool-eraser"
        title="Stroke Eraser — sweep to erase (E)"
        aria-label="Stroke Eraser"
        onClick={() => selectTool('eraser')}
      >
        <Eraser size={14.5} strokeWidth={1.7} />
      </button>

      <div className="mf-pen-rail-divider" />

      {/* Semantic E-Ink Swatches */}
      <div className="mf-pen-rail-group" aria-label="Ink tone">
        {availableTones.map((tone) => {
          const swatchColor = resolveInkToneColor(tone.id, theme, einkSettings.editorialAccent);
          const active = drawingTone === tone.id;
          return (
            <button
              key={tone.id}
              type="button"
              className={`mf-ink-swatch ${active ? 'is-active' : ''}`}
              data-testid={`pen-tone-${tone.id}`}
              title={tone.label}
              aria-label={tone.label}
              onClick={() => setDrawingTone(tone.id)}
            >
              <span className="mf-ink-swatch-fill" style={{ background: swatchColor }} />
            </button>
          );
        })}
      </div>

      <div className="mf-pen-rail-divider" />

      {/* Stroke Weight Dots */}
      <div className="mf-pen-rail-group" aria-label="Stroke weight">
        {STROKE_WEIGHTS.map((w) => {
          const active = Math.abs(drawingSize - w.size) < 0.5;
          return (
            <button
              key={w.size}
              type="button"
              className={`mf-size-btn ${active ? 'is-active' : ''}`}
              data-testid={`pen-size-${w.size}`}
              title={w.label}
              aria-label={w.label}
              onClick={() => setDrawingSize(w.size)}
            >
              <span
                className="mf-size-dot"
                style={{ width: w.dot, height: w.dot }}
              />
            </button>
          );
        })}
      </div>

      {strokeCount > 0 && (
        <>
          <div className="mf-pen-rail-divider" />
          <button
            type="button"
            className="mf-pen-rail-btn is-danger"
            data-testid="pen-clear-all"
            title={`Clear all ${strokeCount} ink strokes (Undoable)`}
            aria-label="Clear All Ink"
            onClick={() => {
              clearStrokes();
              pushToast('Cleared all ink strokes (⌘Z to undo)', 'info');
            }}
          >
            <Trash2 size={14} strokeWidth={1.7} />
          </button>
        </>
      )}
    </div>
  );
};
