import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Command, Search } from 'lucide-react';
import { usePluginSnapshot } from '../../hooks/usePluginSnapshot';
import { BUILTIN_THEMES, FONT_PRESETS } from '../../model/defaults';
import { reloadDiskPluginsFromDesktop } from '../../plugins/builtinExamples';
import { pluginRegistry } from '../../plugins/registry';
import { useMindStore } from '../../store/useMindStore';
import { exportMapAction, importMapAction, openMapAction, saveMapAction } from '../../utils/fileActions';
import { getDesktopBridge } from '../../io/platform';

interface PaletteItem {
  id: string;
  title: string;
  category: string;
  shortcut?: string;
  keywords?: string;
  run: () => void;
}

export const CommandPalette: React.FC = () => {
  const open = useMindStore((s) => s.commandPaletteOpen);
  const setOpen = useMindStore((s) => s.setCommandPaletteOpen);
  const doc = useMindStore((s) => s.document);
  const selectedNodeIds = useMindStore((s) => s.selectedNodeIds);

  const addChild = useMindStore((s) => s.addChild);
  const addSibling = useMindStore((s) => s.addSibling);
  const toggleNodeTask = useMindStore((s) => s.toggleNodeTask);
  const toggleNodeFold = useMindStore((s) => s.toggleNodeFold);
  const startConnecting = useMindStore((s) => s.startConnecting);
  const duplicateSelected = useMindStore((s) => s.duplicateSelected);
  const reorganizeLayout = useMindStore((s) => s.reorganizeLayout);
  const setLayout = useMindStore((s) => s.setLayout);
  const setSmartLayout = useMindStore((s) => s.setSmartLayout);
  const setBranchStyle = useMindStore((s) => s.setBranchStyle);
  const setCanvasBackground = useMindStore((s) => s.setCanvasBackground);
  const setTheme = useMindStore((s) => s.setTheme);
  const setFontPreset = useMindStore((s) => s.setFontPreset);
  const setMapSkin = useMindStore((s) => s.setMapSkin);
  const setDensity = useMindStore((s) => s.setDensity);
  const updateTaskOptions = useMindStore((s) => s.updateTaskOptions);
  const setMotionMode = useMindStore((s) => s.setMotionMode);
  const soundEnabled = useMindStore((s) => s.soundEnabled);
  const setSoundEnabled = useMindStore((s) => s.setSoundEnabled);
  const setUpdateModalOpen = useMindStore((s) => s.setUpdateModalOpen);
  const toggleFocusMode = useMindStore((s) => s.toggleFocusMode);
  const toggleLeftSidebar = useMindStore((s) => s.toggleLeftSidebar);
  const toggleRightInspector = useMindStore((s) => s.toggleRightInspector);
  const toggleMinimap = useMindStore((s) => s.toggleMinimap);
  const setSearchOpen = useMindStore((s) => s.setSearchOpen);
  const setQuickEntryOpen = useMindStore((s) => s.setQuickEntryOpen);
  const setShortcutsOpen = useMindStore((s) => s.setShortcutsOpen);
  const newDocument = useMindStore((s) => s.newDocument);
  const selectNodes = useMindStore((s) => s.selectNodes);
  const pushToast = useMindStore((s) => s.pushToast);

  const pluginSnap = usePluginSnapshot();
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  const items = useMemo<PaletteItem[]>(() => {
    const targetNodeId = selectedNodeIds[0] ?? doc.roots[0];
    const allThemes = [...BUILTIN_THEMES, ...pluginSnap.themes];
    const bridge = getDesktopBridge();

    const base: PaletteItem[] = [
      {
        id: 'cmd-add-child',
        title: 'Add Child Node',
        category: 'Node',
        shortcut: 'Tab',
        run: () => addChild(targetNodeId, { title: 'New Topic' }, true),
      },
      {
        id: 'cmd-add-sibling',
        title: 'Add Sibling Node',
        category: 'Node',
        shortcut: '⏎',
        run: () => addSibling(targetNodeId, { title: 'New Topic' }, true),
      },
      {
        id: 'cmd-toggle-task',
        title: 'Toggle Task Checkbox',
        category: 'Node',
        shortcut: '⌘T',
        run: () => targetNodeId && toggleNodeTask(targetNodeId),
      },
      {
        id: 'cmd-toggle-fold',
        title: 'Fold / Unfold Branch',
        category: 'Node',
        shortcut: '⌘.',
        run: () => targetNodeId && toggleNodeFold(targetNodeId),
      },
      {
        id: 'cmd-connect',
        title: 'Add Cross-Connection',
        category: 'Node',
        shortcut: '⌘L',
        run: () => startConnecting(targetNodeId),
      },
      {
        id: 'cmd-duplicate',
        title: 'Duplicate Subtree',
        category: 'Node',
        shortcut: '⌘D',
        run: () => duplicateSelected(),
      },
      {
        id: 'cmd-reorg',
        title: 'Reorganize / Auto-Layout',
        category: 'Layout',
        shortcut: '⌘⌥L',
        run: () => reorganizeLayout(),
      },
      {
        id: 'cmd-smart-layout',
        title: `Layout: ${doc.smartLayout !== false ? 'Disable' : 'Enable'} Auto-Tidy Smart Layout`,
        category: 'Layout',
        keywords: 'smart auto tidy tree organize freeform balance',
        run: () => setSmartLayout(doc.smartLayout === false),
      },
      {
        id: 'cmd-layout-balanced',
        title: 'Layout: Horizontal Balanced',
        category: 'Layout',
        run: () => setLayout('horizontal-balanced'),
      },
      {
        id: 'cmd-layout-right',
        title: 'Layout: Horizontal Right',
        category: 'Layout',
        run: () => setLayout('horizontal-right'),
      },
      {
        id: 'cmd-layout-left',
        title: 'Layout: Horizontal Left',
        category: 'Layout',
        run: () => setLayout('horizontal-left'),
      },
      {
        id: 'cmd-layout-vertical',
        title: 'Layout: Top-Down Tree',
        category: 'Layout',
        keywords: 'vertical-down org chart',
        run: () => setLayout('vertical-down'),
      },
      {
        id: 'cmd-branch-organic',
        title: 'Branches: Organic Tapered',
        category: 'Layout',
        run: () => setBranchStyle('organic'),
      },
      {
        id: 'cmd-branch-orthogonal',
        title: 'Branches: Orthogonal Elbow',
        category: 'Layout',
        run: () => setBranchStyle('orthogonal'),
      },
      {
        id: 'cmd-branch-straight',
        title: 'Branches: Straight',
        category: 'Layout',
        run: () => setBranchStyle('straight'),
      },
      {
        id: 'cmd-canvas-blank',
        title: 'Paper: Blank Sheet',
        category: 'E-Ink',
        keywords: 'background surface clean blank paper',
        run: () => setCanvasBackground('blank'),
      },
      {
        id: 'cmd-canvas-dots',
        title: 'Paper: Dot Grid',
        category: 'E-Ink',
        keywords: 'background surface dots matrix bullet journal',
        run: () => setCanvasBackground('dots'),
      },
      {
        id: 'cmd-canvas-ruled',
        title: 'Paper: Ruled Notebook',
        category: 'E-Ink',
        keywords: 'background surface lines ruled notebook',
        run: () => setCanvasBackground('ruled'),
      },
      {
        id: 'cmd-canvas-grid',
        title: 'Paper: Graph Grid',
        category: 'E-Ink',
        keywords: 'background surface graph squares grid engineering',
        run: () => setCanvasBackground('grid'),
      },
      {
        id: 'cmd-eink-refresh',
        title: 'E-Ink: Full Screen Refresh (Clear Ghosting)',
        category: 'E-Ink',
        keywords: 'flash refresh clear ghosting waveform',
        run: () => useMindStore.getState().triggerEInkRefresh('manual'),
      },
      {
        id: 'cmd-eink-settings',
        title: 'E-Ink: Open Aa Display Settings',
        category: 'E-Ink',
        keywords: 'paper grain ghosting red ink typeface aa',
        run: () => useMindStore.getState().setEInkSettingsOpen(true),
      },
      {
        id: 'cmd-mode-draw',
        title: 'Draw: Switch to Freehand Ink Mode',
        category: 'Drawing',
        shortcut: 'D',
        keywords: 'pen sketch draw paper ink',
        run: () => useMindStore.getState().setCanvasMode('draw'),
      },
      {
        id: 'cmd-mode-map',
        title: 'Draw: Return to Mind Map Mode',
        category: 'Drawing',
        shortcut: 'V',
        keywords: 'select pointer map mode',
        run: () => useMindStore.getState().setCanvasMode('map'),
      },
      {
        id: 'cmd-tool-fountain',
        title: 'Draw Tool: Fountain Pen',
        category: 'Drawing',
        shortcut: 'P',
        run: () => useMindStore.getState().setDrawingTool('fountain'),
      },
      {
        id: 'cmd-tool-fineliner',
        title: 'Draw Tool: Fineliner',
        category: 'Drawing',
        shortcut: 'N',
        run: () => useMindStore.getState().setDrawingTool('fineliner'),
      },
      {
        id: 'cmd-tool-pencil',
        title: 'Draw Tool: Graphite Pencil',
        category: 'Drawing',
        shortcut: 'C',
        run: () => useMindStore.getState().setDrawingTool('pencil'),
      },
      {
        id: 'cmd-tool-highlighter',
        title: 'Draw Tool: Highlighter Wash',
        category: 'Drawing',
        shortcut: 'H',
        run: () => useMindStore.getState().setDrawingTool('highlighter'),
      },
      {
        id: 'cmd-tool-arrow',
        title: 'Draw Tool: Arrow Shape',
        category: 'Drawing',
        shortcut: 'L',
        run: () => useMindStore.getState().setDrawingTool('arrow'),
      },
      {
        id: 'cmd-tool-lasso',
        title: 'Draw Tool: Ink Lasso Select',
        category: 'Drawing',
        shortcut: 'S',
        run: () => useMindStore.getState().setDrawingTool('lasso'),
      },
      {
        id: 'cmd-tool-eraser',
        title: 'Draw Tool: Stroke Eraser',
        category: 'Drawing',
        shortcut: 'E',
        run: () => useMindStore.getState().setDrawingTool('eraser'),
      },
      {
        id: 'cmd-clear-ink',
        title: 'Draw: Clear All Ink Strokes',
        category: 'Drawing',
        run: () => useMindStore.getState().clearStrokes(),
      },
      ...allThemes.map((t) => ({
        id: `cmd-theme-${t.id}`,
        title: `Theme: ${t.name}`,
        category: 'Theme',
        keywords: `${t.mode} theme paper eink`,
        run: () => setTheme(t.id),
      })),
      {
        id: 'cmd-quick-entry',
        title: 'Open Quick Entry Outline',
        category: 'View',
        shortcut: '⌘⇧E',
        run: () => setQuickEntryOpen(true),
      },
      {
        id: 'cmd-focus',
        title: 'Toggle Focus Mode',
        category: 'View',
        shortcut: '⌘⇧F',
        run: () => toggleFocusMode(),
      },
      {
        id: 'cmd-sidebar',
        title: 'Toggle Outline Sidebar',
        category: 'View',
        shortcut: '⌘⇧1',
        run: () => toggleLeftSidebar(),
      },
      {
        id: 'cmd-inspector',
        title: 'Toggle Inspector Panel',
        category: 'View',
        shortcut: '⌘⇧2',
        run: () => toggleRightInspector(),
      },
      {
        id: 'cmd-minimap',
        title: 'Toggle Minimap',
        category: 'View',
        run: () => toggleMinimap(),
      },
      {
        id: 'cmd-fit',
        title: 'Fit Map to Screen',
        category: 'View',
        shortcut: '⌘0',
        run: () => window.dispatchEvent(new Event('mindflow:fit-to-screen')),
      },
      {
        id: 'cmd-find',
        title: 'Find in Map',
        category: 'View',
        shortcut: '⌘F',
        run: () => setSearchOpen(true),
      },
      {
        id: 'cmd-shortcuts',
        title: 'Keyboard Shortcuts Reference',
        category: 'View',
        shortcut: '?',
        run: () => setShortcutsOpen(true),
      },
      {
        id: 'cmd-new',
        title: 'File: New Mind Map',
        category: 'File',
        shortcut: '⌘N',
        run: () => newDocument(),
      },
      {
        id: 'cmd-open',
        title: 'File: Open Map...',
        category: 'File',
        shortcut: '⌘O',
        run: () => void openMapAction(),
      },
      {
        id: 'cmd-import',
        title: 'File: Import (.mindnode, OPML, Markdown)...',
        category: 'File',
        run: () => void importMapAction(),
      },
      {
        id: 'cmd-save',
        title: 'File: Save Map',
        category: 'File',
        shortcut: '⌘S',
        run: () => void saveMapAction(false),
      },
      {
        id: 'cmd-export-md',
        title: 'Export: Markdown (.md)',
        category: 'File',
        run: () => void exportMapAction('markdown'),
      },
      {
        id: 'cmd-export-opml',
        title: 'Export: OPML (.opml)',
        category: 'File',
        run: () => void exportMapAction('opml'),
      },
      {
        id: 'cmd-export-svg',
        title: 'Export: SVG Vector (.svg)',
        category: 'File',
        run: () => void exportMapAction('svg'),
      },
      {
        id: 'cmd-export-png',
        title: 'Export: PNG 2× Image (.png)',
        category: 'File',
        run: () => void exportMapAction('png'),
      },
      {
        id: 'cmd-export-pdf',
        title: 'Export: PDF Document (.pdf)',
        category: 'File',
        run: () => void exportMapAction('pdf'),
      },
      ...pluginSnap.exporters.map((exp) => ({
        id: `cmd-plugin-exp-${exp.id}`,
        title: `Export: ${exp.label}`,
        category: 'Plugins',
        run: () => void exportMapAction(exp.id),
      })),
      ...pluginSnap.commands.map((pc) => ({
        id: `cmd-plugin-${pc.pluginId}-${pc.id}`,
        title: pc.title,
        category: pc.category ?? 'Plugins',
        shortcut: pc.shortcut,
        keywords: pc.keywords?.join(' '),
        run: () => void pc.run(pluginRegistry.getContext()),
      })),
      ...FONT_PRESETS.map((fp) => ({
        id: `cmd-font-${fp.id}`,
        title: `Typography: ${fp.name}`,
        category: 'Style',
        keywords: `font typography ${fp.subtitle}`,
        run: () => setFontPreset(fp.id),
      })),
      {
        id: 'cmd-skin-cards',
        title: 'Style Skin: Cards',
        category: 'Style',
        keywords: 'skin appearance cards',
        run: () => setMapSkin('cards'),
      },
      {
        id: 'cmd-skin-underline',
        title: 'Style Skin: Underline',
        category: 'Style',
        keywords: 'skin appearance underline minimal',
        run: () => setMapSkin('underline'),
      },
      {
        id: 'cmd-skin-pills',
        title: 'Style Skin: Soft Tinted Pills',
        category: 'Style',
        keywords: 'skin appearance pills tinted',
        run: () => setMapSkin('tinted-pills'),
      },
      {
        id: 'cmd-skin-wireframe',
        title: 'Style Skin: Wireframe',
        category: 'Style',
        keywords: 'skin appearance wireframe outline',
        run: () => setMapSkin('wireframe'),
      },
      {
        id: 'cmd-density-compact',
        title: 'Spacing Density: Compact',
        category: 'Layout',
        run: () => setDensity('compact'),
      },
      {
        id: 'cmd-density-balanced',
        title: 'Spacing Density: Balanced',
        category: 'Layout',
        run: () => setDensity('balanced'),
      },
      {
        id: 'cmd-density-airy',
        title: 'Spacing Density: Airy',
        category: 'Layout',
        run: () => setDensity('airy'),
      },
      {
        id: 'cmd-motion-snappy',
        title: 'Motion: Snappy',
        category: 'Feel',
        run: () => setMotionMode('snappy'),
      },
      {
        id: 'cmd-motion-expressive',
        title: 'Motion: Expressive',
        category: 'Feel',
        run: () => setMotionMode('expressive'),
      },
      {
        id: 'cmd-motion-reduced',
        title: 'Motion: Reduced',
        category: 'Feel',
        run: () => setMotionMode('reduced'),
      },
      {
        id: 'cmd-motion-sounds',
        title: soundEnabled ? 'Sound: Disable UI Sounds' : 'Sound: Enable UI Sounds',
        category: 'Feel',
        keywords: 'audio micro sounds',
        run: () => setSoundEnabled(!soundEnabled),
      },
      {
        id: 'cmd-task-check-circle',
        title: 'Tasks: Checkbox Circle',
        category: 'Tasks',
        run: () => updateTaskOptions({ checkboxStyle: 'circle' }),
      },
      {
        id: 'cmd-task-check-square',
        title: 'Tasks: Checkbox Square',
        category: 'Tasks',
        run: () => updateTaskOptions({ checkboxStyle: 'square' }),
      },
      {
        id: 'cmd-task-check-diamond',
        title: 'Tasks: Checkbox Diamond',
        category: 'Tasks',
        run: () => updateTaskOptions({ checkboxStyle: 'diamond' }),
      },
      {
        id: 'cmd-task-check-radial',
        title: 'Tasks: Checkbox Radial Fill',
        category: 'Tasks',
        run: () => updateTaskOptions({ checkboxStyle: 'radial' }),
      },
      {
        id: 'cmd-task-mode-simple',
        title: 'Tasks: Simple Workflow (Todo / Done)',
        category: 'Tasks',
        run: () => updateTaskOptions({ taskMode: 'simple' }),
      },
      {
        id: 'cmd-task-mode-workflow',
        title: 'Tasks: 4-State Workflow (Todo / In Progress / Done / Cancelled)',
        category: 'Tasks',
        run: () => updateTaskOptions({ taskMode: 'workflow' }),
      },
      {
        id: 'cmd-task-progress-ring',
        title: 'Tasks: Progress Ring',
        category: 'Tasks',
        run: () => updateTaskOptions({ progressStyle: 'ring' }),
      },
      {
        id: 'cmd-task-progress-pie',
        title: 'Tasks: Progress Pie',
        category: 'Tasks',
        run: () => updateTaskOptions({ progressStyle: 'pie' }),
      },
      {
        id: 'cmd-task-progress-pill',
        title: 'Tasks: Progress Fraction Pill',
        category: 'Tasks',
        run: () => updateTaskOptions({ progressStyle: 'pill' }),
      },
      {
        id: 'cmd-task-progress-bar',
        title: 'Tasks: Progress Bottom Bar',
        category: 'Tasks',
        run: () => updateTaskOptions({ progressStyle: 'bar' }),
      },
      {
        id: 'cmd-check-updates',
        title: 'App: Check for Updates',
        category: 'App',
        keywords: 'update upgrade git version release self-update',
        run: () => setUpdateModalOpen(true),
      },
      ...(bridge
        ? [
            {
              id: 'cmd-reload-plugins',
              title: 'Plugins: Reload Disk Plugins',
              category: 'Plugins',
              run: async () => {
                const count = await reloadDiskPluginsFromDesktop();
                pushToast(`Reloaded ${count} disk plugin(s)`, 'success');
              },
            },
          ]
        : []),
      ...Object.values(doc.nodes).map((n) => ({
        id: `jump-${n.id}`,
        title: `Jump to: ${n.title}`,
        category: 'Nodes',
        run: () => {
          selectNodes([n.id]);
          window.dispatchEvent(
            new CustomEvent('mindflow:pan-to-node', { detail: { nodeId: n.id } }),
          );
        },
      })),
    ];

    return base;
  }, [
    doc.nodes,
    doc.roots,
    doc.smartLayout,
    selectedNodeIds,
    pluginSnap,
    addChild,
    addSibling,
    toggleNodeTask,
    toggleNodeFold,
    startConnecting,
    duplicateSelected,
    reorganizeLayout,
    setLayout,
    setSmartLayout,
    setBranchStyle,
    setCanvasBackground,
    setTheme,
    setFontPreset,
    setMapSkin,
    setDensity,
    updateTaskOptions,
    setMotionMode,
    soundEnabled,
    setSoundEnabled,
    setUpdateModalOpen,
    toggleFocusMode,
    toggleLeftSidebar,
    toggleRightInspector,
    toggleMinimap,
    setSearchOpen,
    setQuickEntryOpen,
    setShortcutsOpen,
    newDocument,
    selectNodes,
    pushToast,
  ]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items.slice(0, 32);
    const terms = q.split(/\s+/).filter(Boolean);
    return items
      .filter((item) => {
        const hay = `${item.title} ${item.category} ${item.keywords ?? ''}`.toLowerCase();
        return terms.every((t) => hay.includes(t));
      })
      .slice(0, 32);
  }, [items, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  if (!open) return null;

  const safeActiveIndex = activeIndex < filtered.length ? activeIndex : 0;

  const execute = (item: PaletteItem) => {
    setOpen(false);
    item.run();
  };

  return (
    <div
      className="mf-modal-backdrop"
      data-testid="command-palette-backdrop"
      onMouseDown={() => setOpen(false)}
    >
      <div
        className="mf-modal-card"
        data-testid="command-palette"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            padding: '12px 14px',
            borderBottom: '1px solid var(--border-subtle)',
          }}
        >
          <Search size={15} style={{ color: 'var(--text-muted)' }} />
          <input
            ref={inputRef}
            data-testid="command-palette-input"
            placeholder="Type a command, theme, layout, or node..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === 'Escape') {
                setOpen(false);
              } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActiveIndex((i) => Math.min(filtered.length - 1, i + 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActiveIndex((i) => Math.max(0, i - 1));
              } else if (e.key === 'Enter' && filtered[safeActiveIndex]) {
                e.preventDefault();
                execute(filtered[safeActiveIndex]);
              }
            }}
            style={{
              flex: 1,
              background: 'transparent',
              border: 'none',
              outline: 'none',
              fontSize: 14,
              color: 'var(--text-primary)',
            }}
          />
          <kbd className="kbd">Esc</kbd>
        </div>

        <div style={{ overflowY: 'auto', maxHeight: 400, padding: 6 }}>
          {filtered.length === 0 ? (
            <div style={{ padding: 24, textAlign: 'center', color: 'var(--text-muted)' }}>
              No matching commands or nodes.
            </div>
          ) : (
            filtered.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                data-testid={`palette-item-${item.id}`}
                className={`mf-menu-item ${idx === safeActiveIndex ? 'is-active' : ''}`}
                onMouseEnter={() => setActiveIndex(idx)}
                onClick={() => execute(item)}
                style={{ padding: '8px 10px' }}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0 }}>
                  <Command size={13} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 600,
                      color: 'var(--text-muted)',
                      minWidth: 56,
                      textAlign: 'left',
                    }}
                  >
                    {item.category}
                  </span>
                  <span
                    style={{
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {item.title}
                  </span>
                </span>
                {item.shortcut && <kbd className="kbd">{item.shortcut}</kbd>}
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
