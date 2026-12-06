import { Socket } from 'socket.io'
import {
    sendVuLevel,
    socketSubscribeVu,
    socketUnsubscribeVu,
} from '../src/utils/vuServer'
import { VuType, VU_LEVELS_EVENT } from '../../shared/src/utils/vu-server-types'

const createSocket = () =>
    ({ emit: jest.fn() }) as unknown as Socket & { emit: jest.Mock }

/** Lets the levels batched in the current tick be sent. */
const nextTick = () => new Promise((resolve) => setImmediate(resolve))

describe('vuServer', () => {
    const sockets: Socket[] = []
    const subscribe = () => {
        const socket = createSocket()
        socketSubscribeVu(socket)
        sockets.push(socket)
        return socket
    }

    afterEach(() => {
        sockets.splice(0).forEach(socketUnsubscribeVu)
    })

    it('sends the levels of a tick in one message per VU type', async () => {
        const socket = subscribe()

        sendVuLevel(0, VuType.Channel, 0, -10)
        sendVuLevel(0, VuType.Channel, 1, -12)
        sendVuLevel(3, VuType.Reduction, 0, -2)
        sendVuLevel(1, VuType.Channel, 0, -20)
        expect(socket.emit).not.toHaveBeenCalled()
        await nextTick()

        expect(socket.emit.mock.calls).toEqual([
            [
                VU_LEVELS_EVENT,
                VuType.Channel,
                [0, 0, -10, 0, 1, -12, 1, 0, -20],
            ],
            [VU_LEVELS_EVENT, VuType.Reduction, [3, 0, -2]],
        ])
    })

    it('sends each tick separately', async () => {
        const socket = subscribe()

        sendVuLevel(0, VuType.Channel, 0, -10)
        await nextTick()
        sendVuLevel(0, VuType.Channel, 0, -11)
        await nextTick()

        expect(socket.emit.mock.calls).toEqual([
            [VU_LEVELS_EVENT, VuType.Channel, [0, 0, -10]],
            [VU_LEVELS_EVENT, VuType.Channel, [0, 0, -11]],
        ])
    })

    it('sends to every subscribed socket', async () => {
        const first = subscribe()
        const second = subscribe()

        sendVuLevel(2, VuType.Channel, 0, -6)
        await nextTick()

        for (const socket of [first, second]) {
            expect(socket.emit).toHaveBeenCalledWith(
                VU_LEVELS_EVENT,
                VuType.Channel,
                [2, 0, -6]
            )
        }
    })

    it('stops sending to unsubscribed sockets', async () => {
        const socket = subscribe()
        socketUnsubscribeVu(socket)

        sendVuLevel(0, VuType.Channel, 0, -10)
        await nextTick()

        expect(socket.emit).not.toHaveBeenCalled()
    })
})
