import React from 'react';
import { Trash2 } from 'lucide-react';
import { SWATCH_PALETTE } from '../../model/defaults';
import { CrossConnection, StrokeStyle } from '../../model/types';
import { useMindStore } from '../../store/useMindStore';

interface ConnectionInspectorProps {
  connection: CrossConnection;
}

export const ConnectionInspector: React.FC<ConnectionInspectorProps> = ({ connection }) => {
  const updateConnectionById = useMindStore((s) => s.updateConnectionById);
  const deleteConnectionById = useMindStore((s) => s.deleteConnectionById);

  return (
    <div>
      <div className="mf-insp-section">
        <span className="mf-insp-label">Cross-Connection Label</span>
        <input
          className="mf-input"
          data-testid="inspector-conn-label"
          placeholder="Optional relationship label..."
          value={connection.label ?? ''}
          onChange={(e) =>
            updateConnectionById(connection.id, { label: e.target.value || undefined })
          }
        />
      </div>

      <div className="mf-insp-section">
        <span className="mf-insp-label">Line Style</span>
        <div className="mf-segmented">
          {(['dashed', 'solid', 'dotted'] as StrokeStyle[]).map((st) => (
            <button
              key={st}
              type="button"
              className={`mf-segmented-btn ${(connection.strokeStyle ?? 'dashed') === st ? 'is-active' : ''}`}
              onClick={() => updateConnectionById(connection.id, { strokeStyle: st })}
            >
              {st[0].toUpperCase() + st.slice(1)}
            </button>
          ))}
        </div>

        <span className="mf-insp-label" style={{ marginTop: 6 }}>
          Arrowhead
        </span>
        <div className="mf-segmented">
          {(['end', 'both', 'none'] as const).map((ah) => (
            <button
              key={ah}
              type="button"
              className={`mf-segmented-btn ${(connection.arrowHead ?? 'end') === ah ? 'is-active' : ''}`}
              onClick={() => updateConnectionById(connection.id, { arrowHead: ah })}
            >
              {ah === 'end' ? 'End' : ah === 'both' ? 'Both' : 'None'}
            </button>
          ))}
        </div>

        <span className="mf-insp-label" style={{ marginTop: 6 }}>
          Color
        </span>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {SWATCH_PALETTE.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => updateConnectionById(connection.id, { color: c })}
              style={{
                width: 20,
                height: 20,
                borderRadius: '50%',
                background: c,
                border:
                  connection.color === c
                    ? '2px solid var(--text-primary)'
                    : '1px solid rgba(255,255,255,0.16)',
              }}
            />
          ))}
        </div>
      </div>

      <div style={{ display: 'flex', gap: 6 }}>
        <button
          type="button"
          className="mf-btn"
          style={{ flex: 1 }}
          onClick={() => updateConnectionById(connection.id, { controlOffset: undefined })}
        >
          Reset Curve
        </button>
        <button
          type="button"
          className="mf-btn is-danger"
          onClick={() => deleteConnectionById(connection.id)}
        >
          <Trash2 size={13} />
          <span>Delete</span>
        </button>
      </div>
    </div>
  );
};
