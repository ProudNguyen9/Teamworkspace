// Trang chia sẻ công khai read-only của Dự án Mạng & Server (/network/shared/:token).
// Chạy hoàn toàn bằng Browser Deterministic Packet Engine không cần backend Docker.
import { useEffect, useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'
import { Server } from 'lucide-react'
import { tw } from '../../api'
import { Spinner } from '../../components/ui'
import { computeNetworkState } from './engine/netEngineCore'
import { parseNetDoc } from './model/deviceCatalog'
import type { NetDoc, PduTraceStep } from './model/netTypes'
import { LogicalCanvas } from './views2d/LogicalCanvas'
import { PduInspectorModal } from './modals/PduInspectorModal'

export function NetSharedPage() {
  const { token = '' } = useParams()
  const [name, setName] = useState('')
  const [doc, setDoc] = useState<NetDoc | null>(null)
  const [err, setErr] = useState('')
  const [inspectStep, setInspectStep] = useState<PduTraceStep | null>(null)

  useEffect(() => {
    tw.getApiV1NetSharedToken(token).then(res => {
      setName(res.projectName)
      setDoc(parseNetDoc(res.topologyJson))
    }).catch(() => setErr('Link chia sẻ không tồn tại hoặc đã bị tắt.'))
  }, [token])

  const snapshot = useMemo(() => doc ? computeNetworkState(doc) : null, [doc])
  if (err) return <div className="flex h-screen items-center justify-center p-6 text-sm text-2">{err}</div>
  if (!doc || !snapshot) return <div className="flex h-screen items-center justify-center"><Spinner size={28} /></div>

  const names = Object.fromEntries(doc.devices.map(d => [d.id, d.name]))
  return (
    <div className="flex h-screen flex-col bg-app">
      <header className="flex items-center gap-2 border-b border-app bg-surface px-4 py-2.5 text-[14px] font-semibold text-1">
        <Server size={16} className="text-dntu-600" /> {name} <span className="rounded bg-app px-2 py-0.5 text-[11px] font-normal text-3">Chế độ xem chia sẻ</span>
      </header>
      <div className="min-h-0 flex-1">
        <LogicalCanvas doc={doc} snapshot={snapshot} selectedId={null} cableMode={null} pendingLinkStart={null} readOnly
          onSelect={() => {}} onOpenInspector={() => {}} onMoveDevice={() => {}} onClickDeviceForTool={() => {}} onDeleteLink={() => {}} onInspectStep={setInspectStep} />
      </div>
      <PduInspectorModal step={inspectStep} deviceNames={names} onClose={() => setInspectStep(null)} />
    </div>
  )
}
