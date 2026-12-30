// Web Worker chạy Deterministic Packet Engine ngoài main thread để UI 2D/3D luôn 60 FPS.
import { computeNetworkState, traceEndToEndProbe } from './netEngineCore'
import type { NetDoc, NetRuntimeSnapshot } from '../model/netTypes'

export type WorkerInMsg =
  | { type: 'eval'; doc: NetDoc; mode: 'realtime' | 'simulation'; keepEvents?: boolean }
  | { type: 'fast_forward'; doc: NetDoc; deltaMs: number }
  | { type: 'probe'; doc: NetDoc; srcId: string; target: string; protocol: 'ICMP' | 'DNS' | 'HTTP' | 'SSH' }

export type WorkerOutMsg =
  | { type: 'snapshot'; snapshot: NetRuntimeSnapshot }
  | { type: 'probe_result'; result: ReturnType<typeof traceEndToEndProbe>; snapshot: NetRuntimeSnapshot }

let lastEvents: NetRuntimeSnapshot['eventList'] = []

self.onmessage = (ev: MessageEvent<WorkerInMsg>) => {
  const msg = ev.data
  if (msg.type === 'eval') {
    const snap = computeNetworkState(msg.doc, msg.keepEvents ? lastEvents : [], msg.mode)
    lastEvents = snap.eventList
    postMessage({ type: 'snapshot', snapshot: snap } satisfies WorkerOutMsg)
  } else if (msg.type === 'fast_forward') {
    const nextDoc: NetDoc = { ...msg.doc, simClockMs: msg.doc.simClockMs + msg.deltaMs }
    const snap = computeNetworkState(nextDoc, lastEvents, 'realtime')
    lastEvents = snap.eventList
    postMessage({ type: 'snapshot', snapshot: snap } satisfies WorkerOutMsg)
  } else if (msg.type === 'probe') {
    const snap = computeNetworkState(msg.doc, lastEvents, 'simulation')
    const result = traceEndToEndProbe(msg.doc, snap, msg.srcId, msg.target, msg.protocol)
    lastEvents = [...lastEvents, ...result.steps].slice(-200)
    const nextSnap: NetRuntimeSnapshot = {
      ...snap,
      eventList: lastEvents,
      selectedEventIndex: lastEvents.length - 1,
    }
    postMessage({ type: 'probe_result', result, snapshot: nextSnap } satisfies WorkerOutMsg)
  }
}
