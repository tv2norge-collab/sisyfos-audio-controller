import { FaderActionTypes } from '../../../shared/src/actions/faderActions'
import {
    ChannelActions,
    ChannelActionTypes,
} from '../../../shared/src/actions/channelActions'
import { SettingsActionTypes } from '../../../shared/src/actions/settingsActions'
import {
    SOCKET_RETURN_SNAPSHOT_LIST,
    SOCKET_SET_FULL_STORE,
    SOCKET_SET_STORE_FADER,
    SOCKET_SET_STORE_CHANNEL,
    SOCKET_RETURN_CCG_LIST,
    SOCKET_SET_MIXER_ONLINE,
    SOCKET_RETURN_MIXER_PRESET_LIST,
    SOCKET_RETURN_PAGES_LIST,
} from '../../../shared/src/constants/SOCKET_IO_DISPATCHERS'
import {
    ChMixerConnection,
    NumberOfChannels,
} from '../../../shared/src/reducers/channelsReducer'
import {
    SUBSCRIBE_VU_METER,
    VuType,
    VU_LEVELS_EVENT,
} from '../../../shared/src/utils/vu-server-types'
import { MixerSettings } from '../../../shared/src/reducers/settingsReducer'
import type { Store } from 'redux'
import { getSisyfosReduxState } from './labels'

export const vuMeters: number[][] = []
const SISYFOS_EXTERNAL_STATE_UPDATED = '@@sisyfos/EXTERNAL_STATE_UPDATED'

export const socketClientHandlers = (store: Store) => {
    const dispatch = store.dispatch

    const setVuLevel = (
        type: VuType,
        faderIndex: number,
        channelIndex: number,
        level: number
    ) => {
        switch (type) {
            case VuType.Channel:
                if (!vuMeters[faderIndex]) vuMeters[faderIndex] = []
                vuMeters[faderIndex][channelIndex] = level
                break
            case VuType.Reduction: {
                const { settings } = getSisyfosReduxState()
                if (
                    settings[0].showChanStrip === faderIndex ||
                    settings[0].showChanStripFull === faderIndex
                ) {
                    dispatch({
                        type: FaderActionTypes.SET_VU_REDUCTION_LEVEL,
                        faderIndex,
                        level,
                    })
                }
                break
            }
        }
    }

    window.socketIoClient
        .on('connect', () => {
            dispatch({
                type: SettingsActionTypes.SET_SERVER_ONLINE,
                serverOnline: true,
            })
            console.log('CONNECTED TO SISYFOS SERVER')
            if (!window.location.search.includes('vu=0')) {
                window.socketIoClient.emit(SUBSCRIBE_VU_METER)
            }
        })
        .on('disconnect', () => {
            dispatch({
                type: SettingsActionTypes.SET_SERVER_ONLINE,
                serverOnline: false,
            })
            console.log('LOST CONNECTION TO SISYFOS SERVER')
        })
        .on(SOCKET_SET_FULL_STORE, (payload: any) => {
            // console.log('STATE RECEIVED :', payload)
            if (window.mixerProtocol) {
                dispatch({
                    type: ChannelActionTypes.SET_COMPLETE_CH_STATE,
                    numberOfTypeChannels: payload.numberOfChannels,
                    allState: payload.state.channels[0],
                })

                dispatch({
                    type: FaderActionTypes.SET_COMPLETE_FADER_STATE,
                    allState: payload.state.faders[0],
                    numberOfFaders: payload.state.settings[0].numberOfFaders,
                })

                payload.state.settings[0].mixers.forEach(
                    (mixer: MixerSettings, i: number) => {
                        dispatch({
                            type: SettingsActionTypes.SET_MIXER_ONLINE,
                            mixerIndex: i,
                            mixerOnline: mixer.mixerOnline,
                        })
                    }
                )
                dispatch({
                    type: SettingsActionTypes.SET_SERVER_ONLINE,
                    serverOnline: true,
                })
            }
        })
        .on('set-settings', (payload: any) => {
            // console.log('SETTINGS RECEIVED :', payload)
            dispatch({
                type: SettingsActionTypes.UPDATE_SETTINGS,
                settings: payload,
            })
        })
        .on('set-mixerprotocol', (payload: any) => {
            // console.log('MIXERPROTOCOL RECEIVED :', payload)
            window.mixerProtocol = payload.mixerProtocol
            window.mixerProtocolPresets = payload.mixerProtocolPresets
            window.mixerProtocolList = payload.mixerProtocolList
            window.inputSelectorPlugins = payload.inputSelectorPlugins || []
            window.faderLinkPlugins = payload.faderLinkPlugins || []
            dispatch({ type: SISYFOS_EXTERNAL_STATE_UPDATED })
        })
        .on(SOCKET_SET_MIXER_ONLINE, (payload: any) => {
            dispatch({
                type: SettingsActionTypes.SET_MIXER_ONLINE,
                mixerIndex: payload.mixerIndex,
                mixerOnline: payload.mixerOnline,
            })
        })
        .on(SOCKET_SET_STORE_FADER, (payload: any) => {
            if ('faderIndex' in payload && 'state' in payload) {
                dispatch({
                    type: FaderActionTypes.SET_SINGLE_FADER_STATE,
                    faderIndex: payload.faderIndex,
                    state: payload.state,
                })
            }
        })
        .on(SOCKET_SET_STORE_CHANNEL, (payload: any) => {
            dispatch({
                type: ChannelActionTypes.SET_SINGLE_CH_STATE,
                channelIndex: payload.channelIndex,
                state: payload.state,
            })
        })
        .on(SOCKET_RETURN_SNAPSHOT_LIST, (payload: any) => {
            window.snapshotFileList = payload
            dispatch({ type: SISYFOS_EXTERNAL_STATE_UPDATED })
        })
        .on(SOCKET_RETURN_CCG_LIST, (payload: any) => {
            window.ccgFileList = payload
            dispatch({ type: SISYFOS_EXTERNAL_STATE_UPDATED })
        })
        .on(SOCKET_RETURN_MIXER_PRESET_LIST, (payload: any) => {
            window.mixerPresetList = payload
            dispatch({ type: SISYFOS_EXTERNAL_STATE_UPDATED })
        })
        .on(SOCKET_RETURN_PAGES_LIST, (payload: any) => {
            dispatch({
                type: SettingsActionTypes.SET_PAGES_LIST,
                customPages: payload,
            })
        })
        .on(VU_LEVELS_EVENT, (type: VuType, levels: number[]) => {
            for (let i = 0; i + 2 < levels.length; i += 3) {
                setVuLevel(type, levels[i], levels[i + 1], levels[i + 2])
            }
        })
}
