// Trang xem sketch+mạch IoT qua share link (read-only, không cần đăng nhập).
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Cpu, Download, FileText } from 'lucide-react'
import { tw } from '../../api'
import { Spinner, cx } from '../../components/ui'
import { CircuitCanvas } from './CircuitCanvas'
import { SketchEditor } from './SketchEditor'
import { parseCircuit, type CircuitDoc } from './iotModel'
import type { SharedDocDto } from '../../api/generated'

export function IotSharedPage() {
  const { token = '' } = useParams()
  const [doc, setDoc] = useState<SharedDocDto | null>(null)
  const [circuit, setCircuit] = useState<CircuitDoc | null>(null)
  const [files, setFiles] = useState<Record<string, string>>({})
  const [activeFile, setActiveFile] = useState('sketch.ino')
  const [err, setErr] = useState<string | null>(null)

  useEffect(() => {
    tw.getApiV1IotSharedToken(token)
      .then(d => {
        setDoc(d)
        setCircuit(parseCircuit(d.circuitJson ?? ''))
        let f: Record<string, string> | null = null
        try { if (d.sketchFilesJson) f = JSON.parse(d.sketchFilesJson) } catch { /* ignore */ }
        if (!f || typeof f['sketch.ino'] !== 'string') f = { 'sketch.ino': d.sketchSource ?? '' }
        setFiles(f)
      })
      .catch(e => setErr(e instanceof Error ? e.message : 'Link share không hợp lệ hoặc đã hết hạn.'))
  }, [token])

  if (err)
    return (
      <div className="flex h-dvh flex-col items-center justify-center gap-3 bg-app p-8 text-center">
        <div className="text-[15px] font-semibold text-1">Không mở được link chia sẻ</div>
        <div className="max-w-md text-[13px] text-3">{err}</div>
        <Link to="/" className="text-[13px] text-dntu-600 underline">Về trang chủ DNTU TeamWorkspace</Link>
      </div>
    )
  if (!doc || !circuit)
    return <div className="flex h-dvh items-center justify-center"><Spinner size={26} /></div>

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
          onClick={() => {
            const blob = new Blob([files[activeFile] ?? ''], { type: 'text/plain' })
            const a = document.createElement('a')
            a.href = URL.createObjectURL(blob)
            a.download = activeFile
            a.click()
            URL.revokeObjectURL(a.href)
          }}>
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
        <div className="w-[46%] min-w-0 border-l border-app">
          <CircuitCanvas doc={circuit} pinStates={{}} running={false}
            onChange={() => {}} onInjectPin={() => {}} onKeypad={() => {}} readOnly />
        </div>
      </div>
    </div>
  )
}
