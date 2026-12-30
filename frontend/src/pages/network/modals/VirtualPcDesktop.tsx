// Màn hình máy tính ảo (Virtual OS Desktop) giao diện SÁNG học theo bố cục OneNetLab:
// Hình nền sóng xanh sáng + 10 ứng dụng mạng chạy thật (This PC, IP Config, CMD, Browser, Diagnostics,
// Share Folder, Web Server, VPN, Print & Scan, SSH Remote) + thanh Taskbar đa nhiệm.
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Activity, ArrowLeft, ArrowRight, ArrowUp, FileCode2, FileText, Folder, FolderPlus,
  Globe, HardDrive, Lock, Minus, Monitor, Network, Printer, RefreshCw, Search, Server,
  ShieldCheck, Terminal, X,
} from 'lucide-react'
import { cx, toast } from '../../../components/ui'
import { evaluateServerPost } from '../engine/hardwareEngine'
import { cliPrompt, createCliSession, executeIosCommand, type CliSessionState } from '../engine/iosCliParser'
import { traceEndToEndProbe } from '../engine/netEngineCore'
import type { NetDevice, NetDoc, NetRuntimeSnapshot, PduTraceStep } from '../model/netTypes'

export type DesktopAppId =
  | 'this-pc'
  | 'ip-config'
  | 'cmd'
  | 'browser'
  | 'diagnostics'
  | 'share'
  | 'web-server'
  | 'vpn'
  | 'print'
  | 'ssh'

interface Props {
  device: NetDevice
  doc: NetDoc
  snapshot: NetRuntimeSnapshot
  onUpdateDoc: (next: NetDoc) => void
  onProbeSteps?: (steps: PduTraceStep[]) => void
  readOnly?: boolean
}

const APP_META: { id: DesktopAppId; label: string; icon: typeof Monitor; bg: string; fg: string }[] = [
  { id: 'this-pc', label: 'This PC', icon: Monitor, bg: 'from-sky-500 to-blue-600', fg: 'text-white' },
  { id: 'ip-config', label: 'IP Config', icon: Network, bg: 'from-blue-500 to-indigo-600', fg: 'text-white' },
  { id: 'cmd', label: 'CMD', icon: Terminal, bg: 'from-slate-800 to-slate-950', fg: 'text-emerald-400' },
  { id: 'share', label: 'Share Folder', icon: Folder, bg: 'from-amber-400 to-orange-500', fg: 'text-white' },
  { id: 'browser', label: 'Browser', icon: Globe, bg: 'from-teal-500 to-cyan-600', fg: 'text-white' },
  { id: 'diagnostics', label: 'Diagnostics', icon: Activity, bg: 'from-slate-500 to-slate-700', fg: 'text-white' },
  { id: 'print', label: 'Print & Scan', icon: Printer, bg: 'from-emerald-500 to-teal-600', fg: 'text-white' },
  { id: 'web-server', label: 'Web Server', icon: Server, bg: 'from-rose-500 to-red-600', fg: 'text-white' },
  { id: 'vpn', label: 'VPN', icon: ShieldCheck, bg: 'from-emerald-500 to-green-600', fg: 'text-white' },
  { id: 'ssh', label: 'SSH Remote', icon: Lock, bg: 'from-violet-500 to-purple-700', fg: 'text-white' },
]

interface VirtualFile {
  name: string
  folder: string
  kind: 'folder' | 'txt' | 'html'
  content?: string
}

const INITIAL_FILES: VirtualFile[] = [
  { name: 'Desktop', folder: 'root', kind: 'folder' },
  { name: 'Documents', folder: 'root', kind: 'folder' },
  { name: 'Downloads', folder: 'root', kind: 'folder' },
  { name: 'Pictures', folder: 'root', kind: 'folder' },
  { name: 'Public', folder: 'root', kind: 'folder' },
  { name: 'BaoCao_HaTang.txt', folder: 'Public', kind: 'txt', content: 'Hồ sơ triển khai hạ tầng mạng & máy chủ doanh nghiệp DNTU.\nTrạng thái: Đã kiểm định vật lý & thông tuyến L3.' },
  { name: 'index.html', folder: 'Public', kind: 'html', content: '<h1>DNTU Enterprise Portal</h1><p>Tài nguyên nội bộ dùng chung.</p>' },
  { name: 'HuongDan_VPN.txt', folder: 'Documents', kind: 'txt', content: 'Máy chủ VPN: 192.168.10.1\nGiao thức: IKEv2/IPsec hoặc TLS (port 443)' },
]

function primaryPort(dev: NetDevice) {
  return dev.ports.find(p => p.media !== 'console' && p.media !== 'power') ?? dev.ports[0]
}

export function VirtualPcDesktop({ device, doc, snapshot, onUpdateDoc, onProbeSteps, readOnly }: Props) {
  const [openApps, setOpenApps] = useState<DesktopAppId[]>([])
  const [activeApp, setActiveApp] = useState<DesktopAppId | null>(null)

  // File Explorer / Share state
  const [files, setFiles] = useState<VirtualFile[]>(INITIAL_FILES)
  const [expFolder, setExpFolder] = useState<string>('This PC')
  const [previewFile, setPreviewFile] = useState<VirtualFile | null>(null)

  // IP Config state
  const port0 = primaryPort(device)
  const rt = snapshot.devices[device.id]
  const activeIp = port0?.ip || rt?.dhcpLease?.ip || ''
  const activeMask = port0?.mask || rt?.dhcpLease?.mask || '255.255.255.0'
  const activeGw = device.config.defaultGateway || rt?.dhcpLease?.gateway || ''
  const activeDns = device.config.dnsServer || rt?.dhcpLease?.dns || ''

  const [hostDraft, setHostDraft] = useState(device.name)
  const [ipMode, setIpMode] = useState<'static' | 'dhcp'>(device.config.dhcpClientOnPort ? 'dhcp' : 'static')
  const [ipDraft, setIpDraft] = useState(activeIp)
  const [maskDraft, setMaskDraft] = useState(activeMask)
  const [gwDraft, setGwDraft] = useState(activeGw)
  const [dnsDraft, setDnsDraft] = useState(activeDns)
  const [ipv6Mode, setIpv6Mode] = useState<'static' | 'slaac'>('static')
  const [ipv6Draft, setIpv6Draft] = useState(port0?.ipv6 ?? '2001:db8:10::10/64')
  const [ipv6Gw, setIpv6Gw] = useState('2001:db8:10::1')

  // CMD state
  const isServer = device.category === 'server'
  const cmdPrefix = isServer ? `root@${device.name}:~#` : 'C:\\>'
  const [cmdInput, setCmdInput] = useState('')
  const [cmdHistory, setCmdHistory] = useState<string[]>([])
  const [histIdx, setHistIdx] = useState(-1)
  const cmdScrollRef = useRef<HTMLDivElement>(null)
  const [cmdLines, setCmdLines] = useState<string[]>([
    `${isServer ? 'DNTU Enterprise Linux Shell' : 'DNTU Windows OS Command Prompt'} — ${device.name} (${device.modelId})`,
    `Gõ "help" hoặc "?" xem danh sách lệnh hỗ trợ: ipconfig, ping, tracert, nslookup, arp -a, route print, curl, cls.`,
    '',
  ])

  useEffect(() => {
    if (activeApp === 'cmd' && cmdScrollRef.current) {
      cmdScrollRef.current.scrollTop = cmdScrollRef.current.scrollHeight
    }
  }, [cmdLines, activeApp])

  // Browser state
  const [browserUrl, setBrowserUrl] = useState('http://portal.dntu.local')
  const [browserHtml, setBrowserHtml] = useState<string | null>(null)
  const [browserStatus, setBrowserStatus] = useState<string | null>(null)
  const [browserHist, setBrowserHist] = useState<string[]>([])

  // Diagnostics state
  const [diagTarget, setDiagTarget] = useState('192.168.10.10')
  const [diagOut, setDiagOut] = useState<string>('')

  // Web Server state
  const [webHtml, setWebHtml] = useState(device.config.services?.http.pages['/'] ?? `<h1>Trang nội bộ ${device.name}</h1><p>Chạy trực tiếp trên HTTP Port 80.</p>`)
  const [webEnabled, setWebEnabled] = useState(Boolean(device.config.services?.http.enabled))
  const [httpsEnabled, setHttpsEnabled] = useState(Boolean(device.config.services?.http.httpsEnabled))

  // VPN state
  const [vpnServer, setVpnServer] = useState('192.168.10.1')
  const [vpnProto, setVpnProto] = useState<'tls' | 'ipsec'>('ipsec')
  const [vpnUser, setVpnUser] = useState('admin')
  const [vpnPass, setVpnPass] = useState('')
  const [vpnState, setVpnState] = useState<{ connected: boolean; msg: string }>({ connected: false, msg: 'Chưa kết nối' })

  // Print & Scan state
  const printers = useMemo(() => doc.devices.filter(d => d.category === 'printer'), [doc.devices])
  const [printAddr, setPrintAddr] = useState(printers[0]?.ports[0]?.ip ?? '192.168.10.50')
  const [printStatus, setPrintStatus] = useState<string>('Sẵn sàng in tài liệu mẫu')

  // SSH Remote state
  const sshTargets = useMemo(() => doc.devices.filter(d => d.id !== device.id && (d.category === 'router' || d.category === 'switch-l2' || d.category === 'switch-l3' || d.category === 'firewall-asa')), [doc.devices, device.id])
  const [sshIp, setSshIp] = useState(sshTargets[0]?.ports.find(p => p.ip)?.ip ?? '192.168.10.1')
  const [sshConnectedId, setSshConnectedId] = useState<string | null>(null)
  const [sshSess, setSshSess] = useState<CliSessionState>(createCliSession())
  const [sshCmd, setSshCmd] = useState('')
  const [sshLog, setSshLog] = useState<string[]>([])

  const raidUsableGb = useMemo(() => {
    if (!device.serverBom) return 256
    const p = evaluateServerPost(device, doc.links)
    return Math.max(256, p.storageUsableGb)
  }, [device, doc.links])

  const openApp = (id: DesktopAppId) => {
    if (!openApps.includes(id)) setOpenApps(prev => [...prev, id])
    setActiveApp(id)
    if (id === 'share') setExpFolder('Public')
    if (id === 'this-pc' && expFolder === 'Public') setExpFolder('This PC')
  }

  const closeApp = (id: DesktopAppId) => {
    const next = openApps.filter(a => a !== id)
    setOpenApps(next)
    if (activeApp === id) setActiveApp(next.at(-1) ?? null)
  }

  const updateDev = (fn: (d: NetDevice) => void) => {
    if (readOnly) return
    const next = structuredClone(doc)
    const target = next.devices.find(x => x.id === device.id)
    if (!target) return
    fn(target)
    onUpdateDoc(next)
  }

  const arpRows = useMemo(() => {
    const rows: { ip: string; mac: string; type: string }[] = []
    for (const d of doc.devices) {
      if (d.id === device.id) continue
      const p = d.ports.find(x => x.ip)
      if (p?.ip) rows.push({ ip: p.ip, mac: p.mac, type: 'dynamic' })
    }
    return rows
  }, [doc.devices, device.id])

  const emitSteps = (steps: PduTraceStep[]) => {
    if (steps.length > 0) onProbeSteps?.(steps)
  }

  const runCmd = (raw?: string) => {
    const line = (raw ?? cmdInput).trim()
    if (!line) return
    setCmdInput('')
    setCmdHistory(prev => [line, ...prev.slice(0, 30)])
    setHistIdx(-1)
    const push = (...out: string[]) => setCmdLines(prev => [...prev, `${cmdPrefix} ${line}`, ...out, ''])

    if (/^(cls|clear)$/i.test(line)) { setCmdLines([]); return }
    if (/^(help|\?)$/i.test(line)) {
      push(
        'Các lệnh hỗ trợ trên thiết bị ảo:',
        '  ipconfig [/all]         — Xem IP, Subnet Mask, Gateway, DNS, MAC',
        '  ping <ip|domain>        — Gửi gói ICMP Echo kiểm thử kết nối thật',
        '  tracert <ip|domain>     — Dò từng hop định tuyến qua các Router',
        '  nslookup <domain>       — Truy vấn bản ghi DNS từ máy chủ DNS',
        '  arp -a                  — Xem bảng ARP cục bộ',
        '  route print             — Xem bảng định tuyến cục bộ',
        '  curl <url|domain>       — Gửi yêu cầu HTTP GET tới Web Server',
        '  cls                     — Xóa màn hình terminal',
      )
      return
    }
    if (/^ipconfig/i.test(line)) {
      push(
        `Host Name . . . . . . . . . : ${device.name}`,
        `Physical Address. . . . . . : ${port0?.mac ?? '02:00:00:00:00:01'}`,
        `DHCP Enabled. . . . . . . . : ${device.config.dhcpClientOnPort ? 'Yes' : 'No'}`,
        `IPv4 Address. . . . . . . . : ${activeIp || '(chưa cấp IP)'}`,
        `Subnet Mask . . . . . . . . : ${activeMask || '-'}`,
        `Default Gateway . . . . . . : ${activeGw || '-'}`,
        `DNS Servers . . . . . . . . : ${activeDns || '-'}`,
      )
      return
    }
    const pingM = line.match(/^ping\s+(\S+)/i)
    if (pingM) {
      const res = traceEndToEndProbe(doc, snapshot, device.id, pingM[1], 'ICMP')
      emitSteps(res.steps)
      if (res.success) {
        push(
          `Pinging ${pingM[1]}${res.resolvedIp ? ` [${res.resolvedIp}]` : ''} with 32 bytes of data:`,
          res.summary,
          res.summary,
          `Ping statistics: Sent = 2, Received = 2, Lost = 0 (0% loss), Average = ${res.rttMs}ms`,
        )
      } else {
        push(`Pinging ${pingM[1]} with 32 bytes of data:`, `Request failed: ${res.summary}`)
      }
      return
    }
    const traceM = line.match(/^(tracert|traceroute)\s+(\S+)/i)
    if (traceM) {
      const res = traceEndToEndProbe(doc, snapshot, device.id, traceM[2], 'ICMP')
      emitSteps(res.steps)
      const hopLines = res.steps.filter(s => s.phase === 'request' && s.nextDeviceId).map((s, i) => {
        const toName = doc.devices.find(d => d.id === s.nextDeviceId)?.name ?? s.nextDeviceId
        return `  ${i + 1}    ${(i + 1) * 2} ms    ${s.outPort ?? '-'}    ${toName}`
      })
      push(`Tracing route to ${traceM[2]} over a maximum of 30 hops:`, ...(hopLines.length ? hopLines : [`  * ${res.summary}`]), res.success ? 'Trace complete.' : `Trace failed: ${res.summary}`)
      return
    }
    const dnsM = line.match(/^nslookup\s+(\S+)/i)
    if (dnsM) {
      const res = traceEndToEndProbe(doc, snapshot, device.id, dnsM[1], 'DNS')
      emitSteps(res.steps)
      if (res.resolvedIp || res.success) {
        push(`Server:  ${activeDns || 'local-dns'}`, `Name:    ${dnsM[1]}`, `Address: ${res.resolvedIp || dnsM[1]}`)
      } else {
        push(`*** Không phân giải được ${dnsM[1]}: ${res.summary}`)
      }
      return
    }
    if (/^arp\s+-a/i.test(line)) {
      push(`Interface: ${activeIp || '0.0.0.0'}`, '  Internet Address      Physical Address      Type', ...arpRows.map(r => `  ${r.ip.padEnd(21)} ${r.mac.padEnd(21)} ${r.type}`))
      return
    }
    if (/^route\s+print/i.test(line)) {
      push('IPv4 Route Table:', '  Network Destination    Netmask          Gateway', `  0.0.0.0                0.0.0.0          ${activeGw || 'On-link'}`, `  ${activeIp || '0.0.0.0'}          ${activeMask || '255.255.255.0'}    On-link`)
      return
    }
    const curlM = line.match(/^curl\s+(\S+)/i)
    if (curlM) {
      const host = curlM[1].replace(/^https?:\/\//i, '').split('/')[0]
      const res = traceEndToEndProbe(doc, snapshot, device.id, host, 'HTTP')
      emitSteps(res.steps)
      if (res.success) push(`HTTP/1.1 200 OK (${host})`, res.httpBody?.replace(/<[^>]+>/g, ' ').trim().slice(0, 220) || 'OK')
      else push(`curl: (7) ${res.summary}`)
      return
    }
    push(`'${line}' chưa được hỗ trợ. Gõ "help" để xem danh sách lệnh.`)
  }

  const navigateBrowser = (rawUrl?: string) => {
    const url = (rawUrl ?? browserUrl).trim()
    const cleanHost = url.replace(/^https?:\/\//i, '').split('/')[0]
    if (!cleanHost) return
    setBrowserUrl(url.startsWith('http') ? url : `http://${url}`)
    setBrowserHist(prev => prev.includes(url) ? prev : [...prev.slice(-10), url])
    const res = traceEndToEndProbe(doc, snapshot, device.id, cleanHost, 'HTTP')
    emitSteps(res.steps)
    if (res.success) {
      setBrowserStatus(`200 OK • ${res.resolvedIp ?? cleanHost} (${res.rttMs}ms)`)
      setBrowserHtml(res.httpBody ?? '<h1>200 OK</h1>')
    } else {
      setBrowserStatus(`Lỗi kết nối • ${res.dropReason ?? 'Failed'}`)
      setBrowserHtml(`<div style="padding:24px;text-align:center;color:#991b1b"><h2>Không thể truy cập ${cleanHost}</h2><p>${res.summary}</p></div>`)
    }
  }

  const runDiag = (mode: 'ICMP' | 'TRACERT' | 'HTTP' | 'SSH') => {
    const host = diagTarget.trim()
    if (!host) return
    const proto = mode === 'TRACERT' ? 'ICMP' : mode
    const res = traceEndToEndProbe(doc, snapshot, device.id, host, proto)
    emitSteps(res.steps)
    if (mode === 'TRACERT') {
      const hops = res.steps.filter(s => s.phase === 'request' && s.nextDeviceId).map((s, i) => `${i + 1}. ${doc.devices.find(d => d.id === s.nextDeviceId)?.name ?? s.nextDeviceId} (${s.outPort ?? ''})`).join('\n')
      setDiagOut(`Tracert ${host}:\n${hops || res.summary}\n${res.success ? '✓ Hoàn tất' : '✕ ' + res.summary}`)
    } else {
      setDiagOut(`${mode} ${host}:\n${res.success ? '✓ Thành công' : '✕ Thất bại'} — ${res.summary}${res.resolvedIp ? ` (DNS: ${res.resolvedIp})` : ''}`)
    }
  }

  const connectSsh = () => {
    const target = doc.devices.find(d => d.ports.some(p => p.ip === sshIp.trim()))
    if (!target) { toast.err(`Không tìm thấy thiết bị có IP ${sshIp}.`); return }
    const res = traceEndToEndProbe(doc, snapshot, device.id, sshIp.trim(), 'SSH')
    emitSteps(res.steps)
    if (!res.success) {
      setSshConnectedId(null)
      setSshLog([`ssh: ${res.summary}`])
      return
    }
    setSshConnectedId(target.id)
    setSshSess(createCliSession())
    setSshLog([`Connected via SSHv2 to ${target.name} (${sshIp.trim()})`, `Gõ lệnh IOS (vd: "show ip int br", "enable", "conf t").`, ''])
  }

  const runSshCmd = () => {
    if (!sshConnectedId || !sshCmd.trim()) return
    const line = sshCmd.trim()
    setSshCmd('')
    const res = executeIosCommand(doc, sshConnectedId, sshSess, line)
    setSshSess(res.session)
    if (res.changed) onUpdateDoc(res.doc)
    const target = res.doc.devices.find(d => d.id === sshConnectedId)!
    setSshLog(prev => [...prev, `${cliPrompt(target, sshSess)} ${line}`, res.output, ''])
  }

  const curMeta = activeApp ? APP_META.find(a => a.id === activeApp) : null
  const linkUp = Boolean(port0 && rt?.portStates[port0.id]?.status === 'up')
  const visibleFiles = files.filter(f => (expFolder === 'This PC' ? f.folder === 'root' : f.folder === expFolder))
  const nowClock = new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })

  return (
    <div
      className="relative flex h-[540px] w-full flex-col overflow-hidden rounded-lg border border-sky-200/80 shadow-inner select-none"
      data-virtual-pc-desktop
      style={{
        background: 'linear-gradient(135deg, #eff6ff 0%, #dbeafe 42%, #e0f2fe 74%, #f0f9ff 100%)',
      }}
    >
      {/* Light daylight abstract wave wallpaper */}
      <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 1200 600" preserveAspectRatio="none">
        <path d="M0,360 C280,260 520,470 840,340 C1020,270 1120,310 1200,280 L1200,600 L0,600 Z" fill="rgba(59,130,246,0.12)" />
        <path d="M0,430 C340,350 640,540 940,390 C1080,320 1150,360 1200,340 L1200,600 L0,600 Z" fill="rgba(14,165,233,0.11)" />
        <path d="M0,120 C240,180 480,40 780,140 C980,210 1100,110 1200,90 L1200,0 L0,0 Z" fill="rgba(255,255,255,0.55)" />
        <text x="68%" y="52%" textAnchor="middle" fontSize="56" fontWeight="800" fill="rgba(30,64,175,0.06)" fontFamily="sans-serif" letterSpacing="6">DNTU OS</text>
      </svg>

      {/* Desktop workspace area (icon grid or maximized app window) */}
      <div className="relative z-10 min-h-0 flex-1 overflow-hidden p-4">
        {!activeApp ? (
          <div className="grid max-w-[340px] grid-flow-col grid-rows-4 gap-x-5 gap-y-2.5" data-vpc-icons>
            {APP_META.map(app => (
              <button
                key={app.id}
                type="button"
                onClick={() => openApp(app.id)}
                className="group flex w-[84px] flex-col items-center gap-1 rounded-xl p-1.5 transition hover:bg-white/65 focus:bg-white/75 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
              >
                <span className={cx('flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br shadow-md ring-1 ring-white/80 transition group-hover:scale-105', app.bg, app.fg)}>
                  <app.icon size={22} />
                </span>
                <span className="rounded bg-white/70 px-1.5 py-0.5 text-center text-[10.5px] font-semibold leading-tight text-slate-800 backdrop-blur-[2px]">
                  {app.label}
                </span>
              </button>
            ))}
          </div>
        ) : (
          /* Maximized light-theme app window */
          <div className="flex h-full flex-col overflow-hidden rounded-xl border border-slate-200/90 bg-white/97 shadow-2xl backdrop-blur-xl select-text" data-vpc-window={activeApp}>
            <div className="flex h-10 shrink-0 items-center justify-between border-b border-slate-200 bg-slate-50/95 px-3">
              <div className="flex items-center gap-2 text-[13px] font-semibold text-slate-800">
                {curMeta && <curMeta.icon size={15} className="text-sky-600" />}
                <span>{curMeta?.label}</span>
                <span className="font-mono text-[11px] font-normal text-slate-400">— {device.name}</span>
              </div>
              <div className="flex items-center gap-1">
                <button type="button" onClick={() => setActiveApp(null)} title="Thu nhỏ xuống taskbar" aria-label="Thu nhỏ"
                  className="flex h-7 w-7 items-center justify-center rounded-md text-slate-500 hover:bg-slate-200/80 hover:text-slate-900">
                  <Minus size={14} />
                </button>
                <button type="button" onClick={() => closeApp(activeApp)} title="Đóng ứng dụng" aria-label="Đóng ứng dụng"
                  className="flex h-7 w-7 items-center justify-center rounded-md text-slate-500 hover:bg-red-100 hover:text-red-700">
                  <X size={14} />
                </button>
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-auto">
              {/* === 1. THIS PC / SHARE FOLDER === */}
              {(activeApp === 'this-pc' || activeApp === 'share') && (
                <div className="flex h-full flex-col text-[12.5px] text-slate-800">
                  <div className="flex items-center gap-2 border-b border-slate-200 bg-white px-3 py-2">
                    <button type="button" onClick={() => setExpFolder('This PC')} className="rounded p-1 hover:bg-slate-100"><ArrowLeft size={14} /></button>
                    <button type="button" className="rounded p-1 text-slate-300"><ArrowRight size={14} /></button>
                    <button type="button" onClick={() => setExpFolder('This PC')} className="rounded p-1 hover:bg-slate-100"><ArrowUp size={14} /></button>
                    <div className="flex flex-1 items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-[11.5px] text-slate-700">
                      <Monitor size={13} className="text-sky-600" />
                      <span>{expFolder === 'This PC' ? 'This PC' : `C:\\${expFolder}`}</span>
                    </div>
                    <div className="hidden items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11.5px] text-slate-400 sm:flex">
                      <Search size={12} /> Tìm kiếm…
                    </div>
                  </div>
                  <div className="flex min-h-0 flex-1">
                    <nav className="w-[155px] shrink-0 space-y-0.5 border-r border-slate-200 bg-slate-50/70 p-2 text-[12px]">
                      {['This PC', 'Desktop', 'Documents', 'Downloads', 'Public'].map(f => (
                        <button key={f} type="button" onClick={() => { setExpFolder(f); setPreviewFile(null) }}
                          className={cx('flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left', expFolder === f ? 'bg-sky-100 font-semibold text-sky-900' : 'text-slate-600 hover:bg-slate-200/60')}>
                          {f === 'This PC' ? <Monitor size={13} className="text-sky-600" /> : <Folder size={13} className="text-amber-500" />} {f}
                        </button>
                      ))}
                      <div className="my-2 border-t border-slate-200" />
                      <div className="flex items-center gap-2 px-2 py-1 text-slate-500"><HardDrive size={13} /> Local Disk (C:)</div>
                      <div className="flex items-center gap-2 px-2 py-1 text-slate-500"><HardDrive size={13} /> Data (D:)</div>
                    </nav>
                    <div className="min-w-0 flex-1 overflow-auto p-4">
                      {activeApp === 'share' && (
                        <div className="mb-3 flex flex-wrap items-center gap-1.5">
                          <button type="button" onClick={() => {
                            const name = `ThuMuc_${files.length}`
                            setFiles(prev => [...prev, { name, folder: expFolder === 'This PC' ? 'Public' : expFolder, kind: 'folder' }])
                            toast.ok(`Đã tạo thư mục ${name}`)
                          }} className="btn btn-outline btn-sm h-7 text-[11.5px]"><FolderPlus size={13} /> Thư mục mới</button>
                          <button type="button" onClick={() => {
                            const name = `GhiChu_${files.length}.txt`
                            setFiles(prev => [...prev, { name, folder: expFolder === 'This PC' ? 'Public' : expFolder, kind: 'txt', content: `Tệp tạo trên ${device.name} (${activeIp})` }])
                            toast.ok(`Đã tạo tệp ${name}`)
                          }} className="btn btn-outline btn-sm h-7 text-[11.5px]"><FileText size={13} /> Tệp mới</button>
                          <button type="button" onClick={() => {
                            const name = `trang_${files.length}.html`
                            setFiles(prev => [...prev, { name, folder: expFolder === 'This PC' ? 'Public' : expFolder, kind: 'html', content: `<h2>${name}</h2><p>Chia sẻ từ ${device.name}</p>` }])
                            toast.ok(`Đã tạo ${name}`)
                          }} className="btn btn-outline btn-sm h-7 text-[11.5px]"><FileCode2 size={13} /> HTML</button>
                        </div>
                      )}
                      <div className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                        {expFolder === 'This PC' ? 'Thư mục' : `Nội dung C:\\${expFolder}`}
                      </div>
                      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                        {visibleFiles.map((f, i) => (
                          <button key={`${f.name}-${i}`} type="button"
                            onClick={() => f.kind === 'folder' ? setExpFolder(f.name) : setPreviewFile(f)}
                            className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white p-2.5 text-left transition hover:border-sky-300 hover:bg-sky-50/50">
                            {f.kind === 'folder' ? <Folder size={22} className="shrink-0 text-amber-400" />
                              : f.kind === 'html' ? <FileCode2 size={20} className="shrink-0 text-rose-500" />
                                : <FileText size={20} className="shrink-0 text-sky-600" />}
                            <span className="truncate text-[12px] font-medium text-slate-700">{f.name}</span>
                          </button>
                        ))}
                      </div>
                      {expFolder === 'This PC' && (
                        <>
                          <div className="mb-2 mt-5 text-[11px] font-semibold uppercase tracking-wide text-slate-400">Thiết bị & Ổ đĩa</div>
                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50/60 p-3">
                              <HardDrive size={26} className="text-sky-600" />
                              <div className="flex-1">
                                <div className="text-[12.5px] font-semibold">Local Disk (C:)</div>
                                <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-200"><div className="h-full w-[28%] bg-sky-500" /></div>
                                <div className="mt-0.5 text-[11px] text-slate-500">184 GB trống / 256 GB</div>
                              </div>
                            </div>
                            <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50/60 p-3">
                              <HardDrive size={26} className="text-emerald-600" />
                              <div className="flex-1">
                                <div className="text-[12.5px] font-semibold">{isServer ? 'RAID Storage (D:)' : 'Data (D:)'}</div>
                                <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-200"><div className="h-full w-[16%] bg-emerald-500" /></div>
                                <div className="mt-0.5 text-[11px] text-slate-500">{isServer ? `${Math.round(raidUsableGb * 0.84)} GB trống / ${raidUsableGb} GB` : '420 GB trống / 500 GB'}</div>
                              </div>
                            </div>
                          </div>
                        </>
                      )}
                      {previewFile && (
                        <div className="mt-4 rounded-lg border border-sky-200 bg-sky-50/40 p-3">
                          <div className="mb-1 flex items-center justify-between text-[12px] font-semibold text-slate-800">
                            <span>Xem nhanh: {previewFile.name}</span>
                            <button type="button" onClick={() => setPreviewFile(null)} className="text-slate-400 hover:text-slate-700"><X size={13} /></button>
                          </div>
                          <pre className="whitespace-pre-wrap font-mono text-[11.5px] text-slate-700">{previewFile.content}</pre>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* === 2. IP CONFIG === */}
              {activeApp === 'ip-config' && (
                <div className="mx-auto max-w-[680px] space-y-4 p-5 text-[12.5px] text-slate-800">
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="font-semibold text-slate-900">Định danh thiết bị</span>
                      <span className="font-mono text-[11.5px] text-slate-500">MAC: {port0?.mac ?? '-'}</span>
                    </div>
                    <div className="flex gap-2">
                      <input disabled={readOnly} className="input h-8 flex-1" value={hostDraft} onChange={e => setHostDraft(e.target.value)} />
                      <button type="button" disabled={readOnly} className="btn btn-outline btn-sm" onClick={() => {
                        updateDev(d => { d.name = hostDraft.trim() || d.name; d.config.hostname = hostDraft.trim() || d.config.hostname })
                        toast.ok('Đã đổi tên thiết bị.')
                      }}>Đổi tên</button>
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-white p-4">
                    <div className="mb-3 flex items-center justify-between">
                      <span className="font-semibold text-slate-900">IPv4</span>
                      <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11.5px]">
                        <button type="button" onClick={() => setIpMode('static')} className={cx('rounded-md px-3 py-1 font-medium', ipMode === 'static' ? 'bg-sky-600 text-white' : 'text-slate-600')}>Static</button>
                        <button type="button" onClick={() => setIpMode('dhcp')} className={cx('rounded-md px-3 py-1 font-medium', ipMode === 'dhcp' ? 'bg-sky-600 text-white' : 'text-slate-600')}>DHCP</button>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <label><span className="mb-1 block text-[11.5px] text-slate-500">IPv4 Address</span>
                        <input disabled={readOnly || ipMode === 'dhcp'} className="input h-8 font-mono text-[12px]" value={ipDraft} onChange={e => setIpDraft(e.target.value)} /></label>
                      <label><span className="mb-1 block text-[11.5px] text-slate-500">Subnet Mask</span>
                        <input disabled={readOnly || ipMode === 'dhcp'} className="input h-8 font-mono text-[12px]" value={maskDraft} onChange={e => setMaskDraft(e.target.value)} /></label>
                      <label><span className="mb-1 block text-[11.5px] text-slate-500">Default Gateway</span>
                        <input disabled={readOnly || ipMode === 'dhcp'} className="input h-8 font-mono text-[12px]" value={gwDraft} onChange={e => setGwDraft(e.target.value)} /></label>
                      <label><span className="mb-1 block text-[11.5px] text-slate-500">DNS Server</span>
                        <input disabled={readOnly || ipMode === 'dhcp'} className="input h-8 font-mono text-[12px]" value={dnsDraft} onChange={e => setDnsDraft(e.target.value)} /></label>
                    </div>
                    <button type="button" disabled={readOnly} className="btn btn-primary btn-sm mt-3" onClick={() => {
                      updateDev(d => {
                        const p = primaryPort(d)
                        if (ipMode === 'dhcp') {
                          d.config.dhcpClientOnPort = p.id
                          p.ip = ''
                        } else {
                          d.config.dhcpClientOnPort = null
                          p.ip = ipDraft.trim()
                          p.mask = maskDraft.trim()
                          d.config.defaultGateway = gwDraft.trim()
                          d.config.dnsServer = dnsDraft.trim()
                        }
                      })
                      toast.ok(ipMode === 'dhcp' ? 'Đã chuyển sang nhận IP qua DHCP.' : `Đã áp dụng IP ${ipDraft}.`)
                    }}>Áp dụng IPv4</button>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-white p-4">
                    <div className="mb-3 flex items-center justify-between">
                      <span className="font-semibold text-slate-900">IPv6</span>
                      <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11.5px]">
                        <button type="button" onClick={() => setIpv6Mode('static')} className={cx('rounded-md px-3 py-1 font-medium', ipv6Mode === 'static' ? 'bg-sky-600 text-white' : 'text-slate-600')}>Static</button>
                        <button type="button" onClick={() => setIpv6Mode('slaac')} className={cx('rounded-md px-3 py-1 font-medium', ipv6Mode === 'slaac' ? 'bg-sky-600 text-white' : 'text-slate-600')}>SLAAC</button>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <label><span className="mb-1 block text-[11.5px] text-slate-500">IPv6 Address / Prefix</span>
                        <input disabled={readOnly || ipv6Mode === 'slaac'} className="input h-8 font-mono text-[12px]" value={ipv6Draft} onChange={e => setIpv6Draft(e.target.value)} /></label>
                      <label><span className="mb-1 block text-[11.5px] text-slate-500">IPv6 Default Gateway</span>
                        <input disabled={readOnly || ipv6Mode === 'slaac'} className="input h-8 font-mono text-[12px]" value={ipv6Gw} onChange={e => setIpv6Gw(e.target.value)} /></label>
                    </div>
                  </div>
                </div>
              )}

              {/* === 3. CMD TERMINAL === */}
              {activeApp === 'cmd' && (
                <div className="flex h-full flex-col bg-[#0f172a] p-3 font-mono text-[12px] text-slate-100">
                  <div ref={cmdScrollRef} className="min-h-0 flex-1 overflow-auto whitespace-pre-wrap leading-relaxed">
                    {cmdLines.join('\n')}
                  </div>
                  <form className="mt-2 flex items-center gap-2 border-t border-slate-700/80 pt-2" onSubmit={e => { e.preventDefault(); runCmd() }}>
                    <span className="shrink-0 text-emerald-400">{cmdPrefix}</span>
                    <input
                      autoFocus
                      data-vpc-cmd-input
                      className="flex-1 bg-transparent text-white outline-none placeholder:text-slate-500"
                      value={cmdInput}
                      placeholder="ipconfig | ping 192.168.10.102 | nslookup portal.dntu.local | tracert 192.168.10.10"
                      onChange={e => setCmdInput(e.target.value)}
                      onKeyDown={e => {
                        if (e.key === 'ArrowUp' && cmdHistory.length) {
                          const next = Math.min(cmdHistory.length - 1, histIdx + 1)
                          setHistIdx(next); setCmdInput(cmdHistory[next])
                        } else if (e.key === 'ArrowDown') {
                          const next = Math.max(-1, histIdx - 1)
                          setHistIdx(next); setCmdInput(next >= 0 ? cmdHistory[next] : '')
                        }
                      }}
                    />
                  </form>
                </div>
              )}

              {/* === 4. BROWSER === */}
              {activeApp === 'browser' && (
                <div className="flex h-full flex-col bg-white">
                  <div className="flex items-center gap-1.5 border-b border-slate-200 bg-slate-50 px-3 py-2">
                    <button type="button" onClick={() => browserHist.length > 1 && navigateBrowser(browserHist[browserHist.length - 2])} className="rounded p-1 text-slate-500 hover:bg-slate-200"><ArrowLeft size={14} /></button>
                    <button type="button" onClick={() => navigateBrowser()} className="rounded p-1 text-slate-500 hover:bg-slate-200"><RefreshCw size={14} /></button>
                    <form className="flex flex-1 gap-1.5" onSubmit={e => { e.preventDefault(); navigateBrowser() }}>
                      <input
                        data-vpc-browser-url
                        className="input h-7 flex-1 py-0 font-mono text-[12px]"
                        value={browserUrl}
                        onChange={e => setBrowserUrl(e.target.value)}
                        placeholder="http://portal.dntu.local"
                      />
                      <button type="submit" className="btn btn-primary btn-sm h-7">Đi</button>
                    </form>
                  </div>
                  <div className="flex items-center gap-2 border-b border-slate-100 bg-white px-3 py-1 text-[11px]">
                    <span className="text-slate-400">Truy cập nhanh:</span>
                    <button type="button" onClick={() => navigateBrowser('http://portal.dntu.local')} className="rounded bg-sky-50 px-2 py-0.5 font-medium text-sky-700 hover:bg-sky-100">portal.dntu.local</button>
                    <button type="button" onClick={() => navigateBrowser('http://192.168.10.10')} className="rounded bg-slate-100 px-2 py-0.5 font-mono text-slate-700 hover:bg-slate-200">192.168.10.10</button>
                    {browserStatus && <span className="ml-auto font-mono text-[10.5px] text-emerald-700">{browserStatus}</span>}
                  </div>
                  <div className="min-h-0 flex-1 overflow-auto p-5">
                    {browserHtml ? (
                      <div className="prose prose-sm max-w-none" dangerouslySetInnerHTML={{ __html: browserHtml }} />
                    ) : (
                      <div className="flex h-full flex-col items-center justify-center text-center text-slate-400">
                        <Globe size={38} className="mb-2 text-sky-500/70" />
                        <div className="text-[14px] font-semibold text-slate-700">{device.name} Web Browser</div>
                        <div className="mt-1 font-mono text-[11.5px]">DNS · {activeDns || '(chưa cấu hình DNS)'}</div>
                        <button type="button" onClick={() => navigateBrowser('http://portal.dntu.local')} className="btn btn-outline btn-sm mt-3">Mở http://portal.dntu.local</button>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* === 5. DIAGNOSTICS === */}
              {activeApp === 'diagnostics' && (
                <div className="mx-auto max-w-[680px] space-y-4 p-5 text-[12.5px]">
                  <div className="rounded-xl border border-slate-200 bg-white p-4">
                    <div className="mb-2 font-semibold text-slate-900">Chẩn đoán kết nối mạng</div>
                    <div className="flex flex-wrap gap-2">
                      <input className="input h-8 flex-1 min-w-[200px] font-mono text-[12px]" value={diagTarget} onChange={e => setDiagTarget(e.target.value)} placeholder="192.168.10.10 hoặc portal.dntu.local" />
                      <button type="button" className="btn btn-primary btn-sm" onClick={() => runDiag('ICMP')}>Ping</button>
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => runDiag('TRACERT')}>Tracert</button>
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => runDiag('HTTP')}>HTTP</button>
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => runDiag('SSH')}>SSH</button>
                    </div>
                    {diagOut && <pre className="mt-3 whitespace-pre-wrap rounded-lg bg-slate-900 p-3 font-mono text-[11.5px] text-emerald-300">{diagOut}</pre>}
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-white p-4">
                    <div className="mb-2 font-semibold text-slate-900">Bảng ARP cục bộ ({arpRows.length})</div>
                    <div className="divide-y divide-slate-100 font-mono text-[11.5px]">
                      {arpRows.map(r => (
                        <div key={r.ip} className="flex justify-between py-1.5">
                          <span className="font-semibold text-slate-800">{r.ip}</span>
                          <span className="text-slate-500">{r.mac}</span>
                          <span className="text-emerald-600">{r.type}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* === 6. WEB SERVER === */}
              {activeApp === 'web-server' && (
                <div className="mx-auto max-w-[700px] space-y-3 p-5 text-[12.5px]">
                  <div className="flex flex-wrap items-center gap-4 rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <label className="flex items-center gap-1.5 font-medium"><input type="checkbox" checked={webEnabled} onChange={e => setWebEnabled(e.target.checked)} /> HTTP (Port 80)</label>
                    <label className="flex items-center gap-1.5 font-medium"><input type="checkbox" checked={httpsEnabled} onChange={e => setHttpsEnabled(e.target.checked)} /> HTTPS (Port 443)</label>
                    <button type="button" disabled={readOnly} className="btn btn-primary btn-sm ml-auto" onClick={() => {
                      updateDev(d => {
                        if (!d.config.services) return
                        d.config.services.http.enabled = webEnabled
                        d.config.services.http.httpsEnabled = httpsEnabled
                        d.config.services.http.pages['/'] = webHtml
                      })
                      toast.ok('Đã lưu cấu hình Web Server.')
                    }}>Lưu cấu hình</button>
                  </div>
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    <textarea rows={9} className="input font-mono text-[11.5px]" value={webHtml} onChange={e => setWebHtml(e.target.value)} />
                    <div className="rounded-lg border border-slate-200 bg-white p-3">
                      <div className="mb-1.5 text-[11px] font-semibold uppercase text-slate-400">Xem trước trực tiếp</div>
                      <div dangerouslySetInnerHTML={{ __html: webHtml }} />
                    </div>
                  </div>
                </div>
              )}

              {/* === 7. VPN === */}
              {activeApp === 'vpn' && (
                <div className="mx-auto max-w-[520px] space-y-3 p-5 text-[12.5px]">
                  <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <span className="font-semibold text-slate-900">VPN Client</span>
                    <span className={cx('rounded-full px-2.5 py-0.5 text-[11px] font-semibold', vpnState.connected ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600')}>{vpnState.msg}</span>
                  </div>
                  <label className="block"><span className="mb-1 block text-[11.5px] text-slate-500">Máy chủ VPN</span>
                    <input className="input h-8 font-mono text-[12px]" value={vpnServer} onChange={e => setVpnServer(e.target.value)} /></label>
                  <label className="block"><span className="mb-1 block text-[11.5px] text-slate-500">Giao thức</span>
                    <select className="input h-8 text-[12px]" value={vpnProto} onChange={e => setVpnProto(e.target.value as 'tls' | 'ipsec')}>
                      <option value="ipsec">IKEv2 / IPsec</option>
                      <option value="tls">TLS (port 443)</option>
                    </select></label>
                  <div className="grid grid-cols-2 gap-2">
                    <label><span className="mb-1 block text-[11.5px] text-slate-500">Tài khoản</span>
                      <input className="input h-8 text-[12px]" value={vpnUser} onChange={e => setVpnUser(e.target.value)} /></label>
                    <label><span className="mb-1 block text-[11.5px] text-slate-500">Mật khẩu</span>
                      <input type="password" className="input h-8 text-[12px]" value={vpnPass} onChange={e => setVpnPass(e.target.value)} /></label>
                  </div>
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => {
                    const res = traceEndToEndProbe(doc, snapshot, device.id, vpnServer, 'ICMP')
                    emitSteps(res.steps)
                    setVpnState(res.success ? { connected: true, msg: `Đã kết nối (${vpnProto.toUpperCase()})` } : { connected: false, msg: `Lỗi: ${res.dropReason ?? 'Unreachable'}` })
                  }}>{vpnState.connected ? 'Kiểm tra lại kết nối' : 'Kết nối VPN'}</button>
                </div>
              )}

              {/* === 8. PRINT & SCAN === */}
              {activeApp === 'print' && (
                <div className="mx-auto max-w-[660px] space-y-3 p-5 text-[12.5px]">
                  <div className="flex gap-2">
                    <input className="input h-8 flex-1 font-mono text-[12px]" value={printAddr} onChange={e => setPrintAddr(e.target.value)} placeholder="IP / DNS máy in" />
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => {
                      const res = traceEndToEndProbe(doc, snapshot, device.id, printAddr, 'ICMP')
                      emitSteps(res.steps)
                      setPrintStatus(res.success ? `Đã kết nối máy in ${printAddr} (${res.rttMs}ms) — Đã gửi lệnh in.` : `Không thấy máy in ${printAddr}: ${res.summary}`)
                    }}>In thử nghiệm</button>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-[12px] text-slate-700">{printStatus}</div>
                  <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
                    <div className="mb-2 flex justify-between border-b border-slate-200 pb-2 text-[11px] text-slate-400">
                      <span>BaoCao_HaTang.txt</span><span>A4 • Trang 1 / 1</span>
                    </div>
                    <h4 className="font-semibold text-slate-900">Báo cáo triển khai trạm {device.name}</h4>
                    <p className="mt-1 text-slate-600">IPv4: {activeIp || 'Chưa cấp'} • Gateway: {activeGw || '-'} • DNS: {activeDns || '-'}</p>
                  </div>
                </div>
              )}

              {/* === 9. SSH REMOTE === */}
              {activeApp === 'ssh' && (
                <div className="flex h-full flex-col bg-[#0f172a] p-3 font-mono text-[12px] text-slate-100">
                  <div className="mb-2 flex items-center gap-2 border-b border-slate-700 pb-2">
                    <Lock size={13} className="text-violet-400" />
                    <input className="w-44 rounded border border-slate-600 bg-slate-900 px-2 py-1 text-[12px]" value={sshIp} onChange={e => setSshIp(e.target.value)} placeholder="192.168.10.1" />
                    <button type="button" onClick={connectSsh} className="btn btn-primary btn-sm h-7">Kết nối SSH</button>
                    {sshConnectedId && <span className="text-[11px] text-emerald-400">● Đã kết nối</span>}
                  </div>
                  <div className="min-h-0 flex-1 overflow-auto whitespace-pre-wrap leading-relaxed">
                    {sshLog.length ? sshLog.join('\n') : 'Nhập IP Router/Switch/Server rồi nhấn Kết nối SSH để quản trị từ xa.'}
                  </div>
                  {sshConnectedId && (
                    <form className="mt-2 flex gap-2 border-t border-slate-700 pt-2" onSubmit={e => { e.preventDefault(); runSshCmd() }}>
                      <input className="flex-1 bg-transparent text-white outline-none" value={sshCmd} onChange={e => setSshCmd(e.target.value)} placeholder="show ip int br" />
                    </form>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Light frosted OS Taskbar */}
      <div className="relative z-20 flex h-11 shrink-0 items-center justify-between border-t border-white/80 bg-white/80 px-3 backdrop-blur-md">
        <div className="flex items-center gap-1.5 overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveApp(null)}
            title="Về màn hình Desktop"
            className={cx('flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition', !activeApp ? 'bg-sky-600 text-white shadow-sm' : 'text-slate-700 hover:bg-slate-200/80')}
          >
            <svg width="15" height="15" viewBox="0 0 16 16" fill="currentColor">
              <rect x="1" y="1" width="6" height="6" rx="1.2" /><rect x="9" y="1" width="6" height="6" rx="1.2" />
              <rect x="1" y="9" width="6" height="6" rx="1.2" /><rect x="9" y="9" width="6" height="6" rx="1.2" />
            </svg>
          </button>
          <span className="mx-0.5 h-5 w-px bg-slate-300/70" />
          {(openApps.length ? openApps : (['ip-config', 'cmd', 'browser'] as DesktopAppId[])).map(id => {
            const meta = APP_META.find(a => a.id === id)!
            const isAct = activeApp === id
            const isOpen = openApps.includes(id)
            return (
              <button
                key={id}
                type="button"
                onClick={() => openApp(id)}
                className={cx(
                  'inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-2 text-[12px] font-medium transition',
                  isAct ? 'bg-sky-100 text-sky-900 ring-1 ring-sky-300' : 'text-slate-700 hover:bg-slate-200/70',
                )}
              >
                <meta.icon size={15} className={isAct ? 'text-sky-700' : 'text-slate-600'} />
                {(isAct || !isOpen) && <span>{meta.label}</span>}
                {isOpen && !isAct && <span className="h-1 w-1 rounded-full bg-sky-600" />}
              </button>
            )
          })}
        </div>

        <div className="flex shrink-0 items-center gap-2.5 text-[11.5px] font-mono text-slate-700">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/90 px-2.5 py-0.5 ring-1 ring-slate-200/80">
            <span className={cx('h-2 w-2 rounded-full', linkUp ? 'bg-emerald-500' : 'bg-red-500')} />
            {activeIp || 'No IP'}
          </span>
          <span className="hidden text-slate-500 sm:inline">{nowClock}</span>
        </div>
      </div>
    </div>
  )
}
