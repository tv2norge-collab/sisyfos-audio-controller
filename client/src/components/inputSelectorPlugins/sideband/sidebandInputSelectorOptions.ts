import { MixerPluginConfig } from '../../../../../shared/src/inputSelectorPlugins/InputSelectorPluginConfig'
import {
    SidebandInputSelectorChannelMapping,
    SidebandInputSelectorOptions,
    defaultSidebandInputSelectorOptions,
} from '../../../../../shared/src/inputSelectorPlugins/sideband/SidebandInputSelectorPluginOptions'

const numberOr = (value: unknown, fallback: number) =>
    typeof value === 'number' ? value : fallback

/** The plugin's options as stored, with anything missing or malformed at its default. */
export function resolveSidebandSelectorOptions(
    config: MixerPluginConfig
): SidebandInputSelectorOptions {
    const options = config.options || {}
    const mappings = Array.isArray(options.channelMappings)
        ? options.channelMappings
        : []
    return {
        url:
            typeof options.url === 'string'
                ? options.url
                : defaultSidebandInputSelectorOptions.url,
        channelMappings: mappings.flatMap(
            (mapping): SidebandInputSelectorChannelMapping[] => {
                if (
                    !mapping ||
                    Array.isArray(mapping) ||
                    typeof mapping !== 'object'
                )
                    return []
                return [
                    {
                        sisyfosChannel: numberOr(mapping.sisyfosChannel, 0),
                        contributor: numberOr(mapping.contributor, 1),
                        programChannel: numberOr(mapping.programChannel, 0),
                        inputCount: numberOr(mapping.inputCount, 8),
                        defaultInput:
                            typeof mapping.defaultInput === 'number'
                                ? mapping.defaultInput
                                : undefined,
                    },
                ]
            }
        ),
    }
}
