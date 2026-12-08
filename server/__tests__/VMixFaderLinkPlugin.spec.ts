import { vmixFaderLinkPluginDefinition } from '../src/utils/faderLinkPlugins/vmix'
import { VuType } from '../../shared/src/utils/vu-server-types'

const mockSendVuLevel = jest.fn()
jest.mock('../src/utils/vuServer', () => ({
    sendVuLevel: (...args: any[]) => mockSendVuLevel(...args),
}))

const createPlugin = (sendCommand = jest.fn()) =>
    vmixFaderLinkPluginDefinition.factory({ options: {} } as any, {
        sendCommand,
        // vMix input numbers are 1-based
        resolveInputNumber: (faderIndex) => faderIndex + 1,
        setLinkableCapability: jest.fn(),
        setLinked: jest.fn(),
        clearAllLinkCapabilities: jest.fn(),
    })

describe('VMixFaderLinkPlugin linking', () => {
    it('routes both sides to the primary input and mutes the secondary', () => {
        const sendCommand = jest.fn()
        createPlugin(sendCommand).onFaderLink(46, true)

        expect(sendCommand.mock.calls).toEqual([
            ['AudioChannelMatrixApplyPreset', 47, '1L'],
            ['SetVolumeChannelMixer', 47, '1,100'],
            ['SetVolumeChannelMixer', 47, '2,100'],
            ['SetVolumeChannelMixer', 48, '1,0'],
            ['SetVolumeChannelMixer', 48, '2,0'],
        ])
    })

    it('restores each input to its own side when unlinking', () => {
        const sendCommand = jest.fn()
        createPlugin(sendCommand).onFaderLink(46, false)

        expect(sendCommand.mock.calls).toEqual([
            ['AudioChannelMatrixApplyPreset', 47, 'LR'],
            ['SetVolumeChannelMixer', 47, '1,100'],
            ['SetVolumeChannelMixer', 47, '2,0'],
            ['AudioChannelMatrixApplyPreset', 48, 'LR'],
            ['SetVolumeChannelMixer', 48, '1,0'],
            ['SetVolumeChannelMixer', 48, '2,100'],
        ])
    })
})

describe('VMixFaderLinkPlugin VU levels', () => {
    const notLinkable = { isLinked: false, isLinkablePrimary: false, isLinkableSecondary: false }
    const primary = { ...notLinkable, isLinkablePrimary: true }
    const secondary = { ...notLinkable, isLinkableSecondary: true }

    beforeEach(() => {
        mockSendVuLevel.mockClear()
    })

    it('sends both channels of a fader that is not linkable to its own meters', () => {
        createPlugin().sendVuLevels(4, 0.5, 0.25, notLinkable)

        expect(mockSendVuLevel.mock.calls).toEqual([
            [4, VuType.Channel, 0, 0.5],
            [4, VuType.Channel, 1, 0.25],
        ])
    })

    it('sends channel 1 of an unlinked primary, the only channel its input passes', () => {
        createPlugin().sendVuLevels(46, 0.5, 0.25, primary)

        expect(mockSendVuLevel.mock.calls).toEqual([[46, VuType.Channel, 0, 0.5]])
    })

    it('sends channel 2 of an unlinked secondary, the only channel its input passes', () => {
        createPlugin().sendVuLevels(47, 0.5, 0.25, secondary)

        expect(mockSendVuLevel.mock.calls).toEqual([[47, VuType.Channel, 0, 0.25]])
    })

    it('sends channel 2 of a linked primary to the secondary fader', () => {
        createPlugin().sendVuLevels(46, 0.5, 0.25, { ...primary, isLinked: true })

        expect(mockSendVuLevel.mock.calls).toEqual([
            [46, VuType.Channel, 0, 0.5],
            [47, VuType.Channel, 0, 0.25],
        ])
    })

    it('sends nothing for a linked secondary, whose input is muted', () => {
        createPlugin().sendVuLevels(47, 0, 0, { ...secondary, isLinked: true })

        expect(mockSendVuLevel).not.toHaveBeenCalled()
    })
})
