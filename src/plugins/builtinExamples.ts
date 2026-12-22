import { getDesktopBridge } from '../io/platform';
import { getDepth, sortChildren } from '../model/graph';
import { MindDocument } from '../model/types';
import { pluginRegistry } from './registry';
import { MindFlowPlugin } from './types';

function escapeMermaidLabel(label: string): string {
  return label.replace(/"/g, "'").replace(/\r?\n/g, ' ');
}

export function exportDocumentToMermaid(doc: MindDocument): string {
  const lines: string[] = ['flowchart LR'];
  const idMap = new Map<string, string>();
  let idx = 0;

  for (const node of Object.values(doc.nodes)) {
    idx += 1;
    const safeId = `N${idx}`;
    idMap.set(node.id, safeId);
    const label = escapeMermaidLabel(node.title);
    if (node.parentId === null) {
      lines.push(`  ${safeId}(["${label}"])`);
    } else {
      lines.push(`  ${safeId}["${label}"]`);
    }
  }

  for (const node of Object.values(doc.nodes)) {
    if (!node.parentId) continue;
    const from = idMap.get(node.parentId);
    const to = idMap.get(node.id);
    if (from && to) {
      lines.push(`  ${from} --> ${to}`);
    }
  }

  for (const conn of Object.values(doc.connections)) {
    const from = idMap.get(conn.fromId);
    const to = idMap.get(conn.toId);
    if (!from || !to) continue;
    if (conn.label) {
      lines.push(`  ${from} -. "${escapeMermaidLabel(conn.label)}" .-> ${to}`);
    } else {
      lines.push(`  ${from} -.-> ${to}`);
    }
  }

  return lines.join('\n') + '\n';
}

export const mermaidAndStatsPlugin: MindFlowPlugin = {
  id: 'mermaid-and-stats',
  name: 'Mermaid & Map Statistics',
  version: '1.0.0',
  description:
    'Adds Mermaid flowchart (.mmd) export, live map statistics command, and optional word-count node badges.',
  author: 'MindFlow Built-in',
  setup(api) {
    api.registerExporter({
      id: 'mermaid-mmd',
      label: 'Mermaid Flowchart (.mmd)',
      extension: 'mmd',
      mimeType: 'text/plain;charset=utf-8',
      exportDocument: (doc) => exportDocumentToMermaid(doc),
    });

    api.registerCommand({
      id: 'show-map-stats',
      title: 'Show Map Statistics',
      category: 'Plugins',
      keywords: ['stats', 'count', 'words', 'tasks', 'metrics'],
      run: (ctx) => {
        const doc = ctx.getDocument();
        const nodes = Object.values(doc.nodes);
        const tasks = nodes.filter((n) => n.task?.enabled);
        const done = tasks.filter((n) => n.task?.completed).length;
        const maxDepth = nodes.reduce((m, n) => Math.max(m, getDepth(doc, n.id)), 0);
        const words = nodes.reduce(
          (sum, n) => sum + n.title.trim().split(/\s+/).filter(Boolean).length,
          0,
        );
        const conns = Object.keys(doc.connections).length;
        ctx.notify(
          `${nodes.length} nodes · ${words} words · depth ${maxDepth} · ${done}/${tasks.length} tasks · ${conns} connections`,
          'info',
        );
      },
    });

    api.registerCommand({
      id: 'toggle-word-badges',
      title: 'Toggle Node Word Count Badges',
      category: 'Plugins',
      keywords: ['words', 'badge', 'decorator'],
      run: (ctx) => {
        ctx.mutateDocument((doc) => {
          const current = Boolean(doc.metadata?.showWordBadges);
          return {
            ...doc,
            metadata: { ...doc.metadata, showWordBadges: !current },
          };
        });
      },
    });

    api.registerNodeDecorator({
      id: 'word-count-badge',
      renderBadge: (node, doc) => {
        if (!doc.metadata?.showWordBadges) return null;
        const words = node.title.trim().split(/\s+/).filter(Boolean).length;
        return {
          text: `${words}w`,
          color: '#94A3B8',
          background: 'rgba(148, 163, 184, 0.12)',
          tooltip: `${words} word${words === 1 ? '' : 's'}`,
        };
      },
    });
  },
};

export const priorityWorkflowPlugin: MindFlowPlugin = {
  id: 'priority-workflow',
  name: 'Priority Workflow & Midnight Carbon',
  version: '1.0.0',
  description:
    'Adds P0/P1/P2 priority badges, Sort Children command (Alt+Shift+S), and the Midnight Carbon theme.',
  author: 'MindFlow Built-in',
  setup(api) {
    const setPriority = (priority: 'P0' | 'P1' | 'P2' | null) => {
      return (nodeIds: string[], ctx: ReturnType<typeof api.getContext>) => {
        ctx.mutateDocument((doc) => {
          const nextNodes = { ...doc.nodes };
          for (const id of nodeIds) {
            const node = nextNodes[id];
            if (!node) continue;
            const nextMeta = { ...(node.metadata ?? {}) };
            if (priority === null) {
              delete nextMeta.priority;
            } else {
              nextMeta.priority = priority;
            }
            nextNodes[id] = { ...node, metadata: nextMeta };
          }
          return { ...doc, nodes: nextNodes, updatedAt: new Date().toISOString() };
        });
      };
    };

    api.registerNodeAction({
      id: 'priority-p0',
      label: 'Set Priority P0 (Urgent)',
      run: setPriority('P0'),
    });
    api.registerNodeAction({
      id: 'priority-p1',
      label: 'Set Priority P1 (High)',
      run: setPriority('P1'),
    });
    api.registerNodeAction({
      id: 'priority-p2',
      label: 'Set Priority P2 (Normal)',
      run: setPriority('P2'),
    });
    api.registerNodeAction({
      id: 'priority-clear',
      label: 'Clear Priority',
      when: (node) => Boolean(node.metadata?.priority),
      run: setPriority(null),
    });

    api.registerNodeDecorator({
      id: 'priority-badge',
      renderBadge: (node) => {
        const p = node.metadata?.priority;
        if (p === 'P0') {
          return {
            text: 'P0',
            color: '#FCA5A5',
            background: 'rgba(239, 68, 68, 0.18)',
            tooltip: 'Urgent Priority',
          };
        }
        if (p === 'P1') {
          return {
            text: 'P1',
            color: '#FCD34D',
            background: 'rgba(245, 158, 11, 0.18)',
            tooltip: 'High Priority',
          };
        }
        if (p === 'P2') {
          return {
            text: 'P2',
            color: '#93C5FD',
            background: 'rgba(59, 130, 246, 0.18)',
            tooltip: 'Normal Priority',
          };
        }
        return null;
      },
    });

    const sortSelectedChildren = (ctx: ReturnType<typeof api.getContext>) => {
      const selected = ctx.getSelectedNodeIds();
      const doc = ctx.getDocument();
      const targetId = selected[0] ?? doc.roots[0];
      if (!targetId) return;
      ctx.mutateDocument((d) => sortChildren(d, targetId));
      ctx.notify('Sorted child nodes alphabetically', 'success');
    };

    api.registerCommand({
      id: 'sort-children-alpha',
      title: 'Sort Children Alphabetically',
      category: 'Node',
      shortcut: '⌥⇧S',
      keywords: ['sort', 'order', 'alphabetical'],
      run: sortSelectedChildren,
    });

    api.registerKeybinding({
      id: 'sort-children-key',
      keys: 'Alt+Shift+S',
      description: 'Sort selected node children alphabetically',
      run: sortSelectedChildren,
    });

    api.registerTheme({
      id: 'sepia-folio',
      name: 'Sepia Folio',
      mode: 'light',
      canvasBg: '#F0EBE0',
      surfaceBg: '#F0EBE0',
      surfaceElevated: '#E6DFD0',
      borderSubtle: '#C8BFA9',
      borderStrong: '#282118',
      textPrimary: '#282118',
      textSecondary: '#635849',
      textMuted: '#827664',
      accent: '#282118',
      editorialAccent: '#A32924',
      flashColor: '#2E261C',
      rootFill: '#282118',
      rootText: '#F0EBE0',
      rootBorder: '#282118',
      nodeFill: '#F0EBE0',
      nodeText: '#282118',
      nodeBorder: '#282118',
      branchPalette: [
        '#282118',
        '#4A3F32',
        '#282118',
        '#635849',
        '#3B3227',
        '#574C3E',
        '#282118',
        '#726656',
      ],
      connectionColor: '#635849',
    });
  },
};

let builtinsInitialized = false;

export function registerBuiltinPlugins(): void {
  if (builtinsInitialized) return;
  builtinsInitialized = true;
  pluginRegistry.register(mermaidAndStatsPlugin, { source: 'builtin', enabled: true });
  pluginRegistry.register(priorityWorkflowPlugin, { source: 'builtin', enabled: true });
}

export async function reloadDiskPluginsFromDesktop(): Promise<number> {
  const bridge = getDesktopBridge();
  if (!bridge) return 0;
  pluginRegistry.unloadDiskPlugins();
  const payloads = await bridge.loadDiskPlugins();
  let loadedCount = 0;
  for (const payload of payloads) {
    if (payload.error) {
      pluginRegistry.loadCodePlugin(`throw new Error(${JSON.stringify(payload.error)});`, {
        filePath: payload.filePath,
        fallbackId: payload.id,
      });
    } else {
      const res = pluginRegistry.loadCodePlugin(payload.code, {
        filePath: payload.filePath,
        fallbackId: payload.id,
      });
      if (res.ok) loadedCount += 1;
    }
  }
  return loadedCount;
}
