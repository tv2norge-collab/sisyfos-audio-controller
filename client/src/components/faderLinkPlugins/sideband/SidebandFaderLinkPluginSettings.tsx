import React from 'react'
import '../vmix/VMixFaderLinkPluginSettings.css'
import { MixerPluginConfig } from '../../../../../shared/src/inputSelectorPlugins/InputSelectorPluginConfig'
import {
    SidebandFaderLinkChannelMapping,
    SidebandFaderLinkPluginOptions,
    defaultSidebandFaderLinkPluginOptions,
} from '../../../../../shared/src/faderLinkPlugins/sideband/SidebandFaderLinkPluginOptions'
import { FaderLinkPluginSettingsRendererProps } from '../../../utils/faderLinkPluginRegistry'
import PluginSettingsImportExport from '../../PluginSettingsImportExport'

const DISPLAY_OFFSET = 1

function resolveOptions(
    config: MixerPluginConfig
): SidebandFaderLinkPluginOptions {
    const raw = config.options as
        | Partial<SidebandFaderLinkPluginOptions>
        | undefined
    return {
        url:
            typeof raw?.url === 'string'
                ? raw.url
                : defaultSidebandFaderLinkPluginOptions.url,
        channelMappings: Array.isArray(raw?.channelMappings)
            ? raw!.channelMappings
            : defaultSidebandFaderLinkPluginOptions.channelMappings,
    }
}

/** A linkable pair per primary channel, with the Sideband contributor it plays to vMix. */
const SidebandFaderLinkPluginSettings: React.FC<
    FaderLinkPluginSettingsRendererProps
> = ({ config, mixerIndex, hasUnsavedChanges, onChange }) => {
    const options = resolveOptions(config)
    const update = (next: SidebandFaderLinkPluginOptions) =>
        onChange({
            ...config,
            options: next as unknown as Record<string, unknown>,
        })
    const updateMapping = (
        index: number,
        change: Partial<SidebandFaderLinkChannelMapping>
    ) =>
        update({
            ...options,
            channelMappings: options.channelMappings.map((m, i) =>
                i === index ? { ...m, ...change } : m
            ),
        })

    const resetLinks = () => {
        fetch(`/api/plugin-state/${config.pluginId}/${mixerIndex}/reset`, {
            method: 'POST',
        })
            .then((response) => {
                if (!response.ok) {
                    return response
                        .text()
                        .then((text) => window.alert(text || 'Failed to reset'))
                }
            })
            .catch(() => window.alert('Failed to reset'))
    }

    return (
        <>
            <PluginSettingsImportExport
                pluginId={config.pluginId}
                mixerIndex={mixerIndex}
                hasUnsavedChanges={hasUnsavedChanges}
                onImportedOptions={(imported) =>
                    update({
                        ...options,
                        ...(imported as Partial<SidebandFaderLinkPluginOptions>),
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
                        update({ ...options, url: event.target.value })
                    }
                />
            </label>
            <div className="vmix-fader-link-table-wrapper">
                <table className="vmix-fader-link-table">
                    <thead>
                        <tr>
                            <th>Sisyfos channel</th>
                            <th>Sideband contributor</th>
                            <th>Linkable primary</th>
                            <th>Linked</th>
                            <th aria-label="Actions" />
                        </tr>
                    </thead>
                    <tbody>
                        {options.channelMappings.map((mapping, index) => (
                            <tr key={index}>
                                <td>
                                    <input
                                        className="vmix-fader-link-table-input"
                                        type="number"
                                        value={
                                            mapping.channelIndex +
                                            DISPLAY_OFFSET
                                        }
                                        onChange={(e) =>
                                            updateMapping(index, {
                                                channelIndex: Math.max(
                                                    0,
                                                    Number(e.target.value) -
                                                        DISPLAY_OFFSET
                                                ),
                                            })
                                        }
                                    />
                                </td>
                                <td>
                                    <input
                                        className="vmix-fader-link-table-input"
                                        type="number"
                                        value={mapping.contributor ?? ''}
                                        placeholder="None"
                                        onChange={(e) =>
                                            updateMapping(index, {
                                                contributor:
                                                    e.target.value === ''
                                                        ? undefined
                                                        : Math.max(
                                                              0,
                                                              Number(
                                                                  e.target.value
                                                              )
                                                          ),
                                            })
                                        }
                                    />
                                </td>
                                <td>
                                    <input
                                        type="checkbox"
                                        checked={
                                            mapping.isLinkablePrimary ?? false
                                        }
                                        onChange={(e) =>
                                            updateMapping(index, {
                                                isLinkablePrimary:
                                                    e.target.checked,
                                            })
                                        }
                                    />
                                </td>
                                <td>
                                    <input
                                        type="checkbox"
                                        checked={mapping.isLinked ?? false}
                                        onChange={(e) =>
                                            updateMapping(index, {
                                                isLinked: e.target.checked,
                                            })
                                        }
                                    />
                                </td>
                                <td>
                                    <button
                                        className="vmix-fader-link-remove-btn"
                                        type="button"
                                        onClick={() =>
                                            update({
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
                        {!options.channelMappings.length && (
                            <tr>
                                <td
                                    colSpan={5}
                                    className="vmix-fader-link-table-empty"
                                >
                                    No mappings configured.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
            <button
                className="settings-channels-button"
                type="button"
                onClick={() =>
                    update({
                        ...options,
                        channelMappings: [
                            ...options.channelMappings,
                            {
                                channelIndex: 0,
                                isLinkablePrimary: false,
                                isLinked: false,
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
                onClick={resetLinks}
                disabled={hasUnsavedChanges}
                title={
                    hasUnsavedChanges
                        ? 'Save settings before resetting'
                        : undefined
                }
            >
                Reset links
            </button>
        </>
    )
}

export default SidebandFaderLinkPluginSettings
