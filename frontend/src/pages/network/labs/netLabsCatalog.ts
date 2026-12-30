// Bộ 15 bài Lab thực hành chuẩn CCNA/CCNP & Lắp ráp Server 2D/3D (tương đương file .pka).
// Mỗi bài gồm: topology khởi tạo (build), đề bài tiếng Việt chi tiết, danh sách tiêu chí chấm tự động,
// và hàm áp đáp án chuẩn (solve) để kiểm thử tự động chứng minh 15/15 bài đều chấm đạt 100%.
import { createNetDevice, defaultDc3d, emptyNetDoc } from '../model/deviceCatalog'
import { syncServerHardware } from '../engine/hardwareEngine'
import type { NetDoc } from '../model/netTypes'

export interface NetLabPreset {
  id: string
  order: number
  title: string
  category: 'Hardware' | 'L2 Switching' | 'L3 Routing' | 'Security & Wireless' | 'Kiến trúc 3D'
  difficulty: 'Cơ bản' | 'Trung bình' | 'Nâng cao'
  summary: string
  build: () => NetDoc
  solve: (doc: NetDoc) => NetDoc
}

function baseLab(id: string, title: string, instructions: string): NetDoc {
  const doc = emptyNetDoc(title)
  doc.labId = id
  doc.instructions = instructions
  doc.dc3d = defaultDc3d()
  doc.simClockMs = 30_000
  return doc
}

export const NET_LABS: NetLabPreset[] = [
  // 1. Lắp ráp Server 2U RAID 5 & 10G SFP+
  {
    id: 'net-lab-01-server-raid5',
    order: 1,
    title: 'Mẫu 01: Server 2U Enterprise (Dual Xeon, 64GB ECC, RAID 5, 10G)',
    category: 'Hardware',
    difficulty: 'Cơ bản',
    summary: 'Mở nắp Server 2U barebone, lắp 2 CPU + tản nhiệt, 4x16GB ECC, 4 ổ NVMe RAID 5, NIC 2x10G SFP+, 2 PSU nối PDU.',
    build: () => {
      const doc = baseLab('net-lab-01-server-raid5', 'Lab 1: Lắp ráp Server 2U Enterprise',
        'Mở khung 2D Lắp Server (hoặc mở nắp trên 3D). Lắp 2 CPU Xeon + quạt tản nhiệt, 4 thanh RAM 16GB ECC (≥64GB), 4 ổ NVMe tạo mảng RAID 5, 1 card PCIe 2x10G SFP+, 2 nguồn PSU 750W cắm vào PDU-A1 rồi bật nguồn đạt POST PASS.')
      const pdu = createNetDevice('Rack-PDU-16A', { id: 'pdu1', name: 'PDU-A1', x: 180, y: 120, rackPlacement: { rackId: 'rack-1', uStart: 40, uHeight: 1, face: 'rear' } })
      const srv = createNetDevice('Server-2U', { id: 'srv1', name: 'SRV-DB01', x: 420, y: 200, serverPreset: 'barebone', rackPlacement: { rackId: 'rack-1', uStart: 12, uHeight: 2, face: 'front' } })
      doc.devices = [pdu, srv]
      doc.checks = [
        { id: 'c1', desc: 'Lắp đủ 2 CPU + tản nhiệt', weight: 20, kind: 'hardware_cpu', deviceId: 'srv1', params: { min: 2 } },
        { id: 'c2', desc: 'Tổng RAM ECC ≥ 64GB', weight: 20, kind: 'hardware_ram', deviceId: 'srv1', params: { minGb: 64 } },
        { id: 'c3', desc: 'Cấu hình mảng RAID 5 tối ưu', weight: 25, kind: 'hardware_raid', deviceId: 'srv1', params: { level: 'RAID5' } },
        { id: 'c4', desc: 'Lắp card PCIe 10G SFP+', weight: 15, kind: 'hardware_nic', deviceId: 'srv1', params: { minSpeedMbps: 10000 } },
        { id: 'c5', desc: 'Lắp 2 nguồn dự phòng PSU', weight: 10, kind: 'hardware_psu', deviceId: 'srv1', params: { min: 2 } },
        { id: 'c6', desc: 'Bật nguồn đạt POST PASS', weight: 10, kind: 'hardware_post', deviceId: 'srv1' },
      ]
      return doc
    },
    solve: doc => {
      const next = structuredClone(doc)
      const srv = next.devices.find(d => d.id === 'srv1')!
      const bom = srv.serverBom!
      bom.cpus[0] = { socket: 0, partId: 'Xeon-Silver-4310', coolerInstalled: true }
      bom.cpus[1] = { socket: 1, partId: 'Xeon-Silver-4310', coolerInstalled: true }
      for (const slot of ['A1', 'A2', 'B1', 'B2']) bom.dimms.find(d => d.slot === slot)!.partId = '16GB-DDR4-ECC'
      for (let i = 0; i < 4; i++) { bom.driveBays[i].partId = 'NVMe-U2-1.92T'; bom.driveBays[i].health = 'online' }
      bom.raidArrays = [{ id: 'vd0', name: 'DATA_R5', level: 'RAID5', bayIndices: [0, 1, 2, 3], usableGb: 5760, health: 'OPTIMAL', bootable: true }]
      bom.pcieSlots[0].partId = 'NIC-2x10G-SFP+'
      bom.psuBays[0].partId = 'PSU-750W-HotSwap'
      bom.psuBays[1].partId = 'PSU-750W-HotSwap'
      next.links.push(
        { id: 'ac1', cableType: 'power-ac', endA: { deviceId: 'pdu1', portId: 'AC1' }, endB: { deviceId: 'srv1', portId: 'PSU1' } },
        { id: 'ac2', cableType: 'power-ac', endA: { deviceId: 'pdu1', portId: 'AC2' }, endB: { deviceId: 'srv1', portId: 'PSU2' } },
      )
      srv.powerOn = true
      next.devices = next.devices.map(d => d.id === 'srv1' ? syncServerHardware(d, next.links) : d)
      return next
    },
  },

  // 2. Console, SSH & TFTP Backup
  {
    id: 'net-lab-02-basic-ssh',
    order: 2,
    title: 'Mẫu 02: Quản trị SSHv2 & Kết nối lõi cơ bản',
    category: 'L2 Switching',
    difficulty: 'Cơ bản',
    summary: 'Cấu hình IP trên ISR 2911, bật SSHv2 (RSA 2048), kết nối PC-Admin và kiểm thử SSH/Ping.',
    build: () => {
      const doc = baseLab('net-lab-02-basic-ssh', 'Lab 2: Cấu hình cơ bản & SSH',
        'Đặt IP 192.168.1.1/24 cho Gi0/0 trên R1 (no shutdown), bật SSHv2 và xác nhận PC1 ping/SSH tới R1 thành công.')
      const r1 = createNetDevice('ISR-2911', { id: 'r1', name: 'R1', x: 300, y: 160 })
      const sw1 = createNetDevice('Catalyst-2960-24TT', { id: 'sw1', name: 'SW1', x: 300, y: 290 })
      const pc1 = createNetDevice('PC-Desktop', { id: 'pc1', name: 'PC-ADMIN', x: 300, y: 420 })
      pc1.ports[0].ip = '192.168.1.10'; pc1.ports[0].mask = '255.255.255.0'; pc1.config.defaultGateway = '192.168.1.1'
      doc.devices = [r1, sw1, pc1]
      doc.links = [
        { id: 'c1', cableType: 'console', endA: { deviceId: 'pc1', portId: 'RS232' }, endB: { deviceId: 'r1', portId: 'Con0' } },
        { id: 'l1', cableType: 'straight', endA: { deviceId: 'r1', portId: 'Gi0/0' }, endB: { deviceId: 'sw1', portId: 'Gi0/1' } },
        { id: 'l2', cableType: 'straight', endA: { deviceId: 'sw1', portId: 'Fa0/1' }, endB: { deviceId: 'pc1', portId: 'Fa0' } },
      ]
      doc.checks = [
        { id: 'c1', desc: 'R1 Gi0/0 up', weight: 30, kind: 'port_up', deviceId: 'r1', params: { port: 'Gi0/0' } },
        { id: 'c2', desc: 'PC-ADMIN ping R1 thành công', weight: 35, kind: 'probe_ping', deviceId: 'pc1', params: { ip: '192.168.1.1' } },
        { id: 'c3', desc: 'SSHv2 tới R1 sẵn sàng', weight: 35, kind: 'probe_ssh', deviceId: 'pc1', params: { ip: '192.168.1.1' } },
      ]
      return doc
    },
    solve: doc => {
      const next = structuredClone(doc)
      const r1 = next.devices.find(d => d.id === 'r1')!
      r1.ports[0].ip = '192.168.1.1'; r1.ports[0].mask = '255.255.255.0'; r1.ports[0].shutdown = false
      r1.config.domainName = 'dntu.local'
      r1.config.sshEnabled = true
      r1.config.localUsers = [{ username: 'admin', secret: 'cisco123', privilege: 15 }]
      return next
    },
  },

  // 3. VLAN & 802.1Q Trunking
  {
    id: 'net-lab-03-vlan-trunk',
    order: 3,
    title: 'Mẫu 03: Phân tách VLAN phòng ban & 802.1Q Trunking',
    category: 'L2 Switching',
    difficulty: 'Cơ bản',
    summary: 'Tạo VLAN 10 (Kế toán), VLAN 20 (Kỹ thuật) trên 2 Switch và cấu hình đường Trunk giữa chúng.',
    build: () => {
      const doc = baseLab('net-lab-03-vlan-trunk', 'Lab 3: VLAN & 802.1Q Trunk',
        'Tạo VLAN 10, 20 trên SW1 và SW2. Cấu hình cổng Gi0/1 giữa SW1↔SW2 làm Trunk, gán PC1/PC3 vào VLAN 10 để ping thông nhau.')
      const sw1 = createNetDevice('Catalyst-2960-24TT', { id: 'sw1', name: 'SW1', x: 220, y: 200 })
      const sw2 = createNetDevice('Catalyst-2960-24TT', { id: 'sw2', name: 'SW2', x: 480, y: 200 })
      const pc1 = createNetDevice('PC-Desktop', { id: 'pc1', name: 'PC-KT1', x: 220, y: 360 })
      pc1.ports[0].ip = '10.10.10.11'; pc1.ports[0].mask = '255.255.255.0'
      const pc3 = createNetDevice('PC-Desktop', { id: 'pc3', name: 'PC-KT2', x: 480, y: 360 })
      pc3.ports[0].ip = '10.10.10.12'; pc3.ports[0].mask = '255.255.255.0'
      doc.devices = [sw1, sw2, pc1, pc3]
      doc.links = [
        { id: 't1', cableType: 'crossover', endA: { deviceId: 'sw1', portId: 'Gi0/1' }, endB: { deviceId: 'sw2', portId: 'Gi0/1' } },
        { id: 'a1', cableType: 'straight', endA: { deviceId: 'sw1', portId: 'Fa0/1' }, endB: { deviceId: 'pc1', portId: 'Fa0' } },
        { id: 'a2', cableType: 'straight', endA: { deviceId: 'sw2', portId: 'Fa0/1' }, endB: { deviceId: 'pc3', portId: 'Fa0' } },
      ]
      doc.checks = [
        { id: 'c1', desc: 'SW1 có VLAN 10', weight: 20, kind: 'vlan_exists', deviceId: 'sw1', params: { vlan: 10 } },
        { id: 'c2', desc: 'SW2 có VLAN 20', weight: 20, kind: 'vlan_exists', deviceId: 'sw2', params: { vlan: 20 } },
        { id: 'c3', desc: 'SW1 Gi0/1 là Trunk', weight: 20, kind: 'trunk_port', deviceId: 'sw1', params: { port: 'Gi0/1' } },
        { id: 'c4', desc: 'SW2 Gi0/1 là Trunk', weight: 20, kind: 'trunk_port', deviceId: 'sw2', params: { port: 'Gi0/1' } },
        { id: 'c5', desc: 'PC-KT1 ping PC-KT2 qua Trunk', weight: 20, kind: 'probe_ping', deviceId: 'pc1', params: { ip: '10.10.10.12' } },
      ]
      return doc
    },
    solve: doc => {
      const next = structuredClone(doc)
      for (const id of ['sw1', 'sw2']) {
        const sw = next.devices.find(d => d.id === id)!
        sw.config.vlans.push({ id: 10, name: 'KeToan', state: 'active' }, { id: 20, name: 'KyThuat', state: 'active' })
        sw.ports.find(p => p.id === 'Gi0/1')!.switchportMode = 'trunk'
        sw.ports.find(p => p.id === 'Fa0/1')!.accessVlan = 10
      }
      return next
    },
  },

  // 4. RSTP Root Bridge & LACP EtherChannel
  {
    id: 'net-lab-04-stp-lacp',
    order: 4,
    title: 'Mẫu 04: Rapid-PVST+ Root Bridge & LACP EtherChannel',
    category: 'L2 Switching',
    difficulty: 'Trung bình',
    summary: 'Cấu hình SW-CORE làm Root Bridge (priority 4096) và gộp 2 cổng Gi0/1-2 thành LACP Port-Channel 1.',
    build: () => {
      const doc = baseLab('net-lab-04-stp-lacp', 'Lab 4: Rapid-PVST+ & LACP',
        'Đặt SW1 làm Root Bridge (spanning-tree vlan 1 priority 4096), bật rapid-pvst và gộp Gi0/1 + Gi0/2 vào channel-group 1 mode active.')
      const sw1 = createNetDevice('Catalyst-2960-24TT', { id: 'sw1', name: 'SW-CORE', x: 240, y: 200 })
      const sw2 = createNetDevice('Catalyst-2960-24TT', { id: 'sw2', name: 'SW-ACCESS', x: 480, y: 200 })
      doc.devices = [sw1, sw2]
      doc.links = [
        { id: 'l1', cableType: 'crossover', endA: { deviceId: 'sw1', portId: 'Gi0/1' }, endB: { deviceId: 'sw2', portId: 'Gi0/1' } },
        { id: 'l2', cableType: 'crossover', endA: { deviceId: 'sw1', portId: 'Gi0/2' }, endB: { deviceId: 'sw2', portId: 'Gi0/2' } },
      ]
      doc.checks = [
        { id: 'c1', desc: 'SW-CORE là STP Root Bridge', weight: 50, kind: 'stp_root', deviceId: 'sw1' },
        { id: 'c2', desc: 'SW-CORE có EtherChannel ≥ 2 cổng', weight: 50, kind: 'etherchannel_up', deviceId: 'sw1', params: { minPorts: 2 } },
      ]
      return doc
    },
    solve: doc => {
      const next = structuredClone(doc)
      const sw1 = next.devices.find(d => d.id === 'sw1')!
      sw1.config.stpMode = 'rapid-pvst'
      sw1.config.stpPriorityByVlan = { 1: 4096 }
      sw1.ports.find(p => p.id === 'Gi0/1')!.channelGroup = 1
      sw1.ports.find(p => p.id === 'Gi0/2')!.channelGroup = 1
      return next
    },
  },

  // 5. Router-on-a-Stick
  {
    id: 'net-lab-05-roas',
    order: 5,
    title: 'Mẫu 05: Định tuyến liên VLAN (Router-on-a-Stick)',
    category: 'L2 Switching',
    difficulty: 'Trung bình',
    summary: 'Cấu hình subinterface dot1Q trên Router ISR 2911 để VLAN 10 và VLAN 20 liên lạc với nhau.',
    build: () => {
      const doc = baseLab('net-lab-05-roas', 'Lab 5: Router-on-a-Stick',
        'Cấu hình Gi0/0.10 (192.168.10.1/24) và Gi0/0.20 (192.168.20.1/24) trên R1; Trunk Gi0/1 trên SW1.')
      const r1 = createNetDevice('ISR-2911', { id: 'r1', name: 'R1', x: 340, y: 120 })
      const sw1 = createNetDevice('Catalyst-2960-24TT', { id: 'sw1', name: 'SW1', x: 340, y: 260 })
      const pc1 = createNetDevice('PC-Desktop', { id: 'pc1', name: 'PC-V10', x: 200, y: 400 })
      pc1.ports[0].ip = '192.168.10.10'; pc1.ports[0].mask = '255.255.255.0'; pc1.config.defaultGateway = '192.168.10.1'
      const pc2 = createNetDevice('PC-Desktop', { id: 'pc2', name: 'PC-V20', x: 480, y: 400 })
      pc2.ports[0].ip = '192.168.20.10'; pc2.ports[0].mask = '255.255.255.0'; pc2.config.defaultGateway = '192.168.20.1'
      doc.devices = [r1, sw1, pc1, pc2]
      doc.links = [
        { id: 'l0', cableType: 'straight', endA: { deviceId: 'r1', portId: 'Gi0/0' }, endB: { deviceId: 'sw1', portId: 'Gi0/1' } },
        { id: 'l1', cableType: 'straight', endA: { deviceId: 'sw1', portId: 'Fa0/1' }, endB: { deviceId: 'pc1', portId: 'Fa0' } },
        { id: 'l2', cableType: 'straight', endA: { deviceId: 'sw1', portId: 'Fa0/2' }, endB: { deviceId: 'pc2', portId: 'Fa0' } },
      ]
      doc.checks = [
        { id: 'c1', desc: 'SW1 Gi0/1 là Trunk', weight: 40, kind: 'trunk_port', deviceId: 'sw1', params: { port: 'Gi0/1' } },
        { id: 'c2', desc: 'PC-V10 ping thông PC-V20 qua R1', weight: 60, kind: 'probe_ping', deviceId: 'pc1', params: { ip: '192.168.20.10' } },
      ]
      return doc
    },
    solve: doc => {
      const next = structuredClone(doc)
      const r1 = next.devices.find(d => d.id === 'r1')!
      r1.ports[0].shutdown = false
      r1.ports[0].subInterfaces = [
        { id: 'Gi0/0.10', vlan: 10, ip: '192.168.10.1', mask: '255.255.255.0' },
        { id: 'Gi0/0.20', vlan: 20, ip: '192.168.20.1', mask: '255.255.255.0' },
      ]
      const sw1 = next.devices.find(d => d.id === 'sw1')!
      sw1.config.vlans.push({ id: 10, name: 'V10', state: 'active' }, { id: 20, name: 'V20', state: 'active' })
      sw1.ports.find(p => p.id === 'Gi0/1')!.switchportMode = 'trunk'
      sw1.ports.find(p => p.id === 'Fa0/1')!.accessVlan = 10
      sw1.ports.find(p => p.id === 'Fa0/2')!.accessVlan = 20
      return next
    },
  },

  // 6. DHCP Server & DNS/HTTP
  {
    id: 'net-lab-06-dhcp-dns-http',
    order: 6,
    title: 'Mẫu 06: Máy chủ DHCP, DNS & Cổng Web HTTP Nội bộ',
    category: 'L3 Routing',
    difficulty: 'Cơ bản',
    summary: 'Cấu hình Server cung cấp DHCP, bản ghi DNS portal.dntu.local và bật Web Server HTTP.',
    build: () => {
      const doc = baseLab('net-lab-06-dhcp-dns-http', 'Lab 6: DHCP, DNS & HTTP',
        'Bật DHCP/DNS/HTTP trên SRV1 (10.0.10.10/24). Tạo bản ghi A portal.dntu.local -> 10.0.10.10 để PC1 mở web bằng tên miền.')
      const srv = createNetDevice('Server-1U', { id: 'srv1', name: 'SRV1', x: 240, y: 160 })
      srv.ports[0].ip = '10.0.10.10'; srv.ports[0].mask = '255.255.255.0'
      const sw1 = createNetDevice('Catalyst-2960-24TT', { id: 'sw1', name: 'SW1', x: 360, y: 260 })
      const pc1 = createNetDevice('PC-Desktop', { id: 'pc1', name: 'PC1', x: 480, y: 380 })
      pc1.ports[0].ip = '10.0.10.50'; pc1.ports[0].mask = '255.255.255.0'; pc1.config.dnsServer = '10.0.10.10'
      doc.devices = [srv, sw1, pc1]
      doc.links = [
        { id: 'l1', cableType: 'straight', endA: { deviceId: 'srv1', portId: 'eth0' }, endB: { deviceId: 'sw1', portId: 'Fa0/1' } },
        { id: 'l2', cableType: 'straight', endA: { deviceId: 'pc1', portId: 'Fa0' }, endB: { deviceId: 'sw1', portId: 'Fa0/2' } },
      ]
      doc.checks = [
        { id: 'c1', desc: 'SRV1 bật HTTP', weight: 25, kind: 'service_enabled', deviceId: 'srv1', params: { service: 'http' } },
        { id: 'c2', desc: 'SRV1 bật DHCP', weight: 25, kind: 'service_enabled', deviceId: 'srv1', params: { service: 'dhcp' } },
        { id: 'c3', desc: 'PC1 phân giải DNS portal.dntu.local', weight: 25, kind: 'probe_dns', deviceId: 'pc1', params: { domain: 'portal.dntu.local' } },
        { id: 'c4', desc: 'PC1 truy cập HTTP portal.dntu.local', weight: 25, kind: 'probe_http', deviceId: 'pc1', params: { url: 'portal.dntu.local' } },
      ]
      return doc
    },
    solve: doc => {
      const next = structuredClone(doc)
      const s = next.devices.find(d => d.id === 'srv1')!.config.services!
      s.http.enabled = true
      s.dhcp.enabled = true
      s.dhcp.pools = [{ name: 'LAN', network: '10.0.10.0', mask: '255.255.255.0', defaultRouter: '10.0.10.1', dnsServer: '10.0.10.10', startIp: '10.0.10.100' }]
      s.dns.enabled = true
      s.dns.records = [{ name: 'portal.dntu.local', type: 'A', value: '10.0.10.10' }]
      return next
    },
  },

  // 7. Static & Default Routing
  {
    id: 'net-lab-07-static-route',
    order: 7,
    title: 'Mẫu 07: Định tuyến tĩnh (Static & Floating Default Route)',
    category: 'L3 Routing',
    difficulty: 'Cơ bản',
    summary: 'Cấu hình tuyến tĩnh hai chiều giữa 2 chi nhánh R1 ↔ R2 để PC1 ping tới PC2.',
    build: () => {
      const doc = baseLab('net-lab-07-static-route', 'Lab 7: Định tuyến tĩnh',
        'Cấu hình ip route trên R1 (192.168.2.0/24 via 10.0.0.2) và R2 (192.168.1.0/24 via 10.0.0.1).')
      const r1 = createNetDevice('ISR-1941', { id: 'r1', name: 'R1', x: 220, y: 180 })
      r1.ports[0].ip = '192.168.1.1'; r1.ports[0].mask = '255.255.255.0'; r1.ports[0].shutdown = false
      r1.ports[1].ip = '10.0.0.1'; r1.ports[1].mask = '255.255.255.252'; r1.ports[1].shutdown = false
      const r2 = createNetDevice('ISR-1941', { id: 'r2', name: 'R2', x: 480, y: 180 })
      r2.ports[0].ip = '192.168.2.1'; r2.ports[0].mask = '255.255.255.0'; r2.ports[0].shutdown = false
      r2.ports[1].ip = '10.0.0.2'; r2.ports[1].mask = '255.255.255.252'; r2.ports[1].shutdown = false
      const pc1 = createNetDevice('PC-Desktop', { id: 'pc1', name: 'PC1', x: 220, y: 340 })
      pc1.ports[0].ip = '192.168.1.10'; pc1.ports[0].mask = '255.255.255.0'; pc1.config.defaultGateway = '192.168.1.1'
      const pc2 = createNetDevice('PC-Desktop', { id: 'pc2', name: 'PC2', x: 480, y: 340 })
      pc2.ports[0].ip = '192.168.2.10'; pc2.ports[0].mask = '255.255.255.0'; pc2.config.defaultGateway = '192.168.2.1'
      doc.devices = [r1, r2, pc1, pc2]
      doc.links = [
        { id: 'w1', cableType: 'crossover', endA: { deviceId: 'r1', portId: 'Gi0/1' }, endB: { deviceId: 'r2', portId: 'Gi0/1' } },
        { id: 'l1', cableType: 'crossover', endA: { deviceId: 'r1', portId: 'Gi0/0' }, endB: { deviceId: 'pc1', portId: 'Fa0' } },
        { id: 'l2', cableType: 'crossover', endA: { deviceId: 'r2', portId: 'Gi0/0' }, endB: { deviceId: 'pc2', portId: 'Fa0' } },
      ]
      doc.checks = [
        { id: 'c1', desc: 'PC1 ping thông PC2 qua static route', weight: 100, kind: 'probe_ping', deviceId: 'pc1', params: { ip: '192.168.2.10' } },
      ]
      return doc
    },
    solve: doc => {
      const next = structuredClone(doc)
      next.devices.find(d => d.id === 'r1')!.config.staticRoutes.push({ prefix: '192.168.2.0', mask: '255.255.255.0', nextHop: '10.0.0.2', ad: 1 })
      next.devices.find(d => d.id === 'r2')!.config.staticRoutes.push({ prefix: '192.168.1.0', mask: '255.255.255.0', nextHop: '10.0.0.1', ad: 1 })
      return next
    },
  },

  // 8. OSPF Multi-Area
  {
    id: 'net-lab-08-ospf',
    order: 8,
    title: 'Mẫu 08: Định tuyến động OSPFv2 Đa vùng (Area 0)',
    category: 'L3 Routing',
    difficulty: 'Trung bình',
    summary: 'Thiết lập quan hệ láng giềng OSPF FULL giữa R1 và R2, tự học tuyến mạng LAN.',
    build: () => {
      const doc = baseLab('net-lab-08-ospf', 'Lab 8: OSPFv2',
        'Bật router ospf 1 trên R1 và R2, quảng bá subnet 10.1.12.0/30 và các mạng LAN Area 0.')
      const r1 = createNetDevice('ISR-2911', { id: 'r1', name: 'R1', x: 220, y: 180 })
      r1.ports[0].ip = '172.16.1.1'; r1.ports[0].mask = '255.255.255.0'; r1.ports[0].shutdown = false
      r1.ports[1].ip = '10.1.12.1'; r1.ports[1].mask = '255.255.255.252'; r1.ports[1].shutdown = false
      const r2 = createNetDevice('ISR-2911', { id: 'r2', name: 'R2', x: 480, y: 180 })
      r2.ports[0].ip = '172.16.2.1'; r2.ports[0].mask = '255.255.255.0'; r2.ports[0].shutdown = false
      r2.ports[1].ip = '10.1.12.2'; r2.ports[1].mask = '255.255.255.252'; r2.ports[1].shutdown = false
      const pc1 = createNetDevice('PC-Desktop', { id: 'pc1', name: 'PC1', x: 220, y: 340 })
      pc1.ports[0].ip = '172.16.1.10'; pc1.ports[0].mask = '255.255.255.0'; pc1.config.defaultGateway = '172.16.1.1'
      const pc2 = createNetDevice('PC-Desktop', { id: 'pc2', name: 'PC2', x: 480, y: 340 })
      pc2.ports[0].ip = '172.16.2.10'; pc2.ports[0].mask = '255.255.255.0'; pc2.config.defaultGateway = '172.16.2.1'
      doc.devices = [r1, r2, pc1, pc2]
      doc.links = [
        { id: 'w1', cableType: 'crossover', endA: { deviceId: 'r1', portId: 'Gi0/1' }, endB: { deviceId: 'r2', portId: 'Gi0/1' } },
        { id: 'l1', cableType: 'crossover', endA: { deviceId: 'r1', portId: 'Gi0/0' }, endB: { deviceId: 'pc1', portId: 'Fa0' } },
        { id: 'l2', cableType: 'crossover', endA: { deviceId: 'r2', portId: 'Gi0/0' }, endB: { deviceId: 'pc2', portId: 'Fa0' } },
      ]
      doc.checks = [
        { id: 'c1', desc: 'R1 có láng giềng OSPF FULL', weight: 50, kind: 'ospf_neighbor_full', deviceId: 'r1', params: { min: 1 } },
        { id: 'c2', desc: 'PC1 ping thông PC2 qua OSPF', weight: 50, kind: 'probe_ping', deviceId: 'pc1', params: { ip: '172.16.2.10' } },
      ]
      return doc
    },
    solve: doc => {
      const next = structuredClone(doc)
      next.devices.find(d => d.id === 'r1')!.config.ospf = {
        processId: 1, routerId: '1.1.1.1',
        networks: [{ network: '10.1.12.0', wildcard: '0.0.0.3', area: 0 }, { network: '172.16.1.0', wildcard: '0.0.0.255', area: 0 }],
      }
      next.devices.find(d => d.id === 'r2')!.config.ospf = {
        processId: 1, routerId: '2.2.2.2',
        networks: [{ network: '10.1.12.0', wildcard: '0.0.0.3', area: 0 }, { network: '172.16.2.0', wildcard: '0.0.0.255', area: 0 }],
      }
      return next
    },
  },

  // 9. EIGRP & eBGP
  {
    id: 'net-lab-09-eigrp-bgp',
    order: 9,
    title: 'Mẫu 09: EIGRP nội bộ & Kết nối ISP qua eBGP',
    category: 'L3 Routing',
    difficulty: 'Nâng cao',
    summary: 'Thiết lập phiên eBGP giữa Enterprise AS65001 và ISP AS65100 cùng EIGRP AS100 nội bộ.',
    build: () => {
      const doc = baseLab('net-lab-09-eigrp-bgp', 'Lab 9: EIGRP & eBGP',
        'Thiết lập eBGP giữa R-ENT (AS 65001) và R-ISP (AS 65100) qua 203.0.113.0/30.')
      const ent = createNetDevice('ISR-4331', { id: 'r1', name: 'R-ENT', x: 240, y: 200 })
      ent.ports[0].ip = '203.0.113.1'; ent.ports[0].mask = '255.255.255.252'; ent.ports[0].shutdown = false
      const isp = createNetDevice('ISR-4331', { id: 'isp', name: 'R-ISP', x: 480, y: 200 })
      isp.ports[0].ip = '203.0.113.2'; isp.ports[0].mask = '255.255.255.252'; isp.ports[0].shutdown = false
      doc.devices = [ent, isp]
      doc.links = [{ id: 'w1', cableType: 'crossover', endA: { deviceId: 'r1', portId: 'Gi0/0/0' }, endB: { deviceId: 'isp', portId: 'Gi0/0/0' } }]
      doc.checks = [
        { id: 'c1', desc: 'R-ENT thiết lập BGP Established với ISP', weight: 100, kind: 'bgp_established', deviceId: 'r1', params: { min: 1 } },
      ]
      return doc
    },
    solve: doc => {
      const next = structuredClone(doc)
      next.devices.find(d => d.id === 'r1')!.config.bgp = { localAs: 65001, neighbors: [{ ip: '203.0.113.2', remoteAs: 65100 }], networks: [{ prefix: '198.51.100.0', mask: '255.255.255.0' }] }
      next.devices.find(d => d.id === 'isp')!.config.bgp = { localAs: 65100, neighbors: [{ ip: '203.0.113.1', remoteAs: 65001 }], networks: [{ prefix: '8.8.8.0', mask: '255.255.255.0' }] }
      return next
    },
  },

  // 10. HSRP Redundant Gateway
  {
    id: 'net-lab-10-hsrp',
    order: 10,
    title: 'Mẫu 10: Dự phòng cổng mặc định HSRP (Active / Standby)',
    category: 'L3 Routing',
    difficulty: 'Trung bình',
    summary: 'Cấu hình cặp Router R1/R2 chia sẻ VIP 192.168.10.254 bằng HSRP Group 10.',
    build: () => {
      const doc = baseLab('net-lab-10-hsrp', 'Lab 10: HSRP High Availability',
        'Cấu hình standby 10 ip 192.168.10.254 trên R1 (priority 120 preempt) và R2 (priority 100).')
      const r1 = createNetDevice('ISR-2911', { id: 'r1', name: 'R1-ACT', x: 220, y: 150 })
      r1.ports[0].ip = '192.168.10.2'; r1.ports[0].mask = '255.255.255.0'; r1.ports[0].shutdown = false
      const r2 = createNetDevice('ISR-2911', { id: 'r2', name: 'R2-SBY', x: 460, y: 150 })
      r2.ports[0].ip = '192.168.10.3'; r2.ports[0].mask = '255.255.255.0'; r2.ports[0].shutdown = false
      const sw = createNetDevice('Catalyst-2960-24TT', { id: 'sw1', name: 'SW1', x: 340, y: 300 })
      doc.devices = [r1, r2, sw]
      doc.links = [
        { id: 'l1', cableType: 'straight', endA: { deviceId: 'r1', portId: 'Gi0/0' }, endB: { deviceId: 'sw1', portId: 'Gi0/1' } },
        { id: 'l2', cableType: 'straight', endA: { deviceId: 'r2', portId: 'Gi0/0' }, endB: { deviceId: 'sw1', portId: 'Gi0/2' } },
      ]
      doc.checks = [
        { id: 'c1', desc: 'R1-ACT ở trạng thái HSRP Active', weight: 100, kind: 'hsrp_active', deviceId: 'r1' },
      ]
      return doc
    },
    solve: doc => {
      const next = structuredClone(doc)
      next.devices.find(d => d.id === 'r1')!.ports[0].standbyGroup = { id: 10, vip: '192.168.10.254', priority: 120, preempt: true }
      next.devices.find(d => d.id === 'r2')!.ports[0].standbyGroup = { id: 10, vip: '192.168.10.254', priority: 100, preempt: true }
      return next
    },
  },

  // 11. NAT / PAT Overload
  {
    id: 'net-lab-11-nat-pat',
    order: 11,
    title: 'Mẫu 11: Biên mạng Internet với NAT Static & PAT Overload',
    category: 'L3 Routing',
    difficulty: 'Trung bình',
    summary: 'Cấu hình PAT Overload cho LAN 192.168.1.0/24 đi qua cổng outside Gi0/1 của Router biên.',
    build: () => {
      const doc = baseLab('net-lab-11-nat-pat', 'Lab 11: NAT/PAT Overload',
        'Đánh dấu Gi0/0 inside, Gi0/1 outside và cấu hình PAT overload trên R-NAT.')
      const r1 = createNetDevice('ISR-2911', { id: 'r1', name: 'R-NAT', x: 320, y: 200 })
      r1.ports[0].ip = '192.168.1.1'; r1.ports[0].mask = '255.255.255.0'; r1.ports[0].shutdown = false
      r1.ports[1].ip = '203.0.113.10'; r1.ports[1].mask = '255.255.255.252'; r1.ports[1].shutdown = false
      const isp = createNetDevice('ISR-1941', { id: 'isp', name: 'ISP', x: 540, y: 200 })
      isp.ports[0].ip = '203.0.113.9'; isp.ports[0].mask = '255.255.255.252'; isp.ports[0].shutdown = false
      doc.devices = [r1, isp]
      doc.links = [{ id: 'w1', cableType: 'crossover', endA: { deviceId: 'r1', portId: 'Gi0/1' }, endB: { deviceId: 'isp', portId: 'Gi0/0' } }]
      doc.checks = [
        { id: 'c1', desc: 'R-NAT đã cấu hình NAT/PAT', weight: 100, kind: 'nat_configured', deviceId: 'r1' },
      ]
      return doc
    },
    solve: doc => {
      const next = structuredClone(doc)
      const r1 = next.devices.find(d => d.id === 'r1')!
      r1.ports[0].natRole = 'inside'
      r1.ports[1].natRole = 'outside'
      r1.config.nat = { statics: [], overload: { acl: 'NAT_LAN', outPort: 'Gi0/1' } }
      return next
    },
  },

  // 12. Extended ACL Security (Negative Probe)
  {
    id: 'net-lab-12-acl-security',
    order: 12,
    title: 'Mẫu 12: Bảo mật phân vùng với Extended ACL',
    category: 'Security & Wireless',
    difficulty: 'Trung bình',
    summary: 'Cấu hình ACL trên R1 chặn PC-Guest (192.168.99.10) ping vào Server Tài chính (10.0.50.10).',
    build: () => {
      const doc = baseLab('net-lab-12-acl-security', 'Lab 12: Extended ACL',
        'Tạo Extended ACL BLOCK_GUEST trên R1 chặn ICMP từ 192.168.99.10 tới 10.0.50.10 và áp lên Gi0/1 out.')
      const r1 = createNetDevice('ISR-2911', { id: 'r1', name: 'R1', x: 340, y: 180 })
      r1.ports[0].ip = '192.168.99.1'; r1.ports[0].mask = '255.255.255.0'; r1.ports[0].shutdown = false
      r1.ports[1].ip = '10.0.50.1'; r1.ports[1].mask = '255.255.255.0'; r1.ports[1].shutdown = false
      const guest = createNetDevice('PC-Desktop', { id: 'guest', name: 'PC-GUEST', x: 180, y: 340 })
      guest.ports[0].ip = '192.168.99.10'; guest.ports[0].mask = '255.255.255.0'; guest.config.defaultGateway = '192.168.99.1'
      const srv = createNetDevice('Server-1U', { id: 'srv1', name: 'SRV-FIN', x: 500, y: 340 })
      srv.ports[0].ip = '10.0.50.10'; srv.ports[0].mask = '255.255.255.0'; srv.config.defaultGateway = '10.0.50.1'
      doc.devices = [r1, guest, srv]
      doc.links = [
        { id: 'l1', cableType: 'crossover', endA: { deviceId: 'r1', portId: 'Gi0/0' }, endB: { deviceId: 'guest', portId: 'Fa0' } },
        { id: 'l2', cableType: 'crossover', endA: { deviceId: 'r1', portId: 'Gi0/1' }, endB: { deviceId: 'srv1', portId: 'eth0' } },
      ]
      doc.checks = [
        { id: 'c1', desc: 'R1 có ACL bảo mật', weight: 40, kind: 'acl_configured', deviceId: 'r1' },
        { id: 'c2', desc: 'Kiểm thử âm tính: PC-GUEST bị chặn ping SRV-FIN', weight: 60, kind: 'probe_ping_blocked', deviceId: 'guest', params: { ip: '10.0.50.10' } },
      ]
      return doc
    },
    solve: doc => {
      const next = structuredClone(doc)
      const r1 = next.devices.find(d => d.id === 'r1')!
      r1.config.acls.push({
        name: 'BLOCK_GUEST',
        type: 'extended',
        rules: [
          { seq: 10, action: 'deny', protocol: 'icmp', src: 'host 192.168.99.10', dst: 'host 10.0.50.10' },
          { seq: 20, action: 'permit', protocol: 'ip', src: 'any', dst: 'any' },
        ],
      })
      r1.ports[1].aclOut = 'BLOCK_GUEST'
      return next
    },
  },

  // 13. ASA 5506-X 3 vùng
  {
    id: 'net-lab-13-asa-dmz',
    order: 13,
    title: 'Mẫu 13: Tường lửa Cisco ASA 5506-X (Inside / Outside / DMZ)',
    category: 'Security & Wireless',
    difficulty: 'Nâng cao',
    summary: 'Cấu hình ASA 5506-X kết nối vùng Inside (LAN) tới máy chủ Web đặt trong vùng DMZ.',
    build: () => {
      const doc = baseLab('net-lab-13-asa-dmz', 'Lab 13: ASA 5506-X DMZ',
        'Đặt IP cho Gi1/2 (inside 192.168.10.1/24) và Gi1/3 (dmz 172.16.10.1/24), mở dịch vụ HTTP trên SRV-DMZ.')
      const asa = createNetDevice('ASA-5506-X', { id: 'asa1', name: 'ASA-EDGE', x: 340, y: 180 })
      const pc = createNetDevice('PC-Desktop', { id: 'pc1', name: 'PC-IN', x: 180, y: 340 })
      pc.ports[0].ip = '192.168.10.10'; pc.ports[0].mask = '255.255.255.0'; pc.config.defaultGateway = '192.168.10.1'
      const dmz = createNetDevice('Server-1U', { id: 'srv1', name: 'SRV-DMZ', x: 500, y: 340 })
      dmz.ports[0].ip = '172.16.10.10'; dmz.ports[0].mask = '255.255.255.0'; dmz.config.defaultGateway = '172.16.10.1'
      doc.devices = [asa, pc, dmz]
      doc.links = [
        { id: 'l1', cableType: 'crossover', endA: { deviceId: 'asa1', portId: 'Gi1/2' }, endB: { deviceId: 'pc1', portId: 'Fa0' } },
        { id: 'l2', cableType: 'crossover', endA: { deviceId: 'asa1', portId: 'Gi1/3' }, endB: { deviceId: 'srv1', portId: 'eth0' } },
      ]
      doc.checks = [
        { id: 'c1', desc: 'PC-IN truy cập Web HTTP trên SRV-DMZ', weight: 100, kind: 'probe_http', deviceId: 'pc1', params: { ip: '172.16.10.10' } },
      ]
      return doc
    },
    solve: doc => {
      const next = structuredClone(doc)
      const asa = next.devices.find(d => d.id === 'asa1')!
      asa.ports.find(p => p.id === 'Gi1/2')!.ip = '192.168.10.1'
      asa.ports.find(p => p.id === 'Gi1/2')!.mask = '255.255.255.0'
      asa.ports.find(p => p.id === 'Gi1/2')!.shutdown = false
      asa.ports.find(p => p.id === 'Gi1/3')!.ip = '172.16.10.1'
      asa.ports.find(p => p.id === 'Gi1/3')!.mask = '255.255.255.0'
      asa.ports.find(p => p.id === 'Gi1/3')!.shutdown = false
      next.devices.find(d => d.id === 'srv1')!.config.services!.http.enabled = true
      return next
    },
  },

  // 14. Wireless WLC + AP PoE + AAA RADIUS
  {
    id: 'net-lab-14-wlc-radius',
    order: 14,
    title: 'Mẫu 14: Mạng không dây Doanh nghiệp (WLC + AP PoE + RADIUS)',
    category: 'Security & Wireless',
    difficulty: 'Nâng cao',
    summary: 'Cấp nguồn PoE cho AP từ Catalyst 3560, cấu hình AAA RADIUS Server xác thực tài khoản sinh viên.',
    build: () => {
      const doc = baseLab('net-lab-14-wlc-radius', 'Lab 14: WLC + PoE AP + RADIUS',
        'Đảm bảo Catalyst 3560 cấp nguồn PoE cho LAP-01 và bật dịch vụ AAA trên SRV-AAA.')
      const sw = createNetDevice('Catalyst-3560-24PS', { id: 'sw1', name: 'SW-POE', x: 340, y: 200 })
      const ap = createNetDevice('LAP-1142N', { id: 'ap1', name: 'LAP-01', x: 200, y: 340 })
      const aaa = createNetDevice('Server-1U', { id: 'srv1', name: 'SRV-AAA', x: 480, y: 340 })
      aaa.ports[0].ip = '192.168.1.50'; aaa.ports[0].mask = '255.255.255.0'
      doc.devices = [sw, ap, aaa]
      doc.links = [
        { id: 'l1', cableType: 'straight', endA: { deviceId: 'sw1', portId: 'Fa0/1' }, endB: { deviceId: 'ap1', portId: 'Gi0' } },
        { id: 'l2', cableType: 'straight', endA: { deviceId: 'sw1', portId: 'Fa0/2' }, endB: { deviceId: 'srv1', portId: 'eth0' } },
      ]
      doc.checks = [
        { id: 'c1', desc: 'LAP-01 nhận nguồn PoE & up', weight: 50, kind: 'port_up', deviceId: 'ap1', params: { port: 'Gi0' } },
        { id: 'c2', desc: 'SRV-AAA bật dịch vụ RADIUS', weight: 50, kind: 'service_enabled', deviceId: 'srv1', params: { service: 'aaa' } },
      ]
      return doc
    },
    solve: doc => {
      const next = structuredClone(doc)
      const aaa = next.devices.find(d => d.id === 'srv1')!.config.services!.aaa
      aaa.enabled = true
      aaa.users = [{ username: 'sv001', password: 'dntu' }]
      return next
    },
  },

  // 15. Capstone 3D Data Center & Office
  {
    id: 'net-lab-15-dc-capstone',
    order: 15,
    title: 'Mẫu 15: Hạ tầng tổng hợp Data Center & Văn phòng 3D',
    category: 'Kiến trúc 3D',
    difficulty: 'Nâng cao',
    summary: 'Lắp đặt tủ Rack 42U với Server 2U (RAID 1, 10G, HTTP/DNS/DHCP), Switch L3 3650, Router 4331 và kết nối PC.',
    build: () => {
      const doc = baseLab('net-lab-15-dc-capstone', 'Lab 15: Đồ án Data Center 3D',
        'Hoàn thiện kết nối giữa SRV-DC (HTTP/DNS/DHCP + RAID 1) → SW-L3 → R-CORE → PC1 truy cập được http://dc.dntu.local.')
      const pdu = createNetDevice('Rack-PDU-16A', { id: 'pdu1', name: 'PDU-A1', x: 140, y: 80, rackPlacement: { rackId: 'rack-1', uStart: 40, uHeight: 1, face: 'rear' } })
      const srv = createNetDevice('Server-2U', { id: 'srv1', name: 'SRV-DC', x: 140, y: 200, rackPlacement: { rackId: 'rack-1', uStart: 10, uHeight: 2, face: 'front' } })
      srv.ports[0].ip = '10.10.0.10'; srv.ports[0].mask = '255.255.255.0'; srv.config.defaultGateway = '10.10.0.1'
      const sw = createNetDevice('Catalyst-3650-24PD', { id: 'sw1', name: 'SW-CORE', x: 360, y: 200, rackPlacement: { rackId: 'rack-1', uStart: 24, uHeight: 1, face: 'front' } })
      const r1 = createNetDevice('ISR-4331', { id: 'r1', name: 'R-EDGE', x: 360, y: 80, rackPlacement: { rackId: 'rack-1', uStart: 30, uHeight: 1, face: 'front' } })
      const pc = createNetDevice('PC-Desktop', { id: 'pc1', name: 'PC-OPS', x: 560, y: 260, pos3d: [0.2, 0.78, 2.6] })
      pc.ports[0].ip = '10.10.0.101'; pc.ports[0].mask = '255.255.255.0'; pc.config.defaultGateway = '10.10.0.1'; pc.config.dnsServer = '10.10.0.10'
      doc.devices = [pdu, srv, sw, r1, pc]
      doc.links = [
        { id: 'ac1', cableType: 'power-ac', endA: { deviceId: 'pdu1', portId: 'AC1' }, endB: { deviceId: 'srv1', portId: 'PSU1' } },
        { id: 'ac2', cableType: 'power-ac', endA: { deviceId: 'pdu1', portId: 'AC2' }, endB: { deviceId: 'srv1', portId: 'PSU2' } },
        { id: 'l1', cableType: 'straight', endA: { deviceId: 'srv1', portId: 'eth0' }, endB: { deviceId: 'sw1', portId: 'Gi1/0/1' } },
        { id: 'l2', cableType: 'straight', endA: { deviceId: 'r1', portId: 'Gi0/0/0' }, endB: { deviceId: 'sw1', portId: 'Gi1/0/24' } },
        { id: 'l3', cableType: 'straight', endA: { deviceId: 'pc1', portId: 'Fa0' }, endB: { deviceId: 'sw1', portId: 'Gi1/0/2' } },
      ]
      doc.checks = [
        { id: 'c1', desc: 'SRV-DC đã gắn tủ Rack 42U', weight: 15, kind: 'rack_mounted', deviceId: 'srv1' },
        { id: 'c2', desc: 'SRV-DC đạt POST PASS', weight: 20, kind: 'hardware_post', deviceId: 'srv1' },
        { id: 'c3', desc: 'SRV-DC có mảng RAID 1', weight: 15, kind: 'hardware_raid', deviceId: 'srv1', params: { level: 'RAID1' } },
        { id: 'c4', desc: 'R-EDGE Gi0/0/0 up', weight: 15, kind: 'port_up', deviceId: 'r1', params: { port: 'Gi0/0/0' } },
        { id: 'c5', desc: 'PC-OPS phân giải dc.dntu.local', weight: 15, kind: 'probe_dns', deviceId: 'pc1', params: { domain: 'dc.dntu.local' } },
        { id: 'c6', desc: 'PC-OPS mở Web HTTP dc.dntu.local', weight: 20, kind: 'probe_http', deviceId: 'pc1', params: { url: 'dc.dntu.local' } },
      ]
      return doc
    },
    solve: doc => {
      const next = structuredClone(doc)
      const r1 = next.devices.find(d => d.id === 'r1')!
      r1.ports[0].ip = '10.10.0.1'; r1.ports[0].mask = '255.255.255.0'; r1.ports[0].shutdown = false
      const svc = next.devices.find(d => d.id === 'srv1')!.config.services!
      svc.http.enabled = true
      svc.dns.enabled = true
      svc.dns.records = [{ name: 'dc.dntu.local', type: 'A', value: '10.10.0.10' }]
      svc.dhcp.enabled = true
      svc.dhcp.pools = [{ name: 'DC', network: '10.10.0.0', mask: '255.255.255.0', defaultRouter: '10.10.0.1', dnsServer: '10.10.0.10' }]
      return next
    },
  },
]
