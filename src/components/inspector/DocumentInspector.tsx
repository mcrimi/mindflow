import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronRight,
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
  MAP_STYLE_PRESETS,
  detectActiveMapPreset,
} from '../../model/defaults';
import { countCustomStyledNodes } from '../../model/graph';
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
  const [typographyOpen, setTypographyOpen] = useState(false);
  const [tasksOpen, setTasksOpen] = useState(false);
  const [pluginsOpen, setPluginsOpen] = useState(false);

  const doc = useMindStore((s) => s.document);
  const einkSettings = useMindStore((s) => s.einkSettings);
  const activeTagFilterIds = useMindStore((s) => s.activeTagFilterIds);
  const motionMode = useMindStore((s) => s.motionMode);
  const soundEnabled = useMindStore((s) => s.soundEnabled);
  const updateAvailableCount = useMindStore((s) => s.updateAvailableCount);

  const applyMapPreset = useMindStore((s) => s.applyMapPreset);
  const unifyMapStyles = useMindStore((s) => s.unifyMapStyles);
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

  const activePresetId = useMemo(
    () => detectActiveMapPreset(doc, einkSettings.editorialAccent),
    [doc, einkSettings.editorialAccent],
  );
  const customStyledCount = useMemo(() => countCustomStyledNodes(doc), [doc]);

  const allThemes = [...BUILTIN_THEMES, ...pluginSnap.themes];
  const taskOpts = { ...DEFAULT_TASK_OPTIONS, ...(doc.taskOptions ?? {}) };
  const currentSkin: MapStyleSkin = doc.mapSkin ?? 'cards';
  const currentDensity: SpacingDensity = doc.density ?? 'balanced';
  const currentFont = doc.fontPreset ?? 'literata';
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
    { id: 'cards', label: 'Plates' },
    { id: 'underline', label: 'Ruled' },
    { id: 'tinted-pills', label: 'Tinted' },
    { id: 'wireframe', label: 'Dashed' },
  ];
  const densities: { id: SpacingDensity; label: string }[] = [
    { id: 'compact', label: 'Compact' },
    { id: 'balanced', label: 'Balanced' },
    { id: 'airy', label: 'Airy' },
  ];
  const checkboxStyles: { id: CheckboxStyle; label: string }[] = [
    { id: 'square', label: 'Square' },
    { id: 'circle', label: 'Circle' },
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
    { id: 'reduced', label: 'E-Ink' },
    { id: 'snappy', label: 'Snappy' },
    { id: 'expressive', label: 'Fluid' },
  ];

  const tags = Object.values(doc.tags);

  return (
    <div>
      {/* 1. One-Click Cohesive Map Presets & Consistency */}
      <div className="mf-insp-section">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span className="mf-insp-label">Map Presets</span>
          <span style={{ fontSize: 10, fontFamily: 'var(--font-mono)', color: 'var(--ink-2)' }}>
            1-click consistent
          </span>
        </div>

        <div className="mf-preset-list">
          {MAP_STYLE_PRESETS.map((preset) => {
            const active = activePresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                data-testid={`preset-card-${preset.id}`}
                className={`mf-preset-row ${active ? 'is-active' : ''}`}
                onClick={() => applyMapPreset(preset.id)}
              >
                <span className="mf-preset-row-name">{preset.name}</span>
                <span className="mf-preset-row-sub">{preset.subtitle}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          className={`mf-btn ${customStyledCount > 0 ? 'is-primary' : ''}`}
          data-testid="unify-map-styles-btn"
          style={{ width: '100%', marginTop: 4 }}
          title="Clear stray per-node style overrides so every node matches the map style"
          onClick={() => unifyMapStyles()}
        >
          {customStyledCount > 0 ? <Sparkles size={12.5} /> : <Check size={12.5} />}
          <span>
            {customStyledCount > 0
              ? `Unify All Nodes (${customStyledCount} custom)`
              : 'All Nodes Consistent'}
          </span>
        </button>
      </div>

      {/* 2. Structure & Surface */}
      <div className="mf-insp-section">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span className="mf-insp-label">Layout</span>
          <button
            type="button"
            style={{ fontSize: 11, color: 'var(--ink)', textDecoration: 'underline', display: 'inline-flex', alignItems: 'center', gap: 4 }}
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
            background: smartLayoutEnabled ? 'var(--surface-elevated)' : 'var(--paper)',
            border: `1px solid ${smartLayoutEnabled ? 'var(--ink)' : 'var(--line)'}`,
            textAlign: 'left',
          }}
        >
          <span style={{ display: 'flex', flexDirection: 'column', gap: 1, minWidth: 0 }}>
            <span style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--ink)' }}>
              Auto-Tidy Tree
            </span>
            <span style={{ fontSize: 10.5, color: 'var(--ink-2)' }}>
              {smartLayoutEnabled
                ? 'Self-organizing & balanced'
                : 'Freeform manual positioning'}
            </span>
          </span>
          <span
            style={{
              fontSize: 10,
              fontFamily: 'var(--font-mono)',
              fontWeight: 500,
              padding: '2px 7px',
              flexShrink: 0,
              background: smartLayoutEnabled ? 'var(--ink)' : 'var(--paper)',
              color: smartLayoutEnabled ? 'var(--paper)' : 'var(--ink-2)',
              border: '1px solid var(--ink)',
            }}
          >
            {smartLayoutEnabled ? 'ON' : 'OFF'}
          </span>
        </button>

        <span className="mf-insp-label" style={{ marginTop: 6 }}>
          Spacing &amp; Curves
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

        <div className="mf-segmented" style={{ marginTop: 4 }}>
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
          Style Skin &amp; Paper Surface
        </span>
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

        <div className="mf-segmented" style={{ marginTop: 4 }}>
          <button
            type="button"
            data-testid="canvas-bg-blank"
            className={`mf-segmented-btn ${doc.canvasBackground === 'blank' ? 'is-active' : ''}`}
            onClick={() => setCanvasBackground('blank')}
          >
            Blank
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
            data-testid="canvas-bg-ruled"
            className={`mf-segmented-btn ${doc.canvasBackground === 'ruled' ? 'is-active' : ''}`}
            onClick={() => setCanvasBackground('ruled')}
          >
            Ruled
          </button>
          <button
            type="button"
            data-testid="canvas-bg-grid"
            className={`mf-segmented-btn ${doc.canvasBackground === 'grid' ? 'is-active' : ''}`}
            onClick={() => setCanvasBackground('grid')}
          >
            Grid
          </button>
        </div>
      </div>

      {/* 3. Visual Tag Filter */}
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
                    background: filtering ? 'var(--surface-elevated)' : 'var(--canvas-bg)',
                    border: `1px solid ${filtering ? 'var(--ink)' : 'var(--border-subtle)'}`,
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
                        background: tag.color,
                        border: '1px solid var(--ink)',
                      }}
                    />
                    <span>{tag.name}</span>
                    {filtering && (
                      <span style={{ fontSize: 10, fontFamily: 'var(--font-mono)', color: 'var(--ink)', marginLeft: 'auto' }}>
                        Active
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

      {/* 4. Collapsible Paper & Typography */}
      <div className="mf-insp-section">
        <button
          type="button"
          className="mf-disclosure-btn"
          data-testid="insp-disclosure-typography"
          aria-expanded={typographyOpen}
          onClick={() => setTypographyOpen((v) => !v)}
        >
          <span className="mf-insp-label" style={{ color: 'var(--ink)' }}>
            Paper &amp; Typography ({allThemes.length} papers · {FONT_PRESETS.length} fonts)
          </span>
          {typographyOpen ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
        </button>

        {typographyOpen && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, paddingTop: 6 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 5 }}>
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
                      padding: '7px 9px',
                      background: t.canvasBg,
                      border: active ? `2px solid ${t.borderStrong}` : `1px solid ${t.borderSubtle}`,
                      textAlign: 'left',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                    }}
                  >
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 1, minWidth: 0 }}>
                      <span
                        style={{
                          fontSize: 12,
                          fontWeight: 600,
                          fontFamily: 'var(--font-serif)',
                          color: t.textPrimary,
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {t.name}
                      </span>
                      <span
                        style={{
                          fontSize: 10,
                          fontFamily: 'var(--font-mono)',
                          color: t.textSecondary,
                        }}
                      >
                        {t.canvasBg} · {t.textPrimary}
                      </span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
                      <span
                        style={{
                          width: 11,
                          height: 11,
                          background: t.textPrimary,
                          border: `1px solid ${t.borderStrong}`,
                        }}
                      />
                      {t.editorialAccent && (
                        <span
                          style={{
                            width: 11,
                            height: 11,
                            background: t.editorialAccent,
                            border: `1px solid ${t.borderStrong}`,
                          }}
                        />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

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
                      background: active ? 'var(--ink)' : 'var(--paper)',
                      color: active ? 'var(--paper)' : 'var(--ink)',
                      border: `1px solid ${active ? 'var(--ink)' : 'var(--line)'}`,
                      textAlign: 'left',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 2,
                    }}
                  >
                    <span
                      style={{
                        fontSize: 12,
                        fontWeight: 600,
                        fontFamily: fp.nodeFont,
                        color: active ? 'var(--paper)' : 'var(--ink)',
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
                        color: active ? 'var(--paper)' : 'var(--ink-2)',
                        opacity: active ? 0.78 : 1,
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
        )}
      </div>

      {/* 5. Collapsible Tasks & Checkmarks */}
      <div className="mf-insp-section">
        <button
          type="button"
          className="mf-disclosure-btn"
          data-testid="insp-disclosure-tasks"
          aria-expanded={tasksOpen}
          onClick={() => setTasksOpen((v) => !v)}
        >
          <span className="mf-insp-label" style={{ color: 'var(--ink)' }}>
            Tasks &amp; Checkmarks
          </span>
          {tasksOpen ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
        </button>

        {tasksOpen && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, paddingTop: 6 }}>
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

            <span style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>Workflow</span>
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

            <span style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>Parent Progress</span>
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
        )}
      </div>

      {/* 6. Collapsible Feel, Plugins & Updates */}
      <div className="mf-insp-section">
        <button
          type="button"
          className="mf-disclosure-btn"
          data-testid="insp-disclosure-plugins"
          aria-expanded={pluginsOpen}
          onClick={() => setPluginsOpen((v) => !v)}
        >
          <span className="mf-insp-label" style={{ color: 'var(--ink)' }}>
            Feel, Plugins ({pluginSnap.plugins.length}) &amp; Updates
          </span>
          {pluginsOpen ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
        </button>

        {pluginsOpen && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, paddingTop: 6 }}>
            <div>
              <span style={{ fontSize: 11, color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>
                Motion
              </span>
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
                style={{ width: '100%', justifyContent: 'space-between', marginTop: 5 }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  {soundEnabled ? <Volume2 size={13} /> : <VolumeX size={13} />}
                  <span>Subtle UI sounds</span>
                </span>
                <span style={{ fontSize: 11, opacity: 0.8 }}>{soundEnabled ? 'On' : 'Off'}</span>
              </button>
            </div>

            <div style={{ borderTop: '1px solid var(--line)', paddingTop: 8, display: 'flex', flexDirection: 'column', gap: 6 }}>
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

              <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                {pluginSnap.plugins.map((p) => (
                  <div
                    key={p.id}
                    data-testid={`plugin-row-${p.id}`}
                    style={{
                      padding: '7px 9px',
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
                      <div style={{ fontSize: 11, color: 'var(--editorial-red)' }}>
                        Error: {p.error}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div style={{ borderTop: '1px solid var(--line)', paddingTop: 8, display: 'flex', flexDirection: 'column', gap: 5 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span className="mf-insp-label">App Updates</span>
                {updateAvailableCount > 0 && (
                  <span
                    style={{
                      fontSize: 10,
                      fontFamily: 'var(--font-mono)',
                      fontWeight: 600,
                      color: 'var(--paper)',
                      background: 'var(--editorial-red)',
                      padding: '1px 6px',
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
        )}
      </div>
    </div>
  );
};
