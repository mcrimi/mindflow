import React, { useRef } from 'react';
import { EyeOff } from 'lucide-react';
import { LayoutResult } from '../../layout/engine';
import { ViewportState } from '../../model/types';

interface MinimapProps {
  layout: LayoutResult;
  viewport: ViewportState;
  containerSize: { width: number; height: number };
  onPanToWorld: (worldX: number, worldY: number) => void;
  onClose: () => void;
}

export const Minimap: React.FC<MinimapProps> = ({
  layout,
  viewport,
  containerSize,
  onPanToWorld,
  onClose,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const pad = 80;
  const minX = layout.bounds.minX - pad;
  const minY = layout.bounds.minY - pad;
  const width = Math.max(400, layout.bounds.width + pad * 2);
  const height = Math.max(260, layout.bounds.height + pad * 2);

  // Viewport rectangle in world coords
  const viewW = containerSize.width / viewport.zoom;
  const viewH = containerSize.height / viewport.zoom;
  const viewX = (-viewport.x - containerSize.width / 2) / viewport.zoom;
  const viewY = (-viewport.y - containerSize.height / 2) / viewport.zoom;

  const panFromClient = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const rx = (clientX - rect.left) / rect.width;
    const ry = (clientY - rect.top) / rect.height;
    const worldX = minX + rx * width;
    const worldY = minY + ry * height;
    onPanToWorld(worldX, worldY);
  };

  return (
    <div className="mf-minimap" data-testid="canvas-minimap">
      <button
        type="button"
        title="Hide minimap"
        onClick={onClose}
        style={{
          position: 'absolute',
          top: 4,
          right: 4,
          zIndex: 2,
          width: 18,
          height: 18,
          borderRadius: 4,
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'var(--text-muted)',
          background: 'var(--surface-elevated)',
        }}
      >
        <EyeOff size={11} />
      </button>
      <svg
        ref={svgRef}
        width="100%"
        height="100%"
        viewBox={`${minX} ${minY} ${width} ${height}`}
        preserveAspectRatio="xMidYMid meet"
        style={{ cursor: 'crosshair', display: 'block' }}
        onMouseDown={(e) => {
          e.stopPropagation();
          panFromClient(e.clientX, e.clientY);
          const onMove = (ev: MouseEvent) => panFromClient(ev.clientX, ev.clientY);
          const onUp = () => {
            window.removeEventListener('mousemove', onMove);
            window.removeEventListener('mouseup', onUp);
          };
          window.addEventListener('mousemove', onMove);
          window.addEventListener('mouseup', onUp);
        }}
      >
        {layout.branches.map((b) => (
          <line
            key={b.id}
            x1={b.fromX}
            y1={b.fromY}
            x2={b.toX}
            y2={b.toY}
            stroke={b.color}
            strokeWidth={6}
            opacity={0.55}
          />
        ))}
        {Object.values(layout.nodes).map(
          (ln) =>
            !ln.hidden && (
              <rect
                key={ln.id}
                x={ln.x}
                y={ln.y}
                width={ln.width}
                height={ln.height}
                rx={6}
                fill={ln.depth === 0 ? 'var(--accent)' : 'var(--text-secondary)'}
                opacity={ln.depth === 0 ? 0.9 : 0.6}
              />
            ),
        )}
        <rect
          x={viewX}
          y={viewY}
          width={viewW}
          height={viewH}
          fill="color-mix(in srgb, var(--accent) 10%, transparent)"
          stroke="var(--accent)"
          strokeWidth={Math.max(4, width * 0.008)}
        />
      </svg>
    </div>
  );
};
