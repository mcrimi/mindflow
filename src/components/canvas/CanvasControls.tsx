import React from 'react';
import {
  GitCommitHorizontal,
  HelpCircle,
  Maximize2,
  Minus,
  Plus,
  Sparkles,
} from 'lucide-react';

interface CanvasControlsProps {
  zoom: number;
  isConnecting: boolean;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetZoom: () => void;
  onFitToScreen: () => void;
  onReorganize: () => void;
  onStartConnect: () => void;
  onShowShortcuts: () => void;
}

export const CanvasControls: React.FC<CanvasControlsProps> = ({
  zoom,
  isConnecting,
  onZoomIn,
  onZoomOut,
  onResetZoom,
  onFitToScreen,
  onReorganize,
  onStartConnect,
  onShowShortcuts,
}) => {
  return (
    <div className="mf-canvas-controls">
      <button
        type="button"
        className="mf-icon-btn"
        title="Zoom Out (⌘-)"
        aria-label="Zoom Out"
        onClick={onZoomOut}
      >
        <Minus size={14} />
      </button>
      <button
        type="button"
        className="mf-icon-btn"
        title="Reset Zoom to 100%"
        onClick={onResetZoom}
        style={{ fontFamily: 'var(--font-mono)', fontSize: 11.5, minWidth: 46 }}
      >
        {Math.round(zoom * 100)}%
      </button>
      <button
        type="button"
        className="mf-icon-btn"
        title="Zoom In (⌘+)"
        aria-label="Zoom In"
        onClick={onZoomIn}
      >
        <Plus size={14} />
      </button>

      <div style={{ width: 1, height: 16, background: 'var(--border-subtle)', margin: '0 3px' }} />

      <button
        type="button"
        className="mf-icon-btn"
        title="Fit Map to Screen (⌘0)"
        aria-label="Fit to Screen"
        onClick={onFitToScreen}
      >
        <Maximize2 size={13.5} />
      </button>
      <button
        type="button"
        className="mf-icon-btn"
        title="Reorganize Layout (⌘⌥L)"
        aria-label="Reorganize Layout"
        onClick={onReorganize}
      >
        <Sparkles size={13.5} />
      </button>
      <button
        type="button"
        className={`mf-icon-btn ${isConnecting ? 'is-active' : ''}`}
        title="Add Cross-Connection (⌘L)"
        aria-label="Add Cross-Connection"
        onClick={onStartConnect}
      >
        <GitCommitHorizontal size={14} />
      </button>
      <button
        type="button"
        className="mf-icon-btn"
        title="Keyboard Shortcuts (?)"
        aria-label="Keyboard Shortcuts"
        onClick={onShowShortcuts}
      >
        <HelpCircle size={13.5} />
      </button>
    </div>
  );
};
