import {
    MixerPluginConfig,
    MixerPluginManifest,
    MixerPluginOptions,
} from '../../../shared/src/inputSelectorPlugins/InputSelectorPluginConfig'
import {
    InputSelectorPluginFactory,
    InputSelectorPluginContext,
    MixerInputSelectorPlugin,
} from './inputSelectorPlugins/InputSelectorPlugin'
import {
    FaderLinkPluginFactory,
    FaderLinkPluginContext,
    MixerFaderLinkPlugin,
} from './faderLinkPlugins/FaderLinkPlugin'
import { digigramInputSelectorPluginDefinition } from './inputSelectorPlugins/digigram'
import { sidebandInputSelectorPluginDefinition } from './inputSelectorPlugins/sideband'
import { vmixFaderLinkPluginDefinition } from './faderLinkPlugins/vmix'
import { sidebandFaderLinkPluginDefinition } from './faderLinkPlugins/sideband'

interface BaseEntry {
    manifest: MixerPluginManifest
}

export interface InputSelectorEntry extends BaseEntry {
    stateKey: 'inputSelectorPlugin'
    factory: InputSelectorPluginFactory
}

export interface FaderLinkEntry extends BaseEntry {
    stateKey: 'faderLinkPlugin'
    factory: FaderLinkPluginFactory
}

export type PluginEntry = InputSelectorEntry | FaderLinkEntry

const registry: Record<string, PluginEntry> = {
    [digigramInputSelectorPluginDefinition.manifest.pluginId]: {
        stateKey: 'inputSelectorPlugin',
        manifest: digigramInputSelectorPluginDefinition.manifest,
        factory: digigramInputSelectorPluginDefinition.factory,
    },
    [sidebandInputSelectorPluginDefinition.manifest.pluginId]: {
        stateKey: 'inputSelectorPlugin',
        manifest: sidebandInputSelectorPluginDefinition.manifest,
        factory: sidebandInputSelectorPluginDefinition.factory,
    },
    [vmixFaderLinkPluginDefinition.manifest.pluginId]: {
        stateKey: 'faderLinkPlugin',
        manifest: vmixFaderLinkPluginDefinition.manifest,
        factory: vmixFaderLinkPluginDefinition.factory,
    },
    [sidebandFaderLinkPluginDefinition.manifest.pluginId]: {
        stateKey: 'faderLinkPlugin',
        manifest: sidebandFaderLinkPluginDefinition.manifest,
        factory: sidebandFaderLinkPluginDefinition.factory,
    },
}

export function getPluginEntry(pluginId: string): PluginEntry | undefined {
    return registry[pluginId]
}

export function createInputSelectorPlugin(
    pluginId: string,
    pluginOptions: MixerPluginOptions,
    context: InputSelectorPluginContext
): MixerInputSelectorPlugin | undefined {
    const entry = registry[pluginId]
    if (entry?.stateKey !== 'inputSelectorPlugin') return undefined
    return entry.factory(pluginOptions, context)
}

export function createFaderLinkPlugin(
    config: MixerPluginConfig,
    context: FaderLinkPluginContext
): MixerFaderLinkPlugin | undefined {
    const entry = registry[config.pluginId]
    if (entry?.stateKey !== 'faderLinkPlugin') return undefined
    return entry.factory(config, context)
}

const inputSelectorInstances = new Map<number, MixerInputSelectorPlugin>()

export function registerInputSelectorPlugin(
    mixerIndex: number,
    plugin: MixerInputSelectorPlugin | undefined
): void {
    if (plugin) {
        inputSelectorInstances.set(mixerIndex, plugin)
    } else {
        inputSelectorInstances.delete(mixerIndex)
    }
}

export function getInputSelectorPlugin(
    mixerIndex: number
): MixerInputSelectorPlugin | undefined {
    return inputSelectorInstances.get(mixerIndex)
}

const faderLinkInstances = new Map<number, MixerFaderLinkPlugin>()

export function registerFaderLinkPlugin(
    mixerIndex: number,
    plugin: MixerFaderLinkPlugin | undefined
): void {
    if (plugin) {
        faderLinkInstances.set(mixerIndex, plugin)
    } else {
        faderLinkInstances.delete(mixerIndex)
    }
}

export function getFaderLinkPlugin(
    mixerIndex: number
): MixerFaderLinkPlugin | undefined {
    return faderLinkInstances.get(mixerIndex)
}

export function getInputSelectorManifests(): MixerPluginManifest[] {
    return Object.values(registry)
        .filter((e): e is InputSelectorEntry => e.stateKey === 'inputSelectorPlugin')
        .map((e) => e.manifest)
}

export function getFaderLinkManifests(): MixerPluginManifest[] {
    return Object.values(registry)
        .filter((e): e is FaderLinkEntry => e.stateKey === 'faderLinkPlugin')
        .map((e) => e.manifest)
}
