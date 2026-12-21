import React, { useState } from 'react';
import { X } from 'lucide-react';
import { MindNode } from '../../model/types';

interface NotePopoverProps {
  node: MindNode;
  screenX: number;
  screenY: number;
  onSaveNotes: (nodeId: string, notes: string) => void;
  onClose: () => void;
}

export const NotePopover: React.FC<NotePopoverProps> = ({
  node,
  screenX,
  screenY,
  onSaveNotes,
  onClose,
}) => {
  const [tab, setTab] = useState<'edit' | 'preview'>(node.notes ? 'preview' : 'edit');
  const [draft, setDraft] = useState(node.notes ?? '');

  const left = Math.max(12, Math.min(screenX, window.innerWidth - 340));
  const top = Math.max(56, Math.min(screenY, window.innerHeight - 300));

  const commit = (val: string) => {
    onSaveNotes(node.id, val.trim() ? val : '');
  };

  return (
    <div
      data-testid="note-popover"
      className="mf-dropdown"
      style={{
        position: 'fixed',
        left,
        top,
        width: 320,
        padding: 12,
        zIndex: 55,
      }}
      onMouseDown={(e) => e.stopPropagation()}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 8,
        }}
      >
        <div
          style={{
            fontSize: 12,
            fontWeight: 600,
            color: 'var(--text-primary)',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
            maxWidth: 165,
          }}
        >
          Note · {node.title}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <div className="mf-segmented">
            <button
              type="button"
              className={`mf-segmented-btn ${tab === 'edit' ? 'is-active' : ''}`}
              onClick={() => setTab('edit')}
            >
              Write
            </button>
            <button
              type="button"
              className={`mf-segmented-btn ${tab === 'preview' ? 'is-active' : ''}`}
              onClick={() => setTab('preview')}
            >
              Preview
            </button>
          </div>
          <button
            type="button"
            className="mf-icon-btn"
            aria-label="Close note"
            onClick={() => {
              commit(draft);
              onClose();
            }}
          >
            <X size={13} />
          </button>
        </div>
      </div>

      {tab === 'edit' ? (
        <textarea
          autoFocus
          className="mf-textarea"
          data-testid="note-popover-textarea"
          placeholder="Write Markdown notes..."
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
            commit(e.target.value);
          }}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === 'Escape') {
              commit(draft);
              onClose();
            }
          }}
          style={{ minHeight: 140 }}
        />
      ) : (
        <div
          data-testid="note-popover-preview"
          onClick={() => setTab('edit')}
          style={{
            minHeight: 110,
            maxHeight: 220,
            overflowY: 'auto',
            padding: '8px 9px',
            borderRadius: 'var(--radius-sm)',
            background: 'var(--canvas-bg)',
            border: '1px solid var(--border-subtle)',
            fontSize: 12.5,
            lineHeight: 1.55,
            whiteSpace: 'pre-wrap',
            color: draft.trim() ? 'var(--text-primary)' : 'var(--text-muted)',
            cursor: 'text',
          }}
        >
          {draft.trim() || 'Click to write Markdown notes...'}
        </div>
      )}
    </div>
  );
};
