import type { MindFlowPlugin } from '../../src/plugins/types';

/**
 * Example MindFlow Disk Plugin (TypeScript)
 * Copy this file into your MindFlow plugins folder to customize or extend it.
 */
const mermaidAndStatsExample: MindFlowPlugin = {
  id: 'example-mermaid-outline',
  name: 'Mermaid & Outline Summary (Disk Example)',
  version: '1.0.0',
  description: 'Adds a command that inserts an executive summary child node under the selected node.',
  author: 'You',
  setup(api) {
    api.registerCommand({
      id: 'insert-summary-branch',
      title: 'Insert Executive Summary Child',
      category: 'Plugins',
      run(ctx) {
        const doc = ctx.getDocument();
        const target = ctx.getSelectedNodeIds()[0] ?? doc.roots[0];
        if (!target) return;
        const count = Object.keys(doc.nodes).length;
        ctx.addChild(target, {
          title: `Summary (${count} total nodes)`,
          task: { enabled: true, completed: false },
        });
        ctx.notify('Inserted Executive Summary node', 'success');
      },
    });
  },
};

export default mermaidAndStatsExample;
