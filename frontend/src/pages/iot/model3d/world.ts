// Thế giới sống của mô hình: linh kiện chấp hành → vật chuyển động, và vật/môi trường → cảm biến.
// Thuần logic (không Three.js) để kiểm thử được.
import { actuatorOf, netLevelOf, STEP_PHASES, type Act, type PartEnv } from '../partIO'
import type { CircuitDoc, CircuitPart } from '../iotModel'
import { add, facing, mulV, rayBox, rotMat, round, toLocal, toWorld, type ModelDoc, type ModelItem, type V3 } from './modelDoc'
import { Air } from './air'
import { defOf, isHinged, isSoil, isTank, isVehicle, MODEL_DEFS, paramOf, solidsOf, tankCavity } from './catalog'

export interface EnvState { light: number; rain: number; temp: number; hum: number }
export interface Live {
  /** vị trí đang kéo khi vận hành (không ghi vào bản thiết kế) */
  pos: Record<string, V3>
  frac: Record<string, number>
  level: Record<string, number>
  moist: Record<string, number>
  /** vật bật/tắt bằng tay khi chưa nối linh kiện */
  manual: Record<string, number>
  moved: Record<string, number>
  steps: Record<string, { deg: number; last: number }>
  sensed: Record<string, number | boolean>
  /** độ cháy còn lại của từng đám lửa (1 = cháy hết cỡ) */
  burn: Record<string, number>
  air: Air | null
  /** vật rời băng chuyền: tốc độ rơi và thời gian đã nằm dưới */
  fall: Record<string, { v: number; t: number }>
  env: EnvState
  /** người đang đi trong mô hình ở góc nhìn thứ nhất — cảm biến và xe cộ thấy như người thật */
  me: ModelItem | null
}
export const newLive = (env?: EnvState): Live => ({
  pos: {}, frac: {}, level: {}, moist: {}, manual: {}, moved: {}, steps: {}, sensed: {}, burn: {}, air: null, fall: {},
  env: env ?? { light: 80, rain: 0, temp: 27, hum: 65 }, me: null,
})
/** Bấm vào vật bật/tắt bằng tay: châm hoặc dập lửa, mở hoặc đóng vòi. */
export function flip(it: ModelItem, live: Live) {
  const on = it.type === 'fire' ? litOf(it, live) : live.manual[it.id]
  live.manual[it.id] = on ? 0 : 1
  if (!on && it.type === 'fire') live.burn[it.id] = 0.12
}
/** Vật ở vị trí thực tế lúc vận hành. */
export const placed = (it: ModelItem, live: Live): ModelItem => {
  const p = live.pos[it.id]
  return p ? { ...it, p } : it
}
export const fracOf = (it: ModelItem, live: Live) => live.frac[it.id] ?? paramOf(it, 'open') / 100
export const levelOf = (it: ModelItem, live: Live) => live.level[it.id] ?? paramOf(it, 'level')
export const moistOf = (it: ModelItem, live: Live) => live.moist[it.id] ?? paramOf(it, 'moist')

const clamp01 = (v: number) => Math.max(0, Math.min(1, v))

/** Cộng dồn góc trục stepper theo thứ tự kích pha IN1-IN4 (28BYJ: 4096 nửa bước/vòng). */
export function trackSteppers(doc: CircuitDoc, env: PartEnv, live: Live) {
  for (const p of doc.parts) {
    if (p.type !== 'stepper') continue
    const lv = (pin: string) => netLevelOf(env, { part: p.id, pin })
    const idx = STEP_PHASES.indexOf((lv('IN1') ? 8 : 0) | (lv('IN2') ? 4 : 0) | (lv('IN3') ? 2 : 0) | (lv('IN4') ? 1 : 0))
    const st = live.steps[p.id] ?? (live.steps[p.id] = { deg: 0, last: -1 })
    if (idx < 0) continue
    if (st.last >= 0 && idx !== st.last) {
      const d = (idx - st.last + 8) % 8
      st.deg += (d <= 4 ? d : d - 8) * 360 / 4096
    }
    st.last = idx
  }
}

/** Kết quả chấp hành nối vào khe `slot` của vật (null = chưa nối). */
export function driveOf(it: ModelItem, slot: string, doc: CircuitDoc, env: PartEnv, live: Live): Act | null {
  const id = it.links?.[slot]
  const part = id ? doc.parts.find(p => p.id === id) : undefined
  return part ? actuatorOf(env, part, live.steps[part.id]?.deg) : null
}

export const litOf = (it: ModelItem, live: Live) => live.manual[it.id] ?? paramOf(it, 'lit')
export const burnOf = (it: ModelItem, live: Live) => litOf(it, live) ? paramOf(it, 'size') / 100 * (live.burn[it.id] ?? 1) : 0
/** Ga xì khi bình bị mở (bấm tay) và van điện từ, nếu có nối, đang có điện. */
export const leakOf = (it: ModelItem, doc: CircuitDoc, env: PartEnv, live: Live) => (live.manual[it.id] ?? 0) * (driveOf(it, 'flow', doc, env, live)?.on ?? 1)
/** Lửa cháy, ga xì, quạt hút → dòng khí trong lưới. */
function stepAir(model: ModelDoc, doc: CircuitDoc, env: PartEnv, live: Live, dt: number): boolean {
  const items = model.items.filter(i => !i.hidden).map(i => placed(i, live)), wet = items.filter(i => i.type === 'sprinkler' && ((driveOf(i, 'flow', doc, env, live)?.on ?? live.manual[i.id] ?? 0) > 0))
  let changed = false
  for (const f of items) if (f.type === 'fire') {
    const b = live.burn[f.id] ?? 1, near = wet.some(s => Math.hypot(s.p[0] - f.p[0], s.p[2] - f.p[2]) < 16), rain = live.env.rain > 20 && !covered(f, model, live) ? live.env.rain / 100 : 0
    const v = clamp01(b + (near ? -0.13 : rain ? -0.12 * rain : b > 0.04 ? 0.14 : 0) * dt)
    if (v !== b) { live.burn[f.id] = v; changed = true }
  }
  const src = items.flatMap(i => {
    if (i.type === 'fire') { const k = burnOf(i, live); return k > 0.02 ? [{ p: add(i.p, [0, i.s[1] * 0.6, 0]), smoke: 260 * k + (near(i, wet) ? 120 : 0), gas: 0 }] : [] }
    if (i.type === 'gas-tank') { const k = leakOf(i, doc, env, live) * paramOf(i, 'leak') / 100; return k > 0 ? [{ p: add(i.p, [0, i.s[1] + 0.4, 0]), smoke: 0, gas: 300 * k }] : [] }
    return []
  })
  if (!src.length && !live.air?.total) return changed
  const air = live.air ??= new Air()
  air.fit(model, items, i => fracOf(i, live))
  air.step(dt, src, items.filter(i => i.type === 'exhaust-fan').flatMap(it => { const k = Math.abs(driveOf(it, 'spin', doc, env, live)?.speed ?? live.manual[it.id] ?? 0); return k > 0.02 ? [{ it, k }] : [] }))
  return true
}
const near = (f: ModelItem, wet: ModelItem[]) => wet.some(s => Math.hypot(s.p[0] - f.p[0], s.p[2] - f.p[2]) < 16)

const walks = (t: string) => !!MODEL_DEFS[t]?.walks
const BELT_CM_S = 9
/** Xe, người tự chạy (dừng đèn đỏ, giữ khoảng cách) và hàng trên băng chuyền. */
function stepMotion(model: ModelDoc, doc: CircuitDoc, env: PartEnv, live: Live, dt: number): boolean {
  const all = model.items.filter(i => !i.hidden), now = performance.now(), mob = all.filter(i => defOf(i)?.mobile).map(i => ({ ...placed(i, live) }))
  if (live.me) mob.push(live.me)
  let changed = false
  const move = (it: ModelItem, p: V3) => { live.pos[it.id] = p; it.p = p; live.moved[it.id] = now; changed = true }
  const lights = all.filter(i => i.type === 'traffic-light')
  for (const it of mob) {
    const go = paramOf(it, 'go')
    if (!go) continue
    const a = it.r[1] * Math.PI / 180, f = walks(it.type) ? 1 : -1, ux = Math.sin(a) * f, uz = Math.cos(a) * f, half = it.s[2] / 2
    const ahead = (o: ModelItem, x = it.p[0], z = it.p[2]) => {
      const dx = o.p[0] - x, dz = o.p[2] - z, c = Math.abs(Math.cos((o.r[1] - it.r[1]) * Math.PI / 180))
      return { along: dx * ux + dz * uz - half - (o.s[2] * c + o.s[0] * (1 - c)) / 2, mid: dx * ux + dz * uz, side: Math.abs(dx * uz - dz * ux) - (o.s[0] * c + o.s[2] * (1 - c)) / 2 - it.s[0] / 2 }
    }
    if (mob.some(o => { if (o === it || o.type === 'fire' || o.type === 'gas-tank') return false; const q = ahead(o); return q.mid > 0 && q.along < 2.2 && q.side < 0.2 })) continue
    if (isVehicle(it.type) && lights.some(l => {
      const b = l.r[1] * Math.PI / 180, dx = l.p[0] - it.p[0], dz = l.p[2] - it.p[2], d = dx * ux + dz * uz - half
      return Math.sin(b) * ux + Math.cos(b) * uz < -0.8 && d > 3 && d < 5.4 && Math.abs(dx * uz - dz * ux) < 14 && ['red', 'yellow'].some(k => (driveOf(l, k, doc, env, live)?.on ?? 0) > 0)
    })) continue
    let x = it.p[0] + ux * go * dt, z = it.p[2] + uz * go * dt
    const H = (Math.abs(ux) * model.base.w + Math.abs(uz) * model.base.d) / 2, s = x * ux + z * uz
    if (s > H) {   // hết bàn: vào lại từ đầu đường bên kia khi chỗ đó trống
      x -= ux * 2 * H; z -= uz * 2 * H
      if (mob.some(o => o !== it && Math.hypot(o.p[0] - x, o.p[2] - z) < (o.s[2] + it.s[2]) / 2 + 2)) continue
    }
    move(it, [x, it.p[1], z])
  }
  const belts = all.filter(i => i.type === 'conveyor')
  for (const it of belts.length ? mob : []) {
    if (isVehicle(it.type) || walks(it.type)) continue
    const belt = belts.find(b => { const l = toLocal(b, it.p); return Math.abs(l[0]) <= b.s[0] / 2 && Math.abs(l[2]) <= b.s[2] / 2 && l[1] <= b.s[1] + 0.2 && l[1] > -0.5 })
    if (belt) {
      const sp = driveOf(belt, 'spin', doc, env, live)?.speed ?? live.manual[belt.id] ?? 0, top = belt.p[1] + belt.s[1], d = mulV(rotMat(belt.r), [Math.sign(sp), 0, 0])
      delete live.fall[it.id]
      const stuck = mob.some(o => o !== it && Math.abs(o.p[1] - top) < 1 && (() => { const q = [o.p[0] - it.p[0], o.p[2] - it.p[2]], k = q[0] * d[0] + q[1] * d[2]; return k > 0 && k < (o.s[0] + it.s[0]) / 2 + 0.2 && Math.abs(q[0] * d[2] - q[1] * d[0]) < it.s[2] })())
      const k = stuck ? 0 : Math.abs(sp) * BELT_CM_S * dt
      if (k || Math.abs(it.p[1] - top) > 0.01) move(it, [it.p[0] + d[0] * k, top, it.p[2] + d[2] * k])
      if (toLocal(belt, it.p)[0] * Math.sign(sp || 1) > belt.s[0] / 2 - 0.3) { live.fall[it.id] = { v: 0, t: 0 }; move(it, [it.p[0] + d[0] * (it.s[0] / 2 + 0.6), it.p[1], it.p[2] + d[2] * (it.s[0] / 2 + 0.6)]) }
      continue
    }
    const fall = live.fall[it.id]
    if (!fall) continue
    const floor = it.p[1] - castRay(add(it.p, [0, 0.05, 0]), [0, -1, 0], all.filter(o => o.id !== it.id && o.type !== 'part').map(o => placed(o, live)), live) + 0.05
    if (it.p[1] > floor + 0.02) { fall.v += 200 * dt; move(it, [it.p[0], Math.max(floor, it.p[1] - fall.v * dt), it.p[2]]); continue }
    fall.v = 0; fall.t += dt
    const home = belts.find(b => paramOf(b, 'feed') > 0), sp = home ? driveOf(home, 'spin', doc, env, live)?.speed ?? 0 : 0
    if (home && sp && fall.t > 2.5) {
      const p = toWorld(home, [-Math.sign(sp) * (home.s[0] / 2 - it.s[0] / 2), home.s[1], 0])
      if (!mob.some(o => o !== it && Math.hypot(o.p[0] - p[0], o.p[2] - p[2]) < it.s[0] * 1.9 && Math.abs(o.p[1] - p[1]) < 3)) { delete live.fall[it.id]; move(it, p) }
    }
  }
  return changed
}

const FULL_TRAVEL_S = 2.2   // động cơ chạy hết hành trình cửa/cổng ở 100% tốc độ
/** Tiến thế giới một nhịp `dt` giây. Trả về true nếu có gì thay đổi. */
export function stepWorld(model: ModelDoc, doc: CircuitDoc, env: PartEnv, live: Live, dt: number): boolean {
  let changed = false
  const put = (m: Record<string, number>, id: string, v: number) => { if (m[id] == null || Math.abs(m[id] - v) > 1e-4) { m[id] = v; changed = true } }
  for (const it of model.items) {
    if (isHinged(it.type)) {
      const act = driveOf(it, 'drive', doc, env, live), cur = fracOf(it, live)
      const part = doc.parts.find(p => p.id === it.links?.drive)
      let target: number | null = null
      if (!act || !part) { if (live.manual[it.id] != null) target = live.manual[it.id] }
      else if (part.type === 'servo' || part.type === 'servo-mg996') {
        // servo mất xung thì giữ nguyên vị trí cũ
        if (act.angle != null) { const a0 = paramOf(it, 'a0'), a1 = paramOf(it, 'a1'); target = a0 === a1 ? cur : clamp01((act.angle - a0) / (a1 - a0)) }
      } else if (part.type === 'stepper') target = clamp01(paramOf(it, 'open') / 100 + (act.angle ?? 0) / 360)
      else if (part.type === 'dc-motor' || part.type === 'nema17') { if (act.speed) put(live.frac, it.id, clamp01(cur + act.speed * dt / FULL_TRAVEL_S)) }
      else if (env.running) target = act.on > 0 ? 1 : 0
      if (target != null) {
        const step = dt / 0.35   // tốc độ tối đa của servo/cửa: ~0,35 s cho cả hành trình
        put(live.frac, it.id, cur + Math.max(-step, Math.min(step, target - cur)))
      }
    }
    if (isTank(it.type)) {
      const flow = paramOf(it, 'flow') * dt, inn = driveOf(it, 'pumpIn', doc, env, live)?.on ?? 0, out = driveOf(it, 'pumpOut', doc, env, live)?.on ?? 0
      const rain = it.type === 'pond' || it.type === 'bucket' ? live.env.rain / 100 * dt * 2 : 0
      if (inn || out || rain) put(live.level, it.id, Math.max(0, Math.min(100, levelOf(it, live) + (inn - out) * flow + rain)))
    }
    if (isSoil(it.type)) {
      const wet = (driveOf(it, 'pumpIn', doc, env, live)?.on ?? 0) * 7 + (live.env.rain > 0 && !covered(it, model, live) ? live.env.rain / 100 * 4 : 0)
      // đất khô dần: nắng và nóng làm bốc hơi nhanh hơn
      const dry = env.running ? 0.12 + live.env.light / 100 * 0.25 + Math.max(0, live.env.temp - 25) * 0.02 : 0
      if (wet || dry) put(live.moist, it.id, Math.max(0, Math.min(100, moistOf(it, live) + (wet - dry) * dt)))
    }
  }
  if (stepMotion(model, doc, env, live, dt)) changed = true
  return stepAir(model, doc, env, live, dt) || changed
}

/** Nồng độ khói và ga đậm nhất đang có trên mô hình (0..1). */
export function airPeak(live: Live): { smoke: number; gas: number } | null {
  const a = live.air
  if (!a?.total) return null
  const top = (c: Float32Array) => { let m = 0; for (const v of c) if (v > m) m = v; return Math.min(1, m) }
  return { smoke: top(a.smoke), gas: top(a.gas) }
}

// ---------- cảm biến ----------
const others = (model: ModelDoc, live: Live, skip: ModelItem) => { const l = model.items.filter(o => o.id !== skip.id && o.type !== 'part' && !(o.type === 'iot-hub' && o.group && o.group === skip.group)).map(o => placed(o, live)); return live.me ? [...l, live.me] : l }
/** Khoảng cách tới vật gần nhất theo một tia (cm), tính cả mặt bàn y=0. */
export function castRay(o: V3, dir: V3, items: ModelItem[], live: Live): number {
  let best = dir[1] < -1e-6 && o[1] > 0 ? o[1] / -dir[1] : Infinity
  for (const it of items)
    for (const b of solidsOf(it, { frac: fracOf(it, live), level: isTank(it.type) ? levelOf(it, live) : 0 })) {
      const t = rayBox(it, b, o, dir)
      if (t != null && t < best) best = t
    }
  return best
}
/** Khoảng cách trong chùm tia hình nón nửa góc `half` độ. */
export function coneDistance(sensor: ModelItem, half: number, items: ModelItem[], live: Live): number {
  const m = rotMat(sensor.r), o = add(sensor.p, mulV(m, [0, sensor.s[1], 0])), t = Math.tan(half * Math.PI / 180)
  let best = Infinity
  for (const [x, z] of [[0, 0], [t, 0], [-t, 0], [0, t], [0, -t]]) {
    const n = Math.hypot(x, 1, z)
    best = Math.min(best, castRay(o, mulV(m, [x / n, 1 / n, z / n]), items, live))
  }
  return best
}
/** Có mái/vật che phía trên không? Nhà kính chắn mưa nhưng không chắn sáng. */
export function covered(it: ModelItem, model: ModelDoc, live: Live, forLight = false): boolean {
  const o: V3 = add(it.p, [0, it.s[1] + 0.05, 0])
  return castRay(o, [0, 1, 0], others(model, live, it).filter(x => !(forLight && x.type === 'greenhouse')), live) < 1e6
}
/** Vật chứa (bình/chậu) đang bao quanh điểm đặt cảm biến. */
function container(sensor: ModelItem, model: ModelDoc, live: Live, ok: (t: string) => boolean): ModelItem | null {
  const pts = [sensor.p, toWorld(sensor, [0, sensor.s[1] / 2, sensor.s[2] * 0.4]), toWorld(sensor, [0, 0, -sensor.s[2] * 0.4])]
  for (const raw of model.items) {
    if (!ok(raw.type)) continue
    const it = placed(raw, live)
    if (pts.some(p => { const l = toLocal(it, p); return Math.abs(l[0]) <= it.s[0] / 2 && Math.abs(l[2]) <= it.s[2] / 2 && l[1] >= -0.1 && l[1] <= it.s[1] + 0.3 })) return it
  }
  return null
}
const CLEAR = new Set(['fire', 'glass-wall', 'greenhouse', 'grass'])
const TEMP = new Set(['dht22', 'tmp36', 'lm35', 'ds18b20', 'ntc', 'sht31', 'aht20', 'hdc1080', 'bmp280', 'bmp180'])
const HUM = new Set(['dht22', 'sht31', 'aht20', 'hdc1080'])
/** [nền, trần đo, độ nhạy với khói, độ nhạy với ga] — MQ-7 bắt CO trong khói, MQ-5 chủ yếu bắt ga. */
const GAS: Record<string, [base: number, max: number, smoke: number, gas: number]> = { mq2: [200, 2000, 1, 1.1], mq3: [200, 1000, 0.4, 0.4], mq5: [200, 3000, 0.25, 1.3], mq7: [100, 1000, 1.2, 0.05], mq9: [100, 2000, 1, 0.8], mq135: [100, 400, 1.2, 0.5] }
export const SENSES = new Set([...TEMP, ...Object.keys(GAS), 'ultrasonic', 'vl53l0x', 'ir-obstacle', 'pir', 'ldr', 'bh1750', 'tsl2561', 'uv', 'rain', 'flame', 'water', 'soil', 'soil-cap'])
export const PIR_RANGE = 60, PIR_HOLD_MS = 2000
export const obstacleRange = (it: ModelItem) => Number(it.params?.range ?? 8)

/** Giá trị cảm biến theo mô hình + môi trường. null = loại này không tự cảm nhận. */
export function senseProps(it: ModelItem, part: CircuitPart, model: ModelDoc, live: Live, now: number): Record<string, number | boolean> | null {
  const env = live.env, t = part.type
  const fires = () => model.items.filter(o => o.type === 'fire' && !o.hidden).map(o => {
    const f = placed(o, live), c = add(f.p, [0, f.s[1] / 2, 0])
    const v: V3 = [c[0] - it.p[0], c[1] - it.p[1], c[2] - it.p[2]], dist = Math.hypot(...v)
    const n = facing(it), seen = () => castRay(add(it.p, mulV(rotMat(it.r), [0, it.s[1] + 0.1, 0])), [v[0] / (dist || 1), v[1] / (dist || 1), v[2] / (dist || 1)], others(model, live, it).filter(x => !CLEAR.has(x.type) && x.mat !== 'acrylic'), live) >= dist - f.s[0], cos = dist ? (v[0] * n[0] + v[1] * n[1] + v[2] * n[2]) / dist : 1
    return { dist, cos, seen, k: burnOf(f, live) }
  })
  // không khí ngay trước mặt cảm biến
  const breath = () => live.air?.sample(add(it.p, mulV(rotMat(it.r), [0, it.s[1] + (live.air.h * 0.4), 0]))) ?? { smoke: 0, gas: 0 }
  if (TEMP.has(t)) {
    const heat = breath().smoke * 22 + fires().reduce((s, f) => s + f.k * 35 * clamp01(1 - f.dist / 25), 0)
    const temp = round(env.temp + heat, 1)
    return HUM.has(t) ? { temp, hum: Math.round(env.hum) } : { temp }
  }
  if (GAS[t]) {
    const [base, max, a, b] = GAS[t], q = breath()
    return { ppm: Math.round(base + (max - base) * clamp01(q.smoke * a + q.gas * b)) }
  }
  switch (t) {
    case 'ultrasonic': return { distance: round(Math.max(2, Math.min(200, coneDistance(it, 8, others(model, live, it), live))), 1) }
    case 'vl53l0x': return { mm: Math.round(Math.max(5, Math.min(2000, coneDistance(it, 4, others(model, live, it), live) * 10))) }
    case 'ir-obstacle': return { on: coneDistance(it, 4, others(model, live, it), live) <= obstacleRange(it) }
    case 'pir': {
      const n = facing(it), o = add(it.p, mulV(rotMat(it.r), [0, it.s[1], 0]))
      const all = others(model, live, it)
      return { motion: all.some(w => {
        if (!defOf(w)?.warm || now - (live.moved[w.id] ?? -1e9) > PIR_HOLD_MS) return false
        const v: V3 = [w.p[0] - o[0], w.p[1] + w.s[1] / 2 - o[1], w.p[2] - o[2]], dist = Math.hypot(...v)
        if (!dist || dist > PIR_RANGE) return false
        const u: V3 = [v[0] / dist, v[1] / dist, v[2] / dist]
        // trong góc quét 120° và không bị tường che
        return u[0] * n[0] + u[1] * n[1] + u[2] * n[2] > 0.5 && castRay(o, u, all.filter(x => x.id !== w.id && !/greenhouse/.test(x.type)), live) >= dist - Math.max(w.s[0], w.s[2])
      }) }
    }
    case 'ldr': case 'bh1750': case 'tsl2561': return { lux: Math.round((env.light / 100) ** 2 * 1000 * (covered(it, model, live, true) ? 0.35 : 1)) }
    case 'uv': return { uvi: round(env.light / 100 * 11 * (covered(it, model, live, true) ? 0.1 : 1), 1) }
    case 'rain': return { rain: covered(it, model, live) ? 0 : Math.round(env.rain) }
    case 'flame': return { flame: Math.round(100 * clamp01(fires().reduce((s, f) => s + (f.cos > 0.5 && f.dist < 44 && f.seen() ? f.k * clamp01(1.1 - f.dist / 40) : 0), 0))) }
    case 'water': {
      const tank = container(it, model, live, isTank)
      if (!tank) return { level: 0 }
      const [a, b] = tankCavity(tank), surf = toWorld(tank, [0, a + (b - a) * levelOf(tank, live) / 100, 0])[1]
      // phần que đo chìm trong nước
      const m = rotMat(it.r), half = Math.abs(m[5]) * it.s[2] / 2 + Math.abs(m[4]) * it.s[1] / 2, mid = toWorld(it, [0, it.s[1] / 2, 0])[1]
      return { level: Math.round(100 * clamp01((surf - (mid - half)) / Math.max(0.2, half * 2))) }
    }
    case 'soil': case 'soil-cap': { const s = container(it, model, live, isSoil); return { moist: s ? Math.round(moistOf(s, live)) : 0 } }
    default: return null
  }
}

const UNIT: Record<string, string> = { distance: 'cm', mm: 'mm', lux: 'lux', temp: '°C', hum: '%', ppm: 'ppm', rain: '% ướt', flame: '% lửa', level: '% ngập', moist: '% ẩm', uvi: 'UVI' }
/** Chuỗi hiển thị số đo của cảm biến. */
export function senseText(v: Record<string, number | boolean>): string {
  return Object.entries(v).map(([k, x]) => k === 'motion' ? (x ? 'Có chuyển động' : 'Đứng yên') : k === 'on' ? (x ? 'Có vật cản' : 'Trống') : `${x} ${UNIT[k] ?? ''}`.trim()).join(' · ')
}
