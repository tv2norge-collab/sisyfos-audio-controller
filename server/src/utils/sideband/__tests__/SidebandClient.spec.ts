import { SidebandClient, normalizeSidebandUrl } from '../SidebandClient'

interface Contributor {
    id: number
    program_channels?: number[]
    to_vmix?: { stereo: boolean | null }
}

/** A Sideband's API as the client uses it: its status, and PATCHes that change it. */
function fakeSideband(contributors: Contributor[]) {
    const patches: { id: number; body: Record<string, unknown> }[] = []
    let reachable = true
    const fetch = jest.fn(async (url: string, init?: RequestInit) => {
        if (!reachable) throw new Error('connect ECONNREFUSED')
        if (url.endsWith('/api/status')) {
            return new Response(JSON.stringify({ contributors }), {
                status: 200,
            })
        }
        const id = Number(url.split('/').pop())
        const body = JSON.parse(String(init?.body)) as Record<string, unknown>
        patches.push({ id, body })
        const c = contributors.find((x) => x.id === id)!
        if (body.program_channels)
            c.program_channels = body.program_channels as number[]
        if (body.stereo !== undefined)
            c.to_vmix = { stereo: body.stereo as boolean }
        return new Response('{}', { status: 200 })
    })
    return {
        fetch,
        patches,
        contributors,
        setReachable: (r: boolean) => (reachable = r),
    }
}

describe('SidebandClient', () => {
    it('sends what differs, keeping the channels Sisyfos has no say on', async () => {
        const sideband = fakeSideband([
            { id: 1, program_channels: [0, 1], to_vmix: { stereo: true } },
        ])
        const client = new SidebandClient('vmix:8090', {
            fetch: sideband.fetch,
        })

        client.setProgramChannel(1, 1, 5)
        await client.sync()
        expect(sideband.patches).toEqual([
            { id: 1, body: { program_channels: [0, 5] } },
        ])

        client.setStereo(1, false)
        await client.sync()
        expect(sideband.patches[1]).toEqual({ id: 1, body: { stereo: false } })

        // Already as wanted: nothing more is sent.
        await client.sync()
        expect(sideband.patches).toHaveLength(2)
        expect(client.getStatus().connected).toBe(true)
    })

    it('sets a Sideband that restarted, or lost its choices, again', async () => {
        const sideband = fakeSideband([
            { id: 1, program_channels: [0, 1], to_vmix: { stereo: true } },
        ])
        const client = new SidebandClient('http://vmix:8090/', {
            fetch: sideband.fetch,
        })
        client.setProgramChannel(1, 0, 3)
        client.setProgramChannel(1, 1, 4)
        client.setStereo(1, false)
        await client.sync()

        sideband.setReachable(false)
        await client.sync()
        expect(client.getStatus().connected).toBe(false)

        // Back from a restart, with the config's channels.
        sideband.contributors[0].program_channels = [0, 1]
        sideband.contributors[0].to_vmix = { stereo: true }
        sideband.setReachable(true)
        await client.sync()
        expect(sideband.contributors[0]).toEqual({
            id: 1,
            program_channels: [3, 4],
            to_vmix: { stereo: false },
        })
    })

    it('leaves contributors Sideband has no program channels or pair for', async () => {
        const sideband = fakeSideband([
            { id: 1, program_channels: [0], to_vmix: { stereo: null } },
        ])
        const client = new SidebandClient('vmix:8090', {
            fetch: sideband.fetch,
        })
        client.setStereo(1, false) // a single vMix input: no stereo to set
        client.setProgramChannel(2, 0, 1) // not in Sideband's config
        await client.sync()
        expect(sideband.patches).toEqual([])
    })

    it('normalizes the address', () => {
        expect(normalizeSidebandUrl(' vmix:8090/ ')).toBe('http://vmix:8090')
        expect(normalizeSidebandUrl('https://vmix/')).toBe('https://vmix')
    })
})
