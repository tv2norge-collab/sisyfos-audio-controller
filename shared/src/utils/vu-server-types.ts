export enum VuType {
    Channel = 'vuChannel',
    Reduction = 'vuReduction',
}

/** Subscribes a socket to VU levels (see VU_LEVELS_EVENT). */
export const SUBSCRIBE_VU_METER = 'subscribe-vu-meter'

/**
 * All VU levels of one type set in the same tick, sent as
 * `(type: VuType, levels: number[])` where `levels` is a flat list of
 * `faderIndex, channelIndex, level` triples.
 */
export const VU_LEVELS_EVENT = 'vuLevels'
