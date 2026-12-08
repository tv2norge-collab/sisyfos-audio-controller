import {
    FaderLinkPluginContext,
    FaderLinkPluginDefinition,
    FaderLinkState,
    MixerFaderLinkPlugin,
} from '../FaderLinkPlugin'
import { MixerPluginConfig } from '../../../../../shared/src/inputSelectorPlugins/InputSelectorPluginConfig'
import {
    SidebandFaderLinkChannelMapping,
    SidebandFaderLinkPluginOptions,
    defaultSidebandFaderLinkPluginOptions,
} from '../../../../../shared/src/faderLinkPlugins/sideband/SidebandFaderLinkPluginOptions'
import {
    SidebandClient,
    SidebandClientOptions,
    acquireSidebandClient,
} from '../../sideband/SidebandClient'
import { sendPairVuLevels } from '../vmix'

const PLUGIN_ID = 'sideband-link'
// vMix's pass-through channel matrix preset, as Sisyfos's vMix fader link plugin requires it.
const MATRIX_PRESET_LR = 'LR'

/**
 * Links a pair of faders whose vMix inputs Sideband plays a contributor's program to: linked, the
 * pair plays it as stereo (both channels on the first input, the second silent); unlinked, as dual
 * mono (a channel on each). Sideband plays each input what it should, so unlike the vMix fader
 * link plugin this sends vMix no channel matrix changes; a reset puts the pair's inputs back to
 * pass-through, as Sideband needs them.
 */
export class SidebandFaderLinkPlugin implements MixerFaderLinkPlugin {
    private readonly options: SidebandFaderLinkPluginOptions
    private readonly client: SidebandClient

    constructor(
        config: MixerPluginConfig,
        private readonly context: FaderLinkPluginContext,
        clientOptions?: SidebandClientOptions
    ) {
        this.options = {
            ...defaultSidebandFaderLinkPluginOptions,
            ...(config.options as Partial<SidebandFaderLinkPluginOptions>),
        }
        this.client = acquireSidebandClient(this.options.url, clientOptions)
        // Sisyfos is the source: what it has linked now goes to Sideband.
        for (const mapping of this.primaries()) {
            const linked =
                context.isLinked?.(mapping.channelIndex) ??
                mapping.isLinked ??
                false
            this.client.setStereo(mapping.contributor!, linked)
        }
    }

    onFaderLink(primaryFaderIndex: number, linkOn: boolean): void {
        const input = this.context.resolveInputNumber(primaryFaderIndex)
        if (input === undefined) return
        const mapping = this.primaries().find(
            (m) => m.channelIndex === input - 1
        )
        if (mapping) this.client.setStereo(mapping.contributor!, linkOn)
    }

    sendVuLevels(
        faderIndex: number,
        levelL: number,
        levelR: number,
        fader: FaderLinkState
    ): void {
        // Linked, the primary input plays both channels and the secondary nothing; unlinked, each
        // plays one channel, on both its sides.
        sendPairVuLevels(faderIndex, levelL, levelR, fader)
    }

    reset(): void {
        // vMix passes Sideband's channels through as they are: an earlier vMix fader link plugin
        // may have left a matrix preset or a channel volume down.
        for (const mapping of this.primaries()) {
            for (const input of [
                mapping.channelIndex + 1,
                mapping.channelIndex + 2,
            ]) {
                this.context.sendCommand(
                    'AudioChannelMatrixApplyPreset',
                    input,
                    MATRIX_PRESET_LR
                )
                this.context.sendCommand(
                    'SetVolumeChannelMixer',
                    input,
                    '1,100'
                )
                this.context.sendCommand(
                    'SetVolumeChannelMixer',
                    input,
                    '2,100'
                )
            }
        }
        // As the vMix plugin: the configured capabilities and links (each link reaches onFaderLink).
        this.context.clearAllLinkCapabilities()
        for (const mapping of this.options.channelMappings) {
            if (mapping.isLinkablePrimary) {
                this.context.setLinkableCapability(mapping.channelIndex, true)
            }
        }
        for (const mapping of this.options.channelMappings) {
            if (mapping.isLinked) {
                this.context.setLinked(mapping.channelIndex, true)
            }
        }
    }

    private primaries(): SidebandFaderLinkChannelMapping[] {
        return this.options.channelMappings.filter(
            (m) => m.isLinkablePrimary && m.contributor !== undefined
        )
    }
}

export const sidebandFaderLinkPluginDefinition: FaderLinkPluginDefinition = {
    manifest: {
        pluginId: PLUGIN_ID,
        label: 'Sideband',
        supportedMixers: ['vMix'],
    },
    factory: (config, context) => new SidebandFaderLinkPlugin(config, context),
}
