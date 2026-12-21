import { createEmptyDocument } from '../model/defaults';
import { MindDocument, ThemeDefinition } from '../model/types';
import {
  MindFlowPlugin,
  MindFlowPluginAPI,
  PluginCommand,
  PluginContext,
  PluginEventMap,
  PluginExporter,
  PluginImporter,
  PluginKeybinding,
  PluginNodeAction,
  PluginNodeDecorator,
  RegisteredPluginSummary,
} from './types';

interface StoredPluginEntry {
  plugin: MindFlowPlugin;
  source: 'builtin' | 'disk';
  filePath?: string;
  enabled: boolean;
  error?: string;
  disposers: (() => void)[];
}

export interface PluginSnapshot {
  plugins: RegisteredPluginSummary[];
  commands: (PluginCommand & { pluginId: string })[];
  nodeActions: (PluginNodeAction & { pluginId: string })[];
  exporters: (PluginExporter & { pluginId: string })[];
  importers: (PluginImporter & { pluginId: string })[];
  themes: (ThemeDefinition & { pluginId: string })[];
  keybindings: (PluginKeybinding & { pluginId: string })[];
  decorators: (PluginNodeDecorator & { pluginId: string })[];
}

const DEFAULT_NOOP_CTX: PluginContext = {
  getDocument: () => createEmptyDocument(),
  getSelectedNodeIds: () => [],
  mutateDocument: () => {},
  addChild: () => '',
  updateNode: () => {},
  selectNodes: () => {},
  setTheme: () => {},
  setLayout: () => {},
  notify: () => {},
};

export class PluginRegistry {
  private entries = new Map<string, StoredPluginEntry>();
  private commands: (PluginCommand & { pluginId: string })[] = [];
  private nodeActions: (PluginNodeAction & { pluginId: string })[] = [];
  private exporters: (PluginExporter & { pluginId: string })[] = [];
  private importers: (PluginImporter & { pluginId: string })[] = [];
  private themes: (ThemeDefinition & { pluginId: string })[] = [];
  private keybindings: (PluginKeybinding & { pluginId: string })[] = [];
  private decorators: (PluginNodeDecorator & { pluginId: string })[] = [];
  private eventListeners: {
    [K in keyof PluginEventMap]: { pluginId: string; handler: PluginEventMap[K] }[];
  } = {
    'document:change': [],
    'node:create': [],
    'node:update': [],
    'node:delete': [],
    'selection:change': [],
  };

  private contextProvider: () => PluginContext = () => DEFAULT_NOOP_CTX;
  private subscribers = new Set<() => void>();
  private cachedSnapshot: PluginSnapshot | null = null;

  setContextProvider(provider: () => PluginContext): void {
    this.contextProvider = provider;
  }

  getContext(): PluginContext {
    return this.contextProvider();
  }

  subscribe = (listener: () => void): (() => void) => {
    this.subscribers.add(listener);
    return () => {
      this.subscribers.delete(listener);
    };
  };

  getSnapshot = (): PluginSnapshot => {
    if (this.cachedSnapshot) return this.cachedSnapshot;
    const plugins: RegisteredPluginSummary[] = Array.from(this.entries.values()).map((entry) => ({
      id: entry.plugin.id,
      name: entry.plugin.name,
      version: entry.plugin.version,
      description: entry.plugin.description,
      author: entry.plugin.author,
      source: entry.source,
      filePath: entry.filePath,
      enabled: entry.enabled,
      error: entry.error,
    }));

    this.cachedSnapshot = {
      plugins,
      commands: [...this.commands],
      nodeActions: [...this.nodeActions],
      exporters: [...this.exporters],
      importers: [...this.importers],
      themes: [...this.themes],
      keybindings: [...this.keybindings],
      decorators: [...this.decorators],
    };
    return this.cachedSnapshot;
  };

  private notifySubscribers(): void {
    this.cachedSnapshot = null;
    for (const sub of this.subscribers) {
      sub();
    }
  }

  private createPluginAPI(pluginId: string, disposers: (() => void)[]): MindFlowPluginAPI {
    const track = <T extends { pluginId: string }>(
      list: T[],
      item: Omit<T, 'pluginId'>,
      idField: keyof T,
    ): (() => void) => {
      const entry = { ...item, pluginId } as T;
      const existingIdx = list.findIndex(
        (x) => x.pluginId === pluginId && x[idField] === entry[idField],
      );
      if (existingIdx !== -1) list.splice(existingIdx, 1);
      list.push(entry);
      const dispose = () => {
        const idx = list.indexOf(entry);
        if (idx !== -1) list.splice(idx, 1);
      };
      disposers.push(dispose);
      return dispose;
    };

    return {
      pluginId,
      registerCommand: (command) => {
        const dispose = track(this.commands, command, 'id');
        this.notifySubscribers();
        return dispose;
      },
      registerNodeAction: (action) => {
        const dispose = track(this.nodeActions, action, 'id');
        this.notifySubscribers();
        return dispose;
      },
      registerExporter: (exporter) => {
        const dispose = track(this.exporters, exporter, 'id');
        this.notifySubscribers();
        return dispose;
      },
      registerImporter: (importer) => {
        const dispose = track(this.importers, importer, 'id');
        this.notifySubscribers();
        return dispose;
      },
      registerTheme: (theme) => {
        const dispose = track(this.themes, theme, 'id');
        this.notifySubscribers();
        return dispose;
      },
      registerKeybinding: (binding) => {
        const dispose = track(this.keybindings, binding, 'id');
        this.notifySubscribers();
        return dispose;
      },
      registerNodeDecorator: (decorator) => {
        const dispose = track(this.decorators, decorator, 'id');
        this.notifySubscribers();
        return dispose;
      },
      on: (event, handler) => {
        const arr = this.eventListeners[event] as {
          pluginId: string;
          handler: PluginEventMap[typeof event];
        }[];
        const listenerObj = { pluginId, handler };
        arr.push(listenerObj);
        const dispose = () => {
          const idx = arr.indexOf(listenerObj);
          if (idx !== -1) arr.splice(idx, 1);
        };
        disposers.push(dispose);
        return dispose;
      },
      getContext: () => this.getContext(),
    };
  }

  private runDisposers(entry: StoredPluginEntry): void {
    while (entry.disposers.length > 0) {
      const fn = entry.disposers.pop()!;
      try {
        fn();
      } catch {
        // Isolate cleanup errors
      }
    }
    const pid = entry.plugin.id;
    this.commands = this.commands.filter((x) => x.pluginId !== pid);
    this.nodeActions = this.nodeActions.filter((x) => x.pluginId !== pid);
    this.exporters = this.exporters.filter((x) => x.pluginId !== pid);
    this.importers = this.importers.filter((x) => x.pluginId !== pid);
    this.themes = this.themes.filter((x) => x.pluginId !== pid);
    this.keybindings = this.keybindings.filter((x) => x.pluginId !== pid);
    this.decorators = this.decorators.filter((x) => x.pluginId !== pid);
    for (const key of Object.keys(this.eventListeners) as (keyof PluginEventMap)[]) {
      this.eventListeners[key] = this.eventListeners[key].filter(
        (x) => x.pluginId !== pid,
      ) as never;
    }
  }

  register(
    plugin: MindFlowPlugin,
    options: { source?: 'builtin' | 'disk'; filePath?: string; enabled?: boolean } = {},
  ): void {
    if (this.entries.has(plugin.id)) {
      this.unload(plugin.id);
    }

    const entry: StoredPluginEntry = {
      plugin,
      source: options.source ?? 'builtin',
      filePath: options.filePath,
      enabled: options.enabled ?? true,
      disposers: [],
    };

    this.entries.set(plugin.id, entry);
    if (entry.enabled) {
      this.activateEntry(entry);
    }
    this.notifySubscribers();
  }

  private activateEntry(entry: StoredPluginEntry): void {
    entry.error = undefined;
    try {
      const api = this.createPluginAPI(entry.plugin.id, entry.disposers);
      const cleanup = entry.plugin.setup(api);
      if (typeof cleanup === 'function') {
        entry.disposers.push(cleanup);
      }
      entry.enabled = true;
    } catch (err) {
      entry.error = err instanceof Error ? err.message : String(err);
      this.runDisposers(entry);
      entry.enabled = false;
    }
  }

  enable(pluginId: string): void {
    const entry = this.entries.get(pluginId);
    if (!entry || entry.enabled) return;
    this.activateEntry(entry);
    this.notifySubscribers();
  }

  disable(pluginId: string): void {
    const entry = this.entries.get(pluginId);
    if (!entry || !entry.enabled) return;
    this.runDisposers(entry);
    entry.enabled = false;
    this.notifySubscribers();
  }

  unload(pluginId: string): void {
    const entry = this.entries.get(pluginId);
    if (!entry) return;
    this.runDisposers(entry);
    this.entries.delete(pluginId);
    this.notifySubscribers();
  }

  unloadDiskPlugins(): void {
    for (const [id, entry] of Array.from(this.entries.entries())) {
      if (entry.source === 'disk') {
        this.runDisposers(entry);
        this.entries.delete(id);
      }
    }
    this.notifySubscribers();
  }

  loadCodePlugin(
    code: string,
    meta: { filePath?: string; fallbackId?: string; enabled?: boolean } = {},
  ): { ok: boolean; pluginId?: string; error?: string } {
    try {
      const moduleObj: { exports: unknown } = { exports: {} };
      const fn = new Function('exports', 'module', code);
      fn(moduleObj.exports, moduleObj);

      const exported = moduleObj.exports as
        | MindFlowPlugin
        | { default?: MindFlowPlugin; plugin?: MindFlowPlugin };
      const candidate: MindFlowPlugin | undefined =
        (exported as { default?: MindFlowPlugin })?.default ??
        (exported as { plugin?: MindFlowPlugin })?.plugin ??
        (exported as MindFlowPlugin);

      if (
        !candidate ||
        typeof candidate.id !== 'string' ||
        typeof candidate.name !== 'string' ||
        typeof candidate.setup !== 'function'
      ) {
        throw new Error(
          'Plugin must export an object with { id, name, version, setup(api) }',
        );
      }

      this.register(candidate, {
        source: 'disk',
        filePath: meta.filePath,
        enabled: meta.enabled ?? true,
      });

      const entry = this.entries.get(candidate.id);
      if (entry?.error) {
        return { ok: false, pluginId: candidate.id, error: entry.error };
      }
      return { ok: true, pluginId: candidate.id };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const errId = meta.fallbackId ?? meta.filePath ?? `broken_${Date.now()}`;
      this.entries.set(errId, {
        plugin: {
          id: errId,
          name: meta.fallbackId ?? 'Invalid Plugin',
          version: '0.0.0',
          setup: () => {},
        },
        source: 'disk',
        filePath: meta.filePath,
        enabled: false,
        error: msg,
        disposers: [],
      });
      this.notifySubscribers();
      return { ok: false, pluginId: errId, error: msg };
    }
  }

  emit<K extends keyof PluginEventMap>(
    event: K,
    ...args: Parameters<PluginEventMap[K]>
  ): void {
    const listeners = [...this.eventListeners[event]];
    for (const item of listeners) {
      try {
        (item.handler as (...a: Parameters<PluginEventMap[K]>) => void)(...args);
      } catch (err) {
        const entry = this.entries.get(item.pluginId);
        if (entry) {
          entry.error = err instanceof Error ? err.message : String(err);
          this.notifySubscribers();
        }
      }
    }
  }

  getThemes(): ThemeDefinition[] {
    return this.themes;
  }

  getDecoratorCounts(doc: MindDocument): Record<string, number> {
    if (this.decorators.length === 0) return {};
    const counts: Record<string, number> = {};
    for (const node of Object.values(doc.nodes)) {
      let c = 0;
      for (const dec of this.decorators) {
        try {
          if (dec.renderBadge(node, doc)) c += 1;
        } catch {
          // ignore isolated decorator failure
        }
      }
      if (c > 0) counts[node.id] = c;
    }
    return counts;
  }
}

export const pluginRegistry = new PluginRegistry();
