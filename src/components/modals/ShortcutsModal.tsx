import React from 'react';
import { X } from 'lucide-react';
import { useMindStore } from '../../store/useMindStore';

const SHORTCUT_GROUPS = [
  {
    title: 'Mind Mapping',
    items: [
      ['Add Child (Selected or Editing)', 'Tab'],
      ['Add Sibling Below / Above', '⏎ / ⇧ ⏎'],
      ['Next Sibling While Editing', '⌘ ⏎'],
      ['Type-to-Edit / Rename', 'Any Key / F2'],
      ['Navigate Tree (Auto-Unfold)', '↑ ↓ ← →'],
      ['Reorder Sibling / Flip Side', '⌥ ↑ ↓ ← →'],
      ['Toggle Task Checkbox', '⌘ T'],
      ['Fold / Unfold Branch', '⌘ .'],
      ['Add Cross-Connection', '⌘ L'],
      ['Delete Node / Keep Children', '⌫ / ⇧ ⌫'],
    ],
  },
  {
    title: 'Canvas & Productivity',
    items: [
      ['Command Palette', '⌘ K'],
      ['Quick Entry Outline', '⌘ ⇧ E'],
      ['Focus Mode', '⌘ ⇧ F'],
      ['Find in Map', '⌘ F'],
      ['Fit Map to Screen', '⌘ 0'],
      ['Reorganize Layout', '⌘ ⌥ L'],
      ['Pan Canvas', 'Space + Drag / Wheel'],
      ['Zoom Around Cursor', '⌘ + Scroll'],
    ],
  },
];

export const ShortcutsModal: React.FC = () => {
  const open = useMindStore((s) => s.shortcutsOpen);
  const setOpen = useMindStore((s) => s.setShortcutsOpen);

  if (!open) return null;

  return (
    <div className="mf-modal-backdrop" onMouseDown={() => setOpen(false)}>
      <div
        className="mf-modal-card"
        style={{ width: 620 }}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '12px 16px',
            borderBottom: '1px solid var(--border-subtle)',
            fontWeight: 600,
          }}
        >
          <span>Keyboard Shortcuts</span>
          <button type="button" className="mf-icon-btn" onClick={() => setOpen(false)}>
            <X size={14} />
          </button>
        </div>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: 20,
            padding: 18,
            overflowY: 'auto',
          }}
        >
          {SHORTCUT_GROUPS.map((grp) => (
            <div key={grp.title}>
              <div className="mf-insp-label" style={{ marginBottom: 10 }}>
                {grp.title}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {grp.items.map(([label, keys]) => (
                  <div
                    key={label}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      fontSize: 12.5,
                    }}
                  >
                    <span style={{ color: 'var(--text-secondary)' }}>{label}</span>
                    <kbd className="kbd">{keys}</kbd>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
