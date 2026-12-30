import test from 'node:test'
import assert from 'node:assert/strict'
import { createNetDevice, emptyNetDoc } from '../src/pages/network/model/deviceCatalog'
import { applyCiscoModuleMutation, evaluateServerPost, syncServerHardware } from '../src/pages/network/engine/hardwareEngine'
import { evaluatePhysicalLink } from '../src/pages/network/engine/l1LinkEngine'
import { computeNetworkState, traceEndToEndProbe } from '../src/pages/network/engine/netEngineCore'
import { createCliSession, executeIosCommand } from '../src/pages/network/engine/iosCliParser'
import { gradeNetDoc } from '../src/pages/network/labs/netGrader'
import { NET_LABS } from '../src/pages/network/labs/netLabsCatalog'

test('Server barebone POST fails without CPU/RAM/PSU and passes once assembled', () => {
  const srv = createNetDevice('Server-2U', { id: 'srv1', name: 'SRV-TEST', serverPreset: 'barebone' })
  srv.powerOn = true
  const failPost = evaluateServerPost(srv, [])
  assert.equal(failPost.passed, false)
  assert.equal(failPost.bootState, 'halted')
  assert.ok(failPost.errors.some(e => e.includes('NO_PSU')))
  assert.ok(failPost.errors.some(e => e.includes('NO_CPU0')))
  assert.ok(failPost.errors.some(e => e.includes('NO_RAM')))

  // Lắp đủ CPU + quạt + RAM + 4 ổ NVMe RAID 5 + NIC 10G + 2 PSU
  const bom = srv.serverBom!
  bom.cpus[0] = { socket: 0, partId: 'Xeon-Silver-4310', coolerInstalled: true }
  bom.dimms.find(d => d.slot === 'A1')!.partId = '32GB-DDR4-ECC'
  for (let i = 0; i < 4; i++) {
    bom.driveBays[i].partId = 'NVMe-U2-1.92T'
    bom.driveBays[i].health = 'online'
  }
  bom.raidArrays = [{ id: 'vd0', name: 'DATA', level: 'RAID5', bayIndices: [0, 1, 2, 3], usableGb: 0, health: 'OPTIMAL', bootable: true }]
  bom.pcieSlots[0].partId = 'NIC-2x10G-SFP+'
  bom.psuBays[0].partId = 'PSU-750W-HotSwap'
  bom.psuBays[1].partId = 'PSU-750W-HotSwap'

  const synced = syncServerHardware(srv, [])
  const okPost = evaluateServerPost(synced, [])
  assert.equal(okPost.passed, true)
  assert.equal(okPost.bootState, 'ready')
  assert.ok(synced.ports.some(p => p.id === 'ens1f0' && p.speedMbps === 10000))
  assert.equal(synced.serverBom!.raidArrays[0].health, 'OPTIMAL')
  assert.equal(synced.serverBom!.raidArrays[0].usableGb, 5760)

  // Rút nóng 1 ổ RAID 5 → DEGRADED nhưng vẫn boot được
  synced.serverBom!.driveBays[2].health = 'missing'
  const degraded = evaluateServerPost(synced, [])
  assert.equal(degraded.passed, true)
  assert.equal(degraded.raidStatuses[0].health, 'DEGRADED')

  // Rút nóng thêm ổ thứ 2 → FAILED và halted
  synced.serverBom!.driveBays[3].health = 'missing'
  const failed = evaluateServerPost(synced, [])
  assert.equal(failed.passed, false)
  assert.equal(failed.raidStatuses[0].health, 'FAILED')
})

test('Cisco module insertion is blocked while powered on and succeeds when off', () => {
  const r = createNetDevice('ISR-1941', { id: 'r1', name: 'R1' })
  assert.equal(r.powerOn, true)
  const blocked = applyCiscoModuleMutation(r, '0/0', 'HWIC-2T')
  assert.equal(blocked.ok, false)

  r.powerOn = false
  const ok = applyCiscoModuleMutation(r, '0/0', 'HWIC-2T')
  assert.equal(ok.ok, true)
  if (ok.ok) {
    assert.ok(ok.device.ports.some(p => p.id === 'Se0/0/0'))
    assert.ok(ok.device.ports.some(p => p.id === 'Se0/0/1'))
  }
})

test('L1 checks straight/crossover when mdixAuto disabled and Serial clock rate', () => {
  const r1 = createNetDevice('ISR-1941', { id: 'r1', name: 'R1' })
  const r2 = createNetDevice('ISR-1941', { id: 'r2', name: 'R2' })
  r1.ports[0].shutdown = false; r1.ports[0].mdixAuto = false
  r2.ports[0].shutdown = false; r2.ports[0].mdixAuto = false

  const bad = evaluatePhysicalLink({ id: 'l1', cableType: 'straight', endA: { deviceId: 'r1', portId: 'Gi0/0' }, endB: { deviceId: 'r2', portId: 'Gi0/0' } }, r1, r2)
  assert.equal(bad.up, false)

  const good = evaluatePhysicalLink({ id: 'l1', cableType: 'crossover', endA: { deviceId: 'r1', portId: 'Gi0/0' }, endB: { deviceId: 'r2', portId: 'Gi0/0' } }, r1, r2)
  assert.equal(good.up, true)
})

test('Cisco IOS CLI configures Router interface, OSPF and writes startup-config', () => {
  let doc = emptyNetDoc('CLI Test')
  doc.devices = [createNetDevice('ISR-2911', { id: 'r1', name: 'R1' })]
  let sess = createCliSession()
  const run = (cmd: string) => {
    const res = executeIosCommand(doc, 'r1', sess, cmd)
    doc = res.doc
    sess = res.session
    return res.output
  }
  run('en')
  run('conf t')
  run('hostname R-CORE')
  run('int gi0/0')
  run('ip add 10.10.0.1 255.255.255.0')
  run('no sh')
  run('end')
  const saved = run('wr')
  assert.ok(saved.includes('[OK]'))
  const sh = run('sh ip int br')
  assert.ok(sh.includes('10.10.0.1'))
  assert.equal(doc.devices[0].config.hostname, 'R-CORE')
})

test('STP fast-forward transitions ports from Listening to Forwarding', () => {
  const doc = emptyNetDoc('STP')
  const sw = createNetDevice('Catalyst-2960-24TT', { id: 'sw1', name: 'SW1' })
  const pc = createNetDevice('PC-Desktop', { id: 'pc1', name: 'PC1' })
  doc.devices = [sw, pc]
  doc.links = [{ id: 'l1', cableType: 'straight', endA: { deviceId: 'sw1', portId: 'Fa0/1' }, endB: { deviceId: 'pc1', portId: 'Fa0' } }]
  doc.simClockMs = 0
  const s0 = computeNetworkState(doc)
  assert.equal(s0.devices['sw1'].stpRoles['Fa0/1'].state, 'LIS')
  doc.simClockMs = 30_000
  const s30 = computeNetworkState(doc)
  assert.equal(s30.devices['sw1'].stpRoles['Fa0/1'].state, 'FWD')
})

test('All 15 built-in Network Labs pass 100% grading when solved', () => {
  assert.equal(NET_LABS.length, 15)
  for (const lab of NET_LABS) {
    const initial = lab.build()
    const solved = lab.solve(initial)
    const report = gradeNetDoc(solved)
    assert.equal(report.percent, 100, `Lab ${lab.id} failed grading: ${report.items.filter(i => !i.pass).map(i => `${i.desc} (${i.detail})`).join('; ')}`)
    assert.equal(report.passed, true)
  }
})

test('End-to-end probe returns 7-layer OSI trace steps', () => {
  const lab = NET_LABS.find(l => l.id === 'net-lab-06-dhcp-dns-http')!
  const doc = lab.solve(lab.build())
  const snap = computeNetworkState(doc)
  const res = traceEndToEndProbe(doc, snap, 'pc1', 'portal.dntu.local', 'HTTP')
  assert.equal(res.success, true)
  assert.equal(res.resolvedIp, '10.0.10.10')
  assert.ok(res.steps.length >= 2)
  assert.ok(res.httpBody?.includes('DNTU Data Center Portal'))
})
