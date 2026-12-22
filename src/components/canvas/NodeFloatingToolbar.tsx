import React, { useEffect, useState } from 'react';
import {
  CheckSquare,
  ChevronsDownUp,
  ChevronsUpDown,
  Link2,
  Plus,
  Shapes,
  StickyNote,
  Trash2,
} from 'lucide-react';
import { SWATCH_PALETTE } from '../../model/defaults';
import { MindNode, NodeShape, ViewportState } from '../../model/types';

export interface FloatingToolbarBox {
  x: number;
  y: number;
  width: number;
  height: number;
  branchColor: string;
}

interface NodeFloatingToolbarProps {
  nodes: MindNode[];
  anchorBox: FloatingToolbarBox;
  viewport: ViewportState;
  containerSize: { width: number; height: number };
  canDelete: boolean;
  onSetBranchColor: (color?: string) => void;
  onSetShape: (shape?: NodeShape) => void;
  onAddChild: () => void;
  onToggleTask: () => void;
  onOpenNote: () => void;
  onToggleFold: () => void;
  onStartConnect: () => void;
  onDelete: () => void;
}

const SHAPE_OPTIONS: { id: NodeShape; label: string }[] = [
  { id: 'rectangle', label: 'Plate' },
  { id: 'underline', label: 'Rule' },
  { id: 'rounded', label: 'Soft' },
  { id: 'pill', label: 'Pill' },
  { id: 'diamond', label: 'Frame' },
];

export const NodeFloatingToolbar: React.FC<NodeFloatingToolbarProps> = ({
  nodes,
  anchorBox,
  viewport,
  containerSize,
  canDelete,
  onSetBranchColor,
  onSetShape,
  onAddChild,
  onToggleTask,
  onOpenNote,
  onToggleFold,
  onStartConnect,
  onDelete,
}) => {
  const [openMenu, setOpenMenu] = useState<'color' | 'shape' | null>(null);
  const selectionKey = nodes.map((n) => n.id).join(',');

  useEffect(() => {
    setOpenMenu(null);
  }, [selectionKey]);

  if (nodes.length === 0 || containerSize.width === 0 || containerSize.height === 0) return null;

  const isMulti = nodes.length > 1;
  const primary = nodes[0];

  const centerX =
    containerSize.width / 2 +
    viewport.x +
    (anchorBox.x + anchorBox.width / 2) * viewport.zoom;
  const topY =
    containerSize.height / 2 + viewport.y + anchorBox.y * viewport.zoom;
  const bottomY =
    containerSize.height / 2 +
    viewport.y +
    (anchorBox.y + anchorBox.height) * viewport.zoom;

  // Hide when selected node(s) are panned completely off-screen
  if (
    bottomY < -20 ||
    topY > containerSize.height + 20 ||
    centerX < -120 ||
    centerX > containerSize.width + 120
  ) {
    return null;
  }

  const placeBelow = topY < 72;
  const top = placeBelow
    ? Math.min(containerSize.height - 52, bottomY + 12)
    : Math.max(12, topY - 46);
  const halfBarAllowance = isMulti ? 170 : 158;
  const left = Math.max(
    halfBarAllowance,
    Math.min(Math.max(halfBarAllowance, containerSize.width - halfBarAllowance), centerX),
  );

  const hasChildren = !isMulti && primary.children.length > 0;
  const hasNote = !isMulti && Boolean(primary.notes && primary.notes.trim().length > 0);
  const allHaveTask = nodes.every((n) => Boolean(n.task?.enabled));
  const sharedColor =
    nodes.every((n) => n.style?.branchColor === primary.style?.branchColor)
      ? primary.style?.branchColor
      : undefined;
  const sharedShape =
    nodes.every((n) => n.style?.shape === primary.style?.shape)
      ? primary.style?.shape
      : undefined;

  return (
    <div
      className="mf-floating-toolbar-anchor"
      data-testid="node-floating-toolbar"
      style={{ left, top }}
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      {openMenu === 'color' && (
        <div
          className={`mf-floating-swatches ${placeBelow ? 'is-below' : 'is-above'}`}
          data-testid="quick-toolbar-swatches"
        >
          {SWATCH_PALETTE.map((hex) => {
            const active = sharedColor?.toLowerCase() === hex.toLowerCase();
            return (
              <button
                key={hex}
                type="button"
                className={`mf-swatch-dot ${active ? 'is-active' : ''}`}
                title={`Branch color ${hex}`}
                aria-label={`Set branch color ${hex}`}
                data-testid={`quick-toolbar-swatch-${hex.slice(1).toLowerCase()}`}
                style={{ background: hex }}
                onClick={() => {
                  onSetBranchColor(hex);
                  setOpenMenu(null);
                }}
              />
            );
          })}
          <button
            type="button"
            className="mf-swatch-auto"
            title="Reset to theme color"
            data-testid="quick-toolbar-swatch-auto"
            onClick={() => {
              onSetBranchColor(undefined);
              setOpenMenu(null);
            }}
          >
            Auto
          </button>
        </div>
      )}

      {openMenu === 'shape' && (
        <div
          className={`mf-floating-swatches ${placeBelow ? 'is-below' : 'is-above'}`}
          data-testid="quick-toolbar-shapes"
          style={{ gap: 4 }}
        >
          {SHAPE_OPTIONS.map((sh) => {
            const active = sharedShape === sh.id;
            return (
              <button
                key={sh.id}
                type="button"
                className="mf-swatch-auto"
                data-testid={`quick-toolbar-shape-${sh.id}`}
                style={
                  active
                    ? {
                        borderColor: 'var(--accent)',
                        color: 'var(--text-primary)',
                        background: 'color-mix(in srgb, var(--accent) 22%, transparent)',
                      }
                    : undefined
                }
                onClick={() => {
                  onSetShape(sh.id);
                  setOpenMenu(null);
                }}
              >
                {sh.label}
              </button>
            );
          })}
          <button
            type="button"
            className="mf-swatch-auto"
            title="Reset shape to map skin default"
            data-testid="quick-toolbar-shape-auto"
            onClick={() => {
              onSetShape(undefined);
              setOpenMenu(null);
            }}
          >
            Auto
          </button>
        </div>
      )}

      <div
        className="mf-floating-toolbar"
        role="toolbar"
        aria-label={isMulti ? `${nodes.length} selected nodes actions` : 'Selected node actions'}
      >
        {isMulti && (
          <>
            <span
              data-testid="quick-toolbar-multi-count"
              style={{
                fontSize: 11,
                fontWeight: 600,
                color: 'var(--text-secondary)',
                padding: '0 6px 0 4px',
                whiteSpace: 'nowrap',
              }}
            >
              {nodes.length} selected
            </span>
            <span className="mf-ft-divider" aria-hidden="true" />
          </>
        )}

        <button
          type="button"
          className={`mf-ft-btn ${openMenu === 'color' ? 'is-active' : ''}`}
          title={isMulti ? 'Set Color on Selection' : 'Branch Color'}
          aria-label="Branch Color"
          data-testid="quick-toolbar-color"
          onClick={() => setOpenMenu((m) => (m === 'color' ? null : 'color'))}
        >
          <span
            className="mf-ft-color-dot"
            style={{ background: anchorBox.branchColor }}
          />
        </button>

        <button
          type="button"
          className={`mf-ft-btn ${openMenu === 'shape' ? 'is-active' : ''}`}
          title={isMulti ? 'Set Shape on Selection' : 'Node Shape'}
          aria-label="Node Shape"
          data-testid="quick-toolbar-shape"
          onClick={() => setOpenMenu((m) => (m === 'shape' ? null : 'shape'))}
        >
          <Shapes size={13.5} strokeWidth={2} />
        </button>

        <span className="mf-ft-divider" aria-hidden="true" />

        {!isMulti && (
          <button
            type="button"
            className="mf-ft-btn"
            title="Add Child (Tab)"
            aria-label="Add Child"
            data-testid="quick-toolbar-add-child"
            onClick={onAddChild}
          >
            <Plus size={14} strokeWidth={2.2} />
          </button>
        )}

        <button
          type="button"
          className={`mf-ft-btn ${allHaveTask ? 'is-active' : ''}`}
          title={isMulti ? 'Toggle Tasks on Selection' : 'Toggle Task Checkbox (⌘⇧T)'}
          aria-label="Toggle Task"
          data-testid="quick-toolbar-task"
          onClick={onToggleTask}
        >
          <CheckSquare size={13.5} strokeWidth={2} />
        </button>

        {!isMulti && (
          <button
            type="button"
            className={`mf-ft-btn ${hasNote ? 'is-active' : ''}`}
            title="Edit Note"
            aria-label="Edit Note"
            data-testid="quick-toolbar-note"
            onClick={onOpenNote}
          >
            <StickyNote size={13.5} strokeWidth={2} />
          </button>
        )}

        {hasChildren && (
          <button
            type="button"
            className={`mf-ft-btn ${primary.folded ? 'is-active' : ''}`}
            title={primary.folded ? 'Unfold Branch (⌘.)' : 'Fold Branch (⌘.)'}
            aria-label={primary.folded ? 'Unfold Branch' : 'Fold Branch'}
            data-testid="quick-toolbar-fold"
            onClick={onToggleFold}
          >
            {primary.folded ? (
              <ChevronsUpDown size={13.5} strokeWidth={2} />
            ) : (
              <ChevronsDownUp size={13.5} strokeWidth={2} />
            )}
          </button>
        )}

        {!isMulti && (
          <button
            type="button"
            className="mf-ft-btn"
            title="Cross-Connect to Another Node"
            aria-label="Cross-Connect"
            data-testid="quick-toolbar-connect"
            onClick={onStartConnect}
          >
            <Link2 size={13.5} strokeWidth={2} />
          </button>
        )}

        {canDelete && (
          <>
            <span className="mf-ft-divider" aria-hidden="true" />
            <button
              type="button"
              className="mf-ft-btn is-danger"
              title={isMulti ? `Delete ${nodes.length} Nodes (⌫)` : 'Delete Node (⌫)'}
              aria-label="Delete Node"
              data-testid="quick-toolbar-delete"
              onClick={onDelete}
            >
              <Trash2 size={13.5} strokeWidth={2} />
            </button>
          </>
        )}
      </div>
    </div>
  );
};
