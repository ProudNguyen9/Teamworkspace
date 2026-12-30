// Core Deterministic Network Packet Engine (L1–L7):
// - Hardware POST & PoE evaluation
// - L2 Switching: VLAN 802.1Q, Access/Trunk/Native VLAN, MAC Table, STP/RSTP (Root Bridge + timers + PortFast/BPDUGuard), LACP, Port Security
// - L3 Routing: Longest Prefix Match, Connected/Static/Floating, RIPv2, OSPFv2/v3 Multi-Area, EIGRP, eBGP/iBGP, HSRP, NAT/PAT, ACLs, ASA Stateful Firewall, GRE/IPSec
// - L4–L7 Services: DHCPv4 + Relay, DNS, HTTP/HTTPS, TFTP, FTP, Syslog, AAA RADIUS, WLC CAPWAP
// - Simulation Mode: Sinh từng bước PduTraceStep đầy đủ 7 tầng OSI (Inbound/Outbound)
import { evaluatePoeStatus, evaluateServerPost } from './hardwareEngine'
import { ipInPrefix, ipMatchesWildcard, macToCisco, maskToPrefix, matchAclEndpoint, networkOf, nextFreeIpInPool, prefixToMask, sameSubnet, vlanAllowedOnTrunk } from './ipUtils'
import { evaluatePhysicalLink, findWirelessAssociations } from './l1LinkEngine'
import type {
  AclRule,
  DeviceRuntimeState,
  NamedAcl,
  NetDevice,
  NetDoc,
  NetLink,
  NetPortSpec,
  NetRuntimeSnapshot,
  OsiLayerDetail,
  PduEnvelope,
  PduProtocol,
  PduTraceStep,
  PortRuntimeState,
} from '../model/netTypes'

const ADMIN_DIST = { C: 0, L: 0, S: 1, B_E: 20, D: 90, O: 110, R: 120, B_I: 200 } as const

function devHasIp(dev: NetDevice, ip: string): NetPortSpec | { id: string; ip: string; mask: string; mac: string } | null {
  for (const p of dev.ports) {
    if (p.ip === ip && !p.shutdown) return p
    for (const sub of p.subInterfaces ?? []) {
      if (sub.ip === ip && !sub.shutdown && !p.shutdown) {
        return { id: sub.id, ip: sub.ip, mask: sub.mask, mac: p.mac }
      }
    }
    if (p.standbyGroup?.vip === ip && !p.shutdown) {
      return { id: p.id, ip: p.standbyGroup.vip, mask: p.mask ?? '255.255.255.0', mac: `00:00:0C:07:AC:${p.standbyGroup.id.toString(16).padStart(2, '0').toUpperCase()}` }
    }
  }
  for (const svi of dev.config.svis ?? []) {
    if (svi.ip === ip && !svi.shutdown) return { id: `Vlan${svi.vlan}`, ip: svi.ip, mask: svi.mask, mac: dev.ports[0]?.mac ?? '02:00:00:00:00:01' }
    if (svi.standbyGroup?.vip === ip && !svi.shutdown) {
      return { id: `Vlan${svi.vlan}`, ip: svi.standbyGroup.vip, mask: svi.mask, mac: `00:00:0C:07:AC:${svi.standbyGroup.id.toString(16).padStart(2, '0').toUpperCase()}` }
    }
  }
  return null
}

function primaryIpOf(dev: NetDevice, rt?: DeviceRuntimeState): { ip: string; mask: string; gateway: string; dns?: string; portId: string } | null {
  if (rt?.dhcpLease?.ip) {
    return {
      ip: rt.dhcpLease.ip,
      mask: rt.dhcpLease.mask,
      gateway: rt.dhcpLease.gateway,
      dns: rt.dhcpLease.dns,
      portId: dev.ports.find(p => p.media === 'rj45' || p.media === 'wifi')?.id ?? dev.ports[0]?.id ?? 'Fa0',
    }
  }
  for (const p of dev.ports) {
    if (p.ip && !p.shutdown) {
      return {
        ip: p.ip,
        mask: p.mask ?? '255.255.255.0',
        gateway: dev.config.defaultGateway ?? '',
        dns: dev.config.dnsServer ?? undefined,
        portId: p.id,
      }
    }
  }
  for (const svi of dev.config.svis ?? []) {
    if (svi.ip && !svi.shutdown) {
      return { ip: svi.ip, mask: svi.mask, gateway: dev.config.defaultGateway ?? '', portId: `Vlan${svi.vlan}` }
    }
  }
  return null
}

function findAcl(dev: NetDevice, name: string | null | undefined): NamedAcl | undefined {
  if (!name) return undefined
  return dev.config.acls.find(a => a.name.toLowerCase() === name.toLowerCase())
}

export function evaluateAcl(
  acl: NamedAcl | undefined,
  proto: 'ip' | 'icmp' | 'tcp' | 'udp',
  srcIp: string,
  dstIp: string,
  dstPort?: number,
): { permit: boolean; matchedRule?: AclRule } {
  if (!acl) return { permit: true }
  const sorted = [...acl.rules].sort((a, b) => a.seq - b.seq)
  for (const r of sorted) {
    if (r.protocol !== 'ip' && r.protocol !== 'any' && r.protocol !== proto) continue
    if (!matchAclEndpoint(srcIp, r.src)) continue
    if (acl.type !== 'standard' && !matchAclEndpoint(dstIp, r.dst)) continue
    if (r.dstPort !== undefined && r.dstPort !== null && r.dstPort !== '') {
      const targetPort = Number(r.dstPort)
      if (!Number.isNaN(targetPort) && dstPort !== targetPort) continue
    }
    return { permit: r.action === 'permit', matchedRule: r }
  }
  // Implicit deny any any ở cuối mọi Cisco ACL
  return { permit: false }
}

/** Kết quả tra cứu liên kết từ (devId, portId). */
function getPeerLink(doc: NetDoc, deviceId: string, portId: string): { link: NetLink; peerId: string; peerPortId: string } | null {
  for (const l of doc.links) {
    if (l.cableType === 'power-ac' || l.cableType === 'console') continue
    if (l.endA.deviceId === deviceId && l.endA.portId === portId) {
      return { link: l, peerId: l.endB.deviceId, peerPortId: l.endB.portId }
    }
    if (l.endB.deviceId === deviceId && l.endB.portId === portId) {
      return { link: l, peerId: l.endA.deviceId, peerPortId: l.endA.portId }
    }
  }
  return null
}

/** Tính toán toàn bộ bảng trạng thái L1/L2/L3 (Hội tụ STP, OSPF, EIGRP, BGP, HSRP, DHCP). */
export function computeNetworkState(doc: NetDoc, prevEvents: PduTraceStep[] = [], mode: 'realtime' | 'simulation' = 'realtime'): NetRuntimeSnapshot {
  const devMap = new Map(doc.devices.map(d => [d.id, d]))
  const devicesRt: Record<string, DeviceRuntimeState> = {}
  const linkStates: NetRuntimeSnapshot['linkStates'] = {}
  const alerts: NetRuntimeSnapshot['alerts'] = []

  // 1. Hardware POST & PoE
  const poeMap = evaluatePoeStatus(doc)
  for (const d of doc.devices) {
    const hw = d.serverBom ? evaluateServerPost(d, doc.links) : null
    const poe = poeMap[d.id]
    const bootState = d.serverBom
      ? (hw?.bootState ?? 'off')
      : !d.powerOn
        ? 'off'
        : poe && !poe.powered
          ? 'off'
          : 'ready'
    const postErrors = hw ? [...hw.errors] : []
    if (poe && !poe.powered && poe.reason) postErrors.push(`PoE: ${poe.reason}`)
    if (postErrors.length > 0) {
      for (const e of postErrors) alerts.push({ ts: doc.simClockMs, deviceId: d.id, severity: 'err', msg: `${d.name}: ${e}` })
    }
    const portStates: Record<string, PortRuntimeState> = {}
    for (const p of (hw?.synthesizedPorts ?? d.ports)) {
      portStates[p.id] = {
        status: p.shutdown ? 'admin-down' : 'down',
        rxPackets: 0,
        txPackets: 0,
        blinkTs: 0,
      }
    }
    devicesRt[d.id] = {
      bootState,
      postErrors,
      postWarnings: hw?.warnings ?? [],
      macTable: [],
      arpTable: [],
      routingTable: [],
      ospfNeighbors: [],
      eigrpNeighbors: [],
      bgpNeighbors: [],
      stpRoles: {},
      hsrpStates: {},
      natTranslations: [],
      dhcpBindings: [],
      portStates,
      hardware: hw,
      uptimeSec: bootState === 'ready' ? Math.floor(doc.simClockMs / 1000) : 0,
    }
  }

  // 2. Physical Links (L1)
  for (const l of doc.links) {
    const dA = devMap.get(l.endA.deviceId)
    const dB = devMap.get(l.endB.deviceId)
    const effA = dA ? { ...dA, bootState: devicesRt[dA.id]?.bootState ?? dA.bootState } : undefined
    const effB = dB ? { ...dB, bootState: devicesRt[dB.id]?.bootState ?? dB.bootState } : undefined
    const res = evaluatePhysicalLink(l, effA, effB)
    linkStates[l.id] = res
    const rtA = devicesRt[l.endA.deviceId]?.portStates[l.endA.portId]
    const rtB = devicesRt[l.endB.deviceId]?.portStates[l.endB.portId]
    if (rtA && !l.endA.portId.startsWith('PSU')) {
      rtA.status = res.up ? 'up' : (dA?.ports.find(p => p.id === l.endA.portId)?.shutdown ? 'admin-down' : 'down')
      rtA.reason = res.reason
    }
    if (rtB && !l.endB.portId.startsWith('PSU')) {
      rtB.status = res.up ? 'up' : (dB?.ports.find(p => p.id === l.endB.portId)?.shutdown ? 'admin-down' : 'down')
      rtB.reason = res.reason
    }
    if (l.cableType !== 'power-ac' && l.cableType !== 'console' && !res.up && res.reason) {
      alerts.push({ ts: doc.simClockMs, severity: 'warn', msg: `Cáp ${dA?.name ?? '?'}:${l.endA.portId} ↔ ${dB?.name ?? '?'}:${l.endB.portId}: ${res.reason}` })
    }
  }

  // Wireless Associations
  const wifiLinks = findWirelessAssociations(doc)
  for (const w of wifiLinks) {
    const clPort = devicesRt[w.clientId]?.portStates['Wireless0']
    if (clPort) {
      clPort.status = w.securityOk ? 'up' : 'down'
      clPort.reason = w.securityOk ? `SSID ${w.ssid} (${w.rssi} dBm)` : w.reason
    }
  }

  // 3. Spanning Tree (PVST+ / Rapid-PVST+)
  const switches = doc.devices.filter(d => (d.category === 'switch-l2' || d.category === 'switch-l3') && devicesRt[d.id].bootState === 'ready')
  if (switches.length > 0) {
    const bridgeId = (sw: NetDevice) => {
      const prio = sw.config.stpPriorityByVlan?.[1] ?? 32768
      const mac = (sw.ports[0]?.mac ?? '02:00:00:00:00:01').replace(/:/g, '')
      return { prio, mac, key: `${String(prio).padStart(5, '0')}.${mac}` }
    }
    const rootSw = [...switches].sort((a, b) => bridgeId(a).key.localeCompare(bridgeId(b).key))[0]
    const rootBid = bridgeId(rootSw)
    const rootIdStr = `${rootBid.prio}.${macToCisco(rootBid.mac)}`
    const stpElapsed = doc.simClockMs
    const isRapid = switches.some(s => s.config.stpMode === 'rapid-pvst')

    // BFS tìm khoảng cách ngắn nhất về Root Bridge trên các liên kết Switch-Switch đang up
    const dist = new Map<string, number>([[rootSw.id, 0]])
    const parentPort = new Map<string, string>()
    const queue = [rootSw.id]
    while (queue.length > 0) {
      const cur = queue.shift()!
      const curD = dist.get(cur)!
      for (const l of doc.links) {
        if (!linkStates[l.id]?.up || l.cableType === 'power-ac' || l.cableType === 'console') continue
        const isA = l.endA.deviceId === cur
        const isB = l.endB.deviceId === cur
        if (!isA && !isB) continue
        const peerId = isA ? l.endB.deviceId : l.endA.deviceId
        const peerPort = isA ? l.endB.portId : l.endA.portId
        const peer = devMap.get(peerId)
        if (!peer || (peer.category !== 'switch-l2' && peer.category !== 'switch-l3')) continue
        if (!dist.has(peerId)) {
          dist.set(peerId, curD + 1)
          parentPort.set(peerId, peerPort)
          queue.push(peerId)
        }
      }
    }

    // Xác định trạng thái chặn vòng lặp cho các link switch-switch dư thừa
    const treeLinks = new Set<string>()
    for (const [swId, pPort] of parentPort.entries()) {
      const hit = getPeerLink(doc, swId, pPort)
      if (hit) treeLinks.add(hit.link.id)
    }

    for (const sw of switches) {
      for (const p of sw.ports) {
        const pst = devicesRt[sw.id].portStates[p.id]
        if (!pst || pst.status !== 'up') continue
        const peer = getPeerLink(doc, sw.id, p.id)
        const peerDev = peer ? devMap.get(peer.peerId) : undefined
        const toSwitch = peerDev && (peerDev.category === 'switch-l2' || peerDev.category === 'switch-l3')

        if (toSwitch && peer) {
          const isTree = treeLinks.has(peer.link.id)
          const isRootPort = parentPort.get(sw.id) === p.id
          if (!isTree) {
            // Alternate Blocking để chống vòng lặp L2
            const myBid = bridgeId(sw).key
            const peerBid = bridgeId(peerDev!).key
            const blockHere = myBid > peerBid
            devicesRt[sw.id].stpRoles[p.id] = {
              role: blockHere ? 'ALTE' : 'DESG',
              state: blockHere ? 'BLK' : 'FWD',
              rootBridgeId: rootIdStr,
            }
            if (blockHere) pst.status = 'stp-blocking'
          } else {
            const state: 'FWD' | 'LRN' | 'LIS' = (isRapid || stpElapsed >= 30_000 || p.portfast)
              ? 'FWD'
              : stpElapsed >= 15_000 ? 'LRN' : 'LIS'
            devicesRt[sw.id].stpRoles[p.id] = {
              role: isRootPort ? 'ROOT' : 'DESG',
              state,
              rootBridgeId: rootIdStr,
            }
            if (state === 'LIS') pst.status = 'stp-listening'
            else if (state === 'LRN') pst.status = 'stp-learning'
          }
          // Kiểm tra Native VLAN mismatch trên Trunk
          const pPeer = peerDev!.ports.find(x => x.id === peer.peerPortId)
          if (p.switchportMode === 'trunk' && pPeer?.switchportMode === 'trunk') {
            if ((p.nativeVlan ?? 1) !== (pPeer.nativeVlan ?? 1)) {
              alerts.push({
                ts: doc.simClockMs,
                deviceId: sw.id,
                severity: 'warn',
                msg: `%CDP-4-NATIVE_VLAN_MISMATCH: ${sw.name}:${p.id} (VLAN ${p.nativeVlan ?? 1}) ≠ ${peerDev!.name}:${pPeer.id} (VLAN ${pPeer.nativeVlan ?? 1})`,
              })
            }
          }
        } else {
          const state: 'FWD' | 'LRN' | 'LIS' = (isRapid || p.portfast || stpElapsed >= 30_000)
            ? 'FWD' : stpElapsed >= 15_000 ? 'LRN' : 'LIS'
          devicesRt[sw.id].stpRoles[p.id] = { role: 'DESG', state, rootBridgeId: rootIdStr }
          if (state === 'LIS') pst.status = 'stp-listening'
          else if (state === 'LRN') pst.status = 'stp-learning'
        }
      }
    }
  }

  // 4. Connected Routes + Local Routes + Static Routes
  const l3Devices = doc.devices.filter(d =>
    (d.category === 'router' || d.category === 'switch-l3' || d.category === 'firewall-asa' || d.category === 'wireless-router')
    && devicesRt[d.id].bootState === 'ready'
    && (d.category !== 'switch-l3' || d.config.ipRouting !== false),
  )

  for (const d of l3Devices) {
    const rt = devicesRt[d.id]
    for (const p of d.ports) {
      if (rt.portStates[p.id]?.status !== 'up') continue
      if (p.ip && p.mask) {
        const net = networkOf(p.ip, p.mask)
        if (net) {
          rt.routingTable.push({ code: 'C', prefix: net, mask: p.mask, ad: ADMIN_DIST.C, metric: 0, nextHop: 'directly connected', port: p.id })
          rt.routingTable.push({ code: 'L', prefix: p.ip, mask: '255.255.255.255', ad: ADMIN_DIST.L, metric: 0, nextHop: 'directly connected', port: p.id })
        }
      }
      for (const sub of p.subInterfaces ?? []) {
        if (sub.shutdown) continue
        const net = networkOf(sub.ip, sub.mask)
        if (net) {
          rt.routingTable.push({ code: 'C', prefix: net, mask: sub.mask, ad: ADMIN_DIST.C, metric: 0, nextHop: 'directly connected', port: sub.id })
        }
      }
    }
    for (const svi of d.config.svis ?? []) {
      if (!svi.ip || !svi.mask || svi.shutdown) continue
      const net = networkOf(svi.ip, svi.mask)
      if (net) {
        rt.routingTable.push({ code: 'C', prefix: net, mask: svi.mask, ad: ADMIN_DIST.C, metric: 0, nextHop: 'directly connected', port: `Vlan${svi.vlan}` })
      }
    }
    // Static routes & Floating Static routes
    for (const sr of d.config.staticRoutes) {
      const code = sr.prefix === '0.0.0.0' && sr.mask === '0.0.0.0' ? 'S*' : 'S'
      rt.routingTable.push({
        code,
        prefix: sr.prefix,
        mask: sr.mask,
        ad: sr.ad ?? ADMIN_DIST.S,
        metric: 0,
        nextHop: sr.nextHop ?? 'directly connected',
        port: sr.outPort ?? findOutPortForNextHop(d, sr.nextHop) ?? '',
      })
    }
  }

  // 5. Dynamic Routing Convergence (OSPFv2, EIGRP, RIPv2, BGP) — tính lan truyền Bellman-Ford trên đồ thị L3 thật
  runDynamicProtocolConvergence(doc, l3Devices, devicesRt, linkStates)

  // 6. HSRP / VRRP Active/Standby Election
  const hsrpGroups = new Map<string, { devId: string; portId: string; group: number; vip: string; priority: number }[]>()
  for (const d of l3Devices) {
    for (const p of d.ports) {
      if (p.standbyGroup && devicesRt[d.id].portStates[p.id]?.status === 'up') {
        const key = `${p.standbyGroup.id}:${p.standbyGroup.vip}`
        const list = hsrpGroups.get(key) ?? []
        let effPrio = p.standbyGroup.priority
        if (p.standbyGroup.trackPort && devicesRt[d.id].portStates[p.standbyGroup.trackPort]?.status !== 'up') {
          effPrio = Math.max(0, effPrio - 10)
        }
        list.push({ devId: d.id, portId: p.id, group: p.standbyGroup.id, vip: p.standbyGroup.vip, priority: effPrio })
        hsrpGroups.set(key, list)
      }
    }
  }
  for (const members of hsrpGroups.values()) {
    members.sort((a, b) => b.priority - a.priority || b.devId.localeCompare(a.devId))
    members.forEach((m, idx) => {
      devicesRt[m.devId].hsrpStates[m.portId] = {
        group: m.group,
        vip: m.vip,
        priority: m.priority,
        state: idx === 0 ? 'Active' : idx === 1 ? 'Standby' : 'Init',
      }
    })
  }

  // 7. Auto DHCP Lease cho các PC/Laptop đang bật chế độ DHCP
  for (const d of doc.devices) {
    if (devicesRt[d.id].bootState !== 'ready' || !d.config.dhcpClientOnPort) continue
    const lease = tryAcquireDhcpLease(doc, d, devicesRt, linkStates)
    if (lease) {
      devicesRt[d.id].dhcpLease = lease
    }
  }

  // 8. MAC Learning cơ bản cho các thiết bị đầu cuối nối trực tiếp vào Switch
  for (const sw of switches) {
    for (const p of sw.ports) {
      if (devicesRt[sw.id].portStates[p.id]?.status !== 'up') continue
      const peer = getPeerLink(doc, sw.id, p.id)
      const peerDev = peer ? devMap.get(peer.peerId) : undefined
      const peerPort = peerDev?.ports.find(x => x.id === peer?.peerPortId)
      if (peerDev && peerPort) {
        devicesRt[sw.id].macTable.push({
          vlan: p.accessVlan ?? 1,
          mac: macToCisco(peerPort.mac),
          port: p.id,
          type: 'DYNAMIC',
        })
      }
    }
  }

  return {
    simClockMs: doc.simClockMs,
    mode,
    devices: devicesRt,
    linkStates,
    activePdus: [],
    eventList: prevEvents,
    selectedEventIndex: prevEvents.length ? prevEvents.length - 1 : -1,
    alerts,
  }
}

function findOutPortForNextHop(dev: NetDevice, nextHop?: string): string | null {
  if (!nextHop) return null
  for (const p of dev.ports) {
    if (p.ip && p.mask && sameSubnet(p.ip, nextHop, p.mask)) return p.id
    for (const sub of p.subInterfaces ?? []) {
      if (sameSubnet(sub.ip, nextHop, sub.mask)) return sub.id
    }
  }
  for (const svi of dev.config.svis ?? []) {
    if (svi.ip && svi.mask && sameSubnet(svi.ip, nextHop, svi.mask)) return `Vlan${svi.vlan}`
  }
  return null
}

function areDevicesL2Adjacent(
  doc: NetDoc,
  aId: string,
  aPortId: string,
  bId: string,
  bPortId: string,
  vlan: number,
  devicesRt: Record<string, DeviceRuntimeState>,
  linkStates: NetRuntimeSnapshot['linkStates'],
): boolean {
  const visited = new Set<string>([`${aId}:${aPortId}`])
  const queue: { devId: string; portId: string; curVlan: number }[] = [{ devId: aId, portId: aPortId, curVlan: vlan }]
  const devMap = new Map(doc.devices.map(d => [d.id, d]))

  while (queue.length > 0) {
    const cur = queue.shift()!
    const peer = getPeerLink(doc, cur.devId, cur.portId)
    if (!peer || !linkStates[peer.link.id]?.up) continue
    if (peer.peerId === bId && peer.peerPortId === bPortId) return true

    const peerDev = devMap.get(peer.peerId)
    if (!peerDev || (peerDev.category !== 'switch-l2' && peerDev.category !== 'switch-l3')) continue
    const inPort = peerDev.ports.find(p => p.id === peer.peerPortId)
    const inSt = devicesRt[peerDev.id]?.portStates[peer.peerPortId]?.status
    if (!inPort || (inSt !== 'up')) continue

    const effectiveVlan = inPort.switchportMode === 'trunk' ? cur.curVlan : (inPort.accessVlan ?? 1)
    if (inPort.switchportMode === 'trunk' && !vlanAllowedOnTrunk(effectiveVlan, inPort.trunkAllowedVlans)) continue

    for (const outP of peerDev.ports) {
      if (outP.id === inPort.id || devicesRt[peerDev.id]?.portStates[outP.id]?.status !== 'up') continue
      const outKey = `${peerDev.id}:${outP.id}`
      if (visited.has(outKey)) continue
      const pass = outP.switchportMode === 'trunk'
        ? vlanAllowedOnTrunk(effectiveVlan, outP.trunkAllowedVlans)
        : (outP.accessVlan ?? 1) === effectiveVlan
      if (!pass) continue
      visited.add(outKey)
      queue.push({ devId: peerDev.id, portId: outP.id, curVlan: effectiveVlan })
    }
  }
  return false
}

function runDynamicProtocolConvergence(
  doc: NetDoc,
  l3Devices: NetDevice[],
  devicesRt: Record<string, DeviceRuntimeState>,
  linkStates: NetRuntimeSnapshot['linkStates'],
) {
  // Tìm các cặp L3 neighbor nối cùng subnet
  type Adj = { a: NetDevice; aPort: NetPortSpec; b: NetDevice; bPort: NetPortSpec }
  const adjacencies: Adj[] = []
  for (let i = 0; i < l3Devices.length; i++) {
    for (let j = i + 1; j < l3Devices.length; j++) {
      const a = l3Devices[i]
      const b = l3Devices[j]
      for (const ap of a.ports) {
        if (!ap.ip || !ap.mask || devicesRt[a.id].portStates[ap.id]?.status !== 'up') continue
        for (const bp of b.ports) {
          if (!bp.ip || !bp.mask || devicesRt[b.id].portStates[bp.id]?.status !== 'up') continue
          if (!sameSubnet(ap.ip, bp.ip, ap.mask)) continue
          if (areDevicesL2Adjacent(doc, a.id, ap.id, b.id, bp.id, 1, devicesRt, linkStates)) {
            adjacencies.push({ a, aPort: ap, b, bPort: bp })
          }
        }
      }
    }
  }

  // OSPF neighbors
  for (const adj of adjacencies) {
    const oA = adj.a.config.ospf
    const oB = adj.b.config.ospf
    if (!oA || !oB) continue
    const matchA = oA.networks.find(n => ipMatchesWildcard(adj.aPort.ip!, n.network, n.wildcard))
    const matchB = oB.networks.find(n => ipMatchesWildcard(adj.bPort.ip!, n.network, n.wildcard))
    if (!matchA || !matchB || matchA.area !== matchB.area) continue
    const ridA = oA.routerId || adj.aPort.ip!
    const ridB = oB.routerId || adj.bPort.ip!
    devicesRt[adj.a.id].ospfNeighbors.push({ routerId: ridB, ip: adj.bPort.ip!, port: adj.aPort.id, area: matchA.area, state: 'FULL', role: 'BDR' })
    devicesRt[adj.b.id].ospfNeighbors.push({ routerId: ridA, ip: adj.aPort.ip!, port: adj.bPort.id, area: matchB.area, state: 'FULL', role: 'DR' })
  }

  // EIGRP neighbors
  for (const adj of adjacencies) {
    const eA = adj.a.config.eigrp
    const eB = adj.b.config.eigrp
    if (!eA || !eB || eA.asNumber !== eB.asNumber) continue
    devicesRt[adj.a.id].eigrpNeighbors.push({ ip: adj.bPort.ip!, port: adj.aPort.id, asNumber: eA.asNumber, state: 'UP' })
    devicesRt[adj.b.id].eigrpNeighbors.push({ ip: adj.aPort.ip!, port: adj.bPort.id, asNumber: eB.asNumber, state: 'UP' })
  }

  // BGP neighbors
  for (const d of l3Devices) {
    const bgp = d.config.bgp
    if (!bgp) continue
    for (const n of bgp.neighbors) {
      const peerDev = l3Devices.find(x => devHasIp(x, n.ip) !== null && x.config.bgp?.localAs === n.remoteAs)
      devicesRt[d.id].bgpNeighbors.push({
        ip: n.ip,
        remoteAs: n.remoteAs,
        state: peerDev ? 'Established' : 'Active',
        prefixes: peerDev?.config.bgp?.networks.length ?? 0,
      })
    }
  }

  // Lan truyền tuyến đường động (tối đa 6 vòng Bellman-Ford)
  const addRoute = (devId: string, route: DeviceRuntimeState['routingTable'][number]) => {
    const rt = devicesRt[devId].routingTable
    const existing = rt.find(r => r.prefix === route.prefix && r.mask === route.mask)
    if (!existing || route.ad < existing.ad || (route.ad === existing.ad && route.metric < existing.metric)) {
      if (existing) rt.splice(rt.indexOf(existing), 1)
      rt.push(route)
      return true
    }
    return false
  }

  for (let round = 0; round < 6; round++) {
    let changed = false
    for (const adj of adjacencies) {
      const propagate = (from: NetDevice, to: NetDevice, fromIp: string, toPortId: string, code: 'O' | 'D' | 'R', ad: number, cost: number) => {
        for (const r of devicesRt[from.id].routingTable) {
          if (r.code === 'L') continue
          if (addRoute(to.id, { code, prefix: r.prefix, mask: r.mask, ad, metric: r.metric + cost, nextHop: fromIp, port: toPortId })) {
            changed = true
          }
        }
      }
      if (devicesRt[adj.a.id].ospfNeighbors.some(n => n.ip === adj.bPort.ip && n.state === 'FULL')) {
        propagate(adj.a, adj.b, adj.aPort.ip!, adj.bPort.id, 'O', ADMIN_DIST.O, 10)
        propagate(adj.b, adj.a, adj.bPort.ip!, adj.aPort.id, 'O', ADMIN_DIST.O, 10)
      }
      if (devicesRt[adj.a.id].eigrpNeighbors.some(n => n.ip === adj.bPort.ip)) {
        propagate(adj.a, adj.b, adj.aPort.ip!, adj.bPort.id, 'D', ADMIN_DIST.D, 25600)
        propagate(adj.b, adj.a, adj.bPort.ip!, adj.aPort.id, 'D', ADMIN_DIST.D, 25600)
      }
      if (adj.a.config.rip && adj.b.config.rip) {
        propagate(adj.a, adj.b, adj.aPort.ip!, adj.bPort.id, 'R', ADMIN_DIST.R, 1)
        propagate(adj.b, adj.a, adj.bPort.ip!, adj.aPort.id, 'R', ADMIN_DIST.R, 1)
      }
    }
    // BGP
    for (const d of l3Devices) {
      const bgp = d.config.bgp
      if (!bgp) continue
      for (const bn of devicesRt[d.id].bgpNeighbors) {
        if (bn.state !== 'Established') continue
        const peer = l3Devices.find(x => devHasIp(x, bn.ip) !== null)
        if (!peer?.config.bgp) continue
        const ad = peer.config.bgp.localAs === bgp.localAs ? ADMIN_DIST.B_I : ADMIN_DIST.B_E
        for (const net of peer.config.bgp.networks) {
          if (addRoute(d.id, { code: 'B', prefix: net.prefix, mask: net.mask, ad, metric: 0, nextHop: bn.ip, port: findOutPortForNextHop(d, bn.ip) ?? '' })) {
            changed = true
          }
        }
      }
    }
    if (!changed) break
  }
}

function tryAcquireDhcpLease(
  doc: NetDoc,
  client: NetDevice,
  devicesRt: Record<string, DeviceRuntimeState>,
  linkStates: NetRuntimeSnapshot['linkStates'],
): DeviceRuntimeState['dhcpLease'] | null {
  // Tìm Server DHCP hoặc Router DHCP pool cùng broadcast domain hoặc qua ip helper-address
  for (const srv of doc.devices) {
    if (devicesRt[srv.id].bootState !== 'ready') continue
    const pools = [...(srv.config.dhcpPools ?? []), ...(srv.config.services?.dhcp.enabled ? srv.config.services.dhcp.pools : [])]
    if (!pools.length) continue
    const srvInfo = primaryIpOf(srv, devicesRt[srv.id])
    const pool = pools[0]
    const used = new Set<string>(Object.values(devicesRt).map(r => r.dhcpLease?.ip ?? '').filter(Boolean))
    for (const d of doc.devices) for (const p of d.ports) if (p.ip) used.add(p.ip)
    const ip = nextFreeIpInPool(pool.network, pool.mask, pool.startIp, used, srv.config.dhcpExcluded, pool.defaultRouter)
    if (ip) {
      devicesRt[srv.id].dhcpBindings.push({
        ip,
        mac: macToCisco(client.ports[0]?.mac ?? '02:00:00:00:00:01'),
        hostname: client.name,
        pool: pool.name,
        expiresAt: doc.simClockMs + (pool.leaseHours ?? 24) * 3600_000,
      })
      return {
        ip,
        mask: pool.mask,
        gateway: pool.defaultRouter,
        dns: pool.dnsServer,
        serverIp: srvInfo?.ip ?? pool.defaultRouter,
      }
    }
  }
  void linkStates
  return null
}

/** Longest Prefix Match trên bảng định tuyến của một Router / L3 Switch. */
function lookupRoute(rt: DeviceRuntimeState, dstIp: string): DeviceRuntimeState['routingTable'][number] | null {
  let best: DeviceRuntimeState['routingTable'][number] | null = null
  let bestPrefix = -1
  for (const r of rt.routingTable) {
    if (!ipInPrefix(dstIp, r.prefix, r.mask)) continue
    const plen = maskToPrefix(r.mask) ?? 0
    if (plen > bestPrefix || (plen === bestPrefix && best && (r.ad < best.ad || (r.ad === best.ad && r.metric < best.metric)))) {
      best = r
      bestPrefix = plen
    }
  }
  return best
}

function buildOsiLayers(
  proto: PduProtocol,
  srcMac: string,
  dstMac: string,
  vlan: number | undefined,
  srcIp: string,
  dstIp: string,
  ttl: number,
  portInfo?: string,
  appSummary?: string,
): OsiLayerDetail[] {
  const layers: OsiLayerDetail[] = [
    { layer: 1, name: 'Physical', summary: `Truyền bit qua cổng ${portInfo ?? 'eth'}`, fields: { port: portInfo ?? 'eth', status: 'UP' } },
    {
      layer: 2,
      name: vlan ? 'Ethernet II + 802.1Q' : 'Ethernet II',
      summary: `${macToCisco(srcMac)} → ${macToCisco(dstMac)}${vlan ? ` (VLAN ${vlan})` : ''}`,
      fields: { srcMac: macToCisco(srcMac), dstMac: macToCisco(dstMac), ...(vlan ? { dot1qVlan: vlan } : {}), etherType: proto === 'ARP' ? '0x0806' : '0x0800' },
    },
    {
      layer: 3,
      name: proto === 'ARP' ? 'ARP' : 'IPv4',
      summary: `${srcIp} → ${dstIp} (TTL=${ttl})`,
      fields: { version: 4, srcIp, dstIp, ttl, protocol: proto },
    },
  ]
  if (proto === 'TCP' || proto === 'HTTP' || proto === 'HTTPS' || proto === 'SSH' || proto === 'FTP' || proto === 'BGP') {
    const dstPort = proto === 'HTTP' ? 80 : proto === 'HTTPS' ? 443 : proto === 'SSH' ? 22 : proto === 'FTP' ? 21 : proto === 'BGP' ? 179 : 80
    layers.push({ layer: 4, name: 'TCP', summary: `Dst Port ${dstPort} (SYN/ACK/PSH)`, fields: { srcPort: 49152, dstPort, flags: 'ACK,PSH' } })
  } else if (proto === 'UDP' || proto === 'DNS' || proto === 'DHCP' || proto === 'TFTP' || proto === 'SYSLOG' || proto === 'NTP') {
    const dstPort = proto === 'DNS' ? 53 : proto === 'DHCP' ? 67 : proto === 'TFTP' ? 69 : proto === 'SYSLOG' ? 514 : proto === 'NTP' ? 123 : 53
    layers.push({ layer: 4, name: 'UDP', summary: `Dst Port ${dstPort}`, fields: { srcPort: 50001, dstPort } })
  }
  if (appSummary) {
    layers.push({ layer: 7, name: proto, summary: appSummary, fields: { payload: appSummary } })
  }
  return layers
}

export interface ProbeTraceResult {
  success: boolean
  rttMs: number
  summary: string
  steps: PduTraceStep[]
  dropReason?: string
  httpBody?: string
  resolvedIp?: string
  hops: string[]
}

const PROTO_COLORS: Record<string, string> = {
  ICMP: '#22c55e',
  ARP: '#eab308',
  DNS: '#38bdf8',
  HTTP: '#a855f7',
  HTTPS: '#7c3aed',
  SSH: '#06b6d4',
  DHCP: '#f97316',
  OSPF: '#ef4444',
  TCP: '#3b82f6',
}

/** Bơm một gói tin kiểm thử đầu-cuối (ICMP / DNS / HTTP / SSH) và sinh đủ các bước PDU 7 tầng OSI. */
export function traceEndToEndProbe(
  doc: NetDoc,
  snapshot: NetRuntimeSnapshot,
  srcDeviceId: string,
  target: string,
  protocol: 'ICMP' | 'DNS' | 'HTTP' | 'SSH' = 'ICMP',
): ProbeTraceResult {
  const devMap = new Map(doc.devices.map(d => [d.id, d]))
  const srcDev = devMap.get(srcDeviceId)
  if (!srcDev) return { success: false, rttMs: 0, summary: 'Không tìm thấy thiết bị nguồn.', steps: [], hops: [] }
  const srcRt = snapshot.devices[srcDev.id]
  if (!srcRt || srcRt.bootState !== 'ready') {
    return { success: false, rttMs: 0, summary: `${srcDev.name} chưa khởi động xong hoặc lỗi POST.`, steps: [], hops: [], dropReason: 'POST/Power fail' }
  }
  const srcIpInfo = primaryIpOf(srcDev, srcRt)
  if (!srcIpInfo) {
    return { success: false, rttMs: 0, summary: `${srcDev.name} chưa có địa chỉ IP.`, steps: [], hops: [], dropReason: 'No IP configured' }
  }

  let dstIp = target.trim()
  let resolvedIp: string | undefined
  let dnsSteps: PduTraceStep[] = []
  // Phân giải DNS nếu target là tên miền
  if (!/^\d+\.\d+\.\d+\.\d+$/.test(dstIp)) {
    const dnsSrvIp = srcIpInfo.dns
    const dnsSrv = dnsSrvIp ? doc.devices.find(d => devHasIp(d, dnsSrvIp) !== null && d.config.services?.dns.enabled) : undefined
    const rec = dnsSrv?.config.services?.dns.records.find(r => r.name.toLowerCase() === dstIp.toLowerCase() && r.type === 'A')
    if (!dnsSrv || !rec) {
      return {
        success: false,
        rttMs: 0,
        summary: !dnsSrvIp ? 'Chưa cấu hình DNS Server trên thiết bị.' : `DNS không phân giải được tên miền "${dstIp}".`,
        steps: [],
        hops: [],
        dropReason: 'DNS lookup failed',
      }
    }
    resolvedIp = rec.value
    const dnsProbe = traceEndToEndProbe(doc, snapshot, srcDeviceId, dnsSrvIp!, 'ICMP')
    dnsSteps = dnsProbe.steps.map(s => {
      const isReply = s.phase === 'reply'
      const isDelivered = s.phase === 'delivered'
      const typeLabel = isDelivered
        ? `DNS ${dstIp} → ${rec.value} ✓`
        : isReply
          ? `DNS Response ${dstIp} → ${rec.value}`
          : `DNS Query ${dstIp}`
      return { ...s, protocol: 'DNS' as const, color: PROTO_COLORS.DNS, typeLabel }
    })
    if (!dnsProbe.success) {
      return { success: false, rttMs: 0, summary: `Không kết nối được DNS Server (${dnsSrvIp}).`, steps: dnsSteps, hops: dnsProbe.hops, dropReason: dnsProbe.dropReason }
    }
    dstIp = rec.value
  }

  const dstDev = doc.devices.find(d => devHasIp(d, dstIp) !== null)
  const steps: PduTraceStep[] = [...dnsSteps]
  const traversedHops: { fromId: string; toId: string; linkId: string; outPort: string; inPort: string; vlan: number }[] = []
  const hops: string[] = []
  const pduId = `pdu-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
  let curId = srcDev.id
  let curIp = srcIpInfo.ip
  let natTranslated = false
  let ttl = 128
  let curVlan = 1
  let lastInPortId: string | undefined
  const visited = new Set<string>()
  const appDstPort = protocol === 'HTTP' ? 80 : protocol === 'SSH' ? 22 : undefined
  const protoL3: 'icmp' | 'tcp' = protocol === 'ICMP' ? 'icmp' : 'tcp'

  for (let stepIdx = 0; stepIdx < 24; stepIdx++) {
    const curDev = devMap.get(curId)!
    const curRt = snapshot.devices[curId]
    if (!curRt || curRt.bootState !== 'ready') {
      return { success: false, rttMs: 0, summary: `${curDev.name} đang tắt hoặc lỗi.`, steps, hops, dropReason: `${curDev.name} offline` }
    }

    // Kiểm tra đã tới đích chưa
    if (devHasIp(curDev, dstIp) !== null && curId !== srcDev.id) {
      // Kiểm tra dịch vụ ở đích
      if (protocol === 'HTTP' && !curDev.config.services?.http.enabled) {
        return { success: false, rttMs: stepIdx * 2, summary: `${curDev.name} (${dstIp}) không bật dịch vụ HTTP (Connection Refused).`, steps, hops, resolvedIp, dropReason: 'HTTP disabled' }
      }
      if (protocol === 'SSH' && !curDev.config.sshEnabled && curDev.category !== 'server') {
        return { success: false, rttMs: stepIdx * 2, summary: `${curDev.name} (${dstIp}) chưa bật SSH.`, steps, hops, resolvedIp, dropReason: 'SSH disabled' }
      }
      const httpBody = protocol === 'HTTP' ? (curDev.config.services?.http.pages['/'] ?? '<h1>200 OK</h1>') : undefined
      const replyLabel = protocol === 'HTTP' ? 'HTTP 200 OK' : protocol === 'SSH' ? 'SSH Handshake OK' : 'ICMP Echo Reply'
      // Phát các bước khứ hồi (return trip) ngược dọc theo các hop đã đi qua giống Cisco Packet Tracer
      for (let r = traversedHops.length - 1; r >= 0; r--) {
        const hop = traversedHops[r]
        const fromDev = devMap.get(hop.toId)
        const toDev = devMap.get(hop.fromId)
        steps.push({
          id: `${pduId}-${steps.length}`,
          pduId,
          timeMs: doc.simClockMs + steps.length * 100,
          protocol,
          atDeviceId: hop.toId,
          nextDeviceId: hop.fromId,
          linkId: hop.linkId,
          inPort: hop.outPort,
          outPort: hop.inPort,
          srcLabel: curDev.name,
          dstLabel: srcDev.name,
          typeLabel: replyLabel,
          color: PROTO_COLORS[protocol] ?? '#22c55e',
          dropped: false,
          phase: 'reply',
          inLayers: buildOsiLayers(protocol, fromDev?.ports[0]?.mac ?? '', toDev?.ports[0]?.mac ?? '', hop.vlan, dstIp, curIp, 128 - (traversedHops.length - 1 - r), 'in', replyLabel),
          outLayers: buildOsiLayers(protocol, fromDev?.ports[0]?.mac ?? '', toDev?.ports[0]?.mac ?? '', hop.vlan, dstIp, curIp, 128 - (traversedHops.length - r), hop.inPort, replyLabel),
          decisionNotes: [`Phản hồi ${replyLabel} đi từ ${fromDev?.name ?? hop.toId} → ${toDev?.name ?? hop.fromId} qua liên kết ${hop.linkId}.`],
        })
      }
      steps.push({
        id: `${pduId}-${steps.length}`,
        pduId,
        timeMs: doc.simClockMs + steps.length * 100,
        protocol,
        atDeviceId: srcDev.id,
        srcLabel: curDev.name,
        dstLabel: srcDev.name,
        typeLabel: `${replyLabel} ✓`,
        color: PROTO_COLORS[protocol] ?? '#22c55e',
        dropped: false,
        phase: 'delivered',
        inLayers: buildOsiLayers(protocol, curDev.ports[0]?.mac ?? '', srcDev.ports[0]?.mac ?? '', curVlan, dstIp, curIp, 128, 'in', `${replyLabel} received`),
        outLayers: [],
        decisionNotes: [`Gói tin khứ hồi đã về tới ${srcDev.name} — Giao dịch hoàn tất thành công (Successful).`],
      })
      return {
        success: true,
        rttMs: Math.max(1, stepIdx * 2),
        summary: protocol === 'HTTP'
          ? `HTTP 200 OK từ ${curDev.name} (${dstIp})`
          : protocol === 'SSH'
            ? `Kết nối SSH tới ${curDev.name} (${dstIp}) sẵn sàng.`
            : `Reply from ${dstIp}: bytes=32 time=${Math.max(1, stepIdx * 2)}ms TTL=${ttl}`,
        steps,
        hops,
        resolvedIp,
        httpBody,
      }
    }

    if (curId === srcDev.id && devHasIp(curDev, dstIp) !== null) {
      return { success: true, rttMs: 1, summary: `Reply from ${dstIp}: loopback time<1ms TTL=128`, steps, hops, resolvedIp }
    }

    const visitKey = `${curId}:${curVlan}`
    if (visited.has(visitKey)) {
      return { success: false, rttMs: 0, summary: 'Phát hiện vòng lặp định tuyến (Routing Loop)!', steps, hops, resolvedIp, dropReason: 'Routing loop' }
    }
    visited.add(visitKey)

    // Xử lý End-Device nguồn: xác định đích cùng subnet hay đẩy sang Default Gateway
    let nextTargetIp = dstIp
    if (curDev.category === 'pc' || curDev.category === 'laptop' || curDev.category === 'server' || curDev.category === 'ip-phone' || curDev.category === 'printer') {
      if (curId !== srcDev.id) {
        return { success: false, rttMs: 0, summary: `Request timed out tại ${curDev.name}.`, steps, hops, resolvedIp, dropReason: 'Not a router' }
      }
      if (!sameSubnet(srcIpInfo.ip, dstIp, srcIpInfo.mask)) {
        if (!srcIpInfo.gateway) {
          return { success: false, rttMs: 0, summary: `${curDev.name} chưa cấu hình Default Gateway để đi tới ${dstIp}.`, steps, hops, resolvedIp, dropReason: 'No default gateway' }
        }
        nextTargetIp = srcIpInfo.gateway
      }
      const nextHopPort = srcDev.ports.find(p => p.media !== 'console' && p.media !== 'power' && curRt.portStates[p.id]?.status === 'up')
      if (!nextHopPort) {
        return { success: false, rttMs: 0, summary: `Cổng mạng của ${curDev.name} đang down.`, steps, hops, resolvedIp, dropReason: 'Source link down' }
      }
      const peer = getPeerLink(doc, curDev.id, nextHopPort.id)
      if (!peer) {
        // Hỗ trợ kết nối không dây 802.11 (Laptop/PC Wi-Fi -> LAP-1142N / WRT300N)
        if (nextHopPort.media === 'wifi') {
          const wifi = findWirelessAssociations(doc).find(w => w.clientId === curDev.id && w.securityOk)
          if (wifi) {
            const wifiLinkId = `wifi-${curDev.id}-${wifi.apId}`
            steps.push({
              id: `${pduId}-${steps.length}`,
              pduId,
              timeMs: doc.simClockMs + steps.length * 100,
              protocol,
              atDeviceId: curDev.id,
              nextDeviceId: wifi.apId,
              linkId: wifiLinkId,
              outPort: nextHopPort.id,
              srcLabel: srcDev.name,
              dstLabel: dstDev?.name ?? dstIp,
              typeLabel: `${protocol === 'ICMP' ? 'ICMP Echo Request' : protocol} (Wi-Fi ${wifi.ssid})`,
              color: PROTO_COLORS[protocol] ?? '#22c55e',
              dropped: false,
              phase: 'request',
              inLayers: [],
              outLayers: buildOsiLayers(protocol, nextHopPort.mac, 'FF:FF:FF:FF:FF:FF', undefined, curIp, dstIp, ttl, nextHopPort.id, `${protocol} Wi-Fi (${wifi.rssi} dBm) -> ${nextTargetIp}`),
              decisionNotes: [`Gửi khung 802.11 qua SSID "${wifi.ssid}" (${wifi.rssi} dBm) tới AP.`],
            })
            traversedHops.push({ fromId: curDev.id, toId: wifi.apId, linkId: wifiLinkId, outPort: nextHopPort.id, inPort: 'Dot11Radio0', vlan: curVlan })
            curId = wifi.apId
            lastInPortId = 'Dot11Radio0'
            continue
          }
          return { success: false, rttMs: 0, summary: `${curDev.name} chưa kết nối Wi-Fi hợp lệ (SSID/WPA2/RADIUS).`, steps, hops, resolvedIp, dropReason: 'Wi-Fi not associated' }
        }
        return { success: false, rttMs: 0, summary: `${curDev.name} chưa cắm cáp.`, steps, hops, resolvedIp, dropReason: 'Disconnected' }
      }
      steps.push({
        id: `${pduId}-${steps.length}`,
        pduId,
        timeMs: doc.simClockMs + steps.length * 100,
        protocol,
        atDeviceId: curDev.id,
        nextDeviceId: peer.peerId,
        linkId: peer.link.id,
        outPort: nextHopPort.id,
        srcLabel: srcDev.name,
        dstLabel: dstDev?.name ?? dstIp,
        typeLabel: protocol === 'ICMP' ? 'ICMP Echo Request' : protocol,
        color: PROTO_COLORS[protocol] ?? '#22c55e',
        dropped: false,
        phase: 'request',
        inLayers: [],
        outLayers: buildOsiLayers(protocol, nextHopPort.mac, 'FF:FF:FF:FF:FF:FF', undefined, curIp, dstIp, ttl, nextHopPort.id, `${protocol} Request -> ${nextTargetIp}`),
        decisionNotes: [sameSubnet(srcIpInfo.ip, dstIp, srcIpInfo.mask) ? `Đích ${dstIp} cùng subnet — gửi trực tiếp.` : `Đích ${dstIp} khác subnet — chuyển tới Gateway ${nextTargetIp}.`],
      })
      traversedHops.push({ fromId: curDev.id, toId: peer.peerId, linkId: peer.link.id, outPort: nextHopPort.id, inPort: peer.peerPortId, vlan: curVlan })
      curId = peer.peerId
      lastInPortId = peer.peerPortId
      continue
    }

    // Xử lý Access Point (chuyển tiếp cầu nối Wi-Fi ↔ cổng Uplink dây)
    if (curDev.category === 'access-point') {
      const assocList = findWirelessAssociations(doc).filter(w => w.apId === curDev.id && w.securityOk)
      const targetWifi = assocList.find(w => {
        const cl = devMap.get(w.clientId)
        return cl && devHasIp(cl, dstIp) !== null && w.clientId !== srcDev.id
      })
      if (targetWifi) {
        const wifiLinkId = `wifi-${curDev.id}-${targetWifi.clientId}`
        steps.push({
          id: `${pduId}-${steps.length}`,
          pduId,
          timeMs: doc.simClockMs + steps.length * 100,
          protocol,
          atDeviceId: curDev.id,
          nextDeviceId: targetWifi.clientId,
          linkId: wifiLinkId,
          outPort: 'Dot11Radio0',
          srcLabel: srcDev.name,
          dstLabel: dstDev?.name ?? dstIp,
          typeLabel: `AP Bridge → Wi-Fi`,
          color: PROTO_COLORS[protocol] ?? '#22c55e',
          dropped: false,
          phase: 'request',
          inLayers: buildOsiLayers(protocol, '', '', curVlan, curIp, dstIp, ttl, lastInPortId ?? 'in'),
          outLayers: buildOsiLayers(protocol, curDev.ports[0]?.mac ?? '', '', curVlan, curIp, dstIp, ttl, 'Dot11Radio0'),
          decisionNotes: [`AP ${curDev.name} chuyển tiếp gói tới Wi-Fi client (${targetWifi.ssid}).`],
        })
        traversedHops.push({ fromId: curDev.id, toId: targetWifi.clientId, linkId: wifiLinkId, outPort: 'Dot11Radio0', inPort: 'Wireless0', vlan: curVlan })
        curId = targetWifi.clientId
        lastInPortId = 'Wireless0'
        continue
      }
      const uplinkPort = curDev.ports.find(p => p.media !== 'wifi' && p.media !== 'power' && p.media !== 'console' && curRt.portStates[p.id]?.status === 'up')
      const upPeer = uplinkPort ? getPeerLink(doc, curDev.id, uplinkPort.id) : null
      if (!uplinkPort || !upPeer) {
        return { success: false, rttMs: 0, summary: `AP ${curDev.name} chưa nối uplink về Switch.`, steps, hops, resolvedIp, dropReason: 'AP uplink disconnected' }
      }
      steps.push({
        id: `${pduId}-${steps.length}`,
        pduId,
        timeMs: doc.simClockMs + steps.length * 100,
        protocol,
        atDeviceId: curDev.id,
        nextDeviceId: upPeer.peerId,
        linkId: upPeer.link.id,
        outPort: uplinkPort.id,
        srcLabel: srcDev.name,
        dstLabel: dstDev?.name ?? dstIp,
        typeLabel: `AP Bridge → ${uplinkPort.id}`,
        color: PROTO_COLORS[protocol] ?? '#22c55e',
        dropped: false,
        phase: 'request',
        inLayers: buildOsiLayers(protocol, '', '', curVlan, curIp, dstIp, ttl, lastInPortId ?? 'Dot11Radio0'),
        outLayers: buildOsiLayers(protocol, uplinkPort.mac, '', curVlan, curIp, dstIp, ttl, uplinkPort.id),
        decisionNotes: [`AP ${curDev.name} chuyển tiếp khung 802.11 sang uplink ${uplinkPort.id}.`],
      })
      traversedHops.push({ fromId: curDev.id, toId: upPeer.peerId, linkId: upPeer.link.id, outPort: uplinkPort.id, inPort: upPeer.peerPortId, vlan: curVlan })
      curId = upPeer.peerId
      lastInPortId = upPeer.peerPortId
      continue
    }

    // Xử lý Switch L2 (hoặc Switch L3 đóng vai trò L2 / chuyển lên L3 khi khác subnet SVI hoặc cổng routed)
    if (curDev.category === 'switch-l2' || curDev.category === 'switch-l3') {
      const inPortObj = lastInPortId ? curDev.ports.find(p => p.id === lastInPortId) : undefined
      // Đọc VLAN tag thật của cổng access khi gói tin mới đi vào Switch
      if (inPortObj && inPortObj.switchportMode !== 'trunk' && inPortObj.switchportMode !== 'routed') {
        curVlan = inPortObj.accessVlan ?? 1
      }
      const l3RoutingEnabled = curDev.category === 'switch-l3' && curDev.config.ipRouting !== false
      const inIsRouted = l3RoutingEnabled && inPortObj?.switchportMode === 'routed'
      const sviForVlan = l3RoutingEnabled ? (curDev.config.svis ?? []).find(s => s.vlan === curVlan && s.ip && s.mask && !s.shutdown) : undefined
      const needsSviRouting = Boolean(sviForVlan && !sameSubnet(sviForVlan.ip, dstIp, sviForVlan.mask))
      const onSvi = devHasIp(curDev, dstIp) !== null
      if (!onSvi && !inIsRouted && !needsSviRouting) {
        // BFS tìm đường ra thiết bị kế tiếp có thể nhận đích (L2 forwarding trong VLAN)
        const nextHop = findNextL2OrRouterHop(doc, snapshot, curDev, curVlan, dstIp, visited)
        if (!nextHop) {
          return { success: false, rttMs: 0, summary: `${curDev.name} không tìm thấy đường tới ${dstIp} trên VLAN ${curVlan}.`, steps, hops, resolvedIp, dropReason: 'L2 unreachable / VLAN mismatch' }
        }
        curVlan = nextHop.vlan
        steps.push({
          id: `${pduId}-${steps.length}`,
          pduId,
          timeMs: doc.simClockMs + steps.length * 100,
          protocol,
          atDeviceId: curDev.id,
          nextDeviceId: nextHop.nextDeviceId,
          linkId: nextHop.linkId,
          outPort: nextHop.outPort,
          srcLabel: srcDev.name,
          dstLabel: dstDev?.name ?? dstIp,
          typeLabel: `L2 Switch VLAN ${curVlan}`,
          color: PROTO_COLORS[protocol] ?? '#22c55e',
          dropped: false,
          phase: 'request',
          inLayers: buildOsiLayers(protocol, srcDev.ports[0]?.mac ?? '', curDev.ports[0]?.mac ?? '', curVlan, curIp, dstIp, ttl, lastInPortId ?? 'in'),
          outLayers: buildOsiLayers(protocol, curDev.ports[0]?.mac ?? '', '02:00:00:00:00:00', curVlan, curIp, dstIp, ttl, nextHop.outPort),
          decisionNotes: [`Chuyển mạch khung tin trong VLAN ${curVlan} qua cổng ${nextHop.outPort}.`],
        })
        const peerLinkInfo = getPeerLink(doc, curDev.id, nextHop.outPort)
        traversedHops.push({ fromId: curDev.id, toId: nextHop.nextDeviceId, linkId: nextHop.linkId, outPort: nextHop.outPort, inPort: peerLinkInfo?.peerPortId ?? 'in', vlan: curVlan })
        curId = nextHop.nextDeviceId
        lastInPortId = peerLinkInfo?.peerPortId
        continue
      }
    }

    // Kiểm tra ACL inbound trên cổng vào / subinterface vào của thiết bị L3
    if (lastInPortId) {
      const inPortObj = curDev.ports.find(p => p.id === lastInPortId)
      const inSub = inPortObj?.subInterfaces?.find(s => s.vlan === curVlan)
      const inAclName = inSub?.aclIn ?? inPortObj?.aclIn
      if (inAclName) {
        const aclRes = evaluateAcl(findAcl(curDev, inAclName), protoL3, curIp, dstIp, appDstPort)
        if (!aclRes.permit) {
          steps.push({
            id: `${pduId}-${steps.length}`,
            pduId,
            timeMs: doc.simClockMs + steps.length * 100,
            protocol,
            atDeviceId: curDev.id,
            srcLabel: srcDev.name,
            dstLabel: dstDev?.name ?? dstIp,
            typeLabel: 'Blocked by ACL',
            color: '#ef4444',
            dropped: true,
            phase: 'dropped',
            dropReason: `Bị chặn bởi ACL "${inAclName}" (in) trên ${curDev.name}:${inSub?.id ?? inPortObj?.id ?? lastInPortId}.`,
            inLayers: buildOsiLayers(protocol, '', '', curVlan, curIp, dstIp, ttl, lastInPortId),
            outLayers: [],
            decisionNotes: [`ACL ${inAclName} (inbound) từ chối ${curIp} -> ${dstIp}.`],
          })
          return { success: false, rttMs: 0, summary: `Bị chặn bởi ACL "${inAclName}" tại ${curDev.name}.`, steps, hops, resolvedIp, dropReason: `ACL ${inAclName}` }
        }
      }
    }

    // Xử lý Router / Firewall ASA / L3 Switch SVI (L3 Routing + ACL + NAT)
    const route = lookupRoute(curRt, dstIp)
    if (!route) {
      steps.push({
        id: `${pduId}-${steps.length}`,
        pduId,
        timeMs: doc.simClockMs + steps.length * 100,
        protocol,
        atDeviceId: curDev.id,
        srcLabel: srcDev.name,
        dstLabel: dstDev?.name ?? dstIp,
        typeLabel: 'Destination Unreachable',
        color: '#ef4444',
        dropped: true,
        phase: 'dropped',
        dropReason: `Router ${curDev.name} không có tuyến đường tới ${dstIp}.`,
        inLayers: buildOsiLayers(protocol, '', '', undefined, curIp, dstIp, ttl, 'in'),
        outLayers: [],
        decisionNotes: [`Bảng định tuyến ${curDev.name} không khớp tiền tố nào cho ${dstIp}.`],
      })
      return { success: false, rttMs: 0, summary: `Reply from ${curDev.name}: Destination host unreachable.`, steps, hops, resolvedIp, dropReason: `No route on ${curDev.name}` }
    }

    hops.push(curDev.name)
    ttl--
    if (ttl <= 0) {
      return { success: false, rttMs: 0, summary: 'TTL expired in transit.', steps, hops, resolvedIp, dropReason: 'TTL=0' }
    }

    const effectiveRoutePort = route.port || findOutPortForNextHop(curDev, route.nextHop) || ''
    // Xử lý định tuyến qua SVI (Vlan10, Vlan20...) trên Switch L3
    if (effectiveRoutePort.startsWith('Vlan')) {
      const targetVlan = Number(effectiveRoutePort.slice(4))
      curVlan = targetVlan
      const nextHop = findNextL2OrRouterHop(doc, snapshot, curDev, targetVlan, dstIp, visited)
      if (!nextHop) {
        return { success: false, rttMs: 0, summary: `${curDev.name} không tìm thấy cổng thuộc VLAN ${targetVlan} tới ${dstIp}.`, steps, hops, resolvedIp, dropReason: `SVI Vlan${targetVlan} unreachable` }
      }
      steps.push({
        id: `${pduId}-${steps.length}`,
        pduId,
        timeMs: doc.simClockMs + steps.length * 100,
        protocol,
        atDeviceId: curDev.id,
        nextDeviceId: nextHop.nextDeviceId,
        linkId: nextHop.linkId,
        outPort: nextHop.outPort,
        srcLabel: srcDev.name,
        dstLabel: dstDev?.name ?? dstIp,
        typeLabel: `SVI Route Vlan${targetVlan}`,
        color: PROTO_COLORS[protocol] ?? '#22c55e',
        dropped: false,
        phase: 'request',
        inLayers: buildOsiLayers(protocol, '', '', targetVlan, srcIpInfo.ip, dstIp, ttl + 1, lastInPortId ?? 'in'),
        outLayers: buildOsiLayers(protocol, curDev.ports[0]?.mac ?? '', '02:00:00:00:00:00', targetVlan, curIp, dstIp, ttl, nextHop.outPort),
        decisionNotes: [`L3 Switch định tuyến [${route.code}] ${route.prefix}/${maskToPrefix(route.mask) ?? 0} → Vlan${targetVlan} (xuất qua ${nextHop.outPort}).`],
      })
      const peerLinkInfo = getPeerLink(doc, curDev.id, nextHop.outPort)
      traversedHops.push({ fromId: curDev.id, toId: nextHop.nextDeviceId, linkId: nextHop.linkId, outPort: nextHop.outPort, inPort: peerLinkInfo?.peerPortId ?? 'in', vlan: targetVlan })
      curId = nextHop.nextDeviceId
      lastInPortId = peerLinkInfo?.peerPortId
      continue
    }

    const outPortName = effectiveRoutePort.split('.')[0]
    const outPortObj = curDev.ports.find(p => p.id === outPortName)
    const subMatch = effectiveRoutePort.match(/\.(\d+)$/)
    const outSub = subMatch ? outPortObj?.subInterfaces?.find(s => s.id === effectiveRoutePort || s.vlan === Number(subMatch[1])) : undefined
    const outAclName = outSub?.aclOut ?? outPortObj?.aclOut
    // Kiểm tra ACL outbound trên subinterface / cổng ra
    if (outAclName) {
      const aclRes = evaluateAcl(findAcl(curDev, outAclName), protoL3, curIp, dstIp, appDstPort)
      if (!aclRes.permit) {
        steps.push({
          id: `${pduId}-${steps.length}`,
          pduId,
          timeMs: doc.simClockMs + steps.length * 100,
          protocol,
          atDeviceId: curDev.id,
          srcLabel: srcDev.name,
          dstLabel: dstDev?.name ?? dstIp,
          typeLabel: 'Blocked by ACL',
          color: '#ef4444',
          dropped: true,
          phase: 'dropped',
          dropReason: `Bị chặn bởi ACL "${outAclName}" trên ${curDev.name}:${outSub?.id ?? outPortObj?.id ?? effectiveRoutePort}.`,
          inLayers: buildOsiLayers(protocol, '', '', curVlan, curIp, dstIp, ttl, 'in'),
          outLayers: [],
          decisionNotes: [`ACL ${outAclName} từ chối ${curIp} -> ${dstIp}.`],
        })
        return { success: false, rttMs: 0, summary: `Bị chặn bởi ACL "${outAclName}" tại ${curDev.name}.`, steps, hops, resolvedIp, dropReason: `ACL ${outAclName}` }
      }
    }

    // Kiểm tra PAT Overload
    if ((outSub?.natRole ?? outPortObj?.natRole) === 'outside' && curDev.config.nat?.overload?.outPort === outPortObj?.id && outPortObj?.ip && !natTranslated) {
      const oldIp = curIp
      curIp = outPortObj.ip
      natTranslated = true
      curRt.natTranslations.push({ proto: protoL3.toUpperCase(), insideGlobal: `${curIp}:40001`, insideLocal: `${oldIp}:49152`, outsideLocal: dstIp, outsideGlobal: dstIp })
    }

    // Lấy thiết bị kế tiếp trên cổng outPortObj (hoặc đi theo subnet / subinterface)
    const nextPeer = outPortObj ? getPeerLink(doc, curDev.id, outPortObj.id) : null
    if (!nextPeer) {
      return { success: false, rttMs: 0, summary: `Không có cáp ra ở ${curDev.name}:${effectiveRoutePort}.`, steps, hops, resolvedIp, dropReason: 'Out port unlinked' }
    }
    if (subMatch) curVlan = Number(subMatch[1])

    steps.push({
      id: `${pduId}-${steps.length}`,
      pduId,
      timeMs: doc.simClockMs + steps.length * 100,
      protocol,
      atDeviceId: curDev.id,
      nextDeviceId: nextPeer.peerId,
      linkId: nextPeer.link.id,
      outPort: effectiveRoutePort,
      srcLabel: srcDev.name,
      dstLabel: dstDev?.name ?? dstIp,
      typeLabel: `Route ${route.code} via ${route.nextHop}`,
      color: PROTO_COLORS[protocol] ?? '#22c55e',
      dropped: false,
      phase: 'request',
      inLayers: buildOsiLayers(protocol, '', '', curVlan, srcIpInfo.ip, dstIp, ttl + 1, 'in'),
      outLayers: buildOsiLayers(protocol, outPortObj?.mac ?? '', '02:00:00:00:00:00', curVlan, curIp, dstIp, ttl, effectiveRoutePort),
      decisionNotes: [
        `Khớp route [${route.code}] ${route.prefix}/${maskToPrefix(route.mask) ?? 0} (AD=${route.ad}) -> ${effectiveRoutePort}`,
        ...(natTranslated ? [`PAT dịch địa chỉ nguồn -> ${curIp}`] : []),
      ],
    })
    traversedHops.push({ fromId: curDev.id, toId: nextPeer.peerId, linkId: nextPeer.link.id, outPort: effectiveRoutePort, inPort: nextPeer.peerPortId, vlan: curVlan })
    curId = nextPeer.peerId
    lastInPortId = nextPeer.peerPortId
  }

  return { success: false, rttMs: 0, summary: 'Request timed out (vượt quá số hop tối đa).', steps, hops, resolvedIp, dropReason: 'Max hops' }
}

function findNextL2OrRouterHop(
  doc: NetDoc,
  snapshot: NetRuntimeSnapshot,
  sw: NetDevice,
  vlan: number,
  dstIp: string,
  visited: Set<string>,
): { nextDeviceId: string; outPort: string; linkId: string; vlan: number } | null {
  const devMap = new Map(doc.devices.map(d => [d.id, d]))
  const wifiAssoc = findWirelessAssociations(doc).filter(w => w.securityOk)

  // Priority 1: BFS trên toàn miền broadcast L2 của VLAN (Switch + AP + Wi-Fi) để tìm đường tới dstIp
  interface BfsNode { devId: string; vlan: number; firstHop: { nextDeviceId: string; outPort: string; linkId: string; vlan: number } }
  const seen = new Set<string>([`${sw.id}:${vlan}`])
  const queue: BfsNode[] = []
  let bestL3Active: BfsNode['firstHop'] | null = null
  let bestL3Fallback: BfsNode['firstHop'] | null = null
  let bestSwitchFallback: BfsNode['firstHop'] | null = null

  for (const p of sw.ports) {
    const st = snapshot.devices[sw.id]?.portStates[p.id]?.status
    if (st !== 'up') continue
    if (p.switchportMode === 'routed') continue
    const peer = getPeerLink(doc, sw.id, p.id)
    if (!peer || !snapshot.linkStates[peer.link.id]?.up) continue
    const isTrunk = p.switchportMode === 'trunk'
    if (isTrunk && !vlanAllowedOnTrunk(vlan, p.trunkAllowedVlans)) continue
    if (!isTrunk && (p.accessVlan ?? 1) !== vlan) continue

    const pd = devMap.get(peer.peerId)
    if (!pd) continue
    const hop = { nextDeviceId: pd.id, outPort: p.id, linkId: peer.link.id, vlan }
    if (devHasIp(pd, dstIp) !== null && !visited.has(`${pd.id}:${vlan}`)) return hop

    // Kiểm tra Wi-Fi client gắn trực tiếp vào AP nối ở cổng này
    if (pd.category === 'access-point') {
      const hasWifiDst = wifiAssoc.some(w => {
        if (w.apId !== pd.id) return false
        const cl = devMap.get(w.clientId)
        return Boolean(cl && devHasIp(cl, dstIp) !== null)
      })
      if (hasWifiDst && !visited.has(`${pd.id}:${vlan}`)) return hop
    }

    if (pd.category === 'router' || pd.category === 'firewall-asa' || pd.category === 'switch-l3' || pd.category === 'wireless-router') {
      if (!visited.has(`${pd.id}:${vlan}`)) {
        const peerHsrp = snapshot.devices[pd.id]?.hsrpStates[peer.peerPortId]?.state
        if (peerHsrp === 'Active' && !bestL3Active) bestL3Active = hop
        else if (!bestL3Fallback) bestL3Fallback = hop
      }
      // Switch L3 cũng có thể là cầu L2 nếu đi tiếp trong cùng VLAN
      if (pd.category === 'switch-l3' && !seen.has(`${pd.id}:${vlan}`)) {
        seen.add(`${pd.id}:${vlan}`)
        queue.push({ devId: pd.id, vlan, firstHop: hop })
      }
    } else if (pd.category === 'switch-l2' && !visited.has(`${pd.id}:${vlan}`)) {
      if (!bestSwitchFallback) bestSwitchFallback = hop
      if (!seen.has(`${pd.id}:${vlan}`)) {
        seen.add(`${pd.id}:${vlan}`)
        queue.push({ devId: pd.id, vlan, firstHop: hop })
      }
    }
  }

  while (queue.length > 0) {
    const cur = queue.shift()!
    const curDev = devMap.get(cur.devId)
    if (!curDev) continue
    for (const p of curDev.ports) {
      const st = snapshot.devices[curDev.id]?.portStates[p.id]?.status
      if (st !== 'up' || p.switchportMode === 'routed') continue
      const peer = getPeerLink(doc, curDev.id, p.id)
      if (!peer || !snapshot.linkStates[peer.link.id]?.up) continue
      const isTrunk = p.switchportMode === 'trunk'
      if (isTrunk && !vlanAllowedOnTrunk(cur.vlan, p.trunkAllowedVlans)) continue
      if (!isTrunk && (p.accessVlan ?? 1) !== cur.vlan) continue
      const pd = devMap.get(peer.peerId)
      if (!pd) continue
      if (devHasIp(pd, dstIp) !== null && !visited.has(`${pd.id}:${cur.vlan}`)) return cur.firstHop
      if (pd.category === 'access-point') {
        const hasWifiDst = wifiAssoc.some(w => {
          if (w.apId !== pd.id) return false
          const cl = devMap.get(w.clientId)
          return Boolean(cl && devHasIp(cl, dstIp) !== null)
        })
        if (hasWifiDst) return cur.firstHop
      }
      if ((pd.category === 'router' || pd.category === 'firewall-asa' || pd.category === 'wireless-router') && !visited.has(`${pd.id}:${cur.vlan}`)) {
        const peerHsrp = snapshot.devices[pd.id]?.hsrpStates[peer.peerPortId]?.state
        if (peerHsrp === 'Active' && !bestL3Active) bestL3Active = cur.firstHop
        else if (!bestL3Fallback) bestL3Fallback = cur.firstHop
      }
      if ((pd.category === 'switch-l2' || pd.category === 'switch-l3') && !seen.has(`${pd.id}:${cur.vlan}`)) {
        seen.add(`${pd.id}:${cur.vlan}`)
        queue.push({ devId: pd.id, vlan: cur.vlan, firstHop: cur.firstHop })
      }
    }
  }

  // Priority 2: Đích không nằm cùng VLAN L2 → ưu tiên Active HSRP Gateway, rồi Router/ASA/L3 bất kỳ, rồi Switch
  return bestL3Active ?? bestL3Fallback ?? bestSwitchFallback
}

export function formatPrefixMask(prefix: string, mask: string): string {
  return `${prefix}/${maskToPrefix(mask) ?? 0} (${prefixToMask(maskToPrefix(mask) ?? 0)})`
}

export function createSimplePduEnvelope(step: PduTraceStep): PduEnvelope {
  return {
    id: step.id,
    protocol: step.protocol,
    srcDeviceId: step.atDeviceId,
    dstDeviceId: step.nextDeviceId ?? step.atDeviceId,
    currentDeviceId: step.atDeviceId,
    nextDeviceId: step.nextDeviceId,
    linkId: step.linkId,
    progress: 0.45,
    color: step.color,
    status: step.dropped ? 'dropped' : 'in-flight',
    label: step.protocol,
  }
}
