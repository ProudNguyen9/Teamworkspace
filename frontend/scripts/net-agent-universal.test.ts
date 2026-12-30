import test from 'node:test'
import assert from 'node:assert/strict'
import { emptyNetDoc, createNetDevice, DEVICE_CATALOG } from '../src/pages/network/model/deviceCatalog'
import { computeDeviceWorldMap, computeExtraDesks } from '../src/pages/network/dc3d/dcAssets'
import { computeNetworkState, traceEndToEndProbe } from '../src/pages/network/engine/netEngineCore'
import { runSystemDiagnostics } from '../src/pages/network/engine/enterpriseTools'
import { registerNetAgentSurface, resolveModelId, type NetLabHandles } from '../src/pages/network/netAgentBridge'
import { findSurfaceForTool, type SurfaceRuntime } from '../src/features/assistant/agent/registry'
import type { NetDoc } from '../src/pages/network/model/netTypes'

function createHarness() {
  let doc: NetDoc = emptyNetDoc('Universal AI Test')
  doc.simClockMs = 30_000
  const handles: NetLabHandles = {
    projectName: 'Universal Enterprise Test',
    doc: () => doc,
    commitDoc: (next) => { doc = next },
    restore: (s) => { doc = s.doc },
    undo: () => false,
    redo: () => false,
    save: async () => 'ok',
    loadLab: () => false,
    runGrade: () => null,
    runDiagnostics: () => runSystemDiagnostics(doc, computeNetworkState(doc)),
    setViewport: () => {},
    set3dCameraPreset: () => {},
    setSimMode: () => {},
    playSimulation: () => {},
    pauseSimulation: () => {},
    fastForward: (ms) => { doc = { ...doc, simClockMs: doc.simClockMs + ms } },
    sendProbe: (srcId, target, proto) => {
      const snap = computeNetworkState(doc)
      return traceEndToEndProbe(doc, snap, srcId, target, proto)
    },
    openInspector: () => {},
    selectDevice: () => {},
    snapshot: () => computeNetworkState(doc),
  }
  const unregister = registerNetAgentSurface(() => handles)
  const surface = findSurfaceForTool('net_read')!
  const runtime: SurfaceRuntime = {
    step: 1,
    requestConsent: async () => true,
    withApprovedBatch: async (fn) => fn(),
    log: () => {},
  }
  let callSeq = 0
  const call = async (name: string, args: Record<string, unknown>) => {
    const res = await surface.execute({ callId: `c-${++callSeq}`, name, arguments: args }, runtime)
    assert.equal(res.success, true, `${name} failed: ${res.output}`)
    return JSON.parse(res.output) as Record<string, any>
  }
  return { getDoc: () => doc, call, unregister }
}

test('resolveModelId normalizes aliases including AP-Lightweight -> LAP-1142N', () => {
  assert.equal(resolveModelId('AP-Lightweight'), 'LAP-1142N')
  assert.equal(resolveModelId('ap'), 'LAP-1142N')
  assert.equal(resolveModelId('2911'), 'ISR-2911')
  assert.equal(resolveModelId('asa'), 'ASA-5506-X')
  assert.equal(resolveModelId('server'), 'Server-2U')
  assert.equal(resolveModelId('pc'), 'PC-Desktop')
})

test('AI Arch 1: Multi-VLAN + 802.1Q Trunk + Router-on-a-Stick + Extended ACL (positive & negative probes)', async () => {
  const h = createHarness()
  try {
    await h.call('net_topology', {
      ops: [
        { op: 'clear' },
        { op: 'add_device', modelId: '2911', name: 'R-CORE' },
        { op: 'add_device', modelId: '2960', name: 'SW1' },
        { op: 'add_device', modelId: '2960', name: 'SW2' },
        { op: 'add_device', modelId: 'pc', name: 'PC-KT' },
        { op: 'add_device', modelId: 'pc', name: 'PC-DEV' },
        { op: 'add_device', modelId: 'pc', name: 'PC-GUEST' },
        { op: 'connect', from: 'R-CORE:GigabitEthernet0/0', to: 'SW1:GigabitEthernet0/1', cableType: 'auto' },
        { op: 'connect', from: 'SW1:GigabitEthernet0/2', to: 'SW2:GigabitEthernet0/1', cableType: 'auto' },
        { op: 'connect', from: 'SW1:FastEthernet0/1', to: 'PC-KT:Fa0', cableType: 'auto' },
        { op: 'connect', from: 'SW2:FastEthernet0/1', to: 'PC-DEV:Fa0', cableType: 'auto' },
        { op: 'connect', from: 'SW2:FastEthernet0/2', to: 'PC-GUEST:Fa0', cableType: 'auto' },
        { op: 'add_zone', label: 'VLAN 10 - Ke Toan', x: 60, y: 360, w: 260, h: 140 },
        { op: 'add_zone', label: 'VLAN 20/99 - Dev & Guest', x: 520, y: 360, w: 400, h: 140 },
        { op: 'auto_layout' },
      ],
    })
    assert.equal(h.getDoc().zones.length, 2)
    // Lookup by device name (not ID!) + full Cisco interface names
    const sw1Cli = await h.call('net_cli', {
      deviceId: 'SW1',
      commands: [
        'enable', 'configure terminal', 'vlan 10', 'name KeToan', 'vlan 20', 'name KyThuat', 'vlan 99', 'name Guest', 'exit',
        'interface GigabitEthernet0/1', 'switchport mode trunk', 'exit',
        'interface GigabitEthernet0/2', 'switchport mode trunk', 'exit',
        'interface FastEthernet0/1', 'switchport mode access', 'switchport access vlan 10', 'end',
      ],
    })
    assert.equal(sw1Cli.errors, undefined, `SW1 CLI errors: ${JSON.stringify(sw1Cli.errors)}`)

    const sw2Cli = await h.call('net_cli', {
      deviceId: 'SW2',
      commands: [
        'en', 'conf t', 'vlan 10', 'vlan 20', 'vlan 99', 'exit',
        'interface Gi0/1', 'switchport mode trunk', 'exit',
        'interface Fa0/1', 'switchport mode access', 'switchport access vlan 20', 'exit',
        'interface Fa0/2', 'switchport mode access', 'switchport access vlan 99', 'end',
      ],
    })
    assert.equal(sw2Cli.errors, undefined, `SW2 CLI errors: ${JSON.stringify(sw2Cli.errors)}`)

    const rCli = await h.call('net_cli', {
      deviceId: 'R-CORE',
      commands: [
        'en', 'conf t', 'no ip domain-lookup',
        'interface GigabitEthernet0/0', 'no shutdown', 'exit',
        'interface GigabitEthernet0/0.10', 'encapsulation dot1Q 10', 'ip address 192.168.10.1 255.255.255.0', 'exit',
        'interface GigabitEthernet0/0.20', 'encapsulation dot1Q 20', 'ip address 192.168.20.1 255.255.255.0', 'exit',
        'interface GigabitEthernet0/0.99', 'encapsulation dot1Q 99', 'ip address 192.168.99.1 255.255.255.0', 'exit',
        'access-list 110 deny icmp 192.168.99.0 0.0.0.255 192.168.10.0 0.0.0.255',
        'access-list 110 permit ip any any',
        'interface GigabitEthernet0/0.10', 'ip access-group 110 out', 'end',
      ],
    })
    assert.equal(rCli.errors, undefined, `R-CORE CLI errors: ${JSON.stringify(rCli.errors)}`)

    await h.call('net_desktop', { deviceId: 'PC-KT', ip: '192.168.10.10', mask: '255.255.255.0', gateway: '192.168.10.1' })
    await h.call('net_desktop', { deviceId: 'PC-DEV', ip: '192.168.20.10', mask: '255.255.255.0', gateway: '192.168.20.1' })
    await h.call('net_desktop', { deviceId: 'PC-GUEST', ip: '192.168.99.10', mask: '255.255.255.0', gateway: '192.168.99.1' })

    // Positive: PC-KT -> PC-DEV across 2 switches & R-o-a-S
    const okPing = await h.call('net_desktop', { deviceId: 'PC-KT', probeTarget: '192.168.20.10', probeProtocol: 'ICMP' })
    assert.equal(okPing.probe.success, true, `Expected KT->DEV ping success, got: ${JSON.stringify(okPing.probe)}`)

    // Negative: PC-GUEST -> PC-KT blocked by numbered Extended ACL 110 on subinterface Gi0/0.10 out
    const blockedPing = await h.call('net_desktop', { deviceId: 'PC-GUEST', probeTarget: '192.168.10.10', probeProtocol: 'ICMP' })
    assert.equal(blockedPing.probe.success, false, `Expected GUEST->KT ping blocked by ACL`)
    assert.ok(String(blockedPing.probe.dropReason).includes('ACL'), `Expected ACL dropReason, got: ${blockedPing.probe.dropReason}`)
  } finally {
    h.unregister()
  }
})

test('AI Arch 2: Layer-3 Switch SVI Inter-VLAN Core (Catalyst-3650-24PD)', async () => {
  const h = createHarness()
  try {
    await h.call('net_topology', {
      ops: [
        { op: 'clear' },
        { op: 'add_device', modelId: '3650', name: 'SW-L3' },
        { op: 'add_device', modelId: 'pc', name: 'PC-V10' },
        { op: 'add_device', modelId: 'pc', name: 'PC-V20' },
        { op: 'connect', from: 'SW-L3:Gi1/0/1', to: 'PC-V10:Fa0' },
        { op: 'connect', from: 'SW-L3:Gi1/0/2', to: 'PC-V20:Fa0' },
        { op: 'auto_layout' },
      ],
    })
    const cli = await h.call('net_cli', {
      deviceId: 'SW-L3',
      commands: [
        'en', 'conf t', 'ip routing',
        'vlan 10', 'vlan 20', 'exit',
        'interface vlan 10', 'ip address 10.10.10.1 255.255.255.0', 'no shut', 'exit',
        'interface vlan 20', 'ip address 10.10.20.1 255.255.255.0', 'no shut', 'exit',
        'interface Gi1/0/1', 'switchport mode access', 'switchport access vlan 10', 'exit',
        'interface Gi1/0/2', 'switchport mode access', 'switchport access vlan 20', 'end',
      ],
    })
    assert.equal(cli.errors, undefined, `SW-L3 CLI errors: ${JSON.stringify(cli.errors)}`)
    await h.call('net_desktop', { deviceId: 'PC-V10', ip: '10.10.10.10', mask: '255.255.255.0', gateway: '10.10.10.1' })
    await h.call('net_desktop', { deviceId: 'PC-V20', ip: '10.10.20.10', mask: '255.255.255.0', gateway: '10.10.20.1' })
    const res = await h.call('net_desktop', { deviceId: 'PC-V10', probeTarget: '10.10.20.10', probeProtocol: 'ICMP' })
    assert.equal(res.probe.success, true, `L3 SVI routing failed: ${JSON.stringify(res.probe)}`)
  } finally {
    h.unregister()
  }
})

test('AI Arch 3: Multi-Branch WAN (OSPFv2 over HWIC-2T Serial DCE/DTE) + eBGP ISP', async () => {
  const h = createHarness()
  try {
    await h.call('net_topology', {
      ops: [
        { op: 'clear' },
        { op: 'add_device', modelId: 'ISR-2911', name: 'R-HQ' },
        { op: 'add_device', modelId: 'ISR-2911', name: 'R-BR' },
        { op: 'add_device', modelId: 'ISR-4331', name: 'R-ISP' },
        { op: 'add_device', modelId: 'pc', name: 'PC-HQ' },
        { op: 'add_device', modelId: 'pc', name: 'PC-BR' },
      ],
    })
    // Install HWIC-2T after powering off
    for (const rName of ['R-HQ', 'R-BR']) {
      await h.call('net_hardware', {
        deviceId: rName,
        ops: [
          { op: 'toggle_power', powerOn: false },
          { op: 'install_cisco_module', slot: '0/0', partId: 'HWIC-2T' },
          { op: 'toggle_power', powerOn: true },
        ],
      })
    }
    await h.call('net_topology', {
      ops: [
        { op: 'connect', from: 'R-HQ:Se0/0/0', to: 'R-BR:Se0/0/0', cableType: 'serial-dce-dte', dceEnd: 'A' },
        { op: 'connect', from: 'R-HQ:Gi0/0', to: 'PC-HQ:Fa0' },
        { op: 'connect', from: 'R-BR:Gi0/0', to: 'PC-BR:Fa0' },
        { op: 'connect', from: 'R-HQ:Gi0/1', to: 'R-ISP:Gi0/0/0' },
        { op: 'auto_layout' },
      ],
    })
    const hqCli = await h.call('net_cli', {
      deviceId: 'R-HQ',
      commands: [
        'en', 'conf t',
        'interface Se0/0/0', 'ip address 10.1.1.1 255.255.255.252', 'clock rate 64000', 'no shut', 'exit',
        'interface Gi0/0', 'ip address 172.16.1.1 255.255.255.0', 'no shut', 'exit',
        'interface Gi0/1', 'ip address 203.0.113.1 255.255.255.252', 'no shut', 'exit',
        'router ospf 1', 'router-id 1.1.1.1', 'network 10.1.1.0 0.0.0.3 area 0', 'network 172.16.1.0 0.0.0.255 area 0', 'passive-interface Gi0/0', 'exit',
        'router bgp 65001', 'bgp router-id 1.1.1.1', 'neighbor 203.0.113.2 remote-as 65100', 'network 172.16.1.0 mask 255.255.255.0', 'end',
      ],
    })
    assert.equal(hqCli.errors, undefined, `R-HQ CLI errors: ${JSON.stringify(hqCli.errors)}`)
    const brCli = await h.call('net_cli', {
      deviceId: 'R-BR',
      commands: [
        'en', 'conf t',
        'interface Se0/0/0', 'ip address 10.1.1.2 255.255.255.252', 'no shut', 'exit',
        'interface Gi0/0', 'ip address 172.16.2.1 255.255.255.0', 'no shut', 'exit',
        'router ospf 1', 'router-id 2.2.2.2', 'network 10.1.1.0 0.0.0.3 area 0', 'network 172.16.2.0 0.0.0.255 area 0', 'end',
      ],
    })
    assert.equal(brCli.errors, undefined, `R-BR CLI errors: ${JSON.stringify(brCli.errors)}`)
    const ispCli = await h.call('net_cli', {
      deviceId: 'R-ISP',
      commands: [
        'en', 'conf t',
        'interface Gi0/0/0', 'ip address 203.0.113.2 255.255.255.252', 'no shut', 'exit',
        'router bgp 65100', 'neighbor 203.0.113.1 remote-as 65001', 'network 8.8.8.0 mask 255.255.255.0', 'end',
      ],
    })
    assert.equal(ispCli.errors, undefined, `R-ISP CLI errors: ${JSON.stringify(ispCli.errors)}`)

    await h.call('net_desktop', { deviceId: 'PC-HQ', ip: '172.16.1.10', mask: '255.255.255.0', gateway: '172.16.1.1' })
    await h.call('net_desktop', { deviceId: 'PC-BR', ip: '172.16.2.10', mask: '255.255.255.0', gateway: '172.16.2.1' })

    const read = await h.call('net_read', { sections: ['protocol_neighbors'] })
    const hqN = read.protocol_neighbors.find((x: any) => x.name === 'R-HQ')
    assert.equal(hqN.ospf[0].state, 'FULL')
    assert.equal(hqN.bgp[0].state, 'Established')

    const res = await h.call('net_desktop', { deviceId: 'PC-HQ', probeTarget: '172.16.2.10', probeProtocol: 'ICMP' })
    assert.equal(res.probe.success, true, `OSPF Serial WAN ping failed: ${JSON.stringify(res.probe)}`)
  } finally {
    h.unregister()
  }
})

test('AI Arch 4: HA Campus (HSRP Active/Standby + Rapid-PVST+ Root + LACP EtherChannel)', async () => {
  const h = createHarness()
  try {
    await h.call('net_topology', {
      ops: [
        { op: 'clear' },
        { op: 'add_device', modelId: 'ISR-2911', name: 'R1-ACT' },
        { op: 'add_device', modelId: 'ISR-2911', name: 'R2-SBY' },
        { op: 'add_device', modelId: '2960', name: 'SW-CORE' },
        { op: 'add_device', modelId: '2960', name: 'SW-ACC' },
        { op: 'add_device', modelId: 'pc', name: 'PC-HA' },
        { op: 'connect', from: 'R1-ACT:Gi0/0', to: 'SW-CORE:Gi0/1' },
        { op: 'connect', from: 'R2-SBY:Gi0/0', to: 'SW-CORE:Gi0/2' },
        { op: 'connect', from: 'SW-CORE:Fa0/23', to: 'SW-ACC:Fa0/23' },
        { op: 'connect', from: 'SW-CORE:Fa0/24', to: 'SW-ACC:Fa0/24' },
        { op: 'connect', from: 'SW-ACC:Fa0/1', to: 'PC-HA:Fa0' },
        { op: 'auto_layout' },
      ],
    })
    await h.call('net_cli', {
      deviceId: 'R1-ACT',
      commands: ['en', 'conf t', 'interface Gi0/0', 'ip address 192.168.10.2 255.255.255.0', 'standby 10 ip 192.168.10.254', 'standby 10 priority 120', 'standby 10 preempt', 'no shut', 'end'],
    })
    await h.call('net_cli', {
      deviceId: 'R2-SBY',
      commands: ['en', 'conf t', 'interface Gi0/0', 'ip address 192.168.10.3 255.255.255.0', 'standby 10 ip 192.168.10.254', 'standby 10 priority 100', 'no shut', 'end'],
    })
    await h.call('net_cli', {
      deviceId: 'SW-CORE',
      commands: ['en', 'conf t', 'spanning-tree mode rapid-pvst', 'spanning-tree vlan 1 priority 4096', 'interface range Fa0/23-24', 'channel-group 1 mode active', 'end'],
    })
    await h.call('net_desktop', { deviceId: 'PC-HA', ip: '192.168.10.10', mask: '255.255.255.0', gateway: '192.168.10.254' })
    const read = await h.call('net_read', { sections: ['protocol_neighbors'] })
    assert.equal(read.protocol_neighbors.find((x: any) => x.name === 'R1-ACT').hsrp['Gi0/0'].state, 'Active')
    assert.equal(read.protocol_neighbors.find((x: any) => x.name === 'R2-SBY').hsrp['Gi0/0'].state, 'Standby')
    const ping = await h.call('net_desktop', { deviceId: 'PC-HA', probeTarget: '192.168.10.254', probeProtocol: 'ICMP' })
    assert.equal(ping.probe.success, true)
  } finally {
    h.unregister()
  }
})

test('AI Arch 5: Cisco ASA-5506-X 3-Zone Firewall (Inside/DMZ/Outside) + HTTP/DNS DMZ', async () => {
  const h = createHarness()
  try {
    await h.call('net_topology', {
      ops: [
        { op: 'clear' },
        { op: 'add_device', modelId: 'asa', name: 'ASA-EDGE' },
        { op: 'add_device', modelId: 'pc', name: 'PC-IN' },
        { op: 'add_device', modelId: 'Server-1U', name: 'SRV-DMZ' },
        { op: 'connect', from: 'ASA-EDGE:Gi1/2', to: 'PC-IN:Fa0' },
        { op: 'connect', from: 'ASA-EDGE:Gi1/3', to: 'SRV-DMZ:eth0' },
        { op: 'add_zone', label: 'INSIDE', x: 100, y: 340, w: 280, h: 140 },
        { op: 'add_zone', label: 'DMZ', x: 580, y: 340, w: 280, h: 140 },
        { op: 'auto_layout' },
      ],
    })
    const asaCli = await h.call('net_cli', {
      deviceId: 'ASA-EDGE',
      commands: [
        'en', 'conf t',
        'interface Gi1/2', 'nameif inside', 'security-level 100', 'ip address 192.168.10.1 255.255.255.0', 'no shut', 'exit',
        'interface Gi1/3', 'nameif dmz', 'security-level 50', 'ip address 172.16.10.1 255.255.255.0', 'no shut', 'end',
      ],
    })
    assert.equal(asaCli.errors, undefined, `ASA CLI errors: ${JSON.stringify(asaCli.errors)}`)
    await h.call('net_desktop', {
      deviceId: 'SRV-DMZ', ip: '172.16.10.10', mask: '255.255.255.0', gateway: '172.16.10.1',
      enableHttp: true, httpHtml: '<h1>Enterprise DMZ Portal</h1>',
      enableDns: true, dnsRecord: { name: 'portal.corp.local', value: '172.16.10.10' },
    })
    await h.call('net_desktop', { deviceId: 'PC-IN', ip: '192.168.10.10', mask: '255.255.255.0', gateway: '192.168.10.1', dns: '172.16.10.10' })
    const http = await h.call('net_desktop', { deviceId: 'PC-IN', probeTarget: 'portal.corp.local', probeProtocol: 'HTTP' })
    assert.equal(http.probe.success, true, `ASA DMZ HTTP failed: ${JSON.stringify(http.probe)}`)
    assert.equal(http.probe.resolvedIp, '172.16.10.10')
  } finally {
    h.unregister()
  }
})

test('AI Arch 6: Enterprise Wireless (WLC + PoE AP + RADIUS + Laptop WPC300N) & Barebone Server 2U RAID 5', async () => {
  const h = createHarness()
  try {
    await h.call('net_topology', {
      ops: [
        { op: 'clear' },
        { op: 'add_device', modelId: 'Catalyst-3560-24PS', name: 'SW-POE' },
        { op: 'add_device', modelId: 'WLC-2504', name: 'WLC-01' },
        { op: 'add_device', modelId: 'AP-Lightweight', name: 'LAP-01' },
        { op: 'add_device', modelId: 'Server-1U', name: 'SRV-AAA' },
        { op: 'add_device', modelId: 'Laptop', name: 'LAPTOP-EMP' },
        { op: 'add_device', modelId: 'Rack-PDU-16A', name: 'PDU-A1' },
        { op: 'add_device', modelId: 'Server-2U', name: 'SRV-DB01', serverPreset: 'barebone' },
        { op: 'connect', from: 'SW-POE:Fa0/1', to: 'LAP-01:Gi0' },
        { op: 'connect', from: 'SW-POE:Fa0/2', to: 'SRV-AAA:eth0' },
        { op: 'connect', from: 'SW-POE:Fa0/3', to: 'WLC-01:Gi1/1' },
        { op: 'connect', from: 'PDU-A1:AC1', to: 'SRV-DB01:PSU1', cableType: 'power-ac' },
        { op: 'connect', from: 'PDU-A1:AC2', to: 'SRV-DB01:PSU2', cableType: 'power-ac' },
        { op: 'auto_layout' },
      ],
    })
    // Swap Laptop NIC0 -> WPC300N Wi-Fi card
    await h.call('net_hardware', {
      deviceId: 'LAPTOP-EMP',
      ops: [
        { op: 'toggle_power', powerOn: false },
        { op: 'install_cisco_module', slot: 'NIC0', partId: 'WPC300N' },
        { op: 'toggle_power', powerOn: true },
      ],
    })
    // Assemble barebone Server-2U with Dual CPU, 64GB RAM, RAID 5, 10G NIC, Dual PSU
    const hw = await h.call('net_hardware', {
      deviceId: 'SRV-DB01',
      ops: [
        { op: 'toggle_power', powerOn: false },
        { op: 'set_lid', lidOpen: true },
        { op: 'install_cpu', index: 0, partId: 'Xeon-Silver-4310', cooler: true },
        { op: 'install_cpu', index: 1, partId: 'Xeon-Silver-4310', cooler: true },
        { op: 'install_ram', slot: 'A1', partId: '32GB-DDR4-ECC' },
        { op: 'install_ram', slot: 'B1', partId: '32GB-DDR4-ECC' },
        { op: 'install_drive', index: 0, partId: 'NVMe-U2-1.92T' },
        { op: 'install_drive', index: 1, partId: 'NVMe-U2-1.92T' },
        { op: 'install_drive', index: 2, partId: 'NVMe-U2-1.92T' },
        { op: 'install_drive', index: 3, partId: 'NVMe-U2-1.92T' },
        { op: 'create_raid', raidLevel: 'RAID5', bays: [0, 1, 2, 3] },
        { op: 'install_pcie', index: 0, partId: 'NIC-2x10G-SFP+' },
        { op: 'install_psu', index: 0, partId: 'PSU-750W-HotSwap' },
        { op: 'install_psu', index: 1, partId: 'PSU-750W-HotSwap' },
        { op: 'set_lid', lidOpen: false },
        { op: 'toggle_power', powerOn: true },
        { op: 'mount_rack', rackId: 'rack-1', uStart: 12 },
      ],
    })
    assert.equal(hw.post.passed, true, `Server-2U POST failed: ${JSON.stringify(hw.post.errors)}`)
    assert.equal(hw.post.raidStatuses[0].health, 'OPTIMAL')

    // Configure WLC, AAA RADIUS, AP, and Laptop WPA2-Enterprise
    await h.call('net_desktop', {
      deviceId: 'SRV-AAA', ip: '192.168.100.50', mask: '255.255.255.0',
      enableAaa: true, aaaClient: { name: 'WLC-01', ip: '192.168.100.10', secret: 'radiusSecret' },
      aaaUser: { username: 'emp01', password: 'StrongPassword1' },
    })
    await h.call('net_desktop', {
      deviceId: 'WLC-01', ip: '192.168.100.10', mask: '255.255.255.0',
      wlcConfig: { managementIp: '192.168.100.10', wlans: [{ id: 1, ssid: 'CORP-WIFI', vlan: 1, security: 'wpa2-enterprise', radiusServer: '192.168.100.50' }], joinedApIds: ['LAP-01'] },
    })
    await h.call('net_desktop', {
      deviceId: 'LAP-01',
      wireless: { enabled: true, ssid: 'CORP-WIFI', security: 'wpa2-enterprise', radiusIp: '192.168.100.50', rangeMeters: 50 },
    })
    await h.call('net_desktop', {
      deviceId: 'LAPTOP-EMP', ip: '192.168.100.101', mask: '255.255.255.0',
      wireless: { enabled: true, ssid: 'CORP-WIFI', security: 'wpa2-enterprise', radiusUser: 'emp01', radiusPass: 'StrongPassword1' },
    })

    const wifiPing = await h.call('net_desktop', { deviceId: 'LAPTOP-EMP', probeTarget: '192.168.100.50', probeProtocol: 'ICMP' })
    assert.equal(wifiPing.probe.success, true, `Wi-Fi WPA2-Enterprise ping failed: ${JSON.stringify(wifiPing.probe)}`)

    const diag = await h.call('net_sim', { action: 'diagnose' })
    assert.equal(diag.errorCount, 0, `Diagnostics reported errors: ${JSON.stringify(diag.items.filter((i: any) => i.status === 'error'))}`)
  } finally {
    h.unregister()
  }
})

test('3D universal mapper handles ALL 21 device models cleanly with no overlaps', () => {
  const doc = emptyNetDoc('All 21 Models 3D')
  doc.devices = DEVICE_CATALOG.map((def, i) => createNetDevice(def.modelId, { id: `dev-${i}`, name: def.shortName }))
  const map = computeDeviceWorldMap(doc)
  assert.equal(map.size, 21)

  const byModel = (m: string) => map.get(doc.devices.find(d => d.modelId === m)!.id)!
  // Rackable devices auto-mount into rack-1 FIRST (no empty Rack #A1!)
  assert.equal(byModel('Rack-PDU-16A').rackId, 'rack-1')
  assert.equal(byModel('ASA-5506-X').rackId, 'rack-1')
  assert.equal(byModel('ISR-2911').rackId, 'rack-1')
  assert.equal(byModel('Catalyst-3650-24PD').rackId, 'rack-1')
  assert.equal(byModel('WLC-2504').rackId, 'rack-1')
  assert.equal(byModel('Server-2U').inRack, true)

  // Distinct specialized placements
  assert.equal(byModel('LAP-1142N').onCeiling, true)
  assert.ok(byModel('LAP-1142N').pos[1] > 2.5)
  assert.equal(byModel('Server-Tower').pos[1], 0)
  assert.ok(byModel('ISP-Cloud').pos[2] < -4.5)
  assert.ok(byModel('Net-Printer').pos[0] > 3.8)
  assert.equal(byModel('IP-Phone-7960').onDesk, true)
  assert.notDeepEqual(byModel('IP-Phone-7960').pos, byModel('PC-Desktop').pos)

  // No two rack devices collide at the same Y inside the same rack
  const rackEntries = Array.from(map.values()).filter(m => m.inRack)
  for (let i = 0; i < rackEntries.length; i++) {
    for (let j = i + 1; j < rackEntries.length; j++) {
      if (rackEntries[i].rackId === rackEntries[j].rackId) {
        assert.ok(Math.abs(rackEntries[i].pos[1] - rackEntries[j].pos[1]) > 0.04, `Rack Y overlap between ${i} and ${j}`)
      }
    }
  }

  // 5 PCs/Laptops automatically spawn extra desks with zero overlap
  const officeDoc = emptyNetDoc('5 Workstations')
  officeDoc.devices = Array.from({ length: 5 }, (_, i) => createNetDevice(i % 2 === 0 ? 'PC-Desktop' : 'Laptop', { id: `ws-${i}`, name: `WS-${i}` }))
  const oMap = computeDeviceWorldMap(officeDoc)
  const extraDesks = computeExtraDesks(oMap)
  assert.equal(extraDesks.length, 2)
})

test('net_topology / net_hardware / net_desktop probe / net_sim close open inspector modal first', async () => {
  let doc: NetDoc = emptyNetDoc('Inspector Close Test')
  const inspectorCalls: (string | null)[] = []
  const handles: NetLabHandles = {
    projectName: 'Inspector Test',
    doc: () => doc,
    commitDoc: (next) => { doc = next },
    restore: (s) => { doc = s.doc },
    undo: () => false,
    redo: () => false,
    save: async () => 'ok',
    loadLab: () => false,
    runGrade: () => null,
    runDiagnostics: () => runSystemDiagnostics(doc, computeNetworkState(doc)),
    setViewport: () => {},
    setSimMode: () => {},
    fastForward: (ms) => { doc = { ...doc, simClockMs: doc.simClockMs + ms } },
    sendProbe: (srcId, target, proto) => traceEndToEndProbe(doc, computeNetworkState(doc), srcId, target, proto),
    openInspector: (id) => { inspectorCalls.push(id) },
    selectDevice: () => {},
    snapshot: () => computeNetworkState(doc),
  }
  const unregister = registerNetAgentSurface(() => handles)
  try {
    const surface = findSurfaceForTool('net_read')!
    const runtime: SurfaceRuntime = { step: 1, requestConsent: async () => true, withApprovedBatch: async fn => fn(), log: () => {} }
    await surface.execute({ callId: 't1', name: 'net_topology', arguments: { ops: [{ op: 'add_device', modelId: '2960', name: 'SW1' }, { op: 'add_device', modelId: 'pc', name: 'PC1' }] } }, runtime)
    assert.equal(inspectorCalls.at(-1), null)
    await surface.execute({ callId: 't2', name: 'net_cli', arguments: { deviceId: 'SW1', commands: ['show version'] } }, runtime)
    assert.ok(inspectorCalls.at(-1) !== null)
    await surface.execute({ callId: 't3', name: 'net_topology', arguments: { ops: [{ op: 'connect', from: 'SW1:Fa0/1', to: 'PC1:Fa0' }] } }, runtime)
    assert.equal(inspectorCalls.at(-1), null)
    await surface.execute({ callId: 't4', name: 'net_cli', arguments: { deviceId: 'SW1', commands: ['show version'] } }, runtime)
    await surface.execute({ callId: 't5', name: 'net_hardware', arguments: { deviceId: 'SW1', ops: [{ op: 'mount_rack', uStart: 20 }] } }, runtime)
    assert.equal(inspectorCalls.at(-1), null)
    await surface.execute({ callId: 't6', name: 'net_cli', arguments: { deviceId: 'SW1', commands: ['show version'] } }, runtime)
    await surface.execute({ callId: 't7', name: 'net_desktop', arguments: { deviceId: 'PC1', ip: '10.0.0.10', mask: '255.255.255.0', probeTarget: '10.0.0.10' } }, runtime)
    assert.equal(inspectorCalls.at(-1), null)
    await surface.execute({ callId: 't8', name: 'net_cli', arguments: { deviceId: 'SW1', commands: ['show version'] } }, runtime)
    await surface.execute({ callId: 't9', name: 'net_sim', arguments: { action: 'diagnose' } }, runtime)
    assert.equal(inspectorCalls.at(-1), null)
  } finally {
    unregister()
  }
})
