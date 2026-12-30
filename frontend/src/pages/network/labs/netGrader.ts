// Trình chấm điểm tự động đa tầng (tương đương Activity Wizard .pka của Cisco Packet Tracer):
// Chấm phần cứng Server (CPU/RAM/RAID/NIC/PSU/POST), vị trí Rack, đấu cáp, trạng thái giao thức L2/L3,
// dịch vụ Server và kiểm thử đầu-cuối (ICMP/DNS/HTTP/SSH + Negative Security Probe cho ACL/Firewall).
import { computeNetworkState, traceEndToEndProbe } from '../engine/netEngineCore'
import { evaluateServerPost } from '../engine/hardwareEngine'
import type { GradeReport, GradeResultItem, LabGradeCheck, NetDoc } from '../model/netTypes'

export function gradeNetDoc(doc: NetDoc, checksOverride?: LabGradeCheck[]): GradeReport {
  const checks = checksOverride ?? doc.checks ?? []
  const snap = computeNetworkState(doc)
  const devMap = new Map(doc.devices.map(d => [d.id, d]))
  const items: GradeResultItem[] = []

  for (const c of checks) {
    const dev = c.deviceId ? devMap.get(c.deviceId) : undefined
    const target = c.targetId ? devMap.get(c.targetId) : undefined
    const rt = dev ? snap.devices[dev.id] : undefined
    const p = c.params ?? {}
    let pass = false
    let detail = ''

    switch (c.kind) {
      case 'hardware_cpu': {
        const hw = dev?.serverBom ? evaluateServerPost(dev, doc.links) : null
        const need = Number(p.min ?? 1)
        pass = (hw?.cpuCount ?? 0) >= need
        detail = `${hw?.cpuCount ?? 0}/${need} CPU`
        break
      }
      case 'hardware_ram': {
        const hw = dev?.serverBom ? evaluateServerPost(dev, doc.links) : null
        const need = Number(p.minGb ?? 16)
        pass = (hw?.ramGb ?? 0) >= need
        detail = `${hw?.ramGb ?? 0}/${need} GB ECC`
        break
      }
      case 'hardware_raid': {
        const hw = dev?.serverBom ? evaluateServerPost(dev, doc.links) : null
        const needLevel = String(p.level ?? 'RAID1')
        const arr = hw?.raidStatuses.find(r => r.level === needLevel && (p.allowDegraded ? r.health !== 'FAILED' : r.health === 'OPTIMAL'))
        pass = Boolean(arr)
        detail = arr ? `${arr.level} (${arr.health}, ${arr.usableGb}GB)` : `Chưa có mảng ${needLevel} hợp lệ`
        break
      }
      case 'hardware_nic': {
        const minSpeed = Number(p.minSpeedMbps ?? 1000)
        const hit = dev?.ports.some(pt => pt.fromSlot?.startsWith('PCIe') && pt.speedMbps >= minSpeed)
        pass = Boolean(hit)
        detail = hit ? `Có cổng PCIe ≥ ${minSpeed}Mbps` : `Thiếu card PCIe NIC ≥ ${minSpeed}Mbps`
        break
      }
      case 'hardware_psu': {
        const need = Number(p.min ?? 2)
        const installed = dev?.serverBom?.psuBays.filter(b => b.partId !== null).length ?? 0
        pass = installed >= need
        detail = `${installed}/${need} PSU`
        break
      }
      case 'hardware_post': {
        const hw = dev?.serverBom ? evaluateServerPost(dev, doc.links) : null
        pass = Boolean(hw?.passed)
        detail = pass ? 'POST PASS' : (hw?.errors[0] ?? 'POST chưa đạt')
        break
      }
      case 'rack_mounted': {
        pass = Boolean(dev?.rackPlacement?.rackId)
        detail = pass ? `Tủ ${dev!.rackPlacement!.rackId} U${dev!.rackPlacement!.uStart}` : 'Chưa gắn vào tủ Rack'
        break
      }
      case 'link_exists': {
        pass = doc.links.some(l =>
          (l.endA.deviceId === c.deviceId && l.endB.deviceId === c.targetId) ||
          (l.endA.deviceId === c.targetId && l.endB.deviceId === c.deviceId))
        detail = pass ? 'Đã đấu dây' : 'Chưa đấu dây giữa 2 thiết bị'
        break
      }
      case 'port_up': {
        const portId = String(p.port ?? '')
        const st = portId ? rt?.portStates[portId]?.status : undefined
        pass = st === 'up'
        detail = st ? `${portId}: ${st}` : 'Chưa tìm thấy cổng'
        break
      }
      case 'vlan_exists': {
        const vid = Number(p.vlan ?? 10)
        pass = Boolean(dev?.config.vlans.some(v => v.id === vid))
        detail = pass ? `Có VLAN ${vid}` : `Thiếu VLAN ${vid}`
        break
      }
      case 'trunk_port': {
        const portId = String(p.port ?? '')
        const pt = dev?.ports.find(x => x.id === portId)
        pass = pt?.switchportMode === 'trunk'
        detail = pass ? `${portId} là trunk` : `${portId} chưa đặt mode trunk`
        break
      }
      case 'stp_root': {
        pass = Boolean(rt && Object.values(rt.stpRoles).some(r => r.role === 'DESG') && !Object.values(rt.stpRoles).some(r => r.role === 'ROOT'))
        detail = pass ? `${dev?.name} là Root Bridge` : `${dev?.name} chưa phải Root Bridge`
        break
      }
      case 'etherchannel_up': {
        const cnt = dev?.ports.filter(pt => pt.channelGroup !== null && pt.channelGroup !== undefined).length ?? 0
        pass = cnt >= Number(p.minPorts ?? 2)
        detail = `${cnt} cổng trong EtherChannel`
        break
      }
      case 'ospf_neighbor_full': {
        const full = rt?.ospfNeighbors.filter(n => n.state === 'FULL').length ?? 0
        pass = full >= Number(p.min ?? 1)
        detail = `${full} láng giềng OSPF FULL`
        break
      }
      case 'eigrp_neighbor': {
        const up = rt?.eigrpNeighbors.length ?? 0
        pass = up >= Number(p.min ?? 1)
        detail = `${up} láng giềng EIGRP UP`
        break
      }
      case 'bgp_established': {
        const est = rt?.bgpNeighbors.filter(n => n.state === 'Established').length ?? 0
        pass = est >= Number(p.min ?? 1)
        detail = `${est} phiên BGP Established`
        break
      }
      case 'hsrp_active': {
        pass = Boolean(rt && Object.values(rt.hsrpStates).some(h => h.state === 'Active'))
        detail = pass ? 'HSRP Active OK' : 'Chưa có cổng HSRP Active'
        break
      }
      case 'nat_configured': {
        pass = Boolean(dev?.config.nat?.overload || (dev?.config.nat?.statics?.length ?? 0) > 0)
        detail = pass ? 'Đã cấu hình NAT/PAT' : 'Chưa cấu hình NAT/PAT'
        break
      }
      case 'acl_configured': {
        pass = (dev?.config.acls.length ?? 0) > 0
        detail = pass ? `${dev!.config.acls.length} ACL` : 'Chưa cấu hình ACL'
        break
      }
      case 'service_enabled': {
        const svc = String(p.service ?? 'http') as keyof NonNullable<NonNullable<typeof dev>['config']['services']>
        pass = Boolean(dev?.config.services?.[svc]?.enabled)
        detail = pass ? `Dịch vụ ${svc.toUpperCase()} đang bật` : `Dịch vụ ${svc.toUpperCase()} đang tắt`
        break
      }
      case 'probe_ping': {
        const dst = String(p.ip ?? target?.ports.find(x => x.ip)?.ip ?? '')
        const res = dev && dst ? traceEndToEndProbe(doc, snap, dev.id, dst, 'ICMP') : null
        pass = Boolean(res?.success)
        detail = res?.summary ?? 'Thiếu đích ping'
        break
      }
      case 'probe_ping_blocked': {
        const dst = String(p.ip ?? target?.ports.find(x => x.ip)?.ip ?? '')
        const res = dev && dst ? traceEndToEndProbe(doc, snap, dev.id, dst, 'ICMP') : null
        pass = Boolean(res && !res.success && /acl|block/i.test(res.dropReason ?? ''))
        detail = pass ? `Đã chặn đúng: ${res?.dropReason}` : `Kỳ vọng bị ACL chặn nhưng kết quả: ${res?.summary}`
        break
      }
      case 'probe_dns': {
        const domain = String(p.domain ?? 'portal.dntu.local')
        const res = dev ? traceEndToEndProbe(doc, snap, dev.id, domain, 'ICMP') : null
        pass = Boolean(res?.success && res.resolvedIp)
        detail = res?.resolvedIp ? `${domain} -> ${res.resolvedIp}` : (res?.summary ?? 'DNS fail')
        break
      }
      case 'probe_http': {
        const dst = String(p.url ?? p.ip ?? target?.ports.find(x => x.ip)?.ip ?? '')
        const res = dev && dst ? traceEndToEndProbe(doc, snap, dev.id, dst, 'HTTP') : null
        pass = Boolean(res?.success)
        detail = res?.summary ?? 'HTTP fail'
        break
      }
      case 'probe_ssh': {
        const dst = String(p.ip ?? target?.ports.find(x => x.ip)?.ip ?? '')
        const res = dev && dst ? traceEndToEndProbe(doc, snap, dev.id, dst, 'SSH') : null
        pass = Boolean(res?.success)
        detail = res?.summary ?? 'SSH fail'
        break
      }
    }

    items.push({ id: c.id, desc: c.desc, weight: c.weight, pass, detail })
  }

  const totalWeight = items.reduce((s, i) => s + i.weight, 0)
  const earnedWeight = items.filter(i => i.pass).reduce((s, i) => s + i.weight, 0)
  const percent = totalWeight > 0 ? Math.round((earnedWeight / totalWeight) * 100) : 0
  return { totalWeight, earnedWeight, percent, passed: totalWeight > 0 && percent === 100, items, ranAt: Date.now() }
}
