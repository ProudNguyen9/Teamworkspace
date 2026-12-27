import {
  ArrowRight,
  Award,
  Bell,
  Check,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  FolderKanban,
  Mic,
  ShieldAlert,
  Sparkles,
  Users,
  X,
} from 'lucide-react'
import { useState } from 'react'
import { cx, toast } from '../../components/ui'
import { resolveAppLink } from '../../lib/nav'
import { assistantApi } from './assistant.api'
import { getWorkspaceSlugFromPath } from './assistant-helpers'
import type { AiInteractiveCard } from './assistant.types'

interface AiInteractiveCardsProps {
  cards?: AiInteractiveCard[]
  onQuickReply?: (prompt: string) => void
  pendingStatusMap?: Record<string, string>
  onActionResolved?: () => void
}

const CARD_SHELL =
  'overflow-hidden rounded-xl border border-[#e4e7ec] bg-white p-3 shadow-[0_1px_3px_rgba(15,23,42,0.04)] dark:border-slate-700/80 dark:bg-[#111827]'

export function AiInteractiveCards({
  cards,
  onQuickReply,
  pendingStatusMap,
  onActionResolved,
}: AiInteractiveCardsProps) {
  if (!cards?.length) return null

  return (
    <div className="mt-2.5 space-y-2">
      {cards.map((card, index) => (
        <SingleInteractiveCard
          key={`${card.cardType}-${index}`}
          card={card}
          onQuickReply={onQuickReply}
          pendingStatusMap={pendingStatusMap}
          onActionResolved={onActionResolved}
        />
      ))}
    </div>
  )
}

function SingleInteractiveCard({
  card,
  onQuickReply,
  pendingStatusMap,
  onActionResolved,
}: {
  card: AiInteractiveCard
  onQuickReply?: (prompt: string) => void
  pendingStatusMap?: Record<string, string>
  onActionResolved?: () => void
}) {
  const [localActionStatus, setLocalActionStatus] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const slug = getWorkspaceSlugFromPath()
  const dataRec = (card.data && typeof card.data === 'object' ? card.data : {}) as Record<string, unknown>

  if (card.cardType === 'ACTION_CONFIRM') {
    const pendingId = String(dataRec.id ?? dataRec.Id ?? '')
    const riskLevel = String(dataRec.riskLevel ?? dataRec.RiskLevel ?? 'MEDIUM')
    const liveStatus =
      (pendingId && pendingStatusMap?.[pendingId]) || String(dataRec.status ?? dataRec.Status ?? 'PENDING')
    const actionStatus = localActionStatus ?? liveStatus

    const handleConfirm = async () => {
      if (!pendingId || busy) return
      setBusy(true)
      try {
        const res = await assistantApi.confirmAction(pendingId)
        setLocalActionStatus(res.status || 'CONFIRMED')
        toast.ok(res.message || 'Đã xác nhận và thực thi.')
        onActionResolved?.()
      } catch {
        toast.err('Không thể thực thi thao tác. Vui lòng thử lại.')
      } finally {
        setBusy(false)
      }
    }

    const handleCancel = async () => {
      if (!pendingId || busy) return
      setBusy(true)
      try {
        await assistantApi.cancelAction(pendingId)
        setLocalActionStatus('CANCELLED')
        onActionResolved?.()
      } finally {
        setBusy(false)
      }
    }

    const diff = dataRec.diffPreview ?? dataRec.DiffPreview
    const entries =
      diff && typeof diff === 'object' && !Array.isArray(diff)
        ? Object.entries(diff as Record<string, unknown>).slice(0, 6)
        : []

    return (
      <div className={cx(CARD_SHELL, 'border-l-[3px] border-l-amber-500')}>
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold text-[#181C23] dark:text-white">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-amber-500/12 text-amber-600 dark:text-amber-400">
              <ShieldAlert className="h-3.5 w-3.5" />
            </span>
            <span>{card.title}</span>
          </div>
          <span className="shrink-0 rounded-md border border-[#e4e7ec] bg-[#F1F3F5] px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#5D6779] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
            {riskLevel}
          </span>
        </div>

        {card.subtitle ? (
          <p className="mt-1.5 text-[12px] leading-relaxed text-[#5D6779] dark:text-slate-300">
            {card.subtitle}
          </p>
        ) : null}

        {entries.length > 0 ? (
          <div className="mt-2 space-y-1 rounded-xl border border-amber-200/70 bg-amber-50/40 px-2.5 py-2 text-[11px] dark:border-amber-500/20 dark:bg-amber-950/20">
            {entries.map(([key, val]) => (
              <div key={key} className="flex items-start justify-between gap-2">
                <span className="font-semibold text-zinc-600 dark:text-slate-400">{key}</span>
                <span className="max-w-[65%] break-words text-right text-zinc-900 dark:text-slate-100">
                  {typeof val === 'object' && val !== null ? JSON.stringify(val) : String(val ?? '—')}
                </span>
              </div>
            ))}
          </div>
        ) : null}

        {actionStatus === 'PENDING' ? (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleConfirm()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#AB1F24] px-3 py-1.5 text-[11.5px] font-semibold text-white transition hover:bg-[#8E191E] disabled:opacity-50"
            >
              <Check className="h-3.5 w-3.5" />
              {busy ? 'Đang thực hiện...' : 'Xác nhận thực hiện'}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleCancel()}
              className="inline-flex items-center gap-1 rounded-lg border border-[#e4e7ec] bg-white px-3 py-1.5 text-[11.5px] font-medium text-[#5D6779] transition hover:bg-[#F1F3F5] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
            >
              <X className="h-3.5 w-3.5" />
              Hủy
            </button>
          </div>
        ) : (
          <p className="mt-2.5 inline-flex items-center gap-1.5 rounded-md bg-emerald-500/10 px-2 py-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="h-3.5 w-3.5" />
            {actionStatus === 'CONFIRMED' ? 'Đã xác nhận và thực thi xong' : `Trạng thái: ${actionStatus}`}
          </p>
        )}
      </div>
    )
  }

  if (card.cardType === 'SKILL_MATCH') {
    const match = dataRec.match as
      | { matchPercent?: number; matched?: { skillName: string }[]; missing?: { skillName: string }[] }
      | undefined
    const peers = (dataRec.suggestedPeers as { displayName: string; missingSkill: string }[]) ?? []
    const pct = match?.matchPercent ?? 0

    return (
      <div className={CARD_SHELL}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold text-[#181C23] dark:text-white">
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#AB1F24] dark:text-rose-400" />
            <span>{card.title}</span>
          </div>
          <span className="rounded-md bg-emerald-500/12 px-2 py-0.5 text-[11px] font-bold tabular-nums text-emerald-700 dark:text-emerald-300">
            {pct}%
          </span>
        </div>

        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#F1F3F5] dark:bg-slate-800">
          <div
            className="h-full rounded-full bg-[#AB1F24] transition-all duration-500 dark:bg-rose-500"
            style={{ width: `${Math.min(100, pct)}%` }}
          />
        </div>

        {match?.matched?.length ? (
          <div className="mt-2.5 flex flex-wrap gap-1">
            {match.matched.map((s, i) => (
              <span
                key={i}
                className="rounded-md border border-emerald-500/20 bg-emerald-500/10 px-2 py-0.5 text-[10.5px] font-medium text-emerald-700 dark:text-emerald-300"
              >
                ✓ {s.skillName}
              </span>
            ))}
          </div>
        ) : null}

        {match?.missing?.length ? (
          <div className="mt-1.5 flex flex-wrap gap-1">
            {match.missing.map((s, i) => (
              <span
                key={i}
                className="rounded-md border border-amber-500/25 bg-amber-500/10 px-2 py-0.5 text-[10.5px] font-medium text-amber-800 dark:text-amber-300"
              >
                + Thiếu: {s.skillName}
              </span>
            ))}
          </div>
        ) : null}

        {peers.length > 0 ? (
          <div className="mt-2.5 border-t border-[#ECEEF2] pt-2 dark:border-slate-800">
            <p className="mb-1 flex items-center gap-1 text-[10.5px] font-semibold text-[#8A93A5] dark:text-slate-400">
              <Users className="h-3 w-3" /> Đồng đội gợi ý bù kỹ năng:
            </p>
            <div className="space-y-1">
              {peers.slice(0, 3).map((peer, idx) => (
                <div key={idx} className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="truncate font-semibold text-[#181C23] dark:text-slate-200">{peer.displayName}</span>
                  <span className="shrink-0 text-[#8A93A5] dark:text-slate-400">{peer.missingSkill}</span>
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    )
  }

  if (card.cardType === 'PROJECT_LIST') {
    const projects =
      (dataRec.projects as {
        id: string
        title: string
        companyName: string
        detailUrl: string
        difficulty: string
      }[]) ?? []

    return (
      <div className={CARD_SHELL}>
        <p className="mb-2 text-[12px] font-bold text-[#181C23] dark:text-slate-100">{card.title}</p>
        <div className="space-y-1.5">
          {projects.slice(0, 5).map(p => {
            const link = resolveAppLink(p.detailUrl || '/projects', slug)
            return (
              <a
                key={p.id}
                href={link.href}
                {...(link.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                className="flex items-center justify-between gap-2 rounded-lg border border-[#ECEEF2] bg-[#F1F3F5]/50 px-2.5 py-2 text-left transition hover:border-rose-400 hover:bg-[#F1F3F5] dark:border-slate-800 dark:bg-slate-800/60 dark:hover:border-rose-500/40"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12px] font-semibold text-[#181C23] dark:text-white">{p.title}</p>
                  <p className="truncate text-[10.5px] text-[#8A93A5] dark:text-slate-400">
                    {p.companyName} · {p.difficulty}
                  </p>
                </div>
                <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[#AB1F24] dark:text-rose-400" />
              </a>
            )
          })}
        </div>
      </div>
    )
  }

  if (card.cardType === 'MOCK_INTERVIEW') {
    return (
      <div className={cx(CARD_SHELL, 'border-l-[3px] border-l-sky-600')}>
        <div className="flex items-center gap-2 text-xs font-bold text-[#181C23] dark:text-white">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-sky-500/12 text-sky-600 dark:text-sky-400">
            <Mic className="h-3.5 w-3.5" />
          </span>
          <span>{card.title}</span>
        </div>
        {card.subtitle ? (
          <p className="mt-1 text-[11.5px] text-[#5D6779] dark:text-slate-300">{card.subtitle}</p>
        ) : null}
        {onQuickReply ? (
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => onQuickReply('Hãy bắt đầu hỏi tôi câu phỏng vấn chuyên môn đầu tiên cho đề tài này!')}
              className="rounded-lg bg-[#AB1F24] px-2.5 py-1.5 text-[11px] font-semibold text-white transition hover:bg-[#8E191E]"
            >
              Bắt đầu phỏng vấn thử
            </button>
            <button
              type="button"
              onClick={() => onQuickReply('Hãy giúp tôi soạn Cover Letter ứng tuyển ấn tượng cho đề tài này.')}
              className="rounded-lg border border-[#e4e7ec] bg-white px-2.5 py-1.5 text-[11px] font-medium text-[#181C23] transition hover:bg-[#F1F3F5] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              Góp ý Cover Letter
            </button>
          </div>
        ) : null}
      </div>
    )
  }

  if (card.cardType === 'NOTIFICATION_DIGEST') {
    const notifications =
      (dataRec.notifications as { id: string; title: string; readAt?: string | null }[]) ?? []
    return (
      <div className={CARD_SHELL}>
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-[12px] font-bold text-[#181C23] dark:text-white">
            <Bell className="h-3.5 w-3.5 text-[#AB1F24] dark:text-rose-400" />
            {card.title}
          </span>
          {onQuickReply ? (
            <button
              type="button"
              onClick={() => onQuickReply('Hãy đánh dấu đã đọc toàn bộ thông báo giúp mình.')}
              className="text-[10.5px] font-semibold text-[#AB1F24] hover:underline dark:text-rose-300"
            >
              Đánh dấu đã đọc hết
            </button>
          ) : null}
        </div>
        <div className="space-y-1">
          {notifications.slice(0, 4).map(n => (
            <div
              key={n.id}
              className="flex items-center justify-between gap-2 rounded-lg bg-[#F1F3F5]/70 px-2.5 py-1.5 text-[11.5px] dark:bg-slate-800/70"
            >
              <span
                className={cx(
                  'line-clamp-1 flex-1',
                  !n.readAt ? 'font-semibold text-[#181C23] dark:text-white' : 'text-[#8A93A5] dark:text-slate-400',
                )}
              >
                {n.title}
              </span>
              {!n.readAt ? <span className="h-2 w-2 shrink-0 rounded-full bg-[#AB1F24]" /> : null}
            </div>
          ))}
        </div>
      </div>
    )
  }

  if (card.cardType === 'KANBAN_BATCH') {
    const tasks = (dataRec.tasks as { id?: string; title?: string; priority?: string }[]) ?? []
    return (
      <div className={cx(CARD_SHELL, 'border-l-[3px] border-l-emerald-600')}>
        <div className="flex items-center gap-2 text-xs font-bold text-[#181C23] dark:text-white">
          <FolderKanban className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
          <span>{card.title}</span>
        </div>
        {card.subtitle ? (
          <p className="mt-1 text-[11px] text-[#5D6779] dark:text-slate-300">{card.subtitle}</p>
        ) : null}
        {tasks.length > 0 ? (
          <ul className="mt-2 space-y-1">
            {tasks.slice(0, 5).map((t, i) => (
              <li
                key={t.id ?? i}
                className="flex items-center justify-between gap-2 rounded-lg bg-[#F1F3F5]/65 px-2.5 py-1.5 text-[11px] dark:bg-slate-800/70"
              >
                <span className="truncate font-medium text-[#181C23] dark:text-slate-100">• {t.title}</span>
                {t.priority ? (
                  <span className="shrink-0 rounded bg-emerald-500/12 px-1.5 py-0.5 text-[9.5px] font-bold text-emerald-700 dark:text-emerald-300">
                    {t.priority}
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    )
  }

  if (card.cardType === 'RUBRIC_READINESS') {
    const criteria = (dataRec.criteria as { name?: string; weight?: number }[]) ?? []
    const milestoneCount = Number(dataRec.milestoneCount ?? 0)
    const submissionCount = Number(dataRec.submissionCount ?? 0)
    return (
      <div className={cx(CARD_SHELL, 'border-l-[3px] border-l-sky-600')}>
        <div className="flex items-center gap-2 text-xs font-bold text-[#181C23] dark:text-white">
          <ClipboardCheck className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
          <span>{card.title}</span>
        </div>
        <p className="mt-1 text-[11px] text-[#5D6779] dark:text-slate-300">
          {milestoneCount} cột mốc · {submissionCount} lần nộp · {criteria.length} tiêu chí Rubric
        </p>
        {criteria.length > 0 ? (
          <div className="mt-2 flex flex-wrap gap-1">
            {criteria.slice(0, 4).map((c, i) => (
              <span
                key={i}
                className="rounded-md border border-[#e4e7ec] bg-[#F1F3F5]/70 px-2 py-0.5 text-[10.5px] font-medium text-[#181C23] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                {c.name}
                {typeof c.weight === 'number' ? ` (${c.weight}%)` : ''}
              </span>
            ))}
          </div>
        ) : null}
      </div>
    )
  }

  if (card.cardType === 'PORTFOLIO_DRAFT') {
    const summaryText = String(dataRec.summary ?? '')
    return (
      <div className={cx(CARD_SHELL, 'border-l-[3px] border-l-amber-500')}>
        <div className="flex items-center gap-2 text-xs font-bold text-[#181C23] dark:text-white">
          <Award className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
          <span>{card.title}</span>
        </div>
        {card.subtitle ? (
          <p className="mt-0.5 text-[11px] font-medium text-[#5D6779] dark:text-slate-300">{card.subtitle}</p>
        ) : null}
        {summaryText ? (
          <p className="mt-1.5 line-clamp-3 text-[11.5px] leading-relaxed text-[#5D6779] dark:text-slate-300">
            {summaryText}
          </p>
        ) : null}
      </div>
    )
  }

  const facts = Object.entries(dataRec)
    .filter(([, v]) => ['string', 'number', 'boolean'].includes(typeof v))
    .slice(0, 6)

  return (
    <div className={CARD_SHELL}>
      <div className="flex items-center gap-1.5 text-xs font-bold text-[#181C23] dark:text-white">
        <ArrowRight className="h-3.5 w-3.5 text-[#AB1F24] dark:text-rose-400" />
        <span>{card.title}</span>
      </div>
      {card.subtitle ? <p className="mt-1 text-[11.5px] text-[#8A93A5] dark:text-slate-400">{card.subtitle}</p> : null}
      {facts.length > 0 ? (
        <dl className="mt-1.5 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-[11px]">
          {facts.map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="text-[#8A93A5] dark:text-slate-400">{k}</dt>
              <dd className="truncate text-[#5D6779] dark:text-slate-200">{String(v)}</dd>
            </div>
          ))}
        </dl>
      ) : null}
    </div>
  )
}
