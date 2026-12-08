/**
 * A Sisyfos channel that is a linkable pair's primary, or a channel's link state at reset. A
 * linked pair plays its Sideband contributor's program to vMix as stereo, an unlinked one as dual
 * mono: Sideband plays each vMix input of the pair what it should, so vMix's channel matrix stays
 * as it is.
 */
export interface SidebandFaderLinkChannelMapping {
    /** 0-based mixer channel (the vMix input's number - 1) */
    channelIndex: number
    /** The Sideband contributor whose pair of vMix inputs this channel and the next are */
    contributor?: number
    isLinkablePrimary?: boolean
    isLinked?: boolean
}

export interface SidebandFaderLinkPluginOptions {
    /** Sideband's panel, e.g. http://vmix-machine:8090 */
    url: string
    channelMappings: SidebandFaderLinkChannelMapping[]
}

export const defaultSidebandFaderLinkPluginOptions: SidebandFaderLinkPluginOptions =
    {
        url: 'http://localhost:8090',
        channelMappings: [],
    }
