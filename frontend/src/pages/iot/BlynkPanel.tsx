import { useEffect, useEffectEvent, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Copy, Plug, Plus, RefreshCw, Unplug, X } from 'lucide-react'
import { tw } from '../../api'
import { FeedbackArt } from '../../components/FeedbackArt'
import { cx, Spinner, toast } from '../../components/ui'
import type { BlynkFrame, IotSimClient } from '../../lib/iotSim'
import { blynkMapping, blynkSignals } from './blynkSignals'
import type { BlynkLink, CircuitDoc } from './iotModel'
import type { UnoRunner } from './unoRunner'

interface Props {
  visible: boolean
  slug: string
  projectId: string
  sessionId: string | null
  sim: IotSimClient
  avr: UnoRunner | null
  circuit: CircuitDoc
  pins: Record<number, number>
  onChange: (doc: CircuitDoc) => void
  onLinked: (linked: boolean) => void
}

const groups = [
  ['input', 'Blynk → Chân vào (0/1)'],
  ['sensor', 'Cảm biến → Blynk'],
  ['gpio', 'Mức GPIO → Blynk'],
] as const

export function BlynkPanel({ visible, slug, projectId, sessionId, sim, avr, circuit, pins, onChange, onLinked }: Props) {
  const config = useQuery({
    queryKey: ['iot-blynk', slug, projectId],
    queryFn: () => tw.getApiV1WorkspacesSlugProjectsPidIotBlynk(slug, projectId),
    enabled: visible,
    retry: false,
  })
  const [run, setRun] = useState<{ sid: string; links: BlynkLink[]; inputs: Record<number, number> } | null>(null)
  const [frame, setFrame] = useState<BlynkFrame | null>(null)
  const [error, setError] = useState('')
  const [showCommand, setShowCommand] = useState(false)
  const links = useMemo(() => Array.isArray(circuit.blynk)
    ? circuit.blynk.filter(link => link && typeof link.signal === 'string' && typeof link.pin === 'number')
    : [], [circuit.blynk])
  const signals = useMemo(() => blynkSignals(circuit.parts), [circuit.parts])
  const { inputs, readings, issue } = blynkMapping(links, signals, pins)
  const sample = useEffectEvent(() => readings)
  const ready = !!config.data?.configured && !config.isError && !!sessionId && !issue &&
    (Object.keys(inputs).length > 0 || Object.keys(readings).length > 0)
  const active = !!run && ready && sessionId === run.sid && run.links === links
  if (run && !active) setRun(null)

  // Đổi tab terminal không ngắt mạch. Đổi phiên, sửa ánh xạ hoặc rời lab thì phải kết nối lại.
  useEffect(() => {
    if (!active || !run) return
    const stop = sim.watchBlynk(run.sid, projectId, run.inputs, sample, next => {
      if (avr) for (const [pin, gpio] of Object.entries(run.inputs)) avr.setPin(gpio, next.values[+pin])
      setFrame(next)
      onLinked(true)
    }, message => { setError(message ?? ''); setRun(null) })
    return () => {
      stop?.()
      if (avr) for (const gpio of Object.values(run.inputs)) avr.setPin(gpio, null)
      onLinked(false)
    }
  }, [active, run, sim, projectId, avr, onLinked])

  if (!visible) return null
  const key = `Blynk:Projects:${projectId}:AuthToken`
  const command = `@{ '${key}' = [Net.NetworkCredential]::new('', (Read-Host 'Blynk Auth Token' -AsSecureString)).Password } | ConvertTo-Json -Compress | dotnet user-secrets set --project backend/src/TeamWorkspace.Api`
  async function copyCommand() {
    try {
      await navigator.clipboard.writeText(command)
      toast.ok('Đã sao chép lệnh. Chạy trong PowerShell tại thư mục gốc dự án.')
    } catch { setShowCommand(true) }
  }
  function change(next: BlynkLink[]) {
    setError('')
    onChange({ ...circuit, blynk: next })
  }
  function add() {
    let pin = 0
    while (links.some(l => l.pin === pin)) pin++
    change([...links, { pin, signal: '' }])
  }
  function update(index: number, values: Partial<BlynkLink>) {
    change(links.map((link, i) => i === index ? { ...link, ...values } : link))
  }
  const refresh = (
    <button type="button" className="btn btn-outline btn-sm" disabled={config.isFetching} onClick={() => void config.refetch()}>
      <RefreshCw size={12} className={cx(config.isFetching && 'animate-spin')} /> Kiểm tra lại
    </button>
  )

  return (
    <section aria-label="Kết nối Blynk" className="grid min-h-0 flex-1 overflow-y-auto text-[12px] text-2 max-md:auto-rows-min md:grid-cols-[minmax(260px,1fr)_minmax(0,1.5fr)]">
      <div className="min-w-0 space-y-2 border-b border-app bg-app px-3 py-2.5 md:border-r md:border-b-0">
        {config.isPending ? (
          <div role="status" className="space-y-2">
            <span className="sr-only">Đang kiểm tra cấu hình Blynk…</span>
            <div className="h-4 w-2/5 animate-pulse rounded bg-ink-200 dark:bg-ink-700" />
            <div className="h-8 animate-pulse rounded bg-ink-100 dark:bg-ink-800" />
          </div>
        ) : config.isError ? (
          <>
            <div role="alert" className="flex items-center gap-2 text-dntu-600 dark:text-dntu-300">
              <FeedbackArt kind="error" size={32} />
              {config.error.message || 'Không kiểm tra được cấu hình Blynk.'}
            </div>
            {refresh}
          </>
        ) : !config.data.configured ? (
          <>
            <div className="flex items-center gap-2">
              <FeedbackArt kind="notifications" size={32} />
              <div><b className="text-1">Chưa có Auth Token</b>
                <p>Lấy token tại <a className="font-medium underline" href="https://blynk.cloud/" target="_blank" rel="noreferrer">Blynk Console</a> → Device Info.</p>
              </div>
            </div>
            <p>Chạy lệnh ở thư mục gốc dự án để lưu vào .NET User Secrets. Nhập token khi được hỏi, không dán vào sketch.</p>
            <div className="flex flex-wrap gap-1.5">
              <button className="btn btn-primary btn-sm" onClick={copyCommand}><Copy size={12} /> Sao chép lệnh PowerShell</button>
              {refresh}
            </div>
            <code className="block select-all break-all text-[11px] text-3">{showCommand ? command : key}</code>
          </>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div role="status" className="flex items-center gap-2 font-semibold text-1">
                {active && !frame ? <Spinner size={12} /> : <span className={cx('h-2 w-2 rounded-full', active ? 'bg-emerald-500' : 'bg-ink-400')} />}
                {active ? (frame ? 'Đang đồng bộ' : 'Đang kết nối…') : 'Đã cấu hình'}
                <span className="font-mono text-[11px] font-normal text-3">{active && frame ? frame.server : config.data.server}</span>
              </div>
              {active ? (
                <button className="btn btn-outline btn-sm" onClick={() => setRun(null)}><Unplug size={13} /> Ngắt Blynk</button>
              ) : (
                <button className="btn btn-primary btn-sm" disabled={!ready} onClick={() => {
                  if (!sessionId || !ready) return
                  setError(''); setFrame(null); setRun({ sid: sessionId, links, inputs })
                }}><Plug size={13} /> Kết nối Blynk</button>
              )}
            </div>
            {error && <p role="alert" className="text-dntu-600 dark:text-dntu-300">{error}</p>}
            {!sessionId ? <p>Chọn chế độ Sim và chạy mạch (F5) trước khi kết nối.</p>
              : !ready && !issue && links.length > 0 ? <p>Đang chờ tín hiệu từ chân GPIO đã chọn.</p>
              : <p>Đọc công tắc khoảng mỗi giây. Chỉ gửi số đo khi thay đổi.</p>}
            <p className="text-3">Dùng Switch 0/1 cho chân <code>INPUT</code>. Sketch đọc chân này để điều khiển LED, relay…</p>
          </>
        )}
      </div>
      <div className="min-w-0 px-3 py-2">
        <div className="mb-1 flex flex-wrap items-center gap-2">
          <h3 className="font-semibold text-1">Virtual Pin</h3>
          <span className="text-[11px] text-3">{active ? 'Ngắt Blynk để sửa chân' : 'Lưu cùng mạch · Ctrl+S'}</span>
          <button className="btn btn-outline btn-sm ml-auto" onClick={add} disabled={active || links.length >= 16 || !signals.length}>
            <Plus size={12} /> Thêm chân
          </button>
        </div>
        {links.length === 0 && (
          <div className="flex items-center gap-2 py-2">
            <FeedbackArt kind="empty" size={38} />
            <p>{signals.length ? 'Gán chân cho công tắc hoặc cảm biến.' : 'Thêm board vào mạch để chọn tín hiệu.'} Thử “Lab 19 · Blynk: LED + DHT22” trong Bài lab mẫu.</p>
          </div>
        )}
        {links.map((link, i) => {
          const value = active ? frame?.values[link.pin] : readings[link.pin]
          return (
            <div key={i} className="flex items-center gap-2 border-t border-app py-1">
              <label className="flex w-[70px] shrink-0 items-center gap-1 font-mono font-semibold text-1">
                V<input aria-label={`Virtual Pin ${i + 1}`} className="input min-w-0 px-1! py-0.5!" type="number" min="0" max="255"
                  disabled={active} value={link.pin < 0 ? '' : link.pin} onChange={e => update(i, { pin: e.target.value ? Number(e.target.value) : -1 })} />
              </label>
              <select aria-label={`Tín hiệu V${link.pin}`} className="input min-w-0 flex-1 py-0.5! text-[12px]!" value={link.signal}
                disabled={active} onChange={e => update(i, { signal: e.target.value })}>
                <option value="" disabled>Chọn tín hiệu…</option>
                {link.signal && !signals.some(s => s.id === link.signal) && <option value={link.signal} disabled>Không còn tín hiệu</option>}
                {groups.map(([kind, label]) => (
                  <optgroup key={kind} label={label}>
                    {signals.filter(s => s.kind === kind).map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
                  </optgroup>
                ))}
              </select>
              <output aria-label={`Giá trị V${link.pin}`} className="min-w-10 text-right font-mono tabular-nums text-1">{value ?? '—'}</output>
              <button type="button" title={`Xóa V${link.pin}`} aria-label={`Xóa V${link.pin}`} disabled={active}
                className="p-1 text-3 hover:text-dntu-600 disabled:opacity-30" onClick={() => change(links.filter((_, j) => j !== i))}><X size={13} /></button>
            </div>
          )
        })}
        {issue && <p role="alert" className="pt-1 text-dntu-600 dark:text-dntu-300">{issue}</p>}
      </div>
    </section>
  )
}
