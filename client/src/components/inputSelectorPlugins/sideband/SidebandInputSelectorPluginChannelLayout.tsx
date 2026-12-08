import React from 'react'
import * as IO from '../../../../../shared/src/constants/SOCKET_IO_DISPATCHERS'
import { InputSelectorPluginChannelLayoutRendererProps } from '../../../utils/inputSelectorPluginRegistry'
import { useAppSelector } from '../../../hooks/redux'
import { resolveSidebandSelectorOptions } from './sidebandInputSelectorOptions'

/**
 * Which of the external's channels each fader of the pair takes: a row per channel of their
 * program's input, a column per fader (L and R while linked).
 */
const SidebandInputSelectorPluginChannelLayout: React.FC<
    InputSelectorPluginChannelLayoutRendererProps
> = ({ config, faderIndex, fader, handleInputSelect }) => {
    const nextFader = useAppSelector(
        (store) => store.faders[0].fader[faderIndex + 1]
    )
    const mapping = resolveSidebandSelectorOptions(config).channelMappings.find(
        (entry) => entry.sisyfosChannel === faderIndex
    )
    if (!mapping) {
        return null
    }

    const inputs = Array.from(
        { length: mapping.inputCount },
        (_, index) => index + 1
    )
    return (
        <div className="channel-layout-matrix">
            <span>CH</span>
            <span>{fader.isLinked ? 'L' : 1}</span>
            <span>{fader.isLinked ? 'R' : 2}</span>
            {inputs.map((input) => (
                <React.Fragment key={input}>
                    <span>{input}</span>
                    <input
                        type="checkbox"
                        aria-label="Channel 1"
                        checked={fader.inputSelector === input}
                        onChange={() => handleInputSelect(input)}
                    />
                    <input
                        type="checkbox"
                        aria-label="Channel 2"
                        checked={nextFader?.inputSelector === input}
                        onChange={() =>
                            window.socketIoClient.emit(
                                IO.SOCKET_SET_INPUT_SELECTOR,
                                {
                                    faderIndex: faderIndex + 1,
                                    selected: input,
                                }
                            )
                        }
                    />
                </React.Fragment>
            ))}
        </div>
    )
}

export default SidebandInputSelectorPluginChannelLayout
