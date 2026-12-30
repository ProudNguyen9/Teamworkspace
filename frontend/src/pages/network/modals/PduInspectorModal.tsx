// Hộp thoại PDU Information (7 tầng OSI Inbound / Outbound) giống Cisco Packet Tracer Simulation Mode.
import { AlertCircle, ArrowRight, CheckCircle2, Layers, X } from 'lucide-react'
import { cx } from '../../../components/ui'
import type { PduTraceStep } from '../model/netTypes'

export function PduInspectorModal({ step, deviceNames, onClose }: {
  step: PduTraceStep | null
  deviceNames: Record<string, string>
  onClose: () => void
}) {
  if (!step) return null
  const atName = deviceNames[step.atDeviceId] ?? step.atDeviceId
  const nextName = step.nextDeviceId ? (deviceNames[step.nextDeviceId] ?? step.nextDeviceId) : 'Đích'

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[1px]" onClick={onClose}>
      <div className="flex max-h-[85vh] w-full max-w-[780px] flex-col overflow-hidden rounded-lg border border-app bg-surface shadow-2xl" onClick={e => e.stopPropagation()}>
        <header className="flex items-center justify-between border-b border-app px-4 py-3">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded text-white" style={{ backgroundColor: step.color }}>
              <Layers size={15} />
            </span>
            <div>
              <h3 className="text-[14px] font-semibold text-1">
                PDU Information — {step.protocol} ({step.typeLabel})
              </h3>
              <p className="text-[12px] text-3">
                Tại <strong className="text-1">{atName}</strong> <ArrowRight size={11} className="inline" /> <strong className="text-1">{nextName}</strong> • t = {(step.timeMs / 1000).toFixed(2)}s
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="rounded p-1 text-3 hover:bg-app hover:text-1" aria-label="Đóng">
            <X size={16} />
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          <div className={cx('mb-3 flex items-start gap-2 rounded-md border px-3 py-2 text-[12.5px]',
            step.dropped ? 'border-red-300 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200'
              : 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200')}>
            {step.dropped ? <AlertCircle size={15} className="mt-0.5 shrink-0" /> : <CheckCircle2 size={15} className="mt-0.5 shrink-0" />}
            <div>
              <div className="font-semibold">{step.dropped ? `Gói tin bị hủy: ${step.dropReason}` : 'Thiết bị chấp nhận & xử lý gói tin thành công'}</div>
              <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[12px]">
                {step.decisionNotes.map((n, i) => <li key={i}>{n}</li>)}
              </ul>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="rounded-md border border-app">
              <div className="border-b border-app bg-app px-3 py-1.5 text-[12px] font-semibold text-1">In Layers (Chiều nhận vào)</div>
              <div className="divide-y divide-[var(--tw-border)]">
                {step.inLayers.length === 0 ? (
                  <p className="p-3 text-[12px] text-3">Thiết bị là nơi khởi tạo gói tin (không có header vào).</p>
                ) : step.inLayers.slice().reverse().map(l => (
                  <div key={l.layer} className="p-2.5 text-[12px]">
                    <div className="flex items-center justify-between font-semibold text-1">
                      <span>Layer {l.layer}: {l.name}</span>
                    </div>
                    <p className="mt-0.5 text-2">{l.summary}</p>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {Object.entries(l.fields).map(([k, v]) => (
                        <span key={k} className="rounded border border-app bg-app px-1.5 py-0.5 font-mono text-[10.5px] text-2">{k}={String(v)}</span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-md border border-app">
              <div className="border-b border-app bg-app px-3 py-1.5 text-[12px] font-semibold text-1">Out Layers (Chiều gửi ra)</div>
              <div className="divide-y divide-[var(--tw-border)]">
                {step.outLayers.length === 0 ? (
                  <p className="p-3 text-[12px] text-3">Không có gói tin gửi ra (đã hủy hoặc dừng ở đích).</p>
                ) : step.outLayers.slice().reverse().map(l => (
                  <div key={l.layer} className="p-2.5 text-[12px]">
                    <div className="font-semibold text-1">Layer {l.layer}: {l.name}</div>
                    <p className="mt-0.5 text-2">{l.summary}</p>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {Object.entries(l.fields).map(([k, v]) => (
                        <span key={k} className="rounded border border-app bg-app px-1.5 py-0.5 font-mono text-[10.5px] text-2">{k}={String(v)}</span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
