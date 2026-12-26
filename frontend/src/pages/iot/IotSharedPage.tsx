// Trang xem sketch+mạch IoT qua share link (read-only, không cần đăng nhập).
// Hỗ trợ chế độ nhúng iframe: ?embed=1&tab=model|circuit|code
import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { Box, Code2, Cpu, Download, ExternalLink, FileText } from 'lucide-react'
import { tw } from '../../api'
import { Spinner, cx } from '../../components/ui'
import { CircuitCanvas } from './CircuitCanvas'
import { SketchEditor } from './SketchEditor'
import { buildNets, parseCircuit, type CircuitDoc } from './iotModel'
import type { PartEnv } from './partIO'
import { useModelWorld } from './model3d/useModelWorld'
import type { SharedDocDto } from '../../api/generated'

const ModelStudio = lazy(() => import('./model3d/ModelStudio'))
const NO_SEL: string[] = []
/** Mô hình 3D chỉ xem: xoay góc nhìn, kéo xe/người để xem cảm biến đo. */
function SharedModel({ circuit }: { circuit: CircuitDoc }) {
  const [operate, setOperate] = useState(false)
  const env = useMemo<PartEnv>(() => ({ nets: buildNets(circuit), pinStates: {}, running: false }), [circuit])
  const { world } = useModelWorld({ circuit, env, operate, ready: () => false, onSensed: () => {} })
  return <Suspense fallback={<div className="flex h-full items-center justify-center"><Spinner size={22} /></div>}>
    <ModelStudio circuit={circuit} env={env} world={world} operate={operate} onOperate={v => { setOperate(v); if (!v) world.reset() }} sel={NO_SEL} onSel={() => {}} onModel={() => {}} readOnly />
  </Suspense>
}

type EmbedTab = 'model' | 'circuit' | 'code'

export function IotSharedPage() {
  const { token = '' } = useParams()
  const [searchParams] = useSearchParams()
  const isEmbed = searchParams.get('embed') === '1'
  const isBare = searchParams.get('bare') === '1'
  const requestedTab = searchParams.get('tab') as EmbedTab | null

  const [doc, setDoc] = useState<SharedDocDto | null>(null)
  const [circuit, setCircuit] = useState<CircuitDoc | null>(null)
  const [files, setFiles] = useState<Record<string, string>>({})
  const [activeFile, setActiveFile] = useState('sketch.ino')
  const [tab, setTab] = useState<'circuit' | 'model'>('circuit')
  const [embedTab, setEmbedTab] = useState<EmbedTab>('circuit')
  const [err, setErr] = useState<string | null>(null)

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      const data = e.data as { type?: string; tab?: string } | null
      if (!data || data.type !== 'tw:iot-tab') return
      if (data.tab === 'model' || data.tab === 'circuit' || data.tab === 'code') {
        setEmbedTab(data.tab)
        if (data.tab === 'model' || data.tab === 'circuit') setTab(data.tab)
      }
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [])

  useEffect(() => {
    tw.getApiV1IotSharedToken(token)
      .then(d => {
        setDoc(d)
        const parsed = parseCircuit(d.circuitJson ?? '')
        setCircuit(parsed)
        const has3d = Boolean(parsed.model?.items.length)
        if (requestedTab === 'model' && has3d) {
          setEmbedTab('model')
          setTab('model')
        } else if (requestedTab === 'code') {
          setEmbedTab('code')
        } else if (requestedTab === 'circuit') {
          setEmbedTab('circuit')
          setTab('circuit')
        } else {
          setEmbedTab(has3d ? 'model' : 'circuit')
          setTab(has3d ? 'model' : 'circuit')
        }
        let f: Record<string, string> | null = null
        try { if (d.sketchFilesJson) f = JSON.parse(d.sketchFilesJson) } catch { /* ignore */ }
        if (!f || typeof f['sketch.ino'] !== 'string') f = { 'sketch.ino': d.sketchSource ?? '' }
        setFiles(f)
      })
      .catch(e => setErr(e instanceof Error ? e.message : 'Link share không hợp lệ hoặc đã hết hạn.'))
  }, [token, requestedTab])

  const downloadSketch = () => {
    const blob = new Blob([files[activeFile] ?? ''], { type: 'text/plain' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = activeFile
    a.click()
    URL.revokeObjectURL(a.href)
  }

  if (err)
    return (
      <div className="flex h-dvh flex-col items-center justify-center gap-3 bg-app p-8 text-center">
        <div className="text-[15px] font-semibold text-1">Không mở được link chia sẻ</div>
        <div className="max-w-md text-[13px] text-3">{err}</div>
        {!isEmbed && <Link to="/" className="text-[13px] text-dntu-600 underline">Về trang chủ DNTU TeamWorkspace</Link>}
      </div>
    )
  if (!doc || !circuit)
    return <div className="flex h-dvh items-center justify-center"><Spinner size={26} /></div>

  const has3d = Boolean(circuit.model?.items.length)

  if (isEmbed) {
    const embedTabs: Array<{ id: EmbedTab; label: string; icon: typeof Cpu }> = [
      ...(has3d ? [{ id: 'model' as const, label: 'Mô hình 3D', icon: Box }] : []),
      { id: 'circuit', label: 'Sơ đồ mạch 2D', icon: Cpu },
      { id: 'code', label: 'Mã nguồn (.ino)', icon: Code2 },
    ]
    return (
      <div className="flex h-dvh flex-col overflow-hidden bg-app">
        {!isBare && (
        <div className="flex shrink-0 items-center gap-1.5 border-b border-app bg-surface px-2.5 py-1.5">
          <div role="tablist" aria-label="Chế độ xem demo IoT" className="flex items-center gap-1 overflow-x-auto">
            {embedTabs.map(item => {
              const Icon = item.icon
              const active = embedTab === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setEmbedTab(item.id)}
                  className={cx(
                    'relative inline-flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1 text-[12px] font-semibold transition-colors cursor-pointer',
                    active
                      ? 'bg-dntu-50 text-dntu-700 dark:bg-dntu-950 dark:text-dntu-300'
                      : 'text-3 hover:bg-ink-100 hover:text-1 dark:hover:bg-ink-800',
                  )}>
                  <Icon size={13} />
                  <span>{item.label}</span>
                  {active && <span className="absolute inset-x-1.5 -bottom-[7px] h-[2px] rounded-full bg-dntu-600" />}
                </button>
              )
            })}
          </div>
          <div className="ml-auto flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              className="inline-flex items-center gap-1 rounded-md border border-app px-2 py-1 text-[11.5px] font-medium text-2 hover:bg-ink-100 dark:hover:bg-ink-800 cursor-pointer"
              title={`Tải file ${activeFile}`}
              onClick={downloadSketch}>
              <Download size={12} /> <span className="hidden sm:inline">Tải sketch</span>
            </button>
            <a
              href={`/iot/shared/${encodeURIComponent(token)}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-md border border-app px-2 py-1 text-[11.5px] font-medium text-2 hover:bg-ink-100 dark:hover:bg-ink-800"
              title="Mở toàn màn hình">
              <ExternalLink size={12} /> <span className="hidden sm:inline">Toàn màn hình</span>
            </a>
          </div>
        </div>
        )}

        <div className="min-h-0 flex-1">
          {embedTab === 'model' && has3d ? (
            <SharedModel circuit={circuit} />
          ) : embedTab === 'circuit' ? (
            <CircuitCanvas doc={circuit} pinStates={{}} running={false}
              onChange={() => {}} onInjectPin={() => {}} onKeypad={() => {}} readOnly />
          ) : (
            <div className="flex h-full min-h-0 flex-col">
              <div className="flex shrink-0 items-center gap-0.5 overflow-x-auto border-b border-app bg-app px-1.5 py-1">
                <FileText size={12} className="mx-1 text-3" />
                {Object.keys(files).map(name => (
                  <button key={name}
                    type="button"
                    className={cx('rounded-md border px-2 py-1 font-mono text-[11px] cursor-pointer',
                      name === activeFile ? 'border-dntu-300 bg-dntu-50 text-dntu-700 dark:border-dntu-800 dark:bg-dntu-950 dark:text-dntu-300' : 'border-transparent text-3 hover:bg-ink-100 dark:hover:bg-ink-800')}
                    onClick={() => setActiveFile(name)}>
                    {name}
                  </button>
                ))}
              </div>
              <div className="min-h-0 flex-1">
                <SketchEditor key={activeFile} value={files[activeFile] ?? ''} onChange={() => {}} readOnly fileName={activeFile} />
              </div>
            </div>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-app">
      <div className="flex items-center gap-3 border-b border-app px-4 py-2.5">
        <span className="flex items-center gap-2 text-[14px] font-semibold text-1">
          <Cpu size={16} className="text-dntu-600" /> {doc.projectName}
        </span>
        <span className="rounded-md border border-dntu-200 bg-dntu-50 px-1.5 py-0.5 text-[11px] font-medium text-dntu-700 dark:border-dntu-800 dark:bg-dntu-950 dark:text-dntu-300">
          IoT Lab · chỉ xem
        </span>
        <button
          className="ml-auto flex items-center gap-1.5 rounded-md border border-app px-2.5 py-1 text-[12px] font-medium text-2 hover:bg-ink-100 dark:hover:bg-ink-800"
          title={`Tải file ${activeFile} về máy`}
          onClick={downloadSketch}>
          <Download size={13} /> Tải sketch
        </button>
        <span className="text-[11.5px] text-3">Chia sẻ từ DNTU TeamWorkspace</span>
      </div>

      <div className="flex min-h-0 flex-1">
        {/* sketch — tab file + editor read-only */}
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex shrink-0 items-center gap-0.5 overflow-x-auto border-b border-app bg-app px-1.5 py-1">
            <FileText size={12} className="mx-1 text-3" />
            {Object.keys(files).map(name => (
              <button key={name}
                className={cx('rounded-md border px-2 py-1 font-mono text-[11px]',
                  name === activeFile ? 'border-dntu-300 bg-dntu-50 text-dntu-700 dark:border-dntu-800 dark:bg-dntu-950 dark:text-dntu-300' : 'border-transparent text-3 hover:bg-ink-100 dark:hover:bg-ink-800')}
                onClick={() => setActiveFile(name)}>
                {name}
              </button>
            ))}
          </div>
          <div className="flex-1 min-h-0">
            <SketchEditor key={activeFile} value={files[activeFile] ?? ''} onChange={() => {}} readOnly fileName={activeFile} />
          </div>
        </div>

        {/* mạch read-only */}
        <div className="flex w-[46%] min-w-0 flex-col border-l border-app">
          {has3d && <div role="tablist" className="flex shrink-0 gap-1 border-b border-app px-2 py-1">
            {([['circuit', 'Mạch'], ['model', 'Mô hình 3D']] as const).map(([k, n]) => <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
              className={cx('rounded px-2 py-1 text-[12px] font-medium', tab === k ? 'bg-ink-100 text-1 dark:bg-ink-800' : 'text-3 hover:text-1')}>{n}</button>)}
          </div>}
          <div className="min-h-0 flex-1">{tab === 'model' ? <SharedModel circuit={circuit} /> : <CircuitCanvas doc={circuit} pinStates={{}} running={false}
            onChange={() => {}} onInjectPin={() => {}} onKeypad={() => {}} readOnly />}</div>
        </div>
      </div>
    </div>
  )
}
