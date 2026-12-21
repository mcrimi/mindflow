import { useSyncExternalStore } from 'react';
import { PluginSnapshot, pluginRegistry } from '../plugins/registry';

export function usePluginSnapshot(): PluginSnapshot {
  return useSyncExternalStore(pluginRegistry.subscribe, pluginRegistry.getSnapshot);
}
