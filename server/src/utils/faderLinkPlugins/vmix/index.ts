import { sendVuLevel } from '../../vuServer'
import { VuType } from '../../../../../shared/src/utils/vu-server-types'
import {
    FaderLinkPluginDefinition,
    FaderLinkPluginContext,
    FaderLinkState,
    MixerFaderLinkPlugin,
} from '../FaderLinkPlugin'
import { MixerPluginConfig } from '../../../../../shared/src/inputSelectorPlugins/InputSelectorPluginConfig'
import {
    VMixFaderLinkChannelMapping,
    VMixFaderLinkPluginOptions,
    defaultVMixFaderLinkPluginOptions,
} from '../../../../../shared/src/faderLinkPlugins/vmix/VMixFaderLinkPluginOptions'

const PLUGIN_ID = 'vmix'
const SET_VOLUME_CHANNEL_MIXER = 'SetVolumeChannelMixer'
const AUDIO_CHANNEL_MATRIX_APPLY_PRESET = 'AudioChannelMatrixApplyPreset'
const MATRIX_PRESET_1L = '1L'
const MATRIX_PRESET_LR = 'LR'

function normalizeMappings(
    options: VMixFaderLinkPluginOptions
): VMixFaderLinkChannelMapping[] {
    return options.channelMappings.filter((m) => typeof m.channelIndex === 'number')
}

class VMixFaderLinkPlugin implements MixerFaderLinkPlugin {
    private readonly mappings: VMixFaderLinkChannelMapping[]
    private readonly sendCommand: FaderLinkPluginContext['sendCommand']
    private readonly resolveInputNumber: FaderLinkPluginContext['resolveInputNumber']
    private readonly setLinkableCapability: FaderLinkPluginContext['setLinkableCapability']
    private readonly setLinked: FaderLinkPluginContext['setLinked']
    private readonly clearAllLinkCapabilities: FaderLinkPluginContext['clearAllLinkCapabilities']

    constructor(config: MixerPluginConfig, context: FaderLinkPluginContext) {
        const options: VMixFaderLinkPluginOptions = {
            ...defaultVMixFaderLinkPluginOptions,
            ...(config.options as Partial<VMixFaderLinkPluginOptions>),
        }
        this.mappings = normalizeMappings(options)
        this.sendCommand = context.sendCommand
        this.resolveInputNumber = context.resolveInputNumber
        this.setLinkableCapability = context.setLinkableCapability
        this.setLinked = context.setLinked
        this.clearAllLinkCapabilities = context.clearAllLinkCapabilities
    }

    onFaderLink(primaryFaderIndex: number, linkOn: boolean): void {
        const primaryInput = this.resolveInputNumber(primaryFaderIndex)
        const secondaryInput = this.resolveInputNumber(primaryFaderIndex + 1)

        if (linkOn) {
            if (primaryInput !== undefined) {
                this.sendCommand(AUDIO_CHANNEL_MATRIX_APPLY_PRESET, primaryInput, MATRIX_PRESET_1L)
                this.sendCommand(SET_VOLUME_CHANNEL_MIXER, primaryInput, '1,100')
                this.sendCommand(SET_VOLUME_CHANNEL_MIXER, primaryInput, '2,100')
            }
            if (secondaryInput !== undefined) {
                this.sendCommand(SET_VOLUME_CHANNEL_MIXER, secondaryInput, '1,0')
                this.sendCommand(SET_VOLUME_CHANNEL_MIXER, secondaryInput, '2,0')
            }
        } else {
            if (primaryInput !== undefined) {
                this.sendCommand(AUDIO_CHANNEL_MATRIX_APPLY_PRESET, primaryInput, MATRIX_PRESET_LR)
                this.sendCommand(SET_VOLUME_CHANNEL_MIXER, primaryInput, '1,100')
                this.sendCommand(SET_VOLUME_CHANNEL_MIXER, primaryInput, '2,0')
            }
            if (secondaryInput !== undefined) {
                this.sendCommand(AUDIO_CHANNEL_MATRIX_APPLY_PRESET, secondaryInput, MATRIX_PRESET_LR)
                this.sendCommand(SET_VOLUME_CHANNEL_MIXER, secondaryInput, '1,0')
                this.sendCommand(SET_VOLUME_CHANNEL_MIXER, secondaryInput, '2,100')
            }
        }
    }

    reset(): void {
        this.clearAllLinkCapabilities()
        for (const mapping of this.mappings) {
            if (mapping.isLinkablePrimary) {
                this.setLinkableCapability(mapping.channelIndex, true)
            }
        }
        for (const mapping of this.mappings) {
            if (mapping.isLinked) {
                this.setLinked(mapping.channelIndex, true)
            }
        }
    }

    sendVuLevels(faderIndex: number, levelL: number, levelR: number, fader: FaderLinkState): void {
        // Both inputs of a pair carry the same two channels. Unlinked, the
        // primary passes only channel 1 and the secondary only channel 2.
        // Linked, the primary passes both and the secondary is muted.
        sendPairVuLevels(faderIndex, levelL, levelR, fader)
    }
}

/**
 * A linkable pair's meters: linked, the primary input plays both channels, metered on the
 * primary's fader (left) and the secondary's (right), and the secondary nothing; unlinked, the
 * primary meters its first channel and the secondary its second.
 */
export function sendPairVuLevels(faderIndex: number, levelL: number, levelR: number, fader: FaderLinkState): void {
    if (fader.isLinkablePrimary) {
        sendVuLevel(faderIndex, VuType.Channel, 0, levelL)
        if (fader.isLinked) {
            sendVuLevel(faderIndex + 1, VuType.Channel, 0, levelR)
        }
    } else if (fader.isLinkableSecondary) {
        if (!fader.isLinked) {
            sendVuLevel(faderIndex, VuType.Channel, 0, levelR)
        }
    } else {
        sendVuLevel(faderIndex, VuType.Channel, 0, levelL)
        sendVuLevel(faderIndex, VuType.Channel, 1, levelR)
    }
}

export const vmixFaderLinkPluginDefinition: FaderLinkPluginDefinition = {
    manifest: {
        pluginId: PLUGIN_ID,
        label: 'vMix',
        supportedMixers: ['vMix'],
    },
    factory: (config, context) => new VMixFaderLinkPlugin(config, context),
}
