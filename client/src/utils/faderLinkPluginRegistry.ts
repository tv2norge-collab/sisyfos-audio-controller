import React from 'react'
import { MixerPluginConfig } from '../../../shared/src/inputSelectorPlugins/InputSelectorPluginConfig'
import VMixFaderLinkPluginSettings from '../components/faderLinkPlugins/vmix/VMixFaderLinkPluginSettings'
import SidebandFaderLinkPluginSettings from '../components/faderLinkPlugins/sideband/SidebandFaderLinkPluginSettings'

export interface FaderLinkPluginSettingsRendererProps {
    config: MixerPluginConfig
    mixerIndex: number
    hasUnsavedChanges: boolean
    onChange: (pluginConfig: MixerPluginConfig) => void
}

interface ClientFaderLinkPluginDefinition {
    SettingsRenderer: React.ComponentType<FaderLinkPluginSettingsRendererProps>
}

const registry: Record<string, ClientFaderLinkPluginDefinition> = {
    vmix: { SettingsRenderer: VMixFaderLinkPluginSettings },
    'sideband-link': { SettingsRenderer: SidebandFaderLinkPluginSettings },
}

export function getFaderLinkPluginSettingsRenderer(
    pluginId: string
): React.ComponentType<FaderLinkPluginSettingsRendererProps> | undefined {
    return registry[pluginId]?.SettingsRenderer
}
