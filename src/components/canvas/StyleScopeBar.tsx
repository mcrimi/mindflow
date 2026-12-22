import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GitBranch, Globe, Layers, X } from 'lucide-react';
import { getNodeIdsByScope } from '../../model/graph';
import { useMindStore } from '../../store/useMindStore';

const AUTO_DISMISS_MS = 10000;

export const StyleScopeBar: React.FC = () => {
  const doc = useMindStore((s) => s.document);
  const pending = useMindStore((s) => s.pendingStyleChange);
  const applyPendingStyleToScope = useMindStore((s) => s.applyPendingStyleToScope);
  const dismissPendingStyleChange = useMindStore((s) => s.dismissPendingStyleChange);

  const [hovered, setHovered] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!pending || hovered) return;
    timerRef.current = window.setTimeout(() => {
      dismissPendingStyleChange();
    }, AUTO_DISMISS_MS);
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [pending, hovered, dismissPendingStyleChange]);

  const counts = useMemo(() => {
    if (!pending || !doc.nodes[pending.sourceNodeId]) return null;
    const branchCount = getNodeIdsByScope(doc, pending.sourceNodeId, 'branch').length;
    const levelCount = getNodeIdsByScope(doc, pending.sourceNodeId, 'same-level').length;
    const mapCount = Object.keys(doc.nodes).length;
    return { branchCount, levelCount, mapCount };
  }, [doc, pending]);

  if (!pending || !counts || counts.mapCount <= 1) return null;

  return (
    <div
      className="mf-style-scope-bar"
      data-testid="style-scope-bar"
      role="status"
      aria-live="polite"
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <div className="mf-style-scope-meta">
        <span className="mf-style-scope-change" data-testid="style-scope-label">
          {pending.label}
        </span>
        <span className="mf-style-scope-prompt">Apply to</span>
      </div>

      <div className="mf-style-scope-actions">
        {counts.branchCount > 1 && (
          <button
            type="button"
            className="mf-scope-btn"
            data-testid="scope-apply-branch"
            title={`Apply "${pending.label}" to this node and its descendants`}
            onClick={() => applyPendingStyleToScope('branch')}
          >
            <GitBranch size={11.5} strokeWidth={1.8} />
            <span>Branch ({counts.branchCount})</span>
          </button>
        )}

        {counts.levelCount > 1 && (
          <button
            type="button"
            className="mf-scope-btn"
            data-testid="scope-apply-same-level"
            title={`Apply "${pending.label}" to all nodes at this hierarchy level`}
            onClick={() => applyPendingStyleToScope('same-level')}
          >
            <Layers size={11.5} strokeWidth={1.8} />
            <span>Same Level ({counts.levelCount})</span>
          </button>
        )}

        <button
          type="button"
          className="mf-scope-btn is-primary"
          data-testid="scope-apply-whole-map"
          title={`Apply "${pending.label}" consistently across the entire map`}
          onClick={() => applyPendingStyleToScope('whole-map')}
        >
          <Globe size={11.5} strokeWidth={1.8} />
          <span>Whole Map ({counts.mapCount})</span>
        </button>

        <button
          type="button"
          className="mf-scope-close"
          data-testid="scope-dismiss-btn"
          aria-label="Keep on selected node only"
          title="Keep on selected node only (Esc)"
          onClick={() => dismissPendingStyleChange()}
        >
          <X size={12} strokeWidth={1.8} />
        </button>
      </div>
    </div>
  );
};
