// Nhịp sống của mô hình khi vận hành — chạy ngoài React để không vẽ lại cả trang IoT mỗi 100ms.
import { useEffect, useRef } from 'react'
import type { CircuitDoc, CircuitPart } from '../iotModel'
import type { PartEnv } from '../partIO'
import { newLive, placed, senseProps, SENSES, stepWorld, trackSteppers, type EnvState, type Live } from './world'

export type Sensed = { part: CircuitPart; props: Record<string, number | boolean> }
export class ModelWorld {
  live: Live = newLive()
  /** mức chân nhận trực tiếp từ mô phỏng — stepper đổi pha nhanh hơn nhịp React */
  pins: Record<number, number> = {}
  sent = new Map<string, string>()
  private v = 0
  private subs = new Set<() => void>()
  subscribe = (f: () => void) => { this.subs.add(f); return () => { this.subs.delete(f) } }
  version = () => this.v
  bump() { this.v++; for (const f of this.subs) f() }
  /** Về trạng thái thiết kế ban đầu, giữ nguyên điều kiện môi trường. */
  reset(keepPos = false) {
    const { pos, me } = this.live
    this.live = newLive(this.live.env)
    this.live.me = me
    if (keepPos) this.live.pos = pos
    this.pins = {}; this.sent.clear(); this.bump()
  }
  setEnv(e: Partial<EnvState>) { this.live.env = { ...this.live.env, ...e }; this.bump() }
}

interface Opts {
  circuit: CircuitDoc
  env: PartEnv
  /** đang ở chế độ vận hành mô hình (kể cả khi mạch chưa chạy) */
  operate: boolean
  /** bộ mô phỏng đã nhận được lệnh cảm biến chưa */
  ready: () => boolean
  onSensed: (list: Sensed[]) => void
}
export function useModelWorld(o: Opts) {
  const ref = useRef(o)
  ref.current = o
  const w = useRef<ModelWorld>(null)
  const world = (w.current ??= new ModelWorld())
  const running = o.env.running, has = !!o.circuit.model?.items.length

  // mỗi lần nạp chạy lại: nước, đất, cửa trở về thiết kế; xe/người giữ chỗ đang đứng
  useEffect(() => { if (running) world.reset(true) }, [running, world])

  useEffect(() => {
    if (!has || !(running || o.operate)) return
    let last = performance.now(), n = 0
    const iv = setInterval(() => {
      const now = performance.now(), dt = Math.min(0.5, (now - last) / 1000), { circuit, env, ready, onSensed } = ref.current
      last = now
      const model = circuit.model
      if (!model) return
      const changed = stepWorld(model, circuit, env, world.live, dt)
      if (env.running && ++n % 2 === 0 && ready()) {
        const out: Sensed[] = []
        for (const it of model.items) {
          const part = it.type === 'part' && it.params?.auto !== false ? circuit.parts.find(p => p.id === it.part) : undefined
          if (!part || !SENSES.has(part.type)) continue
          const props = senseProps(placed(it, world.live), part, model, world.live, now)
          if (!props) continue
          const key = JSON.stringify(props)
          if (world.sent.get(part.id) !== key) { world.sent.set(part.id, key); out.push({ part, props }) }
        }
        if (out.length) onSensed(out)
      }
      if (changed) world.bump()
    }, 100)
    return () => clearInterval(iv)
  }, [has, running, o.operate, world])

  /** Gọi khi một chân đổi mức — cộng dồn góc động cơ bước ngay lập tức. */
  const onPin = useRef((g: number, v: number) => {
    world.pins[g] = v
    const { circuit, env } = ref.current
    if (circuit.parts.some(p => p.type === 'stepper')) trackSteppers(circuit, { ...env, pinStates: world.pins }, world.live)
  }).current
  return { world, onPin }
}
