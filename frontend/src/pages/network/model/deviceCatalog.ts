// Danh mục chuẩn thiết bị Cisco, linh kiện lắp ráp Server (CPU/RAM/RAID/NIC/PSU),
// module mở rộng HWIC/NIM/SFP và chuẩn cáp cho Phòng Lab Mạng & Data Center.
import type {
  CableType,
  CiscoModuleId,
  CpuPartId,
  Dc3dDoc,
  DeviceCategory,
  DrivePartId,
  NetDevice,
  NetDeviceConfig,
  NetDoc,
  NetPortSpec,
  PciePartId,
  PsuPartId,
  RamPartId,
  ServerChassisModel,
  ServerHardwareBom,
  ServerServicesConfig,
} from './netTypes'

export interface DeviceModelDef {
  modelId: string
  name: string
  shortName: string
  category: DeviceCategory
  group: 'Routers' | 'Switches' | 'Security & Wireless' | 'Servers' | 'End Devices' | 'Hạ tầng Rack'
  uHeight: number
  defaultPowerOn: boolean
  description: string
  baseWatts: number
  poeBudgetWatts?: number
  slots: { slotId: string; accepts: CiscoModuleId[]; label: string }[]
  basePorts: () => Omit<NetPortSpec, 'mac'>[]
  chassisModel?: ServerChassisModel
}

export interface CiscoModuleDef {
  id: CiscoModuleId
  name: string
  desc: string
  watts: number
  ports: (slotId: string) => Omit<NetPortSpec, 'mac'>[]
  isSfpTransceiver?: boolean
  isWirelessNic?: boolean
  speedMbps?: number
}

export interface CableDef {
  type: CableType
  name: string
  shortName: string
  color: string
  dashed?: boolean
  hint: string
}

export const CABLE_CATALOG: CableDef[] = [
  { type: 'console', name: 'Console RS-232 / Rollover', shortName: 'Console', color: '#38bdf8', hint: 'Cắm từ cổng RS-232 của PC/Laptop vào Console Router/Switch' },
  { type: 'straight', name: 'Cáp đồng thẳng (Copper Straight-Through)', shortName: 'Straight', color: '#22c55e', hint: 'Nối khác nhóm: PC↔Switch, Switch↔Router, Server↔Switch' },
  { type: 'crossover', name: 'Cáp đồng chéo (Copper Cross-Over)', shortName: 'Cross-Over', color: '#f97316', dashed: true, hint: 'Nối cùng nhóm: Switch↔Switch, Router↔Router, PC↔PC' },
  { type: 'fiber-sm', name: 'Cáp quang Single-Mode (LC/SC)', shortName: 'Fiber SM', color: '#eab308', hint: 'Đường trục 1G/10G khoảng cách xa — yêu cầu SFP/SFP+' },
  { type: 'fiber-mm', name: 'Cáp quang Multi-Mode (OM4)', shortName: 'Fiber MM', color: '#06b6d4', hint: 'Đường trục Data Center 10G ngắn — yêu cầu SFP+' },
  { type: 'serial-dce-dte', name: 'Cáp WAN Serial DCE/DTE', shortName: 'Serial', color: '#ef4444', hint: 'Nối 2 cổng Serial HWIC-2T (cần đặt clock rate phía DCE)' },
  { type: 'coax', name: 'Cáp đồng trục (Coaxial)', shortName: 'Coax', color: '#64748b', hint: 'Nối Cloud ISP ↔ Cable Modem' },
  { type: 'power-ac', name: 'Dây nguồn AC C13/C14', shortName: 'Power AC', color: '#1e293b', hint: 'Cắm từ Rack PDU vào nguồn PSU1/PSU2 của Server' },
]

export const CISCO_MODULES: Record<CiscoModuleId, CiscoModuleDef> = {
  'HWIC-2T': {
    id: 'HWIC-2T',
    name: 'HWIC-2T (2x Serial WAN)',
    desc: '2 cổng nối tiếp tốc độ cao dùng cho đường truyền WAN Serial.',
    watts: 8,
    ports: s => [
      { id: `Se${s}/0`, shortLabel: `Se${s}/0`, media: 'serial', role: 'dce', speedMbps: 1.544, fromSlot: s, shutdown: true, clockRate: 64000 },
      { id: `Se${s}/1`, shortLabel: `Se${s}/1`, media: 'serial', role: 'dte', speedMbps: 1.544, fromSlot: s, shutdown: true },
    ],
  },
  'HWIC-4ESW': {
    id: 'HWIC-4ESW',
    name: 'HWIC-4ESW (4x FastEthernet Switch)',
    desc: '4 cổng chuyển mạch L2 VLAN gắn thêm cho Router ISR.',
    watts: 12,
    ports: s => [0, 1, 2, 3].map(i => ({
      id: `Fa${s}/${i}`, shortLabel: `Fa${s}/${i}`, media: 'rj45', role: 'mdix', speedMbps: 100, fromSlot: s,
      switchportMode: 'access', accessVlan: 1, shutdown: false,
    })),
  },
  'NIM-2GE-CU-SFP': {
    id: 'NIM-2GE-CU-SFP',
    name: 'NIM-2GE-CU-SFP (2x 1G Copper/SFP)',
    desc: 'Module mở rộng 2 cổng Gigabit Ethernet cho ISR 4331.',
    watts: 10,
    ports: s => [
      { id: `Gi${s}/0`, shortLabel: `Gi${s}/0`, media: 'rj45', role: 'auto', speedMbps: 1000, fromSlot: s, shutdown: true },
      { id: `Gi${s}/1`, shortLabel: `Gi${s}/1`, media: 'sfp', role: 'auto', speedMbps: 1000, fromSlot: s, sfpModule: null, shutdown: true },
    ],
  },
  'GLC-LH-SMD': {
    id: 'GLC-LH-SMD',
    name: 'GLC-LH-SMD (1G SFP Fiber)',
    desc: 'Module thu phát quang 1000BASE-LX/LH Single-Mode.',
    watts: 1,
    ports: () => [],
    isSfpTransceiver: true,
    speedMbps: 1000,
  },
  'SFP-10G-SR': {
    id: 'SFP-10G-SR',
    name: 'SFP-10G-SR (10G SFP+ Fiber)',
    desc: 'Module thu phát quang 10GBASE-SR Multi-Mode/Single-Mode cho Data Center.',
    watts: 2,
    ports: () => [],
    isSfpTransceiver: true,
    speedMbps: 10000,
  },
  'PWR-AC': {
    id: 'PWR-AC',
    name: 'PWR-AC (Bộ nguồn dự phòng AC)',
    desc: 'Cấp nguồn dự phòng nóng cho Catalyst 3650/ISR 4331.',
    watts: 0,
    ports: () => [],
  },
  'COVER-PLATE': {
    id: 'COVER-PLATE',
    name: 'Tấm che khe trống (Blank Plate)',
    desc: 'Giữ luồng khí làm mát chuẩn Data Center.',
    watts: 0,
    ports: () => [],
  },
  'PT-LAPTOP-NM-1CFE': {
    id: 'PT-LAPTOP-NM-1CFE',
    name: 'Card mạng LAN FastEthernet',
    desc: 'Cổng RJ45 100Mbps cho Laptop.',
    watts: 1,
    ports: () => [{ id: 'Fa0', shortLabel: 'Fa0', media: 'rj45', role: 'mdi', speedMbps: 100, shutdown: false }],
  },
  'WPC300N': {
    id: 'WPC300N',
    name: 'Card Wi-Fi WPC300N 802.11n',
    desc: 'Kết nối không dây 2.4GHz/5GHz tới AP hoặc Wireless Router.',
    watts: 2,
    ports: () => [{ id: 'Wireless0', shortLabel: 'WiFi0', media: 'wifi', role: 'rf', speedMbps: 300, shutdown: false }],
    isWirelessNic: true,
  },
}

// ---------- Danh mục linh kiện lắp ráp Server ----------
export const SERVER_CPU_CATALOG: Record<CpuPartId, { name: string; cores: number; ghz: number; watts: number; priceTag: string }> = {
  'Xeon-Silver-4310': { name: 'Intel Xeon Silver 4310 (12C/24T)', cores: 12, ghz: 2.1, watts: 120, priceTag: 'Phổ thông' },
  'Xeon-Gold-6338': { name: 'Intel Xeon Gold 6338 (32C/64T)', cores: 32, ghz: 2.0, watts: 205, priceTag: 'Enterprise' },
  'EPYC-7543': { name: 'AMD EPYC 7543 (32C/64T)', cores: 32, ghz: 2.8, watts: 225, priceTag: 'Hiệu năng cao' },
}

export const SERVER_RAM_CATALOG: Record<RamPartId, { name: string; gb: number; type: string; watts: number }> = {
  '16GB-DDR4-ECC': { name: '16GB DDR4-3200 ECC RDIMM', gb: 16, type: 'DDR4 ECC', watts: 6 },
  '32GB-DDR4-ECC': { name: '32GB DDR4-3200 ECC RDIMM', gb: 32, type: 'DDR4 ECC', watts: 8 },
  '32GB-DDR5-ECC': { name: '32GB DDR5-4800 ECC RDIMM', gb: 32, type: 'DDR5 ECC', watts: 10 },
}

export const SERVER_DRIVE_CATALOG: Record<DrivePartId, { name: string; gb: number; bus: 'SATA' | 'SAS' | 'NVMe'; watts: number }> = {
  'SSD-SATA-480G': { name: '480GB SSD SATA Enterprise', gb: 480, bus: 'SATA', watts: 5 },
  'HDD-SAS-2T': { name: '2TB HDD SAS 10K RPM', gb: 2000, bus: 'SAS', watts: 11 },
  'NVMe-U2-1.92T': { name: '1.92TB NVMe U.2 PCIe Gen4', gb: 1920, bus: 'NVMe', watts: 14 },
}

export const SERVER_PCIE_CATALOG: Record<PciePartId, { name: string; desc: string; watts: number; portsCount: number; media: 'rj45' | 'sfp+' | 'none'; speedMbps: number }> = {
  'NIC-2x1G-RJ45': { name: 'PCIe Dual 1GbE RJ45 NIC', desc: 'Thêm 2 cổng đồng Gigabit cho Server.', watts: 8, portsCount: 2, media: 'rj45', speedMbps: 1000 },
  'NIC-4x1G-RJ45': { name: 'PCIe Quad 1GbE RJ45 NIC', desc: 'Thêm 4 cổng đồng Gigabit (LACP/Bonding).', watts: 14, portsCount: 4, media: 'rj45', speedMbps: 1000 },
  'NIC-2x10G-SFP+': { name: 'PCIe Dual 10GbE SFP+ Fiber NIC', desc: 'Thêm 2 cổng quang 10G tốc độ cao.', watts: 16, portsCount: 2, media: 'sfp+', speedMbps: 10000 },
  'RAID-HBA-8i': { name: 'Controller Hardware RAID HBA-8i', desc: 'Tăng tốc xử lý RAID 5/10 có bộ nhớ đệm BBWC.', watts: 12, portsCount: 0, media: 'none', speedMbps: 0 },
}

export const SERVER_PSU_CATALOG: Record<PsuPartId, { name: string; watts: number }> = {
  'PSU-750W-HotSwap': { name: 'Nguồn Hot-Swap 750W 80+ Platinum', watts: 750 },
  'PSU-1100W-HotSwap': { name: 'Nguồn Hot-Swap 1100W 80+ Titanium', watts: 1100 },
}

export const SERVER_CHASSIS_META: Record<ServerChassisModel, { name: string; uHeight: number; sockets: number; dimmSlots: string[]; driveBays: number; pcieSlots: number; psuBays: number }> = {
  'srv-1u-ent': {
    name: 'Server 1U Rack Enterprise',
    uHeight: 1,
    sockets: 2,
    dimmSlots: ['A1', 'A2', 'A3', 'A4', 'B1', 'B2', 'B3', 'B4'],
    driveBays: 4,
    pcieSlots: 2,
    psuBays: 2,
  },
  'srv-2u-stor': {
    name: 'Server 2U Storage Rack',
    uHeight: 2,
    sockets: 2,
    dimmSlots: ['A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'B1', 'B2', 'B3', 'B4', 'B5', 'B6'],
    driveBays: 8,
    pcieSlots: 4,
    psuBays: 2,
  },
  'srv-tower': {
    name: 'Server Tower Văn phòng',
    uHeight: 4,
    sockets: 1,
    dimmSlots: ['A1', 'A2', 'A3', 'A4'],
    driveBays: 4,
    pcieSlots: 3,
    psuBays: 2,
  },
}

// ---------- Danh mục thiết bị chính ----------
function fePorts(count: number): Omit<NetPortSpec, 'mac'>[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `Fa0/${i + 1}`, shortLabel: `Fa0/${i + 1}`, media: 'rj45', role: 'mdix', speedMbps: 100,
    switchportMode: 'access', accessVlan: 1, shutdown: false, mdixAuto: true,
  }))
}

export const DEVICE_CATALOG: DeviceModelDef[] = [
  {
    modelId: 'ISR-1941', name: 'Cisco ISR 1941', shortName: '1941', category: 'router', group: 'Routers',
    uHeight: 2, defaultPowerOn: true, baseWatts: 45, description: 'Router biên chi nhánh 2x GE, 2 khe EHWIC.',
    slots: [
      { slotId: '0/0', accepts: ['HWIC-2T', 'HWIC-4ESW', 'COVER-PLATE'], label: 'EHWIC 0/0' },
      { slotId: '0/1', accepts: ['HWIC-2T', 'HWIC-4ESW', 'COVER-PLATE'], label: 'EHWIC 0/1' },
    ],
    basePorts: () => [
      { id: 'Gi0/0', shortLabel: 'Gi0/0', media: 'rj45', role: 'mdi', speedMbps: 1000, shutdown: true, mdixAuto: true },
      { id: 'Gi0/1', shortLabel: 'Gi0/1', media: 'rj45', role: 'mdi', speedMbps: 1000, shutdown: true, mdixAuto: true },
      { id: 'Con0', shortLabel: 'Con', media: 'console', role: 'console', speedMbps: 0, shutdown: false },
    ],
  },
  {
    modelId: 'ISR-2911', name: 'Cisco ISR 2911', shortName: '2911', category: 'router', group: 'Routers',
    uHeight: 2, defaultPowerOn: true, baseWatts: 65, description: 'Router doanh nghiệp 3x GE, 4 khe EHWIC.',
    slots: [
      { slotId: '0/0', accepts: ['HWIC-2T', 'HWIC-4ESW', 'COVER-PLATE'], label: 'EHWIC 0/0' },
      { slotId: '0/1', accepts: ['HWIC-2T', 'HWIC-4ESW', 'COVER-PLATE'], label: 'EHWIC 0/1' },
      { slotId: '0/2', accepts: ['HWIC-2T', 'HWIC-4ESW', 'COVER-PLATE'], label: 'EHWIC 0/2' },
      { slotId: '0/3', accepts: ['HWIC-2T', 'HWIC-4ESW', 'COVER-PLATE'], label: 'EHWIC 0/3' },
    ],
    basePorts: () => [
      { id: 'Gi0/0', shortLabel: 'Gi0/0', media: 'rj45', role: 'mdi', speedMbps: 1000, shutdown: true, mdixAuto: true },
      { id: 'Gi0/1', shortLabel: 'Gi0/1', media: 'rj45', role: 'mdi', speedMbps: 1000, shutdown: true, mdixAuto: true },
      { id: 'Gi0/2', shortLabel: 'Gi0/2', media: 'rj45', role: 'mdi', speedMbps: 1000, shutdown: true, mdixAuto: true },
      { id: 'Con0', shortLabel: 'Con', media: 'console', role: 'console', speedMbps: 0, shutdown: false },
    ],
  },
  {
    modelId: 'ISR-4331', name: 'Cisco ISR 4331', shortName: '4331', category: 'router', group: 'Routers',
    uHeight: 1, defaultPowerOn: true, baseWatts: 85, description: 'Router lõi hiệu năng cao 3x GE (RJ45/SFP), 2 khe NIM.',
    slots: [
      { slotId: '0/1', accepts: ['NIM-2GE-CU-SFP', 'HWIC-2T', 'COVER-PLATE'], label: 'NIM 0/1' },
      { slotId: '0/2', accepts: ['NIM-2GE-CU-SFP', 'HWIC-2T', 'COVER-PLATE'], label: 'NIM 0/2' },
    ],
    basePorts: () => [
      { id: 'Gi0/0/0', shortLabel: 'Gi0/0/0', media: 'rj45', role: 'mdi', speedMbps: 1000, shutdown: true, mdixAuto: true },
      { id: 'Gi0/0/1', shortLabel: 'Gi0/0/1', media: 'rj45', role: 'mdi', speedMbps: 1000, shutdown: true, mdixAuto: true },
      { id: 'Gi0/0/2', shortLabel: 'Gi0/0/2', media: 'sfp', role: 'mdi', speedMbps: 1000, sfpModule: 'GLC-LH-SMD', shutdown: true },
      { id: 'Con0', shortLabel: 'Con', media: 'console', role: 'console', speedMbps: 0, shutdown: false },
    ],
  },
  {
    modelId: 'Catalyst-2960-24TT', name: 'Cisco Catalyst 2960-24TT', shortName: '2960', category: 'switch-l2', group: 'Switches',
    uHeight: 1, defaultPowerOn: true, baseWatts: 30, description: 'Switch L2 24x FastEthernet + 2x Gigabit Uplink.',
    slots: [],
    basePorts: () => [
      ...fePorts(24),
      { id: 'Gi0/1', shortLabel: 'Gi0/1', media: 'rj45', role: 'mdix', speedMbps: 1000, switchportMode: 'access', accessVlan: 1, shutdown: false, mdixAuto: true },
      { id: 'Gi0/2', shortLabel: 'Gi0/2', media: 'rj45', role: 'mdix', speedMbps: 1000, switchportMode: 'access', accessVlan: 1, shutdown: false, mdixAuto: true },
      { id: 'Con0', shortLabel: 'Con', media: 'console', role: 'console', speedMbps: 0, shutdown: false },
    ],
  },
  {
    modelId: 'Catalyst-3560-24PS', name: 'Cisco Catalyst 3560-24PS (L3 PoE)', shortName: '3560', category: 'switch-l3', group: 'Switches',
    uHeight: 1, defaultPowerOn: true, baseWatts: 55, poeBudgetWatts: 370, description: 'Multilayer Switch L3 hỗ trợ SVI, OSPF, EIGRP và cấp nguồn PoE cho IP Phone/AP.',
    slots: [],
    basePorts: () => [
      ...fePorts(24).map(p => ({ ...p, poeCapable: true, powerInline: 'auto' as const })),
      { id: 'Gi0/1', shortLabel: 'Gi0/1', media: 'sfp', role: 'mdix', speedMbps: 1000, sfpModule: 'GLC-LH-SMD', switchportMode: 'access', accessVlan: 1, shutdown: false },
      { id: 'Gi0/2', shortLabel: 'Gi0/2', media: 'sfp', role: 'mdix', speedMbps: 1000, sfpModule: 'GLC-LH-SMD', switchportMode: 'access', accessVlan: 1, shutdown: false },
      { id: 'Con0', shortLabel: 'Con', media: 'console', role: 'console', speedMbps: 0, shutdown: false },
    ],
  },
  {
    modelId: 'Catalyst-3650-24PD', name: 'Cisco Catalyst 3650-24PD (L3 10G)', shortName: '3650', category: 'switch-l3', group: 'Switches',
    uHeight: 1, defaultPowerOn: true, baseWatts: 75, poeBudgetWatts: 390, description: 'Switch lõi Data Center 24x GE PoE + 2x 10G SFP+ + nguồn đôi.',
    slots: [
      { slotId: 'PWR1', accepts: ['PWR-AC'], label: 'Nguồn 1' },
      { slotId: 'PWR2', accepts: ['PWR-AC', 'COVER-PLATE'], label: 'Nguồn 2' },
    ],
    basePorts: () => [
      ...Array.from({ length: 24 }, (_, i) => ({
        id: `Gi1/0/${i + 1}`, shortLabel: `Gi1/${i + 1}`, media: 'rj45' as const, role: 'mdix' as const, speedMbps: 1000,
        switchportMode: 'access' as const, accessVlan: 1, poeCapable: true, powerInline: 'auto' as const, shutdown: false, mdixAuto: true,
      })),
      { id: 'Te1/1/1', shortLabel: 'Te1/1', media: 'sfp+', role: 'mdix', speedMbps: 10000, sfpModule: 'SFP-10G-SR', switchportMode: 'access', accessVlan: 1, shutdown: false },
      { id: 'Te1/1/2', shortLabel: 'Te1/2', media: 'sfp+', role: 'mdix', speedMbps: 10000, sfpModule: 'SFP-10G-SR', switchportMode: 'access', accessVlan: 1, shutdown: false },
      { id: 'Con0', shortLabel: 'Con', media: 'console', role: 'console', speedMbps: 0, shutdown: false },
    ],
  },
  {
    modelId: 'ASA-5506-X', name: 'Cisco ASA 5506-X Firewall', shortName: 'ASA5506', category: 'firewall-asa', group: 'Security & Wireless',
    uHeight: 1, defaultPowerOn: true, baseWatts: 40, description: 'Tường lửa trạng thái 3 vùng Inside / Outside / DMZ + VPN Site-to-Site.',
    slots: [],
    basePorts: () => [
      ...Array.from({ length: 8 }, (_, i) => ({
        id: `Gi1/${i + 1}`, shortLabel: `Gi1/${i + 1}`, media: 'rj45' as const, role: 'mdi' as const, speedMbps: 1000,
        shutdown: i > 2,
        nameif: i === 0 ? 'outside' : i === 1 ? 'inside' : i === 2 ? 'dmz' : undefined,
        securityLevel: i === 0 ? 0 : i === 1 ? 100 : i === 2 ? 50 : undefined,
      })),
      { id: 'Con0', shortLabel: 'Con', media: 'console', role: 'console', speedMbps: 0, shutdown: false },
    ],
  },
  {
    modelId: 'WLC-2504', name: 'Cisco WLC 2504 Controller', shortName: 'WLC2504', category: 'wlc', group: 'Security & Wireless',
    uHeight: 1, defaultPowerOn: true, baseWatts: 35, description: 'Bộ điều khiển Wi-Fi tập trung quản lý Lightweight AP qua CAPWAP.',
    slots: [],
    basePorts: () => Array.from({ length: 4 }, (_, i) => ({
      id: `Gi1/${i + 1}`, shortLabel: `Gi${i + 1}`, media: 'rj45' as const, role: 'mdi' as const, speedMbps: 1000, shutdown: false,
    })),
  },
  {
    modelId: 'LAP-1142N', name: 'Cisco Lightweight AP 1142N', shortName: 'LAP', category: 'access-point', group: 'Security & Wireless',
    uHeight: 1, defaultPowerOn: true, baseWatts: 12, description: 'Điểm phát sóng doanh nghiệp dùng nguồn PoE, nhận SSID từ WLC.',
    slots: [],
    basePorts: () => [
      { id: 'Gi0', shortLabel: 'Gi0', media: 'rj45', role: 'mdi', speedMbps: 1000, poeDrawWatts: 12, shutdown: false },
      { id: 'Dot11Radio0', shortLabel: 'WiFi', media: 'wifi', role: 'rf', speedMbps: 300, shutdown: false },
    ],
  },
  {
    modelId: 'WRT300N', name: 'Wireless Router WRT300N', shortName: 'WRT300N', category: 'wireless-router', group: 'Security & Wireless',
    uHeight: 1, defaultPowerOn: true, baseWatts: 15, description: 'Router Wi-Fi gia đình/văn phòng nhỏ (1 Internet + 4 LAN + Wi-Fi).',
    slots: [],
    basePorts: () => [
      { id: 'Internet', shortLabel: 'WAN', media: 'rj45', role: 'mdi', speedMbps: 100, shutdown: false },
      ...Array.from({ length: 4 }, (_, i) => ({
        id: `Ethernet${i + 1}`, shortLabel: `LAN${i + 1}`, media: 'rj45' as const, role: 'mdix' as const, speedMbps: 100,
        switchportMode: 'access' as const, accessVlan: 1, shutdown: false,
      })),
      { id: 'Wireless0', shortLabel: 'WiFi', media: 'wifi', role: 'rf', speedMbps: 300, shutdown: false },
    ],
  },
  {
    modelId: 'Server-1U', name: 'Server Rack 1U Enterprise', shortName: 'SRV-1U', category: 'server', group: 'Servers',
    uHeight: 1, defaultPowerOn: true, baseWatts: 95, chassisModel: 'srv-1u-ent',
    description: 'Máy chủ Rack 1U: 2 CPU, 8 khe ECC RAM, 4 khay ổ Hot-Swap, 2 khe PCIe, nguồn đôi PSU.',
    slots: [],
    basePorts: () => [
      { id: 'eth0', shortLabel: 'eth0', media: 'rj45', role: 'mdi', speedMbps: 1000, shutdown: false },
      { id: 'eth1', shortLabel: 'eth1', media: 'rj45', role: 'mdi', speedMbps: 1000, shutdown: false },
      { id: 'ipmi0', shortLabel: 'IPMI', media: 'rj45', role: 'mdi', speedMbps: 1000, shutdown: false },
      { id: 'PSU1', shortLabel: 'PSU1', media: 'power', role: 'power-in', speedMbps: 0, shutdown: false },
      { id: 'PSU2', shortLabel: 'PSU2', media: 'power', role: 'power-in', speedMbps: 0, shutdown: false },
    ],
  },
  {
    modelId: 'Server-2U', name: 'Server Rack 2U Storage & RAID', shortName: 'SRV-2U', category: 'server', group: 'Servers',
    uHeight: 2, defaultPowerOn: true, baseWatts: 130, chassisModel: 'srv-2u-stor',
    description: 'Máy chủ lưu trữ 2U: 2 CPU, 12 khe ECC RAM, 8 khay SAS/NVMe RAID, 4 khe PCIe, nguồn đôi.',
    slots: [],
    basePorts: () => [
      { id: 'eth0', shortLabel: 'eth0', media: 'rj45', role: 'mdi', speedMbps: 1000, shutdown: false },
      { id: 'eth1', shortLabel: 'eth1', media: 'rj45', role: 'mdi', speedMbps: 1000, shutdown: false },
      { id: 'ipmi0', shortLabel: 'IPMI', media: 'rj45', role: 'mdi', speedMbps: 1000, shutdown: false },
      { id: 'PSU1', shortLabel: 'PSU1', media: 'power', role: 'power-in', speedMbps: 0, shutdown: false },
      { id: 'PSU2', shortLabel: 'PSU2', media: 'power', role: 'power-in', speedMbps: 0, shutdown: false },
    ],
  },
  {
    modelId: 'Server-Tower', name: 'Server Tower Văn phòng', shortName: 'SRV-TWR', category: 'server', group: 'Servers',
    uHeight: 4, defaultPowerOn: true, baseWatts: 85, chassisModel: 'srv-tower',
    description: 'Máy chủ đứng 1 CPU, 4 khe ECC RAM, 4 khay ổ đĩa, phù hợp chi nhánh nhỏ.',
    slots: [],
    basePorts: () => [
      { id: 'eth0', shortLabel: 'eth0', media: 'rj45', role: 'mdi', speedMbps: 1000, shutdown: false },
      { id: 'ipmi0', shortLabel: 'IPMI', media: 'rj45', role: 'mdi', speedMbps: 1000, shutdown: false },
      { id: 'PSU1', shortLabel: 'PSU1', media: 'power', role: 'power-in', speedMbps: 0, shutdown: false },
    ],
  },
  {
    modelId: 'PC-Desktop', name: 'PC Máy trạm', shortName: 'PC', category: 'pc', group: 'End Devices',
    uHeight: 0, defaultPowerOn: true, baseWatts: 180, description: 'Máy tính người dùng cuối có Desktop Apps & cổng Console RS-232.',
    slots: [],
    basePorts: () => [
      { id: 'Fa0', shortLabel: 'Fa0', media: 'rj45', role: 'mdi', speedMbps: 1000, shutdown: false },
      { id: 'RS232', shortLabel: 'RS232', media: 'console', role: 'console', speedMbps: 0, shutdown: false },
    ],
  },
  {
    modelId: 'Laptop', name: 'Laptop Kỹ thuật', shortName: 'Laptop', category: 'laptop', group: 'End Devices',
    uHeight: 0, defaultPowerOn: true, baseWatts: 65, description: 'Có thể tháo đổi card LAN RJ45 ↔ card Wi-Fi WPC300N.',
    slots: [{ slotId: 'NIC0', accepts: ['PT-LAPTOP-NM-1CFE', 'WPC300N'], label: 'Khe mạng' }],
    basePorts: () => [
      { id: 'Fa0', shortLabel: 'Fa0', media: 'rj45', role: 'mdi', speedMbps: 100, fromSlot: 'NIC0', shutdown: false },
      { id: 'RS232', shortLabel: 'RS232', media: 'console', role: 'console', speedMbps: 0, shutdown: false },
    ],
  },
  {
    modelId: 'IP-Phone-7960', name: 'Cisco IP Phone 7960', shortName: 'Phone', category: 'ip-phone', group: 'End Devices',
    uHeight: 0, defaultPowerOn: true, baseWatts: 7, description: 'Cần cấp nguồn qua PoE từ Switch Catalyst 3560/3650.',
    slots: [],
    basePorts: () => [
      { id: 'Switch', shortLabel: 'SW', media: 'rj45', role: 'mdi', speedMbps: 100, poeDrawWatts: 7, shutdown: false },
      { id: 'PC', shortLabel: 'PC', media: 'rj45', role: 'mdix', speedMbps: 100, shutdown: false },
    ],
  },
  {
    modelId: 'Net-Printer', name: 'Máy in Mạng', shortName: 'Printer', category: 'printer', group: 'End Devices',
    uHeight: 0, defaultPowerOn: true, baseWatts: 40, description: 'Thiết bị in dùng IP tĩnh hoặc DHCP.',
    slots: [],
    basePorts: () => [{ id: 'Fa0', shortLabel: 'Fa0', media: 'rj45', role: 'mdi', speedMbps: 100, shutdown: false }],
  },
  {
    modelId: 'ISP-Cloud', name: 'Đám mây ISP / Internet', shortName: 'ISP', category: 'cloud-isp', group: 'Hạ tầng Rack',
    uHeight: 2, defaultPowerOn: true, baseWatts: 0, description: 'Mô phỏng hạ tầng nhà mạng (Coax / Fiber / Ethernet).',
    slots: [],
    basePorts: () => [
      { id: 'Gi0/0', shortLabel: 'Gi0/0', media: 'rj45', role: 'mdi', speedMbps: 1000, shutdown: false },
      { id: 'Gi0/1', shortLabel: 'Gi0/1', media: 'rj45', role: 'mdi', speedMbps: 1000, shutdown: false },
      { id: 'Coax7', shortLabel: 'Coax', media: 'coax', role: 'mdi', speedMbps: 100, shutdown: false },
    ],
  },
  {
    modelId: 'Cable-Modem', name: 'Cable Modem', shortName: 'Modem', category: 'modem', group: 'Hạ tầng Rack',
    uHeight: 1, defaultPowerOn: true, baseWatts: 10, description: 'Chuyển đổi Coaxial sang Ethernet.',
    slots: [],
    basePorts: () => [
      { id: 'Port0', shortLabel: 'Coax', media: 'coax', role: 'mdi', speedMbps: 100, shutdown: false },
      { id: 'Port1', shortLabel: 'Eth', media: 'rj45', role: 'mdix', speedMbps: 100, shutdown: false },
    ],
  },
  {
    modelId: 'Patch-Panel-24P', name: 'Patch Panel 24 cổng Cat6A', shortName: 'PP-24', category: 'patch-panel', group: 'Hạ tầng Rack',
    uHeight: 1, defaultPowerOn: true, baseWatts: 0, description: 'Đấu nối cáp cố định tủ Rack 42U sang ổ cắm phòng ban.',
    slots: [],
    basePorts: () => Array.from({ length: 12 }, (_, i) => ({
      id: `P${i + 1}`, shortLabel: `P${i + 1}`, media: 'patch' as const, role: 'patch' as const, speedMbps: 1000, shutdown: false,
    })),
  },
  {
    modelId: 'Rack-PDU-16A', name: 'Thanh nguồn Rack PDU 16A', shortName: 'PDU', category: 'pdu', group: 'Hạ tầng Rack',
    uHeight: 1, defaultPowerOn: true, baseWatts: 0, description: 'Phân phối nguồn AC 220V cho Server PSU1/PSU2 trong tủ Rack.',
    slots: [],
    basePorts: () => Array.from({ length: 8 }, (_, i) => ({
      id: `AC${i + 1}`, shortLabel: `AC${i + 1}`, media: 'power' as const, role: 'power-out' as const, speedMbps: 0, shutdown: false,
    })),
  },
]

export function getDeviceModelDef(modelId: string): DeviceModelDef | undefined {
  return DEVICE_CATALOG.find(d => d.modelId === modelId)
}

export function deterministicMac(seed: string): string {
  let h = 2166136261 >>> 0
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i)
    h = Math.imul(h, 16777619) >>> 0
  }
  const hex = (n: number) => ((h >>> n) & 0xff).toString(16).padStart(2, '0').toUpperCase()
  return `02:${hex(24)}:${hex(16)}:${hex(8)}:${hex(0)}:${((h ^ 0x5a) & 0xff).toString(16).padStart(2, '0').toUpperCase()}`
}

export function defaultServerServices(): ServerServicesConfig {
  return {
    http: {
      enabled: false,
      httpsEnabled: false,
      port: 80,
      pages: {
        '/': '<!doctype html><html><head><meta charset="utf-8"><title>DNTU Server</title></head><body><h1>DNTU Data Center Portal</h1><p>Dịch vụ HTTP đang hoạt động bình thường.</p></body></html>',
      },
    },
    dhcp: { enabled: false, pools: [] },
    dhcpv6: { enabled: false, prefix: '2001:db8::/64', dnsServer: '2001:db8::10' },
    dns: { enabled: false, records: [] },
    tftp: { enabled: false, files: {} },
    ftp: { enabled: false, users: [{ username: 'admin', password: 'dntu', perm: 'RWDNL' }], files: {} },
    syslog: { enabled: false, logs: [] },
    ntp: { enabled: false },
    aaa: { enabled: false, clients: [], users: [] },
    email: { enabled: false, domain: 'dntu.local', users: [], inbox: {} },
  }
}

export function defaultServerBom(chassisModel: ServerChassisModel, preset: 'ready' | 'barebone' = 'ready'): ServerHardwareBom {
  const meta = SERVER_CHASSIS_META[chassisModel]
  return {
    chassisModel,
    lidOpen: preset === 'barebone',
    cpus: Array.from({ length: meta.sockets }, (_, socket) => ({
      socket,
      partId: preset === 'ready' && socket === 0 ? 'Xeon-Silver-4310' : null,
      coolerInstalled: preset === 'ready' && socket === 0,
    })),
    dimms: meta.dimmSlots.map((slot, idx) => ({
      slot,
      channel: slot.startsWith('A') ? 'A' : 'B',
      partId: preset === 'ready' && idx < 2 ? '16GB-DDR4-ECC' : null,
    })),
    driveBays: Array.from({ length: meta.driveBays }, (_, bay) => ({
      bay,
      partId: preset === 'ready' && bay < 2 ? 'SSD-SATA-480G' : null,
      health: preset === 'ready' && bay < 2 ? 'online' : 'missing',
      serial: `DNTU-${chassisModel.toUpperCase()}-${String(bay + 1).padStart(2, '0')}`,
    })),
    raidArrays: preset === 'ready'
      ? [{ id: 'vd0', name: 'OS_Mirror', level: 'RAID1', bayIndices: [0, 1], usableGb: 480, health: 'OPTIMAL', bootable: true }]
      : [],
    pcieSlots: Array.from({ length: meta.pcieSlots }, (_, i) => ({
      slot: i + 1,
      partId: null,
      sfpModules: {},
    })),
    psuBays: Array.from({ length: meta.psuBays }, (_, i) => ({
      bay: `PSU${i + 1}`,
      partId: preset === 'ready' ? 'PSU-750W-HotSwap' : null,
      powerOk: preset === 'ready',
      pduLinkId: null,
    })),
    biosConfig: {
      bootOrder: ['raid', 'pxe', 'usb'],
      osImage: 'ubuntu-24.04-server',
      ipmiIp: '192.168.100.10',
      ipmiMask: '255.255.255.0',
      ipmiGateway: '192.168.100.1',
      virtualizationEnabled: true,
      eccCheckEnabled: true,
      pxeEnabled: false,
      bootedOs: preset === 'ready',
    },
  }
}

export function defaultDeviceConfig(name: string, def: DeviceModelDef): NetDeviceConfig {
  const isSwitch = def.category === 'switch-l2' || def.category === 'switch-l3'
  return {
    hostname: name.replace(/\s+/g, '-'),
    ipRouting: def.category === 'router' || def.category === 'switch-l3',
    ipv6UnicastRouting: false,
    localUsers: [],
    vlans: isSwitch ? [{ id: 1, name: 'default', state: 'active' }] : [],
    vtp: isSwitch ? { mode: 'server', domain: '', revision: 0 } : undefined,
    stpMode: isSwitch ? 'pvst' : undefined,
    stpPriorityByVlan: isSwitch ? { 1: 32768 } : undefined,
    svis: isSwitch ? [{ vlan: 1, ip: '', mask: '', shutdown: true }] : undefined,
    portChannels: isSwitch ? [] : undefined,
    staticRoutes: [],
    dhcpPools: [],
    dhcpExcluded: [],
    acls: [],
    nat: { statics: [] },
    vpnTunnels: [],
    asa: def.category === 'firewall-asa' ? { inspectedProtocols: ['icmp', 'http', 'dns', 'tcp', 'udp'], objects: {}, routes: [], natRules: [] } : null,
    wlc: def.category === 'wlc' ? { managementIp: '192.168.1.250', wlans: [], joinedApIds: [] } : null,
    wireless: (def.category === 'wireless-router' || def.category === 'access-point')
      ? { enabled: true, ssid: 'DNTU-WiFi', channel: 6, security: 'open', rangeMeters: 25 }
      : null,
    services: def.category === 'server' ? defaultServerServices() : null,
    startupConfigText: '',
    runningConfigLines: [],
    tftpBackups: {},
    flashImages: def.category === 'router' ? ['c2900-universalk9-mz.SPA.151-4.M4.bin'] : isSwitch ? ['c2960-lanbasek9-mz.150-2.SE4.bin'] : [],
  }
}

export function createNetDevice(
  modelId: string,
  opts: { id?: string; name?: string; x?: number; y?: number; serverPreset?: 'ready' | 'barebone'; rackPlacement?: NetDevice['rackPlacement']; pos3d?: [number, number, number] } = {},
): NetDevice {
  const def = getDeviceModelDef(modelId)
  if (!def) throw new Error(`Không tìm thấy mẫu thiết bị: ${modelId}`)
  const id = opts.id ?? `${def.shortName.toLowerCase().replace(/[^a-z0-9]/g, '')}-${Math.random().toString(36).slice(2, 6)}`
  const name = opts.name ?? def.shortName
  const ports: NetPortSpec[] = def.basePorts().map(p => ({ ...p, mac: deterministicMac(`${id}:${p.id}`) }))
  const slots: Record<string, NetDevice['slots'][string]> = {}
  for (const s of def.slots) {
    slots[s.slotId] = s.slotId === 'NIC0' ? { slotId: 'NIC0', moduleId: 'PT-LAPTOP-NM-1CFE' }
      : s.slotId === 'PWR1' ? { slotId: 'PWR1', moduleId: 'PWR-AC' }
        : null
  }
  return {
    id,
    name,
    category: def.category,
    modelId: def.modelId,
    x: opts.x ?? 240,
    y: opts.y ?? 200,
    rackPlacement: opts.rackPlacement ?? null,
    pos3d: opts.pos3d,
    powerOn: opts.serverPreset === 'barebone' ? false : def.defaultPowerOn,
    bootState: opts.serverPreset === 'barebone' ? 'off' : 'ready',
    postErrors: [],
    slots,
    serverBom: def.chassisModel ? defaultServerBom(def.chassisModel, opts.serverPreset ?? 'ready') : null,
    ports,
    config: defaultDeviceConfig(name, def),
  }
}

export function defaultDc3d(): Dc3dDoc {
  return {
    roomW: 12,
    roomD: 10,
    roomH: 3.4,
    showWifiCoverage: true,
    showCableTrays: true,
    showPdu3d: true,
    objects: [
      { id: 'rack-1', type: 'rack-42u', name: 'Tủ Rack 42U #A1', p: [-2.2, 0, -2.5], r: [0, 0, 0], s: [0.8, 2.1, 1.0], doorOpen: true },
      { id: 'rack-2', type: 'rack-42u', name: 'Tủ Rack 42U #A2', p: [-1.1, 0, -2.5], r: [0, 0, 0], s: [0.8, 2.1, 1.0], doorOpen: false },
      { id: 'ups-1', type: 'ups-cabinet', name: 'Tủ UPS 20kVA', p: [-3.5, 0, -2.5], r: [0, 0, 0], s: [0.7, 1.8, 0.9] },
      { id: 'crac-1', type: 'crac-ac', name: 'Máy lạnh CRAC-01', p: [-4.8, 0, -2.5], r: [0, 0, 0], s: [1.0, 2.0, 0.8] },
      { id: 'bench-1', type: 'workbench', name: 'Bàn Kỹ thuật Lắp Server', p: [2.2, 0, -2.4], r: [0, 0, 0], s: [2.0, 0.85, 0.9] },
      { id: 'tray-1', type: 'cable-tray', name: 'Máng cáp trần', p: [-0.8, 2.6, -1.2], r: [0, 0, 0], s: [7.6, 0.08, 0.35] },
      { id: 'wall-mid', type: 'glass-wall', name: 'Vách kính phòng máy', p: [0, 0, 0.1], r: [0, 0, 0], s: [11.6, 3.2, 0.08] },
      { id: 'desk-1', type: 'desk', name: 'Bàn Kế toán', p: [-2.6, 0, 2.6], r: [0, 0, 0], s: [1.4, 0.75, 0.75] },
      { id: 'desk-2', type: 'desk', name: 'Bàn Kỹ thuật', p: [0.2, 0, 2.6], r: [0, 0, 0], s: [1.4, 0.75, 0.75] },
      { id: 'desk-3', type: 'desk', name: 'Bàn Quản trị', p: [3.0, 0, 2.6], r: [0, 0, 0], s: [1.4, 0.75, 0.75] },
    ],
  }
}

export function emptyNetDoc(title = 'Dự án Mạng & Server mới'): NetDoc {
  return {
    version: 1,
    labId: null,
    title,
    instructions: 'Kéo thiết bị từ thanh công cụ bên dưới hoặc chọn một bài Lab mẫu để bắt đầu.',
    locks: {},
    checks: [],
    devices: [],
    links: [],
    zones: [],
    notes: [],
    dc3d: defaultDc3d(),
    simClockMs: 0,
  }
}

export function starterNetDoc(title = 'Hạ tầng Mạng Doanh nghiệp mẫu'): NetDoc {
  const doc = emptyNetDoc(title)
  doc.simClockMs = 30_000
  const pdu = createNetDevice('Rack-PDU-16A', { id: 'pdu1', name: 'PDU-A1', x: 140, y: 80, rackPlacement: { rackId: 'rack-1', uStart: 40, uHeight: 1, face: 'rear' } })
  const srv = createNetDevice('Server-2U', { id: 'srv1', name: 'SRV-CORE01', x: 140, y: 190, rackPlacement: { rackId: 'rack-1', uStart: 12, uHeight: 2, face: 'front' } })
  srv.ports[0].ip = '192.168.10.10'; srv.ports[0].mask = '255.255.255.0'
  srv.config.defaultGateway = '192.168.10.1'
  srv.config.dnsServer = '192.168.10.10'
  if (srv.config.services) {
    srv.config.services.http.enabled = true
    srv.config.services.dns.enabled = true
    srv.config.services.dns.records = [{ name: 'portal.dntu.local', type: 'A', value: '192.168.10.10' }]
    srv.config.services.dhcp.enabled = true
    srv.config.services.dhcp.pools = [{ name: 'LAN10', network: '192.168.10.0', mask: '255.255.255.0', defaultRouter: '192.168.10.1', dnsServer: '192.168.10.10', startIp: '192.168.10.100', maxUsers: 50 }]
  }
  const r1 = createNetDevice('ISR-2911', { id: 'r1', name: 'R-EDGE', x: 380, y: 140, rackPlacement: { rackId: 'rack-1', uStart: 30, uHeight: 2, face: 'front' } })
  r1.ports[0].ip = '192.168.10.1'; r1.ports[0].mask = '255.255.255.0'; r1.ports[0].shutdown = false
  const sw1 = createNetDevice('Catalyst-2960-24TT', { id: 'sw1', name: 'SW-CORE', x: 380, y: 280, rackPlacement: { rackId: 'rack-1', uStart: 24, uHeight: 1, face: 'front' } })
  const pc1 = createNetDevice('PC-Desktop', { id: 'pc1', name: 'PC-KT01', x: 260, y: 420, pos3d: [-2.6, 0.78, 2.6] })
  pc1.ports[0].ip = '192.168.10.101'; pc1.ports[0].mask = '255.255.255.0'
  pc1.config.defaultGateway = '192.168.10.1'; pc1.config.dnsServer = '192.168.10.10'
  const pc2 = createNetDevice('PC-Desktop', { id: 'pc2', name: 'PC-KD02', x: 500, y: 420, pos3d: [0.2, 0.78, 2.6] })
  pc2.ports[0].ip = '192.168.10.102'; pc2.ports[0].mask = '255.255.255.0'
  pc2.config.defaultGateway = '192.168.10.1'; pc2.config.dnsServer = '192.168.10.10'

  doc.devices = [pdu, srv, r1, sw1, pc1, pc2]
  doc.links = [
    { id: 'pwr-1', cableType: 'power-ac', endA: { deviceId: 'pdu1', portId: 'AC1' }, endB: { deviceId: 'srv1', portId: 'PSU1' } },
    { id: 'pwr-2', cableType: 'power-ac', endA: { deviceId: 'pdu1', portId: 'AC2' }, endB: { deviceId: 'srv1', portId: 'PSU2' } },
    { id: 'lnk-1', cableType: 'straight', endA: { deviceId: 'r1', portId: 'Gi0/0' }, endB: { deviceId: 'sw1', portId: 'Gi0/1' } },
    { id: 'lnk-2', cableType: 'straight', endA: { deviceId: 'srv1', portId: 'eth0' }, endB: { deviceId: 'sw1', portId: 'Fa0/1' } },
    { id: 'lnk-3', cableType: 'straight', endA: { deviceId: 'pc1', portId: 'Fa0' }, endB: { deviceId: 'sw1', portId: 'Fa0/2' } },
    { id: 'lnk-4', cableType: 'straight', endA: { deviceId: 'pc2', portId: 'Fa0' }, endB: { deviceId: 'sw1', portId: 'Fa0/3' } },
  ]
  doc.zones = [{ id: 'z1', label: 'VLAN 10 — Server & Văn phòng (192.168.10.0/24)', color: '#ab1f24', x: 70, y: 120, w: 510, h: 350 }]
  return doc
}

export function parseNetDoc(raw: string | null | undefined): NetDoc {
  if (!raw || raw.trim().length < 2) return starterNetDoc()
  try {
    const parsed = JSON.parse(raw) as Partial<NetDoc>
    if (!Array.isArray(parsed.devices) || !Array.isArray(parsed.links)) return starterNetDoc()
    return {
      version: 1,
      labId: parsed.labId ?? null,
      title: parsed.title ?? 'Dự án Mạng & Server',
      instructions: parsed.instructions ?? '',
      locks: parsed.locks ?? {},
      checks: Array.isArray(parsed.checks) ? parsed.checks : [],
      devices: parsed.devices,
      links: parsed.links,
      zones: Array.isArray(parsed.zones) ? parsed.zones : [],
      notes: Array.isArray(parsed.notes) ? parsed.notes : [],
      dc3d: parsed.dc3d && Array.isArray(parsed.dc3d.objects) ? parsed.dc3d : defaultDc3d(),
      simClockMs: typeof parsed.simClockMs === 'number' ? parsed.simClockMs : 0,
    }
  } catch {
    return starterNetDoc()
  }
}
