// Không gian Thiết kế & Triển khai Hạ tầng Mạng – Server 2D/3D (ProjectKind.Network) — DNTU TeamWorkspace.
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import {
  AlertTriangle, ArrowLeft, BookOpen, CheckCircle2, Cloud, Download, FastForward, FileDown, Layers,
  Mail, Pause, Play, Plus, Redo2, RotateCcw, Save, Scissors, Server, Share2, ShieldCheck, Square, Trash2, Undo2, Wrench, XCircle, Zap,
} from 'lucide-react'
import { tw } from '../../api'
import { Spinner, toast, cx } from '../../components/ui'
import { downloadFile } from '../../lib/api'
import { NetSimClient } from '../../lib/netSim'
import { useProject } from '../ProjectPage'
import { PagesTab } from '../PagesTab'
import { computeNetworkState, traceEndToEndProbe } from './engine/netEngineCore'
import { autoPickCableType } from './engine/l1LinkEngine'
import { syncServerHardware } from './engine/hardwareEngine'
import { buildHandoverMarkdown, runSystemDiagnostics, type SystemDiagnosticsReport } from './engine/enterpriseTools'
import { CABLE_CATALOG, DEVICE_CATALOG, createNetDevice, parseNetDoc } from './model/deviceCatalog'
import type { CableType, NetDoc, PduTraceStep } from './model/netTypes'
import { NET_LABS } from './labs/netLabsCatalog'
import { gradeNetDoc } from './labs/netGrader'
import { LogicalCanvas } from './views2d/LogicalCanvas'
import { PhysicalWorkbench2D } from './views2d/PhysicalWorkbench2D'
import { DeviceInspectorModal } from './modals/DeviceInspectorModal'
import { PduInspectorModal } from './modals/PduInspectorModal'
import { registerNetAgentSurface, type NetLabHandles, type NetRestorePoint } from './netAgentBridge'

// Lazy-load Three.js 3D Data Center
const DcStudio = lazy(() => import('./dc3d/DcStudio').then(m => ({ default: m.DcStudio })))

type ViewportMode = 'logical' | 'physical' | 'dc3d' | 'split'

export function NetLabPage() {
  const { slug = '', pid = '' } = useParams()
  const [params] = useSearchParams()
  const view = (params.get('view') ?? 'lab') as 'lab' | 'wiki' | 'tasks'
  const { data: project, isLoading: projLoading } = useProject(slug, pid)

  const [doc, setDoc] = useState<NetDoc | null>(null)
  const docRef = useRef<NetDoc | null>(null)
  const eventsRef = useRef<PduTraceStep[]>([])
  const [baseUpdatedAt, setBaseUpdatedAt] = useState<string | null>(null)
  const [shareToken, setShareToken] = useState<string | null>(null)
  const [dirty, setDirty] = useState(false)
  const [saving, setSaving] = useState(false)
  const [conflict, setConflict] = useState(false)
  const [history, setHistory] = useState<NetDoc[]>([])
  const [future, setFuture] = useState<NetDoc[]>([])

  const [viewport, setViewport] = useState<ViewportMode>('logical')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [inspectId, setInspectId] = useState<string | null>(null)
  const inspectedDevice = inspectId ? doc?.devices.find(d => d.id === inspectId) ?? null : null
  const [cableMode, setCableMode] = useState<CableType | 'auto' | null>(null)
  const [pendingStart, setPendingStart] = useState<{ deviceId: string; portId?: string } | null>(null)
  const [deleteCableMode, setDeleteCableMode] = useState(false)
  const [pduPickMode, setPduPickMode] = useState(false)
  const [pduSrcId, setPduSrcId] = useState<string | null>(null)
  const [simMode, setSimMode] = useState<'realtime' | 'simulation'>('realtime')
  const [events, setEvents] = useState<PduTraceStep[]>([])
  const [selectedEventIdx, setSelectedEventIdx] = useState(-1)
  const [simPlaying, setSimPlaying] = useState(false)
  const [simSpeed, setSimSpeed] = useState<number>(1)
  const [hopProgress, setHopProgress] = useState(0.5)
  const hopProgressRef = useRef(0.5)
  const [cameraPresetSignal, setCameraPresetSignal] = useState<{ preset: 'overview' | 'rack' | 'office'; seq: number } | undefined>(undefined)
  const [inspectStep, setInspectStep] = useState<PduTraceStep | null>(null)
  const [showTemplates, setShowTemplates] = useState(false)
  const [diagReport, setDiagReport] = useState<SystemDiagnosticsReport | null>(null)
  const [paletteGroup, setPaletteGroup] = useState<string>('Routers')

  // Docker Linux NetLab session
  const [dockerSid, setDockerSid] = useState<string | null>(null)
  const [dockerStatus, setDockerStatus] = useState<'idle' | 'starting' | 'running' | 'failed'>('idle')
  const netSimRef = useRef(new NetSimClient())

  // Tải tài liệu NetLab từ API
  useEffect(() => {
    if (!slug || !pid || !project || project.kind !== 'Network') return
    let alive = true
    tw.getApiV1WorkspacesSlugProjectsPidNetwork(slug, pid).then(res => {
      if (!alive) return
      const parsed = parseNetDoc(res.topologyJson)
      docRef.current = parsed
      setDoc(parsed)
      setBaseUpdatedAt(res.updatedAt)
      setShareToken(res.shareToken ?? null)
    }).catch(() => {
      if (!alive) return
      const parsed = parseNetDoc('')
      docRef.current = parsed
      setDoc(parsed)
    })
    return () => { alive = false }
  }, [slug, pid, project])

  useEffect(() => {
    return () => { void netSimRef.current.disconnect() }
  }, [])

  const snapshot = useMemo(() => {
    const empty = { simClockMs: 0, mode: simMode, devices: {}, linkStates: {}, activePdus: [], eventList: events, selectedEventIndex: selectedEventIdx, alerts: [] }
    if (!doc) return empty
    const s = computeNetworkState(doc, events, simMode)
    return { ...s, selectedEventIndex: selectedEventIdx }
  }, [doc, events, simMode, selectedEventIdx])

  const commitDoc = useCallback((next: NetDoc) => {
    const prev = docRef.current
    docRef.current = next
    if (prev) setHistory(h => [...h.slice(-99), prev])
    setFuture([])
    setDirty(true)
    setDoc(next)
  }, [])

  const clearSimEvents = useCallback(() => {
    eventsRef.current = []
    setEvents([])
    setSelectedEventIdx(-1)
    setSimPlaying(false)
    hopProgressRef.current = 0.5
    setHopProgress(0.5)
    setInspectStep(null)
  }, [])

  const toggleRackDoor = useCallback((rid: string) => {
    const cur = docRef.current
    if (!cur) return
    commitDoc({ ...cur, dc3d: { ...cur.dc3d, objects: cur.dc3d.objects.map(o => o.id === rid ? { ...o, doorOpen: !o.doorOpen } : o) } })
  }, [commitDoc])

  // Vòng lặp requestAnimationFrame mô phỏng phong bì PDU chạy mượt dọc dây chuẩn Cisco Packet Tracer
  useEffect(() => {
    if (simMode !== 'simulation' || !simPlaying || events.length === 0) return
    const idx = selectedEventIdx >= 0 && selectedEventIdx < events.length ? selectedEventIdx : 0
    if (selectedEventIdx !== idx) {
      setSelectedEventIdx(idx)
      return
    }
    const curEv = events[idx]
    const hasLink = Boolean(curEv?.linkId && curEv?.nextDeviceId)
    const durationMs = Math.round((hasLink ? 950 : 650) / simSpeed)
    let rafId = 0
    const startTs = performance.now()
    const tick = (now: number) => {
      const p = Math.min(1, (now - startTs) / durationMs)
      hopProgressRef.current = p
      setHopProgress(p)
      if (p < 1) {
        rafId = requestAnimationFrame(tick)
      } else if (idx < events.length - 1) {
        hopProgressRef.current = 0
        setSelectedEventIdx(idx + 1)
        setHopProgress(0)
      } else {
        setSimPlaying(false)
        hopProgressRef.current = 1
        setHopProgress(1)
      }
    }
    hopProgressRef.current = 0
    setHopProgress(0)
    rafId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafId)
  }, [simMode, simPlaying, events, selectedEventIdx, simSpeed])

  const undo = useCallback(() => {
    if (!history.length) return false
    const prev = history[history.length - 1]
    setHistory(h => h.slice(0, -1))
    if (docRef.current) setFuture(f => [docRef.current!, ...f])
    docRef.current = prev
    setDoc(prev)
    setDirty(true)
    return true
  }, [history])

  const redo = useCallback(() => {
    if (!future.length) return false
    const next = future[0]
    setFuture(f => f.slice(1))
    if (docRef.current) setHistory(h => [...h, docRef.current!])
    docRef.current = next
    setDoc(next)
    setDirty(true)
    return true
  }, [future])

  const save = useCallback(async (): Promise<'ok' | 'conflict' | 'error'> => {
    if (!doc || !slug || !pid) return 'error'
    setSaving(true)
    setConflict(false)
    try {
      const res = await tw.putApiV1WorkspacesSlugProjectsPidNetwork(slug, pid, {
        topologyJson: JSON.stringify(doc),
        baseUpdatedAt,
      })
      setBaseUpdatedAt(res.updatedAt)
      setDirty(false)
      toast.ok('Đã lưu sơ đồ mạng & cấu hình Server.')
      return 'ok'
    } catch (e: unknown) {
      const status = (e as { status?: number })?.status
      if (status === 409) {
        setConflict(true)
        toast.err('Thành viên khác vừa lưu bản mới — không ghi đè để tránh mất dữ liệu.')
        return 'conflict'
      }
      toast.err('Không lưu được dự án mạng.')
      return 'error'
    } finally {
      setSaving(false)
    }
  }, [doc, slug, pid, baseUpdatedAt])

  const toggleShare = async () => {
    try {
      const res = await tw.postApiV1WorkspacesSlugProjectsPidNetworkShare(slug, pid, { enable: !shareToken })
      setShareToken(res.token ?? null)
      if (res.token) {
        const url = `${window.location.origin}/network/shared/${res.token}`
        await navigator.clipboard?.writeText(url).catch(() => {})
        toast.ok('Đã bật link chia sẻ & sao chép vào clipboard.')
      } else {
        toast.ok('Đã tắt link chia sẻ.')
      }
    } catch {
      toast.err('Không cập nhật được trạng thái chia sẻ.')
    }
  }

  const toggleDockerSim = async () => {
    if (!doc) return
    if (dockerSid) {
      await tw.deleteApiV1NetSimSid(dockerSid).catch(() => {})
      await netSimRef.current.disconnect()
      setDockerSid(null)
      setDockerStatus('idle')
      toast.ok('Đã dừng container Docker Linux NetLab.')
      return
    }
    setDockerStatus('starting')
    try {
      const res = await tw.postApiV1WorkspacesSlugProjectsPidNetworkSim(slug, pid, { topologyJson: JSON.stringify(doc) })
      setDockerSid(res.sessionId)
      await netSimRef.current.connect(res.sessionId, (kind, payload) => {
        if (kind === 'status') {
          const st = (payload as { status: string; error?: string }).status
          if (st === 'running') { setDockerStatus('running'); toast.ok('Container Linux/FRR đã sẵn sàng!') }
          else if (st === 'failed') { setDockerStatus('failed'); toast.err((payload as { error?: string }).error || 'Container lỗi khởi động.') }
        }
      })
    } catch (e: unknown) {
      setDockerStatus('failed')
      toast.err((e as Error)?.message || 'Docker Desktop chưa chạy — tiếp tục dùng Browser Packet Engine.')
    }
  }

  const execDocker = useCallback(async (deviceId: string, cmd: string): Promise<string> => {
    if (!dockerSid) return '% Chưa bật phiên Docker.'
    const res = await tw.postApiV1NetSimSidExec(dockerSid, { deviceId, command: cmd })
    return res.output
  }, [dockerSid])

  const handleCancelTool = useCallback(() => {
    setCableMode(null)
    setPendingStart(null)
    setPduPickMode(false)
    setPduSrcId(null)
    setDeleteCableMode(false)
  }, [])

  const handleDropModel = useCallback((modelId: string, x: number, y: number) => {
    const cur = docRef.current
    if (!cur) return
    const def = DEVICE_CATALOG.find(d => d.modelId === modelId)
    if (!def) return
    const dev = createNetDevice(def.modelId, { name: `${def.shortName}-${cur.devices.length + 1}`, x, y })
    commitDoc({ ...cur, devices: [...cur.devices, dev] })
    setSelectedId(dev.id)
    toast.ok(`Đã đặt ${dev.name} (${def.modelId})`)
  }, [commitDoc])

  // Bấm Delete/Backspace để xóa thiết bị đang chọn khi không gõ vào ô nhập hoặc terminal
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Delete' && e.key !== 'Backspace') return
      const tag = (e.target as HTMLElement | null)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (e.target as HTMLElement | null)?.isContentEditable) return
      if (inspectId || !selectedId || !docRef.current) return
      const cur = docRef.current
      commitDoc({
        ...cur,
        devices: cur.devices.filter(d => d.id !== selectedId),
        links: cur.links.filter(l => l.endA.deviceId !== selectedId && l.endB.deviceId !== selectedId),
      })
      setSelectedId(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [selectedId, inspectId, commitDoc])

  // Bấm thiết bị khi đang ở chế độ kéo cáp hoặc thả Simple PDU
  const handleToolClick = (targetId: string, portId?: string) => {
    if (!doc) return
    if (pduPickMode) {
      if (!pduSrcId) {
        setPduSrcId(targetId)
        toast.info('Chọn thiết bị đích để gửi Simple PDU.')
      } else {
        const dstDev = doc.devices.find(d => d.id === targetId)
        const dstIp = dstDev?.ports.find(p => p.ip)?.ip ?? (snapshot.devices as Record<string, { dhcpLease?: { ip: string } | null }>)[targetId]?.dhcpLease?.ip
        if (!dstIp) toast.err(`${dstDev?.name ?? 'Thiết bị đích'} chưa có địa chỉ IP.`)
        else {
          const res = traceEndToEndProbe(doc, snapshot, pduSrcId, dstIp, 'ICMP')
          const prevLen = eventsRef.current.length
          const nextEvents = [...eventsRef.current, ...res.steps].slice(-120)
          const startIdx = Math.max(0, nextEvents.length - res.steps.length)
          eventsRef.current = nextEvents
          setEvents(nextEvents)
          setSelectedEventIdx(prevLen >= 120 ? startIdx : startIdx)
          setSimMode('simulation')
          setHopProgress(0)
          setSimPlaying(true)
          if (res.success) toast.ok(res.summary)
          else toast.err(res.summary)
        }
        setPduSrcId(null)
        setPduPickMode(false)
      }
      return
    }
    if (cableMode) {
      if (!pendingStart) {
        setPendingStart({ deviceId: targetId, portId })
      } else if (pendingStart.deviceId !== targetId) {
        const a = doc.devices.find(d => d.id === pendingStart.deviceId)
        const b = doc.devices.find(d => d.id === targetId)
        if (a && b) {
          const used = (did: string, pid0: string) => doc.links.some(l =>
            (l.endA.deviceId === did && l.endA.portId === pid0) || (l.endB.deviceId === did && l.endB.portId === pid0))
          const pA = (pendingStart.portId ? a.ports.find(p => p.id === pendingStart.portId) : undefined)
            ?? a.ports.find(p => p.media !== 'console' && p.media !== 'power' && p.media !== 'wifi' && !used(a.id, p.id))
            ?? a.ports[0]
          const pB = (portId ? b.ports.find(p => p.id === portId) : undefined)
            ?? b.ports.find(p => p.media !== 'console' && p.media !== 'power' && p.media !== 'wifi' && !used(b.id, p.id))
            ?? b.ports[0]
          const cType = cableMode === 'auto' ? autoPickCableType(a, pA, b, pB) : cableMode
          commitDoc({
            ...doc,
            links: [...doc.links, { id: `lnk-${Date.now()}`, cableType: cType, endA: { deviceId: a.id, portId: pA.id }, endB: { deviceId: b.id, portId: pB.id } }],
          })
          toast.ok(`Đã nối ${cType}: ${a.name}:${pA.id} ↔ ${b.name}:${pB.id}`)
        }
        setPendingStart(null)
      }
    }
  }

  // Đăng ký bề mặt AI Agent "net-lab" cho Cú Trí Tuệ
  const handlesRef = useRef<NetLabHandles | null>(null)
  handlesRef.current = {
    projectName: project?.name ?? 'Network Lab',
    doc: () => docRef.current ?? parseNetDoc(''),
    commitDoc,
    restore: (snap: NetRestorePoint) => { docRef.current = snap.doc; setDoc(snap.doc); setDirty(true) },
    undo,
    redo,
    save,
    loadLab: (labId: string) => {
      const preset = NET_LABS.find(l => l.id === labId)
      if (!preset) return false
      clearSimEvents()
      commitDoc(preset.solve(preset.build()))
      setDiagReport(null)
      return true
    },
    runGrade: () => {
      const curDoc = docRef.current
      if (!curDoc) return null
      return gradeNetDoc(curDoc)
    },
    runDiagnostics: () => {
      const curDoc = docRef.current
      if (!curDoc) return null
      const curSnap = computeNetworkState(curDoc, eventsRef.current, simMode)
      const rep = runSystemDiagnostics(curDoc, curSnap)
      setDiagReport(rep)
      return rep
    },
    setViewport,
    set3dCameraPreset: (preset: 'overview' | 'rack' | 'office') => {
      setCameraPresetSignal(prev => ({ preset, seq: (prev?.seq ?? 0) + 1 }))
    },
    setSimMode,
    playSimulation: (opts?: { fromIndex?: number; speed?: number }) => {
      if (typeof opts?.speed === 'number' && opts.speed > 0) setSimSpeed(opts.speed)
      const list = eventsRef.current
      if (!list.length) return
      const start = Math.max(0, Math.min(list.length - 1, opts?.fromIndex ?? 0))
      setSimMode('simulation')
      setSelectedEventIdx(start)
      setHopProgress(0)
      setSimPlaying(true)
    },
    pauseSimulation: () => setSimPlaying(false),
    fastForward: (deltaMs: number) => {
      const curDoc = docRef.current
      if (!curDoc) return
      commitDoc({ ...curDoc, simClockMs: curDoc.simClockMs + deltaMs })
    },
    sendProbe: (srcId: string, target: string, protocol: 'ICMP' | 'DNS' | 'HTTP' | 'SSH') => {
      const curDoc = docRef.current ?? parseNetDoc('')
      const curSnap = computeNetworkState(curDoc, eventsRef.current, 'simulation')
      const res = traceEndToEndProbe(curDoc, curSnap, srcId, target, protocol)
      const nextEvents = [...eventsRef.current, ...res.steps].slice(-120)
      eventsRef.current = nextEvents
      setEvents(nextEvents)
      setSelectedEventIdx(Math.max(0, nextEvents.length - res.steps.length))
      setHopProgress(0)
      return res
    },
    openInspector: setInspectId,
    selectDevice: setSelectedId,
    snapshot: () => {
      const curDoc = docRef.current
      return curDoc ? computeNetworkState(curDoc, eventsRef.current, simMode) : snapshot
    },
  }

  useEffect(() => {
    return registerNetAgentSurface(() => handlesRef.current)
  }, [])

  if (projLoading || !doc) return <div className="flex h-full items-center justify-center"><Spinner size={26} /></div>
  if (project && project.kind !== 'Network') return <div className="p-6 text-sm text-2">Dự án này không thuộc loại Mạng & Server.</div>

  if (view === 'wiki') return <PagesTab slug={slug} pid={pid} />
  if (view === 'tasks') return (
    <div className="p-6">
      <Link className="btn btn-outline btn-sm mb-3" to={`/${slug}/projects/${pid}/network`}><ArrowLeft size={14} /> Quay lại Hạ tầng Mạng & Server</Link>
      <p className="text-sm text-2">Sử dụng bảng phân công tại trang project hoặc quay lại sơ đồ triển khai hạ tầng mạng.</p>
    </div>
  )

  const deviceNames = Object.fromEntries(doc.devices.map(d => [d.id, d.name]))
  const paletteGroups = ['Routers', 'Switches', 'Security & Wireless', 'Servers', 'End Devices', 'Hạ tầng Rack']

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden bg-app">
      {/* Thanh công cụ đỉnh */}
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-app bg-surface px-3 py-1.5">
        <div className="flex min-w-0 items-center gap-2">
          <Link to={`/${slug}/projects`} className="rounded p-1 text-3 hover:bg-app hover:text-1" title="Về danh sách project"><ArrowLeft size={15} /></Link>
          <Server size={16} className="text-dntu-600" />
          <span className="truncate text-[13.5px] font-semibold text-1">{project?.name ?? doc.title}</span>
          {dirty && <span className="h-2 w-2 rounded-full bg-amber-500" title="Chưa lưu" />}
        </div>

        <div className="flex items-center gap-1 rounded border border-app p-0.5 text-[11.5px]">
          {([
            ['logical', '2D Logic'],
            ['physical', '2D Lắp Server & Rack'],
            ['dc3d', '3D Phòng Máy'],
            ['split', 'Song song'],
          ] as [ViewportMode, string][]).map(([k, label]) => (
            <button key={k} type="button" onClick={() => setViewport(k)}
              className={cx('rounded px-2 py-1 font-medium transition-colors', viewport === k ? 'bg-dntu-600 text-white' : 'text-2 hover:text-1')}>{label}</button>
          ))}
        </div>

        <div className="flex items-center gap-1">
          <button type="button" onClick={toggleDockerSim} className={cx('btn btn-sm h-7 text-[11.5px]',
            dockerStatus === 'running' ? 'bg-emerald-600 text-white' : 'btn-outline')}>
            <Cloud size={13} /> {dockerStatus === 'running' ? 'Linux/FRR: ON' : dockerStatus === 'starting' ? 'Đang bật…' : 'Container Linux/FRR'}
          </button>
          {dockerSid && dockerStatus === 'running' && doc.links.find(l => l.cableType !== 'power-ac' && l.cableType !== 'console') && (
            <button type="button" onClick={() => {
              const firstLink = doc.links.find(l => l.cableType !== 'power-ac' && l.cableType !== 'console')!
              void downloadFile(`/api/v1/net/sim/${dockerSid}/pcap?linkId=${encodeURIComponent(firstLink.id)}`, `${firstLink.id}.pcap`)
                .then(() => toast.ok(`Đã tải ${firstLink.id}.pcap`))
                .catch(() => toast.err('Chưa có dữ liệu gói tin .pcap cho liên kết này.'))
            }} className="btn btn-outline btn-sm h-7 text-[11.5px]" title="Tải file bắt gói Wireshark (.pcap)">
              <Download size={13} /> .pcap
            </button>
          )}
          <button type="button" onClick={undo} disabled={!history.length} className="btn btn-ghost btn-sm px-1.5" title="Hoàn tác"><Undo2 size={14} /></button>
          <button type="button" onClick={redo} disabled={!future.length} className="btn btn-ghost btn-sm px-1.5" title="Làm lại"><Redo2 size={14} /></button>
          <button type="button" onClick={() => setShowTemplates(v => !v)} className="btn btn-outline btn-sm h-7 text-[11.5px]"><BookOpen size={13} /> Mẫu kiến trúc</button>
          <button type="button" onClick={() => {
            const rep = runSystemDiagnostics(doc, snapshot)
            setDiagReport(rep)
            setShowTemplates(false)
            toast.ok(`Kiểm tra hệ thống: ${rep.okCount} đạt • ${rep.warnCount} cảnh báo • ${rep.errorCount} lỗi`)
          }} className="btn btn-outline btn-sm h-7 text-[11.5px]">
            <ShieldCheck size={13} /> Kiểm tra hệ thống
          </button>
          <button type="button" onClick={() => {
            const rep = runSystemDiagnostics(doc, snapshot)
            const md = buildHandoverMarkdown(doc, snapshot, rep, project?.name)
            const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' })
            const url = URL.createObjectURL(blob)
            const a = document.createElement('a')
            a.href = url
            a.download = `${(project?.key ?? 'net').toLowerCase()}-ho-so-ha-tang.md`
            a.click()
            URL.revokeObjectURL(url)
            toast.ok('Đã xuất hồ sơ triển khai & bàn giao hạ tầng (.md)')
          }} className="btn btn-outline btn-sm h-7 text-[11.5px]" title="Xuất BOM Server, IPAM, Patch Schedule & running-config">
            <FileDown size={13} /> Xuất hồ sơ
          </button>
          <button type="button" onClick={toggleShare} className="btn btn-ghost btn-sm h-7 px-2" title="Chia sẻ link"><Share2 size={14} /></button>
          <button type="button" onClick={save} disabled={saving} className="btn btn-primary btn-sm h-7 text-[11.5px]">
            <Save size={13} /> {saving ? 'Đang lưu…' : 'Lưu'}
          </button>
        </div>
      </header>

      {conflict && (
        <div role="alert" className="flex items-center justify-between border-b border-amber-300 bg-amber-50 px-4 py-1.5 text-[12px] text-amber-900">
          <span>Phát hiện xung đột phiên bản (409): thành viên khác vừa lưu thay đổi mới. Vui lòng tải lại trang để hợp nhất.</span>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => window.location.reload()}>Tải lại</button>
        </div>
      )}

      {/* Khu làm việc chính */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        <div className="min-w-0 flex-1 overflow-hidden">
          {viewport === 'logical' && (
            <LogicalCanvas doc={doc} snapshot={snapshot} selectedId={selectedId} cableMode={cableMode}
              pendingLinkStart={pendingStart} pduPickMode={pduPickMode} deleteCableMode={deleteCableMode}
              hopProgress={hopProgress} isPlaying={simPlaying}
              onSelect={setSelectedId} onOpenInspector={setInspectId}
              onMoveDevice={(id, x, y) => commitDoc({ ...doc, devices: doc.devices.map(d => d.id === id ? { ...d, x, y } : d) })}
              onClickDeviceForTool={handleToolClick}
              onCancelTool={handleCancelTool}
              onDeleteLink={lid => commitDoc({ ...doc, links: doc.links.filter(l => l.id !== lid) })}
              onDropModel={handleDropModel}
              onInspectStep={setInspectStep} />
          )}
          {viewport === 'physical' && (
            <PhysicalWorkbench2D doc={doc} selectedId={selectedId} onSelect={setSelectedId}
              onUpdateDevice={nextDev => commitDoc({ ...doc, devices: doc.devices.map(d => d.id === nextDev.id ? (nextDev.serverBom ? syncServerHardware(nextDev, doc.links) : nextDev) : d) })} />
          )}
          {viewport === 'dc3d' && (
            <Suspense fallback={<div className="flex h-full items-center justify-center"><Spinner /></div>}>
              <DcStudio doc={doc} snapshot={snapshot} selectedId={selectedId}
                hopProgressRef={hopProgressRef} simPlaying={simPlaying} cameraPresetSignal={cameraPresetSignal}
                onSelect={setSelectedId} onOpenInspector={setInspectId}
                onToggleRackDoor={toggleRackDoor} />
            </Suspense>
          )}
          {viewport === 'split' && (
            <div className="grid h-full grid-cols-1 lg:grid-cols-2">
              <div className="min-h-0 border-r border-app">
                <LogicalCanvas doc={doc} snapshot={snapshot} selectedId={selectedId} cableMode={cableMode}
                  pendingLinkStart={pendingStart} pduPickMode={pduPickMode} deleteCableMode={deleteCableMode}
                  hopProgress={hopProgress} isPlaying={simPlaying}
                  onSelect={setSelectedId} onOpenInspector={setInspectId}
                  onMoveDevice={(id, x, y) => commitDoc({ ...doc, devices: doc.devices.map(d => d.id === id ? { ...d, x, y } : d) })}
                  onClickDeviceForTool={handleToolClick}
                  onCancelTool={handleCancelTool}
                  onDeleteLink={lid => commitDoc({ ...doc, links: doc.links.filter(l => l.id !== lid) })}
                  onDropModel={handleDropModel}
                  onInspectStep={setInspectStep} />
              </div>
              <div className="min-h-0">
                <Suspense fallback={<div className="flex h-full items-center justify-center"><Spinner /></div>}>
                  <DcStudio doc={doc} snapshot={snapshot} selectedId={selectedId}
                    hopProgressRef={hopProgressRef} simPlaying={simPlaying} cameraPresetSignal={cameraPresetSignal}
                    onSelect={setSelectedId} onOpenInspector={setInspectId}
                    onToggleRackDoor={toggleRackDoor} />
                </Suspense>
              </div>
            </div>
          )}
        </div>

        {/* Ngăn bên phải: Mẫu kiến trúc doanh nghiệp / Kiểm tra sức khỏe hệ thống / Simulation Event List */}
        {(showTemplates || diagReport || simMode === 'simulation') && (
          <aside className="flex w-[290px] shrink-0 flex-col border-l border-app bg-surface text-[12px]">
            {showTemplates && (
              <div className="flex-1 overflow-y-auto p-3">
                <div className="mb-2 flex items-center justify-between">
                  <span className="font-semibold text-1">15 Mẫu kiến trúc Doanh nghiệp</span>
                  <button type="button" onClick={() => setShowTemplates(false)} className="text-3 hover:text-1">Đóng</button>
                </div>
                <p className="mb-2 text-[11px] text-3">Nạp cấu hình chuẩn đang chạy sẵn để tùy biến theo hạ tầng thực tế.</p>
                <div className="space-y-1.5">
                  {NET_LABS.map(tpl => (
                    <button key={tpl.id} type="button" onClick={() => { clearSimEvents(); commitDoc(tpl.solve(tpl.build())); setDiagReport(null); setShowTemplates(false); toast.ok(`Đã áp dụng ${tpl.title}`) }}
                      className="w-full rounded border border-app p-2 text-left transition-colors hover:border-dntu-600 hover:bg-app">
                      <div className="font-semibold text-1">{tpl.title}</div>
                      <div className="mt-0.5 text-[11px] text-3">{tpl.category}</div>
                    </button>
                  ))}
                </div>
              </div>
            )}
            {!showTemplates && diagReport && (
              <div className={cx('overflow-y-auto p-3', simMode === 'simulation' ? 'max-h-[45%] border-b border-app' : 'flex-1')}>
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-1">Kiểm tra sức khỏe hệ thống</span>
                  <button type="button" onClick={() => setDiagReport(null)} className="text-[11px] text-3 hover:text-1">Ẩn</button>
                </div>
                <div className="mt-1.5 flex gap-1.5 text-[10.5px] font-semibold">
                  <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">{diagReport.okCount} đạt</span>
                  <span className="rounded bg-amber-100 px-1.5 py-0.5 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">{diagReport.warnCount} cảnh báo</span>
                  <span className="rounded bg-red-100 px-1.5 py-0.5 text-red-800 dark:bg-red-950/60 dark:text-red-300">{diagReport.errorCount} lỗi</span>
                </div>
                <div className="mt-2 space-y-1.5">
                  {diagReport.items.map(it => (
                    <div key={it.id} className="flex items-start gap-1.5 rounded border border-app bg-app/40 p-1.5 text-[11px]">
                      {it.status === 'ok'
                        ? <CheckCircle2 size={13} className="mt-0.5 shrink-0 text-emerald-600" />
                        : it.status === 'warn'
                          ? <AlertTriangle size={13} className="mt-0.5 shrink-0 text-amber-600" />
                          : <XCircle size={13} className="mt-0.5 shrink-0 text-red-600" />}
                      <div className="min-w-0">
                        <div className="font-medium text-1">{it.title}</div>
                        <div className="text-[10.5px] text-3">{it.detail}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {!showTemplates && simMode === 'simulation' && (
              <div className="flex min-h-0 flex-1 flex-col p-3">
                <div className="mb-2 flex items-center justify-between">
                  <span className="font-semibold text-1">Simulation Event List ({events.length})</span>
                  <select
                    className="input h-6 w-14 px-1 py-0 text-[10.5px] font-mono"
                    value={simSpeed}
                    onChange={e => setSimSpeed(Number(e.target.value))}
                    title="Tốc độ chạy gói tin"
                  >
                    <option value={0.5}>0.5x</option>
                    <option value={1}>1x</option>
                    <option value={1.5}>1.5x</option>
                    <option value={2}>2x</option>
                  </select>
                </div>

                {/* Hộp trạng thái PDU giống Cisco Packet Tracer */}
                {events.length > 0 && (() => {
                  const last = events[events.length - 1]
                  const status = simPlaying ? 'In Progress' : last.dropped ? 'Failed' : last.phase === 'delivered' ? 'Successful' : 'Ready'
                  const cls = status === 'Successful'
                    ? 'border-emerald-400 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                    : status === 'Failed'
                      ? 'border-red-400 bg-red-50 text-red-800 dark:bg-red-950/40 dark:text-red-300'
                      : 'border-amber-400 bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300'
                  return (
                    <div className={cx('mb-2 flex items-center justify-between rounded border px-2 py-1 text-[11px] font-semibold', cls)}>
                      <span>PDU: {last.protocol} ({last.srcLabel} → {last.dstLabel})</span>
                      <span>{status === 'Successful' ? 'Successful ✓' : status === 'Failed' ? 'Failed ✕' : status}</span>
                    </div>
                  )
                })()}

                <div className="flex-1 space-y-1 overflow-y-auto">
                  {events.map((ev, idx) => (
                    <button key={ev.id} type="button" onClick={() => { setSimPlaying(false); setSelectedEventIdx(idx); setHopProgress(0.5); setInspectStep(ev) }}
                      className={cx('w-full rounded border px-2 py-1 text-left text-[11px] transition-colors',
                        idx === selectedEventIdx ? 'border-dntu-600 bg-app ring-1 ring-dntu-600/30' : 'border-app hover:bg-app/60')}>
                      <div className="flex items-center justify-between font-semibold">
                        <span style={{ color: ev.color }}>{ev.phase === 'reply' ? '↩ ' : ev.phase === 'delivered' ? '✓ ' : ''}{ev.protocol}</span>
                        <span className="font-mono text-[10px] text-3">{(ev.timeMs / 1000).toFixed(1)}s</span>
                      </div>
                      <div className="truncate text-2">{ev.srcLabel} → {ev.dstLabel} ({ev.typeLabel})</div>
                    </button>
                  ))}
                </div>

                {/* Bộ điều khiển phát giống Cisco Auto Capture / Play */}
                <div className="mt-2 space-y-1.5">
                  <div className="flex gap-1">
                    <button type="button" className={cx('btn btn-sm flex-1', simPlaying ? 'bg-amber-600 text-white hover:bg-amber-700' : 'btn-primary')}
                      disabled={!events.length}
                      onClick={() => {
                        if (simPlaying) { setSimPlaying(false); return }
                        if (selectedEventIdx >= events.length - 1 || selectedEventIdx < 0) {
                          setSelectedEventIdx(0)
                          setHopProgress(0)
                        }
                        setSimPlaying(true)
                      }}>
                      {simPlaying ? <><Pause size={12} /> Tạm dừng</> : <><Play size={12} /> Tự động chạy</>}
                    </button>
                    <button type="button" className="btn btn-outline btn-sm px-2" disabled={!events.length} title="Phát lại từ đầu"
                      onClick={() => { setSelectedEventIdx(0); setHopProgress(0); setSimPlaying(true) }}>
                      <RotateCcw size={12} />
                    </button>
                  </div>
                  <div className="flex gap-1">
                    <button type="button" className="btn btn-outline btn-sm flex-1" onClick={() => { setSimPlaying(false); setSelectedEventIdx(i => Math.max(0, i - 1)); setHopProgress(0.5) }}>Back</button>
                    <button type="button" className="btn btn-outline btn-sm flex-1" onClick={() => { setSimPlaying(false); setSelectedEventIdx(i => Math.min(events.length - 1, i + 1)); setHopProgress(0.5) }}>Step</button>
                  </div>
                </div>
              </div>
            )}
          </aside>
        )}
      </div>

      {/* Thanh công cụ đáy Packet Tracer: Thiết bị + Cáp + Realtime/Simulation */}
      <footer className="border-t border-app bg-surface px-3 py-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1">
            {paletteGroups.map(g => (
              <button key={g} type="button" onClick={() => setPaletteGroup(g)}
                className={cx('rounded px-2 py-0.5 text-[11px] font-medium', paletteGroup === g ? 'bg-app text-1 ring-1 ring-[var(--tw-border)]' : 'text-3 hover:text-1')}>
                {g}
              </button>
            ))}
            <span className="mx-1 h-4 w-px bg-[var(--tw-border)]" />
            <button type="button" onClick={() => { setCableMode(c => c === 'auto' ? null : 'auto'); setPendingStart(null); setPduPickMode(false); setDeleteCableMode(false) }}
              className={cx('btn btn-sm h-6 px-2 text-[11px]', cableMode === 'auto' ? 'bg-amber-500 text-white' : 'btn-outline')}>
              <Zap size={12} /> Tự chọn cáp
            </button>
            <select className="input h-6 w-[132px] shrink-0 py-0 text-[11px]" value={cableMode && cableMode !== 'auto' ? cableMode : ''}
              onChange={e => { setCableMode((e.target.value || null) as CableType | null); setPendingStart(null); setPduPickMode(false); setDeleteCableMode(false) }}>
              <option value="">Cáp thủ công…</option>
              {CABLE_CATALOG.map(c => <option key={c.type} value={c.type}>{c.shortName}</option>)}
            </select>
            <button type="button" onClick={() => { setDeleteCableMode(v => !v); setCableMode(null); setPendingStart(null); setPduPickMode(false) }}
              className={cx('btn btn-sm h-6 px-2 text-[11px]', deleteCableMode ? 'bg-red-600 text-white' : 'btn-outline')} title="Bấm vào dây để cắt (hoặc Shift+Click)">
              <Scissors size={12} /> Cắt dây
            </button>
            <button type="button" onClick={() => { setPduPickMode(v => !v); setCableMode(null); setPendingStart(null); setDeleteCableMode(false); setPduSrcId(null) }}
              className={cx('btn btn-sm h-6 px-2 text-[11px]', pduPickMode ? 'bg-purple-600 text-white' : 'btn-outline')}>
              <Mail size={12} /> Simple PDU
            </button>
            {selectedId && (() => {
              const selDev = doc.devices.find(d => d.id === selectedId)
              const isEndDev = selDev && (selDev.category === 'pc' || selDev.category === 'laptop')
              return (
                <>
                  <button type="button" onClick={() => setInspectId(selectedId)} className="btn btn-outline btn-sm h-6 px-2 text-[11px]">
                    <Wrench size={12} /> {isEndDev ? 'Mở máy tính ảo' : 'Cấu hình / CLI'}
                  </button>
                  <button type="button" onClick={() => { commitDoc({ ...doc, devices: doc.devices.filter(d => d.id !== selectedId), links: doc.links.filter(l => l.endA.deviceId !== selectedId && l.endB.deviceId !== selectedId) }); setSelectedId(null) }}
                    className="btn btn-ghost btn-sm h-6 px-1.5 text-red-600" title="Xóa thiết bị"><Trash2 size={13} /></button>
                </>
              )
            })()}
          </div>

          <div className="flex items-center gap-1.5">
            <span className="font-mono text-[11px] text-3">t = {(doc.simClockMs / 1000).toFixed(0)}s</span>
            <button type="button" onClick={() => { commitDoc({ ...doc, simClockMs: doc.simClockMs + 30_000 }); toast.ok('Đã tua nhanh +30s (STP/OSPF hội tụ)') }}
              className="btn btn-outline btn-sm h-6 px-2 text-[11px]"><FastForward size={12} /> +30s</button>
            <button type="button" onClick={() => setSimMode(m => m === 'realtime' ? 'simulation' : 'realtime')}
              className={cx('btn btn-sm h-6 px-2.5 text-[11px]', simMode === 'simulation' ? 'bg-dntu-600 text-white' : 'btn-outline')}>
              <Layers size={12} /> {simMode === 'simulation' ? 'Simulation' : 'Realtime'}
            </button>
          </div>
        </div>

        <div className="mt-1.5 flex gap-1.5 overflow-x-auto pb-0.5" data-net-palette>
          {DEVICE_CATALOG.filter(d => d.group === paletteGroup).map(def => (
            <button
              key={def.modelId}
              type="button"
              draggable
              title={`Bấm hoặc kéo thả ${def.name} vào sơ đồ`}
              onDragStart={e => {
                e.dataTransfer.setData('application/x-dntu-net-model', def.modelId)
                e.dataTransfer.effectAllowed = 'copy'
              }}
              onClick={() => {
                const x = 140 + (doc.devices.length % 6) * 120
                const y = 140 + Math.floor(doc.devices.length / 6) * 110
                const dev = createNetDevice(def.modelId, { name: `${def.shortName}-${doc.devices.length + 1}`, x, y })
                commitDoc({ ...doc, devices: [...doc.devices, dev] })
                setSelectedId(dev.id)
              }}
              className="inline-flex shrink-0 cursor-grab items-center gap-1 rounded border border-app bg-app px-2.5 py-1 text-[11px] font-medium text-1 hover:border-dntu-600 hover:bg-surface active:cursor-grabbing"
            >
              <Plus size={11} className="text-dntu-600" /> {def.shortName}
            </button>
          ))}
        </div>
      </footer>

      <DeviceInspectorModal device={inspectedDevice} doc={doc} snapshot={snapshot} dockerSessionId={dockerSid}
        onClose={() => setInspectId(null)} onUpdateDoc={commitDoc} onExecDocker={execDocker}
        onProbeSteps={steps => {
          const nextEvents = [...eventsRef.current, ...steps].slice(-120)
          eventsRef.current = nextEvents
          setEvents(nextEvents)
          setSelectedEventIdx(Math.max(0, nextEvents.length - steps.length))
        }} />
      <PduInspectorModal step={inspectStep} deviceNames={deviceNames} onClose={() => setInspectStep(null)} />
      {/* Keep Square imported cleanly */}
      <span className="hidden"><Square size={1} /></span>
    </div>
  )
}
