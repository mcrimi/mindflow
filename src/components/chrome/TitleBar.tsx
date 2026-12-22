import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  Crosshair,
  Download,
  FileDown,
  FilePlus2,
  FolderOpen,
  ListPlus,
  Moon,
  Network,
  PanelLeft,
  PanelRight,
  PenTool,
  RefreshCw,
  Save,
  Search,
  Sun,
  Tag,
  Upload,
} from 'lucide-react';
import { usePluginSnapshot } from '../../hooks/usePluginSnapshot';
import { getDesktopBridge } from '../../io/platform';
import { getThemeById } from '../../model/defaults';
import { useMindStore } from '../../store/useMindStore';
import {
  exportMapAction,
  importMapAction,
  openMapAction,
  openRecentMapAction,
  saveMapAction,
} from '../../utils/fileActions';

export const TitleBar: React.FC = () => {
  const [fileMenuOpen, setFileMenuOpen] = useState(false);
  const fileMenuRef = useRef<HTMLDivElement | null>(null);
  const pluginSnap = usePluginSnapshot();

  const doc = useMindStore((s) => s.document);
  const isDirty = useMindStore((s) => s.isDirty);
  const recentFiles = useMindStore((s) => s.recentFiles);
  const leftSidebarOpen = useMindStore((s) => s.leftSidebarOpen);
  const rightInspectorOpen = useMindStore((s) => s.rightInspectorOpen);
  const einkSettingsOpen = useMindStore((s) => s.einkSettingsOpen);
  const canvasMode = useMindStore((s) => s.canvasMode);
  const focusMode = useMindStore((s) => s.focusMode);
  const activeTagFilterIds = useMindStore((s) => s.activeTagFilterIds);
  const updateAvailableCount = useMindStore((s) => s.updateAvailableCount);

  const toggleLeftSidebar = useMindStore((s) => s.toggleLeftSidebar);
  const toggleRightInspector = useMindStore((s) => s.toggleRightInspector);
  const setEInkSettingsOpen = useMindStore((s) => s.setEInkSettingsOpen);
  const setCanvasMode = useMindStore((s) => s.setCanvasMode);
  const toggleFocusMode = useMindStore((s) => s.toggleFocusMode);
  const clearTagFilters = useMindStore((s) => s.clearTagFilters);
  const setDocumentTitle = useMindStore((s) => s.setDocumentTitle);
  const beginTransaction = useMindStore((s) => s.beginTransaction);
  const commitTransaction = useMindStore((s) => s.commitTransaction);
  const discardTransaction = useMindStore((s) => s.discardTransaction);
  const setTheme = useMindStore((s) => s.setTheme);
  const triggerEInkRefresh = useMindStore((s) => s.triggerEInkRefresh);
  const setCommandPaletteOpen = useMindStore((s) => s.setCommandPaletteOpen);
  const setQuickEntryOpen = useMindStore((s) => s.setQuickEntryOpen);
  const setUpdateModalOpen = useMindStore((s) => s.setUpdateModalOpen);
  const newDocument = useMindStore((s) => s.newDocument);
  const loadSampleDocument = useMindStore((s) => s.loadSampleDocument);

  const [editingTitle, setEditingTitle] = useState(doc.title);
  const titleBeforeFocusRef = useRef(doc.title);
  const isTitleFocusedRef = useRef(false);
  useEffect(() => {
    if (!isTitleFocusedRef.current) {
      setEditingTitle(doc.title);
    }
  }, [doc.title]);

  useEffect(() => {
    if (!fileMenuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (fileMenuRef.current && !fileMenuRef.current.contains(e.target as Node)) {
        setFileMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, [fileMenuOpen]);

  const bridge = getDesktopBridge();
  const isMac = bridge?.platform === 'darwin';
  const theme = getThemeById(doc.themeId, pluginSnap.themes);

  const toggleDarkLight = () => {
    setTheme(theme.mode === 'dark' ? 'eink-warm' : 'eink-night');
  };

  return (
    <header className={`mf-titlebar ${isMac ? 'is-mac' : ''}`}>
      <div className="mf-titlebar-left">
        <button
          type="button"
          className={`mf-icon-btn mf-no-drag ${leftSidebarOpen ? 'is-active' : ''}`}
          title="Toggle Outline Drawer (⌘⇧1)"
          aria-label="Toggle Outline Sidebar"
          data-testid="toggle-sidebar-btn"
          onClick={() => toggleLeftSidebar()}
        >
          <PanelLeft size={14.5} strokeWidth={1.7} />
        </button>

        <div ref={fileMenuRef} className="mf-no-drag" style={{ position: 'relative' }}>
          <button
            type="button"
            className={`mf-icon-btn ${fileMenuOpen ? 'is-active' : ''}`}
            data-testid="file-menu-btn"
            onClick={() => setFileMenuOpen((v) => !v)}
            style={{ padding: '0 8px', fontSize: 12, fontWeight: 500 }}
          >
            <span>File</span>
            <ChevronDown size={11.5} />
          </button>

          {fileMenuOpen && (
            <div
              className="mf-dropdown"
              data-testid="file-menu-dropdown"
              style={{ top: 32, left: 0, width: 250 }}
            >
              <button
                type="button"
                className="mf-menu-item"
                onClick={() => {
                  newDocument();
                  setFileMenuOpen(false);
                }}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                  <FilePlus2 size={13.5} /> New Mind Map
                </span>
                <kbd className="kbd">⌘N</kbd>
              </button>
              <button
                type="button"
                className="mf-menu-item"
                onClick={() => {
                  loadSampleDocument();
                  setFileMenuOpen(false);
                }}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                  <FilePlus2 size={13.5} /> Open Starter Map
                </span>
              </button>
              <button
                type="button"
                className="mf-menu-item"
                onClick={() => {
                  setFileMenuOpen(false);
                  void openMapAction();
                }}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                  <FolderOpen size={13.5} /> Open...
                </span>
                <kbd className="kbd">⌘O</kbd>
              </button>
              <button
                type="button"
                className="mf-menu-item"
                data-testid="menu-import-btn"
                onClick={() => {
                  setFileMenuOpen(false);
                  void importMapAction();
                }}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                  <Upload size={13.5} /> Import (.mindnode, OPML, MD)
                </span>
              </button>

              {bridge && recentFiles.length > 0 && (
                <>
                  <div className="mf-menu-sep" />
                  <div
                    style={{
                      padding: '4px 11px 2px',
                      fontSize: 10,
                      fontWeight: 600,
                      color: 'var(--ink-2)',
                      letterSpacing: '0.09em',
                      textTransform: 'uppercase',
                    }}
                  >
                    Recent Maps
                  </div>
                  {recentFiles.slice(0, 4).map((fp) => (
                    <button
                      key={fp}
                      type="button"
                      className="mf-menu-item"
                      title={fp}
                      onClick={() => {
                        setFileMenuOpen(false);
                        void openRecentMapAction(fp);
                      }}
                    >
                      <span
                        style={{
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {fp.split(/[\\/]/).pop()}
                      </span>
                    </button>
                  ))}
                </>
              )}

              <div className="mf-menu-sep" />
              <button
                type="button"
                className="mf-menu-item"
                data-testid="menu-save-btn"
                onClick={() => {
                  setFileMenuOpen(false);
                  void saveMapAction(false);
                }}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                  <Save size={13.5} /> Save
                </span>
                <kbd className="kbd">⌘S</kbd>
              </button>
              <button
                type="button"
                className="mf-menu-item"
                onClick={() => {
                  setFileMenuOpen(false);
                  void saveMapAction(true);
                }}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                  <Save size={13.5} /> Save As...
                </span>
                <kbd className="kbd">⌘⇧S</kbd>
              </button>

              <div className="mf-menu-sep" />
              <div
                style={{
                  padding: '4px 11px 2px',
                  fontSize: 10,
                  fontWeight: 600,
                  color: 'var(--ink-2)',
                  letterSpacing: '0.09em',
                  textTransform: 'uppercase',
                }}
              >
                Export
              </div>
              <button
                type="button"
                className="mf-menu-item"
                data-testid="export-markdown-btn"
                onClick={() => {
                  setFileMenuOpen(false);
                  void exportMapAction('markdown');
                }}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                  <FileDown size={13.5} /> Markdown (.md)
                </span>
              </button>
              <button
                type="button"
                className="mf-menu-item"
                data-testid="export-opml-btn"
                onClick={() => {
                  setFileMenuOpen(false);
                  void exportMapAction('opml');
                }}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                  <FileDown size={13.5} /> OPML (.opml)
                </span>
              </button>
              <button
                type="button"
                className="mf-menu-item"
                data-testid="export-svg-btn"
                onClick={() => {
                  setFileMenuOpen(false);
                  void exportMapAction('svg');
                }}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                  <FileDown size={13.5} /> SVG Vector (.svg)
                </span>
              </button>
              <button
                type="button"
                className="mf-menu-item"
                onClick={() => {
                  setFileMenuOpen(false);
                  void exportMapAction('png');
                }}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                  <FileDown size={13.5} /> PNG 2× (.png)
                </span>
              </button>
              <button
                type="button"
                className="mf-menu-item"
                onClick={() => {
                  setFileMenuOpen(false);
                  void exportMapAction('pdf');
                }}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                  <FileDown size={13.5} /> PDF Document (.pdf)
                </span>
              </button>

              {pluginSnap.exporters.map((exp) => (
                <button
                  key={`${exp.pluginId}:${exp.id}`}
                  type="button"
                  className="mf-menu-item"
                  data-testid={`export-plugin-${exp.id}`}
                  onClick={() => {
                    setFileMenuOpen(false);
                    void exportMapAction(exp.id);
                  }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                    <FileDown size={13.5} /> {exp.label}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="mf-doc-title-wrap mf-no-drag">
          <input
            aria-label="Document title"
            data-testid="document-title-input"
            className="mf-doc-title-input"
            value={editingTitle}
            onFocus={() => {
              isTitleFocusedRef.current = true;
              titleBeforeFocusRef.current = doc.title;
              beginTransaction();
            }}
            onChange={(e) => {
              const val = e.target.value;
              setEditingTitle(val);
              if (val.trim()) {
                setDocumentTitle(val.trim(), false);
              }
            }}
            onBlur={() => {
              if (!isTitleFocusedRef.current) return;
              isTitleFocusedRef.current = false;
              const finalTitle = editingTitle.trim() || 'Untitled Map';
              setEditingTitle(finalTitle);
              if (finalTitle !== doc.title) {
                setDocumentTitle(finalTitle, false);
              }
              if (finalTitle === titleBeforeFocusRef.current) {
                discardTransaction();
              } else {
                commitTransaction();
              }
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                if (isTitleFocusedRef.current) {
                  isTitleFocusedRef.current = false;
                  const finalTitle = editingTitle.trim() || 'Untitled Map';
                  setEditingTitle(finalTitle);
                  if (finalTitle !== doc.title) {
                    setDocumentTitle(finalTitle, false);
                  }
                  if (finalTitle === titleBeforeFocusRef.current) {
                    discardTransaction();
                  } else {
                    commitTransaction();
                  }
                }
                (e.target as HTMLInputElement).blur();
              } else if (e.key === 'Escape') {
                e.preventDefault();
                isTitleFocusedRef.current = false;
                const prev = titleBeforeFocusRef.current;
                setEditingTitle(prev);
                setDocumentTitle(prev, false);
                discardTransaction();
                (e.target as HTMLInputElement).blur();
              }
            }}
          />
          {isDirty && (
            <span
              className="mf-dirty-dot"
              title="Unsaved changes"
              data-testid="dirty-indicator"
            />
          )}
        </div>
      </div>

      {/* Center: Mode Switcher [ Map | Draw ] + Quick Command Palette */}
      <div className="mf-titlebar-center">
        <div className="mf-mode-switch mf-no-drag" role="group" aria-label="Workspace mode">
          <button
            type="button"
            className={`mf-mode-btn ${canvasMode === 'map' ? 'is-active' : ''}`}
            data-testid="mode-map-btn"
            title="Mind Map Mode (V)"
            onClick={() => setCanvasMode('map')}
          >
            <Network size={12.5} strokeWidth={1.8} />
            <span>Map</span>
          </button>
          <button
            type="button"
            className={`mf-mode-btn ${canvasMode === 'draw' ? 'is-active' : ''}`}
            data-testid="mode-draw-btn"
            title="Freehand Ink Mode (D)"
            onClick={() => setCanvasMode('draw')}
          >
            <PenTool size={12.5} strokeWidth={1.8} />
            <span>Draw</span>
          </button>
        </div>

        <button
          type="button"
          className="mf-cmd-trigger mf-no-drag"
          data-testid="command-palette-trigger"
          title="Command Palette (⌘K)"
          onClick={() => setCommandPaletteOpen(true)}
        >
          <Search size={12} />
          <span className="mf-cmd-trigger-label">Commands</span>
          <kbd className="kbd">⌘K</kbd>
        </button>
      </div>

      {/* Right: Tag Filter, Quick Entry, Focus, Paper Toggle, Aa E-Ink Settings, Refresh, Inspector */}
      <div className="mf-titlebar-right">
        {activeTagFilterIds.length > 0 && (
          <button
            type="button"
            className="mf-pill-btn is-red mf-no-drag"
            data-testid="clear-tag-filter-btn"
            onClick={clearTagFilters}
          >
            <Tag size={11.5} />
            <span>{activeTagFilterIds.length} Tag ×</span>
          </button>
        )}

        {updateAvailableCount > 0 && (
          <button
            type="button"
            className="mf-pill-btn is-red mf-no-drag"
            data-testid="titlebar-update-btn"
            title={`${updateAvailableCount} update${updateAvailableCount === 1 ? '' : 's'} available`}
            onClick={() => setUpdateModalOpen(true)}
          >
            <Download size={11.5} />
            <span>Update ({updateAvailableCount})</span>
          </button>
        )}

        <button
          type="button"
          className="mf-icon-btn mf-no-drag"
          title="Quick Entry Outline (⌘⇧E)"
          aria-label="Quick Entry Outline"
          data-testid="quick-entry-btn"
          onClick={() => setQuickEntryOpen(true)}
        >
          <ListPlus size={14.5} strokeWidth={1.7} />
        </button>

        <button
          type="button"
          className={`mf-icon-btn mf-no-drag ${focusMode ? 'is-active' : ''}`}
          title="Focus Mode (⌘⇧F)"
          aria-label="Toggle Focus Mode"
          data-testid="focus-mode-btn"
          onClick={() => toggleFocusMode()}
        >
          <Crosshair size={14.5} strokeWidth={1.7} />
        </button>

        <button
          type="button"
          className="mf-icon-btn mf-no-drag"
          title={theme.mode === 'dark' ? 'Switch to Warm E-Ink Paper' : 'Switch to Night E-Ink'}
          aria-label="Toggle Warm/Night Paper"
          data-testid="theme-quick-toggle"
          onClick={toggleDarkLight}
        >
          {theme.mode === 'dark' ? <Sun size={14.5} strokeWidth={1.7} /> : <Moon size={14.5} strokeWidth={1.7} />}
        </button>

        <button
          type="button"
          className={`mf-aa-btn mf-no-drag ${einkSettingsOpen ? 'is-active' : ''}`}
          title="E-Ink Paper & Typography Settings"
          aria-label="E-Ink Display Settings"
          aria-expanded={einkSettingsOpen}
          data-testid="eink-aa-btn"
          onClick={() => setEInkSettingsOpen(!einkSettingsOpen)}
        >
          Aa
        </button>

        <button
          type="button"
          className="mf-icon-btn is-bordered mf-no-drag"
          title="E-Ink Full Screen Refresh"
          aria-label="E-Ink Refresh"
          data-testid="eink-refresh-btn"
          onClick={() => triggerEInkRefresh('manual')}
        >
          <RefreshCw size={13} strokeWidth={1.75} />
        </button>

        <button
          type="button"
          className={`mf-icon-btn mf-no-drag ${rightInspectorOpen ? 'is-active' : ''}`}
          title="Toggle Inspector Drawer (⌘⇧2)"
          aria-label="Toggle Inspector"
          data-testid="toggle-inspector-btn"
          onClick={() => toggleRightInspector()}
        >
          <PanelRight size={14.5} strokeWidth={1.7} />
        </button>
      </div>
    </header>
  );
};
