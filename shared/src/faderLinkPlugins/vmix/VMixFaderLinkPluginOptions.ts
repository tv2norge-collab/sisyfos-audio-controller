export interface VMixFaderLinkChannelMapping {
    channelIndex: number
    isLinkablePrimary?: boolean
    isLinked?: boolean
}

export interface VMixFaderLinkPluginOptions {
    channelMappings: VMixFaderLinkChannelMapping[]
}

export const defaultVMixFaderLinkPluginOptions: VMixFaderLinkPluginOptions = {
    channelMappings: [],
}
