// Tiếng còi thật khi vận hành: buzzer kêu bíp 2,3 kHz, đèn báo động hú lên xuống. Tổng hợp bằng Web Audio, không cần tệp âm thanh.
import { useEffect, useState, useSyncExternalStore } from 'react'
import type { CircuitDoc } from '../iotModel'
import { actuatorOf, type PartEnv } from '../partIO'
import type { ModelDoc } from './modelDoc'
import { driveOf } from './world'
import type { ModelWorld } from './useModelWorld'

const KEY = 'tw.iot.sound'
let ctx: AudioContext | null = null, beep: GainNode | null = null, wail: GainNode | null = null
function ensure() {
  if (ctx) return ctx
  try { ctx = new AudioContext() } catch { return null }
  const voice = (type: OscillatorType, freq: number, cut: number) => {
    const o = ctx!.createOscillator(), f = ctx!.createBiquadFilter(), g = ctx!.createGain()
    o.type = type; o.frequency.value = freq; f.type = 'lowpass'; f.frequency.value = cut; g.gain.value = 0
    o.connect(f).connect(g).connect(ctx!.destination); o.start()
    return { o, g }
  }
  beep = voice('square', 2300, 5200).g
  const w = voice('sawtooth', 780, 2400), lfo = ctx.createOscillator(), depth = ctx.createGain()
  lfo.frequency.value = 0.9; depth.gain.value = 260; lfo.connect(depth).connect(w.o.frequency); lfo.start()
  wail = w.g
  return ctx
}
const set = (g: GainNode | null, v: number) => { if (g && ctx) g.gain.setTargetAtTime(v, ctx.currentTime, 0.008) }

/** Phát tiếng theo trạng thái còi trong mạch và đèn báo động trên mô hình. Trả về [đang bật tiếng, đổi]. */
export function useAlarmSound(circuit: CircuitDoc, model: ModelDoc, env: PartEnv, world: ModelWorld, on: boolean): [boolean, () => void] {
  const [mute, setMute] = useState(() => localStorage.getItem(KEY) === '0')
  useSyncExternalStore(world.subscribe, world.version)
  const buzz = on && !mute ? Math.max(0, ...circuit.parts.filter(p => p.type === 'buzzer' || p.type === 'speaker').map(p => actuatorOf(env, p)?.on ?? 0)) : 0
  const siren = on && !mute && model.items.some(i => i.type === 'siren' && !i.hidden && ((driveOf(i, 'light', circuit, env, world.live)?.on ?? world.live.manual[i.id] ?? 0) > 0)) ? 1 : 0
  useEffect(() => {
    if (!buzz && !siren && !ctx) return
    if (ensure()?.state === 'suspended') void ctx!.resume()
    set(beep, buzz ? 0.035 : 0); set(wail, siren ? 0.05 : 0)
  }, [buzz, siren])
  useEffect(() => () => { set(beep, 0); set(wail, 0) }, [])
  return [!mute, () => { localStorage.setItem(KEY, mute ? '1' : '0'); setMute(!mute) }]
}
