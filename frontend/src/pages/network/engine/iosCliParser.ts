// Bộ thông dịch CLI Cisco IOS 15.x & ASA thực thi trực tiếp trên NetDevice / NetDoc.
// Hỗ trợ đầy đủ mode (>, #, config, config-if, config-subif, config-vlan, config-router, config-dhcp, config-ext-nacl, config-line),
// viết tắt tiền tố, lệnh ?, Tab completion, do <cmd>, ^ % Invalid input, copy run start / wr, show *, ping, traceroute.
import { computeNetworkState, traceEndToEndProbe } from './netEngineCore'
import { maskToPrefix, maskToWildcard } from './ipUtils'
import type { NetDevice, NetDoc, NetPortSpec } from '../model/netTypes'

export type CliMode =
  | 'user'
  | 'priv'
  | 'config'
  | 'config-if'
  | 'config-subif'
  | 'config-vlan'
  | 'config-router-ospf'
  | 'config-router-eigrp'
  | 'config-router-rip'
  | 'config-router-bgp'
  | 'config-dhcp'
  | 'config-nacl'
  | 'config-line'

export interface CliSessionState {
  mode: CliMode
  activeIfs: string[]
  activeSubIf?: { parent: string; id: string; vlan: number }
  activeVlan?: number
  activeRouterId?: number
  activeDhcpPool?: string
  activeAclName?: string
  activeAclType?: 'standard' | 'extended'
  activeLine?: 'con' | 'vty'
  history: string[]
}

export function createCliSession(): CliSessionState {
  return { mode: 'user', activeIfs: [], history: [] }
}

export function cliPrompt(device: NetDevice, session: CliSessionState): string {
  const host = device.config.hostname || device.name || 'Router'
  switch (session.mode) {
    case 'user': return `${host}>`
    case 'priv': return `${host}#`
    case 'config': return `${host}(config)#`
    case 'config-if': return `${host}(config-if)#`
    case 'config-subif': return `${host}(config-subif)#`
    case 'config-vlan': return `${host}(config-vlan)#`
    case 'config-router-ospf':
    case 'config-router-eigrp':
    case 'config-router-rip':
    case 'config-router-bgp': return `${host}(config-router)#`
    case 'config-dhcp': return `${host}(dhcp-config)#`
    case 'config-nacl': return `${host}(config-ext-nacl)#`
    case 'config-line': return `${host}(config-line)#`
  }
}

export function normalizeIfName(raw: string, device: NetDevice): string | null {
  const s = raw.trim().toLowerCase()
  const exact = device.ports.find(p => p.id.toLowerCase() === s)
  if (exact) return exact.id
  const abbrMatch = s.match(/^(gigabitethernet|gigabit|gig|gi|g|fastethernet|fast|fa|f|tengigabitethernet|tengig|ten|te|t|serial|ser|se|s|ethernet|eth|port-channel|po|vlan)([\d/.]+)$/)
  if (!abbrMatch) return null
  const prefixMap: Record<string, string> = {
    gigabitethernet: 'gi', gigabit: 'gi', gig: 'gi', gi: 'gi', g: 'gi',
    fastethernet: 'fa', fast: 'fa', fa: 'fa', f: 'fa',
    tengigabitethernet: 'te', tengig: 'te', ten: 'te', te: 'te', t: 'te',
    serial: 'se', ser: 'se', se: 'se', s: 'se',
    ethernet: 'eth', eth: 'eth',
    'port-channel': 'po', po: 'po',
    vlan: 'vlan',
  }
  const pfx = prefixMap[abbrMatch[1]]
  const num = abbrMatch[2]
  if (pfx === 'vlan') return `Vlan${num}`
  const exactNorm = device.ports.find(p => p.id.toLowerCase() === `${pfx}${num}`)
  if (exactNorm) return exactNorm.id
  const found = device.ports.find(p => p.id.toLowerCase().startsWith(pfx) && p.id.toLowerCase().endsWith(num))
  return found?.id ?? null
}

function expandIfRange(rawRange: string, device: NetDevice): string[] {
  const out: string[] = []
  const cleaned = rawRange.trim()
  const rangeMatch = cleaned.match(/^(gigabitethernet|gigabit|gig|gi|g|fastethernet|fast|fa|f|tengigabitethernet|tengig|ten|te|t)(\d+\/\d+\/?|\d+\/)(\d+)\s*-\s*(\d+)$/i)
  if (rangeMatch) {
    const start = Number(rangeMatch[3])
    const end = Number(rangeMatch[4])
    for (let i = start; i <= end; i++) {
      const id = normalizeIfName(`${rangeMatch[1]}${rangeMatch[2]}${i}`, device)
      if (id) out.push(id)
    }
    return out
  }
  for (const part of cleaned.split(',')) {
    const id = normalizeIfName(part, device)
    if (id) out.push(id)
  }
  return out
}

const NAMED_PORTS: Record<string, string> = {
  www: '80', http: '80', https: '443', ssh: '22', telnet: '23', dns: '53', domain: '53', ftp: '21', smtp: '25', pop3: '110', tftp: '69', snmp: '161',
}

function normalizeAclPort(raw?: string): string | null {
  if (!raw) return null
  const low = raw.trim().toLowerCase()
  return NAMED_PORTS[low] ?? raw.trim()
}

export interface CliExecResult {
  output: string
  doc: NetDoc
  session: CliSessionState
  changed: boolean
}

export function getCliHelp(mode: CliMode): string {
  switch (mode) {
    case 'user': return '  enable          Vào chế độ đặc quyền\n  ping            Kiểm tra kết nối ICMP\n  traceroute      Theo vết đường đi gói tin\n  show            Hiển thị thông tin trạng thái\n  exit            Thoát phiên console'
    case 'priv': return '  configure terminal   Vào chế độ cấu hình toàn cục\n  show running-config  Xem cấu hình đang chạy\n  show ip interface brief\n  show ip route        Xem bảng định tuyến\n  show vlan brief      Xem danh sách VLAN\n  show spanning-tree   Xem cây STP\n  show ip ospf neighbor\n  show ip bgp summary\n  show standby brief   Xem trạng thái HSRP\n  show access-lists    Xem ACL\n  show ip nat translations\n  copy running-config startup-config (wr)\n  ping / traceroute / reload'
    case 'config': return '  hostname <tên>       Đặt tên thiết bị\n  interface <cổng>     Cấu hình cổng hoặc subinterface\n  vlan <id>            Tạo/sửa VLAN\n  ip routing           Bật định tuyến L3 (Switch L3)\n  ip route <net> <mask> <next-hop> [ad]\n  router ospf|eigrp|rip|bgp\n  ip dhcp pool <tên>   Cấu hình DHCP server\n  ip access-list extended <tên>\n  ip nat inside source list <acl> interface <if> overload\n  enable secret <pw>   Đặt mật khẩu đặc quyền\n  username <u> secret <p>\n  line con 0 | line vty 0 4\n  crypto key generate rsa\n  spanning-tree mode rapid-pvst | vlan <id> priority <p>\n  banner motd #<text>#'
    case 'config-if':
    case 'config-subif': return '  ip address <ip> <mask>\n  no shutdown | shutdown\n  description <text>\n  encapsulation dot1Q <vlan> [native]\n  switchport mode access|trunk\n  switchport access vlan <id>\n  switchport trunk native vlan <id>\n  switchport trunk allowed vlan <list>\n  spanning-tree portfast | bpduguard enable\n  channel-group <id> mode active|passive|on\n  clock rate <bps>\n  ip helper-address <ip>\n  ip nat inside|outside\n  ip access-group <name> in|out\n  standby <grp> ip <vip> | priority <p> | preempt\n  power inline auto|never'
    default: return '  exit   Quay lại chế độ trước\n  end    Về chế độ đặc quyền (#)'
  }
}

export function generateRunningConfig(dev: NetDevice): string {
  const lines: string[] = [
    '!',
    `hostname ${dev.config.hostname}`,
    '!',
  ]
  if (dev.config.enableSecret) lines.push(`enable secret 5 ${dev.config.enableSecret}`)
  if (dev.config.domainName) lines.push(`ip domain-name ${dev.config.domainName}`)
  if (dev.config.ipRouting) lines.push('ip routing')
  if (dev.config.ipv6UnicastRouting) lines.push('ipv6 unicast-routing')
  if (dev.config.bannerMotd) lines.push(`banner motd #${dev.config.bannerMotd}#`)
  for (const u of dev.config.localUsers) lines.push(`username ${u.username} privilege ${u.privilege} secret ${u.secret}`)
  for (const ex of dev.config.dhcpExcluded) lines.push(`ip dhcp excluded-address ${ex.start} ${ex.end}`)
  for (const pool of dev.config.dhcpPools) {
    lines.push(`ip dhcp pool ${pool.name}`)
    lines.push(` network ${pool.network} ${pool.mask}`)
    lines.push(` default-router ${pool.defaultRouter}`)
    if (pool.dnsServer) lines.push(` dns-server ${pool.dnsServer}`)
  }
  for (const v of dev.config.vlans.filter(x => x.id !== 1)) {
    lines.push(`vlan ${v.id}`)
    lines.push(` name ${v.name}`)
  }
  for (const p of dev.ports) {
    if (p.media === 'console' || p.media === 'power') continue
    lines.push(`interface ${p.id}`)
    if (p.description) lines.push(` description ${p.description}`)
    if (p.switchportMode === 'routed') {
      lines.push(' no switchport')
    } else if (p.switchportMode === 'trunk') {
      if (p.trunkEncap) lines.push(` switchport trunk encapsulation ${p.trunkEncap}`)
      lines.push(' switchport mode trunk')
      if (p.nativeVlan && p.nativeVlan !== 1) lines.push(` switchport trunk native vlan ${p.nativeVlan}`)
      if (p.trunkAllowedVlans && p.trunkAllowedVlans !== '1-4094') lines.push(` switchport trunk allowed vlan ${p.trunkAllowedVlans}`)
    } else if (p.switchportMode === 'access' && p.accessVlan && p.accessVlan !== 1) {
      lines.push(` switchport access vlan ${p.accessVlan}`)
    }
    if (p.nameif) lines.push(` nameif ${p.nameif}`)
    if (typeof p.securityLevel === 'number') lines.push(` security-level ${p.securityLevel}`)
    if (p.portfast) lines.push(' spanning-tree portfast')
    if (p.bpduGuard) lines.push(' spanning-tree bpduguard enable')
    if (p.channelGroup) lines.push(` channel-group ${p.channelGroup} mode ${p.channelMode ?? 'active'}`)
    if (p.ip && p.mask) lines.push(` ip address ${p.ip} ${p.mask}`)
    if (p.clockRate) lines.push(` clock rate ${p.clockRate}`)
    if (p.natRole) lines.push(` ip nat ${p.natRole}`)
    if (p.dhcpRelay) lines.push(` ip helper-address ${p.dhcpRelay}`)
    if (p.aclIn) lines.push(` ip access-group ${p.aclIn} in`)
    if (p.aclOut) lines.push(` ip access-group ${p.aclOut} out`)
    if (p.standbyGroup) {
      lines.push(` standby ${p.standbyGroup.id} ip ${p.standbyGroup.vip}`)
      lines.push(` standby ${p.standbyGroup.id} priority ${p.standbyGroup.priority}`)
      if (p.standbyGroup.preempt) lines.push(` standby ${p.standbyGroup.id} preempt`)
    }
    if (p.shutdown) lines.push(' shutdown')
    for (const sub of p.subInterfaces ?? []) {
      lines.push(`interface ${sub.id}`)
      lines.push(` encapsulation dot1Q ${sub.vlan}`)
      if (sub.ip && sub.mask) lines.push(` ip address ${sub.ip} ${sub.mask}`)
      if (sub.natRole) lines.push(` ip nat ${sub.natRole}`)
      if (sub.dhcpRelay) lines.push(` ip helper-address ${sub.dhcpRelay}`)
      if (sub.aclIn) lines.push(` ip access-group ${sub.aclIn} in`)
      if (sub.aclOut) lines.push(` ip access-group ${sub.aclOut} out`)
      if (sub.standbyGroup) {
        lines.push(` standby ${sub.standbyGroup.id} ip ${sub.standbyGroup.vip}`)
        lines.push(` standby ${sub.standbyGroup.id} priority ${sub.standbyGroup.priority}`)
        if (sub.standbyGroup.preempt) lines.push(` standby ${sub.standbyGroup.id} preempt`)
      }
    }
  }
  for (const svi of dev.config.svis ?? []) {
    if (!svi.ip && svi.vlan === 1) continue
    lines.push(`interface Vlan${svi.vlan}`)
    if (svi.ip && svi.mask) lines.push(` ip address ${svi.ip} ${svi.mask}`)
    if (svi.dhcpRelay) lines.push(` ip helper-address ${svi.dhcpRelay}`)
    if (svi.shutdown) lines.push(' shutdown')
  }
  if (dev.config.ospf) {
    lines.push(`router ospf ${dev.config.ospf.processId}`)
    if (dev.config.ospf.routerId) lines.push(` router-id ${dev.config.ospf.routerId}`)
    for (const n of dev.config.ospf.networks) lines.push(` network ${n.network} ${n.wildcard} area ${n.area}`)
  }
  if (dev.config.eigrp) {
    lines.push(`router eigrp ${dev.config.eigrp.asNumber}`)
    for (const n of dev.config.eigrp.networks) lines.push(` network ${n.network}${n.wildcard ? ' ' + n.wildcard : ''}`)
    if (dev.config.eigrp.noAutoSummary) lines.push(' no auto-summary')
  }
  if (dev.config.rip) {
    lines.push('router rip')
    lines.push(` version ${dev.config.rip.version}`)
    for (const n of dev.config.rip.networks) lines.push(` network ${n}`)
    if (dev.config.rip.noAutoSummary) lines.push(' no auto-summary')
  }
  if (dev.config.bgp) {
    lines.push(`router bgp ${dev.config.bgp.localAs}`)
    for (const n of dev.config.bgp.neighbors) lines.push(` neighbor ${n.ip} remote-as ${n.remoteAs}`)
    for (const net of dev.config.bgp.networks) lines.push(` network ${net.prefix} mask ${net.mask}`)
  }
  for (const sr of dev.config.staticRoutes) {
    lines.push(`ip route ${sr.prefix} ${sr.mask} ${sr.nextHop ?? sr.outPort ?? ''}${sr.ad && sr.ad !== 1 ? ' ' + sr.ad : ''}`)
  }
  if (dev.config.nat?.overload) {
    lines.push(`ip nat inside source list ${dev.config.nat.overload.acl} interface ${dev.config.nat.overload.outPort} overload`)
  }
  for (const st of dev.config.nat?.statics ?? []) {
    lines.push(`ip nat inside source static ${st.insideLocal} ${st.insideGlobal}`)
  }
  for (const acl of dev.config.acls) {
    lines.push(`ip access-list ${acl.type} ${acl.name}`)
    for (const r of acl.rules) {
      lines.push(` ${r.action} ${r.protocol} ${r.src}${r.dst ? ' ' + r.dst : ''}${r.dstPort ? ' eq ' + r.dstPort : ''}`)
    }
  }
  lines.push('end')
  return lines.join('\n')
}

export function executeIosCommand(
  doc: NetDoc,
  deviceId: string,
  sessionIn: CliSessionState,
  rawLine: string,
): CliExecResult {
  const line = rawLine.trim()
  const session: CliSessionState = { ...sessionIn, activeIfs: [...sessionIn.activeIfs], history: [...sessionIn.history] }
  if (!line) return { output: '', doc, session, changed: false }
  if (line === '?') return { output: getCliHelp(session.mode), doc, session, changed: false }
  session.history.push(line)

  const devIdx = doc.devices.findIndex(d => d.id === deviceId)
  if (devIdx < 0) return { output: '% Thiết bị không tồn tại.', doc, session, changed: false }
  const origDev = doc.devices[devIdx]
  if (!origDev.powerOn) return { output: '% Thiết bị đang tắt nguồn. Hãy gạt công tắc POWER sang ON.', doc, session, changed: false }

  const dev: NetDevice = structuredClone(origDev)
  const updateDoc = (): NetDoc => ({
    ...doc,
    devices: doc.devices.map((d, i) => i === devIdx ? dev : d),
  })

  // Xử lý lệnh "do <cmd>" trong config mode
  if (session.mode.startsWith('config') && /^do\s+/i.test(line)) {
    const inner = line.replace(/^do\s+/i, '')
    const res = executeIosCommand(doc, deviceId, { ...session, mode: 'priv' }, inner)
    return { ...res, session }
  }

  const tokens = line.split(/\s+/)
  const first = tokens[0].toLowerCase()

  // ---- Chuyển mode nhanh ----
  if (first === 'end' || line === '\x1a') {
    session.mode = 'priv'
    return { output: '', doc, session, changed: false }
  }
  if (first === 'exit') {
    if (session.mode === 'config') session.mode = 'priv'
    else if (session.mode.startsWith('config')) session.mode = 'config'
    else if (session.mode === 'priv') session.mode = 'user'
    return { output: '', doc, session, changed: false }
  }

  // ---- User EXEC ----
  if (session.mode === 'user') {
    if ('enable'.startsWith(first) || first === 'en') {
      session.mode = 'priv'
      return { output: '', doc, session, changed: false }
    }
    if (first === 'ping' || first === 'traceroute' || first === 'tracert' || 'show'.startsWith(first)) {
      return executeShowOrExec(doc, dev, session, line, tokens)
    }
    return { output: `${' '.repeat(0)}^\n% Invalid input detected at '^' marker.`, doc, session, changed: false }
  }

  // ---- Privileged EXEC ----
  if (session.mode === 'priv') {
    if (/^conf(ig(ure)?)?\s+t(er(m(inal)?)?)?$/i.test(line)) {
      session.mode = 'config'
      return { output: 'Enter configuration commands, one per line.  End with CNTL/Z.', doc, session, changed: false }
    }
    if (first === 'wr' || first === 'write' || /^copy\s+run\S*\s+start\S*/i.test(line)) {
      dev.config.startupConfigText = generateRunningConfig(dev)
      return { output: 'Building configuration...\n[OK]', doc: updateDoc(), session, changed: true }
    }
    const tftpCopy = line.match(/^copy\s+run\S*\s+tftp:?$/i)
    if (tftpCopy) {
      dev.config.tftpBackups = { ...(dev.config.tftpBackups ?? {}), [`${dev.config.hostname}-confg`]: generateRunningConfig(dev) }
      return { output: `[OK - ${generateRunningConfig(dev).length} bytes đã sao lưu vào TFTP]`, doc: updateDoc(), session, changed: true }
    }
    if (first === 'reload') {
      return { output: 'Proceed with reload? [confirm]\nSystem restarted (giữ nguyên startup-config trong NVRAM).', doc, session, changed: false }
    }
    if ('show'.startsWith(first) || first === 'ping' || first === 'traceroute' || first === 'tracert' || first === 'ssh') {
      return executeShowOrExec(doc, dev, session, line, tokens)
    }
    return { output: `^\n% Invalid input detected at '^' marker.`, doc, session, changed: false }
  }

  // ---- Global Config ----
  if (session.mode === 'config') {
    if (first === 'hostname' && tokens[1]) {
      dev.config.hostname = tokens[1]
      return { output: '', doc: updateDoc(), session, changed: true }
    }
    if (/^ip\s+routing$/i.test(line)) {
      dev.config.ipRouting = true
      return { output: '', doc: updateDoc(), session, changed: true }
    }
    if (/^ipv6\s+unicast-routing$/i.test(line)) {
      dev.config.ipv6UnicastRouting = true
      return { output: '', doc: updateDoc(), session, changed: true }
    }
    if (/^enable\s+secret\s+/i.test(line)) {
      dev.config.enableSecret = tokens.slice(2).join(' ')
      return { output: '', doc: updateDoc(), session, changed: true }
    }
    if (/^ip\s+domain-name\s+/i.test(line)) {
      dev.config.domainName = tokens[2]
      return { output: '', doc: updateDoc(), session, changed: true }
    }
    if (/^no\s+ip\s+domain[- ]lookup$/i.test(line)) {
      return { output: '', doc, session, changed: false }
    }
    if (/^service\s+password-encryption$/i.test(line)) {
      dev.config.servicePasswordEncryption = true
      return { output: '', doc: updateDoc(), session, changed: true }
    }
    if (/^ip\s+ssh\s+version\s+2$/i.test(line)) {
      dev.config.sshEnabled = true
      return { output: '', doc: updateDoc(), session, changed: true }
    }
    const dgM = line.match(/^ip\s+default-gateway\s+(\d+\.\d+\.\d+\.\d+)$/i)
    if (dgM) {
      dev.config.defaultGateway = dgM[1]
      return { output: '', doc: updateDoc(), session, changed: true }
    }
    if (/^aaa\s+new-model$/i.test(line)) {
      dev.config.aaaNewModel = true
      return { output: '', doc: updateDoc(), session, changed: true }
    }
    const logM = line.match(/^logging\s+(?:host\s+)?(\d+\.\d+\.\d+\.\d+)$/i)
    if (logM) {
      dev.config.syslogHost = logM[1]
      return { output: '', doc: updateDoc(), session, changed: true }
    }
    const ntpM = line.match(/^ntp\s+server\s+(\d+\.\d+\.\d+\.\d+)$/i)
    if (ntpM) {
      dev.config.ntpServer = ntpM[1]
      return { output: '', doc: updateDoc(), session, changed: true }
    }
    const userMatch = line.match(/^username\s+(\S+)(?:\s+privilege\s+(\d+))?\s+(?:secret|password)\s+(\S+)/i)
    if (userMatch) {
      dev.config.localUsers = [
        ...dev.config.localUsers.filter(u => u.username !== userMatch[1]),
        { username: userMatch[1], privilege: Number(userMatch[2] ?? 15), secret: userMatch[3] },
      ]
      return { output: '', doc: updateDoc(), session, changed: true }
    }
    if (/^crypto\s+key\s+generate\s+rsa/i.test(line)) {
      dev.config.rsaModulus = 2048
      dev.config.sshEnabled = true
      return { output: '[OK 2048 bit RSA keys generated — SSHv2 enabled]', doc: updateDoc(), session, changed: true }
    }
    const bannerM = line.match(/^banner\s+motd\s+#([^#]*)#/i)
    if (bannerM) {
      dev.config.bannerMotd = bannerM[1]
      return { output: '', doc: updateDoc(), session, changed: true }
    }
    if (/^spanning-tree\s+mode\s+(rapid-pvst|pvst)/i.test(line)) {
      dev.config.stpMode = line.toLowerCase().includes('rapid') ? 'rapid-pvst' : 'pvst'
      return { output: '', doc: updateDoc(), session, changed: true }
    }
    const stpRootM = line.match(/^spanning-tree\s+vlan\s+([\d,-]+)\s+(priority\s+(\d+)|root\s+(primary|secondary))/i)
    if (stpRootM) {
      const prio = stpRootM[3] ? Number(stpRootM[3]) : stpRootM[4]?.toLowerCase() === 'primary' ? 24576 : 28672
      const nextMap = { ...(dev.config.stpPriorityByVlan ?? {}) }
      for (const part of stpRootM[1].split(',')) {
        const range = part.match(/^(\d+)-(\d+)$/)
        if (range) {
          for (let v = Number(range[1]); v <= Number(range[2]); v++) nextMap[v] = prio
        } else if (/^\d+$/.test(part)) {
          nextMap[Number(part)] = prio
        }
      }
      dev.config.stpPriorityByVlan = nextMap
      return { output: '', doc: updateDoc(), session, changed: true }
    }
    if (/^no\s+spanning-tree\b/i.test(line)) {
      return { output: '', doc, session, changed: false }
    }
    const vlanM = line.match(/^vlan\s+(\d+)$/i)
    if (vlanM) {
      const vid = Number(vlanM[1])
      if (!dev.config.vlans.some(v => v.id === vid)) dev.config.vlans.push({ id: vid, name: `VLAN${String(vid).padStart(4, '0')}`, state: 'active' })
      session.mode = 'config-vlan'
      session.activeVlan = vid
      return { output: '', doc: updateDoc(), session, changed: true }
    }
    const ifRangeM = line.match(/^int(?:erface)?\s+range\s+(.+)$/i)
    if (ifRangeM) {
      const ifs = expandIfRange(ifRangeM[1], dev)
      if (!ifs.length) return { output: '% Invalid interface range.', doc, session, changed: false }
      session.mode = 'config-if'
      session.activeIfs = ifs
      session.activeSubIf = undefined
      return { output: '', doc, session, changed: false }
    }
    // Hỗ trợ "interface vlan 10" (có dấu cách)
    const ifVlanSpaceM = line.match(/^int(?:erface)?\s+vlan\s+(\d+)$/i)
    if (ifVlanSpaceM) {
      const vid = Number(ifVlanSpaceM[1])
      dev.config.svis = dev.config.svis ?? []
      if (!dev.config.svis.some(s => s.vlan === vid)) {
        dev.config.svis.push({ vlan: vid, ip: '', mask: '', shutdown: false })
      }
      session.mode = 'config-if'
      session.activeIfs = [`Vlan${vid}`]
      session.activeSubIf = undefined
      return { output: '', doc: updateDoc(), session, changed: true }
    }
    const ifM = line.match(/^int(?:erface)?\s+(\S+)$/i)
    if (ifM) {
      const target = ifM[1]
      // Subinterface ví dụ Gi0/0.10 hoặc GigabitEthernet0/0.10
      const subM = target.match(/^([a-z]+\d+(?:\/\d+)*)\.(\d+)$/i)
      if (subM) {
        const parent = normalizeIfName(subM[1], dev)
        if (!parent) return { output: `% Invalid interface ${target}`, doc, session, changed: false }
        const id = `${parent}.${subM[2]}`
        const pObj = dev.ports.find(p => p.id === parent)!
        pObj.subInterfaces = pObj.subInterfaces ?? []
        if (!pObj.subInterfaces.some(s => s.id === id)) {
          pObj.subInterfaces.push({ id, vlan: Number(subM[2]), ip: '', mask: '' })
        }
        session.mode = 'config-subif'
        session.activeSubIf = { parent, id, vlan: Number(subM[2]) }
        session.activeIfs = [parent]
        return { output: '', doc: updateDoc(), session, changed: true }
      }
      // SVI Vlan10
      const sviM = target.match(/^vlan(\d+)$/i)
      if (sviM) {
        const vid = Number(sviM[1])
        dev.config.svis = dev.config.svis ?? []
        if (!dev.config.svis.some(s => s.vlan === vid)) {
          dev.config.svis.push({ vlan: vid, ip: '', mask: '', shutdown: false })
        }
        session.mode = 'config-if'
        session.activeIfs = [`Vlan${vid}`]
        session.activeSubIf = undefined
        return { output: '', doc: updateDoc(), session, changed: true }
      }
      const norm = normalizeIfName(target, dev)
      if (!norm) return { output: `% Invalid interface ${target}`, doc, session, changed: false }
      session.mode = 'config-if'
      session.activeIfs = [norm]
      session.activeSubIf = undefined
      return { output: '', doc, session, changed: false }
    }
    const routeM = line.match(/^ip\s+route\s+(\d+\.\d+\.\d+\.\d+)\s+(\d+\.\d+\.\d+\.\d+)\s+(\S+)(?:\s+(\d+))?$/i)
    if (routeM) {
      const next = routeM[3]
      const isIp = /^\d+\.\d+\.\d+\.\d+$/.test(next)
      dev.config.staticRoutes.push({
        prefix: routeM[1],
        mask: routeM[2],
        nextHop: isIp ? next : undefined,
        outPort: isIp ? undefined : next,
        ad: routeM[4] ? Number(routeM[4]) : 1,
      })
      return { output: '', doc: updateDoc(), session, changed: true }
    }
    // Cisco ASA static route: route <ifname> <prefix> <mask> <nextHop>
    const asaRouteM = line.match(/^route\s+(\S+)\s+(\d+\.\d+\.\d+\.\d+)\s+(\d+\.\d+\.\d+\.\d+)\s+(\d+\.\d+\.\d+\.\d+)$/i)
    if (asaRouteM) {
      const ifByNameif = dev.ports.find(p => p.nameif?.toLowerCase() === asaRouteM[1].toLowerCase())?.id
      dev.config.staticRoutes.push({
        prefix: asaRouteM[2],
        mask: asaRouteM[3],
        nextHop: asaRouteM[4],
        outPort: ifByNameif,
        ad: 1,
      })
      return { output: '', doc: updateDoc(), session, changed: true }
    }
    // Numbered ACLs (Standard 1-99/1300-1999 & Extended 100-199/2000-2699)
    const numExtAclM = line.match(/^access-list\s+(\d+)\s+(permit|deny)\s+(ip|icmp|tcp|udp|any)\s+(any|host\s+\S+|\d+\.\d+\.\d+\.\d+\s+\d+\.\d+\.\d+\.\d+)(?:\s+(any|host\s+\S+|\d+\.\d+\.\d+\.\d+\s+\d+\.\d+\.\d+\.\d+))?(?:\s+eq\s+(\S+))?/i)
    if (numExtAclM) {
      const num = numExtAclM[1]
      let acl = dev.config.acls.find(a => a.name === num)
      if (!acl) {
        acl = { name: num, type: 'extended', rules: [] }
        dev.config.acls.push(acl)
      }
      acl.rules.push({
        seq: (acl.rules.length + 1) * 10,
        action: numExtAclM[2].toLowerCase() as 'permit' | 'deny',
        protocol: numExtAclM[3].toLowerCase() as 'ip' | 'icmp' | 'tcp' | 'udp' | 'any',
        src: numExtAclM[4],
        dst: numExtAclM[5] ?? 'any',
        dstPort: normalizeAclPort(numExtAclM[6]),
      })
      return { output: '', doc: updateDoc(), session, changed: true }
    }
    const numStdAclM = line.match(/^access-list\s+(\d+)\s+(permit|deny)\s+(any|host\s+\S+|\d+\.\d+\.\d+\.\d+\s+\d+\.\d+\.\d+\.\d+|\d+\.\d+\.\d+\.\d+)$/i)
    if (numStdAclM) {
      const num = numStdAclM[1]
      let acl = dev.config.acls.find(a => a.name === num)
      if (!acl) {
        acl = { name: num, type: 'standard', rules: [] }
        dev.config.acls.push(acl)
      }
      acl.rules.push({
        seq: (acl.rules.length + 1) * 10,
        action: numStdAclM[2].toLowerCase() as 'permit' | 'deny',
        protocol: 'ip',
        src: numStdAclM[3],
        dst: 'any',
      })
      return { output: '', doc: updateDoc(), session, changed: true }
    }
    const exM = line.match(/^ip\s+dhcp\s+excluded-address\s+(\d+\.\d+\.\d+\.\d+)(?:\s+(\d+\.\d+\.\d+\.\d+))?$/i)
    if (exM) {
      dev.config.dhcpExcluded.push({ start: exM[1], end: exM[2] ?? exM[1] })
      return { output: '', doc: updateDoc(), session, changed: true }
    }
    const dhcpM = line.match(/^ip\s+dhcp\s+pool\s+(\S+)$/i)
    if (dhcpM) {
      if (!dev.config.dhcpPools.some(p => p.name === dhcpM[1])) {
        dev.config.dhcpPools.push({ name: dhcpM[1], network: '', mask: '', defaultRouter: '' })
      }
      session.mode = 'config-dhcp'
      session.activeDhcpPool = dhcpM[1]
      return { output: '', doc: updateDoc(), session, changed: true }
    }
    const ospfM = line.match(/^router\s+ospf\s+(\d+)$/i)
    if (ospfM) {
      dev.config.ospf = dev.config.ospf ?? { processId: Number(ospfM[1]), networks: [] }
      session.mode = 'config-router-ospf'
      session.activeRouterId = Number(ospfM[1])
      return { output: '', doc: updateDoc(), session, changed: true }
    }
    const eigrpM = line.match(/^router\s+eigrp\s+(\d+)$/i)
    if (eigrpM) {
      dev.config.eigrp = dev.config.eigrp ?? { asNumber: Number(eigrpM[1]), networks: [], noAutoSummary: true }
      session.mode = 'config-router-eigrp'
      return { output: '', doc: updateDoc(), session, changed: true }
    }
    if (/^router\s+rip$/i.test(line)) {
      dev.config.rip = dev.config.rip ?? { version: 2, networks: [], noAutoSummary: true }
      session.mode = 'config-router-rip'
      return { output: '', doc: updateDoc(), session, changed: true }
    }
    const bgpM = line.match(/^router\s+bgp\s+(\d+)$/i)
    if (bgpM) {
      dev.config.bgp = dev.config.bgp ?? { localAs: Number(bgpM[1]), neighbors: [], networks: [] }
      session.mode = 'config-router-bgp'
      return { output: '', doc: updateDoc(), session, changed: true }
    }
    const natOvM = line.match(/^ip\s+nat\s+inside\s+source\s+list\s+(\S+)\s+interface\s+(\S+)\s+overload$/i)
    if (natOvM) {
      const outPort = normalizeIfName(natOvM[2], dev) ?? natOvM[2]
      dev.config.nat = { ...(dev.config.nat ?? { statics: [] }), overload: { acl: natOvM[1], outPort } }
      return { output: '', doc: updateDoc(), session, changed: true }
    }
    const natStM = line.match(/^ip\s+nat\s+inside\s+source\s+static\s+(\d+\.\d+\.\d+\.\d+)\s+(\d+\.\d+\.\d+\.\d+)$/i)
    if (natStM) {
      dev.config.nat = { ...(dev.config.nat ?? { statics: [] }), statics: [...(dev.config.nat?.statics ?? []), { insideLocal: natStM[1], insideGlobal: natStM[2] }] }
      return { output: '', doc: updateDoc(), session, changed: true }
    }
    const aclM = line.match(/^ip\s+access-list\s+(standard|extended)\s+(\S+)$/i)
    if (aclM) {
      const type = aclM[1].toLowerCase() as 'standard' | 'extended'
      if (!dev.config.acls.some(a => a.name === aclM[2])) dev.config.acls.push({ name: aclM[2], type, rules: [] })
      session.mode = 'config-nacl'
      session.activeAclName = aclM[2]
      session.activeAclType = type
      return { output: '', doc: updateDoc(), session, changed: true }
    }
    if (/^line\s+(con|vty)\b/i.test(line)) {
      session.mode = 'config-line'
      session.activeLine = line.toLowerCase().includes('con') ? 'con' : 'vty'
      return { output: '', doc, session, changed: false }
    }
    return { output: `^\n% Invalid input detected at '^' marker.`, doc, session, changed: false }
  }

  // ---- Cho phép chuyển nhanh sang VLAN hoặc Interface từ các config sub-mode giống Cisco IOS thật ----
  if (session.mode === 'config-vlan' || session.mode === 'config-if' || session.mode === 'config-subif' || session.mode.startsWith('config-router') || session.mode === 'config-dhcp' || session.mode === 'config-nacl') {
    if (/^vlan\s+\d+$/i.test(line)) {
      const vid = Number(line.match(/(\d+)$/)![1])
      if (!dev.config.vlans.some(v => v.id === vid)) dev.config.vlans.push({ id: vid, name: `VLAN${String(vid).padStart(4, '0')}`, state: 'active' })
      session.mode = 'config-vlan'
      session.activeVlan = vid
      return { output: '', doc: updateDoc(), session, changed: true }
    }
    if (/^int(?:erface)?\s+/i.test(line)) {
      const res = executeIosCommand(doc, deviceId, { ...session, mode: 'config' }, line)
      return res
    }
  }

  // ---- VLAN Config ----
  if (session.mode === 'config-vlan' && session.activeVlan) {
    const nameM = line.match(/^name\s+(.+)$/i)
    if (nameM) {
      const v = dev.config.vlans.find(x => x.id === session.activeVlan)
      if (v) v.name = nameM[1].trim()
      return { output: '', doc: updateDoc(), session, changed: true }
    }
    return { output: `^\n% Invalid input detected at '^' marker.`, doc, session, changed: false }
  }

  // ---- Subinterface Config ----
  if (session.mode === 'config-subif' && session.activeSubIf) {
    const pObj = dev.ports.find(p => p.id === session.activeSubIf!.parent)
    const sub = pObj?.subInterfaces?.find(s => s.id === session.activeSubIf!.id)
    if (!sub) return { output: '% Subinterface error.', doc, session, changed: false }
    const encM = line.match(/^encapsulation\s+dot1q\s+(\d+)/i)
    if (encM) { sub.vlan = Number(encM[1]); return { output: '', doc: updateDoc(), session, changed: true } }
    const ipM = line.match(/^ip\s+add(?:ress)?\s+(\d+\.\d+\.\d+\.\d+)\s+(\d+\.\d+\.\d+\.\d+)$/i)
    if (ipM) { sub.ip = ipM[1]; sub.mask = ipM[2]; return { output: '', doc: updateDoc(), session, changed: true } }
    const helpM = line.match(/^ip\s+helper-address\s+(\d+\.\d+\.\d+\.\d+)$/i)
    if (helpM) { sub.dhcpRelay = helpM[1]; return { output: '', doc: updateDoc(), session, changed: true } }
    if (/^ip\s+nat\s+(inside|outside)/i.test(line)) { sub.natRole = line.toLowerCase().includes('outside') ? 'outside' : 'inside'; return { output: '', doc: updateDoc(), session, changed: true } }
    const aclM = line.match(/^ip\s+access-group\s+(\S+)\s+(in|out)/i)
    if (aclM) { if (aclM[2].toLowerCase() === 'in') sub.aclIn = aclM[1]; else sub.aclOut = aclM[1]; return { output: '', doc: updateDoc(), session, changed: true } }
    const sbIpM = line.match(/^standby\s+(\d+)\s+ip\s+(\d+\.\d+\.\d+\.\d+)/i)
    if (sbIpM) { sub.standbyGroup = { id: Number(sbIpM[1]), vip: sbIpM[2], priority: sub.standbyGroup?.priority ?? 100, preempt: sub.standbyGroup?.preempt ?? false }; return { output: '', doc: updateDoc(), session, changed: true } }
    const sbPrioM = line.match(/^standby\s+(\d+)\s+priority\s+(\d+)/i)
    if (sbPrioM) { sub.standbyGroup = { id: Number(sbPrioM[1]), vip: sub.standbyGroup?.vip ?? '', priority: Number(sbPrioM[2]), preempt: sub.standbyGroup?.preempt ?? false }; return { output: '', doc: updateDoc(), session, changed: true } }
    const sbPreM = line.match(/^standby\s+(\d+)\s+preempt/i)
    if (sbPreM) { sub.standbyGroup = { id: Number(sbPreM[1]), vip: sub.standbyGroup?.vip ?? '', priority: sub.standbyGroup?.priority ?? 100, preempt: true }; return { output: '', doc: updateDoc(), session, changed: true } }
    if (/^desc(?:ription)?\s+/i.test(line)) { return { output: '', doc, session, changed: false } }
    if (/^no\s+sh(?:ut(?:down)?)?$/i.test(line)) { sub.shutdown = false; return { output: '', doc: updateDoc(), session, changed: true } }
    if (/^sh(?:ut(?:down)?)?$/i.test(line)) { sub.shutdown = true; return { output: '', doc: updateDoc(), session, changed: true } }
    return { output: `^\n% Invalid input detected at '^' marker.`, doc, session, changed: false }
  }

  // ---- Interface Config (hoặc SVI) ----
  if (session.mode === 'config-if') {
    for (const ifId of session.activeIfs) {
      if (ifId.startsWith('Vlan')) {
        const vid = Number(ifId.slice(4))
        const svi = dev.config.svis?.find(s => s.vlan === vid)
        if (!svi) continue
        const ipM = line.match(/^ip\s+add(?:ress)?\s+(\d+\.\d+\.\d+\.\d+)\s+(\d+\.\d+\.\d+\.\d+)$/i)
        if (ipM) { svi.ip = ipM[1]; svi.mask = ipM[2] }
        else if (/^no\s+ip\s+add/i.test(line)) { svi.ip = ''; svi.mask = '' }
        else if (/^no\s+sh/i.test(line)) svi.shutdown = false
        else if (/^sh/i.test(line)) svi.shutdown = true
        else if (/^desc(?:ription)?\s+/i.test(line)) { /* noop */ }
        else if (/^ip\s+helper-address\s+/i.test(line)) svi.dhcpRelay = tokens[2]
        else if (/^ip\s+ospf\s+/i.test(line)) {
          const areaM = line.match(/area\s+(\d+)/i)
          if (areaM) svi.ospfArea = Number(areaM[1])
        } else if (/^standby\s+(\d+)\s+ip\s+(\d+\.\d+\.\d+\.\d+)/i.test(line)) {
          const m = line.match(/^standby\s+(\d+)\s+ip\s+(\d+\.\d+\.\d+\.\d+)/i)!
          svi.standbyGroup = { id: Number(m[1]), vip: m[2], priority: svi.standbyGroup?.priority ?? 100, preempt: svi.standbyGroup?.preempt ?? false }
        } else if (/^standby\s+(\d+)\s+priority\s+(\d+)/i.test(line)) {
          const m = line.match(/^standby\s+(\d+)\s+priority\s+(\d+)/i)!
          svi.standbyGroup = { id: Number(m[1]), vip: svi.standbyGroup?.vip ?? '', priority: Number(m[2]), preempt: svi.standbyGroup?.preempt ?? false }
        } else if (/^standby\s+(\d+)\s+preempt/i.test(line)) {
          const m = line.match(/^standby\s+(\d+)\s+preempt/i)!
          svi.standbyGroup = { id: Number(m[1]), vip: svi.standbyGroup?.vip ?? '', priority: svi.standbyGroup?.priority ?? 100, preempt: true }
        } else return { output: `^\n% Invalid input detected at '^' marker.`, doc, session, changed: false }
        continue
      }
      const p: NetPortSpec | undefined = dev.ports.find(x => x.id === ifId)
      if (!p) continue
      const ipM = line.match(/^ip\s+add(?:ress)?\s+(\d+\.\d+\.\d+\.\d+)\s+(\d+\.\d+\.\d+\.\d+)$/i)
      if (ipM) { p.ip = ipM[1]; p.mask = ipM[2] }
      else if (/^ip\s+add(?:ress)?\s+dhcp$/i.test(line)) { dev.config.dhcpClientOnPort = p.id; p.ip = null; p.mask = null }
      else if (/^no\s+ip\s+add/i.test(line)) { p.ip = null; p.mask = null }
      else if (/^no\s+sh(?:ut(?:down)?)?$/i.test(line)) p.shutdown = false
      else if (/^sh(?:ut(?:down)?)?$/i.test(line)) p.shutdown = true
      else if (/^desc(?:ription)?\s+/i.test(line)) p.description = line.replace(/^desc(?:ription)?\s+/i, '')
      else if (/^no\s+sw(?:itchport)?$/i.test(line)) p.switchportMode = 'routed'
      else if (/^sw(?:itchport)?$/i.test(line)) p.switchportMode = 'access'
      else if (/^sw(?:itchport)?\s+trunk\s+encap(?:sulation)?\s+(dot1q|isl)/i.test(line)) {
        p.trunkEncap = line.toLowerCase().includes('isl') ? 'isl' : 'dot1q'
      } else if (/^sw(?:itchport)?\s+mode\s+(access|trunk)/i.test(line)) p.switchportMode = line.toLowerCase().includes('trunk') ? 'trunk' : 'access'
      else if (/^sw(?:itchport)?\s+access\s+vlan\s+(\d+)/i.test(line)) {
        const vid = Number(line.match(/(\d+)$/)![1])
        p.accessVlan = vid
        if (!dev.config.vlans.some(v => v.id === vid)) dev.config.vlans.push({ id: vid, name: `VLAN${String(vid).padStart(4, '0')}`, state: 'active' })
      } else if (/^sw(?:itchport)?\s+voice\s+vlan\s+(\d+)/i.test(line)) {
        p.voiceVlan = Number(line.match(/(\d+)$/)![1])
      } else if (/^sw(?:itchport)?\s+trunk\s+native\s+vlan\s+(\d+)/i.test(line)) p.nativeVlan = Number(line.match(/(\d+)$/)![1])
      else if (/^sw(?:itchport)?\s+trunk\s+allowed\s+vlan\s+(\S+)/i.test(line)) p.trunkAllowedVlans = line.match(/(\S+)$/)![1]
      else if (/^nameif\s+(\S+)/i.test(line)) p.nameif = line.match(/^nameif\s+(\S+)/i)![1].toLowerCase()
      else if (/^security-level\s+(\d+)/i.test(line)) p.securityLevel = Number(line.match(/(\d+)$/)![1])
      else if (/^spanning-tree\s+portfast/i.test(line)) p.portfast = !line.toLowerCase().startsWith('no ')
      else if (/^spanning-tree\s+bpduguard\s+enable/i.test(line)) p.bpduGuard = true
      else if (/^channel-group\s+(\d+)\s+mode\s+(\S+)/i.test(line)) {
        const m = line.match(/^channel-group\s+(\d+)\s+mode\s+(\S+)/i)!
        p.channelGroup = Number(m[1])
        p.channelMode = m[2].toLowerCase() as NetPortSpec['channelMode']
      } else if (/^clock\s+rate\s+(\d+)/i.test(line)) p.clockRate = Number(line.match(/(\d+)$/)![1])
      else if (/^ip\s+nat\s+(inside|outside)/i.test(line)) p.natRole = line.toLowerCase().includes('outside') ? 'outside' : 'inside'
      else if (/^ip\s+helper-address\s+(\d+\.\d+\.\d+\.\d+)/i.test(line)) p.dhcpRelay = line.match(/(\d+\.\d+\.\d+\.\d+)/)![1]
      else if (/^ip\s+access-group\s+(\S+)\s+(in|out)/i.test(line)) {
        const m = line.match(/^ip\s+access-group\s+(\S+)\s+(in|out)/i)!
        if (m[2].toLowerCase() === 'in') p.aclIn = m[1]
        else p.aclOut = m[1]
      } else if (/^standby\s+(\d+)\s+ip\s+(\d+\.\d+\.\d+\.\d+)/i.test(line)) {
        const m = line.match(/^standby\s+(\d+)\s+ip\s+(\d+\.\d+\.\d+\.\d+)/i)!
        p.standbyGroup = { id: Number(m[1]), vip: m[2], priority: p.standbyGroup?.priority ?? 100, preempt: p.standbyGroup?.preempt ?? false }
      } else if (/^standby\s+(\d+)\s+priority\s+(\d+)/i.test(line)) {
        const m = line.match(/^standby\s+(\d+)\s+priority\s+(\d+)/i)!
        p.standbyGroup = { id: Number(m[1]), vip: p.standbyGroup?.vip ?? '', priority: Number(m[2]), preempt: p.standbyGroup?.preempt ?? false }
      } else if (/^standby\s+(\d+)\s+preempt/i.test(line)) {
        const m = line.match(/^standby\s+(\d+)\s+preempt/i)!
        p.standbyGroup = { id: Number(m[1]), vip: p.standbyGroup?.vip ?? '', priority: p.standbyGroup?.priority ?? 100, preempt: true }
      } else if (/^power\s+inline\s+(auto|never|static)/i.test(line)) {
        p.powerInline = tokens[2].toLowerCase() as 'auto' | 'never' | 'static'
      } else if (/^no\s+mdix\s+auto/i.test(line)) {
        p.mdixAuto = false
      } else if (/^mdix\s+auto/i.test(line)) {
        p.mdixAuto = true
      } else {
        return { output: `^\n% Invalid input detected at '^' marker.`, doc, session, changed: false }
      }
    }
    return { output: '', doc: updateDoc(), session, changed: true }
  }

  // ---- Router OSPF ----
  if (session.mode === 'config-router-ospf' && dev.config.ospf) {
    const ridM = line.match(/^router-id\s+(\d+\.\d+\.\d+\.\d+)/i)
    if (ridM) { dev.config.ospf.routerId = ridM[1]; return { output: '', doc: updateDoc(), session, changed: true } }
    const netM = line.match(/^network\s+(\d+\.\d+\.\d+\.\d+)\s+(\d+\.\d+\.\d+\.\d+)\s+area\s+(\d+)/i)
    if (netM) {
      dev.config.ospf.networks.push({ network: netM[1], wildcard: netM[2], area: Number(netM[3]) })
      return { output: '', doc: updateDoc(), session, changed: true }
    }
    if (/^default-information\s+originate/i.test(line)) { dev.config.ospf.defaultInfoOriginate = true; return { output: '', doc: updateDoc(), session, changed: true } }
    const piM = line.match(/^passive-interface\s+(\S+)/i)
    if (piM) {
      if (piM[1].toLowerCase() === 'default') dev.config.ospf.passiveDefault = true
      else {
        const ifId = normalizeIfName(piM[1], dev)
        const port = ifId ? dev.ports.find(p => p.id === ifId) : undefined
        if (port) port.ospfPassive = true
      }
      return { output: '', doc: updateDoc(), session, changed: true }
    }
    return { output: `^\n% Invalid input detected at '^' marker.`, doc, session, changed: false }
  }

  // ---- Router EIGRP ----
  if (session.mode === 'config-router-eigrp' && dev.config.eigrp) {
    const ridM = line.match(/^(?:eigrp\s+)?router-id\s+(\d+\.\d+\.\d+\.\d+)/i)
    if (ridM) { dev.config.eigrp.routerId = ridM[1]; return { output: '', doc: updateDoc(), session, changed: true } }
    const netM = line.match(/^network\s+(\d+\.\d+\.\d+\.\d+)(?:\s+(\d+\.\d+\.\d+\.\d+))?/i)
    if (netM) { dev.config.eigrp.networks.push({ network: netM[1], wildcard: netM[2] }); return { output: '', doc: updateDoc(), session, changed: true } }
    if (/^no\s+auto-summary/i.test(line)) { dev.config.eigrp.noAutoSummary = true; return { output: '', doc: updateDoc(), session, changed: true } }
    if (/^passive-interface\s+/i.test(line)) { return { output: '', doc, session, changed: false } }
    return { output: `^\n% Invalid input detected at '^' marker.`, doc, session, changed: false }
  }

  // ---- Router RIP ----
  if (session.mode === 'config-router-rip' && dev.config.rip) {
    const vM = line.match(/^version\s+(1|2)/i)
    if (vM) { dev.config.rip.version = Number(vM[1]) as 1 | 2; return { output: '', doc: updateDoc(), session, changed: true } }
    const netM = line.match(/^network\s+(\d+\.\d+\.\d+\.\d+)/i)
    if (netM) { dev.config.rip.networks.push(netM[1]); return { output: '', doc: updateDoc(), session, changed: true } }
    if (/^no\s+auto-summary/i.test(line)) { dev.config.rip.noAutoSummary = true; return { output: '', doc: updateDoc(), session, changed: true } }
    if (/^default-information\s+originate/i.test(line)) { dev.config.rip.defaultInfoOriginate = true; return { output: '', doc: updateDoc(), session, changed: true } }
    return { output: `^\n% Invalid input detected at '^' marker.`, doc, session, changed: false }
  }

  // ---- Router BGP ----
  if (session.mode === 'config-router-bgp' && dev.config.bgp) {
    const ridM = line.match(/^bgp\s+router-id\s+(\d+\.\d+\.\d+\.\d+)/i)
    if (ridM) { dev.config.bgp.routerId = ridM[1]; return { output: '', doc: updateDoc(), session, changed: true } }
    const nbM = line.match(/^neighbor\s+(\d+\.\d+\.\d+\.\d+)\s+remote-as\s+(\d+)/i)
    if (nbM) { dev.config.bgp.neighbors.push({ ip: nbM[1], remoteAs: Number(nbM[2]) }); return { output: '', doc: updateDoc(), session, changed: true } }
    const netM = line.match(/^network\s+(\d+\.\d+\.\d+\.\d+)\s+mask\s+(\d+\.\d+\.\d+\.\d+)/i)
    if (netM) { dev.config.bgp.networks.push({ prefix: netM[1], mask: netM[2] }); return { output: '', doc: updateDoc(), session, changed: true } }
    return { output: `^\n% Invalid input detected at '^' marker.`, doc, session, changed: false }
  }

  // ---- DHCP Pool ----
  if (session.mode === 'config-dhcp' && session.activeDhcpPool) {
    const pool = dev.config.dhcpPools.find(p => p.name === session.activeDhcpPool)
    if (!pool) return { output: '% DHCP pool error.', doc, session, changed: false }
    const netM = line.match(/^network\s+(\d+\.\d+\.\d+\.\d+)\s+(\d+\.\d+\.\d+\.\d+)/i)
    if (netM) { pool.network = netM[1]; pool.mask = netM[2]; return { output: '', doc: updateDoc(), session, changed: true } }
    const gwM = line.match(/^default-router\s+(\d+\.\d+\.\d+\.\d+)/i)
    if (gwM) { pool.defaultRouter = gwM[1]; return { output: '', doc: updateDoc(), session, changed: true } }
    const dnsM = line.match(/^dns-server\s+(\d+\.\d+\.\d+\.\d+)/i)
    if (dnsM) { pool.dnsServer = dnsM[1]; return { output: '', doc: updateDoc(), session, changed: true } }
    return { output: `^\n% Invalid input detected at '^' marker.`, doc, session, changed: false }
  }

  // ---- Named ACL ----
  if (session.mode === 'config-nacl' && session.activeAclName) {
    const acl = dev.config.acls.find(a => a.name === session.activeAclName)
    if (!acl) return { output: '% ACL error.', doc, session, changed: false }
    const ruleM = line.match(/^(permit|deny)\s+(ip|icmp|tcp|udp|any)\s+(any|host\s+\S+|\d+\.\d+\.\d+\.\d+\s+\d+\.\d+\.\d+\.\d+)(?:\s+(any|host\s+\S+|\d+\.\d+\.\d+\.\d+\s+\d+\.\d+\.\d+\.\d+))?(?:\s+eq\s+(\S+))?/i)
    if (ruleM) {
      acl.rules.push({
        seq: (acl.rules.length + 1) * 10,
        action: ruleM[1].toLowerCase() as 'permit' | 'deny',
        protocol: ruleM[2].toLowerCase() as 'ip' | 'icmp' | 'tcp' | 'udp' | 'any',
        src: ruleM[3],
        dst: ruleM[4] ?? 'any',
        dstPort: normalizeAclPort(ruleM[5]),
      })
      return { output: '', doc: updateDoc(), session, changed: true }
    }
    const stdRuleM = line.match(/^(permit|deny)\s+(any|host\s+\S+|\d+\.\d+\.\d+\.\d+\s+\d+\.\d+\.\d+\.\d+|\d+\.\d+\.\d+\.\d+)$/i)
    if (stdRuleM) {
      acl.rules.push({
        seq: (acl.rules.length + 1) * 10,
        action: stdRuleM[1].toLowerCase() as 'permit' | 'deny',
        protocol: 'ip',
        src: stdRuleM[2],
        dst: 'any',
      })
      return { output: '', doc: updateDoc(), session, changed: true }
    }
    return { output: `^\n% Invalid input detected at '^' marker.`, doc, session, changed: false }
  }

  // ---- Line con/vty ----
  if (session.mode === 'config-line') {
    if (/^login\s+local/i.test(line)) {
      if (session.activeLine === 'con') dev.config.lineCon = { ...dev.config.lineCon, loginLocal: true }
      else dev.config.lineVty = { ...dev.config.lineVty, loginLocal: true }
      return { output: '', doc: updateDoc(), session, changed: true }
    }
    const pwM = line.match(/^password\s+(\S+)/i)
    if (pwM) {
      if (session.activeLine === 'con') dev.config.lineCon = { ...dev.config.lineCon, password: pwM[1] }
      else dev.config.lineVty = { ...dev.config.lineVty, password: pwM[1] }
      return { output: '', doc: updateDoc(), session, changed: true }
    }
    if (/^(login|logging\s+synchronous|exec-timeout\b)/i.test(line)) {
      return { output: '', doc, session, changed: false }
    }
    const tpM = line.match(/^transport\s+input\s+(ssh|telnet|all|none)/i)
    if (tpM) {
      dev.config.lineVty = { ...dev.config.lineVty, transportInput: tpM[1].toLowerCase() as 'ssh' | 'telnet' | 'all' | 'none' }
      return { output: '', doc: updateDoc(), session, changed: true }
    }
    return { output: '', doc, session, changed: false }
  }

  return { output: `^\n% Invalid input detected at '^' marker.`, doc, session, changed: false }
}

function executeShowOrExec(doc: NetDoc, dev: NetDevice, session: CliSessionState, line: string, tokens: string[]): CliExecResult {
  const snap = computeNetworkState(doc)
  const rt = snap.devices[dev.id]
  const low = line.toLowerCase()

  if (tokens[0].toLowerCase() === 'ping' && tokens[1]) {
    const res = traceEndToEndProbe(doc, snap, dev.id, tokens[1], 'ICMP')
    return {
      output: res.success
        ? `Sending 5, 100-byte ICMP Echos to ${tokens[1]}:\n!!!!!\nSuccess rate is 100 percent (5/5), round-trip avg = ${res.rttMs} ms`
        : `Sending 5, 100-byte ICMP Echos to ${tokens[1]}:\n.....\nSuccess rate is 0 percent (0/5) — ${res.summary}`,
      doc, session, changed: false,
    }
  }
  if ((tokens[0].toLowerCase() === 'traceroute' || tokens[0].toLowerCase() === 'tracert') && tokens[1]) {
    const res = traceEndToEndProbe(doc, snap, dev.id, tokens[1], 'ICMP')
    const out = res.hops.map((h, i) => `  ${i + 1}  ${h}  ${(i + 1) * 2} ms`).join('\n')
    return { output: `Tracing the route to ${tokens[1]}\n${out || '  * * * Request timed out.'}\n${res.success ? 'Trace complete.' : res.summary}`, doc, session, changed: false }
  }

  if (/^sh(ow)?\s+run/i.test(low)) return { output: generateRunningConfig(dev), doc, session, changed: false }
  if (/^sh(ow)?\s+start/i.test(low)) return { output: dev.config.startupConfigText || '% startup-config is not present', doc, session, changed: false }
  if (/^sh(ow)?\s+ip\s+int\s+br/i.test(low)) {
    const header = 'Interface              IP-Address      OK? Method Status                Protocol'
    const rows = dev.ports.filter(p => p.media !== 'console' && p.media !== 'power').map(p => {
      const st = rt?.portStates[p.id]?.status ?? 'down'
      const sCol = st === 'admin-down' ? 'administratively down' : st === 'up' ? 'up' : 'down'
      const pCol = st === 'up' ? 'up' : 'down'
      return `${p.id.padEnd(22)} ${(p.ip || 'unassigned').padEnd(15)} YES manual ${sCol.padEnd(21)} ${pCol}`
    })
    return { output: [header, ...rows].join('\n'), doc, session, changed: false }
  }
  if (/^sh(ow)?\s+ip\s+route/i.test(low)) {
    const header = 'Codes: L - local, C - connected, S - static, R - RIP, O - OSPF, D - EIGRP, B - BGP\n'
    const rows = (rt?.routingTable ?? []).map(r => `${r.code.padEnd(3)} ${r.prefix}/${maskToPrefix(r.mask) ?? 0} [${r.ad}/${r.metric}] via ${r.nextHop}, ${r.port}`)
    return { output: header + (rows.length ? rows.join('\n') : '(Bảng định tuyến trống)'), doc, session, changed: false }
  }
  if (/^sh(ow)?\s+vlan/i.test(low)) {
    const rows = dev.config.vlans.map(v => {
      const ports = dev.ports.filter(p => p.switchportMode !== 'trunk' && (p.accessVlan ?? 1) === v.id).map(p => p.id).join(', ')
      return `${String(v.id).padEnd(5)} ${v.name.padEnd(24)} ${v.state.padEnd(10)} ${ports}`
    })
    return { output: ['VLAN  Name                     Status     Ports', ...rows].join('\n'), doc, session, changed: false }
  }
  if (/^sh(ow)?\s+int(erfaces?)?\s+trunk/i.test(low)) {
    const trunks = dev.ports.filter(p => p.switchportMode === 'trunk')
    const rows = trunks.map(p => `${p.id.padEnd(12)} on          802.1q         trunking      ${p.nativeVlan ?? 1}  (${p.trunkAllowedVlans ?? '1-4094'})`)
    return { output: rows.length ? ['Port         Mode        Encapsulation  Status        Native vlan', ...rows].join('\n') : 'Không có cổng trunk nào.', doc, session, changed: false }
  }
  if (/^sh(ow)?\s+spanning-tree/i.test(low)) {
    const rows = Object.entries(rt?.stpRoles ?? {}).map(([port, info]) => `${port.padEnd(10)} ${info.role.padEnd(6)} ${info.state.padEnd(6)} Root=${info.rootBridgeId}`)
    return { output: rows.length ? [`Mode: ${dev.config.stpMode ?? 'pvst'}`, 'Interface  Role   Sts    Info', ...rows].join('\n') : 'Chưa có cổng STP hoạt động.', doc, session, changed: false }
  }
  if (/^sh(ow)?\s+ip\s+ospf\s+nei/i.test(low)) {
    const rows = (rt?.ospfNeighbors ?? []).map(n => `${n.routerId.padEnd(16)} ${n.state}/${n.role.padEnd(8)} ${n.ip.padEnd(16)} ${n.port} (Area ${n.area})`)
    return { output: rows.length ? ['Neighbor ID      State          Address          Interface', ...rows].join('\n') : 'Chưa có láng giềng OSPF.', doc, session, changed: false }
  }
  if (/^sh(ow)?\s+ip\s+eigrp\s+nei/i.test(low)) {
    const rows = (rt?.eigrpNeighbors ?? []).map(n => `${n.ip.padEnd(16)} ${n.port.padEnd(12)} AS=${n.asNumber} ${n.state}`)
    return { output: rows.length ? rows.join('\n') : 'Chưa có láng giềng EIGRP.', doc, session, changed: false }
  }
  if (/^sh(ow)?\s+ip\s+bgp/i.test(low)) {
    const rows = (rt?.bgpNeighbors ?? []).map(n => `${n.ip.padEnd(16)} AS${String(n.remoteAs).padEnd(8)} ${n.state.padEnd(12)} Pfx=${n.prefixes}`)
    return { output: rows.length ? ['Neighbor         RemoteAS  State        Prefixes', ...rows].join('\n') : 'Chưa có phiên BGP.', doc, session, changed: false }
  }
  if (/^sh(ow)?\s+standby/i.test(low)) {
    const rows = Object.entries(rt?.hsrpStates ?? {}).map(([port, h]) => `${port.padEnd(12)} Grp ${h.group} Prio ${h.priority} ${h.state.padEnd(10)} VIP ${h.vip}`)
    return { output: rows.length ? rows.join('\n') : 'Chưa cấu hình HSRP.', doc, session, changed: false }
  }
  if (/^sh(ow)?\s+access-lists/i.test(low)) {
    const blocks = dev.config.acls.map(a => `${a.type === 'extended' ? 'Extended' : 'Standard'} IP access list ${a.name}\n` + a.rules.map(r => `    ${r.seq} ${r.action} ${r.protocol} ${r.src} ${r.dst ?? ''}${r.dstPort ? ' eq ' + r.dstPort : ''}`).join('\n'))
    return { output: blocks.length ? blocks.join('\n') : 'Chưa có ACL.', doc, session, changed: false }
  }
  if (/^sh(ow)?\s+ip\s+nat\s+trans/i.test(low)) {
    const rows = (rt?.natTranslations ?? []).map(t => `${t.proto}  ${t.insideGlobal.padEnd(20)} ${t.insideLocal.padEnd(20)} ${t.outsideLocal}`)
    return { output: rows.length ? rows.join('\n') : '(Chưa có bản ghi NAT)', doc, session, changed: false }
  }
  if (/^sh(ow)?\s+ip\s+dhcp\s+binding/i.test(low)) {
    const rows = (rt?.dhcpBindings ?? []).map(b => `${b.ip.padEnd(16)} ${b.mac.padEnd(16)} ${b.hostname} (${b.pool})`)
    return { output: rows.length ? rows.join('\n') : '(Chưa có client DHCP)', doc, session, changed: false }
  }
  if (/^sh(ow)?\s+ver/i.test(low)) {
    return { output: `DNTU IOS Software, Model ${dev.modelId}, Version 15.7(3)M\nHostname: ${dev.config.hostname}\nPorts: ${dev.ports.length} | Uptime: ${rt?.uptimeSec ?? 0}s`, doc, session, changed: false }
  }
  if (/^sh(ow)?\s+mac/i.test(low)) {
    const rows = (rt?.macTable ?? []).map(m => `${String(m.vlan).padEnd(5)} ${m.mac.padEnd(16)} ${m.type.padEnd(8)} ${m.port}`)
    return { output: rows.length ? ['Vlan  Mac Address      Type     Port', ...rows].join('\n') : '(MAC table trống)', doc, session, changed: false }
  }
  if (/^sh(ow)?\s+etherchannel/i.test(low)) {
    const grouped = new Map<number, string[]>()
    for (const p of dev.ports) if (p.channelGroup) grouped.set(p.channelGroup, [...(grouped.get(p.channelGroup) ?? []), `${p.id}(P)`])
    const rows = Array.from(grouped.entries()).map(([id, mems]) => `${id}  Po${id}(SU)  LACP  ${mems.join(' ')}`)
    return { output: rows.length ? rows.join('\n') : 'Chưa cấu hình EtherChannel.', doc, session, changed: false }
  }
  if (firstWildcardHint(dev)) void maskToWildcard('255.255.255.0')
  return { output: `% Unknown show/exec command: ${line}`, doc, session, changed: false }
}

function firstWildcardHint(dev: NetDevice): boolean {
  return dev.ports.length > 0
}
