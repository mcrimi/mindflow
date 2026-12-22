import React, { useMemo } from 'react';
import {
  GitCommitHorizontal,
  HelpCircle,
  Map as MapIcon,
  Maximize2,
  Minus,
  Plus,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import { DrawingTool } from '../../model/types';
import { useMindStore } from '../../store/useMindStore';

const TOOL_LABELS: Record<DrawingTool, string> = {
  fountain: 'Fountain',
  fineliner: 'Fineliner',
  pencil: 'Pencil',
  highlighter: 'Highlighter',
  line: 'Line',
  arrow: 'Arrow',
  rectangle: 'Box',
  ellipse: 'Oval',
  lasso: 'Lasso',
  eraser: 'Eraser',
};

export const StatusBar: React.FC = () => {
  const doc = useMindStore((s) => s.document);
  const viewport = useMindStore((s) => s.viewport);
  const canvasMode = useMindStore((s) => s.canvasMode);
  const drawingTool = useMindStore((s) => s.drawingTool);
  const selectedStrokeIds = useMindStore((s) => s.selectedStrokeIds);
  const connectingFromNodeId = useMindStore((s) => s.connectingFromNodeId);
  const minimapOpen = useMindStore((s) => s.minimapOpen);

  const setCanvasMode = useMindStore((s) => s.setCanvasMode);
  const zoomBy = useMindStore((s) => s.zoomBy);
  const setViewport = useMindStore((s) => s.setViewport);
  const reorganizeLayout = useMindStore((s) => s.reorganizeLayout);
  const startConnecting = useMindStore((s) => s.startConnecting);
  const cancelConnecting = useMindStore((s) => s.cancelConnecting);
  const toggleMinimap = useMindStore((s) => s.toggleMinimap);
  const setShortcutsOpen = useMindStore((s) => s.setShortcutsOpen);
  const triggerEInkRefresh = useMindStore((s) => s.triggerEInkRefresh);

  const stats = useMemo(() => {
    const allNodes = Object.values(doc.nodes);
    let taskTotal = 0;
    let taskDone = 0;
    for (const n of allNodes) {
      if (n.task?.enabled && n.children.length === 0) {
        taskTotal += 1;
        if (n.task.completed || n.task.status === 'done') taskDone += 1;
      }
    }
    const strokesCount = doc.strokes?.length ?? 0;
    return { nodeCount: allNodes.length, taskTotal, taskDone, strokesCount };
  }, [doc.nodes, doc.strokes]);

  const isConnecting = Boolean(connectingFromNodeId);

  const centerHint =
    canvasMode === 'draw'
      ? drawingTool === 'lasso'
        ? selectedStrokeIds.length > 0
          ? `${selectedStrokeIds.length} selected · Drag to move · ⌫ delete · Esc clear`
          : 'Draw loop around ink strokes · Space drag to pan · V map mode'
        : drawingTool === 'eraser'
          ? 'Sweep across ink strokes to erase · Space drag to pan · V map mode'
          : 'Drag to ink · Hold Shift to snap shapes · Space pan · V map · ⌘Z undo'
      : isConnecting
        ? 'Click destination node to connect · Esc cancel'
        : 'Tab child · ⏎ sibling · D draw · ⌥↑↓ reorder · Type to rename';

  return (
    <footer className="mf-statusbar" data-testid="eink-statusbar">
      <div className="mf-statusbar-left">
        <button
          type="button"
          className={`mf-status-badge ${canvasMode === 'draw' ? 'is-draw' : ''}`}
          data-testid="statusbar-mode-badge"
          title={canvasMode === 'draw' ? 'Switch to Map Mode (V)' : 'Switch to Draw Mode (D)'}
          onClick={() => setCanvasMode(canvasMode === 'draw' ? 'map' : 'draw')}
        >
          {canvasMode === 'draw' ? `Draw · ${TOOL_LABELS[drawingTool]}` : 'Map'}
        </button>

        <span>{stats.nodeCount} nodes</span>
        {stats.taskTotal > 0 && (
          <>
            <span className="mf-status-sep" />
            <span>
              {stats.taskDone}/{stats.taskTotal} tasks
            </span>
          </>
        )}
        {stats.strokesCount > 0 && (
          <>
            <span className="mf-status-sep" />
            <span data-testid="statusbar-stroke-count">
              {stats.strokesCount} {stats.strokesCount === 1 ? 'stroke' : 'strokes'}
            </span>
          </>
        )}
      </div>

      <div className="mf-statusbar-center">{centerHint}</div>

      <div className="mf-statusbar-right">
        <button
          type="button"
          className="mf-status-btn"
          title="Zoom Out (⌘-)"
          aria-label="Zoom Out"
          onClick={() => zoomBy(-0.12)}
        >
          <Minus size={11.5} />
        </button>
        <button
          type="button"
          className="mf-status-btn"
          title="Reset Zoom to 100%"
          style={{ minWidth: 40 }}
          onClick={() => setViewport({ zoom: 1 })}
        >
          {Math.round(viewport.zoom * 100)}%
        </button>
        <button
          type="button"
          className="mf-status-btn"
          title="Zoom In (⌘+)"
          aria-label="Zoom In"
          onClick={() => zoomBy(0.12)}
        >
          <Plus size={11.5} />
        </button>

        <span className="mf-status-sep" />

        <button
          type="button"
          className="mf-status-btn"
          title="Fit Map to Screen (⌘0)"
          aria-label="Fit to Screen"
          onClick={() => window.dispatchEvent(new CustomEvent('mindflow:fit-to-screen'))}
        >
          <Maximize2 size={11.5} />
          <span>Fit</span>
        </button>

        <button
          type="button"
          className="mf-status-btn"
          title="Reorganize Layout (⌘⌥L)"
          aria-label="Reorganize Layout"
          onClick={() => reorganizeLayout()}
        >
          <Sparkles size={11.5} />
          <span>Tidy</span>
        </button>

        <button
          type="button"
          className={`mf-status-btn ${isConnecting ? 'is-active' : ''}`}
          title="Add Cross-Connection (⌘L)"
          aria-label="Add Cross-Connection"
          onClick={() => (isConnecting ? cancelConnecting() : startConnecting())}
        >
          <GitCommitHorizontal size={12} />
        </button>

        <button
          type="button"
          className={`mf-status-btn ${minimapOpen ? 'is-active' : ''}`}
          title="Toggle Minimap (⌘⇧M)"
          aria-label="Toggle Minimap"
          onClick={() => toggleMinimap()}
        >
          <MapIcon size={11.5} />
        </button>

        <button
          type="button"
          className="mf-status-btn"
          title="E-Ink Full Refresh (Clear Ghosting)"
          aria-label="E-Ink Full Refresh"
          data-testid="statusbar-refresh-btn"
          onClick={() => triggerEInkRefresh('manual')}
        >
          <RefreshCw size={11} />
        </button>

        <button
          type="button"
          className="mf-status-btn"
          title="Keyboard Shortcuts (?)"
          aria-label="Keyboard Shortcuts"
          onClick={() => setShortcutsOpen(true)}
        >
          <HelpCircle size={11.5} />
        </button>
      </div>
    </footer>
  );
};
