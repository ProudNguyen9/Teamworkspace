// Danh mục vật dụng mô hình 3D: kích thước mặc định (cm), vật liệu, khe nối với linh kiện, thông số chỉnh được.
import type { LBox, ModelItem } from './modelDoc'

import { A0, A1, D, drive, FLOW, GO, lamp, LEVEL, LIGHT, MOIST, MOTOR, MOVING, OPEN, PUMP, RELAY, SERVO, SPIN, TANK_SLOTS, WATERING, type ModelDef } from './catalogKit'
import { MORE_DEFS } from './catalogMore'
export { ACTUATORS } from './catalogKit'
export type { ModelDef, ParamDef, SlotDef, TextParam } from './catalogKit'

export const CATS = [
  'Vật liệu tự cắt', 'Nhà cửa', 'Nội thất', 'Bếp & phòng tắm', 'Văn phòng & lớp học', 'Bãi xe & giao thông', 'Đô thị & năng lượng', 'Bể nước & ống',
  'Cây & vườn', 'Chăn nuôi', 'Kho & nhà xưởng', 'Cơ khí', 'Y tế', 'Tác nhân thử cảm biến',
] as const
const [CUT, HOUSE, FURN, , , ROAD, CITY, WATER, GARDEN, , , MECH, , TRIG] = CATS

const FIXED = new Set('tree pine palm bush flower hedge rock step-stones garden-light parasol sun-bed building glass-wall roof-flat road-curve tank tank-round pond pool greenhouse siren chassis solar-panel ceiling-lamp desk-lamp fire gas-tank exhaust-fan'.split(' '))
export const MODEL_DEFS: Record<string, ModelDef> = Object.fromEntries([
  // ---- vật liệu tự cắt: đổi kích thước tuỳ ý rồi dán lại ----
  D('sheet', 'Tấm phẳng', CUT, [20, 0.5, 15], '#f2efe6', 'fomex', { kw: 'fomex bia carton mica tam', hint: 'Cắt theo Rộng × Dày × Sâu, dựng đứng bằng phím T.' }),
  D('sheet-hole', 'Tấm khoét lỗ', CUT, [20, 15, 0.5], '#f2efe6', 'fomex', { kw: 'khoet cua lo', params: [
    { key: 'hw', label: 'Lỗ rộng', min: 5, max: 95, step: 1, def: 40, unit: '%' }, { key: 'hh', label: 'Lỗ cao', min: 5, max: 95, step: 1, def: 40, unit: '%' },
    { key: 'hx', label: 'Vị trí ngang', min: 0, max: 100, step: 1, def: 50, unit: '%' }, { key: 'hy', label: 'Vị trí cao', min: 0, max: 100, step: 1, def: 50, unit: '%' }] }),
  D('bar', 'Thanh gỗ', CUT, [15, 1, 1], '#c99a5b', 'wood', { kw: 'que nan thanh' }),
  D('block', 'Khối hộp', CUT, [8, 6, 8], '#d9b88a', 'carton', { kw: 'hop carton khoi' }),
  D('cylinder', 'Khối trụ', CUT, [5, 8, 5], '#dfe3ea', 'plastic', { kw: 'tru tron' }),
  D('pipe', 'Ống rỗng', CUT, [3, 12, 3], '#e7eaf0', 'plastic', { kw: 'ong nuoc pvc' }),
  D('sphere', 'Khối cầu', CUT, [5, 5, 5], '#ffffff', 'foam', { kw: 'cau xop bong' }),
  D('cone-shape', 'Khối nón', CUT, [6, 8, 6], '#cf8b5a', 'plastic', { kw: 'non chop' }),
  D('prism', 'Lăng trụ tam giác', CUT, [12, 6, 10], '#d9b88a', 'carton', { kw: 'tam giac dau hoi mai' }),
  D('wedge', 'Dốc nghiêng', CUT, [10, 4, 12], '#d9b88a', 'carton', { kw: 'nem ram doc' }),
  D('dome', 'Mái vòm', CUT, [12, 6, 12], '#dbe7f2', 'acrylic', { kw: 'vom ban cau' }),
  D('ring', 'Vòng tròn', CUT, [8, 1, 8], '#4a4f57', 'plastic', { kw: 'vanh khuyen' }),
  D('label', 'Biển chữ', CUT, [14, 4, 0.4], '#ffffff', 'fomex', { kw: 'bien ten bang chu', text: { key: 'text', label: 'Nội dung', def: 'ĐỒ ÁN IOT' } }),

  // ---- nhà ----
  D('floor', 'Nền nhà', HOUSE, [30, 0.6, 22], '#cfa772', 'planks', { kw: 'san nen' }),
  D('wall', 'Tường', HOUSE, [30, 12, 0.8], '#f4ead8', 'plaster', { kw: 'tuong vach' }),
  D('wall-door', 'Tường có lối đi', HOUSE, [30, 12, 0.8], '#f4ead8', 'plaster', { kw: 'tuong cua', params: [
    { key: 'dw', label: 'Lối rộng', min: 3, max: 30, step: 0.5, def: 6, unit: 'cm' }, { key: 'dh', label: 'Lối cao', min: 3, max: 30, step: 0.5, def: 9, unit: 'cm' },
    { key: 'dx', label: 'Vị trí lối', min: 0, max: 100, step: 1, def: 50, unit: '%' }] }),
  D('wall-window', 'Tường có ô cửa sổ', HOUSE, [22, 12, 0.8], '#f4ead8', 'plaster', { kw: 'tuong cua so', params: [
    { key: 'dw', label: 'Ô rộng', min: 2, max: 30, step: 0.5, def: 7, unit: 'cm' }, { key: 'dh', label: 'Ô cao', min: 2, max: 20, step: 0.5, def: 5, unit: 'cm' },
    { key: 'dx', label: 'Vị trí ngang', min: 0, max: 100, step: 1, def: 50, unit: '%' }] }),
  D('wall-brick', 'Tường gạch', HOUSE, [22, 12, 1], '#b8583f', 'brick', { kw: 'gach tuong' }),
  D('door', 'Cửa đi mở cánh', HOUSE, [6, 9, 0.8], '#8a5a34', 'wood', { kw: 'cua ra vao', slots: drive('Kéo cửa bằng'), params: MOVING }),
  D('window', 'Cửa sổ', HOUSE, [7, 5, 0.8], '#ffffff', 'plastic', { kw: 'cua so kinh', slots: drive('Mở cửa bằng'), params: MOVING }),
  D('garage', 'Cửa cuốn garage', HOUSE, [14, 10, 1], '#b9c0ca', 'metal', { kw: 'cua cuon gara', slots: drive('Cuốn cửa bằng'), params: MOVING }),
  D('curtain', 'Rèm cửa', HOUSE, [12, 9, 0.8], '#c9545c', 'fabric', { kw: 'rem man', slots: drive('Kéo rèm bằng'), params: MOVING }),
  D('roof-gable', 'Mái ngói hai dốc', HOUSE, [33, 9, 26], '#b5432f', 'tile', { kw: 'mai nha ngoi', over: true, hint: 'Tự đặt lên đỉnh tường. Ẩn mái bằng phím H để xếp nội thất.' }),
  D('roof-hip', 'Mái chóp bốn dốc', HOUSE, [32, 9, 26], '#8c3f36', 'tile', { kw: 'mai thai chop', over: true }),
  D('roof-shed', 'Mái dốc một bên', HOUSE, [32, 5, 26], '#5f7f94', 'metal', { kw: 'mai ton', over: true }),
  D('roof-flat', 'Mái bằng', HOUSE, [32, 1.6, 24], '#d5d8dd', 'concrete', { kw: 'mai bang san thuong', over: true }),
  D('pillar', 'Cột nhà', HOUSE, [1.6, 12, 1.6], '#f3efe5', 'plaster', { kw: 'cot tru' }),
  D('stairs', 'Cầu thang', HOUSE, [6, 8, 12], '#c9b79c', 'concrete', { kw: 'bac thang' }),
  D('chimney', 'Ống khói', HOUSE, [3, 6, 3], '#a8503b', 'brick', { kw: 'ong khoi', over: true }),
  D('glass-wall', 'Vách kính', HOUSE, [18, 11, 0.6], '#a9cfdc', 'acrylic', { kw: 'kinh cuong luc mat tien' }),
  D('railing', 'Lan can kính', HOUSE, [20, 3.2, 0.4], '#8d939c', 'metal', { kw: 'ban cong tay vin' }),
  D('fence', 'Hàng rào', HOUSE, [20, 4, 0.6], '#ffffff', 'wood', { kw: 'rao' }),
  D('gate', 'Cổng trượt', HOUSE, [20, 6, 1], '#3d4654', 'metal', { kw: 'cong lua', slots: drive('Kéo cổng bằng'), params: MOVING }),
  D('awning', 'Mái hiên thu/kéo', HOUSE, [16, 1, 10], '#ab1f24', 'fabric', { kw: 'bat che mai hien gian phoi', slots: drive('Kéo mái bằng'), params: MOVING }),
  D('clothesline', 'Giàn phơi đồ', HOUSE, [16, 9, 5], '#8a93a5', 'metal', { kw: 'phoi quan ao' }),

  // ---- giao thông ----
  D('road', 'Đường thẳng', ROAD, [12, 0.3, 40], '#474c55', 'asphalt', { kw: 'duong nhua' }),
  D('road-cross', 'Ngã tư', ROAD, [24, 0.3, 24], '#474c55', 'asphalt', { kw: 'nga tu giao lo' }),
  D('road-curve', 'Đường cong', ROAD, [18, 0.3, 18], '#474c55', 'asphalt', { kw: 'cua duong' }),
  D('crosswalk', 'Vạch qua đường', ROAD, [12, 0.35, 6], '#474c55', 'asphalt', { kw: 'nguoi di bo ngua van' }),
  D('parking-slot', 'Ô đỗ xe', ROAD, [9, 0.3, 14], '#5a606b', 'asphalt', { kw: 'bai giu xe', text: { key: 'text', label: 'Số ô', def: 'A1' } }),
  D('barrier', 'Thanh chắn barrier', ROAD, [16, 7, 2], '#e8b923', 'paint', { kw: 'ba ri e cong bai xe', slots: drive('Nâng thanh bằng'), params: MOVING, hint: 'Nối với servo: 0° hạ, 90° nâng.' }),
  D('booth', 'Chốt bảo vệ', ROAD, [7, 10, 7], '#e9edf2', 'plaster', { kw: 'bot nha bao ve' }),
  D('car', 'Ô tô', ROAD, [5.4, 4.2, 10.5], '#c3272e', 'paint', { kw: 'xe hoi oto', mobile: true, warm: true, params: [GO], hint: 'Khi vận hành, kéo xe để thử cảm biến. Đặt Tự chạy để xe chạy vòng qua mô hình và dừng khi đèn đỏ.' }),
  D('truck', 'Xe tải', ROAD, [6, 7, 15], '#2c6fb3', 'paint', { kw: 'xe tai', mobile: true, warm: true, params: [GO] }),
  D('motorbike', 'Xe máy', ROAD, [2, 4, 7], '#9c1f27', 'paint', { kw: 'xe may honda', mobile: true, warm: true, params: [GO] }),
  D('traffic-light', 'Đèn giao thông', ROAD, [2.4, 14, 2.4], '#2b2f36', 'metal', { kw: 'den do xanh vang', slots: [
    { key: 'red', label: 'Đèn đỏ', accepts: LIGHT }, { key: 'yellow', label: 'Đèn vàng', accepts: LIGHT }, { key: 'green', label: 'Đèn xanh', accepts: LIGHT }] }),
  D('sign', 'Biển báo', ROAD, [4, 10, 0.8], '#1f62b5', 'metal', { kw: 'bien bao', text: { key: 'text', label: 'Chữ trên biển', def: 'P' } }),
  D('cone', 'Cọc tiêu', ROAD, [2.6, 4, 2.6], '#f2682a', 'plastic', { kw: 'coc giao thong non' }),
  D('bump', 'Gờ giảm tốc', ROAD, [12, 0.6, 2], '#e8b923', 'plastic', { kw: 'go giam toc' }),

  // ---- nước ----
  D('tank', 'Bình nước trong', WATER, [12, 14, 9], '#cfe6f5', 'acrylic', { kw: 'binh be ca nuoc', slots: TANK_SLOTS, params: [LEVEL, FLOW], hint: 'Thả cảm biến mực nước hoặc treo siêu âm phía trên miệng bình.' }),
  D('tank-round', 'Bồn nước tròn', WATER, [11, 14, 11], '#cfe6f5', 'acrylic', { kw: 'bon tru', slots: TANK_SLOTS, params: [LEVEL, FLOW] }),
  D('tank-inox', 'Bồn inox trên giá', WATER, [10, 16, 9], '#c8ced8', 'metal', { kw: 'bon inox', slots: TANK_SLOTS, params: [LEVEL, FLOW] }),
  D('pond', 'Ao / hồ nước', WATER, [18, 2.4, 14], '#8b7a5f', 'soil', { kw: 'ao ho ca', slots: TANK_SLOTS, params: [LEVEL, FLOW] }),
  D('pool', 'Hồ bơi', WATER, [28, 2.2, 14], '#e4dccb', 'paving', { kw: 'be boi', slots: TANK_SLOTS, params: [{ ...LEVEL, def: 90 }, FLOW] }),
  D('bucket', 'Xô nước', WATER, [6, 6, 6], '#2f7fc4', 'plastic', { kw: 'xo chau', slots: TANK_SLOTS, params: [LEVEL, FLOW] }),
  D('elbow', 'Co nối ống', WATER, [4, 4, 1.4], '#e7eaf0', 'plastic', { kw: 'ong cong co' }),
  D('faucet', 'Vòi nước', WATER, [2, 5, 4], '#c3c9d4', 'metal', { kw: 'voi robinet', slots: [{ key: 'flow', label: 'Chảy theo', accepts: PUMP.concat('solenoid') }] }),
  D('sprinkler', 'Béc phun tưới', WATER, [2, 4, 2], '#2b2f36', 'plastic', { kw: 'bec phun suong', slots: [{ key: 'flow', label: 'Phun theo', accepts: PUMP.concat('solenoid') }] }),

  // ---- cây & vườn ----
  D('tree', 'Cây xanh', GARDEN, [8, 13, 8], '#4e8f3a', 'foam', { kw: 'cay bong mat' }),
  D('pine', 'Cây thông', GARDEN, [7, 14, 7], '#2f6b43', 'foam', { kw: 'thong noel' }),
  D('palm', 'Cây dừa', GARDEN, [9, 15, 9], '#5a9a3f', 'foam', { kw: 'dua co' }),
  D('bush', 'Bụi cây', GARDEN, [5, 3.5, 5], '#5c9b45', 'foam', { kw: 'bui' }),
  D('flower', 'Khóm hoa', GARDEN, [4, 4, 4], '#e4577c', 'foam', { kw: 'hoa' }),
  D('hedge', 'Hàng rào cây', GARDEN, [20, 4, 3], '#4d8a3a', 'foam', { kw: 'rao cay xanh' }),
  D('crop', 'Luống rau', GARDEN, [14, 3, 6], '#6bb04c', 'soil', { kw: 'rau luong', slots: WATERING, params: [MOIST], hint: 'Cắm cảm biến độ ẩm đất vào luống để đọc độ ẩm thật của đất.' }),
  D('garden-bed', 'Bồn đất trồng', GARDEN, [16, 3, 9], '#a0703f', 'wood', { kw: 'bon dat', slots: WATERING, params: [MOIST] }),
  D('pot', 'Chậu cây', GARDEN, [5, 9, 5], '#b9623c', 'clay', { kw: 'chau kieng', slots: WATERING, params: [MOIST] }),
  D('grass', 'Thảm cỏ', GARDEN, [20, 0.4, 15], '#6fa84c', 'grass', { kw: 'co san' }),
  D('step-stones', 'Lối đá dặm', GARDEN, [5, 0.4, 20], '#c2bdb2', 'concrete', { kw: 'duong dao buoc san vuon' }),
  D('garden-light', 'Đèn sân vườn', GARDEN, [1.8, 5, 1.8], '#2f3338', 'metal', { kw: 'den loi di', slots: lamp() }),
  D('parasol', 'Dù che nắng', GARDEN, [12, 12, 12], '#ab1f24', 'fabric', { kw: 'o che ho boi quan ca phe' }),
  D('sun-bed', 'Ghế tắm nắng', GARDEN, [3.4, 2.6, 9], '#f4efe4', 'fabric', { kw: 'ghe nam ho boi' }),
  D('rock', 'Đá', GARDEN, [4, 2.6, 3.4], '#8c9098', 'concrete', { kw: 'da hon non bo' }),
  D('greenhouse', 'Nhà kính', GARDEN, [22, 14, 16], '#e8f3f7', 'acrylic', { kw: 'nha kinh mang' }),

  // ---- nội thất ----
  D('bed', 'Giường', FURN, [8, 4, 11], '#5d7fae', 'fabric', { kw: 'giuong ngu' }),
  D('table', 'Bàn', FURN, [8, 4.2, 5], '#a9743f', 'wood', { kw: 'ban' }),
  D('chair', 'Ghế', FURN, [2.8, 5.2, 2.8], '#a9743f', 'wood', { kw: 'ghe' }),
  D('sofa', 'Sofa', FURN, [10, 4.2, 4.6], '#8e4a4f', 'fabric', { kw: 'ghe sa lon' }),
  D('cabinet', 'Tủ', FURN, [6, 9, 3], '#caa06a', 'wood', { kw: 'tu quan ao ke' }),
  D('tv', 'Tivi', FURN, [8, 5.6, 1.6], '#16181d', 'plastic', { kw: 'ti vi man hinh', slots: lamp('Bật theo'), params: [] }),
  D('fridge', 'Tủ lạnh', FURN, [4, 8.5, 4], '#dfe3ea', 'metal', { kw: 'tu lanh' }),
  D('ceiling-lamp', 'Đèn trần', FURN, [3.4, 3, 3.4], '#fff3cf', 'plastic', { kw: 'den bong', slots: lamp(), hint: 'Đặt cao bằng PageUp để treo dưới trần.' }),
  D('desk-lamp', 'Đèn bàn', FURN, [2.6, 4.6, 2.6], '#ffd98a', 'plastic', { kw: 'den ngu', slots: lamp() }),
  D('exhaust-fan', 'Quạt hút gió', HOUSE, [6, 6, 1.4], '#eef0f2', 'plastic', { kw: 'quat thong gio hut khoi', slots: [{ key: 'spin', label: 'Quay theo', accepts: SPIN }], hint: 'Gắn xuyên tường: hút khói, khí trong nhà thổi ra phía trước mặt quạt.' }),
  D('ceiling-fan', 'Quạt trần', FURN, [11, 2.6, 11], '#8a5a34', 'wood', { kw: 'quat tran', slots: [{ key: 'spin', label: 'Quay theo', accepts: SPIN }] }),
  D('stand-fan', 'Quạt đứng', FURN, [4.6, 9, 3], '#dfe6ee', 'plastic', { kw: 'quat cay', slots: [{ key: 'spin', label: 'Quay theo', accepts: SPIN }] }),
  D('aircon', 'Máy lạnh', FURN, [8, 2.6, 2], '#f7f8fa', 'plastic', { kw: 'dieu hoa', slots: [{ key: 'light', label: 'Chạy theo', accepts: LIGHT }] }),

  // ---- đô thị ----
  D('street-light', 'Đèn đường', CITY, [5, 15, 1.6], '#5b626e', 'metal', { kw: 'den duong cao ap', slots: lamp() }),
  D('bench', 'Ghế đá', CITY, [6, 3.4, 2.4], '#b88a54', 'wood', { kw: 'ghe cong vien' }),
  D('trash-bin', 'Thùng rác nắp mở', CITY, [5, 7.5, 5], '#2f9e63', 'plastic', { kw: 'thung rac thong minh', slots: drive('Mở nắp bằng'), params: MOVING }),
  D('mailbox', 'Hộp thư', CITY, [3, 8, 3.6], '#c3272e', 'metal', { kw: 'thu buu dien' }),
  D('camera', 'Camera giám sát', CITY, [2, 2.4, 4], '#eef1f6', 'plastic', { kw: 'camera an ninh', slots: [{ key: 'drive', label: 'Xoay bằng', accepts: [...SERVO, ...MOTOR] }], params: [{ ...OPEN, label: 'Hướng nhìn', def: 50 }, { ...A0, label: 'Góc servo trái' }, { ...A1, label: 'Góc servo phải', def: 180 }] }),
  D('solar-panel', 'Tấm pin mặt trời', CITY, [12, 8, 8], '#20407c', 'metal', { kw: 'nang luong mat troi', slots: drive('Nghiêng bằng'), params: [{ ...OPEN, label: 'Độ nghiêng', def: 40 }, { ...A0, label: 'Góc servo nằm ngang' }, { ...A1, label: 'Góc servo dựng đứng' }] }),
  D('wind-turbine', 'Tua-bin gió', CITY, [12, 20, 3], '#f4f6f9', 'plastic', { kw: 'quat gio dien', slots: [{ key: 'spin', label: 'Quay theo', accepts: SPIN }] }),
  D('siren', 'Đèn báo động', CITY, [3, 3.6, 3], '#e02b33', 'acrylic', { kw: 'coi hu bao chay', slots: [{ key: 'light', label: 'Hú/chớp theo', accepts: [...LIGHT, 'buzzer', 'speaker'] }] }),
  D('building', 'Toà nhà', CITY, [12, 24, 12], '#dcd6ca', 'concrete', { kw: 'chung cu cao oc', slots: lamp('Cửa sổ sáng theo') }),

  // ---- cơ khí ----
  D('chassis', 'Khung xe robot', MECH, [12, 1, 18], '#d8a24a', 'acrylic', { kw: 'xe do line robot' }),
  D('wheel', 'Bánh xe', MECH, [6.5, 6.5, 2.6], '#e8b923', 'plastic', { kw: 'banh xe', slots: [{ key: 'spin', label: 'Quay theo', accepts: SPIN }] }),
  D('conveyor', 'Băng chuyền', MECH, [28, 6, 8], '#3a3f48', 'metal', { kw: 'bang tai', slots: [{ key: 'spin', label: 'Chạy theo', accepts: SPIN }], params: [{ key: 'feed', label: 'Cấp hàng lại', min: 0, max: 1, step: 1, def: 0 }], hint: 'Kiện hàng đặt lên băng sẽ được chở đi, hết băng thì rơi xuống.' }),
  D('gear', 'Bánh răng', MECH, [6, 1, 6], '#c0c6d0', 'metal', { kw: 'nhong', slots: [{ key: 'spin', label: 'Quay theo', accepts: [...SPIN, ...SERVO] }] }),
  D('robot-arm', 'Cánh tay máy', MECH, [6, 16, 6], '#e2742c', 'metal', { kw: 'tay robot', slots: [
    { key: 'base', label: 'Xoay đế', accepts: SERVO }, { key: 'shoulder', label: 'Khớp vai', accepts: SERVO }, { key: 'elbow', label: 'Khớp khuỷu', accepts: SERVO }] }),
  D('project-box', 'Hộp đựng mạch', MECH, [12, 4, 9], '#3d434e', 'plastic', { kw: 'hop ky thuat vo hop', params: [{ key: 'lid', label: 'Nắp mở', min: 0, max: 100, step: 5, def: 100, unit: '%' }] }),
  D('iot-hub', 'Hộp điều khiển IoT', MECH, [6, 1.5, 6], '#eceef0', 'plastic', { kw: 'hop mach tu dien iot trung tam hub', loose: true, slots: drive('Khoá nắp bằng'), params: MOVING,
    hint: 'Chứa board, relay, nguồn. Dán chung khối (Ctrl+G) với linh kiện bên trong thì bê hộp là mang theo cả mạch, dây ra cảm biến tự đi men tường.' }),
  D('breadboard', 'Breadboard', MECH, [16.5, 0.9, 5.5], '#f7f7f4', 'plastic', { kw: 'bo cam testboard' }),

  // ---- tác nhân thử cảm biến ----
  D('person', 'Người', TRIG, [3, 9, 2.2], '#2c6fb3', 'fabric', { kw: 'nguoi di chuyen pir', mobile: true, warm: true, walks: true, params: [GO], hint: 'Kéo người đi ngang PIR khi vận hành.' }),
  D('dog', 'Chó', TRIG, [2, 3.6, 5], '#a8703c', 'plastic', { kw: 'thu cung', mobile: true, warm: true, walks: true, params: [GO] }),
  D('parcel', 'Kiện hàng', TRIG, [5, 4, 5], '#c49a62', 'carton', { kw: 'vat can hop hang', mobile: true }),
  D('fire', 'Đám cháy', TRIG, [4, 6, 4], '#ff7a1a', 'foam', { kw: 'lua khoi', mobile: true, params: [{ key: 'size', label: 'Cường độ', min: 0, max: 100, step: 5, def: 80, unit: '%' }, { key: 'lit', label: 'Cháy sẵn', min: 0, max: 1, step: 1, def: 1 }], hint: 'Khi vận hành, bấm để châm hoặc tắt lửa. Khói bốc lên, dồn dưới trần và thoát qua cửa đang mở. Mưa hoặc béc phun dập được lửa.' }),
  D('gas-tank', 'Bình ga rò rỉ', TRIG, [3, 5, 3], '#2f6fb0', 'paint', { kw: 'binh gas lpg khi', mobile: true, slots: [{ key: 'flow', label: 'Van điện từ (có điện thì mở)', accepts: ['solenoid', ...RELAY] }], params: [{ key: 'leak', label: 'Mức xì', min: 0, max: 100, step: 5, def: 60, unit: '%' }], hint: 'Khi vận hành, bấm vào bình để mở hoặc khoá van. Ga nặng hơn không khí nên đọng sát sàn.' }),
  ...MORE_DEFS,
].map(d => [d.type, FIXED.has(d.type) ? { ...d, fixed: true } : d]))

export const defOf = (it: Pick<ModelItem, 'type'>): ModelDef | undefined => MODEL_DEFS[it.type]
/** Thông số số của vật (đã áp mặc định). */
export function paramOf(it: ModelItem, key: string): number {
  const v = it.params?.[key]
  if (typeof v === 'number') return v
  return defOf(it)?.params?.find(p => p.key === key)?.def ?? 0
}
export const textOf = (it: ModelItem): string => {
  const t = defOf(it)?.text
  return t ? String(it.params?.[t.key] ?? t.def) : ''
}
export const isTank = (type: string) => !!MODEL_DEFS[type]?.params?.some(p => p.key === 'level')
export const isSoil = (type: string) => !!MODEL_DEFS[type]?.params?.some(p => p.key === 'moist')
/** Xe cộ: có tốc độ tự chạy và không đi bằng chân. */
export const isVehicle = (type: string) => { const d = MODEL_DEFS[type]; return !!d?.params?.some(p => p.key === 'go') && !d.walks }
export const isHinged = (type: string) => !!MODEL_DEFS[type]?.params?.some(p => p.key === 'a1')

/** Lòng bình chứa trong hệ toạ độ riêng: [đáy, đỉnh] theo cm. */
export function tankCavity(it: Pick<ModelItem, 'type' | 's'>): [number, number] {
  const h = it.s[1]
  if (it.type === 'tank-inox') return [h * 0.42, h * 0.98]
  if (it.type === 'bathtub') return [h * 0.3, h * 0.92]
  if (it.type === 'aquarium') return [h * 0.46, h * 0.94]
  if (it.type === 'well') return [h * 0.04, h * 0.36]
  if (it.type === 'pond') return [h * 0.15, h * 0.95]
  return [Math.min(0.5, h * 0.1), h * 0.97]
}

/** Bỏ dấu để tìm kiếm tiếng Việt không dấu. */
export const fold = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd')

/** Các hộp đặc của vật trong hệ toạ độ riêng — dùng cho tia cảm biến khoảng cách (bỏ phần rỗng). */
export function solidsOf(it: ModelItem, live: { frac: number; level: number }): LBox[] {
  const [w, h, d] = it.s
  const B = (x0: number, x1: number, y0: number, y1: number, z0 = -d / 2, z1 = d / 2): LBox => ({ min: [x0, y0, z0], max: [x1, y1, z1] })
  if (isTank(it.type)) {
    const [a, b] = tankCavity(it), y = a + (b - a) * live.level / 100
    return [B(-w / 2, w / 2, 0, Math.max(a, y))]
  }
  switch (it.type) {
    case 'wall-door': case 'wall-window': case 'sheet-hole': {
      const o = openingOf(it)
      return [B(-w / 2, o.x - o.w / 2, 0, h), B(o.x + o.w / 2, w / 2, 0, h), B(-w / 2, w / 2, o.y + o.h, h), ...(o.y > 0 ? [B(-w / 2, w / 2, 0, o.y)] : [])]
    }
    case 'barrier': return [B(-w / 2, -w / 2 + 2.4, 0, h * 0.75), ...(live.frac < 0.4 ? [B(-w / 2, w / 2, h * 0.6, h * 0.75, -0.4, 0.4)] : [])]
    case 'exhaust-fan': return []
    case 'door': case 'gate': case 'window': case 'sliding-door': case 'swing-gate': case 'sluice': case 'turnstile': return live.frac > 0.5 ? [] : [B(-w / 2, w / 2, 0, h)]
    case 'garage': return [B(-w / 2, w / 2, h * Math.min(0.9, live.frac), h)]
    case 'awning': return live.frac < 0.05 ? [] : [B(-w / 2, w / 2, 0, h, -d / 2, -d / 2 + d * live.frac)]
    case 'table': return [B(-w / 2, w / 2, h * 0.88, h)]
    case 'greenhouse': return [B(-w / 2, w / 2, h * 0.65, h)]
    case 'roof-gable': case 'roof-hip': case 'roof-shed': return [B(-w / 2, w / 2, 0, h * 0.25), B(-w / 2, w / 2, h * 0.25, h, -d * 0.2, d * 0.2)]
    case 'parasol': return [B(-w * 0.03, w * 0.03, 0, h, -d * 0.03, d * 0.03), B(-w / 2, w / 2, h * 0.76, h)]
    case 'street-light': return [B(-w / 2, -w / 2 + 1, 0, h), B(-w / 2, w / 2, h * 0.93, h)]
    case 'tree': case 'palm': case 'pine': return [B(-w * 0.08, w * 0.08, 0, h * 0.35, -d * 0.08, d * 0.08), B(-w * 0.42, w * 0.42, h * 0.35, h, -d * 0.42, d * 0.42)]
    case 'pipe': case 'ring': case 'curtain': case 'fire': case 'clothesline': case 'faucet': case 'sprinkler': return []
    default: { const q = MODEL_DEFS[it.type]?.solid; return q === null ? [] : [B(-w / 2, w / 2, h * (q?.[0] ?? 0), h * (q?.[1] ?? 1))] }
  }
}
/** Ô khoét trên tường: tâm x, đáy y, rộng, cao (cm). */
export function openingOf(it: ModelItem): { x: number; y: number; w: number; h: number } {
  const [w, h] = it.s
  if (it.type === 'sheet-hole') {
    const ow = w * paramOf(it, 'hw') / 100, oh = h * paramOf(it, 'hh') / 100
    return { w: ow, h: oh, x: (paramOf(it, 'hx') / 100 - 0.5) * (w - ow), y: (h - oh) * paramOf(it, 'hy') / 100 }
  }
  const ow = Math.min(w * 0.96, paramOf(it, 'dw')), oh = Math.min(h * 0.96, paramOf(it, 'dh'))
  return { w: ow, h: oh, x: (paramOf(it, 'dx') / 100 - 0.5) * (w - ow), y: it.type === 'wall-door' ? 0 : (h - oh) * 0.55 }
}
