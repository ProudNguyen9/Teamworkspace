// Mẫu mô hình dựng sẵn — mọi thứ đều là vật rời nên sinh viên tháo ra, cắt lại, thay đổi được.
import { MODEL_DEFS } from './catalog'
import type { ModelBase, ModelDoc, ModelItem, V3 } from './modelDoc'

type Opt = Partial<Omit<ModelItem, 'id' | 'type' | 'p'>> & { yaw?: number }
/** Bộ dựng nhanh: đặt vật theo toạ độ, kích thước mặc định lấy từ thư viện. */
export function builder(prefix: string) {
  const items: ModelItem[] = []
  const add = (type: string, p: V3, { yaw, ...o }: Opt = {}) => {
    const it: ModelItem = { id: `${prefix}${items.length + 1}`, type, p, r: [0, yaw ?? 0, 0], s: [...(MODEL_DEFS[type]?.size ?? [5, 5, 5])], ...o }
    items.push(it)
    return it
  }
  return { items, add }
}
const doc = (base: ModelBase, items: ModelItem[]): ModelDoc => ({ version: 1, base, items })

type B = ReturnType<typeof builder>
/** Rải một loại vật ở nhiều chỗ, mỗi cây to nhỏ khác nhau một chút. */
const strew = (b: B, type: string, at: [number, number][], y = 0, k = 1) => at.forEach(([x, z], i) => {
  const q = k * (0.88 + ((i * 37) % 10) / 36)
  b.add(type, [x, y, z], { s: MODEL_DEFS[type].size.map(v => Math.round(v * q * 10) / 10) as V3, yaw: (i * 67) % 360 })
})

export function houseItems(b: B, links: { door?: string; lamp?: string; awning?: string } = {}) {
  const Y = 0.6, L = (k: string, id?: string) => id ? { links: { [k]: id } } : {}
  b.add('grass', [0, 0, 0], { s: [66, 0.05, 48] })
  b.add('sheet', [0, 0, 0], { s: [33, 0.5, 25], mat: 'stone', color: '#b9b2a4', name: 'Bó nền đá' })
  b.add('floor', [0, 0, 0])
  b.add('wall-window', [0, Y, -10.6], { s: [30, 12, 0.8] })
  b.add('window', [0, Y + 3.85, -10.6])
  b.add('wall-door', [0, Y, 10.6])
  b.add('door', [0, Y, 10.6], L('drive', links.door))
  b.add('wall', [-14.6, Y, 0], { s: [20.4, 12, 0.8], yaw: 90 })
  b.add('wall-window', [14.6, Y, 0], { s: [20.4, 12, 0.8], yaw: 90 })
  b.add('window', [14.6, Y + 3.85, 0], { yaw: 90 })
  b.add('roof-gable', [0, Y + 12, 0])
  b.add('chimney', [9, Y + 16, -6], { s: [2.6, 6.5, 2.6] })
  b.add('ceiling-lamp', [0, Y + 9, 0], L('light', links.lamp))
  b.add('bed', [-9, Y, -4.2]); b.add('cabinet', [-10.5, Y, 7.5], { yaw: 180 })
  b.add('sofa', [8, Y, 5.5], { yaw: 180 }); b.add('table', [8, Y, 1]); b.add('tv', [8, Y, -8])
  b.add('step-stones', [0, 0.05, 18.2], { s: [5.5, 0.4, 11.5] })
  b.add('fence', [-19, 0.05, 22.5], { s: [28, 4, 0.6] }); b.add('fence', [19, 0.05, 22.5], { s: [28, 4, 0.6] })
  b.add('tree', [25, 0.05, -15], { s: [13, 20, 13] }); b.add('tree', [-27, 0.05, 15], { s: [9, 14, 9] })
  b.add('hedge', [0, 0.05, -21], { s: [38, 4.5, 3] })
  strew(b, 'bush', [[-12, 14.6], [12.5, 14.6], [-16.5, 13.6]], 0.05); strew(b, 'flower', [[-7.6, 14.6], [7.6, 14.4], [-5, 20.4], [5.2, 20.2]], 0.05)
  b.add('street-light', [8, 0.05, 20], L('light', links.lamp))
  b.add('awning', [-20, 9.4, -3], { yaw: -90, s: [18, 1, 10], ...L('drive', links.awning) })
  b.add('clothesline', [-21, 0.05, -3], { yaw: 90, s: [16, 7.5, 5] })
  b.add('person', [22, 0.05, 17])
}
/** Nhà bốn không gian: khách, ngủ, bếp ăn, sân vườn — vách và cửa thật để đi lại bên trong. */
export function roomsItems(b: B, links: { door?: string; fan?: string; exhaust?: string; siren?: string; pump?: string; awning?: string; porch?: string } = {}) {
  const Y = 0.6, W = '#f3ece0', L = (k: string, id?: string) => id ? { links: { [k]: id } } : {}
  b.add('sheet', [0, 0, 0], { s: [48, 0.4, 36], mat: 'stone', color: '#b9b2a4', name: 'Bó nền đá' }); b.add('floor', [0, 0, 0], { s: [44, Y, 32] })
  // tường bao
  b.add('wall-window', [-12.8, Y, -15.6], { s: [18.4, 12, 0.8], color: W }); b.add('window', [-12.8, Y + 3.85, -15.6]); b.add('wall', [9.2, Y, -15.6], { s: [25.6, 12, 0.8], color: W })
  b.add('wall-window', [-12, Y, 15.6], { s: [20, 12, 0.8], color: W, params: { dw: 9, dh: 6 } }); b.add('window', [-12, Y + 3.3, 15.6], { s: [9, 6, 0.8] })
  b.add('wall-door', [10, Y, 15.6], { s: [24, 12, 0.8], color: W, params: { dx: 40 } }); b.add('door', [8.2, Y, 15.6], L('drive', links.door))
  b.add('wall', [-21.6, Y, 0], { s: [30.4, 12, 0.8], yaw: 90, color: W }); b.add('wall-window', [21.6, Y, 0], { s: [30.4, 12, 0.8], yaw: 90, color: W, params: { dx: 24 } }); b.add('window', [21.6, Y + 3.85, 6.1], { yaw: 90 })
  // vách trong: phòng ngủ bên trái, bếp bên phải mở ra phòng khách
  b.add('wall-door', [-12.6, Y, -1], { s: [17.2, 12, 0.8], color: '#e3e7dd', params: { dx: 85 } }); b.add('door', [-8.68, Y, -1], { color: '#caa06a' })
  b.add('wall', [-4, Y, -8.3], { s: [13.8, 12, 0.8], yaw: 90, color: '#e3e7dd' }); b.add('wall-door', [8.8, Y, -1], { s: [24.8, 12, 0.8], color: '#efe3cb', params: { dw: 12, dh: 10 } })
  b.add('roof-gable', [0, Y + 12, 0], { s: [47, 9, 36] })
  // phòng khách và bàn ăn
  b.add('rug', [-12.5, Y, 7], { s: [12, 0.2, 9], color: '#c9b79a' }); b.add('sofa', [-6.6, Y, 7], { yaw: -90 }); b.add('table', [-12.5, Y + 0.2, 7], { s: [5, 2, 3], yaw: 90 }); b.add('tv-stand', [-19.4, Y, 7], { yaw: 90, s: [11, 2.6, 3] }); b.add('tv', [-19.4, Y + 2.6, 7], { yaw: 90 })
  b.add('ceiling-fan', [-12.5, Y + 9.3, 7], L('spin', links.fan)); b.add('ceiling-lamp', [8, Y + 9, 7]); b.add('pot', [19, Y, 13], { s: [4, 7.5, 4] })
  b.add('table', [15, Y, 5], { s: [7, 4, 4.6] }); b.add('chair', [13.4, Y, 1.9]); b.add('chair', [16.6, Y, 1.9]); b.add('chair', [13.4, Y, 8.1], { yaw: 180 }); b.add('chair', [16.6, Y, 8.1], { yaw: 180 })
  b.add('siren', [12, Y + 11, -0.6], { s: [1.8, 1.4, 1.8], r: [90, 0, 0], ...L('light', links.siren) })
  // phòng ngủ
  b.add('bed', [-16.4, Y, -9.4], { color: '#52708c' }); b.add('nightstand', [-10.8, Y, -13.6]); b.add('desk-lamp', [-10.8, Y + 3, -13.6], { s: [1.8, 3, 1.8] }); b.add('wardrobe', [-6.3, Y, -9.8], { yaw: -90 })
  // bếp
  b.add('kitchen-counter', [5, Y, -13.3]); b.add('stove', [3, Y + 4.8, -13.3]); b.add('kitchen-cabinet', [5, Y + 7.6, -14.1]); b.add('fridge', [18.6, Y, -13]); b.add('gas-tank', [14, Y, -13.2], { name: 'Bình ga bếp' })
  b.add('exhaust-fan', [14, Y + 6, -15.6], { yaw: 180, s: [4.4, 4.4, 1.4], ...L('spin', links.exhaust) }); b.add('ceiling-lamp', [9, Y + 9, -8])
  // hiên và vườn
  b.add('step-stones', [8.2, 0.02, 28], { s: [5.5, 0.4, 20] }); b.add('street-light', [15, 0, 24], L('light', links.porch)); b.add('garden-light', [3.6, 0, 22], L('light', links.porch)); b.add('person', [12.6, 0, 33], { yaw: 200, name: 'Khách' })
  b.add('awning', [27, 9.4, -4], { yaw: 90, s: [18, 1, 10], ...L('drive', links.awning) }); b.add('clothesline', [28, 0, -4], { yaw: 90, s: [16, 7.5, 5] })
  b.add('garden-bed', [-34, 0, 13], { yaw: 90, params: { moist: 26 }, ...L('pumpIn', links.pump) }); strew(b, 'flower', [[-37, 9], [-31.4, 8.4], [-36.6, 17.4]], 2.6, 0.7); b.add('sprinkler', [-28.6, 0, 13], L('flow', links.pump))
  b.add('tank-inox', [-38, 0, -17], { params: { level: 80, flow: 1 }, ...L('pumpOut', links.pump) }); b.add('pillar', [-27, 0, 26], { s: [1, 8, 1], mat: 'metal', color: '#4a4f55', name: 'Cột cảm biến mưa' }); b.add('pillar', [33, 0, 20], { s: [1, 6, 1], mat: 'metal', color: '#4a4f55', name: 'Cột cảm biến sáng' })
  b.add('tree', [38, 0, -26], { s: [14, 21, 14] }); b.add('tree', [-38, 0, 32], { s: [11, 17, 11] }); b.add('hedge', [0, 0, -36], { s: [70, 4, 3] }); b.add('fence', [-22, 0, 38], { s: [50, 4, 0.6] }); b.add('fence', [31, 0, 38], { s: [34, 4, 0.6] })
  strew(b, 'bush', [[-18, 21], [-8, 21.4], [21, 20.4], [40, 30]]); b.add('bench', [27, 0, 30], { yaw: -30 })
}
export function parkingItems(b: B, links: { gate?: string; red?: string; green?: string } = {}) {
  b.add('road', [0, 0, 13], { s: [14, 0.3, 24] })
  b.add('sheet', [0, 0, -4], { s: [56, 0.3, 10], color: '#6a6f78', mat: 'asphalt', name: 'Sân bãi' })
  ;['A1', 'A2', 'A3', 'A4'].forEach((t, i) => b.add('parking-slot', [-18 + i * 12, 0, -16], { params: { text: t } }))
  b.add('barrier', [1, 0, 6], { s: [17, 7, 2], ...(links.gate ? { links: { drive: links.gate } } : {}) })
  b.add('booth', [-13, 0, 8]); b.add('sign', [12, 0, 4])
  b.add('traffic-light', [12.5, 0, 9], links.red && links.green ? { links: { red: links.red, green: links.green } } : {})
  // hai mảng cây xanh hai bên lối vào
  b.add('grass', [21, 0, 13], { s: [15, 0.5, 14] }); b.add('grass', [-25, 0, 9], { s: [11, 0.5, 14] })
  b.add('tree', [-26, 0.5, 6], { s: [10, 16, 10] }); b.add('tree', [23, 0.5, 9], { s: [10, 15, 10] })
  strew(b, 'bush', [[-26, 13.4], [18, 17], [25.5, 17.2]], 0.5); strew(b, 'flower', [[-22.4, 13], [21.4, 17.4]], 0.5)
  b.add('hedge', [0, 0, -26.4], { s: [58, 3.6, 2.4] })
  b.add('bump', [0, 0.3, 11], { s: [13, 0.5, 1.6] })
  b.add('car', [0, 0.3, 21]); b.add('car', [-18, 0.3, -16], { color: '#2c6fb3', yaw: 180 }); b.add('motorbike', [25, 0, 23], { yaw: 60 })
}
export function tankItems(b: B, links: { pump?: string } = {}) {
  b.add('block', [0, 0, 0], { s: [15, 4, 12], mat: 'wood', color: '#c99a5b', name: 'Bệ gỗ' })
  b.add('tank', [0, 4, 0], { params: { level: 20 }, ...(links.pump ? { links: { pumpIn: links.pump } } : {}) })
  b.add('bar', [0, 0, -7.2], { s: [1, 21, 1], name: 'Cột treo cảm biến' }); b.add('bar', [0, 20.2, -3.4], { s: [1, 0.8, 8.6], name: 'Tay treo' })
  b.add('bucket', [15, 0, 3], { s: [9, 7, 9], params: { level: 90 } })
  b.add('pipe', [10.6, 6.5, 0], { s: [1.2, 13, 1.2] }); b.add('elbow', [8.7, 18, 0], { s: [3.6, 3, 1.2] })
  b.add('faucet', [-8.5, 5, 0], { yaw: -90 }); b.add('pot', [-15, 0, 6])
}

/** Phòng cắt mở: sàn, vách sau và vách trái. */
const room = (b: B, w: number, d: number, h: number, back: string, side: string, floor: Opt = {}) => {
  b.add('floor', [0, 0, 0], { s: [w, 0.8, d], ...floor })
  b.add('wall', [0, 0.8, -d / 2 + 0.4], { s: [w, h, 0.8], color: back }); b.add('wall', [-w / 2 + 0.4, 0.8, 0.4], { s: [d - 0.8, h, 0.8], yaw: 90, color: side })
}

export interface ModelTemplate { id: string; name: string; desc: string; tag: string; build: () => ModelDoc }
const T = (id: string, name: string, tag: string, desc: string, base: ModelBase, f: (b: B) => void): ModelTemplate =>
  ({ id, name, tag, desc, build: () => { const b = builder(`${id}-`); f(b); return doc(base, b.items) } })

export const MODEL_TEMPLATES: ModelTemplate[] = [
  T('bietthu', 'Biệt thự hồ bơi', 'Nhà ở', 'Hai tầng mặt kính, hồ bơi, nhà xe và cổng trượt', { w: 92, d: 72, mat: 'grass' }, b => {
    const W = '#f3efe6', Y = 0.8
    b.add('sheet', [-6, 0, -9], { s: [34, 0.8, 32], mat: 'paving', color: '#d8ccb6', name: 'Sân hiên' })
    // tầng một
    b.add('floor', [-6, 0, -14], { s: [32, 0.9, 20], color: '#b98a5a' })
    b.add('wall', [-6, Y, -23.6], { s: [32, 11, 0.8], color: W }); b.add('wall', [-21.6, Y, -14], { s: [18.4, 11, 0.8], yaw: 90, mat: 'stone', color: '#b5aa98' })
    b.add('wall-window', [9.6, Y, -14], { s: [18.4, 11, 0.8], yaw: 90, color: W, params: { dw: 11, dh: 6 } })
    b.add('wall-door', [-17, Y, -4.4], { s: [10, 11, 0.8], mat: 'planks', color: '#a87447' }); b.add('door', [-17, Y, -4.4], { color: '#4b3324', params: { open: 25 } })
    b.add('glass-wall', [-1, Y, -4.4], { s: [22, 11, 0.6] })
    b.add('sofa', [-2, 0.9, -12], { color: '#7d8790' }); b.add('table', [-2, 0.9, -7.6], { s: [6, 2.4, 3.4] }); b.add('ceiling-lamp', [-2, 8.8, -12]); b.add('pot', [6.6, 0.9, -7])
    // tầng hai
    b.add('sheet', [-6, 11.8, -13], { s: [35, 1, 25], mat: 'plaster', color: '#faf7f0', name: 'Sàn tầng hai' })
    b.add('wall', [-10, 12.8, -23.6], { s: [24, 10, 0.8], color: W }); b.add('wall', [-21.6, 12.8, -16], { s: [14.4, 10, 0.8], yaw: 90, mat: 'planks', color: '#a87447' })
    b.add('wall-window', [1.6, 12.8, -16], { s: [14.4, 10, 0.8], yaw: 90, color: W }); b.add('wall', [-18, 12.8, -8.4], { s: [8, 10, 0.8], mat: 'planks', color: '#a87447' })
    b.add('glass-wall', [-6, 12.8, -8.4], { s: [16, 10, 0.6] }); b.add('bed', [-8, 12.8, -17]); b.add('roof-flat', [-10, 22.8, -15.4], { s: [28, 1.6, 20], color: '#f7f4ec' })
    b.add('railing', [-6, 12.8, -0.9], { s: [34, 3.2, 0.4] }); b.add('railing', [11, 12.8, -13], { s: [24, 3.2, 0.4], yaw: 90 })
    b.add('pillar', [10, Y, -1.6], { s: [1.2, 11, 1.2] }); b.add('pillar', [-22, Y, -1.6], { s: [1.2, 11, 1.2] })
    b.add('parasol', [6, 12.8, -8], { s: [8, 9, 8], color: '#d9a441' }); b.add('pot', [8.6, 12.8, -20]); b.add('pot', [-19, 12.8, -3.4])
    // hồ bơi
    b.add('pool', [-7, 0, 16], { s: [30, 2, 15] }); b.add('sheet', [-7, 0, 27], { s: [34, 0.9, 6.5], mat: 'planks', color: '#b07d4e', name: 'Sàn gỗ' })
    b.add('sun-bed', [-15, 0.9, 27], { yaw: 90 }); b.add('sun-bed', [-1, 0.9, 27], { yaw: 90 }); b.add('parasol', [-8, 0.9, 27], { s: [9, 10, 9] })
    // lối xe
    b.add('sheet', [22, 0, 4], { s: [17, 0.4, 62], mat: 'paving', color: '#a9a49a', name: 'Lối xe' }); b.add('car', [22, 0.4, -14], { color: '#e9ebee' })
    ;[[14.6, -23], [29.4, -23], [14.6, -5], [29.4, -5]].forEach(([x, z]) => b.add('pillar', [x, 0.4, z], { s: [1, 10, 1], color: '#4a4f55', mat: 'metal' })); b.add('roof-flat', [22, 10.4, -14], { s: [18, 1.2, 21], color: '#4a4f55' })
    b.add('gate', [22, 0.2, 34], { s: [16, 6, 1] }); b.add('step-stones', [11, 0, 18], { s: [3.4, 0.4, 28] })
    b.add('hedge', [-16, 0, 33.6], { s: [56, 4, 3] }); b.add('hedge', [-43.6, 0, 0], { s: [66, 4, 3], yaw: 90 }); b.add('hedge', [43.6, 0, 0], { s: [70, 4, 3], yaw: 90 }); b.add('hedge', [0, 0, -33.6], { s: [84, 4, 3] })
    b.add('palm', [-34, 0, 20], { s: [14, 24, 14] }); b.add('palm', [-31, 0, 5], { s: [12, 20, 12] }); b.add('palm', [36, 0, 24], { s: [13, 22, 13] }); b.add('tree', [-33, 0, -20], { s: [14, 21, 14] }); b.add('tree', [36.6, 0, -4], { s: [10, 15, 10] })
    strew(b, 'bush', [[-26, -4], [-26, -12], [34, 14], [37, 12]]); strew(b, 'flower', [[-25, 1], [-28, 12], [-27, 30], [33, 8], [37, 17]])
    b.add('rock', [-37, 0, 12], { s: [6, 4, 5] }); strew(b, 'garden-light', [[13.6 - 4.8, 32], [32, 26], [32, 4], [-25, 24]])
    b.add('person', [4, 0.8, -1.6], { color: '#c96f5a' })
  }),
  T('nha', 'Nhà ngói sân vườn', 'Nhà ở', 'Một tầng mái ngói, cửa mở, đèn, sân cỏ và giàn phơi', { w: 68, d: 50, mat: 'fomex' }, houseItems),
  T('nhaphong', 'Nhà nhiều phòng', 'Nhà ở', 'Phòng khách, ngủ, bếp có vách và cửa thật: xem mặt cắt hoặc đi vào trong', { w: 100, d: 80, mat: 'grass' }, b => roomsItems(b)),
  T('phongngu', 'Phòng ngủ thông minh', 'Nhà ở', 'Phòng cắt mở: rèm, đèn, máy lạnh, quạt, tivi để điều khiển', { w: 46, d: 38, mat: 'fomex' }, b => {
    const Y = 0.8
    b.add('floor', [0, 0, 0], { s: [40, Y, 32] }); b.add('wall-window', [0, Y, -15.6], { s: [40, 17, 0.8], color: '#dfe3dc', params: { dw: 12, dh: 9, dx: 76 } }); b.add('wall', [-19.6, Y, 0.4], { s: [31.2, 17, 0.8], yaw: 90, color: '#efe8da' })
    b.add('curtain', [8.7, Y + 3, -14.5], { s: [17, 13, 1], color: '#8d9a86', params: { open: 45 } })
    b.add('sheet', [-6, Y, 1], { s: [22, 0.2, 18], mat: 'fabric', color: '#c9b79a', name: 'Thảm' })
    b.add('bed', [-6, Y + 0.1, -5.6], { s: [13, 6, 18], color: '#52708c' })
    ;[-15, 3].forEach(x => { b.add('block', [x, Y, -13], { s: [4, 4, 4], mat: 'wood', color: '#a67b52', name: 'Tủ đầu giường' }); b.add('desk-lamp', [x, Y + 4, -13], { s: [2.8, 4.6, 2.8] }) })
    b.add('label', [-6, Y + 11.4, -15], { s: [9, 3.4, 0.3], mat: 'wood', color: '#efe3cb', params: { text: 'NGỦ NGON' } })
    b.add('cabinet', [-17.4, Y, 9], { s: [11, 14, 4], yaw: 90 }); b.add('aircon', [-18.2, Y + 12.4, -4], { yaw: 90 })
    b.add('table', [13, Y, -4], { s: [11, 6, 5.5] }); b.add('chair', [13, Y, 0.6], { s: [4, 8, 4], yaw: 180 }); b.add('tv', [13, Y + 6, -5.4], { s: [8, 5.4, 1.6] })
    b.add('stand-fan', [15.4, Y, 9], { s: [6, 12, 4], yaw: -120 }); b.add('pot', [16, Y, -12], { s: [6, 12, 6] }); b.add('ceiling-lamp', [-6, Y + 12, 3], { s: [4.4, 5, 4.4] }); b.add('person', [5, Y, 9], { s: [4.2, 12.6, 3], color: '#d8b66a', yaw: -40 })
  }),
  T('baixe', 'Bãi giữ xe', 'Giao thông', 'Bốn ô đỗ, barrier, chốt bảo vệ, đèn báo', { w: 62, d: 56, mat: 'concrete' }, parkingItems),
  T('ngatu', 'Khu phố ngã tư', 'Giao thông', 'Bốn nhánh đường, đèn tín hiệu, xe cộ và nhà cao tầng', { w: 86, d: 86, mat: 'paving' }, b => {
    b.add('road-cross', [0, 0, 0])
    ;[[0, 27.4, 0], [0, -27.4, 0], [27.4, 0, 90], [-27.4, 0, 90]].forEach(([x, z, yaw]) => b.add('road', [x, 0, z], { s: [12, 0.3, 30.8], yaw }))
    b.add('traffic-light', [9, 0.7, 9]); b.add('traffic-light', [-9, 0.7, 9], { yaw: -90 }); b.add('traffic-light', [-9, 0.7, -9], { yaw: 180 }); b.add('traffic-light', [9, 0.7, -9], { yaw: 90 })
    b.add('building', [-29, 0, -29], { s: [18, 34, 16], color: '#e6dccb' }); b.add('building', [-13.4, 0, -33], { s: [10, 20, 12], color: '#b98f74' }); b.add('building', [29, 0, -28], { s: [20, 24, 14], color: '#cfd4d6' }); b.add('building', [-31, 0, 29], { s: [15, 18, 14], color: '#d9b98f', yaw: 90 })
    // công viên góc phố
    b.add('grass', [27, 0, 27], { s: [28, 0.5, 28] }); b.add('step-stones', [27, 0.4, 27], { s: [4, 0.4, 26], yaw: 45 }); b.add('bench', [20, 0.5, 33], { yaw: 135 }); b.add('bench', [33, 0.5, 21], { yaw: -45 })
    b.add('tree', [18, 0.5, 21], { s: [10, 16, 10] }); b.add('tree', [35, 0.5, 34], { s: [12, 18, 12] }); b.add('tree', [21, 0.5, 38], { s: [8, 12, 8] }); strew(b, 'flower', [[29, 18], [18, 28], [38, 27]], 0.5); strew(b, 'bush', [[38, 16], [16, 38]], 0.5)
    ;[[-9, -18, 0], [9, 19, 180], [-19, 9, -90], [19, -9, 90]].forEach(([x, z, yaw]) => b.add('street-light', [x, 0, z], { yaw }))
    ;[[-15, -20], [15, -19], [-18, 19], [40, -10]].forEach(([x, z], i) => b.add('tree', [x, 0, z], { s: [6 + i % 2, 10 + i, 6 + i % 2] }))
    b.add('car', [3, 0.3, 26], {}); b.add('car', [-3, 0.3, -24], { yaw: 180, color: '#e0a81e' }); b.add('truck', [-26, 0.3, 3], { yaw: -90 }); b.add('car', [30, 0.3, -3], { yaw: 90, color: '#eceef0' }); b.add('motorbike', [3.6, 0.3, 14.5])
    b.add('person', [10.6, 0.7, 13.4]); b.add('person', [-11, 0, 15], { color: '#c96f5a', yaw: 90 }); b.add('trash-bin', [13.4, 0, 14.4], { s: [2.4, 4, 2.4] })
  }),
  T('vuon', 'Nông trại thông minh', 'Nông nghiệp', 'Nhà kính, luống rau, bồn nước, béc phun và pin mặt trời', { w: 88, d: 66, mat: 'grass' }, b => {
    b.add('sheet', [-24, 0, -10], { s: [30, 0.3, 34], mat: 'soil', color: '#9a7350', name: 'Nền đất nhà kính' }); b.add('greenhouse', [-24, 0.3, -10], { s: [28, 16, 32] })
    ;[-22, -14, -6, 2].forEach(z => b.add('garden-bed', [-24, 0.3, z], { s: [23, 3, 5.4], params: { moist: 60 } }))
    b.add('sheet', [14, 0, -13], { s: [44, 0.2, 28], mat: 'soil', color: '#a47a55', name: 'Ruộng rau' })
    ;[-23, -16.4, -9.8, -3.2].forEach((z, i) => { b.add('crop', [14, 0.1, z], { s: [40, 3, 5], color: ['#6bb04c', '#8fbf3f', '#4f9d57', '#a6c24a'][i], params: { moist: 62 } }); [2, 26].forEach(x => b.add('sprinkler', [x, 1.2, z + 3.2], { s: [1.4, 3.6, 1.4] })) })
    b.add('step-stones', [-2, 0, 6.6], { s: [5, 0.4, 82], yaw: 90 })
    b.add('tank-inox', [-32, 0, 20], { s: [13, 20, 12], params: { level: 75 } }); b.add('pipe', [-18.6, 1.4, 14], { s: [1.1, 14, 1.1], r: [0, 0, 90], name: 'Ống dẫn' })
    b.add('block', [-14, 0, 21], { s: [13, 9, 10], mat: 'planks', color: '#9c3d2f', name: 'Nhà kho' }); b.add('roof-gable', [-14, 9, 21], { s: [16, 6, 13], color: '#6b6f75', mat: 'metal' }); b.add('door', [-14, 0, 26.1], { s: [5, 7, 0.6], color: '#f0e8d8' })
    ;[4, 18].forEach(x => b.add('solar-panel', [x, 0, 16], { params: { open: 35 } })); b.add('wind-turbine', [34, 0, 16], { s: [15, 28, 3] })
    b.add('pond', [16, 0, 26.4], { s: [18, 2, 9], params: { level: 80 } }); b.add('tree', [38.6, 0, 27], { s: [9, 14, 9] }); b.add('tree', [-39, 0, 9], { s: [8, 12, 8] }); b.add('palm', [29.6, 0, 27], { s: [10, 16, 10] })
    strew(b, 'bush', [[-4, 28], [-22, 29], [40, 6]]); strew(b, 'flower', [[-4, 15], [-6.4, 20], [-2.4, 23]]); b.add('fence', [0, 0, 32.4], { s: [86, 3.4, 0.6] })
    b.add('person', [-6, 0.4, 7], { color: '#c96f2c', yaw: 40 }); b.add('dog', [-2, 0.4, 8.6], { yaw: 60 })
  }),
  T('congvien', 'Công viên hồ nước', 'Đô thị', 'Hồ, lối dạo, ghế đá, đèn và thùng rác thông minh', { w: 88, d: 68, mat: 'grass' }, b => {
    const P = { mat: 'paving', color: '#d3c3a6', name: 'Lối dạo' }
    b.add('sheet', [0, 0, 22], { s: [88, 0.3, 7], ...P }); b.add('sheet', [-25, 0, -7.8], { s: [6, 0.3, 52.4], ...P }); b.add('sheet', [25, 0, -7.8], { s: [6, 0.3, 52.4], ...P })
    b.add('pond', [0, 0, -4], { s: [38, 2.4, 26], params: { level: 85 } }); b.add('rock', [13, 0, 9.6], { s: [6, 4.4, 5] }); b.add('rock', [-15, 0, 7.6], { s: [5, 3, 4] })
    ;[-14, 12].forEach(x => b.add('bench', [x, 0, 16.6])); b.add('bench', [-30.4, 0, -4], { yaw: 90 }); b.add('bench', [30.4, 0, -12], { yaw: -90 })
    ;[[-20.4, 17], [20.4, 17], [-20.6, -26], [20.6, -26]].forEach(([x, z], i) => b.add('street-light', [x, 0, z], { yaw: i % 2 ? 180 : 0 })); strew(b, 'garden-light', [[-6, 17], [4, 17], [-30, 8], [30, 6]])
    ;[[-37, -24, 15], [-38, 4, 12], [37, -22, 14], [38, 6, 13], [-33, 30, 7], [34, 29.4, 7], [2, -27, 13], [-11, -28, 9]].forEach(([x, z, s]) => b.add('tree', [x, 0, z], { s: [s, s * 1.5, s] })); b.add('pine', [13.6, 0, -28], { s: [8, 18, 8] }); b.add('pine', [-33, 0, -11], { s: [7, 15, 7] })
    strew(b, 'bush', [[-31, 14], [32, 15], [18, -29], [31, -4]]); strew(b, 'flower', [[-9, 16.4], [-1, 16.6], [8, 16.6], [18, 12], [-19.6, 10], [33, 14]]); b.add('trash-bin', [17, 0, 17], { s: [3, 5, 3] })
    b.add('person', [-6, 0.3, 22]); b.add('dog', [-2, 0.3, 23], { yaw: 90 }); b.add('person', [25, 0.3, 2], { color: '#c96f5a', yaw: 180 }); b.add('hedge', [0, 0, 31], { s: [56, 3.4, 3] })
  }),
  T('bonnuoc', 'Bồn nước tự động', 'Nước', 'Bình trong, ống dẫn, xô nguồn và giá treo cảm biến', { w: 44, d: 32, mat: 'wood' }, tankItems),
  // ---- mẫu dùng thư viện mở rộng ----
  T('bep', 'Bếp ăn thông minh', 'Nhà ở', 'Bếp gas, hút mùi, bồn rửa, tủ lạnh, bàn ăn; hợp làm bài báo rò ga', { w: 50, d: 40, mat: 'fomex' }, b => {
    const Y = 0.8
    room(b, 44, 34, 13, '#e9ece6', '#f3efe6', { mat: 'ceramic', color: '#e8e2d6' })
    b.add('fridge', [-18.6, Y, -14]); b.add('kitchen-counter', [-9, Y, -14.4]); b.add('kitchen-sink', [1.2, Y, -14.4]); b.add('kitchen-counter', [11.4, Y, -14.4])
    b.add('stove', [-8.4, Y + 4.8, -14.2]); b.add('range-hood', [-8.4, Y + 7, -14.4]); b.add('kitchen-cabinet', [11.4, Y + 7.6, -15.2])
    b.add('window', [1.2, Y + 6.8, -16.2], { s: [6, 5, 0.8] }); b.add('microwave', [8, Y + 4.8, -14.4]); b.add('rice-cooker', [12.4, Y + 4.8, -14.2]); b.add('kettle', [15.6, Y + 4.8, -14.2]); b.add('coffee-machine', [-14, Y + 4.8, -14.4])
    b.add('gas-tank', [-20, Y, -9.4]); b.add('water-purifier', [-20.4, Y, -5], { yaw: 90 }); b.add('washing-machine', [-19.8, Y, 0], { yaw: 90 }); b.add('wall-clock', [-21.2, Y + 8, 5], { yaw: 90 })
    b.add('rug', [5, Y, 3], { s: [19, 0.2, 14], color: '#7d8f86' }); b.add('dining-set', [5, Y + 0.2, 3]); b.add('vase', [18, Y, -9], { s: [3.4, 7.4, 3.4] }); b.add('chandelier', [5, Y + 8.4, 3], { s: [6, 4.6, 6] })
    b.add('extinguisher', [-20.6, Y, 9]); b.add('trash-bin', [19.4, Y, -13.8], { s: [2.8, 4.4, 2.8] }); b.add('person', [-5, Y, -8], { color: '#c96f5a', yaw: 170 }); b.add('cat', [-9, Y, 8], { yaw: 60 })
  }),
  T('lophoc', 'Lớp học thông minh', 'Trường học', 'Bảng, máy chiếu, chín bàn học, kệ sách và máy lạnh', { w: 58, d: 48, mat: 'fomex' }, b => {
    const Y = 0.8
    room(b, 52, 42, 14, '#eef0e6', '#e6ecec')
    b.add('sheet', [0, Y, -16], { s: [40, 1, 8.6], mat: 'planks', color: '#a9743f', name: 'Bục giảng' }); b.add('whiteboard', [-7, Y + 4, -19.8], { s: [22, 8, 0.6] }); b.add('projector-screen', [13, Y + 3, -19.6], { s: [14, 9.6, 0.8] })
    b.add('podium', [-17, Y + 1, -14.6]); b.add('office-desk', [5, Y + 1, -14.6], { s: [9, 4.2, 4] }); b.add('laptop', [4, Y + 5.2, -14.6], { yaw: 180 }); b.add('person', [-4, Y + 1, -15.4], { color: '#3f6f9e' })
    ;[-13, 0, 13].forEach(x => [-3, 5, 13].forEach((z, i) => { b.add('school-desk', [x, Y, z], { yaw: 180 }); if ((x + i) % 3) b.add('child', [x + 1, Y, z + 1.8], { yaw: 180, color: ['#c3272e', '#2c6fb3', '#e0a81e'][i] }) }))
    b.add('bookshelf', [-24, Y, 6], { yaw: 90 }); b.add('locker', [-23.7, Y, 15.4], { yaw: 90 }); b.add('aircon', [-24.4, Y + 10.6, -8], { yaw: 90 }); b.add('wall-clock', [21.6, Y + 9.6, -20.2]); b.add('flag', [-23.4, Y, -17], { s: [5, 13, 2] })
    b.add('projector', [13, Y + 11, -3]); b.add('bar', [13, Y + 12.2, -11.4], { s: [0.5, 0.5, 17.4], mat: 'metal', name: 'Giá treo máy chiếu' })
  }),
  T('vanphong', 'Văn phòng và phòng máy chủ', 'Trường học', 'Quầy lễ tân, cửa soát vé, bàn làm việc, tủ máy chủ và máy lạnh', { w: 72, d: 52, mat: 'fomex' }, b => {
    const Y = 0.8
    room(b, 66, 44, 13, '#eceef0', '#dfe6ea', { color: '#a98a68' })
    b.add('glass-wall', [12, Y, -11.4], { s: [20, 12, 0.6], yaw: 90 }); b.add('glass-wall', [25.4, Y, -1.4], { s: [15.4, 12, 0.6] }); b.add('sheet', [22.6, Y, -11.6], { s: [20.6, 0.2, 19.6], mat: 'ceramic', color: '#c9d2d8', name: 'Sàn nâng' })
    ;[16, 21, 26].forEach(x => b.add('server-rack', [x, Y + 0.2, -17.6])); b.add('battery-bank', [28.2, Y + 0.2, -9], { s: [8, 7, 4] }); b.add('aircon', [21, Y + 11, -20.6], { s: [8, 2, 2] })
    ;[-24, -11.5, 1].forEach((x, i) => { b.add('office-desk', [x, Y, -15]); b.add('computer', [x - 0.6, Y + 4.2, -15.4]); b.add('office-chair', [x, Y, -10.4], { yaw: 180, color: ['#2f3338', '#3f5f7a', '#7a3a3a'][i] }) })
    b.add('painting', [-24, Y + 7.4, -21.2]); b.add('wall-clock', [-11.5, Y + 8, -21.2]); b.add('filing-cabinet', [8.6, Y, -18.8]); b.add('printer', [8.6, Y + 7, -18.8], { s: [2.8, 2, 2.8] }); b.add('water-purifier', [-31.2, Y, -8], { yaw: 90 }); b.add('bookshelf', [-31.4, Y, 1], { yaw: 90 })
    b.add('reception-desk', [-17, Y, 7], { color: '#9a6a3e' }); b.add('person', [-17, Y, 2.8], { color: '#7fa8c9' }); b.add('turnstile', [2, Y, 12]); b.add('person', [2, Y, 18.4], { yaw: 180, color: '#c96f5a' })
    b.add('rug', [22, Y, 12], { s: [17, 0.2, 12], color: '#5f7f94' }); b.add('sofa', [22, Y + 0.2, 7.6]); b.add('coffee-table', [22, Y + 0.2, 13.4], { s: [5, 2.2, 5] }); b.add('armchair', [28.8, Y + 0.2, 13], { yaw: -90 }); b.add('pot', [29, Y, 3.4]); b.add('pot', [-29.6, Y, 17]); b.add('vending-machine', [-30.6, Y, 9.4], { yaw: 90 })
  }),
  T('nhakho', 'Nhà kho tự động', 'Nhà xưởng', 'Kệ hàng, xe nâng, xe tự hành, băng chuyền và cánh tay máy', { w: 92, d: 70, mat: 'concrete' }, b => {
    b.add('wall', [0, 0, -33.4], { s: [88, 22, 0.8], color: '#8fa3b0', mat: 'metal', name: 'Vách tôn' }); b.add('wall', [-43.6, 0, 0], { s: [66, 22, 0.8], yaw: 90, color: '#a5b4bd', mat: 'metal', name: 'Vách tôn' })
    ;[-30, -7, 16].forEach(x => { b.add('pallet-rack', [x, 0, -28.4]); b.add('pallet-rack', [x, 0, -11]) })
    ;[-20.4, -3.4].forEach(z => b.add('sheet', [-7, 0, z], { s: [70, 0.06, 0.5], color: '#e8b923', mat: 'paint', name: 'Vạch dẫn' }))
    b.add('forklift', [2, 0, 1.6], { yaw: -90, params: { open: 25 } }); b.add('agv', [-13, 0, 1.6], { yaw: 90 }); b.add('parcel', [-13, 2.4, 1.6]); b.add('agv', [-28, 0, 1.6], { yaw: 90, color: '#e2742c' })
    b.add('conveyor', [-10, 0, 13], { s: [46, 6, 8] }); ;[-26, -14, -1].forEach((x, i) => b.add('parcel', [x, 6, 13], { color: ['#c49a62', '#b98a55', '#d9c7a8'][i] })); b.add('robot-arm', [18, 0, 13], { s: [8, 20, 8], yaw: -90 })
    ;[[29, 9], [29, 18]].forEach(([x, z]) => { b.add('pallet', [x, 0, z]); b.add('parcel', [x - 1.4, 1, z]); b.add('parcel', [x + 1, 5, z], { s: [4, 3, 4] }) }); b.add('control-cabinet', [38, 0, -28.6]); b.add('stack-light', [33, 0, -28.6], { s: [2, 11, 2] }); b.add('emergency-stop', [6.4, 0, 20], { s: [2, 2, 2] })
    ;[[-37, 24], [-32.6, 24], [-35, 28.4]].forEach(([x, z]) => b.add('oil-drum', [x, 0, z])); b.add('extinguisher', [-41.6, 0, 12], { s: [2, 6, 2.2] }); b.add('workbench', [-40, 0, 4], { yaw: 90 }); b.add('toolbox', [-39.4, 4.4, 6.4], { yaw: 90, s: [4, 2.2, 2.2] })
    b.add('container', [39, 0, 27], { s: [10, 10, 14], color: '#c3472e' }); b.add('truck', [18, 0, 27], { yaw: 90 }); b.add('worker', [-19, 0, 22], { yaw: 160 }); b.add('worker', [19, 0, 0], { yaw: -60, color: '#2c6fb3' }); ;[-8, 0].forEach(x => b.add('cone', [x, 0, 30]))
  }),
  T('trangtrai', 'Trang trại chăn nuôi', 'Nông nghiệp', 'Chuồng gà, ấp trứng, bò, heo, máng ăn và bồn nước', { w: 96, d: 76, mat: 'grass' }, b => {
    b.add('barn', [-28, 0, -24]); b.add('silo', [-8, 0, -27]); b.add('silo', [2, 0, -28], { s: [8, 20, 8] }); b.add('sheet', [-28, 0, -10], { s: [28, 0.2, 9], mat: 'soil', color: '#a47a55', name: 'Sân đất' }); ;[[-42, -10], [-35.6, -9.4], [-38.6, -4]].forEach(([x, z], i) => b.add('hay-bale', [x, 0.2, z], { s: [5, 5, 4.6], yaw: i * 40 }))
    // bãi bò
    b.add('fence', [-25, 0, 1], { s: [42, 4, 0.6] }); b.add('fence', [-25, 0, 31], { s: [42, 4, 0.6] }); b.add('fence', [-46, 0, 16], { s: [30, 4, 0.6], yaw: 90 }); b.add('fence', [-4, 0, 21], { s: [20, 4, 0.6], yaw: 90 })
    b.add('cow', [-34, 0, 10], { yaw: 70 }); b.add('cow', [-19, 0, 14], { yaw: -40, color: '#b9825a' }); b.add('cow', [-31, 0, 23], { yaw: 160 }); b.add('horse', [-14, 0, 25], { yaw: -110 }); b.add('goat', [-40, 0, 20], { yaw: 30 }); b.add('goat', [-42, 0, 13], { yaw: 110 }); b.add('tree', [-41, 0, 27], { s: [9, 14, 9] })
    // khu gà vịt
    b.add('coop', [23, 0, -25], { s: [16, 13, 11] }); b.add('feeder', [12, 0, -13]); ;[[15, -10, 30], [19, -14, 200], [9, -8, 120], [24, -11, -60], [16, -17, 80]].forEach(([x, z, yaw], i) => b.add('chicken', [x, 0, z], { yaw, color: i % 2 ? '#efe6d4' : '#b5522b' })); b.add('incubator', [38, 0, -25], { s: [11, 7, 7] }); b.add('person', [31, 0, -16], { yaw: 200, color: '#5f8f4a' })
    b.add('pond', [33, 0, 2], { s: [20, 2, 13], params: { level: 85 } }); ;[[29, 1, 40], [35, 4, -70]].forEach(([x, z, yaw]) => b.add('duck', [x, 1.4, z], { yaw })); b.add('duck', [21, 0, 6], { yaw: 90 })
    // chuồng heo
    b.add('sheet', [14, 0, 23], { s: [26, 0.3, 17], mat: 'soil', color: '#8a6242', name: 'Nền chuồng heo' }); ;[14.4, 31.6].forEach(z => b.add('fence', [14, 0, z], { s: [27, 3.4, 0.6] })); ;[0.6, 27.4].forEach(x => b.add('fence', [x, 0, 23], { s: [17, 3.4, 0.6], yaw: 90 })); b.add('pig', [8, 0.3, 21], { yaw: 40 }); b.add('pig', [17, 0.3, 26], { yaw: -120 }); b.add('pig', [21, 0.3, 19], { yaw: 170, s: [2.6, 3.2, 5.2] })
    b.add('tractor', [-5, 0, -9], { yaw: -60 }); b.add('water-tower', [41, 0, 26], { s: [10, 24, 10] }); b.add('beehive', [42, 0, 14]); b.add('scarecrow', [33, 0, 17]); b.add('dog', [-1, 0, 4], { yaw: 30 }); b.add('tree', [42, 0, -10], { s: [9, 14, 9] }); strew(b, 'flower', [[2, 9], [-2, -18], [30, 13], [24, 13]])
  }),
  T('phongbenh', 'Phòng bệnh theo dõi từ xa', 'Y tế', 'Hai giường, máy theo dõi, truyền dịch, tủ thuốc và rửa tay tự động', { w: 54, d: 42, mat: 'fomex' }, b => {
    const Y = 0.8
    room(b, 48, 36, 14, '#e3eef0', '#f1f4f2', { mat: 'ceramic', color: '#dfe8e8' }); b.add('window', [2, Y + 5, -17.2], { s: [10, 7, 0.8] }); b.add('blinds', [2, Y + 4.6, -16.4], { s: [10.6, 8, 0.6], params: { open: 60 } })
    ;[-9, 13].forEach((x, i) => { b.add('hospital-bed', [x, Y, -9.4], { s: [7, 6.4, 13.5], params: { open: i ? 20 : 60 } }); b.add('patient-monitor', [x + 6.4, Y, -13.6]); b.add('iv-stand', [x - 5.6, Y, -13]); b.add('nightstand', [x + 6, Y, -8.6]) }); b.add('vase', [19, Y + 3, -8.6], { s: [1.8, 3.6, 1.8] })
    b.add('curtain', [2, Y, -8], { s: [15, 11, 0.6], yaw: 90, color: '#8fc1c4', params: { open: 30 } }); b.add('medicine-cabinet', [-22, Y, -10], { yaw: 90 }); b.add('oxygen-tank', [-21.6, Y, -4.4]); b.add('oxygen-tank', [-21.6, Y, -1.8]); b.add('sanitizer', [-21.6, Y, 5], { yaw: 90 }); b.add('washbasin', [-22, Y, 11], { yaw: 90 }); b.add('mirror', [-23.2, Y + 6.4, 11], { s: [3.4, 5, 0.6], yaw: 90 })
    b.add('operating-lamp', [-9, Y + 6.4, -6], { s: [7, 7.4, 7] }); b.add('doctor', [-1.6, Y, 1], { yaw: -140 }); b.add('person', [15, Y, 4], { yaw: 170, color: '#c96f5a' }); b.add('wheelchair', [8, Y, 10], { yaw: 40 }); b.add('robot', [-9, Y, 9], { yaw: 30 }); b.add('armchair', [20, Y, 11], { yaw: -110, color: '#7fa8a8' })
  }),
  T('sanchoi', 'Sân chơi khu phố', 'Đô thị', 'Cầu trượt, xích đu, bập bênh, đài phun nước và đèn đường', { w: 84, d: 68, mat: 'grass' }, b => {
    b.add('sheet', [-19, 0, -9], { s: [40, 0.4, 38], mat: 'sand', color: '#e2c48f', name: 'Bãi cát' }); b.add('playground-slide', [-31, 0.4, -12], { s: [7, 13, 21] }); b.add('swing', [-14, 0.4, -20], { s: [18, 12, 9] }); b.add('seesaw', [-14, 0.4, -4], { yaw: 20 }); b.add('ball', [-6, 0.4, 3])
    b.add('sheet', [20, 0, -8], { s: [30, 0.4, 30], mat: 'paving', color: '#d3c3a6', name: 'Quảng trường' }); b.add('fountain', [20, 0.4, -10], { s: [17, 10, 17] }); b.add('statue', [37, 0, -27]); b.add('gazebo', [-29, 0, 23], { s: [15, 14, 15] }); b.add('kiosk', [33, 0, 21], { yaw: -30 })
    b.add('sheet', [0, 0, 14.4], { s: [84, 0.4, 7], mat: 'paving', color: '#c9b79a', name: 'Lối đi' }); ;[-12, 4, 18].forEach(x => b.add('bench', [x, 0.4, 19.6], { yaw: 180 })); ;[[-38, 10], [3, 10], [38, 9.6]].forEach(([x, z]) => b.add('street-light', [x, 0.4, z])); b.add('trash-bin', [11, 0.4, 19.4], { s: [3, 4.6, 3] })
    b.add('child', [-9.4, 0.4, 0.4], { yaw: 60 }); b.add('child', [-23, 0.4, 0], { yaw: 200, color: '#e0a81e' }); b.add('child', [12, 0.4, 4], { yaw: 150, color: '#c3272e' }); b.add('person', [3, 0.4, 15], { yaw: -100, color: '#5f7f94' }); b.add('dog', [8, 0.4, 14.6], { yaw: -90 }); b.add('bicycle', [22, 0.4, 13.8], { yaw: 80 })
    ;[[-38, -29, 13], [-20, -30, 11], [4, -29, 12], [19, -30, 10], [39, 2, 11], [-39, 30, 9], [10, 29, 11]].forEach(([x, z, s]) => b.add('tree', [x, 0, z], { s: [s, s * 1.5, s] })); strew(b, 'flower', [[-8, 28], [20, 28], [1.8, -12], [36, -6], [-16, 26]]); strew(b, 'bush', [[2, 26], [26, 30], [36, -14]])
  }),
  T('nhaga', 'Ga tàu và đường ngang', 'Giao thông', 'Tàu, sân ga, hai rào chắn, đèn tín hiệu và xe chờ', { w: 110, d: 66, mat: 'grass' }, b => {
    b.add('sheet', [0, 0, -10], { s: [110, 0.3, 11], mat: 'sand', color: '#a49c90', name: 'Nền đá ba lát' }); ;[-36.6, 0, 36.6].forEach(x => b.add('rail', [x, 0.3, -10], { s: [8, 1, 36.7], yaw: 90 })); b.add('train', [-28, 1.3, -10], { yaw: -90, s: [6.4, 8, 30] })
    b.add('block', [-24, 0, -21.4], { s: [58, 2, 10], mat: 'paving', color: '#c9bfae', name: 'Sân ga' }); b.add('bus-stop', [-36, 2, -22], { s: [18, 10, 6], params: { text: 'GA DNTU' } }); b.add('bench', [-20, 2, -23]); b.add('vending-machine', [-11, 2, -23.4]); b.add('wall-clock', [-3.4, 9, -22.4]); b.add('pillar', [-3.4, 2, -23], { s: [0.8, 9, 0.8], mat: 'metal', color: '#3a4149' })
    b.add('person', [-27, 2, -19], { yaw: 20 }); b.add('suitcase', [-24, 2, -19], { color: '#2f8f8a' }); b.add('person', [-14, 2, -18.6], { color: '#c96f5a', yaw: -30 })
    // đường ngang
    b.add('road', [28, 0, 14], { s: [14, 0.35, 38] }); b.add('road', [28, 0, -24.4], { s: [14, 0.35, 17] }); b.add('sheet', [28, 0.3, -10], { s: [14, 0.9, 11], mat: 'planks', color: '#6a5a48', name: 'Tấm lát đường ngang' })
    b.add('barrier', [28, 0, -1.6], { s: [18, 7, 2] }); b.add('barrier', [28, 0, -18.4], { s: [18, 7, 2], yaw: 180 }); b.add('traffic-light', [18, 0, 1]); b.add('booth', [42, 0, -1]); b.add('car', [31, 0.35, 9]); b.add('bus', [31, 0.35, 23.6], { s: [6.6, 8, 18], color: '#d8872b' }); b.add('motorbike', [26, 0.35, 5], { color: '#c3272e' })
    b.add('shop', [-34, 0, 14], { yaw: 20 }); b.add('kiosk', [-10, 0, 14], { yaw: -15 }); b.add('step-stones', [-20, 0, 0], { s: [5, 0.4, 24], yaw: 90 }); ;[-46, -20, 8].forEach(x => b.add('street-light', [x, 0, 4], {}))
    ;[[-49, 26, 11], [3, 24, 12], [48, 20, 10], [49, -26, 12], [10, -27, 10], [12, 12, 8]].forEach(([x, z, s]) => b.add('tree', [x, 0, z], { s: [s, s * 1.5, s] })); strew(b, 'bush', [[-22, 24], [-2, 8], [44, 10], [14, -20]]); b.add('guardrail', [38, 0, 20], { s: [24, 3.4, 1], yaw: 90 })
  }),
  T('congtruong', 'Công trường xây dựng', 'Nhà xưởng', 'Cẩu tháp, giàn giáo, máy xúc, xe tải và máy phát điện', { w: 92, d: 74, mat: 'soil' }, b => {
    ;[[0, 0], [0, 10], [0, 20]].forEach(([, y], i) => { b.add('sheet', [6, y, -14], { s: [32, 1.2, 24], mat: 'concrete', color: '#b9b5ac', name: `Sàn tầng ${i + 1}` }); if (i < 2) [[-8, -24], [6, -24], [20, -24], [-8, -4], [6, -4], [20, -4]].forEach(([x, z]) => b.add('pillar', [x, y + 1.2, z], { s: [1.8, 8.8, 1.8], mat: 'concrete', color: '#aaa69d' })) })
    ;[[-8, 6], [6, 5], [20, 7]].forEach(([x, h]) => b.add('pillar', [x, 21.2, -24], { s: [1.8, h, 1.8], mat: 'concrete', color: '#aaa69d' })); b.add('wall-brick', [6, 1.2, -24.4], { s: [26, 8.8, 1] }); b.add('stairs', [12, 1.2, -13], { s: [5, 8.8, 11] }); b.add('scaffold', [-2, 0, 2.4], { s: [16, 24, 6] }); b.add('scaffold', [14, 0, 2.4], { s: [16, 24, 6] })
    b.add('tower-crane', [-16, 0, -30], { s: [50, 48, 6] }); b.add('excavator', [-28, 0, 14], { yaw: 40 }); b.add('truck', [30, 0, 20], { yaw: -30, color: '#d8a13a' }); b.add('cone-shape', [-36, 0, -4], { s: [14, 7, 13], mat: 'sand', color: '#d6b57c', name: 'Đống cát' }); b.add('wheelbarrow', [-22, 0, 2], { yaw: 120 })
    b.add('container', [35, 0, -20], { s: [10, 9, 20] }); b.add('generator', [34, 0, 0]); b.add('oil-drum', [39.6, 0, 6]); b.add('oil-drum', [35, 0, 6.6], { color: '#c3472e' }); b.add('pallet', [4, 0, 16]); b.add('block', [4, 1, 16], { s: [7, 5, 6.6], mat: 'brick', color: '#b0583d', name: 'Chồng gạch' }); b.add('ladder', [24, 1.2, -3], { s: [4.4, 9, 6] })
    b.add('worker', [-12, 0, 12], { yaw: 30 }); b.add('worker', [14, 0, 14], { yaw: -40, color: '#2c6fb3' }); b.add('worker', [2, 11.2, -8], { color: '#e8b923' }); ;[-16, -8, 0, 8].forEach(x => b.add('cone', [x, 0, 27])); b.add('fence', [-20, 0, 34], { s: [48, 5, 0.6], color: '#e8b923' }); b.add('fence', [35, 0, 34], { s: [18, 5, 0.6], color: '#e8b923' }); b.add('sign', [2, 0, 32], { params: { text: '!' }, color: '#e0a81e' })
  }),
  T('trungtam', 'Trung tâm đô thị thông minh', 'Đô thị', 'Trường học, bệnh viện, xe cứu thương, trạm sạc và trạm quan trắc', { w: 120, d: 92, mat: 'paving' }, b => {
    b.add('road', [0, 0, 6], { s: [14, 0.3, 120], yaw: 90 }); b.add('grass', [-32, 0, -34], { s: [54, 0.4, 22] }); b.add('school', [-34, 0, -22]); b.add('flag', [-34, 0, -7]); b.add('hospital', [12, 0, -24]); b.add('building', [40, 0, -30], { s: [16, 38, 16], color: '#b7c8d4' }); b.add('telecom-tower', [54, 0, -34], { s: [8, 38, 8] })
    b.add('ambulance', [11, 0.3, 2.6], { yaw: 90 }); b.add('bus', [-30, 0.3, 9.6], { yaw: -90 }); b.add('fire-truck', [38, 0.3, 9.6], { yaw: -90 }); b.add('police-car', [-20, 0.3, 2.6], { yaw: 90 }); b.add('car', [10, 0.3, 9.6], { yaw: -90, color: '#e9ebee' }); b.add('crosswalk', [-6, 0.02, 6], { s: [14, 0.35, 6], yaw: 90 })
    b.add('bus-stop', [-32, 0, 18]); b.add('billboard', [-52, 0, 20], { s: [14, 15, 2] }); b.add('shop', [-10, 0, 29]); b.add('atm', [1.6, 0, 33]); b.add('vending-machine', [7.6, 0, 33])
    ;[20, 30, 40].forEach((x, i) => { b.add('parking-slot', [x, 0, 26]); b.add('ev-charger', [x + 3.6, 0, 34.6], { yaw: 180 }); if (i !== 1) b.add('car', [x, 0.3, 26], { yaw: 180, color: i ? '#2f9e63' : '#d8d2c4' }) }); b.add('solar-panel', [52, 0, 32], { params: { open: 35 } }); b.add('battery-bank', [53, 0, 20], { yaw: -90 })
    b.add('weather-station', [-54, 0, -12]); b.add('speed-camera', [50, 0, 14.4], { yaw: -90 }); ;[-44, -20, 22, 44].forEach(x => b.add('street-light', [x, 0, -3], {})); b.add('hydrant', [28, 0, -3]); b.add('drone', [2, 34, 8])
    ;[[-53, -38, 11], [-14, -36, 9], [30, -10, 8], [-44, 32, 11], [-28, 34, 9], [50, -14, 8], [12, 40, 8]].forEach(([x, z, s]) => b.add('tree', [x, 0, z], { s: [s, s * 1.5, s] })); b.add('child', [-30, 0, -8], { yaw: 30 }); b.add('child', [-26, 0, -9], { yaw: -30, color: '#c3272e' }); b.add('doctor', [12, 0, -12]); b.add('person', [-36, 0, 17]); b.add('person', [-6, 0, 15], { yaw: 180, color: '#c96f5a' })
  }),
]
