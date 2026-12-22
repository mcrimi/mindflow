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
import { useMindStore } from '../../store/useMindStore';

export const StatusBar: React.FC = () => {
  const doc = useMindStore((s) => s.document);
  const viewport = useMindStore((s) => s.viewport);
  const connectingFromNodeId = useMindStore((s) => s.connectingFromNodeId);
  const minimapOpen = useMindStore((s) => s.minimapOpen);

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
    return { nodeCount: allNodes.length, taskTotal, taskDone };
  }, [doc.nodes]);

  const isConnecting = Boolean(connectingFromNodeId);

  const centerHint = isConnecting
    ? 'Click destination node to connect · Esc cancel'
    : 'Tab child · ⏎ sibling · Type to rename · ⌘K commands';

  return (
    <footer className="mf-statusbar" data-testid="eink-statusbar">
      <div className="mf-statusbar-left">
        <span>{stats.nodeCount} nodes</span>
        {stats.taskTotal > 0 && (
          <>
            <span className="mf-status-sep" />
            <span>
              {stats.taskDone}/{stats.taskTotal} tasks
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
