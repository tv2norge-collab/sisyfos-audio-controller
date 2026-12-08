import { MixerPluginConfig, MixerPluginManifest } from '../../../../shared/src/inputSelectorPlugins/InputSelectorPluginConfig'

export interface FaderLinkPluginConnectionContext {
    sendCommand: (fn: string, inputNumber: number, value: string | number | undefined) => void
    resolveInputNumber: (faderIndex: number) => number | undefined
}

export interface FaderLinkPluginContext extends FaderLinkPluginConnectionContext {
    setLinkableCapability: (channelIndex: number, isLinkablePrimary: boolean) => void
    setLinked: (channelIndex: number, isLinked: boolean) => void
    clearAllLinkCapabilities: () => void
    /** Whether a 0-based mixer channel's fader is linked now, for a plugin whose target follows Sisyfos */
    isLinked?: (channelIndex: number) => boolean
}

/** How a fader takes part in linking, as far as its VU meters are concerned. */
export interface FaderLinkState {
    isLinked: boolean
    isLinkablePrimary: boolean
    isLinkableSecondary: boolean
}

export interface MixerFaderLinkPlugin {
    onFaderLink(primaryFaderIndex: number, linkOn: boolean): void
    sendVuLevels(faderIndex: number, levelL: number, levelR: number, fader: FaderLinkState): void
    reset?(): void
}

export interface FaderLinkPluginDefinition {
    manifest: MixerPluginManifest
    factory: FaderLinkPluginFactory
}

export type FaderLinkPluginFactory = (
    config: MixerPluginConfig,
    context: FaderLinkPluginContext
) => MixerFaderLinkPlugin
