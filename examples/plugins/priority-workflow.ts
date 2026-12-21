import type { MindFlowPlugin } from '../../src/plugins/types';

/**
 * Example MindFlow Disk Plugin (TypeScript)
 * Demonstrates node context actions, custom badges, keybindings, and custom themes.
 */
const priorityWorkflowExample: MindFlowPlugin = {
  id: 'example-priority-stamp',
  name: 'Priority Stamp (Disk Example)',
  version: '1.0.0',
  description: 'Adds a Quick Stamp action and keyboard shortcut for tagging review nodes.',
  author: 'You',
  setup(api) {
    api.registerNodeAction({
      id: 'stamp-review-ready',
      label: 'Mark Ready for Review',
      run(nodeIds, ctx) {
        for (const id of nodeIds) {
          ctx.updateNode(id, {
            sticker: '✓',
            metadata: { reviewReady: true },
          });
        }
        ctx.notify(`Marked ${nodeIds.length} node(s) ready for review`, 'success');
      },
    });

    api.registerNodeDecorator({
      id: 'review-ready-badge',
      renderBadge(node) {
        if (!node.metadata?.reviewReady) return null;
        return {
          text: 'REVIEW',
          color: '#34D399',
          background: 'rgba(52, 211, 153, 0.16)',
        };
      },
    });
  },
};

export default priorityWorkflowExample;
