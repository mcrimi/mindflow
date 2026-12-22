import React, { useEffect, useRef } from 'react';
import { RefreshCw } from 'lucide-react';
import {
  CanvasBackground,
  EInkRefreshMode,
  EInkTextScale,
  FontPreset,
} from '../../model/types';
import { useMindStore } from '../../store/useMindStore';

const QUICK_TYPEFACES: { id: FontPreset; label: string }[] = [
  { id: 'literata', label: 'Literata' },
  { id: 'garamond', label: 'Garamond' },
  { id: 'charter', label: 'Charter' },
  { id: 'ibm-mono', label: 'Mono' },
];

const PAPER_THEMES: { id: string; label: string }[] = [
  { id: 'eink-warm', label: 'Warm' },
  { id: 'eink-grey', label: 'Grey' },
  { id: 'eink-night', label: 'Night' },
];

const PAPER_SURFACES: { id: CanvasBackground; label: string }[] = [
  { id: 'blank', label: 'Blank' },
  { id: 'dots', label: 'Dots' },
  { id: 'ruled', label: 'Ruled' },
  { id: 'grid', label: 'Grid' },
];

const REFRESH_MODES: { id: EInkRefreshMode; label: string }[] = [
  { id: 'frequent', label: 'Frequent' },
  { id: 'subtle', label: 'Subtle' },
  { id: 'off', label: 'Off' },
];

const TEXT_SCALES: { id: EInkTextScale; label: string }[] = [
  { id: 'small', label: 'Small' },
  { id: 'medium', label: 'Medium' },
  { id: 'large', label: 'Large' },
];

export const EInkSettingsPopover: React.FC = () => {
  const open = useMindStore((s) => s.einkSettingsOpen);
  const setOpen = useMindStore((s) => s.setEInkSettingsOpen);
  const doc = useMindStore((s) => s.document);
  const einkSettings = useMindStore((s) => s.einkSettings);
  const setTheme = useMindStore((s) => s.setTheme);
  const setFontPreset = useMindStore((s) => s.setFontPreset);
  const setCanvasBackground = useMindStore((s) => s.setCanvasBackground);
  const updateEInkSettings = useMindStore((s) => s.updateEInkSettings);
  const triggerEInkRefresh = useMindStore((s) => s.triggerEInkRefresh);

  const panelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-testid="eink-aa-btn"]')) return;
      if (panelRef.current && !panelRef.current.contains(target)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setOpen(false);
      }
    };
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open, setOpen]);

  if (!open) return null;

  const currentFont = doc.fontPreset ?? 'literata';

  return (
    <div
      ref={panelRef}
      className="mf-eink-popover"
      data-testid="eink-settings-popover"
      role="dialog"
      aria-label="E-Ink display settings"
    >
      <div className="mf-eink-group">
        <span className="mf-eink-label">Typeface</span>
        <div className="mf-eink-seg">
          {QUICK_TYPEFACES.map((tf) => (
            <button
              key={tf.id}
              type="button"
              data-testid={`aa-font-${tf.id}`}
              className={`mf-eink-seg-btn ${currentFont === tf.id ? 'is-active' : ''}`}
              onClick={() => setFontPreset(tf.id)}
            >
              {tf.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mf-eink-group">
        <span className="mf-eink-label">Paper</span>
        <div className="mf-eink-seg">
          {PAPER_THEMES.map((t) => (
            <button
              key={t.id}
              type="button"
              data-testid={`aa-paper-${t.id}`}
              className={`mf-eink-seg-btn ${doc.themeId === t.id ? 'is-active' : ''}`}
              onClick={() => setTheme(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mf-eink-group">
        <span className="mf-eink-label">Paper Surface</span>
        <div className="mf-eink-seg">
          {PAPER_SURFACES.map((sf) => (
            <button
              key={sf.id}
              type="button"
              data-testid={`aa-surface-${sf.id}`}
              className={`mf-eink-seg-btn ${doc.canvasBackground === sf.id ? 'is-active' : ''}`}
              onClick={() => setCanvasBackground(sf.id)}
            >
              {sf.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mf-eink-group">
        <span className="mf-eink-label">Page Refresh</span>
        <div className="mf-eink-seg">
          {REFRESH_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              data-testid={`aa-refresh-${m.id}`}
              className={`mf-eink-seg-btn ${einkSettings.refreshMode === m.id ? 'is-active' : ''}`}
              onClick={() => updateEInkSettings({ refreshMode: m.id })}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mf-eink-group">
        <span className="mf-eink-label">Text Size</span>
        <div className="mf-eink-seg">
          {TEXT_SCALES.map((s) => (
            <button
              key={s.id}
              type="button"
              data-testid={`aa-size-${s.id}`}
              className={`mf-eink-seg-btn ${einkSettings.textScale === s.id ? 'is-active' : ''}`}
              onClick={() => updateEInkSettings({ textScale: s.id })}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
        <div className="mf-eink-group">
          <span className="mf-eink-label">Ghosting</span>
          <div className="mf-eink-seg">
            <button
              type="button"
              data-testid="aa-ghosting-on"
              className={`mf-eink-seg-btn ${einkSettings.ghosting ? 'is-active' : ''}`}
              onClick={() => updateEInkSettings({ ghosting: true })}
            >
              On
            </button>
            <button
              type="button"
              data-testid="aa-ghosting-off"
              className={`mf-eink-seg-btn ${!einkSettings.ghosting ? 'is-active' : ''}`}
              onClick={() => updateEInkSettings({ ghosting: false })}
            >
              Off
            </button>
          </div>
        </div>

        <div className="mf-eink-group">
          <span className="mf-eink-label">Paper Grain</span>
          <div className="mf-eink-seg">
            <button
              type="button"
              data-testid="aa-grain-on"
              className={`mf-eink-seg-btn ${einkSettings.paperGrain ? 'is-active' : ''}`}
              onClick={() => updateEInkSettings({ paperGrain: true })}
            >
              On
            </button>
            <button
              type="button"
              data-testid="aa-grain-off"
              className={`mf-eink-seg-btn ${!einkSettings.paperGrain ? 'is-active' : ''}`}
              onClick={() => updateEInkSettings({ paperGrain: false })}
            >
              Off
            </button>
          </div>
        </div>
      </div>

      <div className="mf-eink-group">
        <span className="mf-eink-label">Editorial Red Ink</span>
        <div className="mf-eink-seg">
          <button
            type="button"
            data-testid="aa-red-ink-on"
            className={`mf-eink-seg-btn ${einkSettings.editorialAccent ? 'is-active' : ''}`}
            onClick={() => updateEInkSettings({ editorialAccent: true })}
          >
            On
          </button>
          <button
            type="button"
            data-testid="aa-red-ink-off"
            className={`mf-eink-seg-btn ${!einkSettings.editorialAccent ? 'is-active' : ''}`}
            onClick={() => updateEInkSettings({ editorialAccent: false })}
          >
            Pure B&amp;W
          </button>
        </div>
      </div>

      <div className="mf-eink-caption">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <span>No motion, no shadows, 1px rules. Charter uses the macOS system serif.</span>
          <button
            type="button"
            className="mf-btn"
            data-testid="aa-full-refresh-btn"
            style={{ height: 24, padding: '0 7px', fontSize: 11, flexShrink: 0 }}
            title="Clear e-ink ghosting with a full screen refresh"
            onClick={() => triggerEInkRefresh('manual')}
          >
            <RefreshCw size={11} />
            <span>Clear</span>
          </button>
        </div>
      </div>
    </div>
  );
};
