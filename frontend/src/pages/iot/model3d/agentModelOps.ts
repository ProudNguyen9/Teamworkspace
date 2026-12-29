// Xử lý thuần logic các thao tác điều khiển Xưởng mô hình 3D cho Cú Trí Tuệ.
// TUYỆT ĐỐI KHÔNG import `three` hay DOM ở file này để giữ Three.js lazy-load.
import { isBoardPart, partDef, type CircuitDoc, type CircuitPart } from '../iotModel'
import { actuatorOf, type PartEnv } from '../partIO'
import { CATS, defOf, fold, isSoil, isTank, MODEL_DEFS, paramOf, textOf } from './catalog'
import { HUB_K, hubOf, isInner, partK, repackHub, scalePart, SENSOR_K } from './hub'
import {
  aabbOf, add, cloneItems, emptyModel, MAX_ITEMS, restOn, round, snap, supportHeight, unionAabb, yawItems,
  type ModelDoc, type ModelItem, type V3,
} from './modelDoc'
import { groupIds, insertInto, mid, mountPart, placeNew, touching } from './modelOps'
import { partItem } from './partSize'
import { MODEL_TEMPLATES } from './templates'
import { airPeak, burnOf, fracOf, levelOf, litOf, moistOf, placed, senseProps, SENSES, senseText, type Live } from './world'

/** 25 vật liệu bề mặt (khớp `materials.ts` — không import file đó để tránh kéo `three`). */
export const MODEL_MATS: readonly [string, string][] = [
  ['fomex', 'Fomex'],
  ['plaster', 'Tường sơn'],
  ['carton', 'Bìa carton'],
  ['wood', 'Gỗ'],
  ['planks', 'Sàn gỗ ván'],
  ['bark', 'Vỏ cây'],
  ['acrylic', 'Mica / kính trong'],
  ['plastic', 'Nhựa'],
  ['porcelain', 'Sứ men bóng'],
  ['mirror', 'Gương'],
  ['paint', 'Sơn bóng'],
  ['metal', 'Kim loại'],
  ['foam', 'Xốp'],
  ['fabric', 'Vải'],
  ['concrete', 'Bê tông'],
  ['brick', 'Gạch'],
  ['tile', 'Ngói'],
  ['clay', 'Đất nung'],
  ['paving', 'Gạch lát sân'],
  ['stone', 'Đá ốp'],
  ['ceramic', 'Gạch men'],
  ['asphalt', 'Nhựa đường'],
  ['grass', 'Cỏ'],
  ['soil', 'Đất'],
  ['sand', 'Cát / sỏi'],
]

export const BASE_MATS: readonly [string, string][] = [
  ['fomex', 'Fomex trắng'],
  ['wood', 'Gỗ'],
  ['carton', 'Bìa carton'],
  ['grass', 'Cỏ'],
  ['concrete', 'Xi măng'],
  ['paving', 'Gạch lát sân'],
  ['asphalt', 'Nhựa đường'],
]

const MAT_SET = new Set(MODEL_MATS.map(([k]) => k))
const BENCH_SET = new Set(['circuit', 'model', 'both'])
const CAM_SET = new Set(['iso', 'top', 'front', 'side', 'focus'])
const CUT_SET = new Set(['off', 'x', 'y', 'z'])
const HEX_RE = /^#[0-9a-f]{6}$/i

export interface ModelOp {
  op: string
  id?: string
  ids?: string[]
  type?: string
  name?: string
  templateId?: string
  w?: number
  d?: number
  mat?: string
  color?: string
  p?: unknown
  dp?: unknown
  r?: unknown
  yaw?: number
  deg?: number
  s?: unknown
  params?: unknown
  links?: unknown
  group?: string
  hidden?: boolean
  locked?: boolean
  drop?: boolean
  stand?: boolean
  moveGroup?: boolean
  rotateGroup?: boolean
  part?: string
  slot?: string
  insertInto?: string
  scale?: number
  auto?: boolean
  range?: number
  gatherHub?: boolean
  bench?: string
  operate?: boolean
  camera?: string
  zoom?: number
  focusIds?: string[]
  expand?: boolean
  inspector?: boolean
  liftRoof?: boolean
  showWires?: boolean
  cutAxis?: string
  cutAt?: number
  cutFlip?: boolean
  walk?: boolean
}

export type ModelVisual =
  | { kind: 'add'; type: string; label: string; to: V3; itemId: string }
  | { kind: 'mount'; partId: string; label: string; to: V3; itemId: string }
  | { kind: 'move'; from: V3; to: V3; label: string; itemId: string }
  | { kind: 'link'; from: V3; to: V3; color: string; label: string; itemId: string }
  | { kind: 'point'; at: V3; label: string; itemId?: string }
  | { kind: 'scene'; label: string; focusIds?: string[] }
  | { kind: 'none' }

export type ModelOpResult =
  | { model: ModelDoc; note: string; visual: ModelVisual; focusIds?: string[] }
  | { error: string }

function parseV3(raw: unknown): V3 | null {
  if (!Array.isArray(raw) || raw.length !== 3) return null
  const out = raw.map(v => Number(v))
  if (out.some(v => !Number.isFinite(v))) return null
  return [out[0], out[1], out[2]]
}

function parseJsonObj(raw: unknown): Record<string, unknown> | null {
  if (raw == null) return {}
  if (typeof raw === 'object' && !Array.isArray(raw)) return raw as Record<string, unknown>
  if (typeof raw === 'string') {
    if (!raw.trim()) return {}
    try {
      const v = JSON.parse(raw)
      if (v && typeof v === 'object' && !Array.isArray(v)) return v as Record<string, unknown>
      return null
    } catch {
      return null
    }
  }
  return null
}

function cleanParams(raw: Record<string, unknown>): Record<string, number | string | boolean> {
  const out: Record<string, number | string | boolean> = {}
  for (const [k, v] of Object.entries(raw)) {
    if (typeof v === 'boolean') out[k] = v
    else if (typeof v === 'number' && Number.isFinite(v)) out[k] = v
    else if (typeof v === 'string') out[k] = v.slice(0, 120)
  }
  return out
}

function sanitizeItemId(raw: string): string {
  return raw.trim().replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 48)
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v))
}

function centerOf(it: Pick<ModelItem, 'p' | 's'>): V3 {
  return [round(it.p[0], 2), round(it.p[1] + it.s[1] * 0.5, 2), round(it.p[2], 2)]
}

function findItem(model: ModelDoc, idRaw: string | undefined): ModelItem | undefined {
  if (!idRaw) return undefined
  const t = idRaw.trim()
  return model.items.find(i => i.id === t) ?? model.items.find(i => i.id.toLowerCase() === t.toLowerCase())
}

function findPart(circuit: CircuitDoc, idRaw: string | undefined): CircuitPart | undefined {
  if (!idRaw) return undefined
  const t = idRaw.trim()
  return circuit.parts.find(p => p.id === t) ?? circuit.parts.find(p => p.id.toLowerCase() === t.toLowerCase())
}

function itemLabel(it: ModelItem, circuit: CircuitDoc): string {
  if (it.name) return it.name
  if (it.type === 'part') {
    const p = circuit.parts.find(q => q.id === it.part)
    return p ? `${partDef(p).name} (${p.id})` : (it.part ?? 'linh kiện')
  }
  return defOf(it)?.name ?? it.type
}

function validateLinks(
  type: string,
  linksObj: Record<string, unknown>,
  circuit: CircuitDoc,
): { links: Record<string, string> } | { error: string } {
  const def = MODEL_DEFS[type]
  const slots = def?.slots ?? []
  const out: Record<string, string> = {}
  for (const [slotKey, partRaw] of Object.entries(linksObj)) {
    const slot = slots.find(s => s.key === slotKey)
    if (!slot) {
      return {
        error: slots.length
          ? `Loại "${type}" không có khe "${slotKey}". Các khe hợp lệ: ${slots.map(s => `${s.key} (${s.label}: ${s.accepts.join('/')})`).join('; ')}.`
          : `Loại "${type}" không có khe nối chấp hành nào.`,
      }
    }
    const partId = String(partRaw ?? '').trim()
    if (!partId) continue
    const part = findPart(circuit, partId)
    if (!part) return { error: `Không có linh kiện mạch id "${partId}" để nối vào khe "${slotKey}".` }
    if (!slot.accepts.includes(part.type)) {
      return { error: `Khe "${slotKey}" (${slot.label}) của "${type}" không nhận "${part.type}" (${part.id}). Loại hợp lệ: ${slot.accepts.join(', ')}.` }
    }
    out[slot.key] = part.id
  }
  return { links: out }
}

function collectIds(model: ModelDoc, op: ModelOp): { ids: string[] } | { error: string } {
  const raw = Array.isArray(op.ids) && op.ids.length ? op.ids : op.id ? [op.id] : []
  if (!raw.length) return { error: `${op.op} cần "id" hoặc "ids".` }
  const found: string[] = []
  const missing: string[] = []
  for (const r of raw) {
    const it = findItem(model, String(r))
    if (!it) missing.push(String(r))
    else if (!found.includes(it.id)) found.push(it.id)
  }
  if (missing.length) return { error: `Không tìm thấy vật 3D id: ${missing.join(', ')}.` }
  return { ids: found }
}

function patchItemProps(model: ModelDoc, id: string, fn: (it: ModelItem) => ModelItem): ModelDoc {
  return { ...model, items: model.items.map(i => (i.id === id ? fn(i) : i)) }
}

function validateSetView(op: ModelOp): string | null {
  if (op.bench != null && !BENCH_SET.has(op.bench)) return `set_view: bench "${op.bench}" không hợp lệ (chọn circuit | model | both).`
  if (op.camera != null && !CAM_SET.has(op.camera)) return `set_view: camera "${op.camera}" không hợp lệ (chọn iso | top | front | side | focus).`
  if (op.cutAxis != null && !CUT_SET.has(op.cutAxis)) return `set_view: cutAxis "${op.cutAxis}" không hợp lệ (chọn off | x | y | z).`
  if (op.cutAt != null && !Number.isFinite(Number(op.cutAt))) return 'set_view: cutAt phải là số.'
  if (op.zoom != null && (!Number.isFinite(Number(op.zoom)) || Number(op.zoom) <= 0)) return 'set_view: zoom phải là số dương (0.3–2.0).'
  if (op.expand !== undefined && typeof op.expand !== 'boolean') return 'set_view: expand phải là boolean.'
  if (op.inspector !== undefined && typeof op.inspector !== 'boolean') return 'set_view: inspector phải là boolean.'
  return null
}

/** Áp dụng thuần hàm một thao tác lên mô hình 3D. Trả về mô hình mới + mô tả hoạt ảnh, hoặc lỗi. */
export function applyModelOp(circuit: CircuitDoc, model: ModelDoc, op: ModelOp): ModelOpResult {
  const base = model.base ?? emptyModel().base
  const keepKits = model.kits ? { kits: model.kits } : {}

  switch (op.op) {
    case 'set_base': {
      const mat = op.mat ? op.mat.trim() : base.mat
      if (!MAT_SET.has(mat)) {
        return { error: `Vật liệu tấm đế "${mat}" không hợp lệ. Vật liệu cơ bản: ${BASE_MATS.map(([k]) => k).join(', ')}.` }
      }
      const w = op.w != null && Number.isFinite(Number(op.w)) ? clamp(round(Number(op.w), 1), 10, 200) : base.w
      const d = op.d != null && Number.isFinite(Number(op.d)) ? clamp(round(Number(op.d), 1), 10, 200) : base.d
      return {
        model: { ...model, base: { w, d, mat } },
        note: `tấm đế ${w}×${d}cm (${mat})`,
        visual: { kind: 'scene', label: `Cập nhật tấm đế ${w}×${d} cm` },
      }
    }

    case 'clear_model': {
      const mat = op.mat ? op.mat.trim() : base.mat
      if (!MAT_SET.has(mat)) return { error: `Vật liệu tấm đế "${mat}" không hợp lệ.` }
      const w = op.w != null && Number.isFinite(Number(op.w)) ? clamp(round(Number(op.w), 1), 10, 200) : base.w
      const d = op.d != null && Number.isFinite(Number(op.d)) ? clamp(round(Number(op.d), 1), 10, 200) : base.d
      return {
        model: { version: 1, base: { w, d, mat }, items: [], ...keepKits },
        note: `xoá sạch mô hình (${w}×${d}cm)`,
        visual: { kind: 'scene', label: 'Dọn sạch bàn mô hình 3D' },
      }
    }

    case 'load_template': {
      const tid = String(op.templateId ?? '').trim()
      const tpl = MODEL_TEMPLATES.find(t => t.id === tid) ?? MODEL_TEMPLATES.find(t => t.id.toLowerCase() === tid.toLowerCase())
      if (!tpl) {
        return { error: `Không có mẫu "${tid}". Các mẫu hiện có: ${MODEL_TEMPLATES.map(t => t.id).join(', ')}.` }
      }
      const built = structuredClone(tpl.build())
      const next: ModelDoc = { ...built, ...keepKits }
      return {
        model: next,
        note: `mở mẫu ${tpl.id} (${next.items.length} vật)`,
        visual: { kind: 'scene', label: `Nạp mẫu: ${tpl.name}` },
      }
    }

    case 'add_item': {
      const type = String(op.type ?? '').trim()
      const def = MODEL_DEFS[type]
      if (!def) {
        const key = fold(type)
        const near = Object.values(MODEL_DEFS)
          .filter(x => fold(x.type).includes(key) || fold(x.name).includes(key))
          .slice(0, 6)
          .map(x => `${x.type} (${x.name})`)
        return { error: `Không có loại vật 3D "${type}".${near.length ? ` Gần giống: ${near.join(', ')}.` : ''} Dùng iot_catalog(kind='model_items') để tra.` }
      }
      if (model.items.length >= MAX_ITEMS) return { error: `Mô hình đã đạt tối đa ${MAX_ITEMS} vật.` }
      const id = op.id ? sanitizeItemId(op.id) : mid()
      if (!id) return { error: 'Id vật 3D không hợp lệ.' }
      if (model.items.some(i => i.id === id)) return { error: `Id vật 3D "${id}" đã tồn tại — đặt id khác.` }

      const mat = op.mat?.trim()
      if (mat && !MAT_SET.has(mat)) return { error: `Vật liệu "${mat}" không hợp lệ. Dùng iot_catalog(kind='materials') để xem danh sách.` }
      const color = op.color?.trim()
      if (color && !HEX_RE.test(color)) return { error: `Màu "${color}" phải có dạng hex #rrggbb.` }

      const parsedParams = parseJsonObj(op.params)
      if (!parsedParams) return { error: `params của "${id}" không phải JSON object hợp lệ.` }
      const parsedLinks = parseJsonObj(op.links)
      if (!parsedLinks) return { error: `links của "${id}" không phải JSON object hợp lệ.` }
      const validLinks = validateLinks(type, parsedLinks, circuit)
      if ('error' in validLinks) return validLinks

      const s = op.s != null ? parseV3(op.s) : [...def.size] as V3
      if (!s) return { error: `Kích thước s của "${id}" phải là mảng 3 số [rộng, cao, sâu].` }
      const clampedS: V3 = [clamp(s[0], 0.05, 300), clamp(s[1], 0.05, 300), clamp(s[2], 0.05, 300)]

      const r = op.r != null
        ? parseV3(op.r)
        : op.yaw != null && Number.isFinite(Number(op.yaw))
          ? [0, Number(op.yaw), 0] as V3
          : [0, 0, 0] as V3
      if (!r) return { error: `Góc xoay r của "${id}" phải là mảng 3 số [rx, ry, rz].` }

      const item: ModelItem = { id, type, p: [0, 0, 0], r, s: clampedS }
      if (op.name?.trim()) item.name = op.name.trim().slice(0, 80)
      if (color) item.color = color
      if (mat) item.mat = mat
      if (op.group?.trim()) item.group = op.group.trim().slice(0, 60)
      if (op.hidden === true) item.hidden = true
      if (op.locked === true) item.locked = true
      const params = cleanParams(parsedParams)
      if (Object.keys(params).length) item.params = params
      if (Object.keys(validLinks.links).length) item.links = validLinks.links

      let nextModel: ModelDoc
      let placedItem: ModelItem
      if (op.p != null) {
        const p = parseV3(op.p)
        if (!p) return { error: `Toạ độ p của "${id}" phải là mảng 3 số [x, y, z].` }
        placedItem = { ...item, p: [clamp(round(p[0], 3), -500, 500), clamp(round(p[1], 3), -500, 500), clamp(round(p[2], 3), -500, 500)] }
        if (op.drop) {
          const y = supportHeight(aabbOf(placedItem), model.items, !!def.over)
          placedItem = restOn([placedItem], y)[0]
        }
        nextModel = { ...model, items: [...model.items, placedItem] }
      } else {
        const placed = placeNew(model, [item])
        if (!placed) return { error: `Không thể thêm "${type}" (vượt giới hạn ${MAX_ITEMS} vật).` }
        nextModel = placed.model
        placedItem = nextModel.items.find(i => i.id === id)!
      }
      return {
        model: nextModel,
        note: `+ ${id} (${def.name})`,
        visual: { kind: 'add', type, label: itemLabel(placedItem, circuit), to: centerOf(placedItem), itemId: id },
        focusIds: [id],
      }
    }

    case 'update_item': {
      const it = findItem(model, op.id)
      if (!it) return { error: `Không tìm thấy vật 3D id "${op.id ?? ''}".` }
      if (op.mat != null && op.mat.trim() && !MAT_SET.has(op.mat.trim())) return { error: `Vật liệu "${op.mat}" không hợp lệ.` }
      if (op.color != null && op.color.trim() && !HEX_RE.test(op.color.trim())) return { error: `Màu "${op.color}" phải có dạng hex #rrggbb.` }
      const parsedParams = op.params != null ? parseJsonObj(op.params) : null
      if (op.params != null && !parsedParams) return { error: `params của "${it.id}" không phải JSON object hợp lệ.` }

      let nextIt: ModelItem = structuredClone(it)
      if (op.name !== undefined) {
        if (op.name.trim()) nextIt.name = op.name.trim().slice(0, 80)
        else delete nextIt.name
      }
      if (op.p != null) {
        const p = parseV3(op.p)
        if (!p) return { error: 'update_item: p phải là mảng 3 số [x, y, z].' }
        nextIt.p = [clamp(round(p[0], 3), -500, 500), clamp(round(p[1], 3), -500, 500), clamp(round(p[2], 3), -500, 500)]
      }
      if (op.r != null) {
        const r = parseV3(op.r)
        if (!r) return { error: 'update_item: r phải là mảng 3 số [rx, ry, rz].' }
        nextIt.r = r
      } else if (op.yaw != null && Number.isFinite(Number(op.yaw))) {
        nextIt.r = [nextIt.r[0], round(Number(op.yaw), 2), nextIt.r[2]]
      }
      if (op.s != null && nextIt.type !== 'part') {
        const s = parseV3(op.s)
        if (!s) return { error: 'update_item: s phải là mảng 3 số [w, h, d].' }
        nextIt.s = [clamp(s[0], 0.05, 300), clamp(s[1], 0.05, 300), clamp(s[2], 0.05, 300)]
      }
      if (op.color !== undefined && nextIt.type !== 'part') {
        if (op.color.trim()) nextIt.color = op.color.trim()
        else delete nextIt.color
      }
      if (op.mat !== undefined && nextIt.type !== 'part') {
        if (op.mat.trim()) nextIt.mat = op.mat.trim()
        else delete nextIt.mat
      }
      if (op.group !== undefined) {
        if (op.group.trim()) nextIt.group = op.group.trim().slice(0, 60)
        else delete nextIt.group
      }
      if (op.hidden !== undefined) {
        if (op.hidden) nextIt.hidden = true
        else delete nextIt.hidden
      }
      if (op.locked !== undefined) {
        if (op.locked) nextIt.locked = true
        else delete nextIt.locked
      }
      if (parsedParams) {
        nextIt.params = { ...nextIt.params, ...cleanParams(parsedParams) }
      }
      if (op.auto !== undefined) nextIt.params = { ...nextIt.params, auto: op.auto }
      if (op.range != null && Number.isFinite(Number(op.range))) {
        nextIt.params = { ...nextIt.params, range: clamp(Math.round(Number(op.range)), 2, 30) }
      }
      if (nextIt.type === 'part' && op.scale != null && Number.isFinite(Number(op.scale))) {
        nextIt = scalePart(nextIt, clamp(Number(op.scale), 10, 100) / 100)
      }
      if (op.drop) {
        const rest = model.items.filter(x => x.id !== nextIt.id)
        const y = supportHeight(aabbOf(nextIt), rest, !!defOf(nextIt)?.over)
        nextIt = restOn([nextIt], y)[0]
      }
      const nextModel = patchItemProps(model, it.id, () => nextIt)
      return {
        model: nextModel,
        note: `cập nhật ${it.id}`,
        visual: { kind: 'point', at: centerOf(nextIt), label: `Cập nhật ${itemLabel(nextIt, circuit)}`, itemId: it.id },
        focusIds: [it.id],
      }
    }

    case 'move_item': {
      const it = findItem(model, op.id)
      if (!it) return { error: `Không tìm thấy vật 3D id "${op.id ?? ''}".` }
      const p = op.p != null ? parseV3(op.p) : null
      const dp = op.dp != null ? parseV3(op.dp) : null
      if (!p && !dp) return { error: 'move_item cần toạ độ đích "p" hoặc độ dịch "dp".' }
      const ids = op.moveGroup ? groupIds(model.items, it.id) : [it.id]
      const moving = model.items.filter(i => ids.includes(i.id))
      const rest = model.items.filter(i => !ids.includes(i.id))
      const delta: V3 = p ? [p[0] - it.p[0], p[1] - it.p[1], p[2] - it.p[2]] : dp!
      let moved = moving.map(m => ({
        ...m,
        p: [clamp(round(m.p[0] + delta[0], 3), -500, 500), clamp(round(m.p[1] + delta[1], 3), -500, 500), clamp(round(m.p[2] + delta[2], 3), -500, 500)] as V3,
      }))
      if (op.drop) {
        const over = moved.length === 1 && !!defOf(moved[0])?.over
        moved = restOn(moved, supportHeight(unionAabb(moved), rest, over))
      }
      const swap = new Map(moved.map(m => [m.id, m]))
      const leadAfter = swap.get(it.id)!
      return {
        model: { ...model, items: model.items.map(x => swap.get(x.id) ?? x) },
        note: `dời ${it.id}${ids.length > 1 ? ` (+${ids.length - 1} vật cùng nhóm)` : ''} → (${leadAfter.p.map(v => round(v, 1)).join(', ')})`,
        visual: { kind: 'move', from: centerOf(it), to: centerOf(leadAfter), label: `Dời ${itemLabel(it, circuit)}`, itemId: it.id },
        focusIds: ids,
      }
    }

    case 'rotate_item': {
      const it = findItem(model, op.id)
      if (!it) return { error: `Không tìm thấy vật 3D id "${op.id ?? ''}".` }
      const ids = op.rotateGroup ? groupIds(model.items, it.id) : [it.id]
      const chosen = model.items.filter(i => ids.includes(i.id))
      let next: ModelItem[]
      if (op.stand) {
        next = chosen.map(i => {
          if (i.type === 'part') return i
          const up = Math.abs(i.r[0] % 180) < 45
          const y = unionAabb([i]).min[1]
          return restOn([{ ...i, r: [up ? 90 : 0, i.r[1], 0] }], y)[0]
        })
      } else if (op.r != null) {
        const r = parseV3(op.r)
        if (!r) return { error: 'rotate_item: r phải là mảng 3 số [rx, ry, rz].' }
        next = chosen.map(i => ({ ...i, r }))
      } else if (op.deg != null && Number.isFinite(Number(op.deg))) {
        next = yawItems(chosen, Number(op.deg))
      } else if (op.yaw != null && Number.isFinite(Number(op.yaw))) {
        next = chosen.map(i => ({ ...i, r: [i.r[0], round(Number(op.yaw), 2), i.r[2]] }))
      } else {
        next = yawItems(chosen, 90)
      }
      const swap = new Map(next.map(m => [m.id, m]))
      const leadAfter = swap.get(it.id)!
      return {
        model: { ...model, items: model.items.map(x => swap.get(x.id) ?? x) },
        note: `xoay ${it.id} → (${leadAfter.r.map(v => round(v, 1)).join('°/') }°)`,
        visual: { kind: 'point', at: centerOf(leadAfter), label: `Xoay ${itemLabel(it, circuit)}`, itemId: it.id },
        focusIds: ids,
      }
    }

    case 'remove_item': {
      const got = collectIds(model, op)
      if ('error' in got) return got
      const first = model.items.find(i => i.id === got.ids[0])!
      const drop = new Set(got.ids)
      return {
        model: { ...model, items: model.items.filter(i => !drop.has(i.id)) },
        note: `− ${got.ids.join(', ')}`,
        visual: { kind: 'point', at: centerOf(first), label: `Gỡ ${got.ids.length > 1 ? `${got.ids.length} vật` : itemLabel(first, circuit)}` },
      }
    }

    case 'duplicate_item': {
      const got = collectIds(model, op)
      if ('error' in got) return got
      const src = model.items.filter(i => got.ids.includes(i.id) && i.type !== 'part')
      if (!src.length) return { error: 'Không nhân bản được linh kiện mạch (type="part") — chỉ nhân bản vật dụng 3D.' }
      if (model.items.length + src.length > MAX_ITEMS) return { error: `Vượt giới hạn tối đa ${MAX_ITEMS} vật 3D.` }
      const dp = op.dp != null ? parseV3(op.dp) : [snap(Math.min(20, unionAabb(src).max[0] - unionAabb(src).min[0] + 0.5), 0.5), 0, 0] as V3
      if (!dp) return { error: 'duplicate_item: dp phải là mảng 3 số [dx, dy, dz].' }
      const clones = cloneItems(src, mid, dp)
      return {
        model: { ...model, items: [...model.items, ...clones] },
        note: `nhân bản ${src.length} vật → ${clones.map(c => c.id).join(', ')}`,
        visual: { kind: 'add', type: clones[0].type, label: `Nhân bản ${itemLabel(clones[0], circuit)}`, to: centerOf(clones[0]), itemId: clones[0].id },
        focusIds: clones.map(c => c.id),
      }
    }

    case 'group_items': {
      const got = collectIds(model, op)
      if ('error' in got) return got
      if (got.ids.length < 2) return { error: 'group_items cần ít nhất 2 vật.' }
      const g = op.group?.trim() ? op.group.trim().slice(0, 60) : mid()
      const set = new Set(got.ids)
      const first = model.items.find(i => i.id === got.ids[0])!
      return {
        model: { ...model, items: model.items.map(i => (set.has(i.id) ? { ...i, group: g } : i)) },
        note: `nhóm ${got.ids.length} vật → ${g}`,
        visual: { kind: 'point', at: centerOf(first), label: `Dán nhóm ${got.ids.length} vật`, itemId: first.id },
        focusIds: got.ids,
      }
    }

    case 'ungroup_items': {
      const got = collectIds(model, op)
      if ('error' in got) return got
      const set = new Set(got.ids)
      const first = model.items.find(i => i.id === got.ids[0])!
      return {
        model: {
          ...model,
          items: model.items.map(i => {
            if (!set.has(i.id)) return i
            const { group: _, ...rest } = i
            return rest
          }),
        },
        note: `tách nhóm ${got.ids.length} vật`,
        visual: { kind: 'point', at: centerOf(first), label: `Tách nhóm ${got.ids.length} vật` },
      }
    }

    case 'weld_items': {
      const got = collectIds(model, op)
      if ('error' in got) return got
      const welded = touching(model.items, got.ids)
      if (welded.length < 2) return { error: 'Không có mảnh nào đang chạm vào các vật đã chọn để dính chung.' }
      const g = op.group?.trim() ? op.group.trim().slice(0, 60) : mid()
      const set = new Set(welded)
      const first = model.items.find(i => i.id === welded[0])!
      return {
        model: { ...model, items: model.items.map(i => (set.has(i.id) ? { ...i, group: g } : i)) },
        note: `dính ${welded.length} mảnh thành khối ${g}`,
        visual: { kind: 'point', at: centerOf(first), label: `Dính ${welded.length} mảnh`, itemId: first.id },
        focusIds: welded,
      }
    }

    case 'mount_part': {
      const part = findPart(circuit, op.part ?? op.id)
      if (!part) return { error: `Không tìm thấy linh kiện mạch id "${op.part ?? op.id ?? ''}". Dùng iot_read(overview) để xem danh sách.` }
      const existing = model.items.find(i => i.type === 'part' && i.part === part.id)
      let baseItem = existing ? structuredClone(existing) : partItem(op.id ? sanitizeItemId(op.id) : mid(), part)
      if (!existing && model.items.some(i => i.id === baseItem.id)) baseItem.id = mid()

      if (op.scale != null && Number.isFinite(Number(op.scale))) {
        baseItem = scalePart(baseItem, clamp(Number(op.scale), 10, 100) / 100)
      } else if (!existing && !/^(soil|soil-cap|water)$/.test(part.type)) {
        // Trong mô hình kiến trúc (nhà, bãi xe, cổng...), tự thu nhỏ linh kiện về tỉ lệ thực tế thay vì để cỡ 100% khổng lồ.
        const hasScene = model.items.some(i => /^(wall|floor|road|booth|barrier|car|parking-slot|tree|tank)/.test(i.type))
        if (hasScene) baseItem = scalePart(baseItem, isInner(part.type) ? Math.max(HUB_K, 0.32) : SENSOR_K)
      }
      if (op.name?.trim()) baseItem.name = op.name.trim().slice(0, 80)
      if (op.auto !== undefined) baseItem.params = { ...baseItem.params, auto: op.auto }
      if (op.range != null && Number.isFinite(Number(op.range))) {
        baseItem.params = { ...baseItem.params, range: clamp(Math.round(Number(op.range)), 2, 30) }
      }
      if (op.group?.trim()) baseItem.group = op.group.trim().slice(0, 60)

      let nextModel: ModelDoc
      let placedItem: ModelItem
      if (op.insertInto) {
        const target = findItem(model, op.insertInto)
        if (!target) return { error: `Không tìm thấy vật chứa "${op.insertInto}" cho insertInto.` }
        const at = op.p != null ? parseV3(op.p) ?? target.p : target.p
        const inserted = insertInto(baseItem, part.type, target, at)
        if (!inserted) {
          return {
            error: `Không cắm được "${part.type}" (${part.id}) vào "${target.id}" (${target.type}). Hỗ trợ: water→bình/bồn nước; soil/soil-cap→đất/chậu/luống; ultrasonic/vl53l0x→bình/bồn nước.`,
          }
        }
        placedItem = inserted
        nextModel = existing
          ? patchItemProps(model, existing.id, () => placedItem)
          : { ...model, items: [...model.items, placedItem] }
      } else if (op.p != null) {
        const p = parseV3(op.p)
        if (!p) return { error: 'mount_part: p phải là mảng 3 số [x, y, z].' }
        const r = op.r != null
          ? parseV3(op.r)
          : op.yaw != null && Number.isFinite(Number(op.yaw))
            ? [baseItem.r[0], Number(op.yaw), baseItem.r[2]] as V3
            : baseItem.r
        if (!r) return { error: 'mount_part: r phải là mảng 3 số [rx, ry, rz].' }
        placedItem = { ...baseItem, p: [clamp(round(p[0], 3), -500, 500), clamp(round(p[1], 3), -500, 500), clamp(round(p[2], 3), -500, 500)], r }
        if (op.drop) {
          const rest = model.items.filter(x => x.id !== placedItem.id)
          placedItem = restOn([placedItem], supportHeight(aabbOf(placedItem), rest, false))[0]
        }
        nextModel = existing
          ? patchItemProps(model, existing.id, () => placedItem)
          : { ...model, items: [...model.items, placedItem] }
      } else if (existing) {
        if (op.r != null) {
          const r = parseV3(op.r)
          if (!r) return { error: 'mount_part: r phải là mảng 3 số [rx, ry, rz].' }
          baseItem.r = r
        } else if (op.yaw != null && Number.isFinite(Number(op.yaw))) {
          baseItem.r = [baseItem.r[0], round(Number(op.yaw), 2), baseItem.r[2]]
        }
        placedItem = baseItem
        nextModel = patchItemProps(model, existing.id, () => placedItem)
      } else {
        const r = mountPart(model, part)
        if (!r) return { error: `Không thể gắn "${part.id}" (có thể đã đạt giới hạn ${MAX_ITEMS} vật).` }
        const autoItem = r.model.items.find(i => i.id === r.ids[0])!
        placedItem = { ...autoItem, id: baseItem.id, s: baseItem.s, ...(baseItem.name ? { name: baseItem.name } : {}), ...(baseItem.params ? { params: baseItem.params } : {}), ...(baseItem.group ? { group: baseItem.group } : {}) }
        nextModel = patchItemProps(r.model, autoItem.id, () => placedItem)
      }
      return {
        model: nextModel,
        note: `${existing ? 'chỉnh' : 'gắn'} ${part.id} (${part.type})${op.insertInto ? ` → ${op.insertInto}` : ''}`,
        visual: { kind: 'mount', partId: part.id, label: `Gắn ${partDef(part).name} (${part.id})`, to: centerOf(placedItem), itemId: placedItem.id },
        focusIds: [placedItem.id],
      }
    }

    case 'mount_all_parts': {
      let cur = model
      const mountedIds = new Set(cur.items.map(i => i.part).filter(Boolean))
      const loose = circuit.parts.filter(p => !mountedIds.has(p.id))
      const added: string[] = []
      for (const part of loose) {
        const r = mountPart(cur, part)
        if (!r) return { error: `Vượt giới hạn ${MAX_ITEMS} vật khi gắn "${part.id}".` }
        cur = r.model
        const id = r.ids[0]
        added.push(id)
        if (op.scale != null && Number.isFinite(Number(op.scale))) {
          cur = patchItemProps(cur, id, it => scalePart(it, clamp(Number(op.scale), 10, 100) / 100))
        }
      }
      let hubNote = ''
      if (op.gatherHub && circuit.parts.some(p => isBoardPart(p.type))) {
        const hadHub = !!hubOf(cur)
        const g = repackHub(cur, circuit, mid)
        if (g && g.items.length <= MAX_ITEMS) { cur = g; hubNote = hadHub ? ' + xếp lại hộp iot-hub gọn đẹp' : ' + gom hộp iot-hub' }
      }
      return {
        model: cur,
        note: `gắn ${added.length} linh kiện còn thiếu${hubNote}`,
        visual: { kind: 'scene', label: `Gắn ${added.length} linh kiện lên 3D${hubNote}`, focusIds: added },
        focusIds: added,
      }
    }

    case 'gather_hub': {
      if (!circuit.parts.some(p => isBoardPart(p.type))) return { error: 'Mạch chưa có board vi điều khiển để gom vào hộp.' }
      const hadHub = !!hubOf(model)
      const g = repackHub(model, circuit, mid)
      if (!g) return { error: 'Không thể gom/xếp lại mạch vào hộp iot-hub.' }
      if (g.items.length > MAX_ITEMS) return { error: `Vượt giới hạn tối đa ${MAX_ITEMS} vật 3D.` }
      const hub = hubOf(g)
      const ids = hub?.group ? g.items.filter(i => i.group === hub.group).map(i => i.id) : []
      return {
        model: g,
        note: hadHub ? 'xếp lại hộp iot-hub theo mạch 2D mới' : 'gom board/relay/nguồn vào hộp iot-hub',
        visual: { kind: 'scene', label: hadHub ? 'Xếp lại hộp điều khiển IoT' : 'Gom mạch vào hộp điều khiển IoT', focusIds: ids },
        focusIds: ids,
      }
    }

    case 'link_slot': {
      const it = findItem(model, op.id)
      if (!it) return { error: `Không tìm thấy vật 3D id "${op.id ?? ''}".` }
      const slotKey = String(op.slot ?? '').trim()
      if (!slotKey) return { error: 'link_slot cần tên khe "slot".' }
      const part = findPart(circuit, op.part)
      if (!part) return { error: `Không tìm thấy linh kiện mạch id "${op.part ?? ''}".` }
      const check = validateLinks(it.type, { [slotKey]: part.id }, circuit)
      if ('error' in check) return check
      const nextModel = patchItemProps(model, it.id, cur => ({ ...cur, links: { ...cur.links, ...check.links } }))
      const mountedPart = model.items.find(i => i.type === 'part' && i.part === part.id)
      return {
        model: nextModel,
        note: `nối ${it.id}.${slotKey} ← ${part.id}`,
        visual: {
          kind: 'link',
          from: mountedPart ? centerOf(mountedPart) : add(centerOf(it), [-6, 4, 6]),
          to: centerOf(it),
          color: '#ab1f24',
          label: `Nối ${itemLabel(it, circuit)}.${slotKey} ← ${part.id}`,
          itemId: it.id,
        },
        focusIds: [it.id],
      }
    }

    case 'unlink_slot': {
      const it = findItem(model, op.id)
      if (!it) return { error: `Không tìm thấy vật 3D id "${op.id ?? ''}".` }
      const slotKey = String(op.slot ?? '').trim()
      if (!slotKey) return { error: 'unlink_slot cần tên khe "slot".' }
      if (!it.links?.[slotKey]) return { error: `Vật "${it.id}" không có kết nối ở khe "${slotKey}".` }
      const nextModel = patchItemProps(model, it.id, cur => {
        const links = { ...cur.links }
        delete links[slotKey]
        return { ...cur, links: Object.keys(links).length ? links : undefined }
      })
      return {
        model: nextModel,
        note: `gỡ nối ${it.id}.${slotKey}`,
        visual: { kind: 'point', at: centerOf(it), label: `Gỡ nối ${it.id}.${slotKey}`, itemId: it.id },
      }
    }

    case 'show_all':
      return {
        model: { ...model, items: model.items.map(({ hidden: _, ...rest }) => rest) },
        note: 'hiện lại tất cả vật đang ẩn',
        visual: { kind: 'scene', label: 'Hiện lại tất cả vật 3D' },
      }

    case 'set_view': {
      const err = validateSetView(op)
      if (err) return { error: err }
      return { model, note: 'đổi góc nhìn 3D', visual: { kind: 'none' } }
    }

    default:
      return { error: `Thao tác 3D "${op.op}" không hợp lệ.` }
  }
}

/** Kiểm tra trước toàn bộ lô trên bản sao; trả về danh sách lỗi nếu có (không sửa state thật). */
export function validateModelBatch(circuit: CircuitDoc, ops: ModelOp[]): { errors: string[] } {
  let probe: ModelDoc = structuredClone(circuit.model ?? emptyModel())
  const errors: string[] = []
  ops.forEach((op, i) => {
    if (op.op === 'set_view') {
      const err = validateSetView(op)
      if (err) errors.push(`ops[${i}]: ${err}`)
      return
    }
    const r = applyModelOp(circuit, probe, op)
    if ('error' in r) errors.push(`ops[${i}] (${op.op}): ${r.error}`)
    else probe = r.model
  })
  return { errors }
}

/** Tra danh mục vật 3D / mẫu dựng sẵn / vật liệu cho `iot_catalog`. */
export function describeModelCatalog(args: {
  kind: 'model_items' | 'templates' | 'materials'
  query?: string
  category?: string
  types?: string[]
}): { summary: string; output: string } {
  const q = fold((args.query ?? '').trim())
  const catFilter = fold((args.category ?? '').trim())

  if (args.kind === 'materials') {
    const all = MODEL_MATS.filter(([k, n]) => !q || fold(k).includes(q) || fold(n).includes(q))
    const lines = [
      `Vật liệu tấm đế: ${BASE_MATS.map(([k, n]) => `${k} (${n})`).join(', ')}`,
      `Vật liệu bề mặt (${all.length}): ${all.map(([k, n]) => `${k} (${n})`).join(', ')}`,
    ]
    return { summary: `Danh mục vật liệu (${all.length} loại)`, output: lines.join('\n') }
  }

  if (args.kind === 'templates') {
    const hits = MODEL_TEMPLATES.filter(t =>
      !q || fold(`${t.id} ${t.name} ${t.tag} ${t.desc}`).includes(q),
    )
    if (!hits.length) {
      return { summary: `Không có mẫu khớp "${args.query}"`, output: `Tất cả mẫu: ${MODEL_TEMPLATES.map(t => t.id).join(', ')}` }
    }
    const lines = hits.map(t => `- ${t.id} [${t.tag}] — ${t.name}: ${t.desc}`)
    return {
      summary: `Danh mục ${hits.length} mẫu mô hình 3D`,
      output: `${lines.join('\n')}\nDùng iot_model với op="load_template" và templateId="..." để nạp mẫu.`,
    }
  }

  // model_items
  const types = (args.types ?? []).map(t => t.trim()).filter(Boolean)
  if (types.length) {
    const lines: string[] = []
    for (const t of types.slice(0, 12)) {
      const def = MODEL_DEFS[t]
      if (!def) {
        const near = Object.values(MODEL_DEFS)
          .filter(x => fold(x.type).includes(fold(t)) || fold(x.name).includes(fold(t)))
          .slice(0, 5)
          .map(x => `${x.type} (${x.name})`)
        lines.push(`${t}: KHÔNG có vật 3D này.${near.length ? ` Gần giống: ${near.join(', ')}.` : ''}`)
        continue
      }
      const flags = [
        def.mobile ? 'di động' : '',
        def.over ? 'đặt trên mái' : '',
        def.warm ? 'thân nhiệt (PIR)' : '',
        def.fixed ? 'chất liệu cố định' : '',
      ].filter(Boolean)
      lines.push(`${def.type} — ${def.name} [${def.cat}] | cỡ ${def.size.join('×')} cm | màu ${def.color} | vật liệu ${def.mat}${flags.length ? ` | ${flags.join(', ')}` : ''}`)
      if (def.slots?.length) {
        lines.push(`  slots: ${def.slots.map(s => `${s.key} (${s.label}: ${s.accepts.join('/')})`).join('; ')}`)
      }
      if (def.params?.length) {
        lines.push(`  params: ${def.params.map(p => `${p.key} (${p.min}–${p.max}${p.unit ?? ''}, mặc định ${p.def})`).join(', ')}`)
      }
      if (def.text) lines.push(`  text: ${def.text.key} (mặc định "${def.text.def}")`)
      if (def.hint) lines.push(`  gợi ý: ${def.hint}`)
    }
    return { summary: `Chi tiết ${types.length} vật dụng 3D`, output: lines.join('\n') }
  }

  const all = Object.values(MODEL_DEFS).filter(d => {
    if (catFilter && !fold(d.cat).includes(catFilter)) return false
    if (!q) return true
    const hay = fold(`${d.type} ${d.name} ${d.kw ?? ''} ${d.cat}`)
    return q.split(/\s+/).every(tok => hay.includes(tok))
  })
  if (!all.length) {
    return {
      summary: `Không có vật 3D khớp "${args.query ?? args.category}"`,
      output: `Các nhóm có sẵn: ${CATS.join(', ')}.`,
    }
  }
  const byCat = new Map<string, string[]>()
  for (const d of all.slice(0, 180)) {
    const tag = d.slots?.length ? `[slots:${d.slots.map(s => s.key).join('/')}]` : ''
    const list = byCat.get(d.cat) ?? []
    list.push(`${d.type} (${d.name})${tag}`)
    byCat.set(d.cat, list)
  }
  const lines = [...byCat.entries()].map(([c, list]) => `[${c}] ${list.join('; ')}`)
  return {
    summary: `Danh mục vật 3D: ${all.length} loại`,
    output: `${lines.join('\n')}${all.length > 180 ? '\n…(lọc theo query hoặc category để xem thêm)' : ''}\nGọi iot_catalog(kind='model_items', types=[...]) để xem kích thước, slots và params chi tiết.`,
  }
}

export function modelOverviewLine(
  model: ModelDoc | undefined,
  circuit: CircuitDoc,
  bench: string,
  operate: boolean,
): string {
  const m = model
  if (!m || !m.items.length) {
    return `Mô hình 3D: TRỐNG (khung: ${bench}, chế độ: ${operate ? 'Vận hành' : 'Lắp ghép'}). Dùng iot_model để nạp mẫu hoặc tự dựng.`
  }
  const mounted = new Set(m.items.filter(i => i.type === 'part' && i.part).map(i => i.part!))
  const looseCount = circuit.parts.filter(p => !mounted.has(p.id)).length
  const linkedCount = m.items.filter(i => i.links && Object.keys(i.links).length > 0).length
  const hasHub = !!hubOf(m)
  return `Mô hình 3D: ${m.items.length} vật | đế ${m.base.w}×${m.base.d}cm (${m.base.mat}) | khung: ${bench} | ${operate ? 'Vận hành' : 'Lắp ghép'} | đã gắn ${mounted.size}/${circuit.parts.length} linh kiện${looseCount ? ` (${looseCount} chưa gắn)` : ''} | ${linkedCount} vật nối chấp hành${hasHub ? ' | có hộp iot-hub' : ''}`
}

export function describeModelDoc(
  circuit: CircuitDoc,
  model: ModelDoc | undefined,
  opts: { modelQuery?: string; offset?: number; limit?: number } = {},
): string {
  const m = model ?? emptyModel()
  const mounted = new Set(m.items.filter(i => i.type === 'part' && i.part).map(i => i.part!))
  const loose = circuit.parts.filter(p => !mounted.has(p.id))
  const q = fold((opts.modelQuery ?? '').trim())
  const filtered = q
    ? m.items.filter(it => fold(`${it.id} ${it.type} ${it.name ?? ''} ${it.part ?? ''} ${defOf(it)?.name ?? ''}`).includes(q))
    : m.items
  const offset = Math.max(0, Number(opts.offset) || 0)
  const limit = Math.min(150, Math.max(1, Number(opts.limit) || 80))
  const slice = filtered.slice(offset, offset + limit)

  const lines: string[] = [
    `Tấm đế: ${m.base.w}×${m.base.d} cm (${m.base.mat}) | tổng ${m.items.length} vật${q ? ` (khớp "${opts.modelQuery}": ${filtered.length})` : ''}`,
    loose.length
      ? `Linh kiện mạch CHƯA gắn lên 3D (${loose.length}): ${loose.map(p => `${p.id}=${p.type}`).join(', ')}`
      : 'Linh kiện mạch: tất cả đã gắn lên 3D.',
  ]
  if (!slice.length) {
    lines.push('(Không có vật 3D nào trong khoảng này.)')
    return lines.join('\n')
  }
  lines.push(`Vật 3D (${offset + 1}–${offset + slice.length} / ${filtered.length}):`)
  for (const it of slice) {
    const bits = [
      `${it.id}=${it.type}`,
      it.name ? `"${it.name}"` : '',
      it.part ? `part=${it.part}` : '',
      `p=[${it.p.map(v => round(v, 1)).join(',')}]`,
      it.r.some(v => v !== 0) ? `r=[${it.r.map(v => round(v, 0)).join(',')}]` : '',
      `s=[${it.s.map(v => round(v, 1)).join(',')}]`,
      it.links && Object.keys(it.links).length ? `links=${JSON.stringify(it.links)}` : '',
      it.group ? `grp=${it.group}` : '',
      it.hidden ? 'ẩn' : '',
      it.locked ? 'khoá' : '',
      it.type === 'part' && partK(it) < 0.99 ? `k=${Math.round(partK(it) * 100)}%` : '',
    ].filter(Boolean)
    const def = defOf(it)
    const openSlots = def?.slots?.filter(s => !it.links?.[s.key]).map(s => s.key) ?? []
    if (openSlots.length) bits.push(`khe_trống=${openSlots.join('/')}`)
    if (def?.text) bits.push(`text="${textOf(it)}"`)
    lines.push(`  ${bits.join(' ')}`)
  }
  if (offset + slice.length < filtered.length) {
    lines.push(`… còn ${filtered.length - offset - slice.length} vật — gọi lại với offset=${offset + slice.length}.`)
  }
  return lines.join('\n')
}

export function describeModelLive(
  circuit: CircuitDoc,
  model: ModelDoc | undefined,
  env: PartEnv,
  live: Live,
): string {
  const m = model ?? emptyModel()
  const E = live.env
  const now = performance.now()
  const lines: string[] = [
    `Môi trường 3D: ánh sáng ${E.light}% | mưa ${E.rain}% | nhiệt ${E.temp}°C | độ ẩm ${E.hum}%`,
  ]
  if (!m.items.length) {
    lines.push('(Mô hình 3D đang trống.)')
    return lines.join('\n')
  }
  const sensors = m.items.flatMap(it => {
    const part = it.type === 'part' ? circuit.parts.find(p => p.id === it.part) : undefined
    return part && SENSES.has(part.type) ? [{ it, part }] : []
  })
  if (sensors.length) {
    lines.push(`Cảm biến 3D (${sensors.length}): ${sensors.map(({ it, part }) => {
      const val = it.params?.auto === false ? 'chỉnh tay' : senseText(senseProps(placed(it, live), part, m, live, now) ?? {})
      return `${part.id}(${part.type})=${val || '?'}`
    }).join(' | ')}`)
  }
  const acts = circuit.parts.flatMap(part => {
    const a = actuatorOf(env, part, live.steps[part.id]?.deg)
    return a ? [`${part.id}(${part.type})=${a.angle != null ? `${Math.round(a.angle)}°` : a.on ? `${Math.round(a.on * 100)}%` : 'tắt'}`] : []
  })
  if (acts.length) lines.push(`Chấp hành: ${acts.join(' | ')}`)

  const linkedItems = m.items.filter(i => !i.hidden && i.links && Object.keys(i.links).length > 0)
  if (linkedItems.length) {
    lines.push(`Vật chấp hành 3D: ${linkedItems.map(it => {
      const f = Math.round(fracOf(it, live) * 100)
      return `${it.id}(${it.type})=${f > 50 ? `${f}% MỞ` : `${f}%`}`
    }).join(' | ')}`)
  }

  const air = airPeak(live)
  if (air) lines.push(`Không khí: khói ${Math.round(air.smoke * 100)}% | ga ${Math.round(air.gas * 100)}%`)

  const tanks = m.items.filter(i => isTank(i.type) && !i.hidden)
  if (tanks.length) lines.push(`Mực nước: ${tanks.map(t => `${t.id}=${Math.round(levelOf(t, live))}%`).join(', ')}`)

  const soils = m.items.filter(i => isSoil(i.type) && !i.hidden)
  if (soils.length) lines.push(`Độ ẩm đất: ${soils.map(t => `${t.id}=${Math.round(moistOf(t, live))}%`).join(', ')}`)

  const events = m.items.filter(i => !i.hidden && (i.type === 'fire' || i.type === 'gas-tank'))
  if (events.length) {
    lines.push(`Tình huống: ${events.map(it => it.type === 'fire' ? `${it.id}=${litOf(it, live) ? `cháy(${Math.round(burnOf(it, live) * 100)}%)` : 'tắt'}` : `${it.id}=${live.manual[it.id] ? 'đang mở xả' : 'đóng'}`).join(', ')}`)
  }

  const mobiles = m.items.filter(i => !i.hidden && defOf(i)?.mobile && i.type !== 'fire' && i.type !== 'gas-tank').slice(0, 12)
  if (mobiles.length) {
    lines.push(`Vật di động: ${mobiles.map(it => `${it.id}=[${placed(it, live).p.map(v => round(v, 1)).join(',')}]`).join(', ')}`)
  }
  return lines.join('\n')
}

export { paramOf }
