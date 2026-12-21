import React, { useEffect, useState } from 'react';
import {
  Download,
  FolderOpen,
  RefreshCw,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { usePluginSnapshot } from '../../hooks/usePluginSnapshot';
import { getDesktopBridge } from '../../io/platform';
import {
  BUILTIN_THEMES,
  DEFAULT_TASK_OPTIONS,
  FONT_PRESETS,
} from '../../model/defaults';
import {
  BranchStyle,
  CheckboxStyle,
  LayoutMode,
  MapStyleSkin,
  MotionMode,
  ProgressStyle,
  SpacingDensity,
  TaskMode,
} from '../../model/types';
import { reloadDiskPluginsFromDesktop } from '../../plugins/builtinExamples';
import { pluginRegistry } from '../../plugins/registry';
import { useMindStore } from '../../store/useMindStore';

export const DocumentInspector: React.FC = () => {
  const pluginSnap = usePluginSnapshot();
  const [pluginsDir, setPluginsDir] = useState<string>('');

  const doc = useMindStore((s) => s.document);
  const activeTagFilterIds = useMindStore((s) => s.activeTagFilterIds);
  const motionMode = useMindStore((s) => s.motionMode);
  const soundEnabled = useMindStore((s) => s.soundEnabled);
  const updateAvailableCount = useMindStore((s) => s.updateAvailableCount);

  const setTheme = useMindStore((s) => s.setTheme);
  const setLayout = useMindStore((s) => s.setLayout);
  const setSmartLayout = useMindStore((s) => s.setSmartLayout);
  const setBranchStyle = useMindStore((s) => s.setBranchStyle);
  const setCanvasBackground = useMindStore((s) => s.setCanvasBackground);
  const setFontPreset = useMindStore((s) => s.setFontPreset);
  const setMapSkin = useMindStore((s) => s.setMapSkin);
  const setDensity = useMindStore((s) => s.setDensity);
  const updateTaskOptions = useMindStore((s) => s.updateTaskOptions);
  const setMotionMode = useMindStore((s) => s.setMotionMode);
  const setSoundEnabled = useMindStore((s) => s.setSoundEnabled);
  const setUpdateModalOpen = useMindStore((s) => s.setUpdateModalOpen);
  const toggleTagFilter = useMindStore((s) => s.toggleTagFilter);
  const deleteTagById = useMindStore((s) => s.deleteTagById);
  const reorganizeLayout = useMindStore((s) => s.reorganizeLayout);
  const pushToast = useMindStore((s) => s.pushToast);

  const bridge = getDesktopBridge();

  useEffect(() => {
    if (bridge) {
      void bridge.getPluginsDir().then(setPluginsDir).catch(() => {});
    }
  }, [bridge]);

  const allThemes = [...BUILTIN_THEMES, ...pluginSnap.themes];
  const taskOpts = { ...DEFAULT_TASK_OPTIONS, ...(doc.taskOptions ?? {}) };
  const currentSkin: MapStyleSkin = doc.mapSkin ?? 'cards';
  const currentDensity: SpacingDensity = doc.density ?? 'balanced';
  const currentFont = doc.fontPreset ?? 'system';
  const smartLayoutEnabled = doc.smartLayout !== false;

  const layouts: { id: LayoutMode; label: string }[] = [
    { id: 'horizontal-balanced', label: 'Balanced' },
    { id: 'horizontal-right', label: 'Right' },
    { id: 'horizontal-left', label: 'Left' },
    { id: 'vertical-down', label: 'Top-Down' },
  ];
  const branchStyles: { id: BranchStyle; label: string }[] = [
    { id: 'organic', label: 'Organic' },
    { id: 'orthogonal', label: 'Elbow' },
    { id: 'straight', label: 'Straight' },
  ];
  const mapSkins: { id: MapStyleSkin; label: string }[] = [
    { id: 'cards', label: 'Cards' },
    { id: 'underline', label: 'Underline' },
    { id: 'tinted-pills', label: 'Pills' },
    { id: 'wireframe', label: 'Wireframe' },
  ];
  const densities: { id: SpacingDensity; label: string }[] = [
    { id: 'compact', label: 'Compact' },
    { id: 'balanced', label: 'Balanced' },
    { id: 'airy', label: 'Airy' },
  ];
  const checkboxStyles: { id: CheckboxStyle; label: string }[] = [
    { id: 'circle', label: 'Circle' },
    { id: 'square', label: 'Square' },
    { id: 'diamond', label: 'Diamond' },
    { id: 'radial', label: 'Radial' },
  ];
  const taskModes: { id: TaskMode; label: string }[] = [
    { id: 'simple', label: 'Simple' },
    { id: 'workflow', label: '4-State' },
  ];
  const progressStyles: { id: ProgressStyle; label: string }[] = [
    { id: 'ring', label: 'Ring' },
    { id: 'pie', label: 'Pie' },
    { id: 'pill', label: 'Pill' },
    { id: 'bar', label: 'Bar' },
  ];
  const motionModes: { id: MotionMode; label: string }[] = [
    { id: 'snappy', label: 'Snappy' },
    { id: 'expressive', label: 'Expressive' },
    { id: 'reduced', label: 'Reduced' },
  ];

  const tags = Object.values(doc.tags);

  return (
    <div>
      {/* Layout, Density & Branch Style */}
      <div className="mf-insp-section">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span className="mf-insp-label">Layout</span>
          <button
            type="button"
            style={{ fontSize: 11, color: 'var(--accent)', display: 'inline-flex', alignItems: 'center', gap: 4 }}
            onClick={reorganizeLayout}
          >
            <Sparkles size={11} /> Reorganize
          </button>
        </div>
        <div className="mf-segmented">
          {layouts.map((l) => (
            <button
              key={l.id}
              type="button"
              data-testid={`layout-mode-${l.id}`}
              className={`mf-segmented-btn ${doc.defaultLayout === l.id ? 'is-active' : ''}`}
              onClick={() => setLayout(l.id)}
            >
              {l.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          data-testid="smart-layout-toggle"
          onClick={() => setSmartLayout(!smartLayoutEnabled)}
          style={{
            marginTop: 6,
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            padding: '7px 9px',
            borderRadius: 'var(--radius-sm)',
            background: smartLayoutEnabled ? 'var(--accent-soft)' : 'var(--canvas-bg)',
            border: `1px solid ${smartLayoutEnabled ? 'color-mix(in srgb, var(--accent) 45%, transparent)' : 'var(--border-subtle)'}`,
            textAlign: 'left',
          }}
        >
          <span style={{ display: 'flex', flexDirection: 'column', gap: 1, minWidth: 0 }}>
            <span style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--text-primary)' }}>
              Auto-Tidy Tree
            </span>
            <span style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
              {smartLayoutEnabled
                ? 'Self-organizing & balanced'
                : 'Freeform manual positioning'}
            </span>
          </span>
          <span
            style={{
              fontSize: 10.5,
              fontWeight: 600,
              padding: '2px 7px',
              borderRadius: 999,
              flexShrink: 0,
              background: smartLayoutEnabled ? 'var(--accent)' : 'var(--surface-elevated)',
              color: smartLayoutEnabled ? 'var(--accent-contrast, #ffffff)' : 'var(--text-muted)',
              border: smartLayoutEnabled ? 'none' : '1px solid var(--border-subtle)',
            }}
          >
            {smartLayoutEnabled ? 'On' : 'Off'}
          </span>
        </button>

        <span className="mf-insp-label" style={{ marginTop: 6 }}>
          Spacing Density
        </span>
        <div className="mf-segmented">
          {densities.map((d) => (
            <button
              key={d.id}
              type="button"
              data-testid={`density-${d.id}`}
              className={`mf-segmented-btn ${currentDensity === d.id ? 'is-active' : ''}`}
              onClick={() => setDensity(d.id)}
            >
              {d.label}
            </button>
          ))}
        </div>

        <span className="mf-insp-label" style={{ marginTop: 6 }}>
          Branch Curve
        </span>
        <div className="mf-segmented">
          {branchStyles.map((bs) => (
            <button
              key={bs.id}
              type="button"
              data-testid={`branch-style-${bs.id}`}
              className={`mf-segmented-btn ${doc.branchStyle === bs.id ? 'is-active' : ''}`}
              onClick={() => setBranchStyle(bs.id)}
            >
              {bs.label}
            </button>
          ))}
        </div>

        <span className="mf-insp-label" style={{ marginTop: 6 }}>
          Canvas Surface
        </span>
        <div className="mf-segmented">
          <button
            type="button"
            data-testid="canvas-bg-clean"
            className={`mf-segmented-btn ${doc.canvasBackground === 'clean' ? 'is-active' : ''}`}
            onClick={() => setCanvasBackground('clean')}
          >
            Clean
          </button>
          <button
            type="button"
            data-testid="canvas-bg-dots"
            className={`mf-segmented-btn ${doc.canvasBackground === 'dots' ? 'is-active' : ''}`}
            onClick={() => setCanvasBackground('dots')}
          >
            Dots
          </button>
          <button
            type="button"
            data-testid="canvas-bg-cosmos"
            className={`mf-segmented-btn ${doc.canvasBackground === 'cosmos' ? 'is-active' : ''}`}
            onClick={() => setCanvasBackground('cosmos')}
          >
            Cosmos
          </button>
        </div>
      </div>

      {/* Style Skin & Typography */}
      <div className="mf-insp-section">
        <span className="mf-insp-label">Style Skin</span>
        <div className="mf-segmented">
          {mapSkins.map((sk) => (
            <button
              key={sk.id}
              type="button"
              data-testid={`map-skin-${sk.id}`}
              className={`mf-segmented-btn ${currentSkin === sk.id ? 'is-active' : ''}`}
              onClick={() => setMapSkin(sk.id)}
            >
              {sk.label}
            </button>
          ))}
        </div>

        <span className="mf-insp-label" style={{ marginTop: 8 }}>
          Typography
        </span>
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: 5 }}>
          {FONT_PRESETS.map((fp) => {
            const active = currentFont === fp.id;
            return (
              <button
                key={fp.id}
                type="button"
                data-testid={`font-preset-${fp.id}`}
                onClick={() => setFontPreset(fp.id)}
                style={{
                  minWidth: 0,
                  overflow: 'hidden',
                  padding: '6px 8px',
                  borderRadius: 'var(--radius-sm)',
                  background: active ? 'var(--accent-soft)' : 'var(--canvas-bg)',
                  border: `1px solid ${active ? 'var(--accent)' : 'var(--border-subtle)'}`,
                  textAlign: 'left',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 2,
                }}
              >
                <span
                  style={{
                    fontSize: 11.5,
                    fontWeight: 600,
                    fontFamily: fp.nodeFont,
                    color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    maxWidth: '100%',
                  }}
                >
                  {fp.name}
                </span>
                <span
                  style={{
                    fontSize: 10,
                    color: 'var(--text-muted)',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    maxWidth: '100%',
                  }}
                >
                  {fp.subtitle}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Theme Gallery */}
      <div className="mf-insp-section">
        <span className="mf-insp-label">Themes ({allThemes.length})</span>
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: 6 }}>
          {allThemes.map((t) => {
            const active = doc.themeId === t.id;
            return (
              <button
                key={t.id}
                type="button"
                data-testid={`theme-card-${t.id}`}
                onClick={() => setTheme(t.id)}
                style={{
                  minWidth: 0,
                  overflow: 'hidden',
                  padding: '8px 9px',
                  borderRadius: 'var(--radius-sm)',
                  background: t.canvasBg,
                  border: `1.5px solid ${active ? t.accent : t.borderStrong}`,
                  textAlign: 'left',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4, minWidth: 0 }}>
                  <span
                    style={{
                      fontSize: 11.5,
                      fontWeight: 600,
                      color: t.textPrimary,
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {t.name}
                  </span>
                </div>
                <div style={{ display: 'flex', gap: 3 }}>
                  {t.branchPalette.slice(0, 5).map((c) => (
                    <span
                      key={c}
                      style={{
                        width: 10,
                        height: 4,
                        borderRadius: 2,
                        background: c,
                      }}
                    />
                  ))}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Tasks & Checkmarks */}
      <div className="mf-insp-section">
        <span className="mf-insp-label">Tasks & Checkmarks</span>
        <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Checkbox Style</span>
        <div className="mf-segmented">
          {checkboxStyles.map((cs) => (
            <button
              key={cs.id}
              type="button"
              data-testid={`checkbox-style-${cs.id}`}
              className={`mf-segmented-btn ${taskOpts.checkboxStyle === cs.id ? 'is-active' : ''}`}
              onClick={() => updateTaskOptions({ checkboxStyle: cs.id })}
            >
              {cs.label}
            </button>
          ))}
        </div>

        <span style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>Workflow</span>
        <div className="mf-segmented">
          {taskModes.map((tm) => (
            <button
              key={tm.id}
              type="button"
              data-testid={`task-mode-${tm.id}`}
              className={`mf-segmented-btn ${taskOpts.taskMode === tm.id ? 'is-active' : ''}`}
              onClick={() => updateTaskOptions({ taskMode: tm.id })}
            >
              {tm.label}
            </button>
          ))}
        </div>

        <span style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>Parent Progress</span>
        <div className="mf-segmented">
          {progressStyles.map((ps) => (
            <button
              key={ps.id}
              type="button"
              data-testid={`progress-style-${ps.id}`}
              className={`mf-segmented-btn ${taskOpts.progressStyle === ps.id ? 'is-active' : ''}`}
              onClick={() => updateTaskOptions({ progressStyle: ps.id })}
            >
              {ps.label}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 5, marginTop: 4 }}>
          {(
            [
              { key: 'autoCompleteParent', label: 'Auto-complete parent tasks' },
              { key: 'strikethroughCompleted', label: 'Strikethrough completed' },
              { key: 'dimCompleted', label: 'Dim completed tasks' },
            ] as const
          ).map((toggle) => (
            <label
              key={toggle.key}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                fontSize: 11.5,
                color: 'var(--text-secondary)',
                cursor: 'pointer',
              }}
            >
              <span>{toggle.label}</span>
              <input
                type="checkbox"
                data-testid={`task-opt-${toggle.key}`}
                checked={Boolean(taskOpts[toggle.key])}
                onChange={(e) => updateTaskOptions({ [toggle.key]: e.target.checked })}
              />
            </label>
          ))}
        </div>
      </div>

      {/* Motion & Feel */}
      <div className="mf-insp-section">
        <span className="mf-insp-label">Motion & Feel</span>
        <div className="mf-segmented">
          {motionModes.map((mm) => (
            <button
              key={mm.id}
              type="button"
              data-testid={`motion-mode-${mm.id}`}
              className={`mf-segmented-btn ${motionMode === mm.id ? 'is-active' : ''}`}
              onClick={() => setMotionMode(mm.id)}
            >
              {mm.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          className={`mf-btn ${soundEnabled ? 'is-primary' : ''}`}
          data-testid="toggle-sound"
          onClick={() => setSoundEnabled(!soundEnabled)}
          style={{ justifyContent: 'space-between', marginTop: 4 }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            {soundEnabled ? <Volume2 size={13} /> : <VolumeX size={13} />}
            <span>Subtle UI sounds</span>
          </span>
          <span style={{ fontSize: 11, opacity: 0.8 }}>{soundEnabled ? 'On' : 'Off'}</span>
        </button>
      </div>

      {/* Visual Tag Filter */}
      <div className="mf-insp-section">
        <span className="mf-insp-label">Visual Tags ({tags.length})</span>
        {tags.length === 0 ? (
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            Select a node to create and assign tags.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            {tags.map((tag) => {
              const filtering = activeTagFilterIds.includes(tag.id);
              return (
                <div
                  key={tag.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '4px 6px',
                    borderRadius: 'var(--radius-sm)',
                    background: filtering
                      ? `${tag.color}20`
                      : 'var(--canvas-bg)',
                    border: `1px solid ${filtering ? tag.color : 'var(--border-subtle)'}`,
                  }}
                >
                  <button
                    type="button"
                    data-testid={`filter-tag-${tag.name}`}
                    onClick={() => toggleTagFilter(tag.id)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 7,
                      flex: 1,
                      textAlign: 'left',
                      fontSize: 12,
                    }}
                  >
                    <span
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: '50%',
                        background: tag.color,
                      }}
                    />
                    <span>{tag.name}</span>
                    {filtering && (
                      <span style={{ fontSize: 10.5, color: tag.color, marginLeft: 'auto' }}>
                        Filtering
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    title="Delete tag"
                    onClick={() => deleteTagById(tag.id)}
                    style={{ color: 'var(--text-muted)', padding: 2, marginLeft: 4 }}
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Runtime Plugins Manager */}
      <div className="mf-insp-section">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span className="mf-insp-label">Plugins ({pluginSnap.plugins.length})</span>
          {bridge && (
            <div style={{ display: 'flex', gap: 4 }}>
              <button
                type="button"
                className="mf-icon-btn"
                title="Reload Disk Plugins"
                style={{ height: 22, width: 22 }}
                onClick={async () => {
                  const n = await reloadDiskPluginsFromDesktop();
                  pushToast(`Reloaded ${n} disk plugin(s)`, 'success');
                }}
              >
                <RefreshCw size={12} />
              </button>
              <button
                type="button"
                className="mf-icon-btn"
                title="Open Plugins Folder"
                style={{ height: 22, width: 22 }}
                onClick={() => void bridge.openPluginsFolder()}
              >
                <FolderOpen size={12} />
              </button>
            </div>
          )}
        </div>

        {pluginsDir && (
          <div
            title={pluginsDir}
            style={{
              fontSize: 10.5,
              fontFamily: 'var(--font-mono)',
              color: 'var(--text-muted)',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {pluginsDir}
          </div>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {pluginSnap.plugins.map((p) => (
            <div
              key={p.id}
              data-testid={`plugin-row-${p.id}`}
              style={{
                padding: '7px 9px',
                borderRadius: 'var(--radius-sm)',
                background: 'var(--canvas-bg)',
                border: '1px solid var(--border-subtle)',
                display: 'flex',
                flexDirection: 'column',
                gap: 4,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                <div style={{ fontSize: 12, fontWeight: 600, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {p.name}
                </div>
                <button
                  type="button"
                  data-testid={`plugin-toggle-${p.id}`}
                  className={`mf-btn ${p.enabled ? 'is-primary' : ''}`}
                  style={{ height: 22, padding: '0 8px', fontSize: 11 }}
                  onClick={() =>
                    p.enabled ? pluginRegistry.disable(p.id) : pluginRegistry.enable(p.id)
                  }
                >
                  {p.enabled ? 'Enabled' : 'Disabled'}
                </button>
              </div>
              {p.description && (
                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                  {p.description}
                </div>
              )}
              {p.error && (
                <div style={{ fontSize: 11, color: '#f87171' }}>
                  Error: {p.error}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* App Updates */}
      <div className="mf-insp-section">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span className="mf-insp-label">App Updates</span>
          {updateAvailableCount > 0 && (
            <span
              style={{
                fontSize: 10.5,
                fontWeight: 600,
                color: 'var(--accent)',
                background: 'var(--accent-soft)',
                padding: '1px 6px',
                borderRadius: 999,
              }}
            >
              {updateAvailableCount} available
            </span>
          )}
        </div>
        <button
          type="button"
          className="mf-btn"
          data-testid="check-updates-btn"
          onClick={() => setUpdateModalOpen(true)}
          style={{ width: '100%', justifyContent: 'center' }}
        >
          <Download size={13} />
          <span>Check for Updates...</span>
        </button>
      </div>
    </div>
  );
};
