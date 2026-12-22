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
    title: 'Pen & Paper Drawing',
    items: [
      ['Toggle Draw Mode', 'D'],
      ['Return to Map Mode', 'V / Esc'],
      ['Fountain Pen / Fineliner', 'P / N'],
      ['Graphite Pencil / Highlighter', 'C / H'],
      ['Line / Arrow / Box / Oval', 'L'],
      ['Ink Lasso / Stroke Eraser', 'S / E'],
      ['Snap Shape Angles / 1:1', '⇧ + Drag'],
      ['Pan While Drawing', 'Space + Drag'],
      ['Delete Selected Ink', '⌫'],
      ['Undo / Redo Stroke', '⌘ Z / ⌘ ⇧ Z'],
    ],
  },
  {
    title: 'E-Ink Studio & Views',
    items: [
      ['Command Palette', '⌘ K'],
      ['Quick Entry Outline', '⌘ ⇧ E'],
      ['Focus Mode', '⌘ ⇧ F'],
      ['Outline / Inspector Drawer', '⌘ ⇧ 1 / ⌘ ⇧ 2'],
      ['Find in Map', '⌘ F'],
      ['Fit Map to Screen', '⌘ 0'],
      ['Reorganize Layout', '⌘ ⌥ L'],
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
        style={{ width: 'min(760px, 94vw)' }}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '10px 14px',
            borderBottom: '1px solid var(--ink)',
            fontFamily: 'var(--font-serif)',
            fontSize: 15,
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
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: 20,
            padding: 16,
            overflowY: 'auto',
          }}
        >
          {SHORTCUT_GROUPS.map((grp) => (
            <div key={grp.title}>
              <div
                className="mf-insp-label"
                style={{
                  marginBottom: 10,
                  paddingBottom: 5,
                  borderBottom: '1px solid var(--line)',
                }}
              >
                {grp.title}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                {grp.items.map(([label, keys]) => (
                  <div
                    key={label}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                      fontSize: 12,
                    }}
                  >
                    <span style={{ color: 'var(--ink-2)' }}>{label}</span>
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
