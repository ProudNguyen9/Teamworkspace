// Cầu nối giữa Cú Trí Tuệ và IoT Lab: thực thi các công cụ iot_* theo "ý nghĩa" (đặt linh kiện, nối chân, sửa code,
// chạy mô phỏng...) qua đúng đường xử lý của người dùng (commitCircuit, Monaco, run/stop), đồng thời cho con trỏ ảo
// diễn lại thao tác kéo thả / nối dây / gõ code để người dùng nhìn thấy.
import { create } from 'zustand'
import type { AiClientToolCall, AiClientToolResult } from '../../features/assistant/assistant.types'
import {
  highlightRect, moveCursorTo, rippleAt, setCursorHolding, setCursorLabel, setCursorTether, showCursor,
} from '../../features/assistant/agent/cursor'
import { isInsideAiUi, prefersReducedMotion, sleep } from '../../features/assistant/agent/dom'
import { registerSurface, type SurfaceRuntime } from '../../features/assistant/agent/registry'
import {
  ANALOG_FEEDS, I2C_FEEDS, I2C_SENSOR_ADDR, PART_DEFS, WIRE_COLORS, adcChannelOf, boardGpioFor, buildNets, freeSpot,
  isBoardPart, netOf, partDef, pinPos, resolveOverlaps,
  type CircuitDoc, type CircuitPart, type CircuitPin, type Net, type PinDef,
} from './iotModel'
import { IOT_LABS, type LabCheck } from './iotLabs'
import { MODEL_LABS } from './modelLabs'
import { buildSimSpec } from './simSpec'
import type { PinTrace } from './LogicAnalyzer'
import type { PartEnv } from './partIO'
import type { ModelWorld } from './model3d/useModelWorld'
import { emptyModel, round, type ModelDoc, type V3 } from './model3d/modelDoc'
import { rewire, suggestPins } from './model3d/hub'
import { flip, placed, SENSES } from './model3d/world'
import {
  applyModelOp, describeModelCatalog, describeModelDoc, describeModelLive, modelOverviewLine, validateModelBatch,
  type ModelOp, type ModelVisual,
} from './model3d/agentModelOps'

const ALL_LABS = [...IOT_LABS, ...MODEL_LABS]

export type IotSimStatus = 'idle' | 'building' | 'running' | 'failed' | 'stopped'
export type IotBenchView = 'circuit' | 'model' | 'both'
export type IotCamView = 'iso' | 'top' | 'front' | 'side' | 'focus'
export type IotAgentStage = '2d-circuit' | '2d-code' | '2d-run' | '3d-build' | '3d-run' | null

/** Tay cầm điều khiển Xưởng mô hình 3D do ModelStudio đăng ký (giữ Three.js lazy-load). */
export interface ModelStudioHandle {
  setCamera: (v: IotCamView, opts?: { zoom?: number; yawDeg?: number; focusIds?: string[] }) => void
  setLiftRoof: (v: boolean) => void
  setShowWires: (v: boolean) => void
  setInspector: (v: boolean) => void
  setCut: (cut: { axis: 'x' | 'y' | 'z'; at?: number; flip?: boolean } | null) => void
  setWalk: (on: boolean, at?: V3 | null) => void
  project3D: (p: V3) => { x: number; y: number } | null
  pulseItems: (ids: string[]) => void
  dom: () => HTMLElement | null
}

let modelStudio: ModelStudioHandle | null = null
export function setModelStudioHandle(handle: ModelStudioHandle | null) {
  modelStudio = handle
}

/** Những gì IotLabPage cho agent dùng — cập nhật mỗi lần render nên luôn phản ánh trạng thái mới nhất. */
export interface IotLabHandles {
  projectName: string
  view: 'lab' | 'wiki' | 'tasks'
  showLab: () => void
  ensurePanes: () => void
  showPanel: (panel: 'serial' | 'build' | 'pins' | 'grade') => void

  circuit: () => CircuitDoc
  commitCircuit: (doc: CircuitDoc) => void
  replaceCircuit: (doc: CircuitDoc) => void
  undo: () => boolean
  redo: () => boolean

  files: () => Record<string, string>
  activeFile: () => string
  openFile: (name: string) => void
  createFile: (name: string) => string | null
  removeFile: (name: string) => string | null
  /** ghi thẳng state khi Monaco chưa sẵn sàng (khung code đang thu gọn) */
  setActiveContent: (content: string) => void
  libs: () => string
  setLibs: (value: string) => void
  restore: (snapshot: IotRestorePoint) => void

  status: IotSimStatus
  engine: 'qemu' | 'avr'
  busy: boolean
  dirty: boolean
  conflict: boolean
  boardMode: 'sim' | 'real'
  labId: string | null
  run: () => Promise<void>
  stop: () => Promise<void>
  save: () => Promise<'ok' | 'conflict' | 'error'>
  loadLab: (id: string) => boolean
  showGrade: (labId: string, results: { desc: string; pass: boolean }[]) => void

  buildLog: string
  serial: string
  pinStates: Record<number, number>
  traces: PinTrace[]
  mqttLog: { t: string; p: string; ts: number; self?: boolean }[]
  netVolt: (ref: CircuitPin) => number | null

  injectPin: (gpio: number, level: number | null) => void
  pinCommand: (cmd: string) => void
  writeSerial: (text: string) => Promise<void>
  mqttPublish: (topic: string, payload: string) => void
  keypad: (ref: { part: string; row: string; col: string }, down: boolean) => void
  irRemote: (code: number) => void
  rfidTap: (cardId: string, uid: string) => void

  bench: IotBenchView
  setBench: (v: IotBenchView) => void
  zen: boolean
  setZen: (v: boolean) => void
  setZenLog: (v: boolean) => void
  stage: IotAgentStage
  setStage: (v: IotAgentStage) => void
  needsRecompile: () => boolean
  operate: boolean
  setOperate: (v: boolean) => void
  modelSel: string[]
  setModelSel: (ids: string[]) => void
  world: ModelWorld
  partEnv: PartEnv
}

/** Trình soạn thảo code (Monaco) do SketchEditor đăng ký — giao diện tối thiểu để không kéo monaco vào lõi agent. */
export interface SketchEditorHandle {
  getValue: () => string
  /** thay toàn bộ nội dung, có ghi vào lịch sử hoàn tác của trình soạn thảo */
  replaceAll: (text: string) => void
  /** nối thêm vào cuối */
  append: (text: string) => void
  /** thay một khoảng dòng (1-based, bao gồm) */
  replaceLines: (fromLine: number, toLine: number, text: string) => void
  /** thay đoạn [startOffset, endOffset) */
  replaceRange: (startOffset: number, endOffset: number, text: string) => void
  revealLine: (line: number) => void
  dom: () => HTMLElement | null
}

let sketchEditor: SketchEditorHandle | null = null
export function setSketchEditorHandle(handle: SketchEditorHandle | null) {
  sketchEditor = handle
}

export interface IotRestorePoint {
  circuit: CircuitDoc
  files: Record<string, string>
  activeFile: string
  libs: string
  at: number
}

/** Điểm khôi phục "trước khi Cú thao tác" — IotLabPage hiện banner khi có. */
export const useIotAgentState = create<{ restorePoint: IotRestorePoint | null; changes: number; clear: () => void }>(set => ({
  restorePoint: null,
  changes: 0,
  clear: () => set({ restorePoint: null, changes: 0 }),
}))

// ------------------------------------------------------------------ danh mục

/** Thuộc tính chỉnh được của các linh kiện hay dùng (đặt qua iot_circuit set_prop hoặc iot_interact set_value). */
const PROP_HINTS: Record<string, string> = {
  led: 'color: red|green|blue|yellow',
  'rgb-led': '(không có)',
  resistor: 'ohms: số ôm (mặc định 330)',
  ultrasonic: 'distance: khoảng cách cm (2–200)',
  dht22: 'temp: °C (-10–80), hum: % (0–100)',
  pot: 'value: 0–100 (%)',
  'slide-pot': 'value: 0–100 (%)',
  ldr: 'lux: cường độ sáng (LƯU Ý CỰC TÍNH: nối 1→3V3, 2→GPIO analog thì trời tối → điện áp CAO analogRead > 2500, trời sáng → thấp!)',
  tmp36: 'temp: °C',
  lm35: 'temp: °C',
  mq2: 'ppm: nồng độ khí',
  soil: 'moist: độ ẩm % (0–100)',
  joystick: 'jx, jy: 0–100',
  mpu6050: 'ax, ay, az: -100–100 (% của 1g)',
  'rfid-card': 'uid: 8 ký tự hex, ví dụ A1B2C3D4',
  touch: 'on: true|false', tilt: 'on: true|false', hall: 'on: true|false', reed: 'on: true|false',
  'ir-obstacle': 'on: true|false', track: 'on: true|false',
  ds18b20: 'temp: °C', hx711: 'w: khối lượng gram',
}

const IR_BUTTONS: Record<string, number> = {
  PWR: 0xFFA25D, MODE: 0xFF629D, 'VOL+': 0xFF906F, 'VOL-': 0xFFA857, 'VOL−': 0xFFA857,
  1: 0xFF30CF, 2: 0xFF18E7, 3: 0xFF7A85, 4: 0xFF10EF, 5: 0xFF38C7, 6: 0xFF5AA5, 7: 0xFF42BD, 8: 0xFF4AB5,
}

const KEYS_4X4 = ['1', '2', '3', 'A', '4', '5', '6', 'B', '7', '8', '9', 'C', '*', '0', '#', 'D']
const KEYS_3X4 = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#']

let paletteNames: Record<string, string> = {}
/** IotLabPage truyền bảng tên tiếng Việt của bảng chọn linh kiện. */
export function setIotPaletteNames(names: Record<string, string>) {
  paletteNames = names
}

function partDisplayName(type: string): string {
  return paletteNames[type] ?? PART_DEFS[type]?.name ?? type
}

function describePins(pins: PinDef[]): string {
  return pins.map(p => {
    const tags: string[] = []
    if (p.role === 'gnd') tags.push('GND')
    else if (p.role === 'pwr') tags.push('nguồn')
    if (p.gpio != null) tags.push(`gpio ${p.gpio}`)
    const label = p.label && p.label !== p.id ? ` "${p.label}"` : ''
    return `${p.id}${label}${tags.length ? ` (${tags.join(', ')})` : ''}`
  }).join(', ')
}

function catalog(args: Record<string, unknown>): Outcome {
  const kind = typeof args.kind === 'string' && args.kind.trim() ? args.kind.trim().toLowerCase() : 'parts'
  const query = typeof args.query === 'string' ? args.query.trim().toLowerCase() : ''
  const types = Array.isArray(args.types) ? (args.types as unknown[]).map(t => String(t).trim()).filter(Boolean) : []

  if (kind === 'model_items' || kind === 'templates' || kind === 'materials') {
    const r = describeModelCatalog({
      kind,
      query: typeof args.query === 'string' ? args.query : undefined,
      category: typeof args.category === 'string' ? args.category : undefined,
      types,
    })
    return ok(r.summary, r.output)
  }

  if (kind === 'labs') {
    const hits = ALL_LABS.filter(l => !query || `${l.id} ${l.name} ${l.desc}`.toLowerCase().includes(query))
    const lines = hits.map(l => {
      const has3D = MODEL_LABS.some(m => m.id === l.id)
      return `- ${l.id}${has3D ? ' [3D]' : ''} — ${l.name}: ${l.desc}${l.checks?.length ? ` (${l.checks.length} tiêu chí chấm)` : ''}`
    })
    return ok(
      `Danh sách ${hits.length} bài lab mẫu`,
      `${lines.join('\n') || '(Không có bài lab khớp.)'}\nDùng iot_sim với action="load_lab" và labId="..." để nạp (hệ thống sẽ hỏi người dùng).`,
    )
  }

  if (types.length) {
    const lines: string[] = []
    for (const t of types.slice(0, 10)) {
      const def = PART_DEFS[t]
      if (!def) {
        const near = Object.keys(PART_DEFS).filter(k => k.includes(t.toLowerCase()) || t.toLowerCase().includes(k)).slice(0, 6)
        lines.push(`${t}: KHÔNG có loại này.${near.length ? ` Gần giống: ${near.join(', ')}` : ' Gọi iot_catalog với query để tìm.'}`)
        continue
      }
      lines.push(`${t} — ${partDisplayName(t)} | mô phỏng: ${def.fidelity === 'real' ? 'thật' : 'hành vi (gần đúng)'} | kích thước ${def.w}×${def.h}`)
      lines.push(`  chân: ${describePins(def.pins) || '(không có chân)'}`)
      if (PROP_HINTS[t]) lines.push(`  thuộc tính: ${PROP_HINTS[t]}`)
    }
    return ok(`Chi tiết ${types.length} loại linh kiện`, lines.join('\n'))
  }

  const all = Object.keys(PART_DEFS)
  const hits = query
    ? all.filter(t => t.includes(query) || partDisplayName(t).toLowerCase().includes(query) || PART_DEFS[t].name.toLowerCase().includes(query))
    : all
  if (!hits.length) return ok(`Không có linh kiện khớp "${query}"`, `Không tìm thấy linh kiện khớp "${query}". Thử từ khóa khác hoặc gọi iot_catalog không tham số để xem toàn bộ.`)
  const shown = hits.slice(0, 140)
  const text = shown.map(t => `${t} (${partDisplayName(t)})`).join('; ')
  return ok(
    `Danh mục: ${hits.length} loại${query ? ` khớp "${query}"` : ''}`,
    `${hits.length} loại linh kiện${query ? ` khớp "${query}"` : ''}: ${text}${hits.length > shown.length ? ' …' : ''}\nGọi iot_catalog với types=[...] để lấy tên chân chính xác trước khi nối dây.`,
  )
}

// ------------------------------------------------------------------ tiện ích kết quả

type Outcome = { success: boolean; summary: string; output: string }
const ok = (summary: string, output: string): Outcome => ({ success: true, summary, output: `${summary}\n${output}` })
const fail = (summary: string, output?: string): Outcome => ({ success: false, summary, output: output ? `${summary}\n${output}` : summary })

function tailLines(text: string, n: number): string {
  const lines = text.replace(/\r/g, '').split('\n')
  while (lines.length && !lines[lines.length - 1].trim()) lines.pop()
  return lines.slice(-n).join('\n')
}

function clip(text: string, max: number): string {
  return text.length <= max ? text : `${text.slice(0, max)}\n…(đã rút gọn)`
}

function nextFrames(n = 2): Promise<void> {
  return new Promise(resolve => {
    const step = (left: number) => (left <= 0 ? resolve() : requestAnimationFrame(() => step(left - 1)))
    step(n)
  })
}

// ------------------------------------------------------------------ đọc trạng thái

function refStr(p: CircuitPin): string { return `${p.part}:${p.pin}` }

function boardOf(doc: CircuitDoc): CircuitPart | undefined {
  return doc.parts.find(p => isBoardPart(p.type))
}

function netSummary(doc: CircuitDoc, nets: Map<string, Net>): string[] {
  const board = boardOf(doc)
  if (!board) return []
  const lines: string[] = []
  for (const net of nets.values()) {
    const boardPins = net.pins.filter(p => p.part === board.id)
    const others = net.pins.filter(p => p.part !== board.id)
    if (!boardPins.length || !others.length) continue
    lines.push(`${boardPins.map(p => p.pin).join('+')} ↔ ${others.map(refStr).join(', ')}`)
  }
  return lines
}

function unconnectedPins(doc: CircuitDoc): string[] {
  const used = new Set<string>()
  for (const w of doc.wires) { used.add(refStr(w.a)); used.add(refStr(w.b)) }
  const out: string[] = []
  for (const part of doc.parts) {
    if (isBoardPart(part.type)) continue
    for (const pin of partDef(part).pins) if (!used.has(`${part.id}:${pin.id}`)) out.push(`${part.id}:${pin.id}`)
  }
  return out
}

function circuitText(doc: CircuitDoc): string {
  if (!doc.parts.length) return 'Mạch đang TRỐNG (chưa có linh kiện nào).'
  const nets = buildNets(doc)
  const lines: string[] = []
  const board = boardOf(doc)
  lines.push(`Board: ${board ? `${board.id} (${board.type})` : 'CHƯA có board vi điều khiển'}`)
  lines.push(`Linh kiện (${doc.parts.length}): ${doc.parts.map(p => {
    const props = Object.keys(p.props ?? {}).length ? ` ${JSON.stringify(p.props)}` : ''
    return `${p.id}=${p.type}${props}@(${p.x},${p.y})`
  }).join('; ')}`)
  lines.push(`Dây (${doc.wires.length}): ${doc.wires.map(w => `${refStr(w.a)}—${refStr(w.b)}`).join('; ') || '(chưa nối dây)'}`)
  const ns = netSummary(doc, nets)
  if (ns.length) lines.push(`Board nối tới: ${ns.join(' | ')}`)
  const un = unconnectedPins(doc)
  if (un.length) lines.push(`Chân linh kiện chưa nối: ${un.slice(0, 30).join(', ')}${un.length > 30 ? ' …' : ''}`)
  const spec = buildSimSpec(doc, nets)
  if (spec.warnings.length) lines.push(`Cảnh báo mạch: ${spec.warnings.join(' | ')}`)
  return lines.join('\n')
}

function statusText(h: IotLabHandles): string {
  const label: Record<IotSimStatus, string> = {
    idle: 'chưa chạy', building: 'đang biên dịch', running: 'đang chạy', failed: 'lỗi (xem build_log)', stopped: 'đã dừng',
  }
  return `Mô phỏng: ${label[h.status]}${h.status === 'running' ? ` (engine ${h.engine})` : ''} | chế độ: ${h.boardMode === 'real' ? 'board thật' : 'mô phỏng'} | thay đổi chưa lưu: ${h.dirty ? 'có' : 'không'}${h.conflict ? ' | XUNG ĐỘT: thành viên khác vừa lưu bản mới' : ''}${h.labId ? ` | bài lab đang nạp: ${h.labId}` : ''}`
}

function filesText(h: IotLabHandles): string {
  const files = h.files()
  const active = h.activeFile()
  const list = Object.entries(files).map(([name, content]) => `${name} (${content ? content.split('\n').length : 0} dòng)${name === active ? ' [đang mở]' : ''}`)
  return `File: ${list.join('; ')} | thư viện: ${h.libs().trim() || '(không)'}`
}

function pinsText(h: IotLabHandles): string {
  const doc = h.circuit()
  const board = boardOf(doc)
  if (!board) return 'Chưa có board nên chưa có mức chân.'
  const nets = buildNets(doc)
  const used = new Set<number>()
  for (const net of nets.values()) {
    if (net.pins.some(p => p.part !== board.id)) net.gpios.forEach(g => used.add(g))
  }
  const rows = [...used].sort((a, b) => a - b).map(g => {
    const changes = h.traces.filter(t => t.gpio === g).length
    return `GPIO${g}=${h.pinStates[g] ?? '?'}${changes ? ` (đổi mức ${changes} lần)` : ''}`
  })
  return rows.length ? `Mức chân đang dùng: ${rows.join(', ')}` : 'Chưa có chân GPIO nào được nối.'
}

function numberedCode(content: string, from: number, to: number): string {
  const lines = content.split('\n')
  const a = Math.max(1, from)
  const b = Math.min(lines.length, to)
  const out: string[] = []
  for (let i = a; i <= b; i += 1) out.push(`${String(i).padStart(3, ' ')}| ${lines[i - 1]}`)
  return out.join('\n')
}

function gradeChecks(h: IotLabHandles, checks: LabCheck[]): { desc: string; pass: boolean }[] {
  const seen = (gpio: number, v: number) => h.pinStates[gpio] === v || h.traces.some(e => e.gpio === gpio && e.v === v)
  return checks.map(c => {
    let pass = false
    if (c.type === 'serial') pass = !!c.pattern && new RegExp(c.pattern).test(h.serial)
    else if (c.type === 'mqtt') pass = !!c.topic && h.mqttLog.some(m => m.t === c.topic && (!c.pattern || new RegExp(c.pattern).test(m.p)))
    else if (c.type === 'pin' && c.gpio != null) {
      if (c.expect === 'toggle') pass = h.traces.filter(e => e.gpio === c.gpio).length >= 2
      else if (c.expect === 'saw0') pass = seen(c.gpio, 0)
      else pass = seen(c.gpio, 1)
    }
    return { desc: c.desc, pass }
  })
}

function read(args: Record<string, unknown>, h: IotLabHandles): Outcome {
  const allowed = ['overview', 'model', 'model_live', 'code', 'build_log', 'serial', 'pins', 'grade', 'mqtt']
  let sections = Array.isArray(args.sections) ? (args.sections as unknown[]).map(String).filter(s => allowed.includes(s)) : []
  if (!sections.length) sections = ['overview']
  const tail = Math.min(120, Math.max(5, Number(args.tail) || 40))
  const parts: string[] = []

  for (const section of sections) {
    if (section === 'overview') {
      parts.push(
        `IoT Lab "${h.projectName}"`,
        statusText(h),
        modelOverviewLine(h.circuit().model, h.circuit(), h.bench, h.operate),
        circuitText(h.circuit()),
        filesText(h),
      )
    } else if (section === 'model') {
      parts.push(describeModelDoc(h.circuit(), h.circuit().model, {
        modelQuery: typeof args.modelQuery === 'string' ? args.modelQuery : undefined,
        offset: args.offset != null ? Number(args.offset) : undefined,
        limit: args.limit != null ? Number(args.limit) : undefined,
      }))
    } else if (section === 'model_live') {
      parts.push('--- 3D live ---', describeModelLive(h.circuit(), h.circuit().model, h.partEnv, h.world.live))
    } else if (section === 'code') {
      const files = h.files()
      const file = typeof args.file === 'string' && args.file.trim() ? args.file.trim() : 'sketch.ino'
      if (files[file] == null) { parts.push(`File "${file}" không tồn tại. ${filesText(h)}`); continue }
      const total = files[file].split('\n').length
      const from = Math.max(1, Number(args.fromLine) || 1)
      const to = Math.min(total, Number(args.toLine) || from + 159, from + 159)
      parts.push(`--- ${file} (dòng ${from}–${to} / ${total}) ---`, files[file].trim() ? numberedCode(files[file], from, to) : '(file trống)')
      if (to < total) parts.push(`… còn ${total - to} dòng — gọi lại với fromLine=${to + 1}.`)
    } else if (section === 'build_log') {
      parts.push('--- build log (cuối) ---', h.buildLog.trim() ? clip(tailLines(h.buildLog, tail), 3500) : '(chưa có log biên dịch)')
      const errs = compileErrors(h.buildLog)
      if (errs.length) parts.push(`Lỗi biên dịch: ${errs.join(' | ')}`)
    } else if (section === 'serial') {
      parts.push('--- serial (cuối) ---', h.serial.trim() ? clip(tailLines(h.serial, tail), 3000) : '(serial chưa có dữ liệu)')
    } else if (section === 'pins') {
      parts.push(pinsText(h))
    } else if (section === 'mqtt') {
      parts.push('--- MQTT (cuối) ---', h.mqttLog.length ? h.mqttLog.slice(-tail).map(m => `${m.self ? '→' : '←'} ${m.t}: ${m.p}`).join('\n') : '(chưa có message MQTT)')
    } else if (section === 'grade') {
      const lab = ALL_LABS.find(l => l.id === h.labId)
      if (!lab?.checks?.length) parts.push('Chưa nạp bài lab có tiêu chí chấm. Dùng iot_sim grade kèm labId để chấm theo tiêu chí một bài cụ thể.')
      else parts.push(`Chấm bài "${lab.name}": ${gradeChecks(h, lab.checks).map(r => `${r.pass ? 'ĐẠT' : 'CHƯA'} — ${r.desc}`).join(' | ')}`)
    }
  }
  const text = clip(parts.join('\n'), 7400)
  return ok(`Đã đọc IoT Lab (${sections.join(', ')})`, text)
}

function compileErrors(buildLog: string): string[] {
  const out: string[] = []
  const re = /(?:^|[\s/\\])([\w.-]+\.(?:ino|h|hpp|cpp|c)):(\d+)(?::\d+)?:\s*(fatal error|error):\s*(.+)$/gm
  let m: RegExpExecArray | null
  while ((m = re.exec(buildLog)) !== null) {
    const line = `${m[1]}:${m[2]}: ${m[4].trim()}`
    if (!out.includes(line)) out.push(line)
    if (out.length >= 12) break
  }
  if (!out.length) {
    const generic = buildLog.split('\n').filter(l => /\berror\b|undefined reference|Error during build|exit status/i.test(l)).slice(-5)
    for (const g of generic) out.push(g.trim().slice(0, 200))
  }
  return out
}

// ------------------------------------------------------------------ hoạt ảnh trên mạch

function contentGroup(): SVGGraphicsElement | null {
  return document.querySelector<SVGGraphicsElement>('[data-iot-content]')
}

/** Tọa độ mạch → tọa độ màn hình; null nếu canvas không hiển thị. */
function toScreen(x: number, y: number): { x: number; y: number } | null {
  const g = contentGroup()
  const ctm = g?.getScreenCTM()
  if (!g || !ctm) return null
  const p = new DOMPoint(x, y).matrixTransform(ctm)
  const svg = g.ownerSVGElement?.getBoundingClientRect()
  if (!svg || svg.width === 0) return null
  // ngoài khung canvas thì kẹp về mép để con trỏ không chạy ra ngoài vùng mạch
  return {
    x: Math.min(Math.max(p.x, svg.left + 8), svg.right - 8),
    y: Math.min(Math.max(p.y, svg.top + 8), svg.bottom - 8),
  }
}

function partCenter(part: CircuitPart): { x: number; y: number } {
  const def = partDef(part)
  return { x: part.x + def.w / 2, y: part.y + def.h / 2 }
}

function fitCanvas() {
  document.querySelector('[data-iot-canvas]')?.dispatchEvent(new CustomEvent('iot-agent-fit'))
}

function normalizeEol(text: string): string {
  return text.replace(/\r\n/g, '\n').replace(/\r/g, '\n')
}

function paletteAnchor(type: string): { pt: { x: number; y: number }; rect: DOMRect } | null {
  const btn = document.querySelector<HTMLElement>(`[data-iot-palette="${CSS.escape(type)}"]`)
    ?? document.querySelector<HTMLElement>('[data-iot-add-part]')
  if (!btn) return null
  btn.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  const r = btn.getBoundingClientRect()
  if (r.width === 0) return null
  return { pt: { x: r.left + r.width / 2, y: r.top + r.height / 2 }, rect: r }
}

function canvasCenter(): { x: number; y: number } | null {
  const el = document.querySelector<HTMLElement>('[data-iot-canvas]')
  if (!el) return null
  const r = el.getBoundingClientRect()
  if (r.width === 0 || r.height === 0) return null
  return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }
}

// ------------------------------------------------------------------ sửa mạch

interface CircuitOp {
  op: string
  id?: string; type?: string; x?: number; y?: number; props?: unknown
  prop?: string; value?: unknown; from?: string; to?: string; color?: string
}

function parseProps(raw: unknown): Record<string, unknown> {
  if (raw && typeof raw === 'object') return raw as Record<string, unknown>
  if (typeof raw === 'string' && raw.trim()) {
    try {
      const v = JSON.parse(raw)
      if (v && typeof v === 'object') return v as Record<string, unknown>
    } catch { /* không phải JSON */ }
  }
  return {}
}

function coerceValue(raw: unknown): unknown {
  if (typeof raw !== 'string') return raw
  const t = raw.trim()
  if (t === 'true') return true
  if (t === 'false') return false
  if (t !== '' && !Number.isNaN(Number(t))) return Number(t)
  return t
}

function sanitizeId(raw: string): string {
  return raw.trim().toLowerCase().replace(/[^a-z0-9_]/g, '_').slice(0, 24)
}

function autoId(doc: CircuitDoc, type: string): string {
  const base = (isBoardPart(type) ? 'board' : type.replace(/[^a-z0-9]/gi, '').slice(0, 6).toLowerCase()) || 'part'
  for (let i = 1; i < 500; i += 1) if (!doc.parts.some(p => p.id === `${base}${i}`)) return `${base}${i}`
  return `${base}${Date.now().toString(36)}`
}

/** Tìm chân theo cách model hay viết: id chính xác, không phân biệt hoa thường, theo nhãn, theo số GPIO, hoặc bí danh GND/nguồn. */
function resolvePin(doc: CircuitDoc, raw: string): { ref: CircuitPin } | { error: string } {
  const text = String(raw ?? '').trim()
  const idx = text.indexOf(':')
  if (idx <= 0) return { error: `Chân "${text}" sai định dạng — phải là "idLinhKiện:tênChân".` }
  const partId = text.slice(0, idx).trim()
  const pinRaw = text.slice(idx + 1).trim()
  const part = doc.parts.find(p => p.id === partId) ?? doc.parts.find(p => p.id.toLowerCase() === partId.toLowerCase())
  if (!part) return { error: `Không có linh kiện id "${partId}". Hiện có: ${doc.parts.map(p => p.id).join(', ') || '(trống)'}.` }
  const pins = partDef(part).pins
  const lower = pinRaw.toLowerCase()
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9+−-]/g, '')

  let pin = pins.find(p => p.id === pinRaw)
    ?? pins.find(p => p.id.toLowerCase() === lower)
    ?? pins.find(p => (p.label ?? '').toLowerCase() === lower)
    ?? pins.find(p => norm(p.id) === norm(pinRaw))
    // "D2·RX" kiểu Uno: so phần trước dấu chấm giữa
    ?? pins.find(p => p.id.split('·')[0].replace('~', '').toLowerCase() === lower.replace('~', ''))

  if (!pin && isBoardPart(part.type)) {
    const used = (id: string) => doc.wires.filter(w => (w.a.part === part.id && w.a.pin === id) || (w.b.part === part.id && w.b.pin === id)).length
    if (/^(gnd|ground|0v|mass)$/.test(lower)) {
      pin = pins.filter(p => p.role === 'gnd').sort((a, b) => used(a.id) - used(b.id))[0]
    } else if (/^(3v3|3\.3v|vcc3|3v)$/.test(lower)) {
      pin = pins.find(p => p.role === 'pwr' && /3v3|3\.3/i.test(p.id))
    } else if (/^(5v|vin|vcc|vbus)$/.test(lower)) {
      pin = pins.find(p => p.role === 'pwr' && /^(5v|vin)$/i.test(p.id)) ?? pins.find(p => p.role === 'pwr')
    } else {
      const m = /^(?:gpio|io|d|pin)?\s*(\d{1,2})$/.exec(lower)
      if (m) pin = pins.find(p => p.gpio === Number(m[1]))
      const a = /^a(\d)$/.exec(lower)
      if (!pin && a) pin = pins.find(p => p.id.toLowerCase().startsWith(`a${a[1]}`))
    }
  } else if (!pin) {
    // Bí danh chân thông dụng cho cảm biến / relay / module (vd DATA→DAT trên DHT22, IN1→IN trên Relay 1 kênh, AOUT→A0)
    if (/^(gnd|ground|0v|mass|v-|vn)$/.test(lower)) {
      const gnds = pins.filter(p => p.role === 'gnd')
      if (gnds.length === 1) pin = gnds[0]
    } else if (/^(vcc|5v|3v3|3\.3v|vin|v\+|vp)$/.test(lower)) {
      const pwrs = pins.filter(p => p.role === 'pwr')
      if (pwrs.length === 1) pin = pwrs[0]
    } else if (/^(ao|aout|analog)$/.test(lower)) {
      pin = pins.find(p => p.id.toLowerCase() === 'a0' || p.id.toLowerCase() === 'out')
    } else if (/^(do|dout|digital)$/.test(lower)) {
      pin = pins.find(p => p.id.toLowerCase() === 'd0' || p.id.toLowerCase() === 'do' || p.id.toLowerCase() === 'out')
    } else if (/^(in1|ctrl)$/.test(lower) && part.type === 'relay') {
      pin = pins.find(p => p.id === 'IN')
    } else if (/^(data|dat|dq|out|sig|signal|s)$/.test(lower)) {
      pin = pins.find(p => /^(dat|data|dq|out|sig|s)$/i.test(p.id))
      if (!pin) {
        const sigs = pins.filter(p => p.role !== 'pwr' && p.role !== 'gnd')
        if (sigs.length === 1) pin = sigs[0]
      }
    }
  }
  if (!pin) return { error: `Linh kiện "${part.id}" (${part.type}) không có chân "${pinRaw}". Chân hợp lệ: ${describePins(pins)}.` }
  return { ref: { part: part.id, pin: pin.id } }
}

function sameWire(w: { a: CircuitPin; b: CircuitPin }, a: CircuitPin, b: CircuitPin): boolean {
  const eq = (p: CircuitPin, q: CircuitPin) => p.part === q.part && p.pin === q.pin
  return (eq(w.a, a) && eq(w.b, b)) || (eq(w.a, b) && eq(w.b, a))
}

function wireColorFor(doc: CircuitDoc, a: CircuitPin, b: CircuitPin, requested?: string): string {
  if (requested && /^#[0-9a-f]{6}$/i.test(requested)) return requested
  const role = (ref: CircuitPin) => {
    const part = doc.parts.find(p => p.id === ref.part)
    return part ? partDef(part).pins.find(p => p.id === ref.pin)?.role : undefined
  }
  if (role(a) === 'gnd' || role(b) === 'gnd') return '#24262b'
  if (role(a) === 'pwr' || role(b) === 'pwr') return '#e5484d'
  const used = new Set(doc.wires.map(w => w.color))
  const palette = WIRE_COLORS.filter(c => c !== '#24262b' && c !== '#e5484d')
  return palette.find(c => !used.has(c)) ?? palette[doc.wires.length % palette.length]
}

let wireSeq = 0
const newWireId = () => `w${Date.now().toString(36)}${(wireSeq++).toString(36)}`

type WireVisualItem = { from: { x: number; y: number }; to: { x: number; y: number }; color: string; label: string }

type Visual =
  | { kind: 'clear' }
  | { kind: 'add'; type: string; at: { x: number; y: number }; label: string }
  | { kind: 'move'; from: { x: number; y: number }; to: { x: number; y: number }; label: string }
  | { kind: 'point'; at: { x: number; y: number }; label: string }
  | { kind: 'wire'; from: { x: number; y: number }; to: { x: number; y: number }; color: string; label: string }
  | { kind: 'wires'; list: WireVisualItem[] }
  | { kind: 'none' }

/** Áp một thao tác lên bản sao mạch (thuần hàm). Trả về mạch mới + mô tả hoạt ảnh, hoặc lỗi. */
function applyOp(doc: CircuitDoc, op: CircuitOp): { doc: CircuitDoc; visual: Visual; note: string } | { error: string } {
  switch (op.op) {
    case 'clear_circuit': {
      return {
        doc: { ...doc, parts: [], wires: [] },
        visual: { kind: 'clear' },
        note: `xoá sạch mạch 2D cũ (${doc.parts.length} linh kiện)`,
      }
    }
    case 'add_part': {
      const type = String(op.type ?? '').trim()
      if (!PART_DEFS[type]) {
        const near = Object.keys(PART_DEFS).filter(k => k.includes(type.toLowerCase())).slice(0, 6)
        return { error: `Không có loại linh kiện "${type}".${near.length ? ` Gần giống: ${near.join(', ')}.` : ''} Dùng iot_catalog để tra đúng mã loại.` }
      }
      if (isBoardPart(type) && doc.parts.some(p => isBoardPart(p.type))) {
        return { error: `Mạch đã có board (${boardOf(doc)!.id}); mỗi mạch chỉ mô phỏng một board. Xóa board cũ trước nếu muốn đổi.` }
      }
      let id = op.id ? sanitizeId(String(op.id)) : ''
      if (!id) id = autoId(doc, type)
      if (doc.parts.some(p => p.id === id)) return { error: `Id "${id}" đã tồn tại — đặt id khác.` }
      const board = boardOf(doc)
      const def = PART_DEFS[type]
      const hasXY = Number.isFinite(Number(op.x)) && Number.isFinite(Number(op.y)) && op.x != null && op.y != null
      const anchor = hasXY
        ? { x: Number(op.x), y: Number(op.y) }
        : isBoardPart(type)
          ? { x: 320, y: 40 }
          : board
            ? { x: board.x + PART_DEFS[board.type].w + 120, y: board.y + 40 }
            : { x: 80, y: 80 }
      const spot = freeSpot(doc, type, anchor.x, anchor.y)
      const props = { ...(type === 'led' ? { color: 'red' } : {}), ...parseProps(op.props) }
      const part: CircuitPart = { id, type, x: spot.x, y: spot.y, props }
      return {
        doc: { ...doc, parts: [...doc.parts, part] },
        visual: { kind: 'add', type, at: { x: spot.x + def.w / 2, y: spot.y + def.h / 2 }, label: partDisplayName(type) },
        note: `+ ${id} (${type})`,
      }
    }
    case 'move_part': {
      const part = doc.parts.find(p => p.id === op.id)
      if (!part) return { error: `Không có linh kiện id "${op.id}".` }
      if (!Number.isFinite(Number(op.x)) || !Number.isFinite(Number(op.y))) return { error: 'move_part cần x và y.' }
      const nx = Math.round(Number(op.x) / 8) * 8, ny = Math.round(Number(op.y) / 8) * 8
      const def = partDef(part)
      return {
        doc: { ...doc, parts: doc.parts.map(p => (p.id === part.id ? { ...p, x: nx, y: ny } : p)) },
        visual: { kind: 'move', from: partCenter(part), to: { x: nx + def.w / 2, y: ny + def.h / 2 }, label: part.id },
        note: `↔ ${part.id} → (${nx},${ny})`,
      }
    }
    case 'remove_part': {
      const part = doc.parts.find(p => p.id === op.id)
      if (!part) return { error: `Không có linh kiện id "${op.id}".` }
      return {
        doc: { ...doc, parts: doc.parts.filter(p => p.id !== part.id), wires: doc.wires.filter(w => w.a.part !== part.id && w.b.part !== part.id) },
        visual: { kind: 'point', at: partCenter(part), label: `Gỡ ${part.id}` },
        note: `− ${part.id}`,
      }
    }
    case 'set_prop': {
      const part = doc.parts.find(p => p.id === op.id)
      if (!part) return { error: `Không có linh kiện id "${op.id}".` }
      const prop = String(op.prop ?? '').trim()
      if (!prop) return { error: 'set_prop cần tên thuộc tính (prop).' }
      const value = coerceValue(op.value)
      return {
        doc: { ...doc, parts: doc.parts.map(p => (p.id === part.id ? { ...p, props: { ...p.props, [prop]: value } } : p)) },
        visual: { kind: 'point', at: partCenter(part), label: `${part.id}.${prop} = ${String(value)}` },
        note: `${part.id}.${prop}=${String(value)}`,
      }
    }
    case 'connect': {
      const a = resolvePin(doc, String(op.from ?? ''))
      if ('error' in a) return a
      const b = resolvePin(doc, String(op.to ?? ''))
      if ('error' in b) return b
      if (a.ref.part === b.ref.part && a.ref.pin === b.ref.pin) return { error: `Không nối một chân với chính nó (${refStr(a.ref)}).` }
      if (doc.wires.some(w => sameWire(w, a.ref, b.ref))) {
        return { doc, visual: { kind: 'none' }, note: `(đã có dây ${refStr(a.ref)}—${refStr(b.ref)})` }
      }
      const color = wireColorFor(doc, a.ref, b.ref, op.color)
      const pa = pinPos(doc, a.ref)!, pb = pinPos(doc, b.ref)!
      return {
        doc: { ...doc, wires: [...doc.wires, { id: newWireId(), a: a.ref, b: b.ref, color }] },
        visual: { kind: 'wire', from: pa, to: pb, color, label: `${refStr(a.ref)} → ${refStr(b.ref)}` },
        note: `~ ${refStr(a.ref)}—${refStr(b.ref)}`,
      }
    }
    case 'disconnect': {
      const a = resolvePin(doc, String(op.from ?? ''))
      if ('error' in a) return a
      const b = resolvePin(doc, String(op.to ?? ''))
      if ('error' in b) return b
      if (!doc.wires.some(w => sameWire(w, a.ref, b.ref))) return { error: `Không có dây nối ${refStr(a.ref)} với ${refStr(b.ref)}.` }
      const pa = pinPos(doc, a.ref)!
      return {
        doc: { ...doc, wires: doc.wires.filter(w => !sameWire(w, a.ref, b.ref)) },
        visual: { kind: 'point', at: pa, label: `Gỡ dây ${refStr(a.ref)}—${refStr(b.ref)}` },
        note: `✂ ${refStr(a.ref)}—${refStr(b.ref)}`,
      }
    }
    case 'auto_wire_part': {
      if (!op.id || !String(op.id).trim()) {
        return { error: 'auto_wire_part cần trường "id" của linh kiện (ví dụ {"op":"auto_wire_part","id":"dht1"}).' }
      }
      const part = doc.parts.find(p => p.id === op.id) ?? doc.parts.find(p => p.id.toLowerCase() === String(op.id ?? '').toLowerCase())
      if (!part) return { error: `Không có linh kiện id "${op.id ?? ''}".` }
      const board = boardOf(doc)
      if (!board) return { error: 'Mạch chưa có board vi điều khiển để tự nối dây.' }
      if (isBoardPart(part.type)) return { error: 'Chọn một linh kiện (không phải board) cho auto_wire_part.' }
      const suggested = suggestPins(doc, part, board)
      const picks: Record<string, string> = {}
      const linked: string[] = []
      for (const s of suggested) {
        if (s.pick) {
          picks[s.pin.id] = s.pick
          if (!s.now) linked.push(`${s.pin.id}→${s.pick}`)
        }
      }
      if (!linked.length) return { doc, visual: { kind: 'none' }, note: `${part.id}: không có chân trống cần nối thêm` }
      const next = rewire(doc, part, board, picks)
      const addedWires = next.wires
        .filter(nw => !doc.wires.some(ow => sameWire(ow, nw.a, nw.b)))
        .flatMap(w => {
          const pa = pinPos(next, w.a), pb = pinPos(next, w.b)
          return pa && pb ? [{ from: pa, to: pb, color: w.color ?? '#22c55e', label: `${refStr(w.a)} → ${refStr(w.b)}` }] : []
        })
      return {
        doc: next,
        visual: addedWires.length
          ? { kind: 'wires', list: addedWires }
          : { kind: 'wire', from: partCenter(part), to: partCenter(board), color: '#22c55e', label: `Tự nối ${part.id}: ${linked.join(', ')}` },
        note: `⚡ ${part.id}: ${linked.join(', ')}`,
      }
    }
    case 'auto_layout':
      return { doc: resolveOverlaps(doc), visual: { kind: 'none' }, note: 'sắp xếp lại' }
    default:
      return { error: `Thao tác mạch "${op.op}" không hợp lệ.` }
  }
}

async function animateSingleWire(w: WireVisualItem, speed: number, signal?: AbortSignal) {
  const from = toScreen(w.from.x, w.from.y), to = toScreen(w.to.x, w.to.y)
  if (!from || !to) return
  setCursorLabel(`Nối dây: ${w.label}`)
  await moveCursorTo(from, { signal, speed })
  rippleAt(from)
  setCursorTether({ from, color: w.color })
  setCursorHolding(true)
  await moveCursorTo(to, { signal, speed })
  setCursorHolding(false)
  setCursorTether(null)
  rippleAt(to)
}

async function animate(visual: Visual, speed: number, signal?: AbortSignal, emptyBeforeAdd = false) {
  if (visual.kind === 'none' || visual.kind === 'clear' || prefersReducedMotion()) return
  if (visual.kind === 'add') {
    const to = emptyBeforeAdd ? (canvasCenter() ?? toScreen(visual.at.x, visual.at.y)) : (toScreen(visual.at.x, visual.at.y) ?? canvasCenter())
    const fromAnchor = paletteAnchor(visual.type)
    if (!to) return
    if (fromAnchor) {
      await nextFrames(1)
      const freshAnchor = paletteAnchor(visual.type) ?? fromAnchor
      highlightRect(freshAnchor.rect)
      setCursorLabel(`Kéo linh kiện: ${visual.label}`)
      await moveCursorTo(freshAnchor.pt, { signal, speed })
      rippleAt(freshAnchor.pt)
      await sleep(75, signal)
      highlightRect(null)
    }
    setCursorHolding(true, visual.label)
    await moveCursorTo(to, { signal, speed })
    setCursorHolding(false)
    rippleAt(to)
  } else if (visual.kind === 'move') {
    const from = toScreen(visual.from.x, visual.from.y), to = toScreen(visual.to.x, visual.to.y)
    if (!from || !to) return
    setCursorLabel(`Di chuyển: ${visual.label}`)
    await moveCursorTo(from, { signal, speed })
    setCursorHolding(true, visual.label)
    await moveCursorTo(to, { signal, speed })
    setCursorHolding(false)
  } else if (visual.kind === 'point') {
    const at = toScreen(visual.at.x, visual.at.y)
    if (!at) return
    setCursorLabel(visual.label)
    await moveCursorTo(at, { signal, speed })
    rippleAt(at)
  } else if (visual.kind === 'wire') {
    await animateSingleWire(visual, speed, signal)
  } else if (visual.kind === 'wires') {
    const wSpeed = Math.min(speed, visual.list.length > 3 ? 0.55 : 0.72)
    for (const w of visual.list) {
      if (signal?.aborted) break
      await animateSingleWire(w, wSpeed, signal)
    }
  }
}

// ------------------------------------------------------------------ phiên làm việc của agent trong lab

let getHandles: (() => IotLabHandles) | null = null
let userTouched = false
let executing = false
let circuitEditedThisRun = false
let circuitClearedThisRun = false
let circuitFailedPendingFix = false
let codeEditedThisRun = false
let sim2DVerifiedThisRun = false
let modelEditedThisRun = false
let resetApprovedThisRun = false
let editApprovedThisRun = false

function takeRestorePoint(h: IotLabHandles) {
  if (useIotAgentState.getState().restorePoint) return
  useIotAgentState.setState({
    restorePoint: {
      circuit: JSON.parse(JSON.stringify(h.circuit())) as CircuitDoc,
      files: { ...h.files() },
      activeFile: h.activeFile(),
      libs: h.libs(),
      at: Date.now(),
    },
  })
}

function noteChange() {
  useIotAgentState.setState(s => ({ changes: s.changes + 1 }))
}

const EDIT_CONSENT = {
  key: 'iot-edit',
  title: 'Cho Cú sửa mạch, mô hình 3D và code trong IoT Lab này?',
  detail: 'Cú sẽ tự kéo thả linh kiện, dựng mô hình 3D, nối dây/khe chấp hành và viết code ngay trên màn hình. Thay đổi chưa được lưu lên máy chủ, hoàn tác được bằng Ctrl+Z hoặc nút "Khôi phục về trước khi Cú thao tác".',
}

async function ensureEditConsent(rt: SurfaceRuntime): Promise<boolean> {
  if (editApprovedThisRun || resetApprovedThisRun) return true
  const okConsent = await rt.requestConsent(EDIT_CONSENT.key, EDIT_CONSENT.title, EDIT_CONSENT.detail)
  if (okConsent) editApprovedThisRun = true
  return okConsent
}

/** Người dùng tự thao tác giữa chừng → hỏi có cho Cú làm tiếp không (để hai bên không ghi đè nhau). */
async function checkUserInterruption(rt: SurfaceRuntime): Promise<boolean> {
  if (!userTouched) return true
  userTouched = false
  return rt.requestConsent('iot-resume', 'Bạn vừa tự thao tác trong IoT Lab', 'Cú đã tạm dừng để không ghi đè lên thao tác của bạn. Cho Cú làm tiếp phần còn lại?', { always: true })
}

async function circuitTool(args: Record<string, unknown>, rt: SurfaceRuntime): Promise<Outcome> {
  const ops = (Array.isArray(args.ops) ? args.ops : []) as CircuitOp[]
  if (!ops.length) return fail('iot_circuit cần danh sách ops.')
  if (ops.length > 40) return fail('Mỗi lần gọi iot_circuit tối đa 40 thao tác — chia thành nhiều lô.')

  let h = getHandles!()
  // chạy thử trên bản sao: có lỗi thì không đụng vào mạch thật, trả lỗi để model sửa cả lô
  let probe = h.circuit()
  const errors: string[] = []
  ops.forEach((op, i) => {
    const r = applyOp(probe, op)
    if ('error' in r) errors.push(`ops[${i}] (${op.op}): ${r.error}`)
    else probe = r.doc
  })
  if (errors.length) {
    circuitFailedPendingFix = true
    return fail(
      `Lô thao tác mạch có ${errors.length} lỗi — CHƯA áp dụng thao tác nào`,
      `${errors.join('\n')}\nGợi ý: nếu muốn xóa toàn bộ mạch 2D cũ để lắp mới, đặt {"op":"clear_circuit"} ở đầu danh sách ops. Sửa các lỗi trên rồi gửi lại TOÀN BỘ lô.\n\nMạch hiện tại:\n${circuitText(h.circuit())}`,
    )
  }

  const curCircuit = h.circuit()
  const hasClear = ops.some(o => o.op === 'clear_circuit')
  const removeOps = ops.filter(o => o.op === 'remove_part')
  const removesBoard = removeOps.some(o => {
    const p = curCircuit.parts.find(x => x.id === o.id)
    return p && isBoardPart(p.type)
  })
  const existingModelCount = curCircuit.model?.items.length ?? 0
  const destructiveCircuit =
    (curCircuit.parts.length > 0 || existingModelCount > 0) &&
    (hasClear || (curCircuit.parts.length >= 2 && (removesBoard || removeOps.length >= 2)))

  // Hỏi xác nhận TRƯỚC khi phóng to / chuyển màn hình để giao diện không nhảy bất ngờ
  if (destructiveCircuit && !resetApprovedThisRun) {
    const keepOld = await rt.requestConsent(
      'iot-keep-or-reset-circuit',
      'Đã có mạch & mô hình hiện tại — làm tiếp hay xóa làm lại?',
      `IoT Lab đang có ${curCircuit.parts.length} linh kiện 2D${existingModelCount ? ` và ${existingModelCount} vật 3D` : ''}. Bạn muốn giữ bài cũ để làm tiếp hay xóa sạch làm lại từ đầu (2D → 3D)?`,
      { always: true, allowLabel: 'Giữ cái cũ, làm tiếp', denyLabel: 'Làm lại từ đầu (xóa cũ)', abortOnDeny: false },
    )
    if (keepOld) {
      return fail(
        'Người dùng chọn GIỮ mạch & mô hình cũ để làm tiếp',
        `KHÔNG gọi clear_circuit, không xóa board hay gỡ hàng loạt linh kiện cũ. Hãy đọc lại bằng iot_read và chỉ thêm/sửa/nối bổ sung trên mạch hiện có:\n${circuitText(curCircuit)}`,
      )
    }
    resetApprovedThisRun = true
    editApprovedThisRun = true
  } else if (!(await ensureEditConsent(rt))) {
    return fail('Người dùng không cho phép Cú sửa mạch', 'Người dùng đã từ chối. Dừng lại, không thử lại; hướng dẫn bằng lời nếu cần.')
  }

  // Bật phóng to khung Mạch 2D + cột Linh kiện bên trái để thấy rõ toàn bộ hoạt ảnh xóa & kéo thả
  h.setStage('2d-circuit')
  await sleep(220, rt.signal)
  await nextFrames(4)
  fitCanvas()
  await nextFrames(2)
  h = getHandles!()
  takeRestorePoint(h)
  if (hasClear) {
    h.setLibs('')
    circuitClearedThisRun = true
  }
  showCursor()
  userTouched = false

  const speed = ops.length > 14 ? 0.52 : ops.length > 6 ? 0.72 : 0.92
  let doc = h.circuit()
  let committed = false
  const notes: string[] = []
  let applied = 0

  for (const op of ops) {
    if (rt.signal?.aborted) break
    if (!(await checkUserInterruption(rt))) {
      notes.push('(dừng vì người dùng tự thao tác)')
      break
    }
    const current = getHandles!().circuit()
    if (current !== doc) doc = current

    if (op.op === 'clear_circuit' && doc.parts.length > 0 && !prefersReducedMotion()) {
      // Diễn hoạt ảnh Cú gỡ các linh kiện 2D cũ rõ ràng trước khi dọn sạch bàn mạch
      const targets = [...doc.parts].slice(0, 5)
      for (const oldPart of targets) {
        if (rt.signal?.aborted) break
        const at = toScreen(partCenter(oldPart).x, partCenter(oldPart).y)
        setCursorLabel(`Xóa mạch cũ: ${partDisplayName(oldPart.type)} (${oldPart.id})`)
        if (at) {
          await moveCursorTo(at, { signal: rt.signal, speed: 0.45 })
          rippleAt(at)
        }
        const remainParts = doc.parts.filter(p => p.id !== oldPart.id)
        const remainWires = doc.wires.filter(w => w.a.part !== oldPart.id && w.b.part !== oldPart.id)
        doc = { ...doc, parts: remainParts, wires: remainWires }
        if (!committed) { getHandles!().commitCircuit(doc); committed = true }
        else getHandles!().replaceCircuit(doc)
        await nextFrames(2)
      }
    }

    const wasEmpty = doc.parts.length === 0
    const r = applyOp(doc, op)
    if ('error' in r) { notes.push(`✕ ${r.error}`); break }
    rt.log(r.note)
    await animate(r.visual, speed, rt.signal, wasEmpty)
    if (rt.signal?.aborted) break
    // Never commit an animation's stale copy over an edit made during the drag.
    if (!(await checkUserInterruption(rt)) || rt.signal?.aborted) break
    const latest = getHandles!().circuit()
    const result = latest === doc ? r : applyOp(latest, op)
    if ('error' in result) { notes.push(result.error); break }
    doc = result.doc
    if (!committed) { getHandles!().commitCircuit(doc); committed = true }
    else getHandles!().replaceCircuit(doc)
    applied += 1
    notes.push(r.note)
    await nextFrames(2)
    if (r.visual.kind === 'add' || r.visual.kind === 'move' || r.visual.kind === 'clear') { fitCanvas(); await nextFrames(2) }
  }

  setCursorTether(null)
  setCursorHolding(false)
  highlightRect(null)
  if (committed) {
    circuitEditedThisRun = true
    circuitFailedPendingFix = false
    sim2DVerifiedThisRun = false
    if (removesBoard) circuitClearedThisRun = true
    noteChange()
    fitCanvas()
  }
  await nextFrames(2)
  const after = getHandles!().circuit()
  const stoppedEarly = applied < ops.length
  const summary = stoppedEarly
    ? `Đã áp dụng ${applied}/${ops.length} thao tác mạch rồi dừng`
    : `Đã áp dụng ${applied} thao tác mạch (một bước hoàn tác)`
  return {
    success: !stoppedEarly,
    summary,
    output: `${summary}\n${notes.join('; ')}\n\nMạch sau khi sửa:\n${circuitText(after)}\n👉 Bước tiếp theo: gọi iot_code viết sketch.ino khớp đúng chân GPIO trên, rồi gọi iot_sim action="run" để chạy kiểm tra trên màn hình 2D TRƯỚC khi sang 3D.`,
  }
}

// ------------------------------------------------------------------ Xưởng mô hình 3D

function studioCenter(): { x: number; y: number } | null {
  const el = modelStudio?.dom() ?? document.querySelector<HTMLElement>('[aria-label="Xưởng mô hình 3D"]')
  if (!el) return null
  const r = el.getBoundingClientRect()
  if (r.width === 0 || r.height === 0) return null
  return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }
}

function projectModelPoint(pt: V3): { x: number; y: number } | null {
  return modelStudio?.project3D(pt) ?? studioCenter()
}

function modelPaletteAnchor(type: string): { pt: { x: number; y: number }; rect: DOMRect } | null {
  const btn = document.querySelector<HTMLElement>(`[data-iot-model-palette="${CSS.escape(type)}"]`)
    ?? document.querySelector<HTMLElement>('[data-iot-model-sync2d]')
  if (!btn) return null
  btn.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  const r = btn.getBoundingClientRect()
  if (r.width === 0) return null
  return { pt: { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }, rect: r }
}

function loosePartAnchor(partId: string): { pt: { x: number; y: number }; rect?: DOMRect } | null {
  const btn = document.querySelector<HTMLElement>(`[data-iot-model-loose="${CSS.escape(partId)}"]`)
    ?? document.querySelector<HTMLElement>('[data-iot-model-sync2d]')
  if (btn) {
    btn.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    const r = btn.getBoundingClientRect()
    if (r.width > 0) return { pt: { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }, rect: r }
  }
  const part = getHandles?.().circuit().parts.find(p => p.id === partId)
  if (part) {
    const pt = toScreen(partCenter(part).x, partCenter(part).y)
    if (pt) return { pt }
  }
  return null
}

/** Ánh xạ danh sách focusIds (có thể chứa id vật 3D hoặc id linh kiện mạch 2D) sang id thực tế của vật 3D trên bàn. */
function resolveModelFocusIds(model: ModelDoc | undefined, rawIds?: string[]): string[] {
  const items = model?.items ?? []
  if (!rawIds?.length || !items.length) return []
  const out: string[] = []
  const push = (id: string) => { if (!out.includes(id)) out.push(id) }
  for (const raw of rawIds) {
    const key = String(raw ?? '').trim().toLowerCase()
    if (!key) continue
    for (const it of items) {
      if (it.hidden) continue
      const matchId = it.id.toLowerCase() === key
      const matchPart = it.type === 'part' && it.part?.toLowerCase() === key
      const matchLink = it.links ? Object.values(it.links).some(v => v.toLowerCase() === key) : false
      if (matchId || matchPart || matchLink) push(it.id)
    }
  }
  return out
}

async function waitForModelStudio(timeoutMs = 2400): Promise<boolean> {
  const t0 = performance.now()
  while (performance.now() - t0 < timeoutMs) {
    if (modelStudio && modelStudio.dom()) return true
    await sleep(60)
  }
  return !!modelStudio
}

async function animateModelVisual(visual: ModelVisual, speed: number, usePalette: boolean, signal?: AbortSignal) {
  if (visual.kind === 'none' || prefersReducedMotion()) return
  if (visual.kind === 'add') {
    const to = projectModelPoint(visual.to)
    if (!to) return
    const from = usePalette ? modelPaletteAnchor(visual.type) : null
    if (from) {
      highlightRect(from.rect)
      setCursorLabel(`Kéo vào 3D: ${visual.label}`)
      await moveCursorTo(from.pt, { signal, speed })
      rippleAt(from.pt)
      await sleep(70, signal)
      highlightRect(null)
    } else {
      setCursorLabel(`Đặt 3D: ${visual.label}`)
    }
    setCursorHolding(true, visual.label)
    await moveCursorTo(to, { signal, speed })
    setCursorHolding(false)
    rippleAt(to)
  } else if (visual.kind === 'mount') {
    const to = projectModelPoint(visual.to)
    if (!to) return
    const from = usePalette ? loosePartAnchor(visual.partId) : null
    if (from) {
      if (from.rect) highlightRect(from.rect)
      setCursorLabel(`Kéo thiết bị 2D → 3D: ${visual.label}`)
      await moveCursorTo(from.pt, { signal, speed })
      rippleAt(from.pt)
      await sleep(70, signal)
      highlightRect(null)
    } else {
      setCursorLabel(`Gắn 3D: ${visual.label}`)
    }
    setCursorHolding(true, visual.label)
    await moveCursorTo(to, { signal, speed })
    setCursorHolding(false)
    rippleAt(to)
  } else if (visual.kind === 'move') {
    const from = projectModelPoint(visual.from)
    const to = projectModelPoint(visual.to)
    if (!from || !to) return
    setCursorLabel(visual.label)
    await moveCursorTo(from, { signal, speed })
    setCursorHolding(true, visual.label)
    await moveCursorTo(to, { signal, speed })
    setCursorHolding(false)
    rippleAt(to)
  } else if (visual.kind === 'link') {
    const from = projectModelPoint(visual.from)
    const to = projectModelPoint(visual.to)
    if (!from || !to) return
    setCursorLabel(visual.label)
    await moveCursorTo(from, { signal, speed })
    rippleAt(from)
    setCursorTether({ from, color: visual.color })
    setCursorHolding(true)
    await moveCursorTo(to, { signal, speed })
    setCursorHolding(false)
    setCursorTether(null)
    rippleAt(to)
  } else if (visual.kind === 'point') {
    const at = projectModelPoint(visual.at)
    if (!at) return
    setCursorLabel(visual.label)
    await moveCursorTo(at, { signal, speed })
    rippleAt(at)
  } else if (visual.kind === 'scene') {
    const at = studioCenter()
    if (!at) return
    setCursorLabel(visual.label)
    await moveCursorTo(at, { signal, speed })
    rippleAt(at)
  }
}

async function stageExpanded3D(
  h: IotLabHandles,
  opts: { operate: boolean; showLog: boolean; zoom?: number; focusIds?: string[] },
): Promise<void> {
  h.setStage('3d-run')
  h.setZenLog(opts.showLog)
  h.setOperate(opts.operate)
  await waitForModelStudio(2600)
  await nextFrames(3)
  modelStudio?.setInspector(false)
  if (opts.zoom != null && modelStudio) {
    const curModel = getHandles!().circuit().model
    const items = curModel?.items ?? []
    const resolved = resolveModelFocusIds(curModel, opts.focusIds)
    const targets = resolved.length
      ? resolved
      : items
          .filter(i => !i.hidden && (i.type === 'part' || (i.links && Object.keys(i.links).length > 0) || ['car', 'person', 'barrier', 'door', 'gate', 'street-light', 'lamp', 'stand-fan', 'ceiling-fan', 'exhaust-fan'].includes(i.type)))
          .map(i => i.id)
    if (targets.length) {
      modelStudio.setCamera('focus', { zoom: opts.zoom, focusIds: targets })
    } else {
      modelStudio.setCamera('iso', { zoom: Math.min(0.85, opts.zoom + 0.12) })
    }
    await nextFrames(4)
  }
}

async function applySetView(op: ModelOp, h: IotLabHandles): Promise<string> {
  const parts: string[] = []
  if (op.expand === true && (op.bench == null || op.bench === 'model')) {
    h.setStage('3d-run')
    parts.push('phóng to 3D')
  } else if (typeof op.expand === 'boolean') {
    h.setZen(op.expand)
    parts.push(op.expand ? 'phóng to' : 'thu nhỏ')
  }
  if (op.bench === 'circuit' || op.bench === 'model' || op.bench === 'both') {
    h.setBench(op.bench)
    parts.push(`khung=${op.bench}`)
    if (op.bench !== 'circuit') await waitForModelStudio()
  } else if (h.bench === 'circuit' && (op.camera || op.liftRoof != null || op.cutAxis != null || op.walk != null || op.showWires != null)) {
    h.setBench('both')
    await waitForModelStudio()
  }
  if (op.operate != null) {
    h.setOperate(op.operate)
    parts.push(op.operate ? 'Vận hành' : 'Lắp ghép')
  }
  const resolvedFocus = resolveModelFocusIds(h.circuit().model, op.focusIds)
  const effectiveFocus = resolvedFocus.length ? resolvedFocus : op.focusIds
  if (effectiveFocus?.length && !op.operate && !h.operate) h.setModelSel(effectiveFocus)
  if (modelStudio) {
    if (typeof op.inspector === 'boolean') { modelStudio.setInspector(op.inspector); parts.push(op.inspector ? 'hiện thông số' : 'ẩn thông số') }
    if (op.liftRoof != null) { modelStudio.setLiftRoof(op.liftRoof); parts.push(op.liftRoof ? 'nhấc mái' : 'đậy mái') }
    if (op.showWires != null) { modelStudio.setShowWires(op.showWires); parts.push(op.showWires ? 'hiện dây' : 'ẩn dây') }
    if (op.cutAxis === 'off') { modelStudio.setCut(null); parts.push('tắt mặt cắt') }
    else if (op.cutAxis === 'x' || op.cutAxis === 'y' || op.cutAxis === 'z') {
      modelStudio.setCut({ axis: op.cutAxis, at: op.cutAt, flip: op.cutFlip })
      parts.push(`mặt cắt ${op.cutAxis}`)
    }
    if (op.walk != null) {
      modelStudio.setWalk(op.walk)
      parts.push(op.walk ? 'đi trong nhà' : 'thoát đi trong nhà')
    }
    if (op.camera === 'iso' || op.camera === 'top' || op.camera === 'front' || op.camera === 'side' || op.camera === 'focus') {
      await nextFrames(2)
      const zoom = op.zoom != null && Number.isFinite(Number(op.zoom)) ? Math.min(2, Math.max(0.3, Number(op.zoom))) : undefined
      const yawDeg = op.yaw != null && Number.isFinite(Number(op.yaw)) ? Number(op.yaw) : undefined
      const camMode: IotCamView = op.camera === 'focus' && (!effectiveFocus || !effectiveFocus.length) ? 'iso' : op.camera
      modelStudio.setCamera(camMode, { zoom, yawDeg, focusIds: effectiveFocus })
      parts.push(`camera=${camMode}${zoom ? ` zoom=${zoom}` : ''}`)
    }
  }
  return parts.length ? `góc nhìn: ${parts.join(', ')}` : 'đổi góc nhìn 3D'
}

async function modelTool(args: Record<string, unknown>, rt: SurfaceRuntime): Promise<Outcome> {
  const ops = (Array.isArray(args.ops) ? args.ops : []) as ModelOp[]
  if (!ops.length) return fail('iot_model cần danh sách ops.')
  if (ops.length > 60) return fail('Mỗi lần gọi iot_model tối đa 60 thao tác — chia thành nhiều lô.')

  let h = getHandles!()
  const hasEdit = ops.some(o => o.op !== 'set_view')
  const existingItemCount = h.circuit().model?.items.length ?? 0
  const resetsModel = ops.some(o => o.op === 'clear_model' || o.op === 'load_template')

  // CHỐT CỨNG QUY TRÌNH 2D → 3D TRƯỚC MỌI THAY ĐỔI GIAO DIỆN (kể cả clear_model!):
  // Tuyệt đối không cho phép nhảy sang 3D xóa/dựng trước khi hoàn tất & chạy kiểm tra Mạch 2D.
  if (circuitFailedPendingFix) {
    return fail(
      'Cần sửa lỗi Mạch 2D (iot_circuit) trước khi sang Mô hình 3D',
      'Lô iot_circuit trước đó bị lỗi nên chưa áp dụng được. Hãy gọi lại iot_circuit → iot_code → iot_sim action="run" (chạy thử trên màn hình 2D) hoàn chỉnh trước, rồi mới gọi iot_model!',
    )
  }
  if (hasEdit && h.circuit().parts.length === 0) {
    return fail(
      'Cần dựng & chạy thử Mạch 2D trước khi dựng Mô hình 3D',
      'Mạch 2D đang TRỐNG (chưa có board hay linh kiện nào). Theo quy trình bắt buộc 2D → 3D: (1) gọi iot_circuit lắp mạch 2D, (2) gọi iot_code viết code, (3) gọi iot_sim action="run" chạy thử trên màn hình 2D TRƯỚC, rồi mới gọi iot_model chuyển sang 3D.',
    )
  }
  if (hasEdit && (resetsModel || circuitEditedThisRun || codeEditedThisRun) && !sim2DVerifiedThisRun) {
    const why = !circuitEditedThisRun && !codeEditedThisRun
      ? 'KHÔNG được mở/xóa Mô hình 3D trước Mạch 2D! Khi làm mới dự án, phải thực hiện GIAI ĐOẠN 2D trước: (1) gọi iot_circuit (dùng clear_circuit ở đầu lô nếu xóa mạch cũ, rồi lắp linh kiện & nối dây), (2) gọi iot_code viết code, (3) gọi iot_sim action="run" chạy kiểm tra trên màn hình 2D. Chỉ sau khi 2D chạy thành công mới được gọi iot_model sang 3D!'
      : 'Bạn đã sửa Mạch 2D / Code nhưng CHƯA chạy kiểm tra trên màn hình 2D! Hãy gọi iot_sim với action="run" để biên dịch & chạy thử trên màn hình 2D trước, rồi mới gọi iot_model để chuyển sang Mô hình 3D.'
    return fail('SAI THỨ TỰ QUY TRÌNH: Phải hoàn tất & chạy Mạch 2D trước khi chuyển sang 3D', why)
  }

  const { errors } = validateModelBatch(h.circuit(), ops)
  if (errors.length) {
    return fail(
      `Lô thao tác 3D có ${errors.length} lỗi — CHƯA áp dụng thao tác nào`,
      `${errors.join('\n')}\nSửa các lỗi trên rồi gửi lại TOÀN BỘ lô.\n\n${describeModelDoc(h.circuit(), h.circuit().model, { limit: 30 })}`,
    )
  }

  if (resetsModel && existingItemCount > 0 && !resetApprovedThisRun) {
    const resetKind = ops.some(o => o.op === 'load_template') ? 'nạp mẫu mới ghi đè mô hình 3D hiện tại' : 'xóa sạch toàn bộ mô hình 3D hiện tại'
    const keepOld = await rt.requestConsent(
      'iot-keep-or-reset-model',
      'Đã có mô hình 3D hiện tại — làm tiếp hay làm lại?',
      `Trên bàn 3D đang có ${existingItemCount} vật. Cú định ${resetKind}. Bạn muốn giữ mô hình cũ để làm tiếp hay xóa làm lại từ đầu?`,
      { always: true, allowLabel: 'Giữ cái cũ, làm tiếp', denyLabel: 'Làm lại từ đầu (xóa cũ)', abortOnDeny: false },
    )
    if (keepOld) {
      return fail(
        'Người dùng chọn GIỮ mô hình 3D cũ để làm tiếp',
        `KHÔNG gọi clear_model hay load_template nữa! Hãy đọc mô hình hiện tại bằng iot_read(sections=['model']) rồi chỉ gắn bổ sung linh kiện mới (mount_all_parts gatherHub=true / mount_part) và link_slot trên mô hình đang có.\n\n${describeModelDoc(h.circuit(), h.circuit().model, { limit: 30 })}`,
      )
    }
    resetApprovedThisRun = true
    editApprovedThisRun = true
  } else if (hasEdit && !(await ensureEditConsent(rt))) {
    return fail('Người dùng không cho phép Cú sửa mô hình 3D', 'Người dùng đã từ chối. Dừng lại, không thử lại; hướng dẫn bằng lời nếu cần.')
  }

  if (hasEdit) {
    // Mở chế độ Lắp ghép 3D toàn khung CÓ HIỆN CỘT MÔ HÌNH BÊN TRÁI để người dùng thấy rõ hoạt ảnh kéo thả vật 3D & thiết bị từ "LINH KIỆN CHƯA GẮN"
    h.setStage('3d-build')
    await waitForModelStudio(2600)
    modelStudio?.setInspector(false)
    await sleep(240, rt.signal)
  } else {
    h.showLab()
    if (h.bench === 'circuit' && ops.some(o => o.bench !== 'circuit')) {
      h.setBench('model')
      await waitForModelStudio(2600)
    }
  }
  await nextFrames(4)
  h = getHandles!()

  if (hasEdit) {
    takeRestorePoint(h)
    if (h.operate && h.status !== 'running') h.setOperate(false)
    showCursor()
    userTouched = false
  }

  const editCount = ops.filter(o => o.op !== 'set_view').length
  const speed = editCount > 18 ? 0.35 : editCount > 6 ? 0.55 : 0.85
  const usePalette = editCount <= 28
  let committed = false
  const notes: string[] = []
  let applied = 0
  let curModel: ModelDoc = structuredClone(h.circuit().model ?? emptyModel())

  const commitModelStep = (nextModel: ModelDoc, focusIds?: string[]) => {
    const latest = getHandles!()
    const nextDoc: CircuitDoc = { ...latest.circuit(), model: nextModel }
    curModel = nextModel
    if (!committed) { latest.commitCircuit(nextDoc); committed = true }
    else latest.replaceCircuit(nextDoc)
    if (focusIds?.length) {
      modelStudio?.pulseItems(focusIds)
      if (editCount <= 14) latest.setModelSel(focusIds)
    }
  }

  for (const op of ops) {
    if (rt.signal?.aborted) break
    if (hasEdit && !(await checkUserInterruption(rt))) {
      notes.push('(dừng vì người dùng tự thao tác)')
      break
    }
    h = getHandles!()
    if (op.op === 'set_view') {
      const note = await applySetView(op, h)
      rt.log(note)
      notes.push(note)
      applied += 1
      await nextFrames(2)
      continue
    }

    const latestModel = h.circuit().model ?? emptyModel()
    if (latestModel !== curModel && applied > 0 && committed) {
      curModel = structuredClone(latestModel)
    } else if (!committed) {
      curModel = structuredClone(latestModel)
    }

    // Hoạt ảnh xóa mô hình 3D cũ rõ ràng trước khi dọn bàn
    if (op.op === 'clear_model' && curModel.items.length > 0 && !prefersReducedMotion()) {
      const sample = curModel.items.filter(i => !i.hidden).slice(0, 3)
      for (const it of sample) {
        if (rt.signal?.aborted) break
        const at = projectModelPoint([it.p[0], it.p[1] + it.s[1] * 0.5, it.p[2]])
        setCursorLabel(`Xóa mô hình 3D cũ: ${it.name ?? it.type}`)
        if (at) {
          await moveCursorTo(at, { signal: rt.signal, speed: 0.45 })
          rippleAt(at)
        }
      }
    }

    // Tách mount_all_parts thành hoạt ảnh kéo từng linh kiện từ cột "LINH KIỆN CHƯA GẮN" sang 3D rồi mới gom hộp iot-hub
    if (op.op === 'mount_all_parts') {
      const mountedNow = new Set(curModel.items.map(i => i.part).filter(Boolean))
      const looseParts = h.circuit().parts.filter(p => !mountedNow.has(p.id))
      if (looseParts.length > 0 && !prefersReducedMotion()) {
        const partSpeed = looseParts.length > 6 ? 0.45 : 0.7
        let stepOk = true
        for (const p of looseParts) {
          if (rt.signal?.aborted) break
          if (!(await checkUserInterruption(rt))) { stepOk = false; break }
          const sub = applyModelOp(getHandles!().circuit(), curModel, { op: 'mount_part', part: p.id, scale: op.scale })
          if ('error' in sub) { notes.push(`✕ ${sub.error}`); stepOk = false; break }
          rt.log(sub.note)
          await animateModelVisual(sub.visual, partSpeed, true, rt.signal)
          if (rt.signal?.aborted) break
          commitModelStep(sub.model, sub.focusIds)
          await nextFrames(3)
        }
        if (!stepOk || rt.signal?.aborted) break
        if (op.gatherHub && getHandles!().circuit().parts.some(p => isBoardPart(p.type))) {
          const syncBtn = document.querySelector<HTMLElement>('[data-iot-model-sync2d]')
          if (syncBtn) {
            const sr = syncBtn.getBoundingClientRect()
            if (sr.width > 0) {
              highlightRect(sr)
              setCursorLabel('Gom board & relay vào hộp điều khiển IoT')
              await moveCursorTo({ x: sr.left + sr.width / 2, y: sr.top + sr.height / 2 }, { signal: rt.signal, speed: 0.65 })
              rippleAt({ x: sr.left + sr.width / 2, y: sr.top + sr.height / 2 })
              highlightRect(null)
            }
          }
          const hubRes = applyModelOp(getHandles!().circuit(), curModel, { op: 'gather_hub' })
          if (!('error' in hubRes)) {
            await animateModelVisual(hubRes.visual, 0.65, true, rt.signal)
            commitModelStep(hubRes.model, hubRes.focusIds)
            await nextFrames(3)
          }
        }
        applied += 1
        notes.push(`gắn ${looseParts.length} linh kiện 2D sang 3D${op.gatherHub ? ' + gom hộp iot-hub' : ''}`)
        continue
      }
    }

    const r = applyModelOp(h.circuit(), curModel, op)
    if ('error' in r) { notes.push(`✕ ${r.error}`); break }

    rt.log(r.note)
    if (op.op === 'load_template' && !prefersReducedMotion()) {
      const tplBtn = Array.from(document.querySelectorAll<HTMLElement>('button')).find(b => (b.textContent ?? '').includes('Thư viện mẫu'))
      if (tplBtn) {
        const br = tplBtn.getBoundingClientRect()
        if (br.width > 0) {
          highlightRect(br)
          setCursorLabel(r.visual.kind === 'scene' ? r.visual.label : 'Mở mẫu bối cảnh 3D')
          await moveCursorTo({ x: br.left + br.width / 2, y: br.top + br.height / 2 }, { signal: rt.signal, speed: 0.65 })
          rippleAt({ x: br.left + br.width / 2, y: br.top + br.height / 2 })
          highlightRect(null)
        }
      }
    }
    await animateModelVisual(r.visual, speed, usePalette, rt.signal)
    if (rt.signal?.aborted) break
    if (hasEdit && !(await checkUserInterruption(rt))) {
      notes.push('(dừng vì người dùng tự thao tác)')
      break
    }

    commitModelStep(r.model, r.focusIds)
    if (op.op === 'load_template') {
      await nextFrames(4)
      modelStudio?.setCamera('iso', { zoom: 0.82 })
      await sleep(260, rt.signal)
    }
    applied += 1
    notes.push(r.note)
    await nextFrames(2)
  }

  setCursorTether(null)
  setCursorHolding(false)
  highlightRect(null)
  if (committed) {
    modelEditedThisRun = true
    noteChange()
    getHandles!().setModelSel([])
  }
  await nextFrames(2)
  const after = getHandles!()
  const mountedSet = new Set((after.circuit().model?.items ?? []).filter(i => i.type === 'part' && i.part).map(i => i.part!))
  const unmountedSensors = after.circuit().parts.filter(p => SENSES.has(p.type) && !mountedSet.has(p.id))
  const mountWarn = unmountedSensors.length > 0 && (after.circuit().model?.items.length ?? 0) > 0
    ? `\n⚠ CÒN ${unmountedSensors.length} CẢM BIẾN CHƯA GẮN LÊN 3D (${unmountedSensors.map(p => `${p.id}:${p.type}`).join(', ')}) — cảm biến chưa gắn sẽ không đo được vật thể 3D; chỉ cần gắn thêm các cảm biến này (bỏ trống scale để dùng cỡ thu nhỏ thực tế 45%).`
    : ''
  const empty3dWarn = (after.circuit().model?.items.length ?? 0) === 0 && after.circuit().parts.length > 0
    ? '\n⚠ BÀN MÔ HÌNH 3D ĐANG TRỐNG — chưa xong! Hãy hoàn thiện mạch 2D + code (nếu chưa xong), rồi gọi iot_model dựng bối cảnh 3D (nhà/phòng/cổng/bãi xe) + mount_all_parts(gatherHub=true) + link_slot để bàn 3D hoàn chỉnh!'
    : ''
  const stoppedEarly = applied < ops.length
  const summary = stoppedEarly
    ? `Đã áp dụng ${applied}/${ops.length} thao tác 3D rồi dừng`
    : `Đã áp dụng ${applied} thao tác 3D${committed ? ' (một bước hoàn tác)' : ''}`
  return {
    success: !stoppedEarly,
    summary,
    output: `${summary}\n${notes.join('; ')}${mountWarn}${empty3dWarn}\n\n${modelOverviewLine(after.circuit().model, after.circuit(), after.bench, after.operate)}\n${describeModelDoc(after.circuit(), after.circuit().model, { limit: 30 })}`,
  }
}

// ------------------------------------------------------------------ sửa code

interface CodeOp {
  op: string
  file?: string; content?: string; find?: string; replace?: string
  fromLine?: number; toLine?: number; libs?: string
}

const FILE_NAME_RE = /^[\w.-]{1,64}$/

async function waitForEditorValue(expected: string, timeoutMs = 1200): Promise<boolean> {
  const t0 = performance.now()
  while (performance.now() - t0 < timeoutMs) {
    if (sketchEditor && sketchEditor.getValue() === expected) return true
    await nextFrames(2)
  }
  return false
}

/** Mở file trong trình soạn thảo và chờ Monaco hiện đúng nội dung. Trả false nếu Monaco không sẵn sàng. */
async function openInEditor(name: string): Promise<boolean> {
  let h = getHandles!()
  if (h.activeFile() !== name) {
    h.openFile(name)
    await nextFrames(3)
    h = getHandles!()
  }
  const expected = h.files()[name] ?? ''
  return waitForEditorValue(expected)
}

async function typeIntoEditor(text: string, mode: 'replace' | 'append', signal?: AbortSignal) {
  const ed = sketchEditor!
  const dom = ed.dom()
  if (dom && !prefersReducedMotion()) {
    const r = dom.getBoundingClientRect()
    highlightRect(r)
    await moveCursorTo({ x: r.left + Math.min(160, r.width / 2), y: r.top + Math.min(90, r.height / 2) }, { signal })
  }
  const lines = text.split('\n')
  if (prefersReducedMotion() || lines.length <= 2) {
    if (signal?.aborted || userTouched) return
    if (mode === 'replace') ed.replaceAll(text)
    else ed.append(text)
  } else {
    // gõ theo từng cụm dòng để người dùng thấy code xuất hiện dần (tối đa ~1,6 giây)
    const chunks = Math.min(24, lines.length)
    const per = Math.ceil(lines.length / chunks)
    for (let i = 0; i < lines.length; i += per) {
      if (signal?.aborted || userTouched) break
      const piece = lines.slice(i, i + per).join('\n') + (i + per < lines.length ? '\n' : '')
      if (i === 0 && mode === 'replace') ed.replaceAll(piece)
      else ed.append(piece)
      ed.revealLine(Math.min(lines.length, i + per))
      await sleep(Math.max(18, Math.min(70, 1600 / chunks)), signal)
    }
  }
  highlightRect(null)
}

function lineOfOffset(text: string, offset: number): number {
  return text.slice(0, offset).split('\n').length
}

const AUTO_HEADER_LIBS: readonly [RegExp, string[]][] = [
  [/#include\s*[<"]DHT\.h[>"]/i, ['DHT sensor library']],
  [/#include\s*[<"]ESP32Servo\.h[>"]/i, ['ESP32Servo']],
  [/#include\s*[<"]Adafruit_SSD1306\.h[>"]/i, ['Adafruit SSD1306', 'Adafruit GFX Library']],
  [/#include\s*[<"]Adafruit_ST7735\.h[>"]/i, ['Adafruit ST7735 and ST7789 Library', 'Adafruit GFX Library']],
  [/#include\s*[<"]Adafruit_ILI9341\.h[>"]/i, ['Adafruit ILI9341', 'Adafruit GFX Library']],
  [/#include\s*[<"]Adafruit_NeoPixel\.h[>"]/i, ['Adafruit NeoPixel']],
  [/#include\s*[<"]LiquidCrystal_I2C\.h[>"]/i, ['LiquidCrystal I2C']],
  [/#include\s*[<"]U8g2lib\.h[>"]/i, ['U8g2']],
  [/#include\s*[<"]MFRC522\.h[>"]/i, ['MFRC522']],
  [/#include\s*[<"]DallasTemperature\.h[>"]/i, ['DallasTemperature', 'OneWire']],
  [/#include\s*[<"]OneWire\.h[>"]/i, ['OneWire']],
  [/#include\s*[<"]Keypad\.h[>"]/i, ['Keypad']],
  [/#include\s*[<"]RTClib\.h[>"]/i, ['RTClib']],
]

function autoSyncArduinoLibs(h: IotLabHandles): string[] {
  const allCode = Object.values(h.files()).join('\n')
  const existing = h.libs().split(',').map(s => s.trim()).filter(Boolean)
  const lowerSet = new Set(existing.map(s => s.split('@')[0].trim().toLowerCase()))
  const added: string[] = []
  for (const [re, libs] of AUTO_HEADER_LIBS) {
    if (!re.test(allCode)) continue
    for (const lib of libs) {
      if (!lowerSet.has(lib.toLowerCase())) {
        existing.push(lib)
        lowerSet.add(lib.toLowerCase())
        added.push(lib)
      }
    }
  }
  if (added.length) h.setLibs(existing.join(','))
  return added
}

async function codeTool(args: Record<string, unknown>, rt: SurfaceRuntime): Promise<Outcome> {
  if (circuitFailedPendingFix) {
    return fail(
      'Cần sửa lỗi Mạch 2D (iot_circuit) trước khi viết code',
      'Lô iot_circuit vừa gọi bị lỗi nên chưa áp dụng được. Hãy sửa lỗi và gọi lại iot_circuit hoàn tất mạch 2D trước, rồi mới gọi iot_code.',
    )
  }
  const rawOps = (Array.isArray(args.ops) ? args.ops : []) as CodeOp[]
  const ops = rawOps.map(op => ({
    ...op,
    content: typeof op.content === 'string' ? normalizeEol(op.content) : op.content,
    find: typeof op.find === 'string' ? normalizeEol(op.find) : op.find,
    replace: typeof op.replace === 'string' ? normalizeEol(op.replace) : op.replace,
  }))
  if (!ops.length) return fail('iot_code cần danh sách ops.')
  if (ops.length > 12) return fail('Mỗi lần gọi iot_code tối đa 12 thao tác.')

  let h = getHandles!()

  // kiểm tra trước toàn bộ lô trên bản sao
  const virtual: Record<string, string> = Object.fromEntries(
    Object.entries(h.files()).map(([k, v]) => [k, normalizeEol(v)]),
  )
  const errors: string[] = []
  let destructive: string[] = []
  ops.forEach((op, i) => {
    const file = (op.file ?? 'sketch.ino').trim() || 'sketch.ino'
    const where = `ops[${i}] (${op.op} ${file})`
    switch (op.op) {
      case 'write_file':
        if (!FILE_NAME_RE.test(file) || file === 'circuit.json') errors.push(`${where}: tên file không hợp lệ.`)
        else if (typeof op.content !== 'string') errors.push(`${where}: thiếu content.`)
        else if (op.content.length > 60_000) errors.push(`${where}: nội dung quá dài cho một lần ghi.`)
        else virtual[file] = op.content
        break
      case 'append':
        if (virtual[file] == null) errors.push(`${where}: file chưa tồn tại — dùng write_file trước.`)
        else if (typeof op.content !== 'string') errors.push(`${where}: thiếu content.`)
        else virtual[file] = virtual[file] + (virtual[file] && !virtual[file].endsWith('\n') ? '\n' : '') + op.content
        break
      case 'replace_text': {
        if (virtual[file] == null) { errors.push(`${where}: file không tồn tại.`); break }
        const find = op.find ?? ''
        if (!find) { errors.push(`${where}: thiếu find.`); break }
        const count = virtual[file].split(find).length - 1
        if (count === 0) {
          const key = find.trim().split('\n')[0].trim().slice(0, 24)
          const near = key ? virtual[file].split('\n').map((l, n) => ({ l, n: n + 1 })).filter(x => x.l.includes(key.slice(0, 12))).slice(0, 4) : []
          errors.push(`${where}: không tìm thấy đoạn cần thay.${near.length ? ` Dòng gần giống: ${near.map(x => `${x.n}| ${x.l.trim().slice(0, 80)}`).join(' ¦ ')}` : ''} Đọc lại file bằng iot_read (code) rồi dùng đúng nguyên văn hoặc replace_lines.`)
        } else if (count > 1) errors.push(`${where}: đoạn cần thay xuất hiện ${count} lần — thêm ngữ cảnh để khớp đúng một chỗ, hoặc dùng replace_lines.`)
        else virtual[file] = virtual[file].replace(find, () => op.replace ?? '')
        break
      }
      case 'replace_lines': {
        if (virtual[file] == null) { errors.push(`${where}: file không tồn tại.`); break }
        const lines = virtual[file].split('\n')
        const a = Number(op.fromLine), b = Number(op.toLine ?? op.fromLine)
        if (!Number.isInteger(a) || !Number.isInteger(b) || a < 1 || b < a || a > lines.length + 1) { errors.push(`${where}: khoảng dòng ${op.fromLine}–${op.toLine} không hợp lệ (file có ${lines.length} dòng).`); break }
        lines.splice(a - 1, Math.min(b, lines.length) - a + 1, ...(op.content ?? '').split('\n'))
        virtual[file] = lines.join('\n')
        break
      }
      case 'delete_file':
        if (file === 'sketch.ino') errors.push(`${where}: không xóa được file chính sketch.ino.`)
        else if (virtual[file] == null) errors.push(`${where}: file không tồn tại.`)
        else { delete virtual[file]; destructive = [...destructive, file] }
        break
      case 'open_file':
        if (virtual[file] == null) errors.push(`${where}: file không tồn tại.`)
        break
      case 'set_libs':
        if (typeof op.libs !== 'string') errors.push(`${where}: thiếu libs.`)
        break
      default:
        errors.push(`${where}: thao tác không hợp lệ.`)
    }
  })
  if (errors.length) {
    return fail(`Lô thao tác code có ${errors.length} lỗi — CHƯA áp dụng thao tác nào`, `${errors.join('\n')}\n${filesText(h)}`)
  }

  if (!(await ensureEditConsent(rt))) {
    return fail('Người dùng không cho phép Cú sửa code', 'Người dùng đã từ chối. Dừng lại, không thử lại.')
  }
  if (destructive.length && !(await rt.requestConsent('iot-delete-file', `Xóa file ${destructive.join(', ')}?`, 'Nội dung file sẽ bị xóa khỏi sketch (khôi phục được bằng nút "Khôi phục về trước khi Cú thao tác" trong lượt này).', { always: true }))) {
    return fail('Người dùng không cho phép xóa file', 'Người dùng đã từ chối xóa file. Không thử lại.')
  }

  h.setStage('2d-code')
  await sleep(200, rt.signal)
  await nextFrames(4)
  fitCanvas()
  await nextFrames(2)
  h = getHandles!()
  takeRestorePoint(h)
  showCursor()
  userTouched = false

  const notes: string[] = []
  let applied = 0
  for (const op of ops) {
    if (rt.signal?.aborted) break
    if (!(await checkUserInterruption(rt))) { notes.push('(dừng vì người dùng tự thao tác)'); break }
    h = getHandles!()
    const file = (op.file ?? 'sketch.ino').trim() || 'sketch.ino'
    setCursorLabel(`Gõ code: ${file}`)

    if (op.op === 'set_libs') {
      h.setLibs(op.libs ?? '')
      notes.push(`libs = ${op.libs || '(trống)'}`)
    } else if (op.op === 'open_file') {
      await openInEditor(file)
      notes.push(`mở ${file}`)
    } else if (op.op === 'delete_file') {
      const err = h.removeFile(file)
      if (err) { notes.push(`✕ ${err}`); break }
      notes.push(`xóa ${file}`)
    } else {
      if (h.files()[file] == null) {
        const err = h.createFile(file)
        if (err) { notes.push(`✕ ${err}`); break }
        await nextFrames(4)
      }
      const ready = await openInEditor(file)
      const before = normalizeEol(getHandles!().files()[file] ?? '')
      let next = before
      if (op.op === 'write_file') next = op.content ?? ''
      else if (op.op === 'append') next = before + (before && !before.endsWith('\n') ? '\n' : '') + (op.content ?? '')
      else if (op.op === 'replace_text') next = before.replace(op.find!, () => op.replace ?? '')
      else if (op.op === 'replace_lines') {
        const lines = before.split('\n')
        const a = Number(op.fromLine), b = Math.min(Number(op.toLine ?? op.fromLine), lines.length)
        lines.splice(a - 1, b - a + 1, ...(op.content ?? '').split('\n'))
        next = lines.join('\n')
      }

      rt.log(`${op.op} ${file}`)
      if (ready && sketchEditor) {
        if (op.op === 'write_file') await typeIntoEditor(next, 'replace', rt.signal)
        else if (op.op === 'append') await typeIntoEditor(next.slice(before.length), 'append', rt.signal)
        else if (op.op === 'replace_text') {
          const start = before.indexOf(op.find!)
          sketchEditor.revealLine(lineOfOffset(before, start))
          await sleep(prefersReducedMotion() ? 0 : 160, rt.signal)
          if (rt.signal?.aborted || userTouched || start < 0) break
          sketchEditor.replaceRange(start, start + op.find!.length, op.replace ?? '')
        } else {
          sketchEditor.revealLine(Number(op.fromLine))
          await sleep(prefersReducedMotion() ? 0 : 160, rt.signal)
          if (rt.signal?.aborted || userTouched) break
          sketchEditor.replaceLines(Number(op.fromLine), Number(op.toLine ?? op.fromLine), op.content ?? '')
        }
        if (userTouched || rt.signal?.aborted) { notes.push('Đã dừng khi đang nhập code.'); break }
        // Đồng bộ lại nếu Monaco tự định dạng đoạn vừa nhập.
        if (!rt.signal?.aborted && sketchEditor.getValue() !== next) sketchEditor.replaceAll(next)
      } else {
        getHandles!().setActiveContent(next)
      }
      await nextFrames(3)
      notes.push(`${op.op} ${file} (${next.split('\n').length} dòng)`)
    }
    applied += 1
  }

  highlightRect(null)
  if (applied) {
    codeEditedThisRun = true
    sim2DVerifiedThisRun = false
    const autoLibs = autoSyncArduinoLibs(getHandles!())
    if (autoLibs.length) notes.push(`tự nạp thư viện: ${autoLibs.join(', ')}`)
    noteChange()
  }
  await nextFrames(2)
  const stoppedEarly = applied < ops.length
  const summary = stoppedEarly ? `Đã áp dụng ${applied}/${ops.length} thao tác code rồi dừng` : `Đã áp dụng ${applied} thao tác code`
  return {
    success: !stoppedEarly,
    summary,
    output: `${summary}\n${notes.join('; ')}\n${filesText(getHandles!())}\n👉 Bước tiếp theo: gọi iot_sim với action="run" để biên dịch & chạy kiểm tra ngay trên màn hình 2D TRƯỚC khi chuyển sang Mô hình 3D.`,
  }
}

// ------------------------------------------------------------------ mô phỏng

async function waitFor(pred: (h: IotLabHandles) => boolean, timeoutMs: number, signal?: AbortSignal): Promise<boolean> {
  const t0 = performance.now()
  while (performance.now() - t0 < timeoutMs) {
    if (signal?.aborted) return false
    if (pred(getHandles!())) return true
    await sleep(250, signal)
  }
  return pred(getHandles!())
}

async function runAndReport(rt: SurfaceRuntime, waitSeconds: number): Promise<Outcome> {
  let h = getHandles!()
  if (circuitFailedPendingFix) {
    return fail('Mạch 2D vừa gặp lỗi chưa lắp xong', 'Lô iot_circuit trước đó bị lỗi chưa áp dụng được. Hãy sửa và gọi lại iot_circuit hoàn tất mạch 2D trước khi chạy mô phỏng.')
  }
  if (h.boardMode === 'real') return fail('Đang ở chế độ board thật', 'IoT Lab đang ở chế độ "Board thật" — Cú không điều khiển board thật. Nhờ người dùng chuyển về chế độ Sim rồi thử lại.')
  if (!boardOf(h.circuit())) return fail('Mạch chưa có board vi điều khiển', 'Thêm board (esp32-devkit hoặc arduino-uno) bằng iot_circuit trước khi chạy.')
  if (!(h.files()['sketch.ino'] ?? '').trim()) return fail('sketch.ino đang trống', 'Viết code vào sketch.ino bằng iot_code trước khi chạy.')

  autoSyncArduinoLibs(h)
  await waitFor(x => !x.busy, 8000, rt.signal)
  h = getHandles!()

  // Đang ở Giai đoạn 2D (vừa dựng/sửa mạch 2D hoặc code mà chưa sang bước dựng 3D): BẮT BUỘC giữ trên màn hình 2D, KHÔNG nhảy sang 3D!
  const in2DPhase = (circuitEditedThisRun || codeEditedThisRun) && !modelEditedThisRun
  const hasModel = !!h.circuit().model?.items.length
  if (in2DPhase || !hasModel) {
    h.setStage('2d-run')
    await sleep(180, rt.signal)
    await nextFrames(3)
    fitCanvas()
    h = getHandles!()
    const runBtn = document.querySelector<HTMLElement>('[data-iot-run-btn]')
    if (runBtn && !prefersReducedMotion()) {
      const br = runBtn.getBoundingClientRect()
      if (br.width > 0) {
        showCursor()
        highlightRect(br)
        setCursorLabel('Biên dịch & chạy thử trên Mạch 2D')
        await moveCursorTo({ x: br.left + br.width / 2, y: br.top + br.height / 2 }, { signal: rt.signal, speed: 0.7 })
        rippleAt({ x: br.left + br.width / 2, y: br.top + br.height / 2 })
        highlightRect(null)
      }
    }
  } else {
    // Giai đoạn 3D: phóng to 3D toàn màn hình + zoom cận cảnh TRƯỚC khi chạy
    await stageExpanded3D(h, { operate: true, showLog: true, zoom: 0.6 })
    h = getHandles!()
  }

  rt.log(in2DPhase ? 'Biên dịch & chạy thử trên Mạch 2D…' : 'Biên dịch & chạy mô phỏng 3D…')
  setCursorLabel('Biên dịch & chạy')
  await h.run()
  // run() xong nghĩa là phiên đã mở; chờ trạng thái cuối
  const done = await waitFor(x => !x.busy && (x.status === 'running' || x.status === 'failed' || x.status === 'stopped' || x.status === 'idle'), waitSeconds * 1000, rt.signal)
  h = getHandles!()

  if (!done || h.status === 'building') {
    return ok('Vẫn đang biên dịch', `Sau ${waitSeconds}s vẫn đang biên dịch. Gọi iot_sim với action="status" để xem tiếp.\n${clip(tailLines(h.buildLog, 12), 1500)}`)
  }
  if (h.status !== 'running') {
    const log = h.buildLog
    const errs = compileErrors(log)
    return fail(
      errs.length ? `Biên dịch lỗi: ${errs[0]}` : 'Không khởi động được mô phỏng',
      `${errs.length ? `Lỗi biên dịch (file:dòng):\n${errs.join('\n')}\n\n` : ''}Log (cuối):\n${clip(tailLines(log, 25), 2600)}\nSửa đúng dòng lỗi bằng iot_code (replace_text/replace_lines) rồi gọi iot_sim run lại.`,
    )
  }
  if (in2DPhase) sim2DVerifiedThisRun = true
  // cho firmware chạy một nhịp để có serial/mức chân ban đầu
  await sleep(2200, rt.signal)
  h = getHandles!()
  h.showPanel('serial')
  if (!in2DPhase && hasModel) {
    await stageExpanded3D(h, { operate: true, showLog: true, zoom: 0.58 })
    await sleep(300, rt.signal)
    h = getHandles!()
  }
  const live3d = !in2DPhase && hasModel ? `\n--- 3D live ---\n${describeModelLive(h.circuit(), h.circuit().model, h.partEnv, h.world.live)}` : ''
  const nextStageNote = (() => {
    if (in2DPhase) {
      const pts = h.circuit().parts
      const clearHint = circuitClearedThisRun && hasModel
        ? 'xóa mô hình 3D cũ (clear_model / load_template) rồi '
        : !hasModel
          ? 'dựng bối cảnh 3D (load_template hoặc add_item) rồi '
          : ''
      return `\n✓ GIAI ĐOẠN 1/2 (MẠCH 2D & CODE) ĐÃ CHẠY THÀNH CÔNG TRÊN MÀN HÌNH 2D! Bây giờ hãy chuyển sang GIAI ĐOẠN 2/2 (MÔ HÌNH 3D): gọi iot_model để ${clearHint}đưa toàn bộ ${pts.length} linh kiện mạch 2D (${pts.map(p => `${p.id}:${p.type}`).join(', ')}) sang 3D (mount_all_parts gatherHub=true hoặc mount_part) + nối khe chấp hành (link_slot), sau đó gọi iot_sim action="run" & iot_interact kiểm chứng thật trên 3D!`
    }
    if (!hasModel) {
      const pts = h.circuit().parts
      return pts.length
        ? `\n⚠ BÀN MÔ HÌNH 3D ĐANG TRỐNG — CÒN ${pts.length} LINH KIỆN MẠCH 2D CHƯA ĐƯA SANG 3D (${pts.map(p => `${p.id}:${p.type}`).join(', ')}). CHƯA ĐƯỢC DỪNG! Nếu yêu cầu có mô hình/phòng/nhà/cổng/bãi xe/quạt/cửa 3D, hãy gọi NGAY iot_model dựng bối cảnh + mount_all_parts(gatherHub=true) + link_slot, sau đó chạy iot_interact để kiểm chứng thật rồi mới kết thúc!`
        : ''
    }
    const mSet = new Set((h.circuit().model?.items ?? []).filter(i => i.type === 'part' && i.part).map(i => i.part!))
    const miss = h.circuit().parts.filter(p => SENSES.has(p.type) && !mSet.has(p.id))
    return miss.length ? `\n⚠ CÒN ${miss.length} CẢM BIẾN CHƯA GẮN LÊN 3D (${miss.map(p => `${p.id}:${p.type}`).join(', ')}) — chỉ cần gắn thêm cảm biến còn thiếu.` : ''
  })()
  return ok(
    `Mô phỏng đang chạy (engine ${h.engine})`,
    `${statusText(h)}\n--- serial (đầu) ---\n${h.serial.trim() ? clip(tailLines(h.serial, 15), 1500) : '(chưa có dữ liệu serial)'}\n${pinsText(h)}${live3d}${nextStageNote}`,
  )
}

async function simTool(args: Record<string, unknown>, rt: SurfaceRuntime): Promise<Outcome> {
  const action = String(args.action ?? '').trim()
  const waitSeconds = Math.min(100, Math.max(10, Number(args.waitSeconds) || 75))
  let h = getHandles!()
  h.showLab()
  await nextFrames(2)
  h = getHandles!()

  switch (action) {
    case 'status': {
      if (h.status === 'building') await waitFor(x => x.status !== 'building', Math.min(waitSeconds, 40) * 1000, rt.signal)
      h = getHandles!()
      const errs = h.status === 'failed' ? compileErrors(h.buildLog) : []
      return ok(statusText(h), `${errs.length ? `Lỗi biên dịch: ${errs.join(' | ')}\n` : ''}${h.status === 'running' ? `${pinsText(h)}\n--- serial (cuối) ---\n${clip(tailLines(h.serial, 12), 1200)}` : clip(tailLines(h.buildLog, 12), 1500)}`)
    }
    case 'run': {
      // Nếu mạch 2D hoặc code vừa thay đổi so với bản đang chạy trên QEMU → tự dừng phiên cũ và biên dịch nạp lại!
      if ((h.status === 'running' || h.status === 'building') && h.needsRecompile()) {
        await h.stop()
        await waitFor(x => !x.busy, 6000, rt.signal)
        return runAndReport(rt, waitSeconds)
      }
      if (h.status === 'running' || h.status === 'building') {
        const in2DPhase = (circuitEditedThisRun || codeEditedThisRun) && !modelEditedThisRun
        const hasModel = !!h.circuit().model?.items.length
        if (!in2DPhase && hasModel) {
          // Chuyển mượt từ Mạch 2D đã biên dịch sẵn sang Vận hành 3D toàn màn hình mà KHÔNG phải tạo container Docker build lần 2!
          await stageExpanded3D(h, { operate: true, showLog: true, zoom: 0.58 })
          h = getHandles!()
          for (const p of h.circuit().parts) pushPartToSim(h, h.circuit(), p)
          await sleep(1400, rt.signal)
          h = getHandles!()
          const live3d = `\n--- 3D live ---\n${describeModelLive(h.circuit(), h.circuit().model, h.partEnv, h.world.live)}`
          return ok(
            `Đang vận hành trực tiếp trên Mô hình 3D (tái sử dụng phiên ${h.engine} đã chạy)`,
            `${statusText(h)}\n--- serial (mới nhất) ---\n${h.serial.trim() ? clip(tailLines(h.serial, 15), 1500) : '(chưa có dữ liệu serial)'}\n${pinsText(h)}${live3d}\n👉 Tiếp theo: gọi iot_interact để kiểm chứng thật phản ứng trên 3D + Serial!`,
          )
        }
        if (in2DPhase) sim2DVerifiedThisRun = true
        return ok('Mô phỏng đã chạy sẵn với code & mạch hiện tại', `${statusText(h)}\n--- serial (cuối) ---\n${clip(tailLines(h.serial, 12), 1200)}\n${pinsText(h)}`)
      }
      return runAndReport(rt, waitSeconds)
    }
    case 'restart':
      if (h.status === 'running' || h.status === 'building') { await h.stop(); await waitFor(x => !x.busy, 6000, rt.signal) }
      return runAndReport(rt, waitSeconds)
    case 'stop':
      if (h.status !== 'running' && h.status !== 'building') return ok('Mô phỏng không chạy', statusText(h))
      await h.stop()
      await waitFor(x => !x.busy, 6000, rt.signal)
      return ok('Đã dừng mô phỏng', statusText(getHandles!()))
    case 'grade': {
      const labId = typeof args.labId === 'string' && args.labId.trim() ? args.labId.trim() : h.labId
      const lab = ALL_LABS.find(l => l.id === labId)
      if (!lab) return fail('Chưa xác định bài lab để chấm', `Truyền labId. Các bài có tiêu chí: ${ALL_LABS.filter(l => l.checks?.length).map(l => `${l.id} (${l.name})`).join('; ')}`)
      if (!lab.checks?.length) return fail(`Bài "${lab.name}" không có tiêu chí chấm tự động`)
      if (h.status !== 'running') return fail('Mô phỏng chưa chạy', 'Chấm bài cần mô phỏng đang chạy — gọi iot_sim run trước.')
      const results = gradeChecks(h, lab.checks)
      h.showGrade(lab.id, results)
      const passed = results.filter(r => r.pass).length
      return { success: true, summary: `Chấm bài ${lab.id}: đạt ${passed}/${results.length} tiêu chí`, output: `Chấm bài "${lab.name}": đạt ${passed}/${results.length}\n${results.map(r => `${r.pass ? 'ĐẠT ' : 'CHƯA'} — ${r.desc}`).join('\n')}` }
    }
    case 'save': {
      if (h.conflict) return fail('Xung đột: thành viên khác vừa lưu bản mới', 'Thành viên khác vừa lưu thay đổi mới cho mạch/code này. Cú KHÔNG tự lưu đè. Báo cho người dùng để họ chọn "tải bản mới" hoặc "ghi đè" trên thanh cảnh báo của IoT Lab.')
      if (!h.dirty) return ok('Không có thay đổi cần lưu', statusText(h))
      const res = await h.save()
      if (res === 'conflict') return fail('Xung đột khi lưu: thành viên khác vừa lưu bản mới', 'Máy chủ từ chối vì có bản mới hơn của thành viên khác. Cú KHÔNG lưu đè — hãy dừng và báo cho người dùng quyết định.')
      if (res === 'error') return fail('Không lưu được', 'Lưu thất bại (có thể người dùng từ chối quyền ghi hoặc lỗi máy chủ). Không thử lại nếu người dùng đã từ chối.')
      return ok('Đã lưu mạch và code lên máy chủ', statusText(getHandles!()))
    }
    case 'load_lab': {
      const lab = ALL_LABS.find(l => l.id === String(args.labId ?? '').trim())
      if (!lab) return fail('Không có bài lab này', `Các bài lab mẫu: ${ALL_LABS.map(l => `${l.id} (${l.name})`).join('; ')}`)
      const hasExisting = h.circuit().parts.length > 0 || (h.circuit().model?.items.length ?? 0) > 0
      if (hasExisting) {
        const keepOld = await rt.requestConsent(
          'iot-load-lab',
          `Đã có bài hiện tại — làm tiếp hay nạp mẫu "${lab.name}"?`,
          'Nạp bài mẫu sẽ GHI ĐÈ toàn bộ mạch 2D, mô hình 3D và code hiện tại. Bạn muốn giữ bài cũ để làm tiếp hay nạp bài mẫu làm lại từ đầu?',
          { always: true, allowLabel: 'Giữ cái cũ, làm tiếp', denyLabel: 'Làm lại (nạp bài mẫu)', abortOnDeny: false },
        )
        if (keepOld) {
          return fail(
            'Người dùng chọn GIỮ bài cũ để làm tiếp',
            `KHÔNG nạp bài mẫu ghi đè "${lab.id}". Hãy tận dụng mạch/mô hình/code hiện tại và chỉ chỉnh bổ sung đúng phần người dùng yêu cầu.`,
          )
        }
      } else {
        const allowed = await rt.requestConsent('iot-load-lab', `Nạp bài mẫu "${lab.name}"?`, 'Bàn đang trống — Cú sẽ nạp mạch, mô hình 3D (nếu có) và code mẫu vào IoT Lab.', { always: true })
        if (!allowed) return fail('Người dùng không cho phép nạp bài mẫu', 'Người dùng đã từ chối. Không thử lại.')
      }
      takeRestorePoint(h)
      h.loadLab(lab.id)
      noteChange()
      await nextFrames(4)
      fitCanvas()
      if (getHandles!().circuit().model?.items.length) await waitForModelStudio(2200)
      return ok(`Đã nạp bài mẫu ${lab.id}`, `${modelOverviewLine(getHandles!().circuit().model, getHandles!().circuit(), getHandles!().bench, getHandles!().operate)}\n${circuitText(getHandles!().circuit())}\n${filesText(getHandles!())}`)
    }
    case 'undo':
      return h.undo() ? ok('Đã hoàn tác một bước sửa mạch', circuitText(getHandles!().circuit())) : fail('Không còn bước nào để hoàn tác')
    case 'redo':
      return h.redo() ? ok('Đã làm lại một bước sửa mạch', circuitText(getHandles!().circuit())) : fail('Không còn bước nào để làm lại')
    default:
      return fail(`Hành động iot_sim "${action}" không hợp lệ.`)
  }
}

// ------------------------------------------------------------------ tác động linh kiện

interface InteractAction {
  type: string
  part?: string; item?: string; p?: unknown
  light?: number; rain?: number; temp?: number; hum?: number
  prop?: string; value?: unknown; key?: string; text?: string
  topic?: string; payload?: string; ms?: number; pin?: string; pin2?: string
}

const WORLD_ONLY_ACTIONS = new Set(['set_env', 'move_model_item', 'toggle_model_item', 'reset_world', 'wait'])

/** Đẩy giá trị cảm biến hiện tại của một linh kiện vào phiên mô phỏng đang chạy (cùng lệnh mà thanh trượt trên canvas gửi). */
function pushPartToSim(h: IotLabHandles, doc: CircuitDoc, part: CircuitPart): string | null {
  const nets = buildNets(doc)
  const pr = part.props ?? {}
  const gpioOf = (pin: string) => boardGpioFor(nets, { part: part.id, pin })
  const adc = (pin: string, mv: number): boolean => {
    const g = gpioOf(pin)
    if (g == null) return false
    const net = netOf(nets, { part: part.id, pin })
    const avrBoard = net?.pins.some(q => ['arduino-uno', 'arduino-nano'].includes(doc.parts.find(p => p.id === q.part)?.type ?? ''))
    const v = Math.round(Math.max(0, Math.min(avrBoard ? 5000 : 3300, mv)))
    if (avrBoard && g >= 14 && g <= 19) { h.pinCommand(`adc 0 ${g - 14} ${v}`); return true }
    const ch = adcChannelOf(g)
    if (!ch) return false
    h.pinCommand(`adc ${ch.unit} ${ch.ch} ${v}`)
    return true
  }
  const t = part.type
  if (t === 'ultrasonic') return null // IotLabPage tự gửi lại lệnh usonic khi props.distance đổi
  if (t === 'dht22') {
    const g = gpioOf('DAT')
    if (g == null) return 'chân DAT chưa nối vào GPIO'
    h.pinCommand(`dht ${g} ${Math.round(Number(pr.temp ?? 23.5) * 10)} ${Math.round(Number(pr.hum ?? 60) * 10)}`)
    return null
  }
  if (t === 'pot' || t === 'slide-pot') return adc('W', (Number(pr.value ?? 50) / 100) * 3300) ? null : 'chân W chưa nối vào chân analog'
  if (t === 'ldr') return adc('2', 3300 * Math.exp(-Number(pr.lux ?? 500) / 300)) ? null : 'chân 2 chưa nối vào chân analog'
  if (t === 'tmp36') return adc('OUT', 500 + Number(pr.temp ?? 25) * 10) ? null : 'chân OUT chưa nối vào chân analog'
  if (t === 'soil') return adc('A0', 3300 - (Number(pr.moist ?? 40) / 100) * 2100) ? null : 'chân A0 chưa nối vào chân analog'
  if (t === 'joystick') {
    const a = adc('VRX', (Number(pr.jx ?? 50) / 100) * 3300), b = adc('VRY', (Number(pr.jy ?? 50) / 100) * 3300)
    return a || b ? null : 'VRX/VRY chưa nối vào chân analog'
  }
  const feed = ANALOG_FEEDS[t]
  if (feed) return adc(feed.pin, feed.mv(pr)) ? null : `chân ${feed.pin} chưa nối vào chân analog`
  const addr = I2C_SENSOR_ADDR[t], i2c = I2C_FEEDS[t]
  if (addr != null && i2c) {
    for (const [reg, val] of i2c(pr)) h.pinCommand(`i2cset ${addr.toString(16)} ${reg.toString(16)} ${(val & 0xff).toString(16)}`)
    return null
  }
  if (t === 'mpu6050') {
    const g16 = (v: unknown) => Math.round(Number(v ?? 0) * 163.84) & 0xffff
    for (const [k, reg] of [['ax', 0x3b], ['ay', 0x3d], ['az', 0x3f]] as const) {
      const v = k === 'az' && pr.az == null ? g16(100) : g16(pr[k])
      h.pinCommand(`i2cset 68 ${reg.toString(16)} ${((v >> 8) & 0xff).toString(16)}`)
      h.pinCommand(`i2cset 68 ${(reg + 1).toString(16)} ${(v & 0xff).toString(16)}`)
    }
    return null
  }
  if (['touch', 'tilt', 'hall', 'ir-obstacle', 'track', 'pir'].includes(t)) {
    const g = gpioOf(t === 'tilt' ? 'DO' : 'OUT')
    if (g == null) return 'chân tín hiệu chưa nối vào GPIO'
    h.injectPin(g, pr.on ? 1 : 0)
    return null
  }
  return 'linh kiện này chưa hỗ trợ đặt giá trị qua Cú'
}

function buttonTarget(doc: CircuitDoc, part: CircuitPart): { gpio: number; level: number } | null {
  const nets = buildNets(doc)
  const pins = partDef(part).pins.map(p => p.id)
  for (const pin of pins) {
    const net = netOf(nets, { part: part.id, pin })
    if (!net || !net.gpios.length) continue
    // mức khi nhấn = mức của phía bên kia nút (GND → 0, nguồn → 1); mặc định 0 (nút kéo lên)
    const others = pins.filter(p => p !== pin).map(p => netOf(nets, { part: part.id, pin: p })).filter(Boolean) as Net[]
    const level = others.some(n => n.vcc && !n.gnd) ? 1 : 0
    return { gpio: net.gpios[0], level }
  }
  return null
}

async function interactTool(args: Record<string, unknown>, rt: SurfaceRuntime): Promise<Outcome> {
  const actions = (Array.isArray(args.actions) ? args.actions : []) as InteractAction[]
  if (!actions.length) return fail('iot_interact cần danh sách actions.')
  if (actions.length > 12) return fail('Mỗi lần gọi iot_interact tối đa 12 hành động.')
  let h = getHandles!()
  const needsCircuitRun = actions.some(a => !WORLD_ONLY_ACTIONS.has(a.type))
  const hasWorldAction = actions.some(a => a.type !== 'wait' && WORLD_ONLY_ACTIONS.has(a.type))
  if (needsCircuitRun && h.status !== 'running') {
    return fail('Mô phỏng chưa chạy', `Tác động linh kiện cần mô phỏng đang chạy. ${statusText(h)} Gọi iot_sim run trước.`)
  }
  if (hasWorldAction && !h.circuit().model?.items.length) {
    return fail('Mô hình 3D đang trống', 'Cần có mô hình 3D trước khi tác động môi trường/vật thể 3D — gọi iot_model trước.')
  }

  h.showLab()
  const has3DItems = !!(h.circuit().model?.items.length)
  const in3DStage = hasWorldAction || (has3DItems && (modelEditedThisRun || (!circuitEditedThisRun && !codeEditedThisRun)))
  if (in3DStage) {
    await stageExpanded3D(h, { operate: true, showLog: true, zoom: 0.58 })
    h = getHandles!()
  }
  if (h.status === 'running') h.showPanel('serial')
  showCursor()
  const serialBefore = h.serial.length
  const notes: string[] = []
  let failed = 0
  let touchedWorld = false

  const pointAt = async (part: CircuitPart, label: string) => {
    setCursorLabel(label)
    const cur = getHandles!()
    if (cur.bench === 'model') {
      const mounted = cur.circuit().model?.items.find(i => i.type === 'part' && i.part === part.id)
      const at3d = mounted ? projectModelPoint([mounted.p[0], mounted.p[1] + mounted.s[1] * 0.5, mounted.p[2]]) : studioCenter()
      if (at3d) { await moveCursorTo(at3d, { signal: rt.signal, speed: 0.75 }); rippleAt(at3d) }
      return
    }
    const at = toScreen(partCenter(part).x, partCenter(part).y)
    if (at) { await moveCursorTo(at, { signal: rt.signal }); rippleAt(at) }
  }

  for (const act of actions) {
    if (rt.signal?.aborted) break
    h = getHandles!()
    const doc = h.circuit()
    const part = act.part ? doc.parts.find(p => p.id === act.part) : undefined
    const needPart = () => {
      if (part) return true
      notes.push(`✕ ${act.type}: không có linh kiện id "${act.part ?? ''}" (hiện có: ${doc.parts.map(p => p.id).join(', ')})`)
      failed += 1
      return false
    }

    switch (act.type) {
      case 'press_button': {
        if (!needPart()) break
        const target = buttonTarget(doc, part!)
        if (!target) { notes.push(`✕ nút ${part!.id} chưa nối vào GPIO nào của board`); failed += 1; break }
        const hold = Math.min(3000, Math.max(80, Number(act.ms) || 250))
        await pointAt(part!, `Nhấn ${part!.id}`)
        setCursorHolding(true)
        h.injectPin(target.gpio, target.level)
        await sleep(hold, rt.signal)
        getHandles!().injectPin(target.gpio, null)
        setCursorHolding(false)
        await sleep(180, rt.signal)
        notes.push(`nhấn ${part!.id} (GPIO${target.gpio} → ${target.level} trong ${hold}ms)`)
        break
      }
      case 'set_value':
      case 'toggle': {
        if (!needPart()) break
        const prop = String(act.prop ?? (act.type === 'toggle' ? 'on' : '')).trim()
        if (!prop) { notes.push('✕ set_value cần prop'); failed += 1; break }
        const value = act.type === 'toggle' && act.value == null ? !part!.props?.[prop] : coerceValue(act.value)
        await pointAt(part!, `${part!.id}.${prop} = ${String(value)}`)
        const nextDoc: CircuitDoc = { ...doc, parts: doc.parts.map(p => (p.id === part!.id ? { ...p, props: { ...p.props, [prop]: value } } : p)) }
        h.replaceCircuit(nextDoc)
        // Nếu cảm biến đang gắn trên mô hình 3D với auto!==false, đồng bộ luôn môi trường 3D để thế giới 3D không ghi đè ngược lại giá trị cũ!
        if ((doc.model?.items.length ?? 0) > 0 && Number.isFinite(Number(value))) {
          const num = Number(value)
          if (prop === 'temp') { h.world.setEnv({ temp: Math.min(60, Math.max(0, num)) }); touchedWorld = true }
          else if (prop === 'hum') { h.world.setEnv({ hum: Math.min(100, Math.max(0, num)) }); touchedWorld = true }
          else if (prop === 'lux') { h.world.setEnv({ light: Math.min(100, Math.max(0, Math.round(num / 10))) }); touchedWorld = true }
          else if (prop === 'rain') { h.world.setEnv({ rain: Math.min(100, Math.max(0, num)) }); touchedWorld = true }
        }
        await nextFrames(3)
        const warn = pushPartToSim(getHandles!(), nextDoc, nextDoc.parts.find(p => p.id === part!.id)!)
        notes.push(`${part!.id}.${prop} = ${String(value)}${warn ? ` (lưu ý: ${warn})` : ''}`)
        await sleep(250, rt.signal)
        break
      }
      case 'keypad': {
        if (!needPart()) break
        const keys = part!.type === 'keypad-3x4' ? KEYS_3X4 : KEYS_4X4
        const cols = part!.type === 'keypad-3x4' ? 3 : 4
        const i = keys.indexOf(String(act.key ?? '').toUpperCase())
        if (i < 0) { notes.push(`✕ keypad không có phím "${act.key}"`); failed += 1; break }
        const ref = { part: part!.id, row: `R${Math.floor(i / cols) + 1}`, col: `C${(i % cols) + 1}` }
        await pointAt(part!, `Bấm phím ${keys[i]}`)
        h.keypad(ref, true)
        await sleep(Math.min(1500, Math.max(120, Number(act.ms) || 260)), rt.signal)
        getHandles!().keypad(ref, false)
        notes.push(`bấm phím ${keys[i]} trên ${part!.id}`)
        break
      }
      case 'ir_remote': {
        const label = String(act.key ?? '').toUpperCase()
        const code = IR_BUTTONS[label] ?? (typeof act.value === 'string' ? parseInt(act.value.replace(/^0x/i, ''), 16) : Number(act.value))
        if (!Number.isFinite(code)) { notes.push('✕ ir_remote cần key (PWR, MODE, VOL+, VOL-, 1–8) hoặc value là mã hex NEC'); failed += 1; break }
        h.irRemote(code)
        await sleep(450, rt.signal)
        notes.push(`remote IR phát mã 0x${code.toString(16).toUpperCase()}`)
        break
      }
      case 'rfid_tap': {
        const card = part ?? doc.parts.find(p => p.type === 'rfid-card')
        if (!card) { notes.push('✕ mạch chưa có thẻ RFID (rfid-card)'); failed += 1; break }
        await pointAt(card, `Quẹt thẻ ${card.id}`)
        h.rfidTap(card.id, String(card.props?.uid ?? 'A1B2C3D4'))
        await sleep(500, rt.signal)
        notes.push(`quẹt thẻ ${card.id}`)
        break
      }
      case 'serial_write': {
        const text = String(act.text ?? '')
        if (!text) { notes.push('✕ serial_write cần text'); failed += 1; break }
        await h.writeSerial(text)
        await sleep(350, rt.signal)
        notes.push(`gửi serial "${text.slice(0, 40)}"`)
        break
      }
      case 'mqtt_publish': {
        if (!act.topic) { notes.push('✕ mqtt_publish cần topic'); failed += 1; break }
        h.mqttPublish(String(act.topic), String(act.payload ?? ''))
        await sleep(400, rt.signal)
        notes.push(`publish ${act.topic} = ${String(act.payload ?? '')}`)
        break
      }
      case 'wait': {
        const ms = Math.min(5000, Math.max(100, Number(act.ms) || 1000))
        setCursorLabel(`Chờ ${ms}ms`)
        await sleep(ms, rt.signal)
        notes.push(`chờ ${ms}ms`)
        break
      }
      case 'measure': {
        const a = resolvePin(doc, String(act.pin ?? ''))
        if ('error' in a) { notes.push(`✕ ${a.error}`); failed += 1; break }
        const va = h.netVolt(a.ref)
        let vb = 0
        if (act.pin2) {
          const b = resolvePin(doc, String(act.pin2))
          if ('error' in b) { notes.push(`✕ ${b.error}`); failed += 1; break }
          vb = h.netVolt(b.ref) ?? 0
        }
        notes.push(va == null ? `đo ${refStr(a.ref)}: chưa có giá trị điện áp (net chưa được giải)` : `đo ${refStr(a.ref)}${act.pin2 ? ` so với ${act.pin2}` : ''}: ${(va - vb).toFixed(2)} V`)
        break
      }
      case 'set_env': {
        const patch: { light?: number; rain?: number; temp?: number; hum?: number } = {}
        const clampN = (v: unknown, lo: number, hi: number) => Math.min(hi, Math.max(lo, Number(v)))
        if (act.light != null && Number.isFinite(Number(act.light))) patch.light = clampN(act.light, 0, 100)
        if (act.rain != null && Number.isFinite(Number(act.rain))) patch.rain = clampN(act.rain, 0, 100)
        if (act.temp != null && Number.isFinite(Number(act.temp))) patch.temp = clampN(act.temp, 0, 60)
        if (act.hum != null && Number.isFinite(Number(act.hum))) patch.hum = clampN(act.hum, 0, 100)
        if (!Object.keys(patch).length) { notes.push('✕ set_env cần ít nhất một trong light, rain, temp, hum'); failed += 1; break }
        const center = studioCenter()
        setCursorLabel(`Môi trường 3D: ${Object.entries(patch).map(([k, v]) => `${k}=${v}`).join(', ')}`)
        if (center) { await moveCursorTo(center, { signal: rt.signal, speed: 0.7 }); rippleAt(center) }
        h.world.setEnv(patch)
        touchedWorld = true
        notes.push(`môi trường 3D ${Object.entries(patch).map(([k, v]) => `${k}=${v}`).join(', ')}`)
        break
      }
      case 'move_model_item': {
        const m = doc.model
        const it = m?.items.find(i => i.id === act.item) ?? m?.items.find(i => i.id.toLowerCase() === String(act.item ?? '').toLowerCase())
        if (!it) { notes.push(`✕ không có vật 3D id "${act.item ?? ''}"`); failed += 1; break }
        const arr = Array.isArray(act.p) && act.p.length === 3 ? act.p.map(Number) : null
        if (!arr || arr.some(v => !Number.isFinite(v))) { notes.push('✕ move_model_item cần p=[x,y,z]'); failed += 1; break }
        const target: V3 = [round(arr[0], 2), round(arr[1], 2), round(arr[2], 2)]
        const cur = placed(it, h.world.live).p
        const pFrom = projectModelPoint([cur[0], cur[1] + it.s[1] * 0.5, cur[2]])
        const pTo = projectModelPoint([target[0], target[1] + it.s[1] * 0.5, target[2]])
        setCursorLabel(`Kéo ${it.id} → (${target.join(',')})`)
        if (pFrom) await moveCursorTo(pFrom, { signal: rt.signal, speed: 0.7 })
        setCursorHolding(true, it.name ?? it.id)
        h.world.live.pos[it.id] = target
        h.world.live.moved[it.id] = performance.now()
        h.world.bump()
        if (pTo) { await moveCursorTo(pTo, { signal: rt.signal, speed: 0.85 }); rippleAt(pTo) }
        setCursorHolding(false)
        touchedWorld = true
        notes.push(`kéo 3D ${it.id} → [${target.join(', ')}]`)
        break
      }
      case 'toggle_model_item': {
        const m = doc.model
        const it = m?.items.find(i => i.id === act.item) ?? m?.items.find(i => i.id.toLowerCase() === String(act.item ?? '').toLowerCase())
        if (!it) { notes.push(`✕ không có vật 3D id "${act.item ?? ''}"`); failed += 1; break }
        const cur = placed(it, h.world.live).p
        const at = projectModelPoint([cur[0], cur[1] + it.s[1] * 0.5, cur[2]])
        setCursorLabel(`Bật/tắt ${it.name ?? it.id}`)
        if (at) { await moveCursorTo(at, { signal: rt.signal, speed: 0.75 }); rippleAt(at) }
        flip(it, h.world.live)
        h.world.bump()
        touchedWorld = true
        notes.push(`bật/tắt ${it.id}`)
        break
      }
      case 'reset_world': {
        setCursorLabel('Đặt lại thế giới 3D')
        const center = studioCenter()
        if (center) { await moveCursorTo(center, { signal: rt.signal, speed: 0.7 }); rippleAt(center) }
        h.world.reset()
        touchedWorld = true
        notes.push('đã đặt lại thế giới 3D')
        break
      }
      default:
        notes.push(`✕ hành động "${act.type}" không hợp lệ`)
        failed += 1
    }
  }

  setCursorHolding(false)
  await sleep(touchedWorld ? 600 : 350, rt.signal)
  h = getHandles!()
  const fresh = h.serial.length >= serialBefore ? h.serial.slice(serialBefore) : h.serial
  const summary = failed ? `Đã tác động, ${failed} hành động lỗi` : `Đã thực hiện ${actions.length} hành động`
  const live3d = h.circuit().model?.items.length ? `\n--- 3D live ---\n${describeModelLive(h.circuit(), h.circuit().model, h.partEnv, h.world.live)}` : ''
  return {
    success: failed === 0,
    summary,
    output: `${summary}\n${notes.join('; ')}\n--- serial mới ---\n${fresh.trim() ? clip(tailLines(fresh, 25), 2200) : '(không có dòng serial mới)'}\n${pinsText(h)}${live3d}`,
  }
}

// ------------------------------------------------------------------ đăng ký bề mặt

async function execute(call: AiClientToolCall, rt: SurfaceRuntime): Promise<AiClientToolResult> {
  const args = (call.arguments ?? {}) as Record<string, unknown>
  let outcome: Outcome
  if (!getHandles) {
    outcome = fail('IoT Lab chưa sẵn sàng', 'Trang IoT Lab chưa tải xong. Thử lại sau giây lát.')
  } else {
    executing = true
    try {
      const h = getHandles()
      switch (call.name) {
        case 'iot_read': outcome = read(args, h); break
        case 'iot_catalog': outcome = catalog(args); break
        case 'iot_circuit': outcome = await circuitTool(args, rt); break
        case 'iot_model': outcome = await modelTool(args, rt); break
        case 'iot_code': outcome = await codeTool(args, rt); break
        case 'iot_sim': outcome = await simTool(args, rt); break
        case 'iot_interact': outcome = await interactTool(args, rt); break
        default: outcome = fail(`Công cụ "${call.name}" không tồn tại trong IoT Lab.`)
      }
    } catch (e) {
      outcome = fail('Lỗi khi thực thi trong IoT Lab', e instanceof Error ? e.message : String(e))
    } finally {
      executing = false
      setCursorTether(null)
      setCursorHolding(false)
    }
  }
  return { callId: call.callId, name: call.name, success: outcome.success, output: clip(outcome.output, 7800), summary: outcome.summary }
}

/** IotLabPage gọi khi đã tải xong tài liệu; trả hàm gỡ đăng ký. */
export function registerIotAgentSurface(handles: () => IotLabHandles, root: () => HTMLElement | null): () => void {
  getHandles = handles
  // thao tác thật của người dùng (isTrusted) trong lab khi Cú đang thực thi → đánh dấu để Cú tạm dừng ở ranh giới thao tác
  const onUserInput = (e: Event) => {
    if (!executing || !e.isTrusted) return
    const target = e.target as Element | null
    if (!target || isInsideAiUi(target)) return
    if (root()?.contains(target)) userTouched = true
  }
  window.addEventListener('pointerdown', onUserInput, true)
  window.addEventListener('keydown', onUserInput, true)

  const unregister = registerSurface({
    name: 'iot-lab',
    toolPrefix: 'iot_',
    execute,
    describe: () => {
      const h = handles()
      const mc = h.circuit().model?.items.length ?? 0
      return `[IoT Lab đang mở: "${h.projectName}" — ${h.circuit().parts.length} linh kiện, ${mc} vật 3D (khung ${h.bench}, ${h.operate ? 'Vận hành' : 'Lắp ghép'}), ${Object.keys(h.files()).length} file, ${h.status}. Dùng bộ công cụ iot_* (gồm iot_model cho Xưởng mô hình 3D) để đọc/dựng/nối/viết code/chạy và kiểm chứng trực tiếp; không bấm trực tiếp vào canvas mạch, khung 3D hay trình soạn thảo code.]`
    },
    onRunStart: () => {
      userTouched = false
      circuitEditedThisRun = false
      circuitClearedThisRun = false
      circuitFailedPendingFix = false
      codeEditedThisRun = false
      sim2DVerifiedThisRun = false
      modelEditedThisRun = false
      resetApprovedThisRun = false
      editApprovedThisRun = false
    },
  })

  return () => {
    window.removeEventListener('pointerdown', onUserInput, true)
    window.removeEventListener('keydown', onUserInput, true)
    unregister()
    getHandles = null
  }
}
