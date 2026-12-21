import React, { useEffect, useState } from 'react';
import { useMindStore } from '../../store/useMindStore';
import { ConnectionInspector } from './ConnectionInspector';
import { DocumentInspector } from './DocumentInspector';
import { NodeInspector } from './NodeInspector';

export const InspectorPanel: React.FC = () => {
  const [tab, setTab] = useState<'selection' | 'document'>('selection');

  const doc = useMindStore((s) => s.document);
  const selectedNodeIds = useMindStore((s) => s.selectedNodeIds);
  const selectedConnectionId = useMindStore((s) => s.selectedConnectionId);

  const selectedNodes = selectedNodeIds
    .map((id) => doc.nodes[id])
    .filter((n): n is NonNullable<typeof n> => Boolean(n));
  const selectedConnection = selectedConnectionId
    ? doc.connections[selectedConnectionId]
    : undefined;

  useEffect(() => {
    if (selectedConnection) {
      setTab('selection');
    }
  }, [selectedConnection]);

  const activeTab =
    tab === 'selection' && selectedNodes.length === 0 && !selectedConnection
      ? 'document'
      : tab;

  const selectionTabLabel = selectedConnection
    ? 'Connection'
    : selectedNodes.length > 1
      ? `${selectedNodes.length} Nodes`
      : 'Node';

  return (
    <aside className="mf-inspector" data-testid="inspector-panel">
      <div className="mf-panel-header" style={{ padding: '8px 10px' }}>
        <div className="mf-segmented" style={{ width: '100%' }}>
          <button
            type="button"
            className={`mf-segmented-btn ${activeTab === 'selection' ? 'is-active' : ''}`}
            data-testid="inspector-tab-selection"
            onClick={() => setTab('selection')}
          >
            {selectionTabLabel}
          </button>
          <button
            type="button"
            className={`mf-segmented-btn ${activeTab === 'document' ? 'is-active' : ''}`}
            data-testid="inspector-tab-document"
            onClick={() => setTab('document')}
          >
            Map & Plugins
          </button>
        </div>
      </div>

      <div className="mf-panel-scroll">
        {activeTab === 'selection' && selectedConnection ? (
          <ConnectionInspector connection={selectedConnection} />
        ) : activeTab === 'selection' && selectedNodes.length > 0 ? (
          <NodeInspector doc={doc} nodes={selectedNodes} />
        ) : (
          <DocumentInspector />
        )}
      </div>
    </aside>
  );
};
