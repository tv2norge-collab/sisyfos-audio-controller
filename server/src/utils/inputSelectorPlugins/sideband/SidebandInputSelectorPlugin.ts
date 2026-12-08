import {
    SidebandInputSelectorChannelMapping,
    SidebandInputSelectorOptions,
} from '../../../../../shared/src/inputSelectorPlugins/sideband/SidebandInputSelectorPluginOptions'
import {
    InputSelectorPluginContext,
    InputSelectorPluginStatus,
    InputSelectorUpdate,
    MixerInputSelectorPlugin,
} from '../InputSelectorPlugin'
import {
    SidebandClient,
    SidebandClientOptions,
    acquireSidebandClient,
    releaseSidebandClient,
} from '../../sideband/SidebandClient'

/**
 * Sisyfos's input selector chooses which channel of a Sideband contributor's program input (e.g.
 * one of an external's 8 card channels) each of their program channels is: Sideband plays it to
 * vMix, and mixes it into the returns. Selector values are 1-based within the mapping's channels.
 *
 * Sisyfos is the source: on connecting it sends what it has selected, and Sideband's own changes
 * aren't read back.
 */
export class SidebandInputSelectorPlugin implements MixerInputSelectorPlugin {
    private client: SidebandClient | undefined
    private unsubscribe: (() => void) | undefined
    private readonly mappings: Map<number, SidebandInputSelectorChannelMapping>

    constructor(
        private readonly options: SidebandInputSelectorOptions,
        private readonly context: InputSelectorPluginContext,
        private readonly clientOptions?: SidebandClientOptions
    ) {
        this.mappings = new Map(
            options.channelMappings.map((m) => [m.sisyfosChannel, m])
        )
    }

    connect(): void {
        if (this.client) return
        this.client = acquireSidebandClient(
            this.options.url,
            this.clientOptions
        )
        this.unsubscribe = this.client.onStatus(() =>
            this.context.onStatus(this.getStatus())
        )
        this.requestState()
    }

    disconnect(): void {
        this.unsubscribe?.()
        this.unsubscribe = undefined
        if (this.client) releaseSidebandClient(this.client)
        this.client = undefined
    }

    sendSelectorChange(change: InputSelectorUpdate): void {
        const mapping = this.mappings.get(change.channelIndex)
        if (!mapping || !this.client) return
        const selected = change.inputSelected
        if (
            !Number.isInteger(selected) ||
            selected < 1 ||
            selected > mapping.inputCount
        )
            return
        this.client.setProgramChannel(
            mapping.contributor,
            mapping.programChannel,
            selected - 1
        )
    }

    /** Sends everything Sisyfos has selected on the mapped channels. */
    requestState(): void {
        for (const mapping of this.mappings.values()) {
            const selected = this.context.currentSelection?.(
                mapping.sisyfosChannel
            )
            if (selected !== undefined) {
                this.sendSelectorChange({
                    channelIndex: mapping.sisyfosChannel,
                    inputSelected: selected,
                })
            }
        }
    }

    reset(): void {
        for (const mapping of this.mappings.values()) {
            // No default input means something else decides what is selected: left as it is.
            if (mapping.defaultInput === undefined) continue
            const update = {
                channelIndex: mapping.sisyfosChannel,
                inputSelected: mapping.defaultInput,
            }
            this.sendSelectorChange(update)
            this.context.onExternalUpdate(update)
        }
    }

    getStatus(): InputSelectorPluginStatus {
        const status = this.client?.getStatus()
        return {
            connected: status?.connected ?? false,
            reconnectAttempts: 0,
            lastMessageAt: status?.lastMessageAt,
            lastStateSyncAt: status?.lastStateSyncAt,
            lastErrorAt: status?.lastErrorAt,
        }
    }
}
