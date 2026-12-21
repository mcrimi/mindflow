import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createEmptyDocument } from '../../src/model/defaults';
import { PluginRegistry } from '../../src/plugins/registry';
import { MindFlowPlugin } from '../../src/plugins/types';

describe('plugins/PluginRegistry', () => {
  let registry: PluginRegistry;

  beforeEach(() => {
    registry = new PluginRegistry();
    let doc = createEmptyDocument('Plugin Doc');
    registry.setContextProvider(() => ({
      getDocument: () => doc,
      getSelectedNodeIds: () => [doc.roots[0]],
      mutateDocument: (fn) => {
        doc = fn(doc);
      },
      addChild: () => 'new_id',
      updateNode: () => {},
      selectNodes: () => {},
      setTheme: () => {},
      setLayout: () => {},
      notify: () => {},
    }));
  });

  it('registers commands, node actions, exporters, themes, decorators, keybindings and cleans up on disable', () => {
    const onChangeSpy = vi.fn();

    const plugin: MindFlowPlugin = {
      id: 'test-plugin',
      name: 'Test Plugin',
      version: '1.0.0',
      setup(api) {
        api.registerCommand({
          id: 'cmd1',
          title: 'Run Cmd 1',
          run: () => {},
        });
        api.registerNodeAction({
          id: 'act1',
          label: 'Node Action 1',
          run: () => {},
        });
        api.registerExporter({
          id: 'exp1',
          label: 'Text Export',
          extension: 'txt',
          exportDocument: (d) => d.title,
        });
        api.registerTheme({
          id: 'custom-dark',
          name: 'Custom Dark',
          mode: 'dark',
          canvasBg: '#101010',
          surfaceBg: '#151515',
          surfaceElevated: '#1a1a1a',
          borderSubtle: '#222',
          borderStrong: '#333',
          textPrimary: '#fff',
          textSecondary: '#ccc',
          textMuted: '#888',
          accent: '#38BDF8',
          rootFill: '#181818',
          rootText: '#fff',
          rootBorder: '#38BDF8',
          nodeFill: '#161616',
          nodeText: '#eee',
          nodeBorder: '#282828',
          branchPalette: ['#38BDF8'],
          connectionColor: '#888',
        });
        api.registerKeybinding({
          id: 'kb1',
          keys: 'Alt+Shift+P',
          run: () => {},
        });
        api.registerNodeDecorator({
          id: 'dec1',
          renderBadge: () => ({ text: 'TAG' }),
        });
        api.on('document:change', onChangeSpy);
      },
    };

    registry.register(plugin);
    let snap = registry.getSnapshot();
    expect(snap.commands).toHaveLength(1);
    expect(snap.nodeActions).toHaveLength(1);
    expect(snap.exporters).toHaveLength(1);
    expect(snap.themes).toHaveLength(1);
    expect(snap.keybindings).toHaveLength(1);
    expect(snap.decorators).toHaveLength(1);

    registry.emit('document:change', createEmptyDocument());
    expect(onChangeSpy).toHaveBeenCalledTimes(1);

    // Disable tears down everything cleanly
    registry.disable('test-plugin');
    snap = registry.getSnapshot();
    expect(snap.commands).toHaveLength(0);
    expect(snap.nodeActions).toHaveLength(0);
    expect(snap.exporters).toHaveLength(0);
    expect(snap.themes).toHaveLength(0);
    expect(snap.keybindings).toHaveLength(0);
    expect(snap.decorators).toHaveLength(0);

    // Re-enable restores everything
    registry.enable('test-plugin');
    expect(registry.getSnapshot().commands).toHaveLength(1);
  });

  it('loads transpiled CJS code plugins and isolates runtime errors', () => {
    const validCode = `
      module.exports = {
        id: 'disk-test',
        name: 'Disk Test Plugin',
        version: '1.0.0',
        setup(api) {
          api.registerCommand({ id: 'hello', title: 'Hello Disk', run: () => {} });
        }
      };
    `;
    const res = registry.loadCodePlugin(validCode, { filePath: '/tmp/disk.js' });
    expect(res.ok).toBe(true);
    expect(registry.getSnapshot().commands.map((c) => c.title)).toContain('Hello Disk');

    // Broken plugin does not crash registry
    const brokenRes = registry.loadCodePlugin(
      `module.exports = { id: 'broken', name: 'Broken', version: '1.0', setup() { throw new Error('boom'); } };`,
      { filePath: '/tmp/broken.js' },
    );
    expect(brokenRes.ok).toBe(false);
    expect(brokenRes.error).toContain('boom');
    expect(registry.getSnapshot().plugins.find((p) => p.id === 'broken')?.enabled).toBe(false);
  });
});
