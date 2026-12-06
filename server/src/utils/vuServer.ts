import { Socket } from 'socket.io'
import {
    VuType,
    VU_LEVELS_EVENT,
} from '../../../shared/src/utils/vu-server-types'

const sockets = new Set<Socket>()

/** Levels waiting to be sent, as flat faderIndex, channelIndex, level triples. */
const pendingLevels = new Map<VuType, number[]>()
let flushScheduled = false

export function socketSubscribeVu(socket: Socket) {
    sockets.add(socket)
}

export function socketUnsubscribeVu(socket: Socket) {
    sockets.delete(socket)
}

export function sendVuLevel(
    faderIndex: number,
    type: VuType,
    channelIndex: number,
    level: number
) {
    if (sockets.size === 0) return

    let levels = pendingLevels.get(type)
    if (!levels) {
        levels = []
        pendingLevels.set(type, levels)
    }
    levels.push(faderIndex, channelIndex, level)

    if (!flushScheduled) {
        flushScheduled = true
        // Mixer connections set all levels of an update synchronously, so
        // flushing after the current tick sends each update as one message.
        setImmediate(flushVuLevels)
    }
}

function flushVuLevels() {
    flushScheduled = false
    pendingLevels.forEach((levels, type) => {
        sockets.forEach((socket) => {
            socket.emit(VU_LEVELS_EVENT, type, levels)
        })
    })
    pendingLevels.clear()
}
