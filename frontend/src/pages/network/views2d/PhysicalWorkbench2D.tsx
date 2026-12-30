// 2D Physical Workbench gồm 3 góc nhìn cận cảnh:
// 1. Tủ Rack 42U (vạch U1..U42, gắn thiết bị, xem dây nguồn PDU).
// 2. Mặt trước/sau thiết bị Cisco (công tắc nguồn cứng, tháo/lắp module HWIC/NIM/SFP có khóa an toàn).
// 3. Mở nắp thùng Server (lắp CPU + tản nhiệt, RAM ECC kênh A/B, khay ổ Hot-Swap RAID 0/1/5/10 rút nóng, card PCIe NIC, nguồn đôi PSU).
import { useState } from 'react'
import { Cpu, HardDrive, MemoryStick, PlugZap, Power, ShieldAlert, Wrench } from 'lucide-react'
import { cx, toast } from '../../../components/ui'
import { applyCiscoModuleMutation, evaluateRaidArray, evaluateServerPost, syncServerHardware } from '../engine/hardwareEngine'
import {
  CISCO_MODULES, SERVER_CHASSIS_META, SERVER_CPU_CATALOG, SERVER_DRIVE_CATALOG,
  SERVER_PCIE_CATALOG, SERVER_PSU_CATALOG, SERVER_RAM_CATALOG, getDeviceModelDef,
} from '../model/deviceCatalog'
import type { CiscoModuleId, CpuPartId, DrivePartId, NetDevice, NetDoc, PciePartId, PsuPartId, RaidLevel, RamPartId } from '../model/netTypes'

interface Props {
  doc: NetDoc
  selectedId: string | null
  onSelect: (id: string) => void
  onUpdateDevice: (dev: NetDevice) => void
  readOnly?: boolean
}

export function PhysicalWorkbench2D({ doc, selectedId, onSelect, onUpdateDevice, readOnly }: Props) {
  const [subView, setSubView] = useState<'rack' | 'server' | 'cisco'>('rack')
  const selected = doc.devices.find(d => d.id === selectedId) ?? doc.devices.find(d => d.serverBom) ?? doc.devices[0]
  const serverTarget = selected?.serverBom ? selected : doc.devices.find(d => d.serverBom) ?? null
  const [raidLevelPick, setRaidLevelPick] = useState<RaidLevel>('RAID5')
  const [raidBaysPick, setRaidBaysPick] = useState<number[]>([0, 1, 2, 3])

  const rackDevices = doc.devices.filter(d => d.rackPlacement?.rackId === 'rack-1')
  const activeView = subView === 'server' && !serverTarget ? 'cisco' : subView

  const mutateBom = (dev: NetDevice, fn: (next: NetDevice) => void) => {
    if (readOnly || !dev.serverBom) return
    const next = structuredClone(dev)
    fn(next)
    onUpdateDevice(syncServerHardware(next, doc.links))
  }

  return (
    <div className="flex h-full flex-col bg-[#f4f2ec] dark:bg-[#12151a]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-app bg-surface px-4 py-2">
        <div className="flex items-center gap-1 rounded border border-app p-0.5">
          <button type="button" onClick={() => setSubView('rack')} className={cx('rounded px-2.5 py-1 text-[12px] font-medium', activeView === 'rack' ? 'bg-dntu-600 text-white' : 'text-2 hover:text-1')}>
            Tủ Rack 42U
          </button>
          <button type="button" onClick={() => {
            if (!selected?.serverBom && serverTarget) onSelect(serverTarget.id)
            setSubView('server')
          }} className={cx('rounded px-2.5 py-1 text-[12px] font-medium', activeView === 'server' ? 'bg-dntu-600 text-white' : 'text-2 hover:text-1')}>
            Mở nắp Lắp Server
          </button>
          <button type="button" onClick={() => setSubView('cisco')} className={cx('rounded px-2.5 py-1 text-[12px] font-medium', activeView === 'cisco' ? 'bg-dntu-600 text-white' : 'text-2 hover:text-1')}>
            Module Cisco & Nguồn
          </button>
        </div>
        <div className="flex items-center gap-2 text-[12px]">
          <span className="text-3">Thiết bị:</span>
          <select className="input h-7 py-0 text-[12px]" value={selected?.id ?? ''} onChange={e => onSelect(e.target.value)}>
            {doc.devices.map(d => <option key={d.id} value={d.id}>{d.name} ({d.modelId})</option>)}
          </select>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-auto p-4">
        {/* === 1. Tủ Rack 42U === */}
        {activeView === 'rack' && (
          <div className="mx-auto grid max-w-[960px] grid-cols-1 gap-4 lg:grid-cols-[360px_1fr]">
            <div className="rounded-lg border-2 border-[#334155] bg-[#111827] p-3 text-white shadow-lg">
              <div className="mb-2 flex items-center justify-between border-b border-slate-700 pb-1.5 text-[12px] font-semibold">
                <span>TỦ RACK 42U — #A1</span>
                <span className="font-mono text-[10px] text-emerald-400">{rackDevices.length} thiết bị</span>
              </div>
              <div className="space-y-0.5 font-mono text-[10px]">
                {Array.from({ length: 42 }, (_, idx) => {
                  const u = 42 - idx
                  const devAt = rackDevices.find(d => d.rackPlacement && u >= d.rackPlacement.uStart && u < d.rackPlacement.uStart + d.rackPlacement.uHeight)
                  const isTop = devAt?.rackPlacement && u === devAt.rackPlacement.uStart + devAt.rackPlacement.uHeight - 1
                  return (
                    <div key={u} className="flex h-4 items-center gap-1.5">
                      <span className="w-6 text-right text-[9px] text-slate-500">U{u}</span>
                      <div
                        onClick={() => devAt && onSelect(devAt.id)}
                        className={cx('flex h-full flex-1 items-center justify-between rounded-[2px] border px-2 transition-colors',
                          devAt ? 'cursor-pointer border-slate-500 bg-slate-800 hover:border-[#ab1f24]' : 'border-slate-800/70 bg-slate-950/60',
                          devAt?.id === selected?.id && 'ring-1 ring-[#ab1f24]')}
                      >
                        {isTop && devAt && (
                          <>
                            <span className="truncate font-semibold text-slate-100">{devAt.name} ({devAt.modelId})</span>
                            <span className={cx('h-2 w-2 rounded-full', devAt.powerOn && devAt.bootState !== 'halted' ? 'bg-emerald-400' : 'bg-red-500')} />
                          </>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>

            <div className="space-y-3">
              <div className="rounded-lg border border-app bg-surface p-3">
                <h4 className="text-[13px] font-semibold text-1">Gắn thiết bị vào tủ Rack 42U</h4>
                <div className="mt-2 divide-y divide-[var(--tw-border)] text-[12px]">
                  {doc.devices.filter(d => (getDeviceModelDef(d.modelId)?.uHeight ?? 0) > 0).map(d => (
                    <div key={d.id} className="flex items-center justify-between gap-2 py-2">
                      <div>
                        <div className="font-medium text-1">{d.name}</div>
                        <div className="text-[11px] text-3">{d.modelId} • {getDeviceModelDef(d.modelId)?.uHeight}U</div>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="number" min={1} max={42} disabled={readOnly}
                          value={d.rackPlacement?.uStart ?? 1}
                          onChange={e => onUpdateDevice({
                            ...d,
                            rackPlacement: { rackId: 'rack-1', uStart: Math.max(1, Math.min(42, Number(e.target.value) || 1)), uHeight: getDeviceModelDef(d.modelId)?.uHeight ?? 1, face: d.category === 'pdu' ? 'rear' : 'front' },
                          })}
                          className="input h-7 w-16 py-0 text-center font-mono text-[12px]"
                        />
                        <button type="button" className="btn btn-outline btn-sm text-[11px]" disabled={readOnly} onClick={() => onUpdateDevice({
                          ...d,
                          rackPlacement: d.rackPlacement ? null : { rackId: 'rack-1', uStart: 10, uHeight: getDeviceModelDef(d.modelId)?.uHeight ?? 1, face: 'front' },
                        })}>
                          {d.rackPlacement ? 'Tháo' : 'Gắn Rack'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* === 2. Bàn Lắp ráp Server chuyên sâu === */}
        {activeView === 'server' && serverTarget?.serverBom && (() => {
          const bom = serverTarget.serverBom
          const meta = SERVER_CHASSIS_META[bom.chassisModel]
          const post = evaluateServerPost(serverTarget, doc.links)
          return (
            <div className="mx-auto max-w-[1060px] space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-app bg-surface p-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[15px] font-semibold text-1">{serverTarget.name}</span>
                    <span className="rounded bg-app px-2 py-0.5 font-mono text-[11px] text-2">{meta.name}</span>
                    <span className={cx('rounded px-2 py-0.5 text-[11px] font-semibold',
                      post.passed ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                        : serverTarget.powerOn ? 'bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-300'
                          : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300')}>
                      {post.passed ? 'POST PASS — OS RUNNING' : serverTarget.powerOn ? 'POST HALTED' : 'POWER OFF'}
                    </span>
                  </div>
                  <p className="mt-1 text-[12px] text-3">
                    {post.cpuCount} CPU • {post.ramGb} GB ECC • {post.storageUsableGb} GB RAID hữu dụng • {post.powerBudgetWatts}W / {post.powerCapacityWatts}W PSU
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button type="button" disabled={readOnly} onClick={() => mutateBom(serverTarget, d => { d.serverBom!.lidOpen = !d.serverBom!.lidOpen })} className="btn btn-outline btn-sm">
                    <Wrench size={13} /> {bom.lidOpen ? 'Đóng nắp Server' : 'Mở nắp Server'}
                  </button>
                  <button type="button" disabled={readOnly} onClick={() => {
                    const next = syncServerHardware({ ...serverTarget, powerOn: !serverTarget.powerOn }, doc.links)
                    onUpdateDevice(next)
                  }} className={cx('btn btn-sm', serverTarget.powerOn ? 'bg-emerald-600 text-white hover:bg-emerald-700' : 'btn-primary')}>
                    <Power size={13} /> {serverTarget.powerOn ? 'Đang BẬT (Tắt)' : 'BẬT NGUỒN (POST)'}
                  </button>
                </div>
              </div>

              {post.errors.length > 0 && (
                <div className="rounded-md border border-red-300 bg-red-50 p-3 text-[12px] text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
                  <div className="flex items-center gap-1.5 font-semibold"><ShieldAlert size={14} /> Lỗi kiểm định POST phần cứng:</div>
                  <ul className="mt-1 list-disc space-y-0.5 pl-5">{post.errors.map((e, i) => <li key={i}>{e}</li>)}</ul>
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {/* CPU & Cooler */}
                <div className="rounded-lg border border-app bg-surface p-3">
                  <h4 className="mb-2 flex items-center gap-1.5 text-[13px] font-semibold text-1"><Cpu size={14} /> Socket CPU & Tản nhiệt</h4>
                  <div className="space-y-2">
                    {bom.cpus.map(c => (
                      <div key={c.socket} className="flex flex-wrap items-center gap-2 rounded border border-app bg-app/50 p-2 text-[12px]">
                        <span className="w-16 font-mono font-semibold text-2">CPU{c.socket}</span>
                        <select disabled={readOnly || serverTarget.powerOn} className="input h-7 flex-1 py-0 text-[12px]" value={c.partId ?? ''}
                          onChange={e => mutateBom(serverTarget, d => { d.serverBom!.cpus[c.socket].partId = (e.target.value || null) as CpuPartId | null })}>
                          <option value="">(Trống)</option>
                          {Object.entries(SERVER_CPU_CATALOG).map(([id, info]) => <option key={id} value={id}>{info.name} — {info.watts}W</option>)}
                        </select>
                        <label className="flex items-center gap-1 text-[11.5px] text-2">
                          <input type="checkbox" disabled={readOnly || serverTarget.powerOn} checked={c.coolerInstalled}
                            onChange={e => mutateBom(serverTarget, d => { d.serverBom!.cpus[c.socket].coolerInstalled = e.target.checked })} />
                          Tản nhiệt
                        </label>
                      </div>
                    ))}
                    {serverTarget.powerOn && <p className="text-[11px] text-amber-600">Hãy tắt nguồn Server để tháo/lắp CPU & RAM.</p>}
                  </div>
                </div>

                {/* PSU đôi */}
                <div className="rounded-lg border border-app bg-surface p-3">
                  <h4 className="mb-2 flex items-center gap-1.5 text-[13px] font-semibold text-1"><PlugZap size={14} /> Bộ nguồn đôi Hot-Swap (PSU)</h4>
                  <div className="space-y-2">
                    {bom.psuBays.map((psu, idx) => (
                      <div key={psu.bay} className="flex items-center gap-2 rounded border border-app bg-app/50 p-2 text-[12px]">
                        <span className="w-14 font-mono font-semibold text-2">{psu.bay}</span>
                        <select disabled={readOnly} className="input h-7 flex-1 py-0 text-[12px]" value={psu.partId ?? ''}
                          onChange={e => mutateBom(serverTarget, d => { d.serverBom!.psuBays[idx].partId = (e.target.value || null) as PsuPartId | null })}>
                          <option value="">(Chưa lắp PSU)</option>
                          {Object.entries(SERVER_PSU_CATALOG).map(([id, info]) => <option key={id} value={id}>{info.name}</option>)}
                        </select>
                      </div>
                    ))}
                  </div>
                </div>

                {/* RAM ECC */}
                <div className="rounded-lg border border-app bg-surface p-3">
                  <h4 className="mb-2 flex items-center gap-1.5 text-[13px] font-semibold text-1"><MemoryStick size={14} /> Khe RAM ECC ({post.ramGb} GB)</h4>
                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                    {bom.dimms.map((d, idx) => (
                      <div key={d.slot} className={cx('rounded border p-1.5 text-[11px]', d.partId ? 'border-emerald-500/60 bg-emerald-50/40 dark:bg-emerald-950/20' : 'border-app bg-app/40')}>
                        <div className="mb-1 flex justify-between font-mono font-semibold text-2"><span>{d.slot}</span><span>CH-{d.channel}</span></div>
                        <select disabled={readOnly || serverTarget.powerOn} className="input h-6 w-full px-1 py-0 text-[10.5px]" value={d.partId ?? ''}
                          onChange={e => mutateBom(serverTarget, dev => { dev.serverBom!.dimms[idx].partId = (e.target.value || null) as RamPartId | null })}>
                          <option value="">Trống</option>
                          {Object.entries(SERVER_RAM_CATALOG).map(([id, info]) => <option key={id} value={id}>{info.gb}GB {info.type}</option>)}
                        </select>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Khe PCIe NIC */}
                <div className="rounded-lg border border-app bg-surface p-3">
                  <h4 className="mb-2 text-[13px] font-semibold text-1">Khe mở rộng PCIe (Tự động sinh cổng mạng OS)</h4>
                  <div className="space-y-2">
                    {bom.pcieSlots.map((slot, idx) => (
                      <div key={slot.slot} className="flex items-center gap-2 rounded border border-app bg-app/50 p-2 text-[12px]">
                        <span className="w-16 font-mono font-semibold text-2">PCIe {slot.slot}</span>
                        <select disabled={readOnly || serverTarget.powerOn} className="input h-7 flex-1 py-0 text-[12px]" value={slot.partId ?? ''}
                          onChange={e => mutateBom(serverTarget, dev => { dev.serverBom!.pcieSlots[idx].partId = (e.target.value || null) as PciePartId | null })}>
                          <option value="">(Trống)</option>
                          {Object.entries(SERVER_PCIE_CATALOG).map(([id, info]) => <option key={id} value={id}>{info.name}</option>)}
                        </select>
                      </div>
                    ))}
                    <div className="flex flex-wrap gap-1 pt-1">
                      {post.synthesizedPorts.filter(p => p.media !== 'power').map(p => (
                        <span key={p.id} className="rounded border border-app bg-app px-1.5 py-0.5 font-mono text-[10.5px] text-1">{p.id} ({p.speedMbps}M {p.media})</span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Hot-Swap Drive Bays & RAID Builder */}
              <div className="rounded-lg border border-app bg-surface p-3">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <h4 className="flex items-center gap-1.5 text-[13px] font-semibold text-1"><HardDrive size={14} /> Khay ổ cứng Hot-Swap & Hardware RAID (Hỗ trợ rút nóng kiểm thử!)</h4>
                  <div className="flex items-center gap-2 text-[12px]">
                    <select className="input h-7 py-0 text-[12px]" value={raidLevelPick} onChange={e => setRaidLevelPick(e.target.value as RaidLevel)}>
                      <option value="RAID0">RAID 0</option><option value="RAID1">RAID 1</option><option value="RAID5">RAID 5</option><option value="RAID10">RAID 10</option>
                    </select>
                    <button type="button" disabled={readOnly} className="btn btn-primary btn-sm" onClick={() => mutateBom(serverTarget, dev => {
                      const usableBays = raidBaysPick.filter(b => dev.serverBom!.driveBays[b]?.partId)
                      const nextArr = { id: `vd-${Date.now()}`, name: `${raidLevelPick}_VOL`, level: raidLevelPick, bayIndices: usableBays, usableGb: 0, health: 'OPTIMAL' as const, bootable: true }
                      const evalRes = evaluateRaidArray(dev.serverBom!, nextArr)
                      dev.serverBom!.raidArrays = [{ ...nextArr, usableGb: evalRes.usableGb, health: evalRes.health }]
                      toast.ok(`Đã tạo ${raidLevelPick}: ${evalRes.usableGb}GB (${evalRes.health})`)
                    })}>Tạo mảng RAID từ khay đã chọn</button>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {bom.driveBays.map((b, idx) => (
                    <div key={b.bay} className={cx('rounded border p-2 text-[11px]',
                      b.health === 'online' && b.partId ? 'border-emerald-500/60 bg-emerald-50/30 dark:bg-emerald-950/20'
                        : b.health === 'failed' ? 'border-red-500 bg-red-50/40 dark:bg-red-950/30'
                          : 'border-app bg-app/40')}>
                      <div className="mb-1 flex items-center justify-between">
                        <label className="flex items-center gap-1 font-mono font-semibold text-2">
                          <input type="checkbox" checked={raidBaysPick.includes(idx)} onChange={e => setRaidBaysPick(prev => e.target.checked ? [...prev, idx] : prev.filter(x => x !== idx))} />
                          Bay {b.bay}
                        </label>
                        <span className={cx('h-2 w-2 rounded-full', b.health === 'online' && b.partId ? 'bg-emerald-500' : b.partId ? 'bg-red-500' : 'bg-slate-400')} />
                      </div>
                      <select disabled={readOnly} className="input mb-1 h-6 w-full px-1 py-0 text-[10.5px]" value={b.partId ?? ''}
                        onChange={e => mutateBom(serverTarget, dev => {
                          const v = (e.target.value || null) as DrivePartId | null
                          dev.serverBom!.driveBays[idx].partId = v
                          dev.serverBom!.driveBays[idx].health = v ? 'online' : 'missing'
                        })}>
                        <option value="">Trống</option>
                        {Object.entries(SERVER_DRIVE_CATALOG).map(([id, info]) => <option key={id} value={id}>{info.name}</option>)}
                      </select>
                      {b.partId && (
                        <button type="button" disabled={readOnly} className="w-full rounded border border-app px-1 py-0.5 text-[10px] hover:bg-surface"
                          onClick={() => mutateBom(serverTarget, dev => { dev.serverBom!.driveBays[idx].health = dev.serverBom!.driveBays[idx].health === 'online' ? 'missing' : 'online' })}>
                          {b.health === 'online' ? 'Rút nóng (Test RAID)' : 'Cắm lại ổ'}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
                {post.raidStatuses.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {post.raidStatuses.map(r => (
                      <div key={r.id} className={cx('rounded border px-2.5 py-1 text-[11.5px] font-medium',
                        r.health === 'OPTIMAL' ? 'border-emerald-400 text-emerald-700 dark:text-emerald-300'
                          : r.health === 'DEGRADED' ? 'border-amber-400 text-amber-700 dark:text-amber-300'
                            : 'border-red-500 text-red-700 dark:text-red-300')}>
                        {r.name} ({r.level}) — {r.usableGb} GB — <strong>{r.health}</strong>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )
        })()}

        {/* === 3. Mặt trước/sau thiết bị Cisco & Module mở rộng === */}
        {activeView === 'cisco' && selected && (() => {
          const def = getDeviceModelDef(selected.modelId)
          return (
            <div className="mx-auto max-w-[820px] space-y-4">
              <div className="rounded-lg border-2 border-slate-700 bg-slate-900 p-4 text-white">
                <div className="flex items-center justify-between border-b border-slate-700 pb-2">
                  <div>
                    <div className="text-[14px] font-semibold">{selected.name} — {def?.name}</div>
                    <div className="text-[11px] text-slate-400">{def?.description}</div>
                  </div>
                  <button type="button" disabled={readOnly} onClick={() => onUpdateDevice({ ...selected, powerOn: !selected.powerOn, bootState: !selected.powerOn ? 'ready' : 'off' })}
                    className={cx('flex items-center gap-1.5 rounded border px-3 py-1.5 text-[12px] font-semibold',
                      selected.powerOn ? 'border-emerald-500 bg-emerald-600/20 text-emerald-300' : 'border-red-500 bg-red-600/20 text-red-300')}>
                    <Power size={14} /> {selected.powerOn ? 'POWER: ON' : 'POWER: OFF'}
                  </button>
                </div>

                <div className="mt-4">
                  <div className="mb-2 text-[11.5px] font-semibold uppercase tracking-wide text-slate-400">Khe cắm Module mở rộng (Bắt buộc tắt nguồn mới được thay đổi!)</div>
                  {(!def?.slots.length) ? (
                    <p className="text-[12px] text-slate-400">Model này không có khe module rời.</p>
                  ) : (
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {def.slots.map(s => (
                        <div key={s.slotId} className="rounded border border-slate-700 bg-slate-800 p-2.5 text-[12px]">
                          <div className="mb-1.5 font-mono text-[11px] text-slate-300">{s.label}</div>
                          <select
                            disabled={readOnly}
                            value={selected.slots[s.slotId]?.moduleId ?? ''}
                            onChange={e => {
                              const mod = (e.target.value || null) as CiscoModuleId | null
                              const res = applyCiscoModuleMutation(selected, s.slotId, mod)
                              if (!res.ok) { toast.err(res.error); return }
                              onUpdateDevice(res.device)
                              toast.ok(res.message)
                            }}
                            className="w-full rounded border border-slate-600 bg-slate-900 px-2 py-1 text-[12px] text-white"
                          >
                            <option value="">(Khe trống)</option>
                            {s.accepts.map(id => <option key={id} value={id}>{CISCO_MODULES[id].name}</option>)}
                          </select>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )
        })()}
      </div>
    </div>
  )
}
