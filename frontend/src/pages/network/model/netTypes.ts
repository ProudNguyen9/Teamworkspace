// Mô hình dữ liệu chuẩn cho Phòng Lab Mạng & Lắp ráp Server (DNTU TeamWorkspace).
// Dùng chung giữa 2D Logical, 2D Physical Rack/Server, 3D Data Center, Browser Packet Engine,
// Docker Linux NetLab Backend và AI Agent (net-lab).

export type Vec3 = [number, number, number]

export type DeviceCategory =
  | 'router'
  | 'switch-l2'
  | 'switch-l3'
  | 'firewall-asa'
  | 'wlc'
  | 'access-point'
  | 'wireless-router'
  | 'server'
  | 'pc'
  | 'laptop'
  | 'ip-phone'
  | 'printer'
  | 'cloud-isp'
  | 'modem'
  | 'patch-panel'
  | 'pdu'

export type CableType =
  | 'console'
  | 'straight'
  | 'crossover'
  | 'fiber-sm'
  | 'fiber-mm'
  | 'serial-dce-dte'
  | 'coax'
  | 'power-ac'

export type PortMedia = 'rj45' | 'sfp' | 'sfp+' | 'serial' | 'console' | 'aux' | 'coax' | 'wifi' | 'power' | 'patch'
export type PortRole = 'mdi' | 'mdix' | 'auto' | 'dte' | 'dce' | 'console' | 'power-in' | 'power-out' | 'patch' | 'rf'

export type PortStatus = 'up' | 'down' | 'err-disabled' | 'stp-blocking' | 'stp-listening' | 'stp-learning' | 'admin-down'

export interface NetPortSpec {
  id: string            // ví dụ: "Gi0/0", "Fa0/1", "Se0/0/0", "Te1/0/1", "eth0", "ens1f0", "PSU1", "AC1"
  shortLabel: string    // nhãn gọn trên 2D/3D
  media: PortMedia
  role: PortRole
  speedMbps: number     // 100, 1000, 10000, 1.544, 0 (power/console)
  mac: string
  poeCapable?: boolean
  poeDrawWatts?: number
  sfpModule?: string | null // mã transceiver SFP/SFP+ đang cắm
  fromSlot?: string | null  // sinh ra từ khe HWIC/NIM/PCIe nào
  ip?: string | null
  mask?: string | null
  ipv6?: string | null
  ipv6Prefix?: number | null
  shutdown?: boolean
  description?: string
  duplex?: 'auto' | 'full' | 'half'
  speedConfig?: 'auto' | 10 | 100 | 1000 | 10000
  mdixAuto?: boolean
  clockRate?: number | null
  // Switchport L2
  switchportMode?: 'access' | 'trunk' | 'dynamic-auto' | 'dynamic-desirable' | 'routed'
  accessVlan?: number
  voiceVlan?: number
  nativeVlan?: number
  trunkAllowedVlans?: string // ví dụ "1-4094" hoặc "10,20,30"
  trunkEncap?: 'dot1q' | 'isl'
  portfast?: boolean
  bpduGuard?: boolean
  powerInline?: 'auto' | 'never' | 'static'
  channelGroup?: number | null
  channelMode?: 'on' | 'active' | 'passive' | 'desirable' | 'auto' | null
  portSecurity?: {
    enabled: boolean
    maxMac: number
    violation: 'protect' | 'restrict' | 'shutdown'
    sticky: boolean
    staticMacs: string[]
  }
  // Router / L3 / ASA
  nameif?: string
  securityLevel?: number
  standbyGroup?: { id: number; vip: string; priority: number; preempt: boolean; trackPort?: string | null } | null
  natRole?: 'inside' | 'outside' | null
  aclIn?: string | null
  aclOut?: string | null
  dhcpRelay?: string | null
  ospfArea?: number | null
  ospfCost?: number | null
  ospfPriority?: number | null
  ospfPassive?: boolean
  // Subinterfaces cho Router-on-a-Stick
  subInterfaces?: SubInterfaceConfig[]
}

export interface SubInterfaceConfig {
  id: string // ví dụ "Gi0/0.10"
  vlan: number
  ip: string
  mask: string
  ipv6?: string | null
  ipv6Prefix?: number | null
  shutdown?: boolean
  natRole?: 'inside' | 'outside' | null
  dhcpRelay?: string | null
  aclIn?: string | null
  aclOut?: string | null
  standbyGroup?: { id: number; vip: string; priority: number; preempt: boolean } | null
  ospfArea?: number | null
}

// ---------- Module mở rộng thiết bị Cisco & PC/Laptop ----------
export type CiscoModuleId =
  | 'HWIC-2T'
  | 'HWIC-4ESW'
  | 'NIM-2GE-CU-SFP'
  | 'GLC-LH-SMD'
  | 'SFP-10G-SR'
  | 'PWR-AC'
  | 'COVER-PLATE'
  | 'PT-LAPTOP-NM-1CFE'
  | 'WPC300N'

export interface InstalledModule {
  slotId: string
  moduleId: CiscoModuleId
  installedAt?: number
}

// ---------- Mô phỏng lắp ráp phần cứng Server chuyên sâu ----------
export type ServerChassisModel = 'srv-1u-ent' | 'srv-2u-stor' | 'srv-tower'
export type CpuPartId = 'Xeon-Silver-4310' | 'Xeon-Gold-6338' | 'EPYC-7543'
export type RamPartId = '16GB-DDR4-ECC' | '32GB-DDR4-ECC' | '32GB-DDR5-ECC'
export type DrivePartId = 'SSD-SATA-480G' | 'HDD-SAS-2T' | 'NVMe-U2-1.92T'
export type PciePartId = 'NIC-2x1G-RJ45' | 'NIC-4x1G-RJ45' | 'NIC-2x10G-SFP+' | 'RAID-HBA-8i'
export type PsuPartId = 'PSU-750W-HotSwap' | 'PSU-1100W-HotSwap'
export type RaidLevel = 'RAID0' | 'RAID1' | 'RAID5' | 'RAID10'
export type RaidHealth = 'OPTIMAL' | 'DEGRADED' | 'FAILED' | 'OFFLINE'
export type DriveHealth = 'online' | 'rebuilding' | 'failed' | 'missing'

export interface ServerCpuSlot {
  socket: number
  partId: CpuPartId | null
  coolerInstalled: boolean
}

export interface ServerDimmSlot {
  slot: string // ví dụ "A1", "A2", "A3", "A4", "B1", "B2", "B3", "B4"
  channel: 'A' | 'B'
  partId: RamPartId | null
}

export interface ServerDriveBay {
  bay: number
  partId: DrivePartId | null
  health: DriveHealth
  serial: string
}

export interface ServerRaidArray {
  id: string
  name: string
  level: RaidLevel
  bayIndices: number[]
  usableGb: number
  health: RaidHealth
  bootable: boolean
}

export interface ServerPcieSlot {
  slot: number
  partId: PciePartId | null
  sfpModules?: Record<number, CiscoModuleId | null> // cho NIC-2x10G-SFP+
}

export interface ServerPsuBay {
  bay: string // "PSU1" | "PSU2"
  partId: PsuPartId | null
  powerOk: boolean
  pduLinkId?: string | null
}

export interface ServerBiosConfig {
  bootOrder: ('raid' | 'pxe' | 'usb')[]
  osImage: 'ubuntu-24.04-server' | 'debian-12-net' | 'win-server-core'
  ipmiIp: string
  ipmiMask: string
  ipmiGateway: string
  virtualizationEnabled: boolean
  eccCheckEnabled: boolean
  pxeEnabled: boolean
  bootedOs: boolean
}

export interface ServerHardwareBom {
  chassisModel: ServerChassisModel
  lidOpen: boolean
  cpus: ServerCpuSlot[]
  dimms: ServerDimmSlot[]
  driveBays: ServerDriveBay[]
  raidArrays: ServerRaidArray[]
  pcieSlots: ServerPcieSlot[]
  psuBays: ServerPsuBay[]
  biosConfig: ServerBiosConfig
}

export interface HardwarePostResult {
  passed: boolean
  bootState: 'off' | 'posting' | 'booting' | 'ready' | 'halted'
  errors: string[]
  warnings: string[]
  cpuCount: number
  ramGb: number
  activePsuCount: number
  powerBudgetWatts: number
  powerCapacityWatts: number
  storageUsableGb: number
  raidStatuses: { id: string; name: string; level: RaidLevel; health: RaidHealth; usableGb: number }[]
  synthesizedPorts: NetPortSpec[]
}

// ---------- Cấu hình L2 / L3 / ACL / NAT / VPN / Services ----------
export interface VlanDef {
  id: number
  name: string
  state: 'active' | 'suspend'
}

export interface StaticRoute {
  prefix: string
  mask: string
  nextHop?: string
  outPort?: string
  ad?: number
  ipv6?: boolean
}

export interface OspfNetwork {
  network: string
  wildcard: string
  area: number
}

export interface OspfConfig {
  processId: number
  routerId?: string
  networks: OspfNetwork[]
  defaultInfoOriginate?: boolean
  passiveDefault?: boolean
  ipv6ProcessId?: number
}

export interface EigrpConfig {
  asNumber: number
  routerId?: string
  networks: { network: string; wildcard?: string }[]
  noAutoSummary: boolean
}

export interface RipConfig {
  version: 1 | 2
  networks: string[]
  noAutoSummary: boolean
  defaultInfoOriginate?: boolean
  ipv6Enabled?: boolean
}

export interface BgpConfig {
  localAs: number
  routerId?: string
  neighbors: { ip: string; remoteAs: number; description?: string }[]
  networks: { prefix: string; mask: string }[]
}

export interface AclRule {
  seq: number
  action: 'permit' | 'deny'
  protocol: 'ip' | 'icmp' | 'tcp' | 'udp' | 'any'
  src: string // "any" | "host 10.0.0.1" | "10.0.0.0 0.0.0.255"
  dst?: string
  dstPort?: number | string | null
  established?: boolean
}

export interface NamedAcl {
  name: string
  type: 'standard' | 'extended' | 'ipv6'
  rules: AclRule[]
}

export interface NatRuleStatic {
  insideLocal: string
  insideGlobal: string
  protocol?: 'tcp' | 'udp'
  localPort?: number
  globalPort?: number
}

export interface NatConfig {
  statics: NatRuleStatic[]
  overload?: {
    acl: string
    outPort: string
  } | null
  pool?: {
    name: string
    startIp: string
    endIp: string
    netmask: string
    acl: string
    overload: boolean
  } | null
}

export interface DhcpPool {
  name: string
  network: string
  mask: string
  defaultRouter: string
  dnsServer?: string
  startIp?: string
  maxUsers?: number
  leaseHours?: number
  domainName?: string
  excludedStart?: string
  excludedEnd?: string
}

export interface VpnTunnelConfig {
  name: string // ví dụ "Tunnel0"
  tunnelIp: string
  tunnelMask: string
  sourcePort: string
  destinationIp: string
  ipsecPsk?: string
  protectAcl?: string
}

export interface AsaConfig {
  inspectedProtocols: string[] // ['icmp', 'http', 'dns', 'tcp', 'udp']
  objects: Record<string, string>
  routes: StaticRoute[]
  natRules: NatRuleStatic[]
}

export interface WlcConfig {
  managementIp: string
  wlans: {
    id: number
    ssid: string
    vlan: number
    security: 'open' | 'wpa2-psk' | 'wpa2-enterprise'
    psk?: string
    radiusServer?: string
  }[]
  joinedApIds: string[]
}

export interface WirelessRadioConfig {
  enabled: boolean
  ssid: string
  channel: number
  security: 'open' | 'wpa2-psk' | 'wpa2-enterprise'
  psk?: string
  radiusIp?: string
  radiusUser?: string
  radiusPass?: string
  rangeMeters: number
}

export interface ServerServicesConfig {
  http: {
    enabled: boolean
    httpsEnabled: boolean
    port: number
    pages: Record<string, string> // path -> html
  }
  dhcp: {
    enabled: boolean
    pools: DhcpPool[]
  }
  dhcpv6: {
    enabled: boolean
    prefix: string
    dnsServer?: string
  }
  dns: {
    enabled: boolean
    records: { name: string; type: 'A' | 'AAAA' | 'CNAME' | 'MX' | 'NS' | 'PTR'; value: string; ttl?: number }[]
  }
  tftp: {
    enabled: boolean
    files: Record<string, string>
  }
  ftp: {
    enabled: boolean
    users: { username: string; password: string; perm: string }[]
    files: Record<string, string>
  }
  syslog: {
    enabled: boolean
    logs: { ts: number; device: string; severity: number; facility: string; msg: string }[]
  }
  ntp: {
    enabled: boolean
    key?: string
  }
  aaa: {
    enabled: boolean
    clients: { name: string; ip: string; secret: string; type: 'RADIUS' | 'TACACS' }[]
    users: { username: string; password: string }[]
  }
  email: {
    enabled: boolean
    domain: string
    users: { username: string; password: string }[]
    inbox: Record<string, { from: string; to: string; subject: string; body: string; ts: number }[]>
  }
}

export interface SviConfig {
  vlan: number
  ip: string
  mask: string
  ipv6?: string | null
  ipv6Prefix?: number | null
  shutdown?: boolean
  dhcpRelay?: string | null
  standbyGroup?: { id: number; vip: string; priority: number; preempt: boolean } | null
  ospfArea?: number | null
}

export interface NetDeviceConfig {
  hostname: string
  enableSecret?: string | null
  bannerMotd?: string | null
  domainName?: string | null
  ipRouting?: boolean
  ipv6UnicastRouting?: boolean
  defaultGateway?: string | null
  dnsServer?: string | null
  dhcpClientOnPort?: string | null
  sshEnabled?: boolean
  rsaModulus?: number
  localUsers: { username: string; secret: string; privilege: number }[]
  lineCon?: { password?: string; loginLocal?: boolean }
  lineVty?: { password?: string; loginLocal?: boolean; transportInput?: 'ssh' | 'telnet' | 'all' | 'none' }
  aaaNewModel?: boolean
  aaaServer?: { ip: string; secret: string; type: 'RADIUS' | 'TACACS' } | null
  syslogHost?: string | null
  ntpServer?: string | null
  servicePasswordEncryption?: boolean
  // Switching
  vlans: VlanDef[]
  vtp?: { mode: 'server' | 'client' | 'transparent'; domain: string; password?: string; revision: number }
  stpMode?: 'pvst' | 'rapid-pvst'
  stpPriorityByVlan?: Record<number, number>
  svis?: SviConfig[]
  portChannels?: { id: number; mode: 'on' | 'active' | 'passive' | 'desirable' | 'auto'; members: string[]; switchportMode?: 'access' | 'trunk'; accessVlan?: number; nativeVlan?: number }[]
  // Routing & Security
  staticRoutes: StaticRoute[]
  dhcpPools: DhcpPool[]
  dhcpExcluded: { start: string; end: string }[]
  ospf?: OspfConfig | null
  eigrp?: EigrpConfig | null
  rip?: RipConfig | null
  bgp?: BgpConfig | null
  acls: NamedAcl[]
  nat?: NatConfig | null
  vpnTunnels?: VpnTunnelConfig[]
  asa?: AsaConfig | null
  wlc?: WlcConfig | null
  wireless?: WirelessRadioConfig | null
  // Server Services
  services?: ServerServicesConfig | null
  // Tương tác lưu trữ NVRAM
  startupConfigText?: string
  runningConfigLines?: string[]
  tftpBackups?: Record<string, string>
  flashImages?: string[]
}

export interface RackPlacement {
  rackId: string
  uStart: number // 1..42
  uHeight: number // 1, 2, 4...
  face: 'front' | 'rear'
  pulledOut?: boolean // kéo trượt Server trên thanh ray 3D để mở nắp
}

export interface NetDevice {
  id: string
  name: string
  category: DeviceCategory
  modelId: string
  // 2D Logical
  x: number
  y: number
  // 2D/3D Physical Rack
  rackPlacement?: RackPlacement | null
  // 3D world position (nếu không nằm trong Rack — ví dụ PC/AP/Desk/Rack)
  pos3d?: Vec3
  rot3d?: Vec3
  // Power & Hardware
  powerOn: boolean
  bootState: 'off' | 'posting' | 'booting' | 'ready' | 'halted'
  postErrors: string[]
  slots: Record<string, InstalledModule | null>
  serverBom?: ServerHardwareBom | null
  ports: NetPortSpec[]
  config: NetDeviceConfig
  notes?: string
  locked?: boolean
}

export interface NetLink {
  id: string
  cableType: CableType
  endA: { deviceId: string; portId: string }
  endB: { deviceId: string; portId: string }
  dceEnd?: 'A' | 'B'
  color?: string
  label?: string
  waypoints3d?: Vec3[]
}

export interface LogicalZone {
  id: string
  label: string
  color: string
  x: number
  y: number
  w: number
  h: number
}

export interface LogicalNote {
  id: string
  x: number
  y: number
  text: string
}

export interface Dc3dObject {
  id: string
  type: 'rack-42u' | 'desk' | 'chair' | 'crac-ac' | 'ups-cabinet' | 'workbench' | 'wall' | 'glass-wall' | 'door' | 'cable-tray' | 'patch-panel-stand'
  name: string
  p: Vec3 // đơn vị mét trong phòng Data Center
  r: Vec3 // độ
  s: Vec3 // rộng, cao, sâu (mét)
  doorOpen?: boolean
  color?: string
}

export interface Dc3dDoc {
  roomW: number // mét
  roomD: number // mét
  roomH: number // mét
  showWifiCoverage: boolean
  showCableTrays: boolean
  showPdu3d: boolean
  objects: Dc3dObject[]
}

// ---------- Chấm điểm bài Lab & Activity Wizard ----------
export type GradeCheckKind =
  | 'hardware_cpu'
  | 'hardware_ram'
  | 'hardware_raid'
  | 'hardware_nic'
  | 'hardware_psu'
  | 'hardware_post'
  | 'rack_mounted'
  | 'link_exists'
  | 'port_up'
  | 'vlan_exists'
  | 'trunk_port'
  | 'stp_root'
  | 'etherchannel_up'
  | 'ospf_neighbor_full'
  | 'eigrp_neighbor'
  | 'bgp_established'
  | 'hsrp_active'
  | 'nat_configured'
  | 'acl_configured'
  | 'service_enabled'
  | 'probe_ping'
  | 'probe_ping_blocked'
  | 'probe_dns'
  | 'probe_http'
  | 'probe_ssh'

export interface LabGradeCheck {
  id: string
  desc: string
  weight: number
  kind: GradeCheckKind
  deviceId?: string
  targetId?: string
  params?: Record<string, string | number | boolean>
}

export interface LabLockOptions {
  requireConsoleForCli?: boolean
  lockTopology?: boolean
  lockHardware?: boolean
  hideAnswers?: boolean
}

export interface NetDoc {
  version: 1
  labId?: string | null
  title?: string
  instructions?: string
  locks?: LabLockOptions
  checks?: LabGradeCheck[]
  devices: NetDevice[]
  links: NetLink[]
  zones: LogicalZone[]
  notes: LogicalNote[]
  dc3d: Dc3dDoc
  simClockMs: number
}

// ---------- Trạng thái chạy realtime từ Engine ----------
export interface PortRuntimeState {
  status: PortStatus
  reason?: string
  poeDelivering?: boolean
  poeDenied?: boolean
  rxPackets: number
  txPackets: number
  blinkTs: number
}

export interface DeviceRuntimeState {
  bootState: 'off' | 'posting' | 'booting' | 'ready' | 'halted'
  postErrors: string[]
  postWarnings: string[]
  macTable: { vlan: number; mac: string; port: string; type: 'DYNAMIC' | 'STATIC' }[]
  arpTable: { ip: string; mac: string; port: string; age: number }[]
  routingTable: {
    code: 'C' | 'L' | 'S' | 'R' | 'O' | 'D' | 'B' | 'S*'
    prefix: string
    mask: string
    ad: number
    metric: number
    nextHop: string
    port: string
  }[]
  ospfNeighbors: { routerId: string; ip: string; port: string; area: number; state: 'DOWN' | 'INIT' | '2WAY' | 'EXSTART' | 'FULL'; role: 'DR' | 'BDR' | 'DROTHER' | '-' }[]
  eigrpNeighbors: { ip: string; port: string; asNumber: number; state: 'UP' }[]
  bgpNeighbors: { ip: string; remoteAs: number; state: 'Idle' | 'Active' | 'Established'; prefixes: number }[]
  stpRoles: Record<string, { role: 'ROOT' | 'DESG' | 'ALTE'; state: 'FWD' | 'BLK' | 'LRN' | 'LIS'; rootBridgeId: string }>
  hsrpStates: Record<string, { group: number; vip: string; state: 'Active' | 'Standby' | 'Init'; priority: number }>
  natTranslations: { proto: string; insideGlobal: string; insideLocal: string; outsideLocal: string; outsideGlobal: string }[]
  dhcpBindings: { ip: string; mac: string; hostname: string; pool: string; expiresAt: number }[]
  dhcpLease?: { ip: string; mask: string; gateway: string; dns?: string; serverIp: string } | null
  portStates: Record<string, PortRuntimeState>
  hardware?: HardwarePostResult | null
  cliOutputBuffer?: string[]
  uptimeSec: number
}

export interface NetRuntimeSnapshot {
  simClockMs: number
  mode: 'realtime' | 'simulation'
  devices: Record<string, DeviceRuntimeState>
  linkStates: Record<string, { up: boolean; reason?: string; speedMbps: number }>
  activePdus: PduEnvelope[]
  eventList: PduTraceStep[]
  selectedEventIndex: number
  alerts: { ts: number; deviceId?: string; severity: 'info' | 'warn' | 'err'; msg: string }[]
}

export interface OsiLayerDetail {
  layer: 1 | 2 | 3 | 4 | 5 | 6 | 7
  name: string
  summary: string
  fields: Record<string, string | number | boolean>
}

export type PduProtocol =
  | 'ARP'
  | 'NDP'
  | 'ICMP'
  | 'ICMPv6'
  | 'STP'
  | 'CDP'
  | 'LLDP'
  | 'DTP'
  | 'VTP'
  | 'LACP'
  | 'OSPF'
  | 'EIGRP'
  | 'RIP'
  | 'BGP'
  | 'HSRP'
  | 'DHCP'
  | 'DNS'
  | 'TCP'
  | 'UDP'
  | 'HTTP'
  | 'HTTPS'
  | 'FTP'
  | 'TFTP'
  | 'SSH'
  | 'TELNET'
  | 'SMTP'
  | 'POP3'
  | 'NTP'
  | 'SYSLOG'
  | 'RADIUS'
  | 'CAPWAP'
  | 'IPSEC'

export interface PduEnvelope {
  id: string
  protocol: PduProtocol
  srcDeviceId: string
  dstDeviceId: string
  currentDeviceId: string
  nextDeviceId?: string
  linkId?: string
  progress: number // 0..1 dọc sợi dây
  color: string
  status: 'in-flight' | 'accepted' | 'dropped' | 'pending'
  label: string
}

export interface PduTraceStep {
  id: string
  pduId: string
  timeMs: number
  protocol: PduProtocol
  atDeviceId: string
  lastDeviceId?: string
  nextDeviceId?: string
  linkId?: string
  inPort?: string
  outPort?: string
  srcLabel: string
  dstLabel: string
  typeLabel: string
  color: string
  dropped: boolean
  dropReason?: string
  phase?: 'request' | 'reply' | 'delivered' | 'dropped'
  inLayers: OsiLayerDetail[]
  outLayers: OsiLayerDetail[]
  decisionNotes: string[]
  rawHexPreview?: string
}

export interface GradeResultItem {
  id: string
  desc: string
  weight: number
  pass: boolean
  detail: string
}

export interface GradeReport {
  totalWeight: number
  earnedWeight: number
  percent: number
  passed: boolean
  items: GradeResultItem[]
  ranAt: number
}
