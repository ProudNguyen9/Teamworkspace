import { CheckCircle2, ChevronDown, ChevronUp, Loader2, ShieldAlert, XCircle } from 'lucide-react'
import { useState } from 'react'
import type { AgentStep, AiToolTraceEntry } from './assistant.types'

export function AiLiveAgentStepsCard({
  steps,
  stepInfo,
  statusLabel,
}: {
  steps: AgentStep[]
  stepInfo?: { step: number; max: number } | null
  statusLabel?: string | null
}) {
  if (steps.length === 0) return null
  const currentStep = stepInfo?.step ?? steps[steps.length - 1]?.step ?? steps.length
  const maxSteps = stepInfo?.max ?? 12

  return (
    <div
      data-ai-agent-live-steps="true"
      data-agent-steps=""
      className="rounded-xl border border-rose-200/80 bg-rose-50/70 p-2.5 text-[11.5px] dark:border-rose-500/30 dark:bg-rose-950/20"
    >
      <div className="mb-1.5 flex items-center justify-between gap-2 font-semibold text-[#AB1F24] dark:text-rose-300">
        <span title={`Giới hạn an toàn tối đa ${maxSteps} bước`}>
          Đang tự thao tác · Bước {currentStep}
        </span>
        <span className="truncate text-[10.5px] font-medium text-[#8A93A5] dark:text-slate-400">
          {statusLabel || steps[steps.length - 1]?.label || ''}
        </span>
      </div>
      <ul className="space-y-1">
        {steps.slice(-6).map(item => (
          <li
            key={item.id}
            data-step-status={item.status}
            className="flex items-start gap-1.5 text-[#181C23]/90 dark:text-slate-200"
          >
            {item.status === 'running' ? (
              <Loader2 className="mt-0.5 h-3.5 w-3.5 shrink-0 animate-spin text-[#AB1F24]" />
            ) : item.status === 'done' ? (
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
            ) : item.status === 'blocked' ? (
              <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
            ) : (
              <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600" />
            )}
            <span className="min-w-0 flex-1 break-words leading-snug">
              <strong className="font-semibold">{item.toolName}</strong>: {item.detail || item.label}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function AiSavedToolTraceAccordion({ trace }: { trace?: AiToolTraceEntry[] | null }) {
  const [expanded, setExpanded] = useState(false)
  if (!trace || trace.length === 0) return null

  return (
    <div className="mt-1.5 rounded-lg border border-[#ECEEF2] bg-[#F1F3F5]/60 px-2.5 py-1 text-[11px] dark:border-slate-700/80 dark:bg-slate-800/40">
      <button
        type="button"
        onClick={() => setExpanded(prev => !prev)}
        className="flex w-full items-center justify-between gap-2 text-left font-medium text-[#5D6779] transition hover:text-[#181C23] dark:text-slate-300 dark:hover:text-white"
      >
        <span className="truncate">Đã thực hiện {trace.length} bước</span>
        {expanded ? <ChevronUp className="h-3.5 w-3.5 shrink-0" /> : <ChevronDown className="h-3.5 w-3.5 shrink-0" />}
      </button>
      {expanded ? (
        <ul className="mt-1.5 space-y-1 border-t border-[#ECEEF2] pt-1.5 dark:border-slate-700/70">
          {trace.map((item, idx) => (
            <li key={`${item.toolName}-${idx}`} className="flex items-start gap-1.5 text-[#5D6779] dark:text-slate-300">
              {item.success ? (
                <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-emerald-600" />
              ) : (
                <ShieldAlert className="mt-0.5 h-3 w-3 shrink-0 text-amber-600" />
              )}
              <span className="min-w-0 flex-1 leading-snug">
                <strong>#{item.step}</strong> {item.toolName}: {item.summary || (item.success ? 'Hoàn tất' : 'Bị từ chối/Lỗi')}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}
