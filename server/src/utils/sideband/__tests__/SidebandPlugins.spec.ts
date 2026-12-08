import { SidebandInputSelectorPlugin } from '../../inputSelectorPlugins/sideband/SidebandInputSelectorPlugin'
import { SidebandFaderLinkPlugin } from '../../faderLinkPlugins/sideband'
import { InputSelectorPluginContext } from '../../inputSelectorPlugins/InputSelectorPlugin'
import { FaderLinkPluginContext } from '../../faderLinkPlugins/FaderLinkPlugin'

jest.mock('../../vuServer', () => ({ sendVuLevel: jest.fn() }))

// EXT 1: Sisyfos channels 46 and 47 (vMix inputs 47 and 48), Sideband contributor 1.
function fakeSideband() {
    const contributor = {
        id: 1,
        program_channels: [0, 1],
        to_vmix: { stereo: true as boolean | null },
    }
    const fetch = jest.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/api/status')) {
            return new Response(
                JSON.stringify({ contributors: [contributor] }),
                { status: 200 }
            )
        }
        const body = JSON.parse(String(init?.body))
        if (body.program_channels)
            contributor.program_channels = body.program_channels
        if (body.stereo !== undefined)
            contributor.to_vmix = { stereo: body.stereo }
        return new Response('{}', { status: 200 })
    })
    return { contributor, fetch }
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

describe('Sideband input selector plugin', () => {
    it('sends what Sisyfos selected, on connecting and as it changes', async () => {
        const sideband = fakeSideband()
        const selected: Record<number, number> = { 46: 3, 47: 4 }
        const context: InputSelectorPluginContext = {
            mixerIndex: 0,
            onExternalUpdate: jest.fn(),
            onStatus: jest.fn(),
            currentSelection: (channel) => selected[channel],
        }
        const plugin = new SidebandInputSelectorPlugin(
            {
                url: 'http://sideband-selector-test:8090',
                channelMappings: [
                    {
                        sisyfosChannel: 46,
                        contributor: 1,
                        programChannel: 0,
                        inputCount: 8,
                        defaultInput: 1,
                    },
                    {
                        sisyfosChannel: 47,
                        contributor: 1,
                        programChannel: 1,
                        inputCount: 8,
                        defaultInput: 2,
                    },
                ],
            },
            context,
            { fetch: sideband.fetch, pollMs: 60_000 }
        )
        plugin.connect()
        await flush()
        await flush()
        // 1-based within the external's channels.
        expect(sideband.contributor.program_channels).toEqual([2, 3])

        plugin.sendSelectorChange({ channelIndex: 47, inputSelected: 8 })
        plugin.sendSelectorChange({ channelIndex: 47, inputSelected: 9 }) // beyond its 8: ignored
        plugin.sendSelectorChange({ channelIndex: 12, inputSelected: 1 }) // not mapped
        await flush()
        await flush()
        expect(sideband.contributor.program_channels).toEqual([2, 7])
        expect(plugin.getStatus().connected).toBe(true)

        plugin.reset()
        await flush()
        await flush()
        expect(sideband.contributor.program_channels).toEqual([0, 1])
        expect(context.onExternalUpdate).toHaveBeenCalledWith({
            channelIndex: 47,
            inputSelected: 2,
        })
        plugin.disconnect()
    })
})

describe('Sideband fader link plugin', () => {
    it('plays a linked pair as stereo and an unlinked one as dual mono, leaving vMix’s matrix alone', async () => {
        const sideband = fakeSideband()
        const sendCommand = jest.fn()
        const context: FaderLinkPluginContext = {
            sendCommand,
            resolveInputNumber: (faderIndex) => faderIndex + 1, // faders as channels
            setLinkableCapability: jest.fn(),
            setLinked: jest.fn(),
            clearAllLinkCapabilities: jest.fn(),
            isLinked: () => false, // unlinked in Sisyfos now
        }
        const plugin = new SidebandFaderLinkPlugin(
            {
                pluginId: 'sideband-link',
                enabled: true,
                options: {
                    url: 'http://sideband-link-test:8090',
                    channelMappings: [
                        {
                            channelIndex: 46,
                            contributor: 1,
                            isLinkablePrimary: true,
                            isLinked: true,
                        },
                    ],
                },
            },
            context,
            { fetch: sideband.fetch, pollMs: 60_000 }
        )
        await flush()
        await flush()
        expect(sideband.contributor.to_vmix.stereo).toBe(false)

        plugin.onFaderLink(46, true)
        await flush()
        await flush()
        expect(sideband.contributor.to_vmix.stereo).toBe(true)
        expect(sendCommand).not.toHaveBeenCalled()

        // A reset puts both inputs back to pass-through, then links as configured.
        plugin.reset()
        expect(sendCommand).toHaveBeenCalledWith(
            'AudioChannelMatrixApplyPreset',
            47,
            'LR'
        )
        expect(sendCommand).toHaveBeenCalledWith(
            'SetVolumeChannelMixer',
            48,
            '2,100'
        )
        expect(context.setLinkableCapability).toHaveBeenCalledWith(46, true)
        expect(context.setLinked).toHaveBeenCalledWith(46, true)
    })
})
