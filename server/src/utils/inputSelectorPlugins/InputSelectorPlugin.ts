import { MixerPluginOptions } from '../../../../shared/src/inputSelectorPlugins/InputSelectorPluginConfig'

export type InputSelectorUpdate = {
    /** 0-based mixer channel index */
    channelIndex: number
    inputSelected: number
    timestamp?: number
}

export interface InputSelectorPluginStatus {
    connected: boolean
    reconnectAttempts: number
    lastMessageAt?: number
    lastStateSyncAt?: number
    lastErrorAt?: number
}

export interface MixerInputSelectorPlugin {
    connect(): void
    disconnect(): void
    sendSelectorChange(change: InputSelectorUpdate): void
    requestState(): void
    getStatus(): InputSelectorPluginStatus
    reset?(): void
}

export interface InputSelectorPluginContext {
    mixerIndex: number
    onExternalUpdate: (update: InputSelectorUpdate) => void
    onStatus: (status: InputSelectorPluginStatus) => void
    /** What Sisyfos has selected on a 0-based mixer channel, for a plugin whose target follows Sisyfos */
    currentSelection?: (channelIndex: number) => number | undefined
}

export type InputSelectorPluginFactory = (
    pluginOptions: MixerPluginOptions,
    context: InputSelectorPluginContext
) => MixerInputSelectorPlugin | undefined
