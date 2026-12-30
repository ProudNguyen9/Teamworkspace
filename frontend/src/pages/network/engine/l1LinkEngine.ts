// Đánh giá kết nối vật lý tầng L1 (cáp thẳng/chéo/auto-MDIX, quang SFP/SFP+, Serial DCE clock rate,
// console RS-232, nguồn AC, và sóng Wi-Fi 802.11).
import { CISCO_MODULES } from '../model/deviceCatalog'
import type { NetDevice, NetDoc, NetLink, NetPortSpec } from '../model/netTypes'

export interface LinkEvalResult {
  up: boolean
  speedMbps: number
  reason?: string
}

function isMdiLike(port: NetPortSpec, dev: NetDevice): boolean {
  if (port.role === 'mdi') return true
  if (port.role === 'mdix') return false
  return dev.category === 'router' || dev.category === 'pc' || dev.category === 'laptop' || dev.category === 'server' || dev.category === 'firewall-asa'
}

export function evaluatePhysicalLink(
  link: NetLink,
  devA: NetDevice | undefined,
  devB: NetDevice | undefined,
): LinkEvalResult {
  if (!devA || !devB) return { up: false, speedMbps: 0, reason: 'Thiếu thiết bị ở một đầu dây.' }
  const portA = devA.ports.find(p => p.id === link.endA.portId)
  const portB = devB.ports.find(p => p.id === link.endB.portId)
  if (!portA || !portB) return { up: false, speedMbps: 0, reason: 'Không tìm thấy cổng vật lý tương ứng.' }

  // Dây nguồn AC
  if (link.cableType === 'power-ac') {
    const ok = (portA.media === 'power' && portB.media === 'power') && (devA.powerOn || devB.powerOn)
    return { up: ok, speedMbps: 0, reason: ok ? undefined : 'Một đầu nguồn AC bị tắt.' }
  }

  // Kiểm tra bật nguồn + trạng thái POST của Server
  if (!devA.powerOn || devA.bootState === 'halted') {
    return { up: false, speedMbps: 0, reason: `${devA.name} chưa bật nguồn hoặc lỗi POST.` }
  }
  if (!devB.powerOn || devB.bootState === 'halted') {
    return { up: false, speedMbps: 0, reason: `${devB.name} chưa bật nguồn hoặc lỗi POST.` }
  }

  // Dây Console RS-232
  if (link.cableType === 'console') {
    const ok = portA.media === 'console' && portB.media === 'console'
    return { up: ok, speedMbps: 0.0096, reason: ok ? undefined : 'Cáp Console chỉ cắm vào cổng RS-232 / Console.' }
  }

  // Cáp đồng trục Coax
  if (link.cableType === 'coax') {
    const ok = portA.media === 'coax' && portB.media === 'coax'
    return { up: ok, speedMbps: 100, reason: ok ? undefined : 'Cáp Coax chỉ nối giữa cổng đồng trục.' }
  }

  // Kiểm tra shutdown hành chính
  if (portA.shutdown) return { up: false, speedMbps: 0, reason: `${devA.name}:${portA.id} đang shutdown.` }
  if (portB.shutdown) return { up: false, speedMbps: 0, reason: `${devB.name}:${portB.id} đang shutdown.` }

  // Cáp Serial WAN DCE/DTE
  if (link.cableType === 'serial-dce-dte') {
    if (portA.media !== 'serial' || portB.media !== 'serial') {
      return { up: false, speedMbps: 0, reason: 'Cáp Serial chỉ nối 2 cổng HWIC-2T Serial.' }
    }
    const dcePort = link.dceEnd === 'B' ? portB : portA
    const dceDev = link.dceEnd === 'B' ? devB : devA
    if (!dcePort.clockRate || dcePort.clockRate <= 0) {
      return { up: false, speedMbps: 0, reason: `Đầu DCE (${dceDev.name}:${dcePort.id}) thiếu lệnh "clock rate" (line protocol down).` }
    }
    return { up: true, speedMbps: Math.min(portA.speedMbps, portB.speedMbps) }
  }

  // Cáp quang Single-Mode / Multi-Mode
  if (link.cableType === 'fiber-sm' || link.cableType === 'fiber-mm') {
    const validMedia = (m: string) => m === 'sfp' || m === 'sfp+'
    if (!validMedia(portA.media) || !validMedia(portB.media)) {
      return { up: false, speedMbps: 0, reason: 'Cáp quang yêu cầu cả hai đầu là cổng SFP hoặc SFP+.' }
    }
    if (!portA.sfpModule) return { up: false, speedMbps: 0, reason: `${devA.name}:${portA.id} chưa cắm transceiver SFP/SFP+.` }
    if (!portB.sfpModule) return { up: false, speedMbps: 0, reason: `${devB.name}:${portB.id} chưa cắm transceiver SFP/SFP+.` }
    const speedA = CISCO_MODULES[portA.sfpModule as keyof typeof CISCO_MODULES]?.speedMbps ?? portA.speedMbps
    const speedB = CISCO_MODULES[portB.sfpModule as keyof typeof CISCO_MODULES]?.speedMbps ?? portB.speedMbps
    if (speedA !== speedB) {
      return { up: false, speedMbps: 0, reason: `Lệch tốc độ quang: ${devA.name}:${portA.id} (${speedA}M) ≠ ${devB.name}:${portB.id} (${speedB}M).` }
    }
    return { up: true, speedMbps: speedA }
  }

  // Cáp đồng Straight-Through / Cross-Over (RJ45 & Patch)
  const copperOk = (m: string) => m === 'rj45' || m === 'patch'
  if (!copperOk(portA.media) || !copperOk(portB.media)) {
    return { up: false, speedMbps: 0, reason: 'Cáp đồng chỉ nối giữa hai cổng RJ45.' }
  }
  const sameSide = isMdiLike(portA, devA) === isMdiLike(portB, devB)
  const autoMdix = Boolean(portA.mdixAuto || portB.mdixAuto)
  if (!autoMdix) {
    if (sameSide && link.cableType === 'straight') {
      return { up: false, speedMbps: 0, reason: 'Sai chuẩn cáp: hai thiết bị cùng nhóm (MDI/MDI-X) cần cáp Cross-Over hoặc bật mdix auto.' }
    }
    if (!sameSide && link.cableType === 'crossover') {
      return { up: false, speedMbps: 0, reason: 'Sai chuẩn cáp: hai thiết bị khác nhóm cần cáp Straight-Through hoặc bật mdix auto.' }
    }
  }
  return { up: true, speedMbps: Math.min(portA.speedMbps || 1000, portB.speedMbps || 1000) }
}

/** Tự chọn loại cáp chuẩn xác như công cụ tia sét ⚡ của Cisco Packet Tracer. */
export function autoPickCableType(devA: NetDevice, portA: NetPortSpec, devB: NetDevice, portB: NetPortSpec): NetLink['cableType'] {
  if (portA.media === 'power' || portB.media === 'power') return 'power-ac'
  if (portA.media === 'console' || portB.media === 'console') return 'console'
  if (portA.media === 'serial' || portB.media === 'serial') return 'serial-dce-dte'
  if (portA.media === 'coax' || portB.media === 'coax') return 'coax'
  if (portA.media === 'sfp+' || portB.media === 'sfp+') return 'fiber-mm'
  if (portA.media === 'sfp' || portB.media === 'sfp') return 'fiber-sm'
  const sameSide = isMdiLike(portA, devA) === isMdiLike(portB, devB)
  return sameSide ? 'crossover' : 'straight'
}

/** Tính khoảng cách giữa 2 thiết bị có Wi-Fi và kiểm tra liên kết không dây 802.11. */
export function findWirelessAssociations(doc: NetDoc): { clientId: string; apId: string; ssid: string; rssi: number; securityOk: boolean; reason?: string }[] {
  const aps = doc.devices.filter(d => (d.category === 'access-point' || d.category === 'wireless-router') && d.powerOn && d.config.wireless?.enabled)
  const clients = doc.devices.filter(d => (d.category === 'laptop' || d.category === 'pc') && d.powerOn && d.ports.some(p => p.media === 'wifi' && !p.shutdown))
  const out: { clientId: string; apId: string; ssid: string; rssi: number; securityOk: boolean; reason?: string }[] = []

  for (const cl of clients) {
    const cw = cl.config.wireless
    if (!cw?.enabled || !cw.ssid) continue
    let best: (typeof out)[number] | null = null
    for (const ap of aps) {
      const aw = ap.config.wireless!
      if (aw.ssid !== cw.ssid) continue
      // Khoảng cách quy đổi theo 3D nếu có, hoặc 2D (20px ≈ 1m)
      const dist = (cl.pos3d && ap.pos3d)
        ? Math.hypot(cl.pos3d[0] - ap.pos3d[0], cl.pos3d[2] - ap.pos3d[2])
        : Math.hypot(cl.x - ap.x, cl.y - ap.y) / 20
      if (dist > (aw.rangeMeters || 25)) continue
      const rssi = Math.max(-92, Math.round(-35 - dist * 2.1))
      let securityOk = true
      let reason: string | undefined
      if (aw.security === 'wpa2-psk' && aw.psk && cw.psk !== aw.psk) {
        securityOk = false
        reason = 'Sai khóa WPA2-PSK.'
      } else if (aw.security === 'wpa2-enterprise') {
        const wlc = doc.devices.find(d => d.category === 'wlc' && d.powerOn)
        const radiusIp = aw.radiusIp || wlc?.config.wlc?.wlans.find(w => w.ssid === aw.ssid)?.radiusServer
        const aaa = radiusIp ? doc.devices.find(d => d.category === 'server' && d.powerOn && d.ports.some(p => p.ip === radiusIp) && d.config.services?.aaa.enabled) : undefined
        const userOk = aaa?.config.services?.aaa.users.some(u => u.username === cw.radiusUser && u.password === cw.radiusPass)
        if (!aaa || !userOk) {
          securityOk = false
          reason = !aaa ? 'Không liên lạc được máy chủ AAA RADIUS.' : 'Sai tài khoản WPA2-Enterprise RADIUS.'
        }
      }
      if (!best || rssi > best.rssi) best = { clientId: cl.id, apId: ap.id, ssid: aw.ssid, rssi, securityOk, reason }
    }
    if (best) out.push(best)
  }
  return out
}
