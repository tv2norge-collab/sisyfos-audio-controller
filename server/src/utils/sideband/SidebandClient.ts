import { logger } from '../logger'

/**
 * Keeps a Sideband's contributors as Sisyfos wants them: which channels of their program's input
 * their program takes, and whether a pair of vMix inputs plays it as stereo.
 *
 * Sisyfos is the source: Sideband doesn't save these, so after a restart or a config edit it may
 * have other ones. The client reads Sideband's status every `pollMs` and sends whatever differs,
 * and sends at once when Sisyfos changes something.
 */

type Fetch = (url: string, init?: RequestInit) => Promise<Response>

interface Wanted {
    /** By program channel: a channel of the program's input, or undefined for Sideband's own */
    channels: (number | undefined)[]
    stereo?: boolean
}

interface ContributorStatus {
    id: number
    program_channels?: number[]
    to_vmix?: { stereo: boolean | null }
}

export interface SidebandClientStatus {
    connected: boolean
    lastMessageAt?: number
    lastStateSyncAt?: number
    lastErrorAt?: number
    error?: string
}

export interface SidebandClientOptions {
    fetch?: Fetch
    pollMs?: number
}

const DEFAULT_POLL_MS = 2000

/** Sideband's panel address, as http(s)://host[:port], without a trailing slash. */
export function normalizeSidebandUrl(raw: string): string {
    const trimmed = raw.trim().replace(/\/+$/, '')
    return /^https?:\/\//.test(trimmed) ? trimmed : `http://${trimmed}`
}

export class SidebandClient {
    private readonly url: string
    private readonly fetch: Fetch
    private readonly pollMs: number
    private readonly wanted = new Map<number, Wanted>()
    private readonly listeners = new Set<
        (status: SidebandClientStatus) => void
    >()
    private timer: NodeJS.Timeout | undefined
    private running: Promise<void> | undefined
    private again = false
    private status: SidebandClientStatus = { connected: false }
    // What was last refused, so a refusal that stays is logged once.
    private lastRefusal = new Map<number, string>()

    constructor(url: string, options: SidebandClientOptions = {}) {
        this.url = normalizeSidebandUrl(url)
        this.fetch = options.fetch ?? ((input, init) => fetch(input, init))
        this.pollMs = options.pollMs ?? DEFAULT_POLL_MS
    }

    start(): void {
        if (this.timer) return
        this.timer = setInterval(() => void this.sync(), this.pollMs)
        this.timer.unref?.() // polling alone doesn't keep Sisyfos running
        void this.sync()
    }

    stop(): void {
        if (this.timer) clearInterval(this.timer)
        this.timer = undefined
    }

    getStatus(): SidebandClientStatus {
        return { ...this.status }
    }

    onStatus(listener: (status: SidebandClientStatus) => void): () => void {
        this.listeners.add(listener)
        return () => this.listeners.delete(listener)
    }

    /** One of a contributor's program channels: a channel of their program's input, from 0. */
    setProgramChannel(
        contributor: number,
        index: number,
        channel: number
    ): void {
        const wanted = this.entry(contributor)
        if (wanted.channels[index] === channel) return
        wanted.channels[index] = channel
        void this.sync()
    }

    /** Whether a contributor's pair of vMix inputs plays their program as stereo. */
    setStereo(contributor: number, stereo: boolean): void {
        const wanted = this.entry(contributor)
        if (wanted.stereo === stereo) return
        wanted.stereo = stereo
        void this.sync()
    }

    /**
     * Reads Sideband's state and sends what differs. One at a time: a call meanwhile has it run once
     * more after, and resolves when that is done.
     */
    sync(): Promise<void> {
        if (this.running) {
            this.again = true
            return this.running
        }
        this.running = (async () => {
            try {
                do {
                    this.again = false
                    await this.syncOnce()
                } while (this.again)
            } finally {
                this.running = undefined
            }
        })()
        return this.running
    }

    private entry(contributor: number): Wanted {
        let wanted = this.wanted.get(contributor)
        if (!wanted) {
            wanted = { channels: [] }
            this.wanted.set(contributor, wanted)
        }
        return wanted
    }

    private async syncOnce(): Promise<void> {
        let contributors: ContributorStatus[]
        try {
            const response = await this.fetch(`${this.url}/api/status`)
            if (!response.ok) throw new Error(`status: HTTP ${response.status}`)
            const body = (await response.json()) as {
                contributors?: ContributorStatus[]
            }
            contributors = body.contributors ?? []
        } catch (error) {
            this.setStatus({
                connected: false,
                lastErrorAt: Date.now(),
                error: error instanceof Error ? error.message : String(error),
            })
            return
        }
        this.setStatus({
            connected: true,
            lastMessageAt: Date.now(),
            error: undefined,
        })

        for (const [id, wanted] of this.wanted) {
            const current = contributors.find((c) => c.id === id)
            // Not running yet (an empty status), or not in Sideband's config: nothing to set.
            if (!current?.program_channels) continue
            const change: { program_channels?: number[]; stereo?: boolean } = {}
            const channels = current.program_channels.map(
                (ch, index) => wanted.channels[index] ?? ch
            )
            if (
                channels.some(
                    (ch, index) => ch !== current.program_channels![index]
                )
            ) {
                change.program_channels = channels
            }
            const stereo = current.to_vmix?.stereo
            if (
                wanted.stereo !== undefined &&
                stereo !== null &&
                stereo !== undefined &&
                stereo !== wanted.stereo
            ) {
                change.stereo = wanted.stereo
            }
            if (Object.keys(change).length) {
                await this.patch(id, change)
            }
        }
        this.setStatus({ lastStateSyncAt: Date.now() })
    }

    private async patch(
        id: number,
        change: Record<string, unknown>
    ): Promise<void> {
        try {
            const response = await this.fetch(
                `${this.url}/api/contributors/${id}`,
                {
                    method: 'PATCH',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(change),
                }
            )
            if (response.ok) {
                this.lastRefusal.delete(id)
                return
            }
            const reason = await response.text()
            if (this.lastRefusal.get(id) !== reason) {
                this.lastRefusal.set(id, reason)
                logger
                    .data({ id, change, reason })
                    .warn(
                        `Sideband refused contributor ${id}'s program channels`
                    )
            }
        } catch (error) {
            this.setStatus({
                connected: false,
                lastErrorAt: Date.now(),
                error: error instanceof Error ? error.message : String(error),
            })
        }
    }

    private setStatus(change: Partial<SidebandClientStatus>): void {
        this.status = { ...this.status, ...change }
        for (const listener of this.listeners) listener(this.getStatus())
    }
}

// One client per Sideband, shared by the plugins that use it.
const clients = new Map<string, { client: SidebandClient; users: number }>()

export function acquireSidebandClient(
    url: string,
    options?: SidebandClientOptions
): SidebandClient {
    const key = normalizeSidebandUrl(url)
    let shared = clients.get(key)
    if (!shared) {
        shared = { client: new SidebandClient(key, options), users: 0 }
        clients.set(key, shared)
    }
    shared.users += 1
    shared.client.start()
    return shared.client
}

export function releaseSidebandClient(client: SidebandClient): void {
    for (const [key, shared] of clients) {
        if (shared.client !== client) continue
        shared.users -= 1
        if (shared.users <= 0) {
            client.stop()
            clients.delete(key)
        }
        return
    }
}
