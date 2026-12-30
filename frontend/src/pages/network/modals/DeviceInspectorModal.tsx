// Cửa sổ thiết bị ảo giao diện SÁNG học theo bố cục OneNetLab:
// - PC / Laptop: mở thẳng Màn hình OS Desktop thật (VirtualPcDesktop) + nút chuyển `Config`.
// - Server: Services (DHCP/DNS/HTTP/AAA/FTP/Syslog có chấm xanh hoạt động) | Màn hình OS | IP Config | Linux Bash.
// - Router / Switch / Firewall: Configuration (sidebar tìm kiếm + Overview LED lưới cổng + Interfaces/VLAN/Routing/SSH) | CLI (@xterm/xterm).
import { useEffect, useMemo, useRef, useState } from 'react'
import { Terminal } from '@xterm/xterm'
import { FitAddon } from '@xterm/addon-fit'
import '@xterm/xterm/css/xterm.css'
import {
  LayoutGrid, Monitor, Plus, Save, Search, Server, Settings2, Shield, TerminalSquare, Trash2, X,
} from 'lucide-react'
import { cx, toast } from '../../../components/ui'
import { cliPrompt, createCliSession, executeIosCommand, generateRunningConfig, type CliSessionState } from '../engine/iosCliParser'
import type { NetDevice, NetDoc, NetRuntimeSnapshot, PduTraceStep } from '../model/netTypes'
import { VirtualPcDesktop } from './VirtualPcDesktop'

interface Props {
  device: NetDevice | null
  doc: NetDoc
  snapshot: NetRuntimeSnapshot
  dockerSessionId: string | null
  onClose: () => void
  onUpdateDoc: (next: NetDoc) => void
  onProbeSteps?: (steps: PduTraceStep[]) => void
  onExecDocker: (deviceId: string, cmd: string) => Promise<string>
  readOnly?: boolean
}

type EndView = 'desktop' | 'config'
type ServerTab = 'services' | 'desktop' | 'bash'
type SvcSub = 'dhcp' | 'dns' | 'http' | 'aaa' | 'ftp' | 'syslog'
type CiscoTab = 'config' | 'cli'
type CiscoSection = 'overview' | 'interfaces' | 'vlans' | 'routing' | 'security' | 'running'

function IosXterm({ device, doc, onUpdateDoc }: { device: NetDevice; doc: NetDoc; onUpdateDoc: (d: NetDoc) => void }) {
  const hostRef = useRef<HTMLDivElement>(null)
  const docRef = useRef(doc)
  const sessRef = useRef<CliSessionState>(createCliSession())
  const bufRef = useRef('')
  docRef.current = doc

  useEffect(() => {
    const el = hostRef.current
    if (!el) return
    const term = new Terminal({
      cursorBlink: true,
      fontSize: 12.5,
      fontFamily: '"JetBrains Mono", Consolas, monospace',
      theme: { background: '#0c1118', foreground: '#e2e8f0', cursor: '#ab1f24' },
    })
    const fit = new FitAddon()
    term.loadAddon(fit)
    term.open(el)
    fit.fit()

    const dev0 = docRef.current.devices.find(d => d.id === device.id) ?? device
    term.writeln(`\x1b[1;31mDNTU IOS\x1b[0m — ${dev0.name} (${dev0.modelId})`)
    term.writeln('Gõ "?" xem trợ giúp lệnh, "enable" → "conf t" để cấu hình.\r\n')
    term.write(cliPrompt(dev0, sessRef.current) + ' ')

    const disp = term.onData(data => {
      const curDev = docRef.current.devices.find(d => d.id === device.id) ?? device
      if (data === '\r') {
        term.writeln('')
        const line = bufRef.current
        bufRef.current = ''
        const res = executeIosCommand(docRef.current, device.id, sessRef.current, line)
        sessRef.current = res.session
        if (res.changed) onUpdateDoc(res.doc)
        if (res.output) term.writeln(res.output.replace(/\n/g, '\r\n'))
        const updatedDev = res.doc.devices.find(d => d.id === device.id) ?? curDev
        term.write(cliPrompt(updatedDev, sessRef.current) + ' ')
      } else if (data === '\u007F') {
        if (bufRef.current.length > 0) {
          bufRef.current = bufRef.current.slice(0, -1)
          term.write('\b \b')
        }
      } else if (data === '?') {
        const res = executeIosCommand(docRef.current, device.id, sessRef.current, '?')
        term.writeln('?\r\n' + res.output.replace(/\n/g, '\r\n'))
        term.write(cliPrompt(curDev, sessRef.current) + ' ' + bufRef.current)
      } else if (data >= ' ') {
        bufRef.current += data
        term.write(data)
      }
    })
    const onResize = () => fit.fit()
    window.addEventListener('resize', onResize)

    // Lắng nghe hiệu ứng gõ lệnh trực tiếp khi AI (Cú Trí Tuệ) cấu hình qua net_cli
    const onAgentCli = (ev: Event) => {
      const detail = (ev as CustomEvent<{ deviceId: string; phase: 'cmd' | 'output' | 'prompt'; text: string }>).detail
      if (!detail || detail.deviceId !== device.id) return
      if (detail.phase === 'cmd') {
        term.write(`\x1b[1;36m${detail.text}\x1b[0m`)
      } else if (detail.phase === 'output') {
        term.writeln('')
        if (detail.text) term.writeln(detail.text.replace(/\n/g, '\r\n'))
      } else if (detail.phase === 'prompt') {
        term.write(`\r\n${detail.text} `)
      }
    }
    window.addEventListener('dntu:net-cli-agent', onAgentCli)

    return () => {
      disp.dispose()
      window.removeEventListener('resize', onResize)
      window.removeEventListener('dntu:net-cli-agent', onAgentCli)
      term.dispose()
    }
  }, [device.id]) // eslint-disable-line react-hooks/exhaustive-deps

  return <div ref={hostRef} className="h-[460px] w-full overflow-hidden rounded-lg border border-slate-700 bg-[#0c1118]" />
}

export function DeviceInspectorModal({ device, doc, snapshot, dockerSessionId, onClose, onUpdateDoc, onProbeSteps, onExecDocker, readOnly }: Props) {
  const isCisco = Boolean(device && (device.category === 'router' || device.category === 'switch-l2' || device.category === 'switch-l3' || device.category === 'firewall-asa'))
  const isSwitch = Boolean(device && (device.category === 'switch-l2' || device.category === 'switch-l3'))
  const isServer = device?.category === 'server'

  const [endView, setEndView] = useState<EndView>('desktop')
  const [serverTab, setServerTab] = useState<ServerTab>('services')
  const [svcSub, setSvcSub] = useState<SvcSub>('dhcp')
  const [ciscoTab, setCiscoTab] = useState<CiscoTab>('config')
  const [ciscoSec, setCiscoSec] = useState<CiscoSection>('overview')
  const [secSearch, setSecSearch] = useState('')

  // Forms for Server Services & Cisco GUI
  const [dnsName, setDnsName] = useState('app.dntu.local')
  const [dnsValue, setDnsValue] = useState('192.168.10.10')
  const [poolName, setPoolName] = useState('LAN_POOL')
  const [poolNet, setPoolNet] = useState('192.168.10.0')
  const [poolMask, setPoolMask] = useState('255.255.255.0')
  const [poolGw, setPoolGw] = useState('192.168.10.1')
  const [poolDns, setPoolDns] = useState('192.168.10.10')
  const [vlanIdDraft, setVlanIdDraft] = useState('20')
  const [vlanNameDraft, setVlanNameDraft] = useState('KY_THUAT')
  const [routePrefix, setRoutePrefix] = useState('0.0.0.0')
  const [routeMask, setRouteMask] = useState('0.0.0.0')
  const [routeHop, setRouteHop] = useState('192.168.10.254')
  const [bashCmd, setBashCmd] = useState('ip a')
  const [bashOut, setBashOut] = useState('')

  const devId = device?.id
  useEffect(() => {
    setEndView('desktop')
    setServerTab('services')
    setCiscoTab('config')
    setCiscoSec('overview')
  }, [devId])

  // Khi AI đang gõ lệnh Cisco IOS CLI -> tự mở thẳng tab CLI (IOS) để người dùng xem hiệu ứng gõ lệnh thật
  useEffect(() => {
    if (!devId) return
    const onAgentOpen = (ev: Event) => {
      const detail = (ev as CustomEvent<{ deviceId: string; phase: string }>).detail
      if (detail?.deviceId === devId && isCisco) {
        setCiscoTab('cli')
      }
    }
    window.addEventListener('dntu:net-cli-agent', onAgentOpen)
    return () => window.removeEventListener('dntu:net-cli-agent', onAgentOpen)
  }, [devId, isCisco])

  const rt = device ? snapshot.devices[device.id] : undefined
  const activeIp = useMemo(() => {
    if (!device) return ''
    return device.ports.find(p => p.ip)?.ip || rt?.dhcpLease?.ip || ''
  }, [device, rt])

  if (!device) return null

  const updateDev = (fn: (d: NetDevice) => void) => {
    if (readOnly) return
    const next = structuredClone(doc)
    const target = next.devices.find(x => x.id === device.id)
    if (!target) return
    fn(target)
    onUpdateDoc(next)
  }

  const dataPorts = device.ports.filter(p => p.media !== 'console' && p.media !== 'power')
  const portsUpCount = dataPorts.filter(p => rt?.portStates[p.id]?.status === 'up').length
  const runningCfg = generateRunningConfig(device)

  const saveStartup = () => {
    updateDev(d => { d.config.startupConfigText = runningCfg })
    toast.ok(`Đã lưu startup-config trên ${device.name}.`)
  }

  const navItems: { k: CiscoSection; group: string; label: string; hide?: boolean }[] = [
    { k: 'overview', group: 'Hệ thống', label: 'Tổng quan (Overview)' },
    { k: 'interfaces', group: 'Cổng mạng', label: isSwitch ? 'Switch Ports' : 'Physical Ports' },
    { k: 'vlans', group: 'Chuyển mạch', label: 'VLAN & STP', hide: !isSwitch },
    { k: 'routing', group: 'Định tuyến', label: 'Static & Bảng Route' },
    { k: 'security', group: 'Bảo mật', label: 'SSH & Truy cập' },
    { k: 'running', group: 'Cấu hình', label: 'Running-Config' },
  ]
  const filteredNav = navItems.filter(n => !n.hide && (!secSearch.trim() || n.label.toLowerCase().includes(secSearch.toLowerCase()) || n.group.toLowerCase().includes(secSearch.toLowerCase())))

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/35 p-4 backdrop-blur-[2px]" onClick={onClose}>
      <div
        className="flex max-h-[90vh] w-full max-w-[1020px] flex-col overflow-hidden rounded-2xl border border-app bg-surface shadow-2xl"
        onClick={e => e.stopPropagation()}
        data-device-inspector
      >
        {/* Top Modal Header (Light, clean OneNetLab chrome) */}
        <header className="flex items-center justify-between border-b border-app bg-slate-50/80 px-4 py-2.5 dark:bg-slate-900/70">
          <div className="flex items-center gap-3">
            <span className={cx('flex h-9 w-9 items-center justify-center rounded-xl text-white shadow-sm',
              isCisco ? 'bg-blue-600' : isServer ? 'bg-slate-800' : 'bg-sky-600')}>
              {isCisco ? <Settings2 size={18} /> : isServer ? <Server size={18} /> : <Monitor size={18} />}
            </span>
            <div>
              <h3 className="text-[14.5px] font-bold leading-tight text-1">{device.name}</h3>
              <div className="font-mono text-[11px] text-3">
                {device.modelId}{activeIp ? ` • ${activeIp}` : ''}{device.rackPlacement ? ` • Rack U${device.rackPlacement.uStart}` : ''}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* End-device toggle between Virtual OS Desktop and Config */}
            {!isCisco && !isServer && (
              <button type="button" onClick={() => setEndView(v => v === 'desktop' ? 'config' : 'desktop')}
                className="btn btn-outline btn-sm h-8 text-[12px]">
                {endView === 'desktop' ? <><Settings2 size={13} /> Config</> : <><Monitor size={13} /> Màn hình OS</>}
              </button>
            )}
            {/* Server tabs */}
            {isServer && (
              <div className="flex gap-1 rounded-lg border border-app bg-white p-0.5 text-[12px]">
                <button type="button" onClick={() => setServerTab('services')} className={cx('rounded-md px-2.5 py-1 font-medium', serverTab === 'services' ? 'bg-dntu-600 text-white' : 'text-2 hover:text-1')}>Dịch vụ</button>
                <button type="button" onClick={() => setServerTab('desktop')} className={cx('rounded-md px-2.5 py-1 font-medium', serverTab === 'desktop' ? 'bg-dntu-600 text-white' : 'text-2 hover:text-1')}>Màn hình OS</button>
                {dockerSessionId && <button type="button" onClick={() => setServerTab('bash')} className={cx('rounded-md px-2.5 py-1 font-medium', serverTab === 'bash' ? 'bg-dntu-600 text-white' : 'text-2 hover:text-1')}>Linux Bash</button>}
              </div>
            )}
            {/* Cisco tabs */}
            {isCisco && (
              <div className="flex gap-1 rounded-lg border border-app bg-white p-0.5 text-[12px]">
                <button type="button" onClick={() => setCiscoTab('config')} className={cx('inline-flex items-center gap-1 rounded-md px-3 py-1 font-medium', ciscoTab === 'config' ? 'bg-dntu-600 text-white' : 'text-2 hover:text-1')}><Settings2 size={13} /> Configuration</button>
                <button type="button" onClick={() => setCiscoTab('cli')} className={cx('inline-flex items-center gap-1 rounded-md px-3 py-1 font-medium', ciscoTab === 'cli' ? 'bg-dntu-600 text-white' : 'text-2 hover:text-1')}><TerminalSquare size={13} /> CLI (IOS)</button>
              </div>
            )}
            <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-3 hover:bg-app hover:text-1" aria-label="Đóng"><X size={16} /></button>
          </div>
        </header>

        {/* Body */}
        <div className="min-h-0 flex-1 overflow-auto p-3">
          {/* === END DEVICE (PC / LAPTOP / PRINTER / PHONE) === */}
          {!isCisco && !isServer && endView === 'desktop' && (
            <VirtualPcDesktop device={device} doc={doc} snapshot={snapshot} onUpdateDoc={onUpdateDoc} onProbeSteps={onProbeSteps} readOnly={readOnly} />
          )}

          {!isCisco && !isServer && endView === 'config' && (
            <div className="mx-auto max-w-[680px] space-y-4 p-2 text-[12.5px]">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label><span className="mb-1 block font-medium text-2">Tên thiết bị</span>
                  <input disabled={readOnly} className="input h-8" value={device.name} onChange={e => updateDev(d => { d.name = e.target.value; d.config.hostname = e.target.value })} /></label>
                <label><span className="mb-1 block font-medium text-2">MAC Address</span>
                  <input disabled className="input h-8 font-mono text-3" value={dataPorts[0]?.mac ?? '-'} /></label>
                <label><span className="mb-1 block font-medium text-2">IPv4 Address</span>
                  <input disabled={readOnly} className="input h-8 font-mono" value={dataPorts[0]?.ip ?? ''} onChange={e => updateDev(d => { if (d.ports[0]) d.ports[0].ip = e.target.value })} /></label>
                <label><span className="mb-1 block font-medium text-2">Subnet Mask</span>
                  <input disabled={readOnly} className="input h-8 font-mono" value={dataPorts[0]?.mask ?? '255.255.255.0'} onChange={e => updateDev(d => { if (d.ports[0]) d.ports[0].mask = e.target.value })} /></label>
                <label><span className="mb-1 block font-medium text-2">Default Gateway</span>
                  <input disabled={readOnly} className="input h-8 font-mono" value={device.config.defaultGateway ?? ''} onChange={e => updateDev(d => { d.config.defaultGateway = e.target.value })} /></label>
                <label><span className="mb-1 block font-medium text-2">DNS Server</span>
                  <input disabled={readOnly} className="input h-8 font-mono" value={device.config.dnsServer ?? ''} onChange={e => updateDev(d => { d.config.dnsServer = e.target.value })} /></label>
              </div>
            </div>
          )}

          {/* === SERVER (Services + Virtual OS Desktop + Bash) === */}
          {isServer && serverTab === 'desktop' && (
            <VirtualPcDesktop device={device} doc={doc} snapshot={snapshot} onUpdateDoc={onUpdateDoc} onProbeSteps={onProbeSteps} readOnly={readOnly} />
          )}

          {isServer && serverTab === 'services' && device.config.services && (() => {
            const svcs = device.config.services!
            const subTabs: { k: SvcSub; label: string; active: boolean }[] = [
              { k: 'dhcp', label: 'DHCP', active: svcs.dhcp.enabled },
              { k: 'dns', label: 'DNS', active: svcs.dns.enabled },
              { k: 'http', label: 'HTTP', active: svcs.http.enabled },
              { k: 'aaa', label: 'AAA', active: svcs.aaa.enabled },
              { k: 'ftp', label: 'FTP/TFTP', active: svcs.ftp.enabled || svcs.tftp.enabled },
              { k: 'syslog', label: 'Syslog/NTP', active: svcs.syslog.enabled || svcs.ntp.enabled },
            ]
            return (
              <div className="space-y-3 p-1 text-[12.5px]">
                <div className="flex flex-wrap gap-1.5 border-b border-app pb-2.5">
                  {subTabs.map(st => (
                    <button key={st.k} type="button" onClick={() => setSvcSub(st.k)}
                      className={cx('inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12px] font-semibold transition',
                        svcSub === st.k ? 'bg-sky-600 text-white shadow-sm' : 'bg-app text-2 hover:bg-slate-200/70 hover:text-1')}>
                      <span>{st.label}</span>
                      {st.active && <span className={cx('h-2 w-2 rounded-full', svcSub === st.k ? 'bg-emerald-300' : 'bg-emerald-500')} />}
                    </button>
                  ))}
                </div>

                {svcSub === 'dhcp' && (
                  <div className="space-y-3 rounded-xl border border-app bg-white p-4">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-1">DHCP Server (UDP/67)</span>
                      <button type="button" disabled={readOnly} onClick={() => updateDev(d => { d.config.services!.dhcp.enabled = !d.config.services!.dhcp.enabled })}
                        className={cx('rounded-full px-3 py-1 text-[11.5px] font-semibold', svcs.dhcp.enabled ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-700')}>
                        {svcs.dhcp.enabled ? 'ON' : 'OFF'}
                      </button>
                    </div>
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <label><span className="mb-1 block text-[11px] text-3">Tên Pool</span><input className="input h-8" value={poolName} onChange={e => setPoolName(e.target.value)} /></label>
                      <label><span className="mb-1 block text-[11px] text-3">Network</span><input className="input h-8 font-mono" value={poolNet} onChange={e => setPoolNet(e.target.value)} /></label>
                      <label><span className="mb-1 block text-[11px] text-3">Subnet Mask</span><input className="input h-8 font-mono" value={poolMask} onChange={e => setPoolMask(e.target.value)} /></label>
                      <label><span className="mb-1 block text-[11px] text-3">Default Gateway</span><input className="input h-8 font-mono" value={poolGw} onChange={e => setPoolGw(e.target.value)} /></label>
                      <label><span className="mb-1 block text-[11px] text-3">DNS Server</span><input className="input h-8 font-mono" value={poolDns} onChange={e => setPoolDns(e.target.value)} /></label>
                    </div>
                    <button type="button" disabled={readOnly} className="btn btn-primary btn-sm" onClick={() => {
                      updateDev(d => {
                        d.config.services!.dhcp.pools = [...d.config.services!.dhcp.pools.filter(p => p.name !== poolName), { name: poolName, network: poolNet, mask: poolMask, defaultRouter: poolGw, dnsServer: poolDns, startIp: '192.168.10.100', maxUsers: 50 }]
                      })
                      toast.ok(`Đã lưu DHCP Pool ${poolName}.`)
                    }}><Plus size={13} /> Lưu DHCP Pool</button>
                    <div className="divide-y divide-slate-100 rounded-lg border border-app bg-app/40 p-2 font-mono text-[11.5px]">
                      {svcs.dhcp.pools.map(p => (
                        <div key={p.name} className="flex justify-between py-1"><span><strong>{p.name}</strong> ({p.network}/{p.mask})</span><span className="text-3">GW {p.defaultRouter}</span></div>
                      ))}
                    </div>
                  </div>
                )}

                {svcSub === 'dns' && (
                  <div className="space-y-3 rounded-xl border border-app bg-white p-4">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-1">DNS Server (UDP/53)</span>
                      <button type="button" disabled={readOnly} onClick={() => updateDev(d => { d.config.services!.dns.enabled = !d.config.services!.dns.enabled })}
                        className={cx('rounded-full px-3 py-1 text-[11.5px] font-semibold', svcs.dns.enabled ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-700')}>
                        {svcs.dns.enabled ? 'ON' : 'OFF'}
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <input className="input h-8 flex-1 font-mono" value={dnsName} onChange={e => setDnsName(e.target.value)} placeholder="ten-mien.dntu.local" />
                      <input className="input h-8 w-44 font-mono" value={dnsValue} onChange={e => setDnsValue(e.target.value)} placeholder="192.168.10.10" />
                      <button type="button" disabled={readOnly} className="btn btn-primary btn-sm" onClick={() => {
                        updateDev(d => { d.config.services!.dns.records.push({ name: dnsName.trim(), type: 'A', value: dnsValue.trim() }) })
                        toast.ok(`Đã thêm bản ghi A: ${dnsName} → ${dnsValue}`)
                      }}><Plus size={13} /> Thêm bản ghi</button>
                    </div>
                    <div className="divide-y divide-slate-100 rounded-lg border border-app bg-app/40 p-2 font-mono text-[11.5px]">
                      {svcs.dns.records.map((r, idx) => (
                        <div key={idx} className="flex items-center justify-between py-1.5">
                          <span><strong>{r.name}</strong> <span className="rounded bg-sky-100 px-1 text-[10px] text-sky-800">{r.type}</span></span>
                          <div className="flex items-center gap-2">
                            <span>{r.value}</span>
                            {!readOnly && <button type="button" onClick={() => updateDev(d => { d.config.services!.dns.records = d.config.services!.dns.records.filter((_, i) => i !== idx) })} className="text-3 hover:text-red-600"><Trash2 size={12} /></button>}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {svcSub === 'http' && (
                  <div className="space-y-3 rounded-xl border border-app bg-white p-4">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-1">Web Server (HTTP 80 / HTTPS 443)</span>
                      <button type="button" disabled={readOnly} onClick={() => updateDev(d => { d.config.services!.http.enabled = !d.config.services!.http.enabled })}
                        className={cx('rounded-full px-3 py-1 text-[11.5px] font-semibold', svcs.http.enabled ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-700')}>
                        {svcs.http.enabled ? 'ON' : 'OFF'}
                      </button>
                    </div>
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                      <textarea disabled={readOnly} rows={8} className="input font-mono text-[11.5px]" value={svcs.http.pages['/'] ?? ''} onChange={e => updateDev(d => { d.config.services!.http.pages['/'] = e.target.value })} />
                      <div className="rounded-lg border border-app bg-slate-50 p-3">
                        <div className="mb-1.5 text-[11px] font-semibold uppercase text-3">Xem trước trang /index.html</div>
                        <div dangerouslySetInnerHTML={{ __html: svcs.http.pages['/'] ?? '' }} />
                      </div>
                    </div>
                  </div>
                )}

                {svcSub === 'aaa' && (
                  <div className="rounded-xl border border-app bg-white p-4">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-1">AAA (RADIUS 1812 / TACACS+ 49)</span>
                      <button type="button" disabled={readOnly} onClick={() => updateDev(d => { d.config.services!.aaa.enabled = !d.config.services!.aaa.enabled })}
                        className={cx('rounded-full px-3 py-1 text-[11.5px] font-semibold', svcs.aaa.enabled ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-700')}>
                        {svcs.aaa.enabled ? 'ON' : 'OFF'}
                      </button>
                    </div>
                    <p className="mt-2 text-2">Tài khoản xác thực: {svcs.aaa.users.length} • Thiết bị NAS/Client: {svcs.aaa.clients.length}</p>
                  </div>
                )}

                {svcSub === 'ftp' && (
                  <div className="flex flex-wrap gap-3 rounded-xl border border-app bg-white p-4">
                    <label className="flex items-center gap-2 font-semibold"><input type="checkbox" checked={svcs.ftp.enabled} onChange={e => updateDev(d => { d.config.services!.ftp.enabled = e.target.checked })} /> FTP (TCP/21)</label>
                    <label className="flex items-center gap-2 font-semibold"><input type="checkbox" checked={svcs.tftp.enabled} onChange={e => updateDev(d => { d.config.services!.tftp.enabled = e.target.checked })} /> TFTP (UDP/69)</label>
                  </div>
                )}

                {svcSub === 'syslog' && (
                  <div className="flex flex-wrap gap-3 rounded-xl border border-app bg-white p-4">
                    <label className="flex items-center gap-2 font-semibold"><input type="checkbox" checked={svcs.syslog.enabled} onChange={e => updateDev(d => { d.config.services!.syslog.enabled = e.target.checked })} /> Syslog Receiver (UDP/514)</label>
                    <label className="flex items-center gap-2 font-semibold"><input type="checkbox" checked={svcs.ntp.enabled} onChange={e => updateDev(d => { d.config.services!.ntp.enabled = e.target.checked })} /> NTP Time Server (UDP/123)</label>
                  </div>
                )}
              </div>
            )
          })()}

          {isServer && serverTab === 'bash' && dockerSessionId && (
            <div className="space-y-2 rounded-xl border border-slate-700 bg-[#0c1118] p-3 text-slate-100">
              <div className="text-[11.5px] text-emerald-400">Container Linux Namespace thật (dntu/net-sim)</div>
              <pre className="h-[340px] overflow-auto font-mono text-[11.5px] whitespace-pre-wrap">{bashOut || '$ Gõ lệnh Linux (vd: ip a, ip route, lsblk, curl http://localhost)...'}</pre>
              <form className="flex gap-2" onSubmit={async e => {
                e.preventDefault()
                const out = await onExecDocker(device.id, bashCmd)
                setBashOut(p => `${p}\n$ ${bashCmd}\n${out}`.trim())
              }}>
                <input className="flex-1 rounded border border-slate-700 bg-slate-900 px-2 py-1 font-mono text-[12px] text-white" value={bashCmd} onChange={e => setBashCmd(e.target.value)} />
                <button className="btn btn-primary btn-sm">Thực thi</button>
              </form>
            </div>
          )}

          {/* === CISCO ROUTER / SWITCH / FIREWALL (OneNetLab Light Sidebar + Overview Port LED Grid + CLI) === */}
          {isCisco && ciscoTab === 'cli' && <IosXterm device={device} doc={doc} onUpdateDoc={onUpdateDoc} />}

          {isCisco && ciscoTab === 'config' && (
            <div className="flex h-[480px] flex-col overflow-hidden rounded-xl border border-app bg-white">
              <div className="flex min-h-0 flex-1">
                {/* Left Sidebar */}
                <aside className="flex w-[220px] shrink-0 flex-col border-r border-app bg-slate-50/80 p-2.5">
                  <div className="relative mb-2">
                    <Search size={13} className="absolute left-2.5 top-2 text-3" />
                    <input className="input h-7 pl-7 py-0 text-[11.5px]" value={secSearch} onChange={e => setSecSearch(e.target.value)} placeholder="Tìm nhanh (vd: vlan)..." />
                  </div>
                  <nav className="space-y-0.5 overflow-y-auto text-[12px]">
                    {filteredNav.map(item => (
                      <button key={item.k} type="button" onClick={() => setCiscoSec(item.k)}
                        className={cx('flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left transition',
                          ciscoSec === item.k ? 'bg-sky-600 font-semibold text-white shadow-sm' : 'text-slate-700 hover:bg-slate-200/70')}>
                        {item.k === 'overview' ? <LayoutGrid size={13} /> : item.k === 'security' ? <Shield size={13} /> : <Settings2 size={13} />}
                        <span>{item.label}</span>
                      </button>
                    ))}
                  </nav>
                </aside>

                {/* Right Pane */}
                <section className="min-w-0 flex-1 overflow-y-auto p-5 text-[12.5px]">
                  {ciscoSec === 'overview' && (
                    <div className="space-y-4">
                      <h4 className="text-[16px] font-bold text-slate-900">Tổng quan thiết bị</h4>
                      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                        <div className="rounded-lg border border-app bg-slate-50 p-3"><div className="text-[11px] text-3">Hostname</div><div className="mt-0.5 font-mono font-bold text-1">{device.config.hostname}</div></div>
                        <div className="rounded-lg border border-app bg-slate-50 p-3"><div className="text-[11px] text-3">Cổng UP</div><div className="mt-0.5 font-mono font-bold text-emerald-600">{portsUpCount} / {dataPorts.length}</div></div>
                        <div className="rounded-lg border border-app bg-slate-50 p-3"><div className="text-[11px] text-3">SSHv2</div><div className="mt-0.5 font-mono font-bold text-1">{device.config.sshEnabled ? 'ON' : 'OFF'}</div></div>
                        <div className="rounded-lg border border-app bg-slate-50 p-3"><div className="text-[11px] text-3">Tuyến định tuyến</div><div className="mt-0.5 font-mono font-bold text-1">{rt?.routingTable.length ?? 0}</div></div>
                        <div className="rounded-lg border border-app bg-slate-50 p-3"><div className="text-[11px] text-3">VLANs</div><div className="mt-0.5 font-mono font-bold text-1">{device.config.vlans.map(v => v.id).join(', ') || '—'}</div></div>
                        <div className="rounded-lg border border-app bg-slate-50 p-3"><div className="text-[11px] text-3">MACs đã học</div><div className="mt-0.5 font-mono font-bold text-1">{rt?.macTable.length ?? 0}</div></div>
                      </div>

                      <div>
                        <div className="mb-2 text-[11.5px] font-semibold uppercase tracking-wide text-3">Trạng thái các cổng (bấm để cấu hình)</div>
                        <div className="flex flex-wrap gap-1.5">
                          {dataPorts.map(p => {
                            const st = rt?.portStates[p.id]?.status
                            const dot = st === 'up' ? 'bg-emerald-500' : st?.startsWith('stp-') ? 'bg-amber-500' : 'bg-slate-400'
                            return (
                              <button key={p.id} type="button" onClick={() => setCiscoSec('interfaces')}
                                className="inline-flex items-center gap-1.5 rounded-md border border-app bg-white px-2.5 py-1 font-mono text-[11px] font-medium text-1 hover:border-sky-500 hover:bg-sky-50">
                                <span className={cx('h-2 w-2 rounded-full', dot)} /> {p.id}
                              </button>
                            )
                          })}
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2 pt-1">
                        <button type="button" disabled={readOnly} className="btn btn-outline btn-sm" onClick={() => {
                          updateDev(d => { d.config.sshEnabled = true; d.config.rsaModulus = 2048 })
                          toast.ok('Đã tạo khóa RSA 2048 & bật SSHv2.')
                        }}>Tạo khóa RSA (Bật SSHv2)</button>
                        <button type="button" className="btn btn-outline btn-sm" onClick={() => setCiscoTab('cli')}>Mở CLI (IOS)</button>
                      </div>
                    </div>
                  )}

                  {ciscoSec === 'interfaces' && (
                    <div className="space-y-2">
                      <h4 className="mb-2 text-[15px] font-bold text-slate-900">Cổng mạng ({dataPorts.length})</h4>
                      {dataPorts.slice(0, 12).map(p => (
                        <div key={p.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-app bg-slate-50/70 p-2 font-mono text-[11.5px]">
                          <span className={cx('h-2 w-2 rounded-full', rt?.portStates[p.id]?.status === 'up' ? 'bg-emerald-500' : 'bg-slate-400')} />
                          <span className="w-16 font-semibold text-1">{p.id}</span>
                          {!isSwitch ? (
                            <>
                              <input disabled={readOnly} placeholder="IP" className="input h-7 w-32 py-0 text-[11.5px]" value={p.ip ?? ''} onChange={e => updateDev(d => { d.ports.find(x => x.id === p.id)!.ip = e.target.value })} />
                              <input disabled={readOnly} placeholder="Mask" className="input h-7 w-32 py-0 text-[11.5px]" value={p.mask ?? ''} onChange={e => updateDev(d => { d.ports.find(x => x.id === p.id)!.mask = e.target.value })} />
                            </>
                          ) : (
                            <>
                              <select disabled={readOnly} className="input h-7 w-24 py-0 text-[11px]" value={p.switchportMode ?? 'access'} onChange={e => updateDev(d => { d.ports.find(x => x.id === p.id)!.switchportMode = e.target.value as 'access' | 'trunk' })}>
                                <option value="access">access</option><option value="trunk">trunk</option>
                              </select>
                              <input disabled={readOnly} type="number" className="input h-7 w-20 py-0 text-[11px]" value={p.accessVlan ?? 1} onChange={e => updateDev(d => { d.ports.find(x => x.id === p.id)!.accessVlan = Number(e.target.value) || 1 })} />
                            </>
                          )}
                          <label className="ml-auto flex items-center gap-1 font-sans text-[11px]">
                            <input type="checkbox" disabled={readOnly} checked={!p.shutdown} onChange={e => updateDev(d => { d.ports.find(x => x.id === p.id)!.shutdown = !e.target.checked })} /> UP
                          </label>
                        </div>
                      ))}
                    </div>
                  )}

                  {ciscoSec === 'vlans' && (
                    <div className="space-y-3">
                      <h4 className="text-[15px] font-bold text-slate-900">VLAN & Spanning Tree</h4>
                      <div className="flex gap-2">
                        <input type="number" className="input h-8 w-24" value={vlanIdDraft} onChange={e => setVlanIdDraft(e.target.value)} placeholder="ID" />
                        <input className="input h-8 flex-1" value={vlanNameDraft} onChange={e => setVlanNameDraft(e.target.value)} placeholder="Tên VLAN" />
                        <button type="button" disabled={readOnly} className="btn btn-primary btn-sm" onClick={() => {
                          const id = Number(vlanIdDraft)
                          if (!id) return
                          updateDev(d => { d.config.vlans = [...d.config.vlans.filter(v => v.id !== id), { id, name: vlanNameDraft || `VLAN${id}`, state: 'active' }] })
                          toast.ok(`Đã thêm VLAN ${id}.`)
                        }}><Plus size={13} /> Thêm VLAN</button>
                      </div>
                      <div className="divide-y divide-slate-100 rounded-lg border border-app">
                        {device.config.vlans.map(v => (
                          <div key={v.id} className="flex items-center justify-between px-3 py-2 font-mono text-[12px]">
                            <span>VLAN {v.id} — <strong>{v.name}</strong></span>
                            <span className="rounded bg-emerald-100 px-2 py-0.5 text-[10.5px] text-emerald-700">{v.state}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {ciscoSec === 'routing' && (
                    <div className="space-y-3">
                      <h4 className="text-[15px] font-bold text-slate-900">Định tuyến tĩnh & Bảng Route</h4>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_1fr_1fr_auto]">
                        <input className="input h-8 font-mono text-[11.5px]" value={routePrefix} onChange={e => setRoutePrefix(e.target.value)} placeholder="Prefix" />
                        <input className="input h-8 font-mono text-[11.5px]" value={routeMask} onChange={e => setRouteMask(e.target.value)} placeholder="Mask" />
                        <input className="input h-8 font-mono text-[11.5px]" value={routeHop} onChange={e => setRouteHop(e.target.value)} placeholder="Next-hop" />
                        <button type="button" disabled={readOnly} className="btn btn-primary btn-sm" onClick={() => {
                          updateDev(d => { d.config.staticRoutes.push({ prefix: routePrefix, mask: routeMask, nextHop: routeHop }) })
                          toast.ok(`Đã thêm static route ${routePrefix} -> ${routeHop}`)
                        }}><Plus size={13} /> Thêm</button>
                      </div>
                      <div className="divide-y divide-slate-100 rounded-lg border border-app font-mono text-[11.5px]">
                        {(rt?.routingTable ?? []).map((r, i) => (
                          <div key={i} className="flex justify-between px-3 py-1.5">
                            <span><strong>[{r.code}]</strong> {r.prefix}/{r.mask}</span>
                            <span className="text-3">via {r.nextHop} ({r.port || '—'})</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {ciscoSec === 'security' && (
                    <div className="space-y-3">
                      <h4 className="text-[15px] font-bold text-slate-900">Bảo mật & SSHv2</h4>
                      <label className="block"><span className="mb-1 block text-[11.5px] text-3">Hostname</span>
                        <input disabled={readOnly} className="input h-8 max-w-sm" value={device.config.hostname} onChange={e => updateDev(d => { d.config.hostname = e.target.value; d.name = e.target.value })} /></label>
                      <label className="flex items-center gap-2 font-medium"><input type="checkbox" disabled={readOnly} checked={Boolean(device.config.sshEnabled)} onChange={e => updateDev(d => { d.config.sshEnabled = e.target.checked })} /> Bật SSHv2 quản trị từ xa</label>
                    </div>
                  )}

                  {ciscoSec === 'running' && (
                    <pre className="max-h-[380px] overflow-auto rounded-lg bg-[#0c1118] p-3 font-mono text-[11.5px] leading-relaxed text-slate-200">{runningCfg}</pre>
                  )}
                </section>
              </div>

              {/* Sync Footer Bar */}
              <footer className="flex shrink-0 items-center justify-between border-t border-app bg-slate-50 px-4 py-2 text-[12px]">
                <span className="flex items-center gap-1.5 text-2">
                  <span className={cx('h-2 w-2 rounded-full', device.config.startupConfigText ? 'bg-emerald-500' : 'bg-amber-500')} />
                  {device.config.startupConfigText ? 'Đã đồng bộ startup-config' : 'Chưa lưu startup-config'}
                </span>
                <button type="button" disabled={readOnly} onClick={saveStartup} className="btn btn-primary btn-sm">
                  <Save size={13} /> Lưu startup-config
                </button>
              </footer>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
