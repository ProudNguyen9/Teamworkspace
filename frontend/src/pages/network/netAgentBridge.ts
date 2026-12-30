// Cầu nối AI Agent ("Cú Trí Tuệ") cho Phòng Lab Mạng & Lắp ráp Server 2D/3D (bề mặt `net-lab`).
// Thực thi 8 công cụ net_* qua đúng đường xử lý của NetLabPage (commitDoc, hardwareEngine, iosCliParser,
// netEngineCore, netGrader) kèm điểm khôi phục hoàn tác an toàn.
// Hỗ trợ ĐA KIẾN TRÚC doanh nghiệp: Multi-VLAN/Trunk/R-o-a-S, Switch L3 SVI, OSPF/EIGRP/RIP/BGP + Serial,
// HSRP/Rapid-PVST+/LACP, ASA Firewall/DMZ/NAT/ACL, Enterprise Wi-Fi (WLC+AP+RADIUS), Barebone Server RAID.
import type { AiClientToolCall, AiClientToolResult } from '../../features/assistant/assistant.types'
import { registerSurface, type SurfaceRuntime } from '../../features/assistant/agent/registry'
import { hideCursor, moveCursorTo, rippleAt, setCursorHolding, setCursorLabel, setCursorTether, showCursor } from '../../features/assistant/agent/cursor'
import { prefersReducedMotion, sleep } from '../../features/assistant/agent/dom'
import { applyCiscoModuleMutation, evaluateRaidArray, evaluateServerPost, syncServerHardware } from './engine/hardwareEngine'
import { cliPrompt, createCliSession, executeIosCommand, generateRunningConfig, normalizeIfName } from './engine/iosCliParser'
import { autoPickCableType } from './engine/l1LinkEngine'
import { CABLE_CATALOG, CISCO_MODULES, DEVICE_CATALOG, SERVER_CPU_CATALOG, SERVER_DRIVE_CATALOG, SERVER_PCIE_CATALOG, SERVER_PSU_CATALOG, SERVER_RAM_CATALOG, createNetDevice, defaultServerServices, emptyNetDoc } from './model/deviceCatalog'
import { NET_LABS } from './labs/netLabsCatalog'
import type { CiscoModuleId, CpuPartId, DrivePartId, GradeReport, LogicalZone, NetDevice, NetDoc, NetRuntimeSnapshot, PciePartId, PsuPartId, RaidLevel, RamPartId, WirelessRadioConfig, WlcConfig } from './model/netTypes'

export interface NetRestorePoint {
  doc: NetDoc
  at: number
}

export interface NetLabHandles {
  projectName: string
  doc: () => NetDoc
  commitDoc: (next: NetDoc) => void
  restore: (snap: NetRestorePoint) => void
  undo: () => boolean
  redo: () => boolean
  save: () => Promise<'ok' | 'conflict' | 'error'>
  loadLab: (labId: string) => boolean
  runGrade: () => GradeReport | null
  runDiagnostics?: () => unknown
  setViewport: (v: 'logical' | 'physical' | 'dc3d' | 'split') => void
  set3dCameraPreset?: (preset: 'overview' | 'rack' | 'office') => void
  setSimMode: (m: 'realtime' | 'simulation') => void
  playSimulation?: (opts?: { fromIndex?: number; speed?: number }) => void
  pauseSimulation?: () => void
  fastForward: (deltaMs: number) => void
  sendProbe: (srcId: string, target: string, protocol: 'ICMP' | 'DNS' | 'HTTP' | 'SSH') => { success: boolean; summary: string; resolvedIp?: string; dropReason?: string }
  openInspector: (id: string | null) => void
  selectDevice: (id: string | null) => void
  snapshot: () => NetRuntimeSnapshot
}

const MODEL_ALIASES: Record<string, string> = {
  'ap-lightweight': 'LAP-1142N',
  'ap': 'LAP-1142N',
  'lap': 'LAP-1142N',
  'lightweight-ap': 'LAP-1142N',
  'access-point': 'LAP-1142N',
  'lap1142n': 'LAP-1142N',
  '1941': 'ISR-1941',
  'isr1941': 'ISR-1941',
  '2911': 'ISR-2911',
  'isr2911': 'ISR-2911',
  'router': 'ISR-2911',
  '4331': 'ISR-4331',
  'isr4331': 'ISR-4331',
  '2960': 'Catalyst-2960-24TT',
  'switch': 'Catalyst-2960-24TT',
  'sw-l2': 'Catalyst-2960-24TT',
  'catalyst-2960': 'Catalyst-2960-24TT',
  '3560': 'Catalyst-3560-24PS',
  'sw-l3': 'Catalyst-3560-24PS',
  'poe-switch': 'Catalyst-3560-24PS',
  'catalyst-3560': 'Catalyst-3560-24PS',
  '3650': 'Catalyst-3650-24PD',
  'catalyst-3650': 'Catalyst-3650-24PD',
  'asa': 'ASA-5506-X',
  'firewall': 'ASA-5506-X',
  'asa5506': 'ASA-5506-X',
  'asa-5506': 'ASA-5506-X',
  'wlc': 'WLC-2504',
  'wlc2504': 'WLC-2504',
  'wrt': 'WRT300N',
  'wrt300': 'WRT300N',
  'wifi-router': 'WRT300N',
  'wireless-router': 'WRT300N',
  'server': 'Server-2U',
  'server2u': 'Server-2U',
  'srv-2u': 'Server-2U',
  'server1u': 'Server-1U',
  'srv-1u': 'Server-1U',
  'servertower': 'Server-Tower',
  'tower': 'Server-Tower',
  'pc': 'PC-Desktop',
  'desktop': 'PC-Desktop',
  'workstation': 'PC-Desktop',
  'laptop': 'Laptop',
  'notebook': 'Laptop',
  'phone': 'IP-Phone-7960',
  'ip-phone': 'IP-Phone-7960',
  'printer': 'Net-Printer',
  'isp': 'ISP-Cloud',
  'cloud': 'ISP-Cloud',
  'modem': 'Cable-Modem',
  'patch': 'Patch-Panel-24P',
  'patch-panel': 'Patch-Panel-24P',
  'pdu': 'Rack-PDU-16A',
  'rack-pdu': 'Rack-PDU-16A',
}

export function resolveModelId(raw: string): string {
  const trimmed = raw.trim()
  const exact = DEVICE_CATALOG.find(d => d.modelId.toLowerCase() === trimmed.toLowerCase())
  if (exact) return exact.modelId
  const alias = MODEL_ALIASES[trimmed.toLowerCase().replace(/\s+/g, '-')]
  if (alias) return alias
  const compact = MODEL_ALIASES[trimmed.toLowerCase().replace(/[\s_-]+/g, '')]
  if (compact) return compact
  return trimmed
}

export function findDevice(doc: NetDoc, ref: string): NetDevice | undefined {
  const q = ref.trim()
  if (!q) return undefined
  const ql = q.toLowerCase()
  return (
    doc.devices.find(x => x.id === q)
    ?? doc.devices.find(x => x.id.toLowerCase() === ql)
    ?? doc.devices.find(x => x.name.toLowerCase() === ql)
    ?? doc.devices.find(x => (x.config.hostname || '').toLowerCase() === ql)
  )
}

function tierOfCategory(cat: NetDevice['category']): number {
  switch (cat) {
    case 'cloud-isp':
    case 'modem':
      return 0
    case 'router':
    case 'firewall-asa':
    case 'wireless-router':
      return 1
    case 'switch-l3':
    case 'wlc':
    case 'patch-panel':
      return 2
    case 'switch-l2':
    case 'access-point':
      return 3
    case 'pdu':
      return -1
    default:
      return 4
  }
}

export function computeAutoLayout(doc: NetDoc) {
  const pduDevs = doc.devices.filter(d => d.category === 'pdu')
  pduDevs.forEach((d, i) => {
    d.x = 95
    d.y = 85 + i * 90
  })

  const tiers = new Map<number, NetDevice[]>()
  for (const d of doc.devices) {
    if (d.category === 'pdu') continue
    const t = tierOfCategory(d.category)
    const list = tiers.get(t) ?? []
    list.push(d)
    tiers.set(t, list)
  }

  const activeTiers = Array.from(tiers.keys()).sort((a, b) => a - b)
  if (activeTiers.length === 0) return

  const minY = activeTiers.length === 1 ? 270 : 88
  const maxY = activeTiers.length === 1 ? 270 : 472
  const stepY = activeTiers.length === 1 ? 0 : Math.max(105, Math.min(135, (maxY - minY) / (activeTiers.length - 1)))

  activeTiers.forEach((t, rowIdx) => {
    const row = tiers.get(t)!
    const count = row.length
    const usableW = Math.min(820, Math.max(260, (count - 1) * 165))
    const startX = 500 - usableW / 2
    const stepX = count === 1 ? 0 : usableW / (count - 1)
    const y = Math.round(minY + rowIdx * stepY)
    row.forEach((d, colIdx) => {
      d.x = Math.round(count === 1 ? 500 : startX + colIdx * stepX)
      d.y = Math.min(500, Math.max(60, y))
    })
  })
}

function nudgeForFreeSlot(devices: NetDevice[], rawX: number, rawY: number): { x: number; y: number } {
  const clamp = (x: number, y: number) => ({ x: Math.max(70, Math.min(930, Math.round(x))), y: Math.max(65, Math.min(495, Math.round(y))) })
  const base = clamp(rawX, rawY)
  const overlaps = (x: number, y: number) => devices.some(d => Math.hypot(d.x - x, d.y - y) < 62)
  if (!overlaps(base.x, base.y)) return base
  for (let r = 1; r <= 6; r++) {
    for (let dx = -r; dx <= r; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const cand = clamp(base.x + dx * 135, base.y + dy * 115)
        if (!overlaps(cand.x, cand.y)) return cand
      }
    }
  }
  return base
}

const ZONE_PALETTE = ['#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#ef4444', '#06b6d4']

function svgPtToViewport(x: number, y: number): { x: number; y: number } | null {
  if (typeof document === 'undefined') return null
  const svg = document.querySelector('[data-net-canvas] svg') as SVGSVGElement | null
  if (!svg) return null
  // Dùng getScreenCTM() để tọa độ cursor + dây kéo KHỚP 100% thiết bị ở mọi tỉ lệ màn hình, split view, zoom & pan
  if (typeof svg.createSVGPoint === 'function' && typeof svg.getScreenCTM === 'function') {
    const ctm = svg.getScreenCTM()
    if (ctm) {
      const pt = svg.createSVGPoint()
      pt.x = x
      pt.y = y
      const screenPt = pt.matrixTransform(ctm)
      return { x: Math.round(screenPt.x), y: Math.round(screenPt.y) }
    }
  }
  const r = svg.getBoundingClientRect()
  if (r.width <= 0 || r.height <= 0) return null
  return { x: Math.round(r.left + (x / 1000) * r.width), y: Math.round(r.top + (y / 560) * r.height) }
}

let lastRestore: NetRestorePoint | null = null
export function getNetRestorePoint() { return lastRestore }

function ok(call: AiClientToolCall, data: unknown): AiClientToolResult {
  const txt = typeof data === 'string' ? data : JSON.stringify(data)
  return { callId: call.callId, name: call.name, success: true, output: txt.length <= 7600 ? txt : JSON.stringify({ truncated: true, preview: txt.slice(0, 7200) }) }
}

function fail(call: AiClientToolCall, message: string): AiClientToolResult {
  return { callId: call.callId, name: call.name, success: false, output: message }
}

export function registerNetAgentSurface(getHandles: () => NetLabHandles | null): () => void {
  const surface = {
    name: 'net-lab',
    toolPrefix: 'net_',
    describe: () => {
      const h = getHandles()
      if (!h) return 'Không gian Hạ tầng Mạng & Server chưa sẵn sàng.'
      const d = h.doc()
      return `Dự án Hạ tầng Mạng & Server "${h.projectName}" đang mở (${d.devices.length} thiết bị, ${d.links.length} dây nối, ${d.zones.length} vùng logic, t=${Math.round(d.simClockMs / 1000)}s). Hãy dùng bộ công cụ net_* (net_read, net_catalog, net_hardware, net_topology, net_cli, net_desktop, net_physical3d, net_sim).`
    },
    onRunStart: () => {
      const h = getHandles()
      if (h) lastRestore = { doc: structuredClone(h.doc()), at: Date.now() }
    },
    execute: async (call: AiClientToolCall, runtime: SurfaceRuntime): Promise<AiClientToolResult> => {
      const h = getHandles()
      if (!h) return fail(call, 'Phòng Lab Mạng chưa mở.')
      const args: Record<string, unknown> = call.arguments ?? {}
      const reason = typeof args.reason === 'string' ? args.reason : call.name
      if (call.name === 'net_sim' && String(args.action ?? '') === 'hide_cursor') {
        hideCursor()
        return ok(call, { hidden: true })
      }
      showCursor(reason)
      setCursorLabel(reason)
      runtime.log(reason)

      if (call.name === 'net_read') {
        const d = h.doc()
        const snap = h.snapshot()
        const secs = Array.isArray(args.sections) ? (args.sections as string[]) : ['overview']
        const devFilter = typeof args.deviceId === 'string' ? args.deviceId : null
        const out: Record<string, unknown> = {}
        const matched = devFilter ? findDevice(d, devFilter) : null
        const devs = devFilter ? (matched ? [matched] : []) : d.devices
        if (secs.includes('overview')) {
          out.overview = {
            title: d.title,
            labId: d.labId,
            simClockSec: Math.round(d.simClockMs / 1000),
            zones: d.zones,
            devices: d.devices.map(x => ({
              id: x.id,
              name: x.name,
              hostname: x.config.hostname,
              modelId: x.modelId,
              category: x.category,
              x: x.x,
              y: x.y,
              powerOn: x.powerOn,
              bootState: snap.devices[x.id]?.bootState ?? x.bootState,
              rack: x.rackPlacement,
              dhcpClient: x.config.dhcpClientOnPort ?? undefined,
              ip: x.ports.find(p => p.ip)?.ip ?? snap.devices[x.id]?.dhcpLease?.ip ?? undefined,
              services: x.config.services ? {
                http: x.config.services.http.enabled,
                dhcp: x.config.services.dhcp.enabled,
                dns: x.config.services.dns.enabled,
                aaa: x.config.services.aaa.enabled,
              } : undefined,
              wireless: x.config.wireless?.enabled ? { ssid: x.config.wireless.ssid, security: x.config.wireless.security } : undefined,
              wlc: x.config.wlc ? { managementIp: x.config.wlc.managementIp, wlans: x.config.wlc.wlans.length } : undefined,
            })),
            links: d.links.map(l => ({ id: l.id, cable: l.cableType, a: `${l.endA.deviceId}:${l.endA.portId}`, b: `${l.endB.deviceId}:${l.endB.portId}`, dceEnd: l.dceEnd, up: snap.linkStates[l.id]?.up, reason: snap.linkStates[l.id]?.reason })),
          }
        }
        if (secs.includes('hardware_bom')) {
          out.hardware_bom = devs.filter(x => x.serverBom).map(x => ({ id: x.id, name: x.name, post: evaluateServerPost(x, d.links), bom: x.serverBom }))
        }
        if (secs.includes('ports_links')) {
          out.ports_links = devs.map(x => ({
            id: x.id,
            name: x.name,
            ports: x.ports.filter(p => p.media !== 'console').map(p => ({
              id: p.id, ip: p.ip, mask: p.mask, vlan: p.accessVlan, mode: p.switchportMode,
              nameif: p.nameif, sec: p.securityLevel, aclIn: p.aclIn, aclOut: p.aclOut,
              nat: p.natRole, clock: p.clockRate, status: snap.devices[x.id]?.portStates[p.id]?.status,
              sub: p.subInterfaces?.map(s => ({ id: s.id, vlan: s.vlan, ip: s.ip })),
            })),
          }))
        }
        if (secs.includes('running_config')) {
          out.running_config = Object.fromEntries(devs.map(x => [x.id, generateRunningConfig(x)]))
        }
        if (secs.includes('routing_mac_vlan')) {
          out.routing_mac_vlan = devs.map(x => ({ id: x.id, name: x.name, routes: snap.devices[x.id]?.routingTable, vlans: x.config.vlans, svis: x.config.svis, acls: x.config.acls, nat: x.config.nat, macCount: snap.devices[x.id]?.macTable.length }))
        }
        if (secs.includes('protocol_neighbors')) {
          out.protocol_neighbors = devs.map(x => ({ id: x.id, name: x.name, ospf: snap.devices[x.id]?.ospfNeighbors, eigrp: snap.devices[x.id]?.eigrpNeighbors, bgp: snap.devices[x.id]?.bgpNeighbors, hsrp: snap.devices[x.id]?.hsrpStates, stp: snap.devices[x.id]?.stpRoles }))
        }
        if (secs.includes('pdu_events')) {
          out.pdu_events = snap.eventList.slice(-15).map(e => ({ proto: e.protocol, at: e.atDeviceId, next: e.nextDeviceId, label: e.typeLabel, dropped: e.dropped, dropReason: e.dropReason }))
        }
        if (secs.includes('dc3d')) {
          out.dc3d = { roomW: d.dc3d.roomW, roomD: d.dc3d.roomD, roomH: d.dc3d.roomH, objects: d.dc3d.objects }
        }
        if (secs.includes('diagnostics')) {
          out.diagnostics = h.runDiagnostics?.() ?? null
        }
        if (secs.includes('grade')) out.grade = h.runGrade()
        return ok(call, out)
      }

      if (call.name === 'net_catalog') {
        const kind = String(args.kind ?? 'devices')
        if (kind === 'modules') return ok(call, Object.values(CISCO_MODULES).map(m => ({ id: m.id, name: m.name, desc: m.desc })))
        if (kind === 'server_parts') return ok(call, { cpus: SERVER_CPU_CATALOG, rams: SERVER_RAM_CATALOG, drives: SERVER_DRIVE_CATALOG, pcie: SERVER_PCIE_CATALOG, psus: SERVER_PSU_CATALOG })
        if (kind === 'cables') return ok(call, CABLE_CATALOG)
        if (kind === 'labs') return ok(call, NET_LABS.map(l => ({ id: l.id, title: l.title, category: l.category, difficulty: l.difficulty, summary: l.summary })))
        return ok(call, DEVICE_CATALOG.map(d => ({ modelId: d.modelId, name: d.name, group: d.group, uHeight: d.uHeight, slots: d.slots.map(s => s.slotId) })))
      }

      if (call.name === 'net_hardware') {
        const did = String(args.deviceId ?? '')
        const ops = Array.isArray(args.ops) ? args.ops as Record<string, unknown>[] : []
        const next = structuredClone(h.doc())
        const target = findDevice(next, did)
        const idx = target ? next.devices.findIndex(x => x.id === target.id) : -1
        if (idx < 0) return fail(call, `Không tìm thấy thiết bị ${did}.`)
        h.openInspector(null)
        h.setViewport('physical')
        h.selectDevice(next.devices[idx].id)
        const logs: string[] = []
        for (const op of ops) {
          let dev = next.devices[idx]
          if (op.op === 'toggle_power') dev.powerOn = Boolean(op.powerOn)
          else if (op.op === 'set_lid' && dev.serverBom) dev.serverBom.lidOpen = Boolean(op.lidOpen)
          else if (op.op === 'mount_rack') dev.rackPlacement = { rackId: String(op.rackId ?? 'rack-1'), uStart: Number(op.uStart ?? 10), uHeight: dev.rackPlacement?.uHeight ?? 1, face: 'front' }
          else if (op.op === 'install_cisco_module') {
            const rawSlot = String(op.slot ?? (dev.category === 'laptop' ? 'NIC0' : '0/0'))
            const slot = dev.slots[rawSlot] !== undefined
              ? rawSlot
              : (dev.category === 'laptop' && rawSlot === '0' ? 'NIC0' : (Object.keys(dev.slots)[0] ?? rawSlot))
            const res = applyCiscoModuleMutation(dev, slot, op.partId ? String(op.partId) as CiscoModuleId : null)
            if (!res.ok) return fail(call, res.error)
            dev = res.device
            logs.push(res.message)
          } else if (dev.serverBom) {
            const bom = dev.serverBom
            if (op.op === 'install_cpu') {
              const s = Number(op.index ?? 0)
              if (bom.cpus[s]) bom.cpus[s] = { socket: s, partId: op.partId ? String(op.partId) as CpuPartId : null, coolerInstalled: op.cooler !== false }
            } else if (op.op === 'install_ram') {
              const dSlot = bom.dimms.find(x => x.slot === String(op.slot ?? 'A1'))
              if (dSlot) dSlot.partId = op.partId ? String(op.partId) as RamPartId : null
            } else if (op.op === 'install_drive') {
              const b = Number(op.index ?? 0)
              if (bom.driveBays[b]) { bom.driveBays[b].partId = op.partId ? String(op.partId) as DrivePartId : null; bom.driveBays[b].health = op.partId ? 'online' : 'missing' }
            } else if (op.op === 'set_drive_health') {
              const b = Number(op.index ?? 0)
              if (bom.driveBays[b]) bom.driveBays[b].health = String(op.health ?? 'online') as 'online' | 'missing' | 'failed'
            } else if (op.op === 'create_raid') {
              const bays = Array.isArray(op.bays) ? op.bays.map(Number) : [0, 1]
              const level = String(op.raidLevel ?? 'RAID1') as RaidLevel
              const arr = { id: `vd-${Date.now()}`, name: `${level}_VOL`, level, bayIndices: bays, usableGb: 0, health: 'OPTIMAL' as const, bootable: true }
              const ev = evaluateRaidArray(bom, arr)
              bom.raidArrays = [{ ...arr, usableGb: ev.usableGb, health: ev.health }]
              logs.push(`RAID ${level}: ${ev.usableGb}GB (${ev.health})`)
            } else if (op.op === 'install_pcie') {
              const s = Number(op.index ?? 0)
              if (bom.pcieSlots[s]) bom.pcieSlots[s].partId = op.partId ? String(op.partId) as PciePartId : null
            } else if (op.op === 'install_psu') {
              const s = Number(op.index ?? 0)
              if (bom.psuBays[s]) bom.psuBays[s].partId = op.partId ? String(op.partId) as PsuPartId : null
            }
          }
          next.devices[idx] = dev.serverBom ? syncServerHardware(dev, next.links) : dev
        }
        h.commitDoc(next)
        const finalDev = next.devices[idx]
        const post = evaluateServerPost(finalDev, next.links)
        return ok(call, {
          deviceId: finalDev.id,
          name: finalDev.name,
          logs,
          post: {
            passed: post.passed,
            bootState: post.bootState,
            errors: post.errors,
            warnings: post.warnings,
            cpuCount: post.cpuCount,
            ramGb: post.ramGb,
            activePsuCount: post.activePsuCount,
            powerBudgetWatts: post.powerBudgetWatts,
            powerCapacityWatts: post.powerCapacityWatts,
            storageUsableGb: post.storageUsableGb,
            raidStatuses: post.raidStatuses,
          },
          ports: finalDev.ports.map(p => p.id),
        })
      }

      if (call.name === 'net_topology') {
        const ops = Array.isArray(args.ops) ? args.ops as Record<string, unknown>[] : []
        const next = structuredClone(h.doc())
        const animate = typeof window !== 'undefined' && typeof document !== 'undefined' && !prefersReducedMotion()
        const createdSummary: { id: string; name: string; modelId: string; ports: string[] }[] = []
        h.openInspector(null)
        h.setViewport('logical')
        if (animate) await sleep(160)
        for (const op of ops) {
          if (op.op === 'clear') {
            next.devices = []
            next.links = []
            next.zones = []
            h.commitDoc(structuredClone(next))
          } else if (op.op === 'add_device') {
            const rawModel = String(op.modelId ?? 'PC-Desktop')
            const resolvedModel = resolveModelId(rawModel)
            const rawX = typeof op.x === 'number' ? op.x : 180 + (next.devices.length % 5) * 155
            const rawY = typeof op.y === 'number' ? op.y : 140 + Math.floor(next.devices.length / 5) * 130
            const pos = nudgeForFreeSlot(next.devices, rawX, rawY)
            const dev = createNetDevice(resolvedModel, {
              id: op.id ? String(op.id) : undefined,
              name: op.name ? String(op.name) : undefined,
              x: pos.x,
              y: pos.y,
              serverPreset: op.serverPreset === 'barebone' ? 'barebone' : 'ready',
            })
            if (animate) {
              const vp = svgPtToViewport(pos.x, pos.y)
              if (vp) {
                setCursorHolding(true, dev.name)
                setCursorLabel(`Cú đang đặt ${dev.name} (${dev.modelId})`)
                await moveCursorTo(vp, { ms: 280 })
                rippleAt(vp)
                setCursorHolding(false)
              }
            }
            next.devices.push(dev)
            createdSummary.push({
              id: dev.id,
              name: dev.name,
              modelId: dev.modelId,
              ports: dev.ports.filter(p => p.media !== 'console').slice(0, 8).map(p => p.id),
            })
            h.commitDoc(structuredClone(next))
            if (animate) await sleep(80)
          } else if (op.op === 'move_device') {
            const d = findDevice(next, String(op.id ?? ''))
            if (d) {
              if (typeof op.x === 'number') d.x = Math.max(60, Math.min(940, op.x))
              if (typeof op.y === 'number') d.y = Math.max(55, Math.min(505, op.y))
            }
          } else if (op.op === 'remove_device') {
            const target = findDevice(next, String(op.id ?? ''))
            if (target) {
              next.devices = next.devices.filter(x => x.id !== target.id)
              next.links = next.links.filter(l => l.endA.deviceId !== target.id && l.endB.deviceId !== target.id)
            }
          } else if (op.op === 'add_zone') {
            const zid = op.id ? String(op.id) : `zone-${Date.now()}-${next.zones.length}`
            const color = typeof op.color === 'string' && op.color.trim() ? op.color.trim() : ZONE_PALETTE[next.zones.length % ZONE_PALETTE.length]
            const zone: LogicalZone = {
              id: zid,
              label: String(op.label ?? 'Zone'),
              color,
              x: typeof op.x === 'number' ? op.x : 60,
              y: typeof op.y === 'number' ? op.y : 60,
              w: typeof op.w === 'number' ? Math.max(120, op.w) : 300,
              h: typeof op.h === 'number' ? Math.max(90, op.h) : 200,
            }
            const existingIdx = next.zones.findIndex(z => z.id === zid)
            if (existingIdx >= 0) next.zones[existingIdx] = zone
            else next.zones.push(zone)
          } else if (op.op === 'remove_zone') {
            const zid = String(op.id ?? '')
            next.zones = next.zones.filter(z => z.id !== zid && z.label.toLowerCase() !== zid.toLowerCase())
          } else if (op.op === 'auto_layout') {
            computeAutoLayout(next)
          } else if (op.op === 'connect') {
            const [aRef, aP] = String(op.from ?? '').split(':')
            const [bRef, bP] = String(op.to ?? '').split(':')
            const a = findDevice(next, aRef ?? '')
            const b = findDevice(next, bRef ?? '')
            const isPower = op.cableType === 'power-ac'
            const usedPort = (did: string, pid: string) => next.links.some(l => (l.endA.deviceId === did && l.endA.portId === pid) || (l.endB.deviceId === did && l.endB.portId === pid))
            const pickPort = (dev: NetDevice | undefined, rawPid?: string) => {
              if (!dev) return undefined
              if (rawPid) {
                const norm = normalizeIfName(rawPid, dev)
                if (norm) {
                  const found = dev.ports.find(p => p.id === norm)
                  if (found) return found
                }
                const exact = dev.ports.find(p => p.id.toLowerCase() === rawPid.toLowerCase())
                if (exact) return exact
              }
              return dev.ports.find(p => (isPower ? p.media === 'power' : (p.media !== 'power' && p.media !== 'console' && p.media !== 'wifi')) && !usedPort(dev.id, p.id))
                ?? dev.ports.find(p => (isPower ? p.media === 'power' : (p.media !== 'console' && p.media !== 'wifi')))
            }
            const pA = pickPort(a, aP)
            const pB = pickPort(b, bP)
            if (!a || !b || !pA || !pB) {
              setCursorTether(null)
              const aPorts = a ? a.ports.map(p => p.id).slice(0, 10).join(',') : 'N/A'
              const bPorts = b ? b.ports.map(p => p.id).slice(0, 10).join(',') : 'N/A'
              return fail(call, `Không tìm thấy đầu dây hợp lệ: ${op.from} <-> ${op.to}. Cổng của ${a?.name ?? aRef}: [${aPorts}]; Cổng của ${b?.name ?? bRef}: [${bPorts}]`)
            }
            const ct = !op.cableType || op.cableType === 'auto' ? autoPickCableType(a, pA, b, pB) : String(op.cableType) as typeof next.links[number]['cableType']
            const dceEnd = ct === 'serial-dce-dte' ? (op.dceEnd === 'B' ? 'B' : 'A') : undefined
            if (animate) {
              const vpA = svgPtToViewport(a.x, a.y)
              const vpB = svgPtToViewport(b.x, b.y)
              if (vpA && vpB) {
                const wireColor = CABLE_CATALOG.find(c => c.type === ct)?.color ?? '#22c55e'
                setCursorLabel(`Kéo cáp ${ct}: ${a.name}:${pA.id} ↔ ${b.name}:${pB.id}`)
                await moveCursorTo(vpA, { ms: 200 })
                rippleAt(vpA)
                setCursorTether({ from: vpA, color: wireColor })
                await moveCursorTo(vpB, { ms: 280 })
                rippleAt(vpB)
                setCursorTether(null)
              }
            }
            next.links.push({
              id: `lnk-${Date.now()}-${next.links.length}`,
              cableType: ct,
              endA: { deviceId: a.id, portId: pA.id },
              endB: { deviceId: b.id, portId: pB.id },
              ...(dceEnd ? { dceEnd } : {}),
            })
            h.commitDoc(structuredClone(next))
            if (animate) await sleep(60)
          } else if (op.op === 'disconnect') {
            next.links = next.links.filter(l => l.id !== String(op.linkId))
          }
        }
        setCursorTether(null)
        h.commitDoc(next)
        return ok(call, { devices: next.devices.length, links: next.links.length, zones: next.zones.length, ...(createdSummary.length ? { created: createdSummary } : {}) })
      }

      if (call.name === 'net_cli') {
        const did = String(args.deviceId ?? '')
        const cmds = Array.isArray(args.commands) ? args.commands.map(String) : []
        let cur = structuredClone(h.doc())
        const dev = findDevice(cur, did)
        if (!dev) return fail(call, `Không tìm thấy thiết bị ${did}.`)
        const animate = typeof window !== 'undefined' && typeof document !== 'undefined' && !prefersReducedMotion()
        let sess = createCliSession()
        const outputs: string[] = []
        const errors: string[] = []
        const emitCli = (phase: 'open' | 'cmd' | 'output' | 'prompt', text: string) => {
          if (typeof window === 'undefined') return
          window.dispatchEvent(new CustomEvent('dntu:net-cli-agent', { detail: { deviceId: dev.id, phase, text } }))
        }
        h.openInspector(dev.id)
        if (animate) {
          await sleep(220)
          emitCli('open', '')
          await sleep(160)
          // Di chuyển con trỏ Cú tới khung terminal để người dùng thấy rõ AI đang gõ lệnh
          const modal = document.querySelector('[data-device-inspector]')
          if (modal) {
            const mr = modal.getBoundingClientRect()
            await moveCursorTo({ x: Math.round(mr.left + mr.width * 0.52), y: Math.round(mr.top + mr.height * 0.62) }, { ms: 260 })
          }
        }
        const maxTypeDelay = cmds.length > 14 ? 8 : 14
        for (const cmd of cmds) {
          if (animate) {
            setCursorLabel(`Cấu hình ${dev.name}: ${cmd}`)
            // Gõ từng đoạn ký tự mượt như kỹ sư đang nhập CLI
            const step = Math.max(1, Math.ceil(cmd.length / 18))
            for (let i = 0; i < cmd.length; i += step) {
              emitCli('cmd', cmd.slice(i, i + step))
              await sleep(maxTypeDelay)
            }
          }
          const res = executeIosCommand(cur, dev.id, sess, cmd)
          cur = res.doc
          sess = res.session
          if (res.output.includes('% ') || res.output.includes('Invalid input')) errors.push(`${cmd} => ${res.output}`)
          outputs.push(`> ${cmd}\n${res.output}`.trim())
          if (res.changed) h.commitDoc(cur)
          if (animate) {
            emitCli('output', res.output)
            const curDev = cur.devices.find(x => x.id === dev.id) ?? dev
            emitCli('prompt', cliPrompt(curDev, sess))
            await sleep(cmds.length > 14 ? 45 : 95)
          }
        }
        h.commitDoc(cur)
        if (animate) await sleep(220)
        const updated = cur.devices.find(x => x.id === dev.id)
        return ok(call, { deviceId: dev.id, hostname: updated?.config.hostname ?? dev.name, outputs, ...(errors.length ? { errors } : {}) })
      }

      if (call.name === 'net_desktop') {
        const did = String(args.deviceId ?? '')
        const next = structuredClone(h.doc())
        const dev = findDevice(next, did)
        if (!dev) return fail(call, `Không tìm thấy thiết bị ${did}.`)

        const reqPort = typeof args.portId === 'string' ? args.portId : undefined
        const targetPort = (reqPort
          ? dev.ports.find(p => p.id.toLowerCase() === reqPort.toLowerCase() || p.id === normalizeIfName(reqPort, dev))
          : dev.ports.find(p => p.media === 'wifi' && !p.shutdown)
            ?? dev.ports.find(p => p.media === 'rj45' && p.id !== 'ipmi0' && !p.shutdown)
            ?? dev.ports[0]) ?? dev.ports[0]

        if (args.useDhcp === true && targetPort) {
          dev.config.dhcpClientOnPort = targetPort.id
          targetPort.ip = null
          targetPort.mask = null
        } else if (args.useDhcp === false) {
          dev.config.dhcpClientOnPort = null
        }
        if (args.ip && targetPort) {
          targetPort.ip = String(args.ip)
          dev.config.dhcpClientOnPort = null
        }
        if (args.mask && targetPort) targetPort.mask = String(args.mask)
        if (args.gateway) dev.config.defaultGateway = String(args.gateway)
        if (args.dns) dev.config.dnsServer = String(args.dns)

        // Server Services (HTTP, DHCP pool, DNS record upsert, AAA RADIUS, FTP/TFTP/Syslog/NTP)
        const wantsService = (
          typeof args.enableHttp === 'boolean' || typeof args.httpHtml === 'string'
          || typeof args.enableDhcp === 'boolean' || Boolean(args.dhcpPool)
          || typeof args.enableDns === 'boolean' || Boolean(args.dnsRecord)
          || typeof args.enableAaa === 'boolean' || Boolean(args.aaaClient) || Boolean(args.aaaUser)
          || typeof args.enableFtp === 'boolean' || typeof args.enableTftp === 'boolean'
          || typeof args.enableSyslog === 'boolean' || typeof args.enableNtp === 'boolean'
        )
        if (wantsService) {
          if (!dev.config.services) dev.config.services = defaultServerServices()
          const svc = dev.config.services
          if (typeof args.enableHttp === 'boolean') svc.http.enabled = args.enableHttp
          if (typeof args.httpHtml === 'string') { svc.http.enabled = true; svc.http.pages['/'] = args.httpHtml }
          if (typeof args.enableDhcp === 'boolean') svc.dhcp.enabled = args.enableDhcp
          if (args.dhcpPool && typeof args.dhcpPool === 'object') {
            const p = args.dhcpPool as { name?: string; network?: string; mask?: string; defaultRouter?: string; dnsServer?: string; startIp?: string; maxUsers?: number }
            if (p.network && p.mask && p.defaultRouter) {
              const pname = p.name || 'LAN'
              const poolObj = { name: pname, network: p.network, mask: p.mask, defaultRouter: p.defaultRouter, dnsServer: p.dnsServer, startIp: p.startIp, maxUsers: p.maxUsers }
              const idx = svc.dhcp.pools.findIndex(x => x.name.toLowerCase() === pname.toLowerCase())
              if (idx >= 0) svc.dhcp.pools[idx] = poolObj
              else svc.dhcp.pools.push(poolObj)
              svc.dhcp.enabled = true
            }
          }
          if (typeof args.enableDns === 'boolean') svc.dns.enabled = args.enableDns
          if (args.dnsRecord && typeof args.dnsRecord === 'object') {
            const rec = args.dnsRecord as { name?: string; value?: string; type?: 'A' | 'AAAA' | 'CNAME' | 'MX' | 'NS' | 'PTR' }
            if (rec.name && rec.value) {
              const rType = rec.type ?? 'A'
              const idx = svc.dns.records.findIndex(r => r.name.toLowerCase() === rec.name!.toLowerCase() && r.type === rType)
              if (idx >= 0) svc.dns.records[idx] = { name: rec.name, type: rType, value: rec.value }
              else svc.dns.records.push({ name: rec.name, type: rType, value: rec.value })
              svc.dns.enabled = true
            }
          }
          if (typeof args.enableAaa === 'boolean') svc.aaa.enabled = args.enableAaa
          if (args.aaaClient && typeof args.aaaClient === 'object') {
            const c = args.aaaClient as { name?: string; ip?: string; secret?: string; type?: 'RADIUS' | 'TACACS' }
            if (c.ip && c.secret) {
              const cName = c.name || c.ip
              const idx = svc.aaa.clients.findIndex(x => x.ip === c.ip)
              const obj = { name: cName, ip: c.ip, secret: c.secret, type: (c.type === 'TACACS' ? 'TACACS' : 'RADIUS') as 'RADIUS' | 'TACACS' }
              if (idx >= 0) svc.aaa.clients[idx] = obj
              else svc.aaa.clients.push(obj)
              svc.aaa.enabled = true
            }
          }
          if (args.aaaUser && typeof args.aaaUser === 'object') {
            const u = args.aaaUser as { username?: string; password?: string }
            if (u.username && u.password) {
              const idx = svc.aaa.users.findIndex(x => x.username === u.username)
              if (idx >= 0) svc.aaa.users[idx] = { username: u.username, password: u.password }
              else svc.aaa.users.push({ username: u.username, password: u.password })
              svc.aaa.enabled = true
            }
          }
          if (typeof args.enableFtp === 'boolean') svc.ftp.enabled = args.enableFtp
          if (typeof args.enableTftp === 'boolean') svc.tftp.enabled = args.enableTftp
          if (typeof args.enableSyslog === 'boolean') svc.syslog.enabled = args.enableSyslog
          if (typeof args.enableNtp === 'boolean') svc.ntp.enabled = args.enableNtp
        }

        // Enterprise WLC Controller Config
        if (args.wlcConfig && typeof args.wlcConfig === 'object') {
          const w = args.wlcConfig as Partial<WlcConfig>
          const curWlc: WlcConfig = dev.config.wlc ?? { managementIp: targetPort?.ip ?? '192.168.100.10', wlans: [], joinedApIds: [] }
          if (w.managementIp) curWlc.managementIp = w.managementIp
          if (Array.isArray(w.wlans)) curWlc.wlans = w.wlans
          if (Array.isArray(w.joinedApIds)) curWlc.joinedApIds = w.joinedApIds
          dev.config.wlc = curWlc
        }

        // Wireless Radio Config (LAP-1142N / WRT300N / Laptop / PC)
        if (args.wireless && typeof args.wireless === 'object') {
          const wl = args.wireless as Partial<WirelessRadioConfig>
          const curWl: WirelessRadioConfig = dev.config.wireless ?? {
            enabled: true,
            ssid: 'Enterprise-WiFi',
            channel: 6,
            security: 'open',
            rangeMeters: 30,
          }
          if (typeof wl.enabled === 'boolean') curWl.enabled = wl.enabled
          if (typeof wl.ssid === 'string') curWl.ssid = wl.ssid
          if (typeof wl.channel === 'number') curWl.channel = wl.channel
          if (wl.security) curWl.security = wl.security
          if (typeof wl.psk === 'string') curWl.psk = wl.psk
          if (typeof wl.radiusIp === 'string') curWl.radiusIp = wl.radiusIp
          if (typeof wl.radiusUser === 'string') curWl.radiusUser = wl.radiusUser
          if (typeof wl.radiusPass === 'string') curWl.radiusPass = wl.radiusPass
          if (typeof wl.rangeMeters === 'number') curWl.rangeMeters = wl.rangeMeters
          dev.config.wireless = curWl
        }

        h.commitDoc(next)
        if (typeof args.probeTarget === 'string') {
          h.openInspector(null)
          const proto = (String(args.probeProtocol ?? 'ICMP')) as 'ICMP' | 'DNS' | 'HTTP' | 'SSH'
          const probe = h.sendProbe(dev.id, args.probeTarget, proto)
          const p = probe as { success: boolean; rttMs?: number; summary: string; resolvedIp?: string; dropReason?: string; hops?: string[]; steps?: { protocol: string; atDeviceId: string; typeLabel: string; dropped?: boolean }[] }
          return ok(call, {
            deviceId: dev.id,
            updated: true,
            probe: {
              success: p.success,
              rttMs: p.rttMs ?? 0,
              summary: p.summary,
              resolvedIp: p.resolvedIp,
              dropReason: p.dropReason,
              hops: p.hops ?? [],
              stepCount: p.steps?.length ?? 0,
              trace: (p.steps ?? []).slice(0, 14).map(s => `${s.protocol}@${s.atDeviceId}: ${s.typeLabel}`),
            },
          })
        }
        return ok(call, { deviceId: dev.id, updated: true })
      }

      if (call.name === 'net_physical3d') {
        h.openInspector(null)
        if (typeof args.viewport === 'string') h.setViewport(args.viewport as 'logical' | 'physical' | 'dc3d' | 'split')
        if (typeof args.cameraPreset === 'string') h.set3dCameraPreset?.(args.cameraPreset as 'overview' | 'rack' | 'office')
        if (typeof args.selectDeviceId === 'string') {
          const found = findDevice(h.doc(), args.selectDeviceId)
          h.selectDevice(found?.id ?? args.selectDeviceId)
        }
        if (typeof args.rackDoorOpen === 'boolean') {
          const next = structuredClone(h.doc())
          const rid = String(args.rackId ?? 'rack-1')
          next.dc3d.objects = next.dc3d.objects.map(o => o.id === rid ? { ...o, doorOpen: Boolean(args.rackDoorOpen) } : o)
          h.commitDoc(next)
        }
        return ok(call, { ok: true })
      }

      if (call.name === 'net_sim') {
        const act = String(args.action ?? '')
        if (act === 'set_mode') { h.openInspector(null); h.setSimMode(args.mode === 'simulation' ? 'simulation' : 'realtime'); return ok(call, { mode: args.mode }) }
        if (act === 'play_simulation') {
          h.openInspector(null)
          h.playSimulation?.({ fromIndex: typeof args.fromIndex === 'number' ? args.fromIndex : 0, speed: typeof args.speed === 'number' ? args.speed : 1 })
          return ok(call, { playing: true })
        }
        if (act === 'pause_simulation') {
          h.pauseSimulation?.()
          return ok(call, { playing: false })
        }
        if (act === 'hide_cursor') {
          hideCursor()
          return ok(call, { hidden: true })
        }
        if (act === 'fast_forward_30s') { h.openInspector(null); h.fastForward(30_000); return ok(call, { clockSec: Math.round(h.doc().simClockMs / 1000) }) }
        if (act === 'diagnose') { h.openInspector(null); return ok(call, h.runDiagnostics?.() ?? null) }
        if (act === 'grade') return ok(call, h.runGrade())
        if (act === 'undo') return ok(call, { undone: h.undo() })
        if (act === 'redo') return ok(call, { redone: h.redo() })
        if (act === 'save') {
          const okSave = await runtime.requestConsent('net-save', 'Lưu sơ đồ hạ tầng mạng', 'Ghi đè bản hiện tại lên máy chủ?')
          if (!okSave) return fail(call, 'Người dùng từ chối lưu.')
          return ok(call, { save: await runtime.withApprovedBatch(() => h.save()) })
        }
        if (act === 'load_lab') {
          const okLoad = await runtime.requestConsent('net-load-lab', 'Áp dụng mẫu kiến trúc hạ tầng', `Áp dụng "${args.labId}" sẽ thay thế sơ đồ mạng hiện tại.`, { always: true })
          if (!okLoad) return fail(call, 'Người dùng từ chối áp dụng mẫu kiến trúc.')
          return ok(call, { loaded: h.loadLab(String(args.labId ?? '')) })
        }
        void emptyNetDoc
        return fail(call, `Hành động không hỗ trợ: ${act}`)
      }

      return fail(call, `Công cụ không hỗ trợ: ${call.name}`)
    },
  }
  const unregister = registerSurface(surface)
  const isDev = Boolean((import.meta as unknown as { env?: { DEV?: boolean } }).env?.DEV)
  if (isDev && typeof window !== 'undefined') {
    (window as unknown as Record<string, unknown>).__dntuNetAgentSurface = surface
  }
  return () => {
    if (isDev && typeof window !== 'undefined') {
      delete (window as unknown as Record<string, unknown>).__dntuNetAgentSurface
    }
    unregister()
  }
}
