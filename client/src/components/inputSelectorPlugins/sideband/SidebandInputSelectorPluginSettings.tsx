import React from 'react'
import '../digigram/DigigramInputSelectorPluginSettings.css'
import { MixerPluginOptions } from '../../../../../shared/src/inputSelectorPlugins/InputSelectorPluginConfig'
import {
    SidebandInputSelectorChannelMapping,
    SidebandInputSelectorOptions,
} from '../../../../../shared/src/inputSelectorPlugins/sideband/SidebandInputSelectorPluginOptions'
import { InputSelectorPluginSettingsRendererProps } from '../../../utils/inputSelectorPluginRegistry'
import PluginSettingsImportExport from '../../PluginSettingsImportExport'
import { resolveSidebandSelectorOptions } from './sidebandInputSelectorOptions'

// Sisyfos channels and program channels are shown from 1; inputs are stored from 1 already.
const DISPLAY_OFFSET = 1

const SidebandInputSelectorPluginSettings: React.FC<
    InputSelectorPluginSettingsRendererProps
> = ({ config, mixerIndex, hasUnsavedChanges, onChange }) => {
    const options = resolveSidebandSelectorOptions(config)

    const updateOptions = (next: SidebandInputSelectorOptions) =>
        onChange({ ...config, options: next as unknown as MixerPluginOptions })

    const updateMapping = (
        mappingIndex: number,
        key: keyof SidebandInputSelectorChannelMapping,
        value: number | undefined
    ) =>
        updateOptions({
            ...options,
            channelMappings: options.channelMappings.map((mapping, index) =>
                index === mappingIndex ? { ...mapping, [key]: value } : mapping
            ),
        })

    const resetSelectors = () => {
        fetch(`/api/plugin-state/${config.pluginId}/${mixerIndex}/reset`, {
            method: 'POST',
        })
            .then((response) => {
                if (!response.ok) {
                    return response
                        .text()
                        .then((text) =>
                            window.alert(text || 'Failed to reset inputs')
                        )
                }
            })
            .catch(() => window.alert('Failed to reset inputs'))
    }

    const numberCell = (
        index: number,
        key: keyof SidebandInputSelectorChannelMapping,
        value: number | undefined,
        { offset = 0, optional = false } = {}
    ) => (
        <td>
            <input
                className="digigram-channel-selector-table-input"
                type="number"
                value={value === undefined ? '' : value + offset}
                placeholder={optional ? 'None' : undefined}
                onChange={(event) =>
                    updateMapping(
                        index,
                        key,
                        event.target.value === '' && optional
                            ? undefined
                            : Math.max(0, Number(event.target.value) - offset)
                    )
                }
            />
        </td>
    )

    return (
        <>
            <PluginSettingsImportExport
                pluginId={config.pluginId}
                mixerIndex={mixerIndex}
                hasUnsavedChanges={hasUnsavedChanges}
                onImportedOptions={(imported) =>
                    updateOptions({
                        ...options,
                        ...(imported as Partial<SidebandInputSelectorOptions>),
                    })
                }
            />
            <label className="settings-input-field">
                SIDEBAND URL:
                <input
                    type="text"
                    value={options.url}
                    placeholder="http://vmix-machine:8090"
                    onChange={(event) =>
                        updateOptions({ ...options, url: event.target.value })
                    }
                />
            </label>
            <br />

            <div className="settings-subheader">Sideband channel mapping</div>
            <div className="digigram-channel-selector-table-wrapper">
                <table className="digigram-channel-selector-table">
                    <thead>
                        <tr>
                            <th>Sisyfos channel</th>
                            <th>Sideband contributor</th>
                            <th>Program channel</th>
                            <th>Input count</th>
                            <th>Default input</th>
                            <th aria-label="Actions" />
                        </tr>
                    </thead>
                    <tbody>
                        {options.channelMappings.map((mapping, index) => (
                            <tr key={index}>
                                {numberCell(
                                    index,
                                    'sisyfosChannel',
                                    mapping.sisyfosChannel,
                                    { offset: DISPLAY_OFFSET }
                                )}
                                {numberCell(
                                    index,
                                    'contributor',
                                    mapping.contributor
                                )}
                                {numberCell(
                                    index,
                                    'programChannel',
                                    mapping.programChannel,
                                    { offset: DISPLAY_OFFSET }
                                )}
                                {numberCell(
                                    index,
                                    'inputCount',
                                    mapping.inputCount
                                )}
                                {numberCell(
                                    index,
                                    'defaultInput',
                                    mapping.defaultInput,
                                    { optional: true }
                                )}
                                <td>
                                    <button
                                        className="digigram-channel-selector-remove-btn"
                                        type="button"
                                        onClick={() =>
                                            updateOptions({
                                                ...options,
                                                channelMappings:
                                                    options.channelMappings.filter(
                                                        (_, i) => i !== index
                                                    ),
                                            })
                                        }
                                        title="Remove mapping"
                                    >
                                        ×
                                    </button>
                                </td>
                            </tr>
                        ))}
                        {!options.channelMappings.length ? (
                            <tr>
                                <td
                                    colSpan={6}
                                    className="digigram-channel-selector-table-empty"
                                >
                                    No mappings configured.
                                </td>
                            </tr>
                        ) : null}
                    </tbody>
                </table>
            </div>

            <button
                className="settings-channels-button"
                type="button"
                onClick={() =>
                    updateOptions({
                        ...options,
                        channelMappings: [
                            ...options.channelMappings,
                            {
                                sisyfosChannel: 0,
                                contributor: 1,
                                programChannel: 0,
                                inputCount: 8,
                            },
                        ],
                    })
                }
            >
                Add mapping
            </button>
            <button
                className="settings-plugin-import-export-button"
                type="button"
                onClick={resetSelectors}
                disabled={hasUnsavedChanges}
                title={
                    hasUnsavedChanges
                        ? 'Save settings before resetting'
                        : undefined
                }
            >
                Reset selectors
            </button>
        </>
    )
}

export default SidebandInputSelectorPluginSettings
