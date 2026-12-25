// Linh kiện của mạch dưới dạng khối 3D gắn lên mô hình — hiển thị đúng trạng thái đang chạy.
// Mặt linh kiện hướng +Y: gắn lên bề mặt nào thì "nhìn" ra khỏi bề mặt đó.
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import type { Act } from '../partIO'
import { LED_HEX } from '../partIO'
import { partDef, type CircuitPart } from '../iotModel'
import { lcdChars, ssdImageData, tftImageData } from '../wokwiMap'
import type { V3 } from './modelDoc'
import { Ball, Box, Cyl, Glow, Mover, Spinner3D, Text, Torus } from './kit'

const H = Math.PI / 2
export interface PartView {
  part: CircuitPart
  s: V3
  act: Act | null
  running: boolean
  dev: (kind: string) => unknown
  pinLevel: (gpio: number) => number
  /** nhấn/thả phần bấm được (nút, phím, chạm) */
  press?: (down: boolean, key?: string) => void
}
/** Màn hình: ImageData → texture nét, không nội suy. */
function Screen({ img, w, h, y, lit }: { img: ImageData | HTMLCanvasElement | null; w: number; h: number; y: number; lit: boolean }) {
  const tex = useMemo(() => {
    if (!img) return null
    const t = new THREE.Texture(img as unknown as HTMLCanvasElement)
    if (img instanceof ImageData) {
      const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height
      cv.getContext('2d')!.putImageData(img, 0, 0); t.image = cv
    }
    t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true
    return t
  }, [img])
  useEffect(() => () => tex?.dispose(), [tex])
  return <mesh position={[0, y, 0]} rotation={[-H, 0, 0]}><planeGeometry args={[w, h]} />
    {tex ? <meshBasicMaterial key="on" map={tex} toneMapped={false} /> : <meshStandardMaterial key="off" color={lit ? '#101a2c' : '#0a0d12'} roughness={0.2} />}</mesh>
}
function Lcd({ dev, w, h, y, on }: { dev: unknown; w: number; h: number; y: number; on: boolean }) {
  const key = JSON.stringify(dev ?? null)
  const cv = useMemo(() => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 128
    const x = c.getContext('2d')!, chars = lcdChars(JSON.parse(key) ?? undefined)
    x.fillStyle = on ? '#2a62e0' : '#2b3c66'; x.fillRect(0, 0, 512, 128)
    x.font = '600 46px monospace'; x.textAlign = 'center'; x.textBaseline = 'middle'
    for (let i = 0; i < 32; i++) {
      const px = (i % 16) * 31.4 + 5, py = Math.floor(i / 16) * 58 + 8
      x.fillStyle = 'rgba(255,255,255,.07)'; x.fillRect(px, py, 28, 52)
      const ch = chars?.[i]; if (ch && ch > 32) { x.fillStyle = '#fff'; x.fillText(ch === 0xdf ? '°' : String.fromCharCode(ch), px + 14, py + 28) }
    }
    return c
  }, [key, on])
  return <Screen img={cv} w={w} h={h} y={y} lit={on} />
}
const PCB: Record<string, string> = { 'esp32-devkit': '#1d2026', 'arduino-uno': '#0f7f8f', 'arduino-nano': '#1b5f99', l298n: '#a3262b', 'rfid-reader': '#1d5fae', rain: '#24262b', 'soil-cap': '#24262b', mpu6050: '#1d5fae', ssd1306: '#1b4a80', lcd1602: '#1f6f45' }
/** Bo mạch: PCB + hàng chân đúng vị trí sơ đồ (sáng xanh khi GPIO ở mức cao). */
function Pcb({ v, c, y = 0 }: { v: PartView; c?: string; y?: number }) {
  const [w, , d] = v.s, def = partDef(v.part)
  return <><Box s={[w, 0.16, d]} at={[0, y + 0.08, 0]} c={c ?? PCB[v.part.type] ?? '#1d5fae'} m="plastic" />
    {def.pins.map(p => {
      const hi = p.gpio != null && v.running && v.pinLevel(p.gpio) === 1
      return <Box key={p.id} s={[0.13, 0.3, 0.13]} at={[(p.dx / def.w - 0.5) * w * 0.94, y + 0.25, (p.dy / def.h - 0.5) * d * 0.94]} c={hi ? '#2ee56b' : p.role === 'pwr' ? '#c8443f' : p.role === 'gnd' ? '#3a3f48' : '#d8b04a'} m="metal" glow={hi ? 0.8 : 0} shadow={false} />
    })}</>
}
const Tag = ({ t, w, y, z = 0, fg = '#ffffff' }: { t: string; w: number; y: number; z?: number; fg?: string }) => <Text t={t} w={w} h={w * 0.26} at={[0, y, z]} rot={[-H, 0, 0]} fg={fg} />
const KEYS4 = ['1', '2', '3', 'A', '4', '5', '6', 'B', '7', '8', '9', 'C', '*', '0', '#', 'D'], KEYS3 = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#']
/** Vùng bấm được khi vận hành. */
const tap = (v: PartView, key?: string) => v.press ? {
  onPointerDown: (e: { stopPropagation: () => void }) => { e.stopPropagation(); v.press!(true, key) },
  onPointerUp: (e: { stopPropagation: () => void }) => { e.stopPropagation(); v.press!(false, key) },
  onPointerLeave: () => v.press!(false, key),
} : {}

export function PartShape(v: PartView) {
  const { part, s: [w, h, d], act, running } = v, t = part.type, on = act?.on ?? 0
  switch (t) {
    case 'led': case 'ir-led': case 'rgb-led': {
      const base = t === 'rgb-led' ? '#e9edf2' : t === 'ir-led' ? '#5a4a66' : LED_HEX[String(part.props.color ?? 'red')] ?? LED_HEX.red, c = on ? act?.color ?? base : base
      return <><Cyl r={w / 2} h={h * 0.16} at={[0, h * 0.08, 0]} c={c} op={0.92} m="plastic" glow={on} /><Cyl r={w * 0.42} h={h * 0.5} at={[0, h * 0.36, 0]} c={c} op={0.85} m="plastic" glow={on} /><Ball half r={w * 0.42} at={[0, h * 0.6, 0]} c={c} op={0.85} glow={on} /><Glow at={[0, h + 0.4, 0]} c={c} k={t === 'ir-led' ? 0 : on * 0.3} dist={13} /></>
    }
    case 'servo': case 'servo-mg996': {
      const c = t === 'servo' ? '#2464b4' : '#2b2f36', bh = h * 0.76
      return <><Box s={[w, bh, d]} at={[0, bh / 2, 0]} c={c} m="plastic" /><Box s={[w * 1.38, h * 0.09, d]} at={[0, bh * 0.7, 0]} c={c} m="plastic" /><Cyl r={d * 0.45} h={h * 0.14} at={[w * 0.23, bh + h * 0.07, 0]} c={c} m="plastic" />
        <group position={[w * 0.23, h * 0.94, 0]}><Mover v={act?.angle ?? 90} apply={(g, a) => { g.rotation.y = (a - 90) * Math.PI / 180 }}><Cyl r={d * 0.22} h={h * 0.12} c="#f4f6f9" /><Box s={[d * 0.34, 0.14, d * 1.5]} at={[0, 0.08, -d * 0.6]} c="#f4f6f9" m="plastic" /></Mover></group>
        <Text t={t === 'servo' ? 'SG90' : 'MG996R'} w={w * 0.8} h={h * 0.22} at={[0, bh * 0.36, d / 2 + 0.02]} fg="#ffffff" /></>
    }
    case 'dc-motor': return <><group position={[0, h / 2, 0]} rotation={[H, 0, 0]}><Cyl r={w * 0.46} h={d * 0.76} c="#c3c9d4" m="metal" /><Cyl r={w * 0.3} h={0.3} at={[0, -d * 0.4, 0]} c="#24262b" /></group>
      <group position={[0, h / 2, d * 0.38]}><Spinner3D axis="z" speed={act?.speed ?? 0} rate={20}><group rotation={[H, 0, 0]}><Cyl r={0.12} h={d * 0.3} at={[0, d * 0.12, 0]} c="#8a93a5" m="metal" /></group><Box s={[w * 0.7, 0.3, 0.15]} at={[0, 0, d * 0.22]} c="#e8b923" m="plastic" /></Spinner3D></group></>
    case 'stepper': case 'nema17': {
      const body = <><Cyl r={0.25} h={h * 0.3} at={[0, h * 0.86, 0]} c="#c9a24a" m="metal" /><Box s={[w * 0.4, 0.16, 0.24]} at={[w * 0.1, h * 0.95, 0]} c="#ab1f24" m="plastic" /></>
      return <>{t === 'stepper' ? <Cyl r={w / 2} h={h * 0.75} at={[0, h * 0.375, 0]} c="#c3c9d4" m="metal" /> : <Box s={[w, h * 0.75, d]} at={[0, h * 0.375, 0]} c="#2b2f36" m="metal" />}
        {act?.angle != null ? <Mover v={act.angle} apply={(g, a) => { g.rotation.y = -a * Math.PI / 180 }}>{body}</Mover> : <Spinner3D speed={act?.speed ?? 0} rate={6}>{body}</Spinner3D>}</>
    }
    case 'fan': return <><Box s={[w, h * 0.3, d]} at={[0, h * 0.15, 0]} c="#1c1f24" m="plastic" />{[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => <Box key={`${a}${b}`} s={[w * 0.16, h, d * 0.16]} at={[a * w * 0.42, h / 2, b * d * 0.42]} c="#1c1f24" m="plastic" />)}<group position={[0, h * 0.5, 0]}><Torus r={w * 0.47} t={h * 0.2} rot={[H, 0, 0]} c="#1c1f24" /></group>
      <group position={[0, h * 0.65, 0]}><Spinner3D speed={act?.speed ?? 0} rate={26}><Cyl r={w * 0.13} h={h * 0.5} c="#3d434e" />{Array.from({ length: 7 }, (_, i) => <group key={i} rotation={[0, i * 0.8976, 0]}><Box s={[w * 0.3, 0.1, w * 0.15]} at={[w * 0.27, 0, 0]} rot={[0.5, 0, 0]} c="#3d434e" m="plastic" /></group>)}</Spinner3D></group></>
    case 'pump': return <><group position={[0, h * 0.45, 0]} rotation={[H, 0, 0]}><Cyl r={w * 0.42} h={d * 0.7} c="#f1f3f6" m="plastic" /><Cyl r={w * 0.46} h={d * 0.2} at={[0, d * 0.36, 0]} c="#2c6fb3" m="plastic" /></group><Cyl r={0.35} h={h * 0.4} at={[0, h * 0.82, d * 0.36]} c="#2c6fb3" m="plastic" open /><Ball r={0.18} at={[0, h * 0.9, -d * 0.1]} c={on ? '#3aa7ff' : '#5d6779'} glow={on} /></>
    case 'buzzer': return <><Cyl r={w / 2} h={h} at={[0, h / 2, 0]} c="#1c1f24" m="plastic" /><Cyl r={w * 0.13} h={0.04} at={[0, h, 0]} c={on ? '#ffb627' : '#000000'} glow={on} />{on > 0 && [0.6, 1].map(k => <Torus key={k} r={w * k} t={0.05} at={[0, h + k * 0.7, 0]} rot={[H, 0, 0]} c="#ffb627" glow={0.7} />)}</>
    case 'speaker': return <><Cyl r={w * 0.3} r2={w / 2} h={h * 0.8} at={[0, h * 0.4, 0]} c="#3d434e" m="metal" /><Cyl r={w * 0.46} h={0.12} at={[0, h * 0.84, 0]} c="#1c1f24" /><Ball half r={w * 0.18} at={[0, h * 0.86, 0]} c={on ? '#ffb627' : '#5d6779'} glow={on * 0.6} /></>
    case 'relay': case 'relay-2': case 'relay-4': {
      const n = t === 'relay' ? 1 : t === 'relay-2' ? 2 : 4
      return <><Pcb v={v} />{Array.from({ length: n }, (_, i) => <Box key={i} s={[Math.min(1.7, w / n * 0.8), h * 0.8, 1.9]} at={[(i + 0.5) * w / n - w / 2, h * 0.5, 0]} c="#2464b4" m="plastic" />)}<Box s={[w * 0.9, 0.9, 0.9]} at={[0, 0.6, -d * 0.39]} c="#1f9a5e" m="plastic" /><Ball r={0.17} at={[w * 0.32, 0.3, d * 0.33]} c={on ? '#ff3b4e' : '#5a2428'} glow={on} /></>
    }
    case 'ultrasonic': return <><Pcb v={v} />{[-1, 1].map(s => <group key={s}><Cyl r={0.8} h={h - 0.2} at={[s * w * 0.29, h / 2 + 0.05, -d * 0.02]} c="#c3c9d4" m="metal" /><Cyl r={0.66} h={0.06} at={[s * w * 0.29, h - 0.02, -d * 0.02]} c="#2b2f36" /></group>)}<Tag t="HC-SR04" w={w * 0.24} y={0.18} /></>
    case 'pir': return <><Pcb v={v} c="#1f7a4a" /><Cyl r={w * 0.48} h={0.4} at={[0, 0.36, 0]} c="#f7f7f4" m="plastic" /><Ball half r={w * 0.46} sc={[1, (h - 0.5) / (w * 0.46), 1]} at={[0, 0.5, 0]} c={part.props.motion && running ? '#ffd9a0' : '#fbfbf8'} glow={part.props.motion && running ? 0.5 : 0} glowColor="#ff9a2a" /></>
    case 'button': case 'button-6': return <><Box s={[w, h * 0.5, d]} at={[0, h * 0.25, 0]} c="#24262b" m="plastic" /><group {...tap(v)}><Cyl r={w * 0.32} h={h * 0.5} at={[0, h * 0.72, 0]} c="#d3222b" m="plastic" /></group></>
    case 'touch': return <><Pcb v={v} c="#a3262b" /><group {...tap(v)}><Cyl r={w * 0.3} h={0.12} at={[0, 0.2, -d * 0.1]} c="#f1d27a" m="metal" /></group></>
    case 'keypad': case 'keypad-3x4': {
      const ks = t === 'keypad' ? KEYS4 : KEYS3, nc = t === 'keypad' ? 4 : 3
      return <><Box s={[w, h * 0.5, d]} at={[0, h * 0.25, 0]} c="#24262b" m="plastic" />{ks.map((k, i) => { const x = ((i % nc) + 0.5) / nc * w * 0.9 - w * 0.45, z = (Math.floor(i / nc) + 0.5) / 4 * d * 0.9 - d * 0.45
        return <group key={k} position={[x, 0, z]} {...tap(v, k)}><Box s={[w / nc * 0.68, h * 0.6, d * 0.16]} at={[0, h * 0.55, 0]} c={/[A-D*#]/.test(k) ? '#c3272e' : '#2c6fb3'} m="plastic" /><Text t={k} w={0.9} h={0.9} at={[0, h * 0.87, 0]} rot={[-H, 0, 0]} fg="#ffffff" /></group> })}</>
    }
    case 'lcd1602': return <><Pcb v={v} /><Box s={[w * 0.9, h * 0.6, d * 0.68]} at={[0, h * 0.45, 0]} c="#24262b" m="metal" /><Lcd dev={v.dev('lcd')} on={running} w={w * 0.8} h={d * 0.46} y={h * 0.76} /></>
    case 'ssd1306': { const x = v.dev('disp'); return <><Pcb v={v} /><Box s={[w * 0.96, 0.18, d * 0.66]} at={[0, 0.25, 0]} c="#0b0e13" m="plastic" /><Oled hex={typeof x === 'string' ? x : ''} w={w * 0.88} h={w * 0.44} y={0.36} lit={running} /></> }
    case 'st7735': case 'ili9341': { const x = v.dev('tft'), [pw, ph] = t === 'st7735' ? [128, 160] : [240, 320]; return <><Pcb v={v} c="#a3262b" /><Tft hex={typeof x === 'string' ? x : ''} pw={pw} ph={ph} w={Math.min(w * 0.9, d * 0.86 * pw / ph)} h={Math.min(d * 0.86, w * 0.9 * ph / pw)} y={0.3} lit={running} /></> }
    case 'ws2812': case 'led-ring': case 'led-matrix-ws': {
      const arr = v.dev('ws') as number[] | undefined, n = t === 'led-ring' ? 12 : t === 'led-matrix-ws' ? 64 : Math.max(1, Math.min(60, Number(part.props.leds ?? 8)))
      return <>{t === 'led-ring' ? <Torus r={w * 0.4} t={0.18} at={[0, 0.1, 0]} rot={[H, 0, 0]} c="#1c1f24" /> : <Box s={[w, 0.16, t === 'ws2812' ? Math.min(d, 1.2) : d]} at={[0, 0.08, 0]} c="#1c1f24" m="plastic" />}
        {Array.from({ length: n }, (_, i) => {
          const c = arr?.[i] ?? 0, a = i / n * Math.PI * 2, row = Math.floor(i / 8), col = row % 2 ? 7 - i % 8 : i % 8
          const at: V3 = t === 'led-ring' ? [Math.sin(a) * w * 0.4, 0.28, -Math.cos(a) * w * 0.4] : t === 'ws2812' ? [((i + 0.5) / n - 0.5) * w * 0.96, 0.2, 0] : [((col + 0.5) / 8 - 0.5) * w * 0.95, 0.2, ((row + 0.5) / 8 - 0.5) * d * 0.95]
          const q = Math.min(0.5, t === 'led-ring' ? w * 0.15 : w / (t === 'ws2812' ? n : 8) * 0.7)
          return <Box key={i} s={[q, 0.12, q]} at={at} c={c && running ? `#${(c & 0xffffff).toString(16).padStart(6, '0')}` : '#e9edf2'} glow={c && running ? 1 : 0} shadow={false} />
        })}</>
    }
    case 'dht22': return <><Box s={[w, h * 0.85, d * 0.82]} at={[0, h * 0.42, -d * 0.09]} c="#f7f7f4" m="plastic" />{Array.from({ length: 5 }, (_, i) => <Box key={i} s={[w * 0.74, 0.06, d * 0.06]} at={[0, h * 0.86, -d * 0.38 + i * d * 0.13]} c="#9aa2b0" shadow={false} />)}{[-1, -0.33, 0.33, 1].map(k => <Box key={k} s={[0.07, 0.07, d * 0.2]} at={[k * w * 0.3, 0.2, d * 0.4]} c="#c3c9d4" m="metal" />)}</>
    case 'soil': case 'soil-cap': case 'water': return <><Box s={[w, h * 0.7, d * 0.36]} at={[0, h * 0.35, -d * 0.32]} c={t === 'soil-cap' ? '#24262b' : t === 'water' ? '#b3222a' : '#1f4f8a'} m="plastic" />
      {t === 'soil' ? [-1, 1].map(s => <Box key={s} s={[w * 0.28, h * 0.6, d * 0.64]} at={[s * w * 0.3, h * 0.3, d * 0.18]} c="#c9cdd4" m="metal" />) : <Box s={[w * 0.86, h * 0.6, d * 0.64]} at={[0, h * 0.3, d * 0.18]} c={t === 'water' ? '#b3222a' : '#24262b'} m="plastic" />}
      {t === 'water' && [0, 1, 2, 3, 4, 5].map(i => <Box key={i} s={[0.12, 0.05, d * 0.58]} at={[(i - 2.5) * w * 0.14, h * 0.64, d * 0.18]} c="#d8dce4" m="metal" shadow={false} />)}<Box s={[w * 0.5, 0.4, 0.35]} at={[0, h * 0.7, -d * 0.44]} c="#15171b" /></>
    case 'rain': return <><Box s={[w, 0.16, d]} at={[0, 0.08, 0]} c="#24262b" m="plastic" />{Array.from({ length: 11 }, (_, i) => <Box key={i} s={[w * 0.05, 0.05, d * 0.86]} at={[(i - 5) * w * 0.085, 0.18, (i % 2 ? 1 : -1) * d * 0.03]} c="#cfd4dd" m="metal" shadow={false} />)}</>
    case 'ir-obstacle': case 'flame': return <><Pcb v={v} />{(t === 'flame' ? [0] : [-1, 1]).map(s => <group key={s} position={[s * w * 0.24, 0.16, -d * 0.36]}><Cyl r={0.25} h={h * 0.55} at={[0, h * 0.27, 0]} c={s > 0 || t === 'flame' ? '#1c1f24' : '#dfe6ee'} m="plastic" /><Ball half r={0.25} at={[0, h * 0.54, 0]} c={s > 0 || t === 'flame' ? '#1c1f24' : '#dfe6ee'} /></group>)}<Box s={[0.6, 0.45, 0.6]} at={[0, 0.38, d * 0.05]} c="#2c6fb3" m="plastic" /><Ball r={0.11} at={[w * 0.3, 0.25, d * 0.3]} c={part.props.on && running ? '#2ee56b' : '#2f4a38'} glow={part.props.on && running ? 1 : 0} /></>
    case 'mq2': case 'mq3': case 'mq5': case 'mq7': case 'mq9': case 'mq135': { const r = Math.min(w, d) * 0.4; return <><Pcb v={v} /><Cyl r={r} h={0.9} at={[0, 0.6, 0]} c="#e07b2c" m="plastic" /><Cyl r={r * 0.82} h={0.8} at={[0, 1.4, 0]} c="#aab2bf" m="metal" /><Tag t={t.toUpperCase().replace('MQ', 'MQ-')} w={r * 1.3} y={1.82} fg="#24262b" /></> }
    case 'ldr': return <><Cyl r={w / 2} h={0.2} at={[0, h * 0.8, 0]} c="#e2c9a0" m="plastic" />{[-0.3, 0, 0.3].map(k => <Box key={k} s={[w * 0.7, 0.03, 0.05]} at={[0, h * 0.8 + 0.11, k * w * 0.7]} c="#b3422f" shadow={false} />)}{[-1, 1].map(s => <Cyl key={s} r={0.03} h={h * 0.7} at={[s * 0.12, h * 0.35, 0]} c="#c3c9d4" m="metal" seg={6} />)}</>
    case 'rfid-card': return <group {...tap(v)}><Box s={[w, h, d]} at={[0, h / 2, 0]} c="#ffffff" m="plastic" /><Box s={[w, 0.02, d * 0.24]} at={[0, h + 0.01, -d * 0.3]} c="#ab1f24" shadow={false} /><Tag t="THẺ RFID" w={w * 0.5} y={h + 0.03} fg="#24262b" /></group>
    case 'ir-remote': return <><Box s={[w, h, d]} at={[0, h / 2, 0]} c="#24262b" m="plastic" />{Array.from({ length: 21 }, (_, i) => <Cyl key={i} r={0.36} h={0.12} at={[((i % 3) - 1) * w * 0.28, h, -d * 0.4 + Math.floor(i / 3) * d * 0.125]} c={i < 3 ? '#d3222b' : '#e9edf2'} seg={12} />)}</>
    case 'bat9v': return <><Box s={[w, h, d * 0.94]} at={[0, h / 2, 0]} c="#24262b" m="metal" /><Box s={[w + 0.02, h + 0.02, d * 0.3]} at={[0, h / 2, d * 0.28]} c="#d8923a" m="metal" /><Tag t="9V" w={w * 0.7} y={h + 0.03} /></>
    case 'holder-aa': return <><Box s={[w, 0.5, d]} at={[0, 0.25, 0]} c="#1c1f24" m="plastic" />{[0, 1, 2, 3].map(i => <group key={i} position={[(i - 1.5) * w * 0.235, 0.9, 0]} rotation={[H, 0, 0]}><Cyl r={0.68} h={d * 0.84} c={i % 2 ? '#2f9e63' : '#c8a63a'} m="metal" /></group>)}</>
    case 'solar': return <><Box s={[w, h * 0.6, d]} at={[0, h * 0.3, 0]} c="#17305e" m="metal" />{[-0.3, 0, 0.3].map(k => <Box key={k} s={[0.06, 0.03, d * 0.94]} at={[k * w, h * 0.62, 0]} c="#cfd8e6" shadow={false} />)}</>
    case 'resistor': case 'diode': return <group position={[0, h / 2, 0]} rotation={[0, 0, H]}><Cyl r={h * 0.4} h={w * 0.7} c={t === 'diode' ? '#1c1f24' : '#e2c08c'} />{(t === 'diode' ? [0.22] : [-0.2, 0, 0.2]).map((k, i) => <Cyl key={k} r={h * 0.42} h={w * 0.07} at={[0, k * w, 0]} c={t === 'diode' ? '#e9edf2' : ['#e07b2c', '#e07b2c', '#7a4a1c'][i]} />)}<Cyl r={0.03} h={w * 1.3} c="#c3c9d4" m="metal" seg={6} /></group>
    case 'capacitor': return <><Cyl r={w / 2} h={h} at={[0, h / 2, 0]} c="#1f3f73" m="plastic" /><Cyl r={w * 0.46} h={0.03} at={[0, h, 0]} c="#c3c9d4" m="metal" /></>
    case 'tmp36': case 'lm35': case 'ds18b20': case 'hall': case 'transistor-npn': case 'transistor-pnp': return <><Cyl r={w / 2} h={h} at={[0, h / 2, 0]} c="#1c1f24" m="plastic" /><Box s={[w * 0.9, h * 0.98, w * 0.3]} at={[0, h / 2, w * 0.35]} c="#2b2f36" m="plastic" /></>
    case 'esp32-devkit': return <><Pcb v={v} /><Box s={[w * 0.62, 0.32, d * 0.36]} at={[0, 0.32, -d * 0.2]} c="#c3c9d4" m="metal" /><Tag t="ESP32" w={w * 0.44} y={0.5} z={-d * 0.2} fg="#3d434e" /><Box s={[0.8, 0.35, 0.6]} at={[0, 0.33, d * 0.46]} c="#aab2bf" m="metal" /><Ball r={0.1} at={[w * 0.18, 0.22, d * 0.2]} c={running && v.pinLevel(2) === 1 ? '#3d8bff' : '#22324a'} glow={running && v.pinLevel(2) === 1 ? 1 : 0} /></>
    case 'arduino-uno': case 'arduino-nano': return <><Pcb v={v} />{t === 'arduino-uno' ? <><Box s={[1.6, 1.1, 1.2]} at={[-w * 0.42, 0.7, -d * 0.24]} c="#c3c9d4" m="metal" /><Box s={[1.4, 1.1, 0.9]} at={[-w * 0.42, 0.7, d * 0.34]} c="#1c1f24" m="plastic" /></> : <Box s={[0.8, 0.4, 0.7]} at={[-w * 0.44, 0.35, 0]} c="#c3c9d4" m="metal" />}<Box s={[w * 0.36, 0.35, d * 0.14]} at={[w * 0.12, 0.33, d * 0.12]} c="#1c1f24" m="plastic" /><Tag t={t === 'arduino-uno' ? 'UNO' : 'NANO'} w={w * 0.24} y={0.18} z={-d * 0.1} /><Ball r={0.1} at={[-w * 0.1, 0.22, -d * 0.24]} c={running && v.pinLevel(13) === 1 ? '#ffb627' : '#4a3a1c'} glow={running && v.pinLevel(13) === 1 ? 1 : 0} /></>
    default: return <><Pcb v={v} /><Box s={[w * 0.4, 0.2, d * 0.24]} at={[0, 0.26, -d * 0.1]} c="#1c1f24" m="plastic" /><Tag t={partDef(part).name} w={w * 0.86} y={0.18} z={d * 0.16} /></>
  }
}
function Oled({ hex, ...r }: { hex: string; w: number; h: number; y: number; lit: boolean }) { const img = useMemo(() => hex ? ssdImageData(hex) : null, [hex]); return <Screen img={img} {...r} /> }
function Tft({ hex, pw, ph, ...r }: { hex: string; pw: number; ph: number; w: number; h: number; y: number; lit: boolean }) { const img = useMemo(() => hex ? tftImageData(hex, pw, ph) : null, [hex, pw, ph]); return <Screen img={img} {...r} /> }
