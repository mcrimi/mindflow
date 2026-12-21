import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ListPlus } from 'lucide-react';
import { parseOutlineText } from '../../io/markdown';
import { useMindStore } from '../../store/useMindStore';

const SAMPLE_OUTLINE = `Launch Plan
  Design Review
    [ ] Finalize tokens #design
    [x] Approve icons
  Engineering
    Build core engine
    Verify E2E suite`;

export const QuickEntryModal: React.FC = () => {
  const open = useMindStore((s) => s.quickEntryOpen);
  const setOpen = useMindStore((s) => s.setQuickEntryOpen);
  const applyQuickEntry = useMindStore((s) => s.applyQuickEntry);
  const selectedNodeIds = useMindStore((s) => s.selectedNodeIds);
  const doc = useMindStore((s) => s.document);

  const [text, setText] = useState('');
  const [mode, setMode] = useState<'child' | 'new-root'>('child');
  const areaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (open) {
      setText('');
      setMode('child');
      requestAnimationFrame(() => areaRef.current?.focus());
    }
  }, [open]);

  const parsedCount = useMemo(() => parseOutlineText(text).length, [text]);
  if (!open) return null;

  const targetNode = doc.nodes[selectedNodeIds[0] ?? doc.roots[0]];

  const handleSubmit = () => {
    if (parsedCount === 0) return;
    applyQuickEntry(text, mode);
    setOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    e.stopPropagation();
    if (e.key === 'Escape') {
      setOpen(false);
      return;
    }
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      handleSubmit();
      return;
    }
    if (e.key === 'Tab') {
      e.preventDefault();
      const el = e.currentTarget;
      const start = el.selectionStart;
      const end = el.selectionEnd;
      const val = el.value;
      const lineStart = val.lastIndexOf('\n', start - 1) + 1;

      if (e.shiftKey) {
        const lineText = val.slice(lineStart, end);
        const updated = lineText.replace(/^  /gm, '');
        const next = val.slice(0, lineStart) + updated + val.slice(end);
        setText(next);
        requestAnimationFrame(() => {
          el.selectionStart = Math.max(lineStart, start - 2);
          el.selectionEnd = Math.max(lineStart, end - (lineText.length - updated.length));
        });
      } else {
        if (start === end) {
          const next = val.slice(0, start) + '  ' + val.slice(end);
          setText(next);
          requestAnimationFrame(() => {
            el.selectionStart = el.selectionEnd = start + 2;
          });
        } else {
          const block = val.slice(lineStart, end);
          const updated = block.replace(/^/gm, '  ');
          const next = val.slice(0, lineStart) + updated + val.slice(end);
          setText(next);
        }
      }
    }
  };

  return (
    <div
      className="mf-modal-backdrop"
      data-testid="quick-entry-backdrop"
      onMouseDown={() => setOpen(false)}
    >
      <div
        className="mf-modal-card"
        data-testid="quick-entry-modal"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '12px 16px',
            borderBottom: '1px solid var(--border-subtle)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
            <ListPlus size={15} style={{ color: 'var(--accent)' }} />
            <span>Quick Entry Outline</span>
          </div>
          <div className="mf-segmented">
            <button
              type="button"
              className={`mf-segmented-btn ${mode === 'child' ? 'is-active' : ''}`}
              onClick={() => setMode('child')}
            >
              Under "
              {targetNode?.title
                ? targetNode.title.length > 15
                  ? `${targetNode.title.slice(0, 15)}…`
                  : targetNode.title
                : 'Root'}
              "
            </button>
            <button
              type="button"
              className={`mf-segmented-btn ${mode === 'new-root' ? 'is-active' : ''}`}
              onClick={() => setMode('new-root')}
            >
              New Root Branch
            </button>
          </div>
        </div>

        <div style={{ padding: 14 }}>
          <textarea
            ref={areaRef}
            className="mf-textarea"
            data-testid="quick-entry-textarea"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={SAMPLE_OUTLINE}
            style={{
              minHeight: 220,
              fontFamily: 'var(--font-mono)',
              fontSize: 12.5,
              lineHeight: 1.6,
            }}
          />

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginTop: 12,
            }}
          >
            <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
              Use <kbd className="kbd">Tab</kbd> / <kbd className="kbd">⇧Tab</kbd> to indent ·{' '}
              {parsedCount} node{parsedCount === 1 ? '' : 's'} detected
            </span>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="mf-btn" onClick={() => setOpen(false)}>
                Cancel
              </button>
              <button
                type="button"
                className="mf-btn is-primary"
                data-testid="quick-entry-submit"
                disabled={parsedCount === 0}
                onClick={handleSubmit}
              >
                Create {parsedCount || ''} Nodes <kbd className="kbd">⌘⏎</kbd>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
