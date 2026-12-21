import React, { useState } from 'react';
import { LayoutNode } from '../../layout/engine';
import { computeConnectionPath } from '../../layout/geometry';
import { CrossConnection, ThemeDefinition } from '../../model/types';

interface ConnectionLayerProps {
  connections: Record<string, CrossConnection>;
  layoutNodes: Record<string, LayoutNode>;
  theme: ThemeDefinition;
  selectedConnectionId: string | null;
  connectingPreview?: {
    from: LayoutNode;
    toWorld: { x: number; y: number };
  } | null;
  getZoom: () => number;
  onSelectConnection: (id: string) => void;
  onContextMenuConnection: (e: React.MouseEvent, id: string) => void;
  onUpdateConnection: (
    id: string,
    patch: Partial<CrossConnection>,
    recordHistory?: boolean,
  ) => void;
  onBeginTransaction: () => void;
  onCommitTransaction: () => void;
}

export const ConnectionLayer: React.FC<ConnectionLayerProps> = React.memo(({
  connections,
  layoutNodes,
  theme,
  selectedConnectionId,
  connectingPreview,
  getZoom,
  onSelectConnection,
  onContextMenuConnection,
  onUpdateConnection,
  onBeginTransaction,
  onCommitTransaction,
}) => {
  const [editingLabelId, setEditingLabelId] = useState<string | null>(null);
  const [draftLabel, setDraftLabel] = useState('');
  const [initialLabel, setInitialLabel] = useState('');

  const items = Object.values(connections)
    .map((conn) => {
      const fromBox = layoutNodes[conn.fromId];
      const toBox = layoutNodes[conn.toId];
      if (!fromBox || !toBox || fromBox.hidden || toBox.hidden) return null;
      return {
        conn,
        geom: computeConnectionPath(fromBox, toBox, conn.controlOffset),
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);

  const handleDragControl = (
    e: React.MouseEvent,
    conn: CrossConnection,
  ) => {
    e.stopPropagation();
    e.preventDefault();
    onBeginTransaction();
    const startClient = { x: e.clientX, y: e.clientY };
    const startOffset = conn.controlOffset ?? { dx: 0, dy: 0 };

    const onMove = (ev: MouseEvent) => {
      const z = getZoom() || 1;
      const dx = (ev.clientX - startClient.x) / z;
      const dy = (ev.clientY - startClient.y) / z;
      onUpdateConnection(
        conn.id,
        {
          controlOffset: {
            dx: Math.round(startOffset.dx + dx),
            dy: Math.round(startOffset.dy + dy),
          },
        },
        false,
      );
    };

    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      onCommitTransaction();
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  return (
    <>
      <svg className="mf-svg-layer" width="1" height="1">
        <defs>
          <marker
            id="mf-conn-arrow"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M 1 1 L 9 5 L 1 9 z" fill="context-stroke" />
          </marker>
        </defs>

        {items.map(({ conn, geom }) => {
          const isSelected = conn.id === selectedConnectionId;
          const color = isSelected
            ? theme.accent
            : conn.color || theme.connectionColor;
          const dashArray =
            conn.strokeStyle === 'solid'
              ? undefined
              : conn.strokeStyle === 'dotted'
                ? '2 4'
                : '6 5';

          return (
            <g key={conn.id} data-testid={`cross-connection-${conn.id}`}>
              {/* Wide invisible hit target */}
              <path
                d={geom.d}
                fill="none"
                stroke="transparent"
                strokeWidth={16}
                className="mf-svg-interactive"
                style={{ cursor: 'pointer' }}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectConnection(conn.id);
                }}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  onSelectConnection(conn.id);
                  const current = conn.label ?? '';
                  setInitialLabel(current);
                  setDraftLabel(current);
                  setEditingLabelId(conn.id);
                  onBeginTransaction();
                }}
                onContextMenu={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onSelectConnection(conn.id);
                  onContextMenuConnection(e, conn.id);
                }}
              />
              <path
                d={geom.d}
                fill="none"
                stroke={color}
                strokeWidth={isSelected ? 2.4 : 1.75}
                strokeDasharray={dashArray}
                markerEnd={conn.arrowHead === 'none' ? undefined : 'url(#mf-conn-arrow)'}
                markerStart={conn.arrowHead === 'both' ? 'url(#mf-conn-arrow)' : undefined}
                opacity={isSelected ? 1 : 0.82}
              />
              {isSelected && (
                <line
                  x1={geom.midpoint.x}
                  y1={geom.midpoint.y}
                  x2={geom.control.x}
                  y2={geom.control.y}
                  stroke={theme.accent}
                  strokeWidth={1}
                  strokeDasharray="3 3"
                  opacity={0.45}
                />
              )}
            </g>
          );
        })}

        {connectingPreview && (
          <path
            d={`M ${(connectingPreview.from.x + connectingPreview.from.width / 2).toFixed(1)} ${(connectingPreview.from.y + connectingPreview.from.height / 2).toFixed(1)} L ${connectingPreview.toWorld.x.toFixed(1)} ${connectingPreview.toWorld.y.toFixed(1)}`}
            fill="none"
            stroke={theme.accent}
            strokeWidth={2}
            strokeDasharray="6 4"
            markerEnd="url(#mf-conn-arrow)"
          />
        )}
      </svg>

      {/* Interactive label pills & Bezier control handles */}
      {items.map(({ conn, geom }) => {
        const isSelected = conn.id === selectedConnectionId;
        const isEditing = editingLabelId === conn.id;
        const showLabel = Boolean(conn.label) || isSelected || isEditing;

        const finishLabelEdit = () => {
          onUpdateConnection(
            conn.id,
            { label: draftLabel.trim() || undefined },
            false,
          );
          onCommitTransaction();
          setEditingLabelId(null);
        };

        const cancelLabelEdit = () => {
          onUpdateConnection(
            conn.id,
            { label: initialLabel.trim() || undefined },
            false,
          );
          onCommitTransaction();
          setEditingLabelId(null);
        };

        return (
          <React.Fragment key={`overlay-${conn.id}`}>
            {showLabel && (
              <div
                data-testid={`connection-label-${conn.id}`}
                style={{
                  position: 'absolute',
                  left: geom.midpoint.x,
                  top: geom.midpoint.y,
                  transform: 'translate(-50%, -50%)',
                  zIndex: 8,
                  padding: isEditing ? '2px 4px' : '2px 8px',
                  borderRadius: 999,
                  fontSize: 11,
                  fontWeight: 500,
                  background: 'var(--surface-elevated)',
                  border: `1px solid ${isSelected ? 'var(--accent)' : 'var(--border-strong)'}`,
                  color: conn.label ? 'var(--text-primary)' : 'var(--text-muted)',
                  boxShadow: 'var(--shadow-card)',
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectConnection(conn.id);
                }}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  onSelectConnection(conn.id);
                  const current = conn.label ?? '';
                  setInitialLabel(current);
                  setDraftLabel(current);
                  setEditingLabelId(conn.id);
                  onBeginTransaction();
                }}
              >
                {isEditing ? (
                  <input
                    autoFocus
                    value={draftLabel}
                    placeholder="Connection label"
                    data-testid={`connection-label-input-${conn.id}`}
                    onMouseDown={(e) => e.stopPropagation()}
                    onChange={(e) => {
                      const val = e.target.value;
                      setDraftLabel(val);
                      onUpdateConnection(
                        conn.id,
                        { label: val || undefined },
                        false,
                      );
                    }}
                    onBlur={finishLabelEdit}
                    onKeyDown={(e) => {
                      e.stopPropagation();
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        finishLabelEdit();
                      } else if (e.key === 'Escape') {
                        e.preventDefault();
                        cancelLabelEdit();
                      }
                    }}
                    style={{
                      background: 'transparent',
                      border: 'none',
                      outline: 'none',
                      fontSize: 11,
                      width: Math.max(96, draftLabel.length * 7),
                      textAlign: 'center',
                      color: 'var(--text-primary)',
                    }}
                  />
                ) : (
                  conn.label || 'Add label'
                )}
              </div>
            )}

            {isSelected && (
              <button
                type="button"
                title="Drag to curve connection"
                onMouseDown={(e) => handleDragControl(e, conn)}
                style={{
                  position: 'absolute',
                  left: geom.control.x,
                  top: geom.control.y,
                  transform: 'translate(-50%, -50%)',
                  width: 11,
                  height: 11,
                  borderRadius: '50%',
                  background: 'var(--accent)',
                  border: '2px solid var(--canvas-bg)',
                  boxShadow: '0 0 0 1px var(--accent)',
                  cursor: 'grab',
                  zIndex: 9,
                }}
              />
            )}
          </React.Fragment>
        );
      })}
    </>
  );
});
