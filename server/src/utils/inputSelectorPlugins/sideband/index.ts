import { InputSelectorPluginFactory } from '../InputSelectorPlugin'
import { SidebandInputSelectorPlugin } from './SidebandInputSelectorPlugin'
import {
    SidebandInputSelectorOptions,
    defaultSidebandInputSelectorOptions,
} from '../../../../../shared/src/inputSelectorPlugins/sideband/SidebandInputSelectorPluginOptions'

const sidebandFactory: InputSelectorPluginFactory = (
    pluginOptions,
    context
) => {
    const options: SidebandInputSelectorOptions = {
        ...defaultSidebandInputSelectorOptions,
        ...(pluginOptions as Partial<SidebandInputSelectorOptions>),
    }
    return new SidebandInputSelectorPlugin(options, context)
}

export const sidebandInputSelectorPluginDefinition = {
    manifest: {
        pluginId: 'sideband-selector',
        label: 'Sideband',
    },
    factory: sidebandFactory,
}
