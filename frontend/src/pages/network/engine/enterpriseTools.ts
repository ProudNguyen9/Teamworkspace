// Công cụ kỹ thuật triển khai hạ tầng doanh nghiệp:
// 1. Kiểm tra sức khỏe & cấu hình hệ thống (Diagnostics: Đạt / Cảnh báo / Lỗi — KHÔNG phải chấm điểm bài tập).
// 2. Xuất Hồ sơ Triển khai & Bàn giao Hạ tầng (BOM Server, Rack U, IPAM, Patch Schedule, running-config).
import { evaluateServerPost } from './hardwareEngine'
import { generateRunningConfig } from './iosCliParser'
import type { NetDoc, NetRuntimeSnapshot } from '../model/netTypes'

export type DiagnosticStatus = 'ok' | 'warn' | 'error'
export type DiagnosticCategory = 'Phần cứng Server' | 'Liên kết L1/L2' | 'Định tuyến & IP' | 'Bảo mật & Vận hành'

export interface DiagnosticItem {
  id: string
  category: DiagnosticCategory
  status: DiagnosticStatus
  title: string
  detail: string
}

export interface SystemDiagnosticsReport {
  checkedAt: number
  okCount: number
  warnCount: number
  errorCount: number
  items: DiagnosticItem[]
}

export function runSystemDiagnostics(doc: NetDoc, snapshot: NetRuntimeSnapshot): SystemDiagnosticsReport {
  const items: DiagnosticItem[] = []
  const devMap = new Map(doc.devices.map(d => [d.id, d]))

  // 1. Phần cứng Server (POST, RAID, PSU dự phòng)
  const servers = doc.devices.filter(d => d.serverBom)
  for (const srv of servers) {
    const post = evaluateServerPost(srv, doc.links)
    if (!srv.powerOn) {
      items.push({ id: `srv-pwr-${srv.id}`, category: 'Phần cứng Server', status: 'warn', title: `${srv.name}: Đang tắt nguồn`, detail: 'Cần bật nguồn để kiểm định POST và chạy dịch vụ.' })
    } else if (!post.passed) {
      items.push({ id: `srv-post-${srv.id}`, category: 'Phần cứng Server', status: 'error', title: `${srv.name}: Lỗi POST phần cứng`, detail: post.errors.join(' • ') })
    } else {
      items.push({ id: `srv-post-${srv.id}`, category: 'Phần cứng Server', status: 'ok', title: `${srv.name}: POST PASS`, detail: `${post.cpuCount} CPU • ${post.ramGb}GB ECC • ${post.powerBudgetWatts}W/${post.powerCapacityWatts}W` })
    }

    for (const r of post.raidStatuses) {
      items.push({
        id: `srv-raid-${srv.id}-${r.id}`,
        category: 'Phần cứng Server',
        status: r.health === 'OPTIMAL' ? 'ok' : r.health === 'DEGRADED' ? 'warn' : 'error',
        title: `${srv.name}: ${r.name} (${r.level}) — ${r.health}`,
        detail: r.health === 'OPTIMAL' ? `Dung lượng hữu dụng ${r.usableGb} GB hoạt động ổn định.` : r.health === 'DEGRADED' ? 'Mảng RAID đang suy giảm dự phòng — cần thay ổ cứng lỗi sớm.' : 'Mảng RAID mất dữ liệu hoặc không thể boot.',
      })
    }

    if (srv.powerOn && post.activePsuCount < 2) {
      items.push({ id: `srv-psu-${srv.id}`, category: 'Phần cứng Server', status: 'warn', title: `${srv.name}: Chưa có nguồn đôi dự phòng (PSU)`, detail: `Hiện chỉ có ${post.activePsuCount} nguồn hoạt động. Khuyến nghị lắp 2 PSU nối 2 nhánh PDU.` })
    } else if (srv.powerOn && post.activePsuCount >= 2) {
      items.push({ id: `srv-psu-${srv.id}`, category: 'Phần cứng Server', status: 'ok', title: `${srv.name}: Dự phòng nguồn kép (2 PSU)`, detail: 'Đã đảm bảo High Availability cho nguồn điện Server.' })
    }
  }

  // 2. Liên kết L1/L2 & STP
  const dataLinks = doc.links.filter(l => l.cableType !== 'power-ac' && l.cableType !== 'console')
  const downLinks = dataLinks.filter(l => !snapshot.linkStates[l.id]?.up)
  if (dataLinks.length === 0) {
    items.push({ id: 'l1-none', category: 'Liên kết L1/L2', status: 'warn', title: 'Chưa có cáp mạng dữ liệu', detail: 'Hãy kết nối thiết bị bằng cáp đồng, cáp quang hoặc Serial.' })
  } else if (downLinks.length > 0) {
    const desc = downLinks.slice(0, 3).map(l => {
      const a = devMap.get(l.endA.deviceId)?.name ?? l.endA.deviceId
      const b = devMap.get(l.endB.deviceId)?.name ?? l.endB.deviceId
      return `${a}:${l.endA.portId} ↔ ${b}:${l.endB.portId}${snapshot.linkStates[l.id]?.reason ? ` (${snapshot.linkStates[l.id]?.reason})` : ''}`
    }).join('; ')
    items.push({ id: 'l1-down', category: 'Liên kết L1/L2', status: 'error', title: `${downLinks.length}/${dataLinks.length} liên kết đang DOWN`, detail: desc })
  } else {
    items.push({ id: 'l1-up', category: 'Liên kết L1/L2', status: 'ok', title: `${dataLinks.length}/${dataLinks.length} liên kết dữ liệu UP`, detail: 'Toàn bộ cáp kết nối và cổng mạng đã thông suốt vật lý.' })
  }

  let stpPending = 0
  let stpBlocked = 0
  for (const rt of Object.values(snapshot.devices)) {
    for (const stp of Object.values(rt.stpRoles)) {
      if (stp.state === 'LIS' || stp.state === 'LRN') stpPending++
      if (stp.state === 'BLK') stpBlocked++
    }
  }
  if (stpPending > 0) {
    items.push({ id: 'stp-pending', category: 'Liên kết L1/L2', status: 'warn', title: `STP đang hội tụ (${stpPending} cổng LIS/LRN)`, detail: 'Bấm nút "+30s" để hoàn tất chuyển tiếp gói tin qua Switch.' })
  } else if (stpBlocked > 0) {
    items.push({ id: 'stp-blk', category: 'Liên kết L1/L2', status: 'ok', title: `STP đã chặn vòng lặp (${stpBlocked} cổng Alternate/BLK)`, detail: 'Cơ chế chống loop L2 đang hoạt động bình thường.' })
  }

  for (const [idx, al] of snapshot.alerts.slice(0, 3).entries()) {
    items.push({ id: `alert-${idx}`, category: 'Liên kết L1/L2', status: al.severity === 'err' ? 'error' : 'warn', title: 'Cảnh báo giao thức L2/L3', detail: al.msg })
  }

  // 3. Định tuyến, IP & Lưu cấu hình
  const endDevices = doc.devices.filter(d => d.category === 'pc' || d.category === 'laptop' || d.category === 'server')
  const missingIp = endDevices.filter(d => !d.ports.some(p => p.ip) && !snapshot.devices[d.id]?.dhcpLease)
  if (missingIp.length > 0) {
    items.push({ id: 'ip-missing', category: 'Định tuyến & IP', status: 'warn', title: `${missingIp.length} thiết bị cuối chưa có IP`, detail: missingIp.map(d => d.name).join(', ') })
  } else if (endDevices.length > 0) {
    items.push({ id: 'ip-ok', category: 'Định tuyến & IP', status: 'ok', title: `${endDevices.length}/${endDevices.length} máy trạm & Server đã có IP`, detail: 'Sẵn sàng kiểm thử Ping, DNS và HTTP/SSH.' })
  }

  const missingGw = endDevices.filter(d => (d.ports.some(p => p.ip) || snapshot.devices[d.id]?.dhcpLease) && !d.config.defaultGateway && !snapshot.devices[d.id]?.dhcpLease?.gateway)
  if (missingGw.length > 0) {
    items.push({ id: 'gw-missing', category: 'Định tuyến & IP', status: 'warn', title: `${missingGw.length} thiết bị thiếu Default Gateway`, detail: `${missingGw.map(d => d.name).join(', ')} sẽ không thể đi ra ngoài subnet nội bộ.` })
  }

  let ospfFull = 0
  let bgpEst = 0
  let hsrpActive = 0
  for (const rt of Object.values(snapshot.devices)) {
    ospfFull += rt.ospfNeighbors.filter(n => n.state === 'FULL').length
    bgpEst += rt.bgpNeighbors.filter(n => n.state === 'Established').length
    hsrpActive += Object.values(rt.hsrpStates).filter(h => h.state === 'Active').length
  }
  if (ospfFull + bgpEst + hsrpActive > 0) {
    items.push({ id: 'dyn-proto', category: 'Định tuyến & IP', status: 'ok', title: 'Giao thức định tuyến & dự phòng đang chạy', detail: `OSPF FULL: ${ospfFull} • BGP Established: ${bgpEst} • HSRP Active: ${hsrpActive}` })
  }

  const unsavedIos = doc.devices.filter(d => (d.category === 'router' || d.category === 'switch-l2' || d.category === 'switch-l3' || d.category === 'firewall-asa') && !d.config.startupConfigText)
  if (unsavedIos.length > 0) {
    items.push({ id: 'ios-unsaved', category: 'Định tuyến & IP', status: 'warn', title: `${unsavedIos.length} thiết bị mạng chưa lưu startup-config`, detail: `Khuyến nghị chạy lệnh "write memory" trên: ${unsavedIos.map(d => d.name).join(', ')}.` })
  }

  // 4. Bảo mật & Dịch vụ Doanh nghiệp
  const routers = doc.devices.filter(d => d.category === 'router' || d.category === 'firewall-asa')
  const noSsh = routers.filter(r => !r.config.sshEnabled)
  if (routers.length > 0 && noSsh.length > 0) {
    items.push({ id: 'sec-ssh', category: 'Bảo mật & Vận hành', status: 'warn', title: `${noSsh.length} Router/Firewall chưa bật SSHv2`, detail: `Nên bật SSHv2 quản trị từ xa an toàn trên: ${noSsh.map(r => r.name).join(', ')}.` })
  } else if (routers.length > 0) {
    items.push({ id: 'sec-ssh-ok', category: 'Bảo mật & Vận hành', status: 'ok', title: 'Quản trị từ xa SSHv2 đã bật', detail: 'Tất cả Router/Firewall biên đã sẵn sàng truy cập mã hóa.' })
  }

  const activeSvcs: string[] = []
  for (const s of servers) {
    const svc = s.config.services
    if (!svc) continue
    if (svc.http.enabled) activeSvcs.push(`${s.name}: HTTP`)
    if (svc.dns.enabled) activeSvcs.push(`${s.name}: DNS (${svc.dns.records.length} bản ghi)`)
    if (svc.dhcp.enabled) activeSvcs.push(`${s.name}: DHCP`)
    if (svc.aaa.enabled) activeSvcs.push(`${s.name}: AAA/RADIUS`)
  }
  if (activeSvcs.length > 0) {
    items.push({ id: 'svc-up', category: 'Bảo mật & Vận hành', status: 'ok', title: `Dịch vụ lõi đang hoạt động (${activeSvcs.length})`, detail: activeSvcs.join(' • ') })
  }

  const okCount = items.filter(i => i.status === 'ok').length
  const warnCount = items.filter(i => i.status === 'warn').length
  const errorCount = items.filter(i => i.status === 'error').length
  return { checkedAt: Date.now(), okCount, warnCount, errorCount, items }
}

export function buildHandoverMarkdown(doc: NetDoc, snapshot: NetRuntimeSnapshot, diag: SystemDiagnosticsReport, projectName?: string): string {
  const devMap = new Map(doc.devices.map(d => [d.id, d]))
  const nowStr = new Date().toLocaleString('vi-VN')
  const lines: string[] = [
    `# Hồ sơ Triển khai & Bàn giao Hạ tầng Mạng – Server`,
    ``,
    `- **Dự án:** ${projectName || doc.title || 'Hạ tầng Mạng Doanh nghiệp'}`,
    `- **Thời điểm xuất hồ sơ:** ${nowStr}`,
    `- **Tổng quan thiết bị:** ${doc.devices.length} thiết bị • ${doc.links.length} liên kết cáp`,
    `- **Kết quả kiểm tra hệ thống:** **${diag.okCount} đạt** • **${diag.warnCount} cảnh báo** • **${diag.errorCount} lỗi**`,
    ``,
    `## 1. Kết quả Kiểm tra Sức khỏe Hệ thống`,
    ``,
    `| Trạng thái | Hạng mục | Nội dung | Chi tiết |`,
    `| --- | --- | --- | --- |`,
    ...diag.items.map(it => {
      const badge = it.status === 'ok' ? '✅ Đạt' : it.status === 'warn' ? '⚠️ Cảnh báo' : '❌ Lỗi'
      return `| ${badge} | ${it.category} | ${it.title} | ${it.detail} |`
    }),
    ``,
    `## 2. Danh mục Thiết bị, Tủ Rack 42U & BOM Phần cứng Server`,
    ``,
    `| Thiết bị | Model | Vị trí Rack | Trạng thái | Cấu hình phần cứng / Ghi chú |`,
    `| --- | --- | --- | --- | --- |`,
    ...doc.devices.map(d => {
      const rack = d.rackPlacement ? `${d.rackPlacement.rackId} — U${d.rackPlacement.uStart}` : 'Khu văn phòng / Bàn'
      const st = (snapshot.devices[d.id]?.bootState ?? d.bootState) === 'ready' ? 'Online' : d.powerOn ? 'POST Halted' : 'Off'
      let hw: string = d.category
      if (d.serverBom) {
        const post = evaluateServerPost(d, doc.links)
        const raids = post.raidStatuses.map(r => `${r.name} ${r.level} ${r.usableGb}GB (${r.health})`).join(', ') || 'Chưa tạo RAID'
        hw = `${post.cpuCount} CPU, ${post.ramGb}GB ECC, ${raids}, ${post.activePsuCount} PSU (${post.powerBudgetWatts}W/${post.powerCapacityWatts}W)`
      }
      return `| ${d.name} | ${d.modelId} | ${rack} | ${st} | ${hw} |`
    }),
    ``,
    `## 3. Bảng Quy hoạch IP & Dịch vụ (IPAM)`,
    ``,
    `| Thiết bị | Cổng | Địa chỉ IP | Subnet Mask | Gateway | DNS |`,
    `| --- | --- | --- | --- | --- | --- |`,
    ...doc.devices.flatMap(d => {
      const ips = d.ports.filter(p => p.ip)
      if (!ips.length && snapshot.devices[d.id]?.dhcpLease) {
        const lease = snapshot.devices[d.id].dhcpLease!
        return [`| ${d.name} | DHCP | ${lease.ip} | ${lease.mask} | ${lease.gateway} | ${lease.dns ?? ''} |`]
      }
      return ips.map(p => `| ${d.name} | ${p.id} | ${p.ip} | ${p.mask ?? ''} | ${d.config.defaultGateway ?? ''} | ${d.config.dnsServer ?? ''} |`)
    }),
    ``,
    `## 4. Bảng Đấu nối Vật lý (Patch Schedule)`,
    ``,
    `| Mã cáp | Loại cáp | Đầu A | Đầu B | Trạng thái |`,
    `| --- | --- | --- | --- | --- |`,
    ...doc.links.map(l => {
      const a = `${devMap.get(l.endA.deviceId)?.name ?? l.endA.deviceId}:${l.endA.portId}`
      const b = `${devMap.get(l.endB.deviceId)?.name ?? l.endB.deviceId}:${l.endB.portId}`
      const st = snapshot.linkStates[l.id]?.up ? 'UP' : `DOWN${snapshot.linkStates[l.id]?.reason ? ` (${snapshot.linkStates[l.id]?.reason})` : ''}`
      return `| ${l.id} | ${l.cableType} | ${a} | ${b} | ${st} |`
    }),
    ``,
    `## 5. Cấu hình Thiết bị (\`running-config\`)`,
    ``,
  ]

  for (const d of doc.devices) {
    if (d.category !== 'router' && d.category !== 'switch-l2' && d.category !== 'switch-l3' && d.category !== 'firewall-asa') continue
    lines.push(`### ${d.name} (${d.modelId})`)
    lines.push('```cisco')
    lines.push(generateRunningConfig(d))
    lines.push('```')
    lines.push('')
  }

  return lines.join('\n')
}
