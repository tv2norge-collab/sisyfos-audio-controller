/**
 * A Sisyfos channel whose input selector picks one of a Sideband contributor's program channels:
 * which of the channels of their program's input (e.g. an external's 8 card channels) it carries.
 */
export interface SidebandInputSelectorChannelMapping {
    /** 0-based mixer channel (the vMix input's number - 1) */
    sisyfosChannel: number
    /** The Sideband contributor's id */
    contributor: number
    /** Which of the contributor's program channels this channel chooses: 0 or 1 */
    programChannel: number
    /** How many of the program input's channels can be chosen, from its first */
    inputCount: number
    /** 1-based: chosen when the selectors are reset. None leaves the channel as it is. */
    defaultInput?: number
}

export interface SidebandInputSelectorOptions {
    /** Sideband's panel, e.g. http://vmix-machine:8090 */
    url: string
    channelMappings: SidebandInputSelectorChannelMapping[]
}

export const defaultSidebandInputSelectorOptions: SidebandInputSelectorOptions =
    {
        url: 'http://localhost:8090',
        channelMappings: [],
    }
