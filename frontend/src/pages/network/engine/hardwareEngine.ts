// Engine kiểm định phần cứng Server (POST/BIOS/RAID/Hot-Swap/Dynamic NIC Ports),
// khóa an toàn tháo lắp module Cisco khi chưa tắt nguồn và tính cấp nguồn PoE.
import {
  CISCO_MODULES,
  SERVER_CHASSIS_META,
  SERVER_CPU_CATALOG,
  SERVER_DRIVE_CATALOG,
  SERVER_PCIE_CATALOG,
  SERVER_PSU_CATALOG,
  SERVER_RAM_CATALOG,
  deterministicMac,
  getDeviceModelDef,
} from '../model/deviceCatalog'
import type {
  CiscoModuleId,
  HardwarePostResult,
  NetDevice,
  NetDoc,
  NetLink,
  NetPortSpec,
  RaidHealth,
  RaidLevel,
  ServerHardwareBom,
} from '../model/netTypes'

/** Tính dung lượng hữu dụng (GB) và trạng thái chịu lỗi thật của một mảng RAID. */
export function evaluateRaidArray(
  bom: ServerHardwareBom,
  arr: { id: string; name: string; level: RaidLevel; bayIndices: number[]; bootable: boolean },
): { health: RaidHealth; usableGb: number; detail: string } {
  const drives = arr.bayIndices.map(idx => bom.driveBays[idx]).filter(Boolean)
  const minCount = arr.level === 'RAID0' ? 2 : arr.level === 'RAID1' ? 2 : arr.level === 'RAID5' ? 3 : 4
  if (drives.length < minCount) {
    return { health: 'FAILED', usableGb: 0, detail: `${arr.level} yêu cầu tối thiểu ${minCount} ổ đĩa.` }
  }
  const sizes = drives.map(d => (d.partId ? SERVER_DRIVE_CATALOG[d.partId].gb : 0)).filter(s => s > 0)
  const minSize = sizes.length ? Math.min(...sizes) : 0
  const onlineCount = drives.filter(d => d.partId && d.health === 'online').length
  const failedCount = drives.length - onlineCount

  if (arr.level === 'RAID0') {
    const usableGb = minSize * drives.length
    return failedCount === 0
      ? { health: 'OPTIMAL', usableGb, detail: 'Stripe không chịu lỗi.' }
      : { health: 'FAILED', usableGb: 0, detail: `Mất ${failedCount} ổ đĩa — RAID 0 bị sập hoàn toàn!` }
  }
  if (arr.level === 'RAID1') {
    const usableGb = minSize
    if (failedCount === 0) return { health: 'OPTIMAL', usableGb, detail: 'Mirror an toàn 100%.' }
    if (onlineCount >= 1) return { health: 'DEGRADED', usableGb, detail: `Còn ${onlineCount}/${drives.length} ổ chạy — cần thay ổ lỗi sớm.` }
    return { health: 'FAILED', usableGb: 0, detail: 'Mất toàn bộ ổ đĩa trong gương RAID 1!' }
  }
  if (arr.level === 'RAID5') {
    const usableGb = minSize * (drives.length - 1)
    if (failedCount === 0) return { health: 'OPTIMAL', usableGb, detail: 'RAID 5 parity an toàn.' }
    if (failedCount === 1) return { health: 'DEGRADED', usableGb, detail: 'Mất 1 ổ — đang chạy suy giảm trên dữ liệu parity!' }
    return { health: 'FAILED', usableGb: 0, detail: `Mất ${failedCount} ổ — vượt ngưỡng chịu lỗi (tối đa 1 ổ) của RAID 5!` }
  }
  // RAID10: chia cặp gương (0,1), (2,3)...
  const pairCount = Math.floor(drives.length / 2)
  const usableGb = minSize * pairCount
  let degradedPairs = 0
  for (let p = 0; p < pairCount; p++) {
    const a = drives[p * 2]
    const b = drives[p * 2 + 1]
    const aOk = a?.partId && a.health === 'online'
    const bOk = b?.partId && b.health === 'online'
    if (!aOk && !bOk) return { health: 'FAILED', usableGb: 0, detail: `Sập cả 2 ổ ở cặp mirror #${p + 1} của RAID 10!` }
    if (!aOk || !bOk) degradedPairs++
  }
  return degradedPairs === 0
    ? { health: 'OPTIMAL', usableGb, detail: 'RAID 10 mirror+stripe tối ưu.' }
    : { health: 'DEGRADED', usableGb, detail: `${degradedPairs} cặp mirror đang suy giảm.` }
}

/** Sinh danh sách cổng mạng động cho Server dựa trên onboard + card PCIe NIC đã lắp. */
export function synthesizeServerPorts(device: NetDevice): NetPortSpec[] {
  const existingById = new Map(device.ports.map(p => [p.id, p]))
  const keep = (spec: Omit<NetPortSpec, 'mac'>): NetPortSpec => {
    const old = existingById.get(spec.id)
    if (old) {
      return { ...old, media: spec.media, speedMbps: spec.speedMbps, fromSlot: spec.fromSlot, shortLabel: spec.shortLabel }
    }
    return { ...spec, mac: deterministicMac(`${device.id}:${spec.id}`) }
  }

  const ports: NetPortSpec[] = [
    keep({ id: 'eth0', shortLabel: 'eth0', media: 'rj45', role: 'mdi', speedMbps: 1000, shutdown: false }),
  ]
  if (device.serverBom?.chassisModel !== 'srv-tower') {
    ports.push(keep({ id: 'eth1', shortLabel: 'eth1', media: 'rj45', role: 'mdi', speedMbps: 1000, shutdown: false }))
  }
  ports.push(keep({ id: 'ipmi0', shortLabel: 'IPMI', media: 'rj45', role: 'mdi', speedMbps: 1000, shutdown: false }))

  // Sinh thêm cổng từ các card PCIe NIC
  let rj45Idx = device.serverBom?.chassisModel === 'srv-tower' ? 1 : 2
  for (const slot of device.serverBom?.pcieSlots ?? []) {
    if (!slot.partId) continue
    const card = SERVER_PCIE_CATALOG[slot.partId]
    if (card.media === 'rj45') {
      for (let i = 0; i < card.portsCount; i++) {
        const pid = `eth${rj45Idx++}`
        ports.push(keep({ id: pid, shortLabel: pid, media: 'rj45', role: 'mdi', speedMbps: card.speedMbps, fromSlot: `PCIe${slot.slot}`, shutdown: false }))
      }
    } else if (card.media === 'sfp+') {
      for (let i = 0; i < card.portsCount; i++) {
        const pid = `ens${slot.slot}f${i}`
        const sfp = slot.sfpModules?.[i] ?? 'SFP-10G-SR'
        ports.push(keep({ id: pid, shortLabel: `10G-${slot.slot}/${i}`, media: 'sfp+', role: 'mdi', speedMbps: card.speedMbps, sfpModule: sfp, fromSlot: `PCIe${slot.slot}`, shutdown: false }))
      }
    }
  }

  // Nguồn PSU
  for (const psu of device.serverBom?.psuBays ?? []) {
    ports.push(keep({ id: psu.bay, shortLabel: psu.bay, media: 'power', role: 'power-in', speedMbps: 0, shutdown: false }))
  }
  return ports
}

/** Kiểm định toàn bộ chu trình POST/Boot của Server. */
export function evaluateServerPost(device: NetDevice, links: NetLink[]): HardwarePostResult {
  const bom = device.serverBom
  if (!bom) {
    return {
      passed: device.powerOn,
      bootState: device.powerOn ? 'ready' : 'off',
      errors: [],
      warnings: [],
      cpuCount: 0,
      ramGb: 0,
      activePsuCount: device.powerOn ? 1 : 0,
      powerBudgetWatts: 0,
      powerCapacityWatts: 0,
      storageUsableGb: 0,
      raidStatuses: [],
      synthesizedPorts: device.ports,
    }
  }

  const errors: string[] = []
  const warnings: string[] = []
  const synthesizedPorts = synthesizeServerPorts(device)

  // Kiểm tra nguồn điện AC từ PDU (nếu người dùng có dùng PDU trong topology)
  const anyPduExists = links.some(l => l.cableType === 'power-ac' && (l.endA.deviceId === device.id || l.endB.deviceId === device.id))
  const installedPsus = bom.psuBays.filter(b => b.partId !== null)
  let activePsuCount = 0
  let powerCapacityWatts = 0
  for (const psu of installedPsus) {
    const linkedPower = links.some(l => l.cableType === 'power-ac' && (
      (l.endA.deviceId === device.id && l.endA.portId === psu.bay) ||
      (l.endB.deviceId === device.id && l.endB.portId === psu.bay)
    ))
    // Nếu chưa cắm bất kỳ dây nguồn AC nào vào Server, vẫn chấp nhận nguồn mặc định trên lab đơn giản?
    // Theo yêu cầu "lắp thiếu nguồn không boot được": phải lắp tối thiểu 1 PSU; nếu có dây AC thì PSU đó mới có điện,
    // còn nếu không cắm dây AC nào và đang ở chế độ rack có PDU thì cảnh báo nguồn.
    const powered = linkedPower || !anyPduExists
    if (powered && psu.partId) {
      activePsuCount++
      powerCapacityWatts += SERVER_PSU_CATALOG[psu.partId].watts
    }
  }

  // Tính tổng công suất tiêu thụ (Watts)
  let powerBudgetWatts = 45 // mainboard + fans
  const cpu0 = bom.cpus[0]
  const installedCpus = bom.cpus.filter(c => c.partId !== null)
  for (const c of installedCpus) {
    if (c.partId) powerBudgetWatts += SERVER_CPU_CATALOG[c.partId].watts
  }
  const installedRam = bom.dimms.filter(d => d.partId !== null)
  let ramGb = 0
  for (const d of installedRam) {
    if (d.partId) {
      ramGb += SERVER_RAM_CATALOG[d.partId].gb
      powerBudgetWatts += SERVER_RAM_CATALOG[d.partId].watts
    }
  }
  for (const drv of bom.driveBays) {
    if (drv.partId && drv.health !== 'missing') {
      powerBudgetWatts += SERVER_DRIVE_CATALOG[drv.partId].watts
    }
  }
  for (const pcie of bom.pcieSlots) {
    if (pcie.partId) powerBudgetWatts += SERVER_PCIE_CATALOG[pcie.partId].watts
  }

  // Đánh giá RAID
  let storageUsableGb = 0
  const raidStatuses = bom.raidArrays.map(arr => {
    const r = evaluateRaidArray(bom, arr)
    if (r.health !== 'FAILED') storageUsableGb += r.usableGb
    if (r.health === 'DEGRADED') warnings.push(`RAID "${arr.name}" (${arr.level}) đang DEGRADED: ${r.detail}`)
    if (r.health === 'FAILED') errors.push(`RAID "${arr.name}" (${arr.level}) FAILED: ${r.detail}`)
    return { id: arr.id, name: arr.name, level: arr.level, health: r.health, usableGb: r.usableGb }
  })

  if (!device.powerOn) {
    return {
      passed: false, bootState: 'off', errors, warnings,
      cpuCount: installedCpus.length, ramGb, activePsuCount, powerBudgetWatts, powerCapacityWatts,
      storageUsableGb, raidStatuses, synthesizedPorts,
    }
  }

  // 1. Nguồn PSU
  if (installedPsus.length === 0) {
    errors.push('POST_ERR_NO_PSU: Chưa lắp bộ nguồn (PSU) vào chassis Server.')
  } else if (activePsuCount === 0) {
    errors.push('POST_ERR_NO_AC_POWER: Chưa cấp dây nguồn AC từ thanh PDU cho PSU.')
  } else if (installedPsus.length === 1) {
    warnings.push('Chỉ có 1 PSU đang hoạt động — khuyến nghị lắp nguồn đôi dự phòng (Redundant PSU).')
  }
  if (activePsuCount > 0 && powerBudgetWatts > powerCapacityWatts) {
    errors.push(`POST_ERR_PSU_OVERLOAD: Công suất tiêu thụ (${powerBudgetWatts}W) vượt khả năng cấp nguồn (${powerCapacityWatts}W).`)
  }

  // 2. CPU & Tản nhiệt
  if (!cpu0?.partId) {
    errors.push('POST_ERR_NO_CPU0: Chưa lắp vi xử lý (CPU) vào Socket 0.')
  } else if (!cpu0.coolerInstalled) {
    errors.push('POST_ERR_CPU_THERMAL: CPU0 thiếu bộ tản nhiệt/quạt làm mát — BIOS tự ngắt bảo vệ!')
  }
  for (const c of installedCpus.slice(1)) {
    if (!c.coolerInstalled) errors.push(`POST_ERR_CPU${c.socket}_THERMAL: CPU${c.socket} thiếu quạt tản nhiệt.`)
  }

  // 3. RAM ECC
  if (installedRam.length === 0) {
    errors.push('POST_ERR_NO_RAM: Không phát hiện thanh RAM ECC nào (Bíp dài 3 tiếng).')
  } else if (!bom.dimms.find(d => d.slot === 'A1')?.partId) {
    warnings.push('Khuyến nghị cắm thanh RAM đầu tiên vào khe kênh ưu tiên A1.')
  }
  if (installedCpus.length < 2 && bom.dimms.some(d => d.channel === 'B' && d.partId !== null)) {
    warnings.push('Các thanh RAM kênh B chưa được kích hoạt do chưa lắp CPU ở Socket 1.')
  }

  // 4. Ổ đĩa / Boot volume
  const onlineDrives = bom.driveBays.filter(d => d.partId && d.health === 'online').length
  if (onlineDrives === 0 && !bom.biosConfig.pxeEnabled) {
    errors.push('POST_ERR_NO_BOOT_DEVICE: Không tìm thấy ổ cứng boot hoặc mạng PXE khả dụng.')
  } else if (bom.raidArrays.length > 0 && !raidStatuses.some(r => r.health !== 'FAILED')) {
    errors.push('POST_ERR_RAID_BOOT_FAIL: Toàn bộ mảng RAID boot đã sập — không thể khởi động hệ điều hành.')
  }

  const passed = errors.length === 0
  return {
    passed,
    bootState: passed ? 'ready' : 'halted',
    errors,
    warnings,
    cpuCount: installedCpus.length,
    ramGb,
    activePsuCount,
    powerBudgetWatts,
    powerCapacityWatts,
    storageUsableGb,
    raidStatuses,
    synthesizedPorts,
  }
}

/** Cập nhật ports và trạng thái RAID của một Server sau khi thay đổi BOM. */
export function syncServerHardware(device: NetDevice, links: NetLink[]): NetDevice {
  if (!device.serverBom) return device
  const post = evaluateServerPost(device, links)
  const raidArrays = device.serverBom.raidArrays.map(arr => {
    const st = post.raidStatuses.find(r => r.id === arr.id)
    return st ? { ...arr, health: st.health, usableGb: st.usableGb } : arr
  })
  return {
    ...device,
    bootState: post.bootState,
    postErrors: post.errors,
    ports: post.synthesizedPorts,
    serverBom: { ...device.serverBom, raidArrays, biosConfig: { ...device.serverBom.biosConfig, bootedOs: post.passed } },
  }
}

/** Kiểm tra và áp dụng thao tác lắp/rút module mở rộng Cisco/Laptop (bắt buộc tắt nguồn!). */
export function applyCiscoModuleMutation(
  device: NetDevice,
  slotId: string,
  moduleId: CiscoModuleId | null,
): { ok: true; device: NetDevice; message: string } | { ok: false; error: string } {
  if (device.powerOn) {
    return {
      ok: false,
      error: `Không thể tháo/lắp module khi thiết bị "${device.name}" đang bật nguồn! Hãy gạt công tắc nguồn sang OFF trước.`,
    }
  }
  const def = getDeviceModelDef(device.modelId)
  const slotDef = def?.slots.find(s => s.slotId === slotId)
  if (!slotDef) return { ok: false, error: `Thiết bị "${device.name}" không có khe "${slotId}".` }
  if (moduleId && !slotDef.accepts.includes(moduleId)) {
    return { ok: false, error: `Khe ${slotId} không tương thích module ${moduleId}. Hợp lệ: ${slotDef.accepts.join(', ')}.` }
  }

  const nextSlots = { ...device.slots, [slotId]: moduleId ? { slotId, moduleId, installedAt: Date.now() } : null }
  // Giữ lại các cổng cơ bản không thuộc slotId này
  let nextPorts = device.ports.filter(p => p.fromSlot !== slotId)
  if (moduleId) {
    const modDef = CISCO_MODULES[moduleId]
    const added: NetPortSpec[] = modDef.ports(slotId).map(p => ({ ...p, mac: deterministicMac(`${device.id}:${p.id}`) }))
    nextPorts = [...nextPorts, ...added]
  }
  return {
    ok: true,
    device: { ...device, slots: nextSlots, ports: nextPorts },
    message: moduleId
      ? `Đã lắp ${CISCO_MODULES[moduleId].name} vào khe ${slotId} của ${device.name}.`
      : `Đã tháo module khỏi khe ${slotId} của ${device.name}.`,
  }
}

/** Cắm hoặc rút SFP/SFP+ transceiver trực tiếp trên cổng quang. */
export function applySfpTransceiver(
  device: NetDevice,
  portId: string,
  sfpModule: CiscoModuleId | null,
): { ok: true; device: NetDevice } | { ok: false; error: string } {
  const port = device.ports.find(p => p.id === portId)
  if (!port) return { ok: false, error: `Không tìm thấy cổng ${portId} trên ${device.name}.` }
  if (port.media !== 'sfp' && port.media !== 'sfp+') {
    return { ok: false, error: `Cổng ${portId} không phải khe quang SFP/SFP+.` }
  }
  if (sfpModule && !CISCO_MODULES[sfpModule]?.isSfpTransceiver) {
    return { ok: false, error: `${sfpModule} không phải module thu phát quang SFP.` }
  }
  return {
    ok: true,
    device: {
      ...device,
      ports: device.ports.map(p => p.id === portId ? { ...p, sfpModule } : p),
    },
  }
}

/** Tính trạng thái cấp nguồn PoE cho IP Phone và Lightweight AP. */
export function evaluatePoeStatus(doc: NetDoc): Record<string, { powered: boolean; suppliedBy?: string; watts?: number; reason?: string }> {
  const result: Record<string, { powered: boolean; suppliedBy?: string; watts?: number; reason?: string }> = {}
  const devMap = new Map(doc.devices.map(d => [d.id, d]))
  const usedBySwitch = new Map<string, number>()

  for (const dev of doc.devices) {
    if (dev.category !== 'ip-phone' && dev.category !== 'access-point') continue
    const drawPort = dev.ports.find(p => (p.poeDrawWatts ?? 0) > 0)
    if (!drawPort) {
      result[dev.id] = { powered: dev.powerOn }
      continue
    }
    const watts = drawPort.poeDrawWatts ?? 7
    const link = doc.links.find(l => (l.cableType === 'straight' || l.cableType === 'crossover') && (
      (l.endA.deviceId === dev.id && l.endA.portId === drawPort.id) ||
      (l.endB.deviceId === dev.id && l.endB.portId === drawPort.id)
    ))
    if (!link) {
      result[dev.id] = { powered: false, reason: 'Chưa nối cáp tới Switch PoE.' }
      continue
    }
    const peerEnd = link.endA.deviceId === dev.id ? link.endB : link.endA
    const sw = devMap.get(peerEnd.deviceId)
    const swPort = sw?.ports.find(p => p.id === peerEnd.portId)
    const swDef = sw ? getDeviceModelDef(sw.modelId) : undefined
    if (!sw || !sw.powerOn || !swPort || swPort.shutdown) {
      result[dev.id] = { powered: false, reason: 'Cổng Switch đầu bên kia đang tắt hoặc mất nguồn.' }
      continue
    }
    if (!swPort.poeCapable || !swDef?.poeBudgetWatts) {
      result[dev.id] = { powered: false, reason: `Switch ${sw.name} không hỗ trợ PoE.` }
      continue
    }
    if (swPort.powerInline === 'never') {
      result[dev.id] = { powered: false, reason: `Cổng ${swPort.id} đã tắt PoE (power inline never).` }
      continue
    }
    const used = usedBySwitch.get(sw.id) ?? 0
    if (used + watts > swDef.poeBudgetWatts) {
      result[dev.id] = { powered: false, reason: `Switch ${sw.name} vượt ngân sách nguồn PoE (${swDef.poeBudgetWatts}W).` }
      continue
    }
    usedBySwitch.set(sw.id, used + watts)
    result[dev.id] = { powered: dev.powerOn, suppliedBy: `${sw.name}:${swPort.id}`, watts }
  }
  return result
}

export function getServerHardwareSummary(device: NetDevice): string {
  if (!device.serverBom) return ''
  const meta = SERVER_CHASSIS_META[device.serverBom.chassisModel]
  const cpus = device.serverBom.cpus.filter(c => c.partId).length
  const ram = device.serverBom.dimms.reduce((s, d) => s + (d.partId ? SERVER_RAM_CATALOG[d.partId].gb : 0), 0)
  const drives = device.serverBom.driveBays.filter(d => d.partId && d.health !== 'missing').length
  const psus = device.serverBom.psuBays.filter(p => p.partId).length
  return `${meta.name} • ${cpus}/${meta.sockets} CPU • ${ram}GB ECC • ${drives}/${meta.driveBays} ổ • ${psus}/${meta.psuBays} PSU`
}
