import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import {
  ArrowDown,
  ArrowUp,
  BellOff,
  Check,
  Copy,
  Expand,
  ExternalLink,
  FileText,
  History,
  ImagePlus,
  Loader2,
  Maximize2,
  MessageSquare,
  Mic,
  MicOff,
  Minimize2,
  MoreHorizontal,
  PanelLeft,
  Pencil,
  Plus,
  Search,
  Send,
  Settings2,
  ShieldAlert,
  Shrink,
  SlidersHorizontal,
  Sparkles,
  Square,
  SquarePen,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react'
import { isSkillBridgeMode } from '../../api/sb-mode'
import { cx, toast } from '../../components/ui'
import { resolveAppLink } from '../../lib/nav'
import { AiLiveAgentStepsCard, AiSavedToolTraceAccordion } from './AiAgentStepLogCard'
import { AiImageLightbox, type AiLightboxImage } from './AiImageLightbox'
import { AiInteractiveCards } from './AiInteractiveCards'
import { AiMarkdownView } from './AiMarkdownView'
import { assistantApi } from './assistant.api'
import {
  getAssistantStudioPath,
  getWorkspaceSlugFromPath,
  groupAiSessionsByDate,
  isImeConfirmEnter,
  resolveAiAttachmentUrl,
  ROLE_DISPLAY_LABEL,
  ROLE_WELCOME_CHIPS,
  type PendingAiUploadItem,
} from './assistant-helpers'
import { useAssistantRun } from './agent/run-store'
import { OwlMascot } from './OwlMascot'
import { ThinkingStageShowcase } from './ThinkingStageShowcase'
import type {
  AgentStep,
  AiChatAttachment,
  AiChatMessage,
  AiChatSessionSummary,
  AiUiActionCommand,
  UserAiPreference,
} from './assistant.types'

interface Props {
  compact?: boolean
  onClose?: () => void
  isExpandedPanel?: boolean
  onToggleExpand?: () => void
  isMutedDnd?: boolean
  onToggleMutedDnd?: () => void
}

/** Nhật ký từng bước Cú đang làm trên giao diện (giữ export tương thích ngược). */
export function AgentStepLog({ steps, max = 6 }: { steps: AgentStep[]; max?: number }) {
  return <AiLiveAgentStepsCard steps={steps.slice(-max)} />
}

/** Hộp xin phép trước thao tác ghi / thao tác nhạy cảm của agent + xác nhận công cụ phía máy chủ. */
function asksKeepOrResetChoice(text: string): boolean {
  if (!text) return false
  const asksReset = /làm lại từ đầu|xóa hết làm lại|xoá hết làm lại|xóa sạch mô hình cũ|xoá sạch mô hình cũ|dựng lại từ đầu|xóa hết.*mới|xoá hết.*mới/i.test(text)
  const asksKeep = /hiện tại|giữ cái cũ|giữ nguyên|làm tiếp|cập nhật.*hệ thống|tận dụng/i.test(text)
  return asksReset && asksKeep
}

function KeepOrResetQuickButtons({ disabled, onPick }: { disabled?: boolean; onPick: (prompt: string) => void }) {
  return (
    <div data-ai-keep-reset-choices className="mt-2.5 flex flex-wrap gap-1.5 border-t border-slate-100 pt-2.5 dark:border-slate-800">
      <button
        type="button"
        disabled={disabled}
        onClick={() => onPick('Giữ cái cũ, làm tiếp trên mạch và mô hình hiện tại nhé. Chỉ thêm/chỉnh đúng phần còn thiếu, không xóa cái cũ.')}
        className="inline-flex items-center gap-1.5 rounded-lg bg-[#AB1F24] px-3 py-1.5 text-[11.5px] font-semibold text-white shadow-xs transition hover:bg-[#8E191E] disabled:opacity-50"
      >
        <Check className="h-3.5 w-3.5" /> Giữ cái cũ, làm tiếp
      </button>
      <button
        type="button"
        disabled={disabled}
        onClick={() => onPick('Làm lại từ đầu (xóa cũ) nhé. Hãy dựng mạch 2D trước, viết code, rồi đưa vào 3D gọn gàng.')}
        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-[11.5px] font-medium text-[#AB1F24] transition hover:bg-rose-50 disabled:opacity-50 dark:border-rose-500/40 dark:bg-slate-800 dark:text-rose-300 dark:hover:bg-rose-950/40"
      >
        Làm lại từ đầu (xóa cũ)
      </button>
    </div>
  )
}

export function AgentPrompts() {
  const { prompt, serverAction, answerPrompt, answerServerAction } = useAssistantRun()
  if (!prompt && !serverAction) return null
  return (
    <div className="space-y-2" data-agent-prompts>
      {serverAction && (
        <div
          role="alertdialog"
          aria-label="Xác nhận thao tác của Cú"
          className="rounded-2xl border border-amber-300/90 bg-amber-50/90 p-3 text-xs shadow-xs dark:border-amber-500/35 dark:bg-amber-950/35"
        >
          <div className="flex items-center gap-2 font-bold text-[#181C23] dark:text-white">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400">
              <ShieldAlert className="h-3.5 w-3.5" />
            </span>
            <span>{serverAction.title}</span>
          </div>
          <div className="mt-1.5 whitespace-pre-wrap text-[11.5px] leading-relaxed text-[#5D6779] dark:text-slate-300">
            {serverAction.summary}
          </div>
          <div className="mt-2.5 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => answerServerAction(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#AB1F24] px-3 py-1.5 text-[11.5px] font-semibold text-white transition hover:bg-[#8E191E]"
            >
              <Check className="h-3.5 w-3.5" /> Xác nhận thực hiện
            </button>
            <button
              type="button"
              onClick={() => answerServerAction(false)}
              className="inline-flex items-center gap-1 rounded-lg border border-[#e4e7ec] bg-white px-3 py-1.5 text-[11.5px] font-medium text-[#5D6779] transition hover:bg-[#F1F3F5] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
            >
              <X className="h-3.5 w-3.5" /> Từ chối
            </button>
          </div>
        </div>
      )}
      {prompt && (
        <div
          role="alertdialog"
          aria-label={prompt.title}
          className="rounded-2xl border border-rose-200/90 bg-rose-50/85 p-3 text-xs shadow-xs dark:border-rose-500/35 dark:bg-rose-950/30"
        >
          <div className="flex items-center gap-2 font-bold text-[#AB1F24] dark:text-rose-300">
            <ShieldAlert className="h-4 w-4 shrink-0" />
            <span>{prompt.title}</span>
          </div>
          <div
            className={cx(
              'mt-1.5 max-h-56 overflow-y-auto whitespace-pre-wrap break-words text-[11.5px] leading-relaxed text-[#5D6779] dark:text-slate-300',
              prompt.kind === 'http' && 'font-mono text-[11px]',
            )}
          >
            {prompt.detail}
          </div>
          <div className="mt-2.5 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => answerPrompt('allow')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#AB1F24] px-3 py-1.5 text-[11.5px] font-semibold text-white transition hover:bg-[#8E191E]"
            >
              {prompt.allowLabel ?? 'Cho phép'}
            </button>
            {prompt.allowAlways && (
              <button
                type="button"
                onClick={() => answerPrompt('always')}
                className="inline-flex items-center rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-[11.5px] font-medium text-[#AB1F24] transition hover:bg-rose-50 dark:border-rose-500/40 dark:bg-slate-800 dark:text-rose-300"
              >
                Cho phép cả lượt này
              </button>
            )}
            <button
              type="button"
              onClick={() => answerPrompt('deny')}
              className="inline-flex items-center rounded-lg border border-[#e4e7ec] bg-white px-3 py-1.5 text-[11.5px] font-medium text-[#5D6779] transition hover:bg-[#F1F3F5] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
            >
              {prompt.denyLabel ?? 'Từ chối'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

function ActionLinks({ actions }: { actions: AiUiActionCommand[] }) {
  const slug = getWorkspaceSlugFromPath()
  const links = actions.filter(a => a.targetRoute)
  if (!links.length) return null
  return (
    <div className="mt-2 flex flex-wrap gap-1.5">
      {links.slice(0, 4).map((a, i) => {
        const link = resolveAppLink(a.targetRoute!, slug)
        return (
          <a
            key={i}
            href={link.href}
            {...(link.external ? { target: '_blank', rel: 'noreferrer' } : {})}
            className="inline-flex items-center gap-1 rounded-full border border-[#e4e7ec] bg-white px-2.5 py-1 text-[11px] font-medium text-[#5D6779] transition hover:border-rose-400 hover:text-[#AB1F24] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-rose-500/50 dark:hover:text-rose-300"
          >
            {a.label || a.targetRoute} {link.external && <ExternalLink className="h-3 w-3" />}
          </a>
        )
      })}
    </div>
  )
}

function AttachmentGallery({
  attachments,
  studioMode,
  onPreviewImage,
}: {
  attachments: AiChatAttachment[]
  studioMode?: boolean
  onPreviewImage: (img: AiLightboxImage) => void
}) {
  if (!attachments.length) return null
  return (
    <div
      className={cx(
        studioMode ? 'grid max-w-[82%] gap-2 sm:max-w-[68%]' : 'mb-2 grid gap-1.5',
        attachments.length === 1 ? 'grid-cols-1' : 'grid-cols-2',
      )}
    >
      {attachments.map((att, idx) => {
        const src = resolveAiAttachmentUrl(att.url)
        const isPdf =
          att.contentType?.toLowerCase() === 'application/pdf' ||
          att.fileName.toLowerCase().endsWith('.pdf')
        if (isPdf) {
          return (
            <a
              key={`${att.storageKey}-${idx}`}
              href={src}
              target="_blank"
              rel="noopener noreferrer"
              className={cx(
                'flex items-center gap-2 border px-2.5 py-2 text-xs font-medium transition hover:brightness-95',
                studioMode
                  ? 'rounded-2xl border-zinc-200/90 bg-zinc-50 text-zinc-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100'
                  : 'rounded-xl border-black/15 bg-black/10 text-inherit dark:border-white/15 dark:bg-white/10',
              )}
              title={`Mở tài liệu ${att.fileName}`}
            >
              <FileText className={cx('h-4 w-4 shrink-0', studioMode && 'text-rose-600 dark:text-rose-400')} />
              <span className="truncate">{att.fileName}</span>
            </a>
          )
        }
        return (
          <button
            key={`${att.storageKey}-${idx}`}
            type="button"
            onClick={() => onPreviewImage({ url: src, fileName: att.fileName })}
            className={cx(
              'group relative overflow-hidden text-left transition hover:brightness-95',
              studioMode
                ? 'rounded-2xl border border-zinc-200/80 bg-zinc-50 dark:border-slate-700'
                : 'rounded-xl bg-black/10 ring-1 ring-black/10 dark:ring-white/15',
            )}
            title={`Phóng to ảnh ${att.fileName}`}
          >
            <img
              src={src}
              alt={att.fileName}
              className={cx(
                'w-full object-cover',
                attachments.length === 1
                  ? studioMode
                    ? 'max-h-64 min-w-[180px]'
                    : 'max-h-48 min-w-[150px]'
                  : 'aspect-[4/3]',
              )}
            />
          </button>
        )
      })}
    </div>
  )
}

function SessionRow({
  session,
  active,
  disabled,
  onSelect,
  onRename,
  onDelete,
}: {
  session: AiChatSessionSummary
  active: boolean
  disabled?: boolean
  onSelect: () => void
  onRename: (title: string) => Promise<void>
  onDelete: () => Promise<void>
}) {
  const [editing, setEditing] = useState(false)
  const [draftTitle, setDraftTitle] = useState(session.title)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [busy, setBusy] = useState(false)
  const renameRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (editing) requestAnimationFrame(() => renameRef.current?.select())
  }, [editing])

  const commitRename = async () => {
    const clean = draftTitle.trim()
    if (!clean || clean === session.title) {
      setEditing(false)
      return
    }
    setBusy(true)
    try {
      await onRename(clean)
      setEditing(false)
    } finally {
      setBusy(false)
    }
  }

  if (editing) {
    return (
      <div className="flex items-center gap-1 rounded-xl bg-white px-2 py-1.5 ring-1 ring-zinc-300 dark:bg-slate-800 dark:ring-slate-600">
        <input
          ref={renameRef}
          type="text"
          value={draftTitle}
          disabled={busy}
          aria-label={`Đổi tên đoạn chat ${session.title}`}
          onChange={e => setDraftTitle(e.target.value)}
          onBlur={() => void commitRename()}
          onKeyDown={e => {
            if (e.key === 'Escape') {
              e.preventDefault()
              setEditing(false)
            } else if (e.key === 'Enter') {
              e.preventDefault()
              if (isImeConfirmEnter(e)) return
              void commitRename()
            }
          }}
          className="no-focus-ring min-w-0 flex-1 bg-transparent px-1 text-[13px] font-medium text-zinc-900 outline-none dark:text-white"
        />
      </div>
    )
  }

  return (
    <div
      className={cx(
        'group relative flex items-center gap-1 rounded-xl px-2 py-1.5 transition-colors',
        active
          ? 'bg-zinc-200/75 text-zinc-900 dark:bg-slate-800 dark:text-white'
          : 'text-zinc-700 hover:bg-zinc-200/45 dark:text-slate-300 dark:hover:bg-slate-800/60',
      )}
    >
      <button
        type="button"
        disabled={disabled}
        onClick={onSelect}
        className="flex min-w-0 flex-1 items-center gap-2 rounded-lg px-1 py-0.5 text-left"
      >
        <MessageSquare className="h-3.5 w-3.5 shrink-0 text-zinc-400 dark:text-slate-500" aria-hidden />
        <span className={cx('min-w-0 flex-1 truncate text-[13px]', active ? 'font-semibold' : 'font-medium')}>
          {session.title || 'Cuộc trò chuyện'}
        </span>
      </button>

      {confirmDelete ? (
        <div className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            disabled={busy || disabled}
            aria-label={`Xác nhận xóa ${session.title}`}
            onClick={() => {
              setBusy(true)
              void onDelete().finally(() => {
                setBusy(false)
                setConfirmDelete(false)
              })
            }}
            className="flex h-6 w-6 items-center justify-center rounded-md bg-rose-600 text-white transition hover:bg-rose-700"
            title="Xác nhận xóa"
          >
            <Check className="h-3 w-3" />
          </button>
          <button
            type="button"
            disabled={busy}
            aria-label={`Hủy xóa ${session.title}`}
            onClick={() => setConfirmDelete(false)}
            className="flex h-6 w-6 items-center justify-center rounded-md text-zinc-500 transition hover:bg-zinc-200 dark:text-slate-400 dark:hover:bg-slate-700"
            title="Hủy"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      ) : (
        <div
          className={cx(
            'flex shrink-0 items-center gap-0.5 transition-opacity',
            active
              ? 'opacity-100'
              : 'opacity-100 md:opacity-0 md:group-focus-within:opacity-100 md:group-hover:opacity-100',
          )}
        >
          <button
            type="button"
            disabled={disabled}
            aria-label={`Đổi tên ${session.title}`}
            onClick={() => {
              setDraftTitle(session.title)
              setEditing(true)
            }}
            className="flex h-6 w-6 items-center justify-center rounded-md text-zinc-500 transition hover:bg-zinc-200/80 hover:text-zinc-900 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-white"
            title="Đổi tên"
          >
            <Pencil className="h-3 w-3" />
          </button>
          <button
            type="button"
            disabled={disabled}
            aria-label={`Xóa ${session.title}`}
            onClick={() => setConfirmDelete(true)}
            className="flex h-6 w-6 items-center justify-center rounded-md text-zinc-500 transition hover:bg-rose-500/15 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400"
            title="Xóa đoạn chat"
          >
            <Trash2 className="h-3 w-3" />
          </button>
        </div>
      )}
    </div>
  )
}

function useVoiceSpeech(speechRate = 1.05, onFinal?: (text: string) => void) {
  const [isVoiceListening, setIsVoiceListening] = useState(false)
  const [interimTranscript, setInterimTranscript] = useState('')
  const [isSpeakingTts, setIsSpeakingTts] = useState(false)
  const recRef = useRef<any>(null)

  const isSupported =
    typeof window !== 'undefined' &&
    Boolean((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition)

  const stopListening = useCallback(() => {
    try {
      recRef.current?.stop()
    } catch {
      // ignore
    }
    recRef.current = null
    setIsVoiceListening(false)
    setInterimTranscript('')
  }, [])

  const startListening = useCallback(() => {
    if (isVoiceListening) {
      stopListening()
      return
    }
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
    if (!SR) {
      toast.err('Trình duyệt chưa hỗ trợ nhập giọng nói.')
      return
    }
    const rec = new SR()
    rec.lang = 'vi-VN'
    rec.interimResults = true
    rec.continuous = false
    recRef.current = rec
    setIsVoiceListening(true)
    setInterimTranscript('')

    let finalText = ''
    rec.onresult = (ev: any) => {
      let interim = ''
      for (let i = ev.resultIndex; i < ev.results.length; i += 1) {
        const chunk = ev.results[i][0]?.transcript ?? ''
        if (ev.results[i].isFinal) finalText += chunk
        else interim += chunk
      }
      setInterimTranscript((finalText + interim).trim())
    }
    rec.onend = () => {
      setIsVoiceListening(false)
      recRef.current = null
      const cleaned = finalText.trim()
      setInterimTranscript('')
      if (cleaned) onFinal?.(cleaned)
    }
    rec.onerror = () => {
      setIsVoiceListening(false)
      setInterimTranscript('')
      recRef.current = null
    }
    try {
      rec.start()
    } catch {
      setIsVoiceListening(false)
    }
  }, [isVoiceListening, onFinal, stopListening])

  const stopSpeaking = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel()
    }
    setIsSpeakingTts(false)
  }, [])

  const speakText = useCallback(
    (raw: string) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        toast.err('Trình duyệt không hỗ trợ đọc giọng nói (TTS).')
        return
      }
      window.speechSynthesis.cancel()
      const plain = raw
        .replace(/```[\s\S]*?```/g, ' ')
        .replace(/[#*_`>|[\]()]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
      if (!plain) return
      const utter = new SpeechSynthesisUtterance(plain.slice(0, 1200))
      utter.lang = 'vi-VN'
      utter.rate = Math.max(0.7, Math.min(1.5, speechRate))
      utter.onstart = () => setIsSpeakingTts(true)
      utter.onend = () => setIsSpeakingTts(false)
      utter.onerror = () => setIsSpeakingTts(false)
      window.speechSynthesis.speak(utter)
    },
    [speechRate],
  )

  useEffect(() => {
    return () => {
      try {
        recRef.current?.stop()
      } catch {
        // ignore
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel()
      }
    }
  }, [])

  return {
    isSupported,
    isVoiceListening,
    interimTranscript,
    isSpeakingTts,
    startListening,
    stopListening,
    speakText,
    stopSpeaking,
  }
}

function usePendingFileUploads() {
  const [pendingUploads, setPendingUploads] = useState<PendingAiUploadItem[]>([])
  const ref = useRef<PendingAiUploadItem[]>([])

  useEffect(() => {
    ref.current = pendingUploads
  }, [pendingUploads])

  useEffect(() => {
    return () => {
      for (const item of ref.current) {
        if (item.previewUrl.startsWith('blob:')) URL.revokeObjectURL(item.previewUrl)
      }
    }
  }, [])

  const uploadFiles = useCallback(async (files: File[]) => {
    const valid = files.filter(f => {
      const mime = f.type.toLowerCase()
      return (
        ['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif', 'application/pdf'].includes(mime) ||
        f.name.toLowerCase().endsWith('.pdf')
      )
    })
    if (valid.length === 0) {
      toast.err('Vui lòng chọn ảnh (PNG, JPG, WEBP, GIF) hoặc tài liệu PDF.')
      return
    }
    const slotsLeft = Math.max(0, 4 - ref.current.length)
    if (slotsLeft <= 0) {
      toast.err('Mỗi tin nhắn gửi tối đa 4 tệp đính kèm.')
      return
    }
    await Promise.all(
      valid.slice(0, slotsLeft).map(async file => {
        if (file.size > 8 * 1024 * 1024) {
          toast.err(`Tệp "${file.name}" vượt quá giới hạn 8 MB.`)
          return
        }
        const mimeType =
          file.type.toLowerCase() === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')
            ? 'application/pdf'
            : file.type.toLowerCase() || 'image/png'
        const localId = `up-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
        const previewUrl = mimeType.startsWith('image/') ? URL.createObjectURL(file) : ''
        setPendingUploads(prev => [
          ...prev,
          { localId, previewUrl, fileName: file.name || 'attachment', mimeType, uploading: true },
        ])
        try {
          const uploaded = await assistantApi.uploadAttachment(file)
          setPendingUploads(prev =>
            prev.map(i => (i.localId === localId ? { ...i, uploading: false, attachment: uploaded } : i)),
          )
        } catch (err) {
          setPendingUploads(prev => prev.filter(i => i.localId !== localId))
          if (previewUrl.startsWith('blob:')) URL.revokeObjectURL(previewUrl)
          toast.err((err as Error).message || 'Tải tệp lên thất bại.')
        }
      }),
    )
  }, [])

  const removeUpload = useCallback((localId: string) => {
    setPendingUploads(prev => {
      const target = prev.find(i => i.localId === localId)
      if (target?.previewUrl.startsWith('blob:')) URL.revokeObjectURL(target.previewUrl)
      return prev.filter(i => i.localId !== localId)
    })
  }, [])

  const clearUploads = useCallback(() => {
    setPendingUploads(prev => {
      for (const p of prev) {
        if (p.previewUrl.startsWith('blob:')) URL.revokeObjectURL(p.previewUrl)
      }
      return []
    })
  }, [])

  const anyUploading = pendingUploads.some(p => p.uploading)
  const readyAttachments = pendingUploads
    .map(p => p.attachment)
    .filter((a): a is AiChatAttachment => Boolean(a))

  return { pendingUploads, anyUploading, readyAttachments, uploadFiles, removeUpload, clearUploads }
}

const SIDEBAR_PREF_KEY = 'dntu_tw_ai_studio_sidebar_open'

const AVATAR_SKINS = [
  { id: 'CLASSIC_OWL', label: 'Bé Cú DNTU', desc: 'Cổ điển & ấm áp' },
  { id: 'CYBER_OWL', label: 'Bé Cú Cyber', desc: 'Công nghệ neon cyan' },
  { id: 'MINIMAL_ORB', label: 'Quả cầu tối giản', desc: 'Nhẹ nhàng, hiện đại' },
] as const

export function AssistantPanel({
  compact = false,
  onClose,
  isExpandedPanel = false,
  onToggleExpand,
  isMutedDnd: externalMutedDnd,
  onToggleMutedDnd,
}: Props) {
  const qc = useQueryClient()
  const nav = useNavigate()
  const loc = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()
  const composerId = useId()
  const run = useAssistantRun()
  const {
    sessionId,
    messages,
    loadingSession,
    streaming,
    streamingText,
    mood,
    statusLabel,
    steps,
    stepInfo,
    liveCards,
    suggestions,
    sessionsVersion,
  } = run

  const [internalMutedDnd, setInternalMutedDnd] = useState(false)
  const isMutedDnd = externalMutedDnd ?? internalMutedDnd
  const toggleMutedDnd = () => {
    if (onToggleMutedDnd) onToggleMutedDnd()
    else setInternalMutedDnd(v => !v)
  }

  const [draft, setDraft] = useState('')
  const [selectedModelId, setSelectedModelId] = useState<string | null>(null)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [moreMenuOpen, setMoreMenuOpen] = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const [prefDraft, setPrefDraft] = useState<Partial<UserAiPreference>>({})
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null)
  const [lightboxImage, setLightboxImage] = useState<AiLightboxImage | null>(null)
  const [isDraggingOver, setIsDraggingOver] = useState(false)
  const [isNearBottom, setIsNearBottom] = useState(true)
  const [historyFilter, setHistoryFilter] = useState('')
  const [mobileRailOpen, setMobileRailOpen] = useState(false)
  const [railOpen, setRailOpen] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(SIDEBAR_PREF_KEY)
      return saved === null ? true : saved === 'true'
    } catch {
      return true
    }
  })

  const dragDepthRef = useRef(0)
  const scrollRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const moreMenuRef = useRef<HTMLDivElement>(null)
  const initializedFromUrlRef = useRef(false)
  const sbEnabled = isSkillBridgeMode()

  const { pendingUploads, anyUploading, readyAttachments, uploadFiles, removeUpload, clearUploads } =
    usePendingFileUploads()

  const { data: bootstrap, isError: bootstrapError, refetch: refetchBootstrap } = useQuery({
    queryKey: ['sb-ai-bootstrap'],
    queryFn: () => assistantApi.bootstrap(),
    enabled: sbEnabled,
  })
  const { data: sessions = [] } = useQuery({
    queryKey: ['sb-ai-sessions'],
    queryFn: () => assistantApi.listSessions(),
    enabled: sbEnabled && (Boolean(bootstrap?.isEnabled ?? true)),
  })

  useEffect(() => {
    if (sessionsVersion > 0) void qc.invalidateQueries({ queryKey: ['sb-ai-sessions'] })
  }, [sessionsVersion, qc])

  useEffect(() => {
    if (bootstrap?.preferences) {
      setPrefDraft(bootstrap.preferences)
      setSelectedModelId(
        prev => prev ?? bootstrap.preferences.preferredModelProfileId ?? bootstrap.defaultFastModelProfileId ?? null,
      )
    }
  }, [bootstrap])

  // Sync ?session= when entering full-page Assistant Studio
  useEffect(() => {
    if (compact || initializedFromUrlRef.current) return
    initializedFromUrlRef.current = true
    const urlSession = searchParams.get('session')
    if (urlSession && urlSession !== sessionId) {
      void run.openSession(urlSession)
    }
  }, [compact, run, searchParams, sessionId])

  // Close More popover on outside click
  useEffect(() => {
    if (!moreMenuOpen) return
    const onPointerDown = (e: PointerEvent) => {
      if (!moreMenuRef.current?.contains(e.target as Node)) setMoreMenuOpen(false)
    }
    window.addEventListener('pointerdown', onPointerDown)
    return () => window.removeEventListener('pointerdown', onPointerDown)
  }, [moreMenuOpen])

  // Auto-resize textarea
  useEffect(() => {
    const el = textareaRef.current
    if (!el) return
    el.style.height = 'auto'
    const minH = compact ? 36 : 44
    const maxH = compact ? 120 : 168
    el.style.height = `${Math.min(maxH, Math.max(minH, el.scrollHeight))}px`
  }, [draft, compact])

  // Esc stops active agent run
  useEffect(() => {
    if (!streaming) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || !e.isTrusted) return
      if ((e.target as HTMLElement | null)?.closest?.('.monaco-editor, [role="dialog"]')) return
      e.preventDefault()
      run.stop()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [streaming, run])

  // Scroll management
  const handleScroll = useCallback(() => {
    const el = scrollRef.current
    if (!el) return
    setIsNearBottom(el.scrollHeight - el.scrollTop - el.clientHeight < 96)
  }, [])

  const scrollToBottom = useCallback(() => {
    const el = scrollRef.current
    if (!el) return
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
    setIsNearBottom(true)
  }, [])

  useEffect(() => {
    if (!isNearBottom) return
    if (messages.length === 0 && !streaming && !run.prompt && !run.serverAction) return
    const el = scrollRef.current
    if (!el) return
    requestAnimationFrame(() => {
      el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
    })
  }, [isNearBottom, messages.length, streamingText, steps.length, streaming, run.prompt?.id, run.serverAction?.pendingActionId])

  const voice = useVoiceSpeech(bootstrap?.preferences?.voiceSpeechRate ?? 1.05, captured => {
    setDraft(captured)
    void handleSend(captured)
  })

  const canSend = (Boolean(draft.trim()) || readyAttachments.length > 0) && !anyUploading && !streaming

  async function handleSend(textOverride?: string) {
    const content = (textOverride ?? draft).trim()
    if ((!content && readyAttachments.length === 0) || anyUploading || streaming) return
    const toSend = readyAttachments
    clearUploads()
    setDraft('')
    setIsNearBottom(true)
    await run.send(content || 'Hãy phân tích tệp đính kèm giúp mình.', {
      attachments: toSend,
      modelProfileId: selectedModelId,
    })
  }

  async function handleSavePreferences() {
    try {
      await assistantApi.updatePreferences({ ...bootstrap?.preferences, ...prefDraft })
      toast.ok('Đã lưu cá nhân hóa trợ lý AI.')
      setShowSettings(false)
      void qc.invalidateQueries({ queryKey: ['sb-ai-bootstrap'] })
    } catch (err) {
      toast.err((err as Error).message || 'Lưu cài đặt thất bại.')
    }
  }

  function sendFeedback(m: AiChatMessage, rating: 1 | -1) {
    if (m.id.startsWith('local-')) return
    void assistantApi
      .feedback(m.id, rating)
      .then(() => {
        useAssistantRun.setState(s => ({
          messages: s.messages.map(x => (x.id === m.id ? { ...x, feedbackRating: rating } : x)),
        }))
        toast.ok(rating === 1 ? 'Cảm ơn đánh giá của bạn!' : 'Đã ghi nhận góp ý.')
      })
      .catch(() => toast.err('Không gửi được đánh giá.'))
  }

  const handleRenameSession = async (id: string, title: string) => {
    try {
      await assistantApi.renameSession(id, title)
      void qc.invalidateQueries({ queryKey: ['sb-ai-sessions'] })
    } catch {
      toast.err('Không thể đổi tên đoạn chat.')
    }
  }

  const handleDeleteSession = async (id: string) => {
    try {
      await assistantApi.deleteSession(id)
      if (sessionId === id) {
        run.newSession()
        if (!compact) setSearchParams({}, { replace: true })
      }
      void qc.invalidateQueries({ queryKey: ['sb-ai-sessions'] })
    } catch {
      toast.err('Không xóa được phiên.')
    }
  }

  const toggleDesktopRail = () => {
    setRailOpen(prev => {
      const next = !prev
      try {
        localStorage.setItem(SIDEBAR_PREF_KEY, String(next))
      } catch {
        // ignore
      }
      return next
    })
  }

  const filteredSessions = useMemo(() => {
    const q = historyFilter.trim().toLowerCase()
    if (!q) return sessions
    return sessions.filter(
      s => s.title.toLowerCase().includes(q) || (s.lastMessagePreview ?? '').toLowerCase().includes(q),
    )
  }, [historyFilter, sessions])

  const groupedSessions = useMemo(() => groupAiSessionsByDate(filteredSessions), [filteredSessions])

  if (!sbEnabled) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 bg-[#F8F9FB] p-6 text-center dark:bg-[#0B0F19]">
        <OwlMascot mood="idle" size={72} />
        <div className="text-sm font-bold text-[#181C23] dark:text-white">Cú Trí Tuệ yêu cầu chế độ SkillBridge</div>
        <p className="text-xs text-[#5D6779] dark:text-slate-400">
          Bật <code>Integration:Mode=SkillBridge</code> ở backend để dùng Trợ lý AI.
        </p>
      </div>
    )
  }

  const assistantName = bootstrap?.preferences?.assistantName ?? 'Cú Trí Tuệ'
  const avatarSkin = bootstrap?.preferences?.avatarSkin ?? 'CLASSIC_OWL'
  const actorRole = (bootstrap?.actorRole ?? 'STUDENT').toUpperCase()
  const roleLabel = ROLE_DISPLAY_LABEL[actorRole] ?? 'DNTU TeamWorkspace'
  const isCyber = avatarSkin === 'CYBER_OWL'
  const agentEnabled = bootstrap?.enableAgentUiControl === true
  const showNoKeyStrip = Boolean(bootstrap && (!bootstrap.isEnabled || bootstrap.hasAnyActiveKey === false))
  const roleCards = ROLE_WELCOME_CHIPS[actorRole] ?? ROLE_WELCOME_CHIPS.STUDENT
  const lastMsgSuggestions =
    messages.length > 0 && messages[messages.length - 1].role === 'ASSISTANT'
      ? messages[messages.length - 1].suggestions ?? []
      : []
  const quickChips = suggestions.length > 0 ? suggestions : lastMsgSuggestions

  const displayHeroMood = isMutedDnd
    ? 'sleeping_dnd'
    : streaming
      ? mood
      : mood === 'idle'
        ? 'nudge_peek'
        : mood

  const settingsModal = showSettings ? (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Cá nhân hóa trợ lý AI"
      onClick={() => setShowSettings(false)}
      className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/45 p-3 backdrop-blur-xs"
    >
      <div
        onClick={e => e.stopPropagation()}
        className="flex max-h-[88dvh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-[#e4e7ec] bg-white shadow-2xl dark:border-slate-700 dark:bg-[#111827]"
      >
        <div className="flex items-center justify-between border-b border-[#e4e7ec] px-4 py-3 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <OwlMascot mood="idle" skin={prefDraft.avatarSkin ?? avatarSkin} size={36} />
            <div>
              <h3 className="text-sm font-bold text-[#181C23] dark:text-white">Cá nhân hóa trợ lý AI</h3>
              <p className="text-[11px] text-[#8A93A5] dark:text-slate-400">Đồng bộ trực tiếp với DNTU SkillBridge</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowSettings(false)}
            aria-label="Đóng cài đặt"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#5D6779] transition hover:bg-[#F1F3F5] dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-3.5 overflow-y-auto p-4 text-xs">
          <div>
            <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-[#8A93A5] dark:text-slate-400">
              Giao diện linh vật
            </span>
            <div className="grid grid-cols-3 gap-2">
              {AVATAR_SKINS.map(s => {
                const selected = (prefDraft.avatarSkin ?? avatarSkin) === s.id
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setPrefDraft(p => ({ ...p, avatarSkin: s.id }))}
                    className={cx(
                      'flex flex-col items-center gap-1 rounded-xl border p-2 text-center transition',
                      selected
                        ? 'border-[#AB1F24] bg-rose-50/70 dark:border-rose-500 dark:bg-rose-500/10'
                        : 'border-[#e4e7ec] bg-white hover:border-rose-300 dark:border-slate-700 dark:bg-slate-800/60',
                    )}
                  >
                    <OwlMascot mood="idle" skin={s.id} size={42} trackCursor={false} />
                    <span className="text-[11px] font-semibold text-[#181C23] dark:text-white">{s.label}</span>
                  </button>
                )
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <label className="block space-y-1">
              <span className="font-medium text-[#5D6779] dark:text-slate-300">Tên trợ lý</span>
              <input
                className="input"
                value={prefDraft.assistantName ?? ''}
                onChange={e => setPrefDraft(p => ({ ...p, assistantName: e.target.value }))}
              />
            </label>
            <label className="block space-y-1">
              <span className="font-medium text-[#5D6779] dark:text-slate-300">Cách xưng hô</span>
              <input
                className="input"
                value={prefDraft.userHonorific ?? ''}
                placeholder="VD: bạn, anh/chị..."
                onChange={e => setPrefDraft(p => ({ ...p, userHonorific: e.target.value }))}
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="font-medium text-[#5D6779] dark:text-slate-300">Phong cách trò chuyện</span>
            <select
              className="input"
              value={prefDraft.personaStyle ?? 'FRIENDLY'}
              onChange={e => setPrefDraft(p => ({ ...p, personaStyle: e.target.value }))}
            >
              <option value="FRIENDLY">Thân thiện</option>
              <option value="PROFESSIONAL">Chuyên nghiệp</option>
              <option value="ACADEMIC_MENTOR">Cố vấn học thuật</option>
              <option value="WITTY">Hóm hỉnh</option>
            </select>
          </label>

          {bootstrap?.allowUserModelSwitch && bootstrap.selectableModels.length > 0 && (
            <label className="block space-y-1">
              <span className="font-medium text-[#5D6779] dark:text-slate-300">Mô hình AI mặc định</span>
              <select
                className="input"
                value={selectedModelId ?? ''}
                onChange={e => setSelectedModelId(e.target.value || null)}
              >
                {bootstrap.selectableModels.map(m => (
                  <option key={m.id} value={m.id}>
                    {m.displayName}
                  </option>
                ))}
              </select>
            </label>
          )}

          <div className="space-y-2 rounded-xl border border-[#ECEEF2] bg-[#F8F9FB] p-3 dark:border-slate-800 dark:bg-slate-800/40">
            <label className="flex cursor-pointer items-center justify-between gap-2">
              <span className="text-[#181C23] dark:text-slate-200">Trợ lý nhanh khi bôi đen văn bản</span>
              <input
                type="checkbox"
                checked={Boolean(prefDraft.enableSelectionPopover)}
                onChange={e => setPrefDraft(p => ({ ...p, enableSelectionPopover: e.target.checked }))}
                className="accent-[#AB1F24]"
              />
            </label>
            <label className="flex cursor-pointer items-center justify-between gap-2">
              <span className="text-[#181C23] dark:text-slate-200">Tự đọc phản hồi bằng giọng nói (TTS)</span>
              <input
                type="checkbox"
                checked={Boolean(prefDraft.enableVoiceAutoSpeak)}
                onChange={e => setPrefDraft(p => ({ ...p, enableVoiceAutoSpeak: e.target.checked }))}
                className="accent-[#AB1F24]"
              />
            </label>
            <label className="flex cursor-pointer items-center justify-between gap-2">
              <span className="text-[#181C23] dark:text-slate-200">Hoạt ảnh con trỏ Bé Cú khi dẫn đường</span>
              <input
                type="checkbox"
                checked={prefDraft.enableActionCursorAnimation !== false}
                onChange={e => setPrefDraft(p => ({ ...p, enableActionCursorAnimation: e.target.checked }))}
                className="accent-[#AB1F24]"
              />
            </label>
          </div>

          <p className="rounded-xl border border-[#e4e7ec] bg-white px-3 py-2 text-[11px] text-[#8A93A5] dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-400">
            Tự thao tác giao diện:{' '}
            <b className={agentEnabled ? 'text-emerald-600 dark:text-emerald-400' : 'text-[#5D6779]'}>
              {agentEnabled ? 'đang bật' : 'đang tắt'}
            </b>{' '}
            (do quản trị viên SkillBridge cấu hình).
          </p>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-[#e4e7ec] px-4 py-2.5 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setShowSettings(false)}
            className="rounded-xl border border-[#e4e7ec] bg-white px-3.5 py-1.5 text-xs font-medium text-[#5D6779] transition hover:bg-[#F1F3F5] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
          >
            Hủy
          </button>
          <button
            type="button"
            onClick={() => void handleSavePreferences()}
            className="rounded-xl bg-[#AB1F24] px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-[#8E191E]"
          >
            Lưu thay đổi
          </button>
        </div>
      </div>
    </div>
  ) : null

  const dragHandlers = {
    onDragEnter: (e: React.DragEvent) => {
      if (e.dataTransfer?.types?.includes('Files')) {
        e.preventDefault()
        dragDepthRef.current += 1
        setIsDraggingOver(true)
      }
    },
    onDragOver: (e: React.DragEvent) => {
      if (e.dataTransfer?.types?.includes('Files')) e.preventDefault()
    },
    onDragLeave: (e: React.DragEvent) => {
      if (e.dataTransfer?.types?.includes('Files')) {
        e.preventDefault()
        dragDepthRef.current = Math.max(0, dragDepthRef.current - 1)
        if (dragDepthRef.current === 0) setIsDraggingOver(false)
      }
    },
    onDrop: (e: React.DragEvent) => {
      e.preventDefault()
      dragDepthRef.current = 0
      setIsDraggingOver(false)
      const dropped = Array.from(e.dataTransfer?.files ?? [])
      if (dropped.length > 0) void uploadFiles(dropped)
    },
  }

  // ==================== CHẾ ĐỘ FLOATING DRAWER (giống 100% SkillBridge AiChatWorkspace) ====================
  if (compact) {
    return (
      <div
        data-ai-assistant-root
        {...dragHandlers}
        className="relative flex h-full min-h-0 w-full flex-col overflow-hidden bg-[#F8F9FB] text-[#181C23] dark:bg-[#0B0F19] dark:text-slate-100"
      >
        {/* Header 1 hàng gọn thoáng đồng bộ Editorial DNTU */}
        <header className="relative z-20 flex min-h-[48px] shrink-0 items-center gap-2 border-b border-[#e4e7ec] bg-white px-3 py-1.5 dark:border-slate-800 dark:bg-[#0F1420]">
          <div className="relative flex h-9 w-9 shrink-0 items-center justify-center">
            <OwlMascot mood={isMutedDnd ? 'sleeping_dnd' : mood} skin={avatarSkin} size={34} triggerGreetOnHover />
            <span
              className={cx(
                'absolute bottom-0 right-0 h-2 w-2 rounded-full ring-2 ring-white dark:ring-[#0F1420]',
                isMutedDnd ? 'bg-slate-400' : 'bg-emerald-500',
              )}
            />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <h3 className="truncate text-[13.5px] font-bold tracking-tight text-[#181C23] dark:text-white sm:text-[14px]">
                {assistantName}
              </h3>
              <span
                className={cx(
                  'shrink-0 rounded px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider',
                  isCyber
                    ? 'bg-cyan-500/12 text-cyan-700 dark:text-cyan-300'
                    : 'bg-rose-50 text-[#AB1F24] dark:bg-rose-500/20 dark:text-rose-300',
                )}
              >
                AI
              </span>
            </div>
            {(statusLabel || stepInfo) && (
              <p className="mt-0.5 truncate text-[10.5px] text-[#8A93A5] dark:text-slate-400" aria-live="polite">
                {statusLabel || (stepInfo ? `Bước ${stepInfo.step}/${stepInfo.max}` : '')}
              </p>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-0.5">
            <button
              type="button"
              disabled={streaming}
              onClick={() => {
                run.newSession()
                setHistoryOpen(false)
              }}
              title="Cuộc trò chuyện mới"
              aria-label="Cuộc trò chuyện mới"
              className="flex h-10 w-10 items-center justify-center rounded-lg text-[#5D6779] transition hover:bg-[#F1F3F5] hover:text-[#181C23] disabled:opacity-40 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white sm:h-8 sm:w-8"
            >
              <Plus className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => setHistoryOpen(p => !p)}
              title="Lịch sử trò chuyện"
              aria-label="Lịch sử trò chuyện"
              className={cx(
                'flex h-10 w-10 items-center justify-center rounded-lg text-[#5D6779] transition hover:bg-[#F1F3F5] hover:text-[#181C23] dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white sm:h-8 sm:w-8',
                historyOpen && 'bg-[#F1F3F5] text-[#AB1F24] dark:bg-slate-800 dark:text-rose-400',
              )}
            >
              <History className="h-4 w-4" />
            </button>

            <div ref={moreMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setMoreMenuOpen(v => !v)}
                title="Tùy chọn trợ lý"
                aria-label="Tùy chọn trợ lý"
                aria-expanded={moreMenuOpen}
                className={cx(
                  'flex h-10 w-10 items-center justify-center rounded-lg text-[#5D6779] transition hover:bg-[#F1F3F5] hover:text-[#181C23] dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white sm:h-8 sm:w-8',
                  moreMenuOpen && 'bg-[#F1F3F5] text-[#181C23] dark:bg-slate-800',
                )}
              >
                <MoreHorizontal className="h-4 w-4" />
              </button>

              {moreMenuOpen && (
                <div className="absolute right-0 top-[calc(100%+6px)] z-40 w-56 rounded-xl border border-[#e4e7ec] bg-white p-1.5 shadow-[0_14px_36px_-8px_rgba(15,23,42,0.18)] dark:border-slate-700 dark:bg-[#151C2C]">
                  <button
                    type="button"
                    onClick={() => {
                      toggleMutedDnd()
                      setMoreMenuOpen(false)
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[#181C23] transition hover:bg-[#F1F3F5] dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <BellOff className={cx('h-3.5 w-3.5', isMutedDnd ? 'text-amber-500' : 'text-[#8A93A5]')} />
                    <span>{isMutedDnd ? 'Đánh thức Cú AI' : 'Chế độ Yên tĩnh (Ngủ)'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setMoreMenuOpen(false)
                      setShowSettings(true)
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[#181C23] transition hover:bg-[#F1F3F5] dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <Settings2 className="h-3.5 w-3.5 text-[#8A93A5]" />
                    <span>Cá nhân hóa trợ lý</span>
                  </button>

                  {onToggleExpand && (
                    <button
                      type="button"
                      onClick={() => {
                        onToggleExpand()
                        setMoreMenuOpen(false)
                      }}
                      className="hidden w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[#181C23] transition hover:bg-[#F1F3F5] dark:text-slate-200 dark:hover:bg-slate-800 sm:flex"
                    >
                      {isExpandedPanel ? (
                        <Shrink className="h-3.5 w-3.5 text-[#8A93A5]" />
                      ) : (
                        <Expand className="h-3.5 w-3.5 text-[#8A93A5]" />
                      )}
                      <span>{isExpandedPanel ? 'Thu gọn khung nổi' : 'Mở rộng Studio'}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setMoreMenuOpen(false)
                      onClose?.()
                      nav(getAssistantStudioPath(sessionId, loc.pathname))
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[#181C23] transition hover:bg-[#F1F3F5] dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <Maximize2 className="h-3.5 w-3.5 text-[#8A93A5]" />
                    <span>Mở giao diện toàn trang</span>
                  </button>
                </div>
              )}
            </div>

            {onClose && (
              <button
                type="button"
                onClick={onClose}
                title="Thu nhỏ khung chat"
                aria-label="Thu nhỏ khung chat"
                className="flex h-10 w-10 items-center justify-center rounded-lg text-[#5D6779] transition hover:bg-[#F1F3F5] hover:text-[#181C23] dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white sm:h-8 sm:w-8"
              >
                <Minimize2 className="h-4 w-4" />
              </button>
            )}
          </div>
        </header>

        {/* Status strip siêu gọn */}
        {showNoKeyStrip && (
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#e4e7ec] bg-rose-500/8 px-3.5 py-1.5 text-[11.5px] text-[#181C23] dark:border-slate-800 dark:bg-rose-500/12 dark:text-rose-200">
            <span className="min-w-0 flex-1 truncate">
              Trợ lý AI đang chờ Quản trị viên cấu hình API Key.
            </span>
          </div>
        )}

        {/* Drawer Lịch sử phiên */}
        {historyOpen && (
          <div
            onWheel={e => e.stopPropagation()}
            className="absolute inset-x-0 top-[48px] z-30 max-h-64 overflow-y-auto overscroll-contain border-b border-[#e4e7ec] bg-white/98 p-2.5 shadow-xl backdrop-blur-xl dark:border-slate-700 dark:bg-[#151C2C]/98"
          >
            <div className="mb-2 flex items-center justify-between px-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#8A93A5] dark:text-slate-400">
                Các cuộc trò chuyện gần đây
              </span>
              <button
                type="button"
                disabled={streaming}
                onClick={() => {
                  run.newSession()
                  setHistoryOpen(false)
                }}
                className="rounded-lg bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-[#AB1F24] transition hover:bg-rose-100 disabled:opacity-50 dark:bg-rose-500/15 dark:text-rose-300"
              >
                + Phiên mới
              </button>
            </div>
            {sessions.length === 0 ? (
              <p className="py-5 text-center text-xs text-[#8A93A5] dark:text-slate-400">
                Chưa có lịch sử phiên nào.
              </p>
            ) : (
              <div className="space-y-1">
                {sessions.map(s => (
                  <div
                    key={s.id}
                    className={cx(
                      'flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-xs transition',
                      s.id === sessionId
                        ? 'bg-rose-50 font-semibold text-[#AB1F24] dark:bg-rose-500/15 dark:text-rose-300'
                        : 'text-[#181C23] hover:bg-[#F1F3F5] dark:text-slate-200 dark:hover:bg-slate-800',
                    )}
                  >
                    <button
                      type="button"
                      disabled={streaming}
                      onClick={() => {
                        void run.openSession(s.id)
                        setHistoryOpen(false)
                      }}
                      className="min-w-0 flex-1 truncate text-left"
                    >
                      {s.title || 'Cuộc trò chuyện'}
                    </button>
                    <button
                      type="button"
                      disabled={streaming}
                      onClick={() => void handleDeleteSession(s.id)}
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[#8A93A5] transition hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400"
                      title="Xóa phiên"
                      aria-label={`Xóa phiên ${s.title}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Drag & Drop Backdrop */}
        {isDraggingOver && (
          <div className="pointer-events-none absolute inset-3 z-30 flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#AB1F24] bg-white/95 text-center shadow-2xl backdrop-blur-md dark:bg-[#0F1420]/95">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#AB1F24] text-white shadow-md">
              <ImagePlus className="h-7 w-7" />
            </div>
            <p className="mt-3 text-sm font-bold text-[#181C23] dark:text-white">
              Thả hình ảnh vào đây để {assistantName} phân tích
            </p>
            <p className="mt-1 text-xs text-[#8A93A5] dark:text-slate-400">Hỗ trợ PNG, JPG, WEBP, GIF, PDF (tối đa 8 MB)</p>
          </div>
        )}

        {/* Luồng Tin Nhắn */}
        <div
          ref={scrollRef}
          data-assistant-messages
          onScroll={handleScroll}
          onWheel={e => e.stopPropagation()}
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2.5 py-2.5 [scrollbar-width:thin] sm:px-3"
        >
          <div className={cx('mx-auto flex min-h-full w-full flex-col gap-2.5', isExpandedPanel ? 'max-w-3xl' : 'max-w-full')}>
            {bootstrapError && (
              <div className="my-auto flex flex-col items-center gap-2 py-8 text-center text-xs text-[#5D6779] dark:text-slate-300">
                <OwlMascot mood="warning" skin={avatarSkin} size={64} />
                <span>Chưa kết nối được máy chủ trợ lý AI của SkillBridge.</span>
                <button
                  type="button"
                  onClick={() => void refetchBootstrap()}
                  className="rounded-lg border border-[#e4e7ec] bg-white px-3 py-1.5 text-xs font-medium text-[#181C23] transition hover:bg-[#F1F3F5] dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  Thử lại
                </button>
              </div>
            )}

            {loadingSession && (
              <div className="flex justify-center py-6">
                <Loader2 className="h-5 w-5 animate-spin text-[#8A93A5]" />
              </div>
            )}

            {!bootstrapError && !loadingSession && messages.length === 0 && !streaming && (
              <div className="my-auto flex flex-col items-center py-1.5 text-center">
                <div className="mb-0.5 flex items-center justify-center">
                  <OwlMascot mood={displayHeroMood} skin={avatarSkin} size={80} triggerGreetOnHover={!isMutedDnd} />
                </div>
                <h4 className="text-[14.5px] font-bold tracking-tight text-[#181C23] dark:text-white">
                  Xin chào! Mình là {assistantName}
                </h4>
                <p className="mt-1 max-w-xs text-[11.5px] leading-relaxed text-[#5D6779] dark:text-slate-400">
                  {isMutedDnd
                    ? "Bé Cú đang tạm nghỉ ngơi. Nhấn 'Đánh thức Cú AI' hoặc nhập tin nhắn bất kỳ lúc nào nhé!"
                    : 'Mình có thể đọc màn hình, tra cứu nhanh và tự thao tác hỗ trợ bạn.'}
                </p>

                <div className="mx-auto mt-3 grid w-full max-w-lg grid-cols-1 gap-1.5">
                  {roleCards.map((card, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => void handleSend(card.prompt)}
                      className="group flex items-center gap-2 rounded-xl border border-[#e4e7ec] bg-white px-2.5 py-2 text-left transition hover:border-rose-400 hover:bg-[#F1F3F5]/50 dark:border-slate-800 dark:bg-[#151C2C] dark:hover:border-rose-500/50 dark:hover:bg-slate-800/80"
                    >
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-[#AB1F24] transition group-hover:bg-[#AB1F24] group-hover:text-white dark:bg-rose-500/15 dark:text-rose-300 dark:group-hover:text-white">
                        <Sparkles className="h-3 w-3" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-[11.5px] font-semibold leading-snug text-[#181C23] dark:text-white">
                          {card.label}
                        </p>
                        <p className="mt-0.5 line-clamp-1 text-[10.5px] leading-snug text-[#8A93A5] dark:text-slate-400">
                          {card.prompt}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((msg, msgIdx) => {
              const isUser = msg.role === 'USER'
              const attachments = msg.attachments ?? []
              const isLastMessage = msgIdx === messages.length - 1

              return (
                <div key={msg.id} data-message-role={msg.role} className={cx('group flex flex-col gap-0.5', isUser ? 'items-end' : 'items-start')}>
                  <div className={cx('flex max-w-[92%] items-end gap-1.5 sm:max-w-[88%]', isUser ? 'flex-row-reverse' : 'flex-row')}>
                    {!isUser && (
                      <div className="hidden h-7 w-7 shrink-0 items-center justify-center sm:flex">
                        <OwlMascot
                          mood={msg.mascotMood === 'celebrating' ? 'celebrating' : 'idle'}
                          skin={avatarSkin}
                          size={26}
                          trackCursor={false}
                        />
                      </div>
                    )}

                    <div
                      className={cx(
                        'min-w-0 rounded-2xl px-3 py-2',
                        isUser
                          ? 'rounded-br-sm bg-[#AB1F24] text-white shadow-[0_4px_14px_-4px_rgba(171,31,36,0.35)]'
                          : 'rounded-bl-sm border border-[#e4e7ec] bg-white text-[#181C23] shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:border-slate-700/80 dark:bg-[#151C2C] dark:text-slate-100',
                      )}
                    >
                      <AttachmentGallery attachments={attachments} onPreviewImage={setLightboxImage} />

                      {isUser ? (
                        msg.content ? (
                          <p className="whitespace-pre-wrap break-words text-[13px] leading-relaxed [overflow-wrap:anywhere]">
                            {msg.content}
                          </p>
                        ) : null
                      ) : (
                        <>
                          <AiMarkdownView content={msg.content} />
                          <AiSavedToolTraceAccordion trace={msg.toolTrace} />
                          <AiInteractiveCards
                            cards={msg.interactiveCards}
                            onQuickReply={prompt => void handleSend(prompt)}
                            onActionResolved={() => {
                              if (sessionId) void run.openSession(sessionId)
                            }}
                          />
                          {isLastMessage && !streaming && asksKeepOrResetChoice(msg.content) && (
                            <KeepOrResetQuickButtons disabled={streaming} onPick={prompt => void handleSend(prompt)} />
                          )}
                          {msg.uiActions && <ActionLinks actions={msg.uiActions} />}
                        </>
                      )}
                    </div>
                  </div>

                  {!isUser && (
                    <div
                      className={cx(
                        'flex items-center gap-0.5 pl-1 text-[10.5px] text-[#8A93A5] transition-opacity dark:text-slate-400 sm:pl-9',
                        isLastMessage ? 'opacity-85 group-hover:opacity-100' : 'opacity-85 sm:opacity-0 sm:group-hover:opacity-100',
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard.writeText(msg.content)
                          setCopiedMsgId(msg.id)
                          window.setTimeout(() => setCopiedMsgId(null), 1500)
                        }}
                        className="flex h-9 w-9 items-center justify-center rounded-md transition hover:bg-[#F1F3F5] hover:text-[#181C23] dark:hover:bg-slate-800 dark:hover:text-white sm:h-auto sm:w-auto sm:p-1"
                        title="Sao chép phản hồi"
                      >
                        {copiedMsgId === msg.id ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => (voice.isSpeakingTts ? voice.stopSpeaking() : voice.speakText(msg.content))}
                        className="flex h-9 w-9 items-center justify-center rounded-md transition hover:bg-[#F1F3F5] hover:text-[#181C23] dark:hover:bg-slate-800 dark:hover:text-white sm:h-auto sm:w-auto sm:p-1"
                        title="Nghe phản hồi (TTS)"
                      >
                        {voice.isSpeakingTts ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                      </button>
                      {!msg.id.startsWith('local-') && (
                        <>
                          <button
                            type="button"
                            aria-label="Câu trả lời hữu ích"
                            onClick={() => sendFeedback(msg, 1)}
                            className={cx(
                              'flex h-9 w-9 items-center justify-center rounded-md transition hover:bg-emerald-500/10 hover:text-emerald-600 sm:h-auto sm:w-auto sm:p-1',
                              msg.feedbackRating === 1 && 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400',
                            )}
                            title="Hữu ích"
                          >
                            <ThumbsUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            aria-label="Câu trả lời chưa tốt"
                            onClick={() => sendFeedback(msg, -1)}
                            className={cx(
                              'flex h-9 w-9 items-center justify-center rounded-md transition hover:bg-rose-500/10 hover:text-rose-600 sm:h-auto sm:w-auto sm:p-1',
                              msg.feedbackRating === -1 && 'bg-rose-500/12 text-[#AB1F24] dark:text-rose-400',
                            )}
                            title="Chưa tốt"
                          >
                            <ThumbsDown className="h-3.5 w-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>
              )
            })}

            {streaming && (
              <div className="space-y-2">
                {steps.length > 0 && (
                  <AiLiveAgentStepsCard steps={steps} stepInfo={stepInfo} statusLabel={statusLabel} />
                )}
                {!streamingText && !run.prompt && !run.serverAction ? (
                  <ThinkingStageShowcase skin={avatarSkin} assistantName={assistantName} mood={mood} statusLabel={statusLabel} />
                ) : (streamingText || liveCards.length > 0) ? (
                  <div className="flex items-end gap-1.5">
                    <div className="hidden h-7 w-7 shrink-0 items-center justify-center sm:flex">
                      <OwlMascot mood="speaking" skin={avatarSkin} size={26} trackCursor={false} />
                    </div>
                    <div className="max-w-[92%] min-w-0 rounded-2xl rounded-bl-sm border border-[#e4e7ec] bg-white px-3 py-2 shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:border-slate-700/80 dark:bg-[#151C2C] sm:max-w-[88%]">
                      {streamingText && <AiMarkdownView content={streamingText} />}
                      {liveCards.length > 0 && (
                        <AiInteractiveCards cards={liveCards} onQuickReply={prompt => void handleSend(prompt)} />
                      )}
                    </div>
                  </div>
                ) : null}
              </div>
            )}

            <AgentPrompts />
          </div>
        </div>

        {/* Unified Multimodal Composer */}
        <div className="relative shrink-0 border-t border-[#e4e7ec] bg-white px-2.5 pb-[max(0.55rem,env(safe-area-inset-bottom,0px))] pt-1.5 dark:border-slate-800 dark:bg-[#0F1420] sm:px-3">
          {!isNearBottom && (messages.length > 0 || streaming) && (
            <button
              type="button"
              onClick={scrollToBottom}
              aria-label="Cuộn xuống tin nhắn mới nhất"
              title="Cuộn xuống dưới"
              className="absolute -top-12 left-1/2 z-20 flex h-10 w-10 -translate-x-1/2 items-center justify-center rounded-full border border-[#e4e7ec] bg-white text-[#181C23] shadow-md transition hover:bg-[#F1F3F5] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 sm:-top-10 sm:h-8 sm:w-8"
            >
              <ArrowDown className="h-4 w-4" />
            </button>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif,application/pdf"
            multiple
            className="hidden"
            onChange={e => {
              const files = Array.from(e.target.files ?? [])
              if (files.length > 0) void uploadFiles(files)
              e.target.value = ''
            }}
          />

          <div className="rounded-2xl border border-[#e4e7ec] bg-[#F8F9FB] transition focus-within:border-rose-400 focus-within:bg-white focus-within:ring-2 focus-within:ring-rose-500/15 dark:border-slate-700/80 dark:bg-[#151C2C] dark:focus-within:border-rose-500/60 dark:focus-within:bg-[#151C2C]">
            {voice.isVoiceListening && (
              <div className="flex items-center justify-between gap-2 border-b border-[#ECEEF2] px-3 py-1.5 text-xs text-[#181C23] dark:border-slate-800 dark:text-slate-200">
                <span className="flex min-w-0 items-center gap-1.5 truncate font-medium">
                  <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-[#AB1F24]" />
                  {voice.interimTranscript || 'Đang lắng nghe tiếng Việt...'}
                </span>
                <button
                  type="button"
                  onClick={voice.stopListening}
                  className="shrink-0 font-semibold text-[#AB1F24] hover:underline dark:text-rose-400"
                >
                  Dừng
                </button>
              </div>
            )}

            {pendingUploads.length > 0 && (
              <div className="flex items-center gap-2 overflow-x-auto border-b border-[#ECEEF2] px-2.5 py-2 scrollbar-none dark:border-slate-800">
                {pendingUploads.map(item => {
                  const isPdf = item.mimeType === 'application/pdf'
                  return (
                    <div
                      key={item.localId}
                      className={cx(
                        'group relative h-14 shrink-0 overflow-hidden rounded-xl border border-[#e4e7ec] bg-white shadow-2xs dark:border-slate-700 dark:bg-slate-800',
                        isPdf ? 'flex w-36 items-center gap-2 px-2.5 pr-6' : 'w-14',
                      )}
                    >
                      {isPdf ? (
                        <>
                          <FileText className="h-5 w-5 shrink-0 text-[#AB1F24] dark:text-rose-400" />
                          <span className="truncate text-[11px] font-medium text-[#181C23] dark:text-slate-200">
                            {item.fileName}
                          </span>
                        </>
                      ) : (
                        <img
                          src={item.previewUrl}
                          alt={item.fileName}
                          className={cx('h-full w-full object-cover transition', item.uploading && 'opacity-55 blur-[1px]')}
                        />
                      )}
                      {item.uploading && (
                        <div className="absolute inset-0 flex items-center justify-center bg-black/30">
                          <Loader2 className="h-4 w-4 animate-spin text-white" />
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => removeUpload(item.localId)}
                        aria-label={`Bỏ tệp ${item.fileName}`}
                        className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-zinc-900/80 text-white shadow transition hover:bg-rose-600 sm:h-4.5 sm:w-4.5"
                      >
                        <X className="h-3.5 w-3.5 sm:h-2.5 sm:w-2.5" />
                      </button>
                    </div>
                  )
                })}
              </div>
            )}

            <div className="flex items-end gap-1.5 px-2 py-1.5">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={streaming || pendingUploads.length >= 4}
                title="Gửi hình ảnh (hoặc dán Ctrl+V / kéo thả)"
                aria-label="Đính kèm hình ảnh"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[#5D6779] transition hover:bg-[#F1F3F5] hover:text-rose-600 disabled:opacity-40 dark:text-slate-300 dark:hover:bg-slate-800 sm:h-8 sm:w-8"
              >
                <ImagePlus className="h-4 w-4" />
              </button>

              {(voice.isSupported || voice.isVoiceListening) && (
                <button
                  type="button"
                  onClick={voice.startListening}
                  disabled={streaming}
                  title={voice.isVoiceListening ? 'Tắt Micro' : 'Nói chuyện bằng giọng Tiếng Việt'}
                  aria-label="Nói chuyện bằng giọng nói"
                  className={cx(
                    'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition sm:h-8 sm:w-8',
                    voice.isVoiceListening
                      ? 'animate-pulse bg-[#AB1F24] text-white'
                      : 'text-[#5D6779] hover:bg-[#F1F3F5] hover:text-rose-600 dark:text-slate-300 dark:hover:bg-slate-800',
                  )}
                >
                  {voice.isVoiceListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                </button>
              )}

              <textarea
                ref={textareaRef}
                rows={1}
                value={draft}
                aria-label="Nhắn cho Cú Trí Tuệ"
                onChange={e => setDraft(e.target.value)}
                onPaste={e => {
                  const items = Array.from(e.clipboardData?.items ?? [])
                  const imgFiles = items
                    .filter(it => it.kind === 'file' && it.type.startsWith('image/'))
                    .map(it => it.getAsFile())
                    .filter((f): f is File => Boolean(f))
                  if (imgFiles.length > 0) {
                    e.preventDefault()
                    void uploadFiles(imgFiles)
                  }
                }}
                onKeyDown={e => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault()
                    if (isImeConfirmEnter(e)) return
                    void handleSend()
                  }
                }}
                placeholder={streaming ? 'Cú đang làm việc... (Esc để dừng)' : 'Nhắn tin hoặc gửi ảnh... (Ctrl+J)'}
                className={cx(
                  'no-focus-ring max-h-28 min-h-[36px] flex-1 resize-none border-0 bg-transparent px-1 py-1.5 text-[16px] leading-[22px] text-[#181C23] outline-none placeholder:truncate placeholder:text-[#8A93A5] dark:text-white dark:placeholder:text-slate-500 sm:min-h-[34px] sm:py-1 sm:text-[13.5px]',
                  draft.length < 90 && !draft.includes('\n') ? 'overflow-y-hidden' : 'overflow-y-auto',
                )}
              />

              {streaming ? (
                <button
                  type="button"
                  onClick={() => run.stop()}
                  title="Dừng trả lời"
                  aria-label="Dừng trả lời"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-zinc-800 text-white transition hover:bg-zinc-900 dark:bg-slate-700 sm:h-8 sm:w-8"
                >
                  <Square className="h-3.5 w-3.5 fill-current" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleSend()}
                  disabled={!canSend}
                  title="Gửi tin nhắn"
                  aria-label="Gửi tin nhắn"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#AB1F24] text-white shadow-xs transition hover:bg-[#8E191E] active:scale-95 disabled:bg-zinc-200 disabled:text-zinc-400 disabled:shadow-none dark:disabled:bg-slate-800 dark:disabled:text-slate-600 sm:h-8 sm:w-8"
                >
                  <Send className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>

        {settingsModal}
        <AiImageLightbox image={lightboxImage} onClose={() => setLightboxImage(null)} />
      </div>
    )
  }

  // ==================== CHẾ ĐỘ TOÀN TRANG STUDIO (giống 100% SkillBridge AiChatGptStudio) ====================
  const isEmptyHero = messages.length === 0 && !streaming && !loadingSession && !bootstrapError

  const handleStartNewChat = () => {
    setMobileRailOpen(false)
    run.newSession()
    setSearchParams({}, { replace: true })
    requestAnimationFrame(() => textareaRef.current?.focus())
  }

  const handleSelectSession = (id: string) => {
    setMobileRailOpen(false)
    setSearchParams({ session: id }, { replace: true })
    void run.openSession(id)
  }

  const composerElement = (
    <form
      onSubmit={(e: FormEvent) => {
        e.preventDefault()
        if (!streaming) void handleSend()
      }}
      className="w-full rounded-[26px] border border-zinc-200/90 bg-white shadow-[0_2px_16px_-2px_rgba(15,23,42,0.06)] transition-[border-color,box-shadow] focus-within:border-zinc-300 focus-within:shadow-[0_6px_24px_-4px_rgba(15,23,42,0.1)] dark:border-slate-700/80 dark:bg-[#161D2F] dark:focus-within:border-slate-600"
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif,application/pdf"
        multiple
        className="hidden"
        onChange={e => {
          const files = Array.from(e.target.files ?? [])
          if (files.length > 0) void uploadFiles(files)
          e.target.value = ''
        }}
      />

      {voice.isVoiceListening && (
        <div className="flex items-center justify-between gap-2 border-b border-zinc-100 px-4 py-2 text-xs text-zinc-700 dark:border-slate-800 dark:text-slate-200">
          <span className="flex min-w-0 items-center gap-2 truncate font-medium">
            <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-rose-600" />
            {voice.interimTranscript || 'Đang lắng nghe giọng nói tiếng Việt...'}
          </span>
          <button
            type="button"
            onClick={voice.stopListening}
            className="shrink-0 font-semibold text-rose-600 hover:underline dark:text-rose-400"
          >
            Dừng
          </button>
        </div>
      )}

      {pendingUploads.length > 0 && (
        <div className="flex items-center gap-2.5 overflow-x-auto border-b border-zinc-100 px-3.5 py-2.5 scrollbar-none dark:border-slate-800">
          {pendingUploads.map(item => {
            const isPdf = item.mimeType === 'application/pdf'
            return (
              <div
                key={item.localId}
                className={cx(
                  'group relative h-14 shrink-0 overflow-hidden rounded-xl border border-zinc-200 bg-zinc-50 dark:border-slate-700 dark:bg-slate-800',
                  isPdf ? 'flex w-40 items-center gap-2 px-2.5 pr-6' : 'w-14',
                )}
              >
                {isPdf ? (
                  <>
                    <FileText className="h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400" />
                    <span className="truncate text-xs font-medium text-zinc-700 dark:text-slate-200">
                      {item.fileName}
                    </span>
                  </>
                ) : (
                  <img
                    src={item.previewUrl}
                    alt={item.fileName}
                    className={cx('h-full w-full object-cover transition', item.uploading && 'opacity-55 blur-[1px]')}
                  />
                )}
                {item.uploading && (
                  <div className="absolute inset-0 flex items-center justify-center bg-black/30">
                    <Loader2 className="h-4 w-4 animate-spin text-white" />
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => removeUpload(item.localId)}
                  aria-label={`Bỏ tệp ${item.fileName}`}
                  className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-zinc-900/80 text-white shadow transition hover:bg-zinc-950"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            )
          })}
        </div>
      )}

      <div className="px-3.5 pb-1 pt-2.5 sm:px-4 sm:pb-1.5 sm:pt-3">
        <label htmlFor={composerId} className="sr-only">
          Nhập câu hỏi hoặc yêu cầu cho Cú Trí Tuệ
        </label>
        <textarea
          id={composerId}
          ref={textareaRef}
          rows={1}
          value={draft}
          onChange={e => setDraft(e.target.value)}
          onPaste={e => {
            const items = Array.from(e.clipboardData?.items ?? [])
            const imgFiles = items
              .filter(it => it.kind === 'file' && it.type.startsWith('image/'))
              .map(it => it.getAsFile())
              .filter((f): f is File => Boolean(f))
            if (imgFiles.length > 0) {
              e.preventDefault()
              void uploadFiles(imgFiles)
            }
          }}
          onKeyDown={e => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              if (isImeConfirmEnter(e)) return
              if (canSend) void handleSend()
            }
          }}
          placeholder={`Hỏi ${assistantName} bất cứ điều gì hoặc gửi ảnh...`}
          className={cx(
            'no-focus-ring max-h-[168px] min-h-[36px] w-full resize-none border-0 bg-transparent py-0.5 text-[16px] leading-[1.45] text-zinc-900 outline-none placeholder:text-zinc-400 dark:text-slate-100 dark:placeholder:text-slate-500 sm:min-h-[44px] sm:py-1 sm:text-[15px] sm:leading-[1.55]',
            draft.length < 95 && !draft.includes('\n') ? 'overflow-y-hidden' : 'overflow-y-auto',
          )}
        />
      </div>

      <div className="flex items-center justify-between gap-2 px-3 pb-2 pt-0.5 sm:pb-2.5">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={streaming || pendingUploads.length >= 4}
            title="Đính kèm hình ảnh (kéo thả hoặc dán Ctrl+V)"
            aria-label="Đính kèm hình ảnh"
            className="flex h-10 w-10 items-center justify-center rounded-full text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-900 disabled:opacity-40 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white sm:h-8.5 sm:w-8.5"
          >
            <ImagePlus className="h-[18px] w-[18px]" />
          </button>

          {(voice.isSupported || voice.isVoiceListening) && (
            <button
              type="button"
              onClick={voice.startListening}
              disabled={streaming}
              title={voice.isVoiceListening ? 'Tắt Micro' : 'Nhập liệu bằng giọng nói Tiếng Việt'}
              aria-label={voice.isVoiceListening ? 'Tắt micro giọng nói' : 'Nhập bằng giọng nói'}
              className={cx(
                'flex h-10 w-10 items-center justify-center rounded-full transition sm:h-8.5 sm:w-8.5',
                voice.isVoiceListening
                  ? 'animate-pulse bg-zinc-900 text-white dark:bg-white dark:text-slate-900'
                  : 'text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white',
              )}
            >
              {voice.isVoiceListening ? <MicOff className="h-[18px] w-[18px]" /> : <Mic className="h-[18px] w-[18px]" />}
            </button>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          <span className="hidden text-[11px] text-zinc-400 dark:text-slate-500 sm:inline">
            Enter gửi · Shift+Enter xuống dòng
          </span>

          {streaming ? (
            <button
              type="button"
              onClick={() => run.stop()}
              title="Dừng trả lời"
              aria-label="Dừng trả lời"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-white transition hover:bg-zinc-700 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-200 sm:h-9 sm:w-9"
            >
              <Square className="h-3.5 w-3.5 fill-current" />
            </button>
          ) : (
            <button
              type="submit"
              disabled={!canSend}
              title="Gửi tin nhắn"
              aria-label="Gửi tin nhắn"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-white transition hover:bg-zinc-800 active:scale-95 disabled:bg-zinc-200 disabled:text-zinc-400 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-200 dark:disabled:bg-slate-800 dark:disabled:text-slate-600 sm:h-9 sm:w-9"
            >
              <ArrowUp className="h-4.5 w-4.5" strokeWidth={2.25} />
            </button>
          )}
        </div>
      </div>
    </form>
  )

  const sidebarContent = (
    <div className="flex h-full min-h-0 flex-col bg-[#F9FAFB] dark:bg-[#0C101B]">
      <div className="shrink-0 space-y-2 p-3">
        <button
          type="button"
          disabled={streaming}
          onClick={handleStartNewChat}
          className="flex w-full items-center justify-between rounded-xl border border-zinc-200/90 bg-white px-3 py-2 text-[13px] font-semibold text-zinc-900 shadow-2xs transition hover:bg-zinc-50 disabled:opacity-50 dark:border-slate-800 dark:bg-[#141B2B] dark:text-white dark:hover:bg-slate-800"
        >
          <span className="flex items-center gap-2">
            <SquarePen className="h-4 w-4 text-zinc-700 dark:text-slate-300" />
            <span>Đoạn chat mới</span>
          </span>
        </button>

        <div className="flex items-center gap-2 rounded-xl border border-zinc-200/70 bg-white/80 px-2.5 py-1.5 focus-within:border-zinc-300 focus-within:bg-white dark:border-slate-800 dark:bg-[#141B2B]/80 dark:focus-within:border-slate-700">
          <Search className="h-3.5 w-3.5 shrink-0 text-zinc-400" aria-hidden />
          <input
            type="text"
            value={historyFilter}
            onChange={e => setHistoryFilter(e.target.value)}
            placeholder="Tìm đoạn chat..."
            aria-label="Tìm kiếm lịch sử đoạn chat AI"
            className="no-focus-ring w-full min-w-0 bg-transparent text-[12.5px] text-zinc-800 outline-none placeholder:text-zinc-400 dark:text-slate-200 dark:placeholder:text-slate-500"
          />
          {historyFilter && (
            <button
              type="button"
              aria-label="Xóa từ khóa tìm kiếm"
              onClick={() => setHistoryFilter('')}
              className="text-zinc-400 hover:text-zinc-700 dark:hover:text-slate-200"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2.5 pb-3 [scrollbar-width:thin]">
        {groupedSessions.length === 0 ? (
          <div className="px-3 py-10 text-center">
            <p className="text-[12.5px] font-medium text-zinc-500 dark:text-slate-400">
              {historyFilter ? 'Không tìm thấy đoạn chat phù hợp.' : 'Chưa có lịch sử đoạn chat.'}
            </p>
            <p className="mt-1 text-[11.5px] text-zinc-400 dark:text-slate-500">
              Bắt đầu đặt câu hỏi để lưu vào danh sách.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {groupedSessions.map(group => (
              <div key={group.label}>
                <p className="px-2 pb-1 text-[11px] font-semibold text-zinc-400 dark:text-slate-500">
                  {group.label}
                </p>
                <div className="space-y-0.5">
                  {group.items.map(s => (
                    <SessionRow
                      key={s.id}
                      session={s}
                      active={s.id === sessionId}
                      disabled={streaming}
                      onSelect={() => handleSelectSession(s.id)}
                      onRename={title => handleRenameSession(s.id, title)}
                      onDelete={() => handleDeleteSession(s.id)}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="shrink-0 space-y-1 border-t border-zinc-200/80 p-2.5 dark:border-slate-800">
        <button
          type="button"
          onClick={() => {
            setMobileRailOpen(false)
            setShowSettings(true)
          }}
          className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-[12.5px] font-medium text-zinc-700 transition hover:bg-zinc-200/60 dark:text-slate-300 dark:hover:bg-slate-800/80"
        >
          <SlidersHorizontal className="h-4 w-4 text-zinc-500 dark:text-slate-400" />
          <span className="truncate">Cá nhân hóa trợ lý</span>
        </button>
        <button
          type="button"
          onClick={toggleMutedDnd}
          className="flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-[12.5px] font-medium text-zinc-700 transition hover:bg-zinc-200/60 dark:text-slate-300 dark:hover:bg-slate-800/80"
        >
          <span className="flex items-center gap-2.5">
            <BellOff className={cx('h-4 w-4', isMutedDnd ? 'text-amber-500' : 'text-zinc-500 dark:text-slate-400')} />
            <span>{isMutedDnd ? 'Đang ngủ yên tĩnh' : 'Chế độ Yên tĩnh'}</span>
          </span>
          <span
            className={cx(
              'rounded-md px-1.5 py-0.5 text-[10px] font-semibold',
              isMutedDnd
                ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                : 'bg-zinc-200/70 text-zinc-600 dark:bg-slate-800 dark:text-slate-400',
            )}
          >
            {isMutedDnd ? 'Bật' : 'Tắt'}
          </span>
        </button>
      </div>
    </div>
  )

  return (
    <div
      data-ai-assistant-root
      {...dragHandlers}
      className="relative flex h-full min-h-0 w-full flex-1 overflow-hidden bg-white text-zinc-900 dark:bg-[#0F1420] dark:text-slate-100"
    >
      <aside
        aria-label="Lịch sử trò chuyện AI"
        className={cx(
          'hidden shrink-0 overflow-hidden transition-[width] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] md:block',
          railOpen ? 'w-[264px] border-r border-zinc-200/80 dark:border-slate-800' : 'w-0 border-r-0',
        )}
      >
        <div className="h-full w-[264px]">{sidebarContent}</div>
      </aside>

      {mobileRailOpen && (
        <div role="dialog" aria-modal="true" aria-label="Lịch sử đoạn chat AI" className="fixed inset-0 z-[90] md:hidden">
          <div className="absolute inset-0 bg-zinc-950/40 backdrop-blur-[1px]" onClick={() => setMobileRailOpen(false)} aria-hidden />
          <div className="relative flex h-full w-[280px] max-w-[85vw] flex-col border-r border-zinc-200 bg-[#F9FAFB] shadow-2xl dark:border-slate-800 dark:bg-[#0C101B]">
            <div className="flex items-center justify-between border-b border-zinc-200/80 px-3.5 py-3 dark:border-slate-800">
              <span className="text-[13px] font-bold text-zinc-900 dark:text-white">Lịch sử trò chuyện</span>
              <button
                type="button"
                aria-label="Đóng lịch sử trò chuyện"
                onClick={() => setMobileRailOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-200/70 dark:text-slate-400 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="min-h-0 flex-1">{sidebarContent}</div>
          </div>
        </div>
      )}

      <div className="relative flex min-w-0 flex-1 flex-col bg-white dark:bg-[#0F1420]">
        <header className="flex h-13 shrink-0 items-center justify-between gap-2 border-b border-zinc-100 px-3 dark:border-slate-800/80 sm:px-5">
          <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={toggleDesktopRail}
              aria-label={railOpen ? 'Ẩn thanh lịch sử' : 'Hiện thanh lịch sử'}
              title={railOpen ? 'Ẩn thanh lịch sử' : 'Hiện thanh lịch sử'}
              className="hidden h-9 w-9 items-center justify-center rounded-xl text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white md:flex"
            >
              <PanelLeft className="h-[18px] w-[18px]" />
            </button>

            <button
              type="button"
              onClick={() => setMobileRailOpen(true)}
              aria-label="Mở lịch sử đoạn chat"
              className="flex h-11 w-11 items-center justify-center rounded-xl text-zinc-600 transition hover:bg-zinc-100 dark:text-slate-300 dark:hover:bg-slate-800 md:hidden"
            >
              <PanelLeft className="h-[18px] w-[18px]" />
            </button>

            {!railOpen && (
              <button
                type="button"
                disabled={streaming}
                onClick={handleStartNewChat}
                aria-label="Đoạn chat mới"
                title="Đoạn chat mới"
                className="hidden h-9 w-9 items-center justify-center rounded-xl text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white md:flex"
              >
                <SquarePen className="h-[18px] w-[18px]" />
              </button>
            )}

            <div className="flex min-w-0 items-center gap-2 rounded-xl px-1.5 py-1">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center">
                <OwlMascot mood={isMutedDnd ? 'sleeping_dnd' : mood} skin={avatarSkin} size={26} triggerGreetOnHover />
              </div>
              <span className="truncate text-[14.5px] font-semibold tracking-tight text-zinc-900 dark:text-white">
                {assistantName}
              </span>
              <span className="hidden rounded-full border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-[11px] font-medium text-zinc-500 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-400 sm:inline-block">
                {roleLabel}
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 md:hidden">
            <button
              type="button"
              disabled={streaming}
              onClick={handleStartNewChat}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-zinc-200/90 bg-white px-3 py-1.5 text-[12px] font-medium text-zinc-700 transition hover:bg-zinc-50 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200"
            >
              <SquarePen className="h-3.5 w-3.5" />
              <span>Mới</span>
            </button>
          </div>
        </header>

        {showNoKeyStrip && (
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-zinc-200 bg-amber-50/70 px-4 py-2 text-[12px] text-amber-950 dark:border-slate-800 dark:bg-amber-950/30 dark:text-amber-200">
            <span className="truncate">
              Trợ lý AI đang chờ Quản trị viên SkillBridge cấu hình API Key hoạt động.
            </span>
          </div>
        )}

        {isDraggingOver && (
          <div className="pointer-events-none absolute inset-4 z-30 flex flex-col items-center justify-center rounded-3xl border-2 border-dashed border-zinc-400 bg-white/95 text-center shadow-2xl backdrop-blur-md dark:border-slate-500 dark:bg-[#0F1420]/95">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-zinc-900 text-white shadow-md dark:bg-white dark:text-slate-900">
              <ImagePlus className="h-7 w-7" />
            </div>
            <p className="mt-3 text-sm font-bold text-zinc-900 dark:text-white">
              Thả hình ảnh vào đây để {assistantName} phân tích
            </p>
            <p className="mt-1 text-xs text-zinc-500 dark:text-slate-400">Hỗ trợ PNG, JPG, WEBP, GIF, PDF (tối đa 8 MB)</p>
          </div>
        )}

        {bootstrapError ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center text-sm text-zinc-600 dark:text-slate-300">
            <OwlMascot mood="warning" skin={avatarSkin} size={76} />
            <p>Chưa kết nối được máy chủ trợ lý AI của SkillBridge.</p>
            <button
              type="button"
              onClick={() => void refetchBootstrap()}
              className="rounded-xl border border-zinc-200 bg-white px-4 py-2 text-xs font-semibold text-zinc-900 transition hover:bg-zinc-50 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              Thử lại
            </button>
          </div>
        ) : isEmptyHero ? (
          <div className="flex min-h-0 flex-1 flex-col items-center justify-start overflow-y-auto overscroll-contain px-3.5 py-3 sm:px-6 sm:py-6">
            <div className="my-auto flex w-full max-w-[740px] flex-col items-center text-center">
              <div className="mb-1 flex shrink-0 items-center justify-center sm:mb-2">
                <OwlMascot mood={displayHeroMood} skin={avatarSkin} size={84} triggerGreetOnHover={!isMutedDnd} />
              </div>
              <h2 className="text-[18px] font-semibold leading-tight tracking-tight text-balance text-zinc-900 dark:text-white sm:text-[26px]">
                Hôm nay mình giúp gì được cho bạn?
              </h2>
              <p className="mt-1 max-w-lg text-[12px] leading-snug text-pretty text-zinc-500 dark:text-slate-400 sm:mt-1.5 sm:text-[13.5px] sm:leading-relaxed">
                {isMutedDnd
                  ? 'Bé Cú đang nghỉ ngơi yên tĩnh. Gửi tin nhắn bất kỳ khi bạn cần nhé!'
                  : 'Hỏi đáp dữ liệu thực tế trên DNTU TeamWorkspace & SkillBridge, phân tích ảnh chụp màn hình hoặc nhờ Cú tự thao tác trực tiếp.'}
              </p>

              <div className="mt-3 w-full text-left sm:mt-6">{composerElement}</div>

              <div className="mt-2.5 grid w-full grid-cols-1 gap-1.5 sm:mt-5 sm:grid-cols-2 sm:gap-2">
                {roleCards.map((card, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => void handleSend(card.prompt)}
                    className="group flex items-start gap-2.5 rounded-2xl border border-zinc-200/90 bg-white px-3 py-2 text-left transition hover:border-zinc-300 hover:bg-zinc-50/90 dark:border-slate-800 dark:bg-[#151C2C] dark:hover:border-slate-700 dark:hover:bg-slate-800/80 sm:gap-3 sm:px-3.5 sm:py-3"
                  >
                    <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-zinc-100 text-zinc-600 transition group-hover:bg-zinc-900 group-hover:text-white dark:bg-slate-800 dark:text-slate-300 dark:group-hover:bg-white dark:group-hover:text-slate-900">
                      <Sparkles className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-semibold leading-snug text-zinc-900 dark:text-white">
                        {card.label}
                      </p>
                      <p className="mt-0.5 line-clamp-1 text-[12px] text-zinc-500 dark:text-slate-400">
                        {card.prompt}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <>
            <div
              ref={scrollRef}
              data-assistant-messages
              onScroll={handleScroll}
              onWheel={e => e.stopPropagation()}
              className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-5 [scrollbar-gutter:stable] [scrollbar-width:thin] sm:px-6"
            >
              <div className="mx-auto flex w-full max-w-[760px] flex-col gap-6 pb-4">
                {loadingSession && (
                  <div className="flex justify-center py-8">
                    <Loader2 className="h-5 w-5 animate-spin text-zinc-400" />
                  </div>
                )}

                {messages.map((msg, idx) => {
                  const isUser = msg.role === 'USER'
                  const attachments = msg.attachments ?? []
                  const isLatestAssistant = !isUser && idx === messages.length - 1

                  if (isUser) {
                    return (
                      <div key={msg.id} data-message-role={msg.role} className="flex flex-col items-end gap-2">
                        <AttachmentGallery attachments={attachments} studioMode onPreviewImage={setLightboxImage} />
                        {msg.content && (
                          <div className="max-w-[82%] rounded-[22px] bg-[#F4F4F5] px-4 py-2.5 text-[14.5px] leading-[1.6] text-zinc-900 dark:bg-slate-800 dark:text-slate-100 sm:max-w-[76%]">
                            <p className="whitespace-pre-wrap break-words [overflow-wrap:anywhere]">{msg.content}</p>
                          </div>
                        )}
                      </div>
                    )
                  }

                  return (
                    <div key={msg.id} data-message-role={msg.role} className="group flex items-start gap-2.5 sm:gap-3.5">
                      <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center">
                        <OwlMascot
                          mood={msg.mascotMood === 'celebrating' ? 'celebrating' : 'idle'}
                          skin={avatarSkin}
                          size={26}
                          trackCursor={false}
                        />
                      </div>

                      <div className="min-w-0 flex-1 space-y-2.5">
                        <AiMarkdownView content={msg.content} className="text-[14.5px] leading-[1.7] text-zinc-900 dark:text-slate-100" />
                        <AiSavedToolTraceAccordion trace={msg.toolTrace} />
                        <AiInteractiveCards
                          cards={msg.interactiveCards}
                          onQuickReply={prompt => void handleSend(prompt)}
                          onActionResolved={() => {
                            if (sessionId) void run.openSession(sessionId)
                          }}
                        />
                        {isLatestAssistant && !streaming && asksKeepOrResetChoice(msg.content) && (
                          <KeepOrResetQuickButtons disabled={streaming} onPick={prompt => void handleSend(prompt)} />
                        )}
                        {msg.uiActions && <ActionLinks actions={msg.uiActions} />}

                        <div
                          className={cx(
                            'flex flex-wrap items-center gap-1 pt-0.5 text-zinc-500 transition-opacity dark:text-slate-400',
                            isLatestAssistant
                              ? 'opacity-100'
                              : 'opacity-100 sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100',
                          )}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              void navigator.clipboard.writeText(msg.content)
                              setCopiedMsgId(msg.id)
                              window.setTimeout(() => setCopiedMsgId(null), 1500)
                            }}
                            className="rounded-lg p-1.5 transition hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-slate-800 dark:hover:text-white"
                            title="Sao chép phản hồi"
                            aria-label="Sao chép phản hồi"
                          >
                            {copiedMsgId === msg.id ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                          </button>

                          <button
                            type="button"
                            onClick={() => (voice.isSpeakingTts ? voice.stopSpeaking() : voice.speakText(msg.content))}
                            className="rounded-lg p-1.5 transition hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-slate-800 dark:hover:text-white"
                            title="Nghe phản hồi"
                            aria-label="Nghe phản hồi"
                          >
                            {voice.isSpeakingTts ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                          </button>

                          {!msg.id.startsWith('local-') && (
                            <>
                              <button
                                type="button"
                                onClick={() => sendFeedback(msg, 1)}
                                className={cx(
                                  'rounded-lg p-1.5 transition hover:bg-emerald-500/10 hover:text-emerald-600',
                                  msg.feedbackRating === 1 && 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400',
                                )}
                                title="Hữu ích"
                                aria-label="Đánh giá hữu ích"
                              >
                                <ThumbsUp className="h-3.5 w-3.5" />
                              </button>

                              <button
                                type="button"
                                onClick={() => sendFeedback(msg, -1)}
                                className={cx(
                                  'rounded-lg p-1.5 transition hover:bg-rose-500/10 hover:text-rose-600',
                                  msg.feedbackRating === -1 && 'bg-rose-500/12 text-rose-600 dark:text-rose-400',
                                )}
                                title="Chưa tốt"
                                aria-label="Đánh giá chưa tốt"
                              >
                                <ThumbsDown className="h-3.5 w-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  )
                })}

                {streaming && (
                  <div className="space-y-2">
                    {steps.length > 0 && (
                      <AiLiveAgentStepsCard steps={steps} stepInfo={stepInfo} statusLabel={statusLabel} />
                    )}
                    {!streamingText && !run.prompt && !run.serverAction ? (
                      <ThinkingStageShowcase skin={avatarSkin} assistantName={assistantName} mood={mood} statusLabel={statusLabel} />
                    ) : (streamingText || liveCards.length > 0) ? (
                      <div className="flex items-start gap-2.5 sm:gap-3.5">
                        <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center">
                          <OwlMascot mood="speaking" skin={avatarSkin} size={26} trackCursor={false} />
                        </div>
                        <div className="min-w-0 flex-1 space-y-2.5">
                          {streamingText && (
                            <AiMarkdownView content={streamingText} className="text-[14.5px] leading-[1.7] text-zinc-900 dark:text-slate-100" />
                          )}
                          {liveCards.length > 0 && (
                            <AiInteractiveCards cards={liveCards} onQuickReply={prompt => void handleSend(prompt)} />
                          )}
                        </div>
                      </div>
                    ) : null}
                  </div>
                )}

                <AgentPrompts />
                <div className="h-2 w-full shrink-0" aria-hidden="true" />
              </div>
            </div>

            <div className="relative shrink-0 bg-white px-3 pb-[max(0.75rem,env(safe-area-inset-bottom,0px))] pt-1 dark:bg-[#0F1420] sm:px-6 sm:pb-3">
              {!isNearBottom && (
                <button
                  type="button"
                  onClick={scrollToBottom}
                  aria-label="Cuộn xuống tin nhắn mới nhất"
                  title="Cuộn xuống dưới"
                  className="absolute -top-13 left-1/2 z-20 flex h-10 w-10 -translate-x-1/2 items-center justify-center rounded-full border border-zinc-200 bg-white text-zinc-700 shadow-md transition hover:bg-zinc-50 hover:text-zinc-950 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 sm:-top-12 sm:h-8.5 sm:w-8.5"
                >
                  <ArrowDown className="h-4 w-4" />
                </button>
              )}

              <div className="mx-auto w-full max-w-[760px] space-y-2">
                {!streaming && quickChips.length > 0 && (
                  <div className="flex gap-1.5 overflow-x-auto pb-0.5 scrollbar-none">
                    {quickChips.slice(0, 3).map((chip, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => void handleSend(chip)}
                        title={chip}
                        className="max-w-[235px] shrink-0 truncate rounded-full border border-zinc-200 bg-white px-3 py-1 text-[11.5px] font-medium text-zinc-600 transition hover:border-zinc-300 hover:bg-zinc-50 hover:text-zinc-900 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300 dark:hover:bg-slate-800"
                      >
                        {chip}
                      </button>
                    ))}
                  </div>
                )}

                {composerElement}

                <p className="text-center text-[10.5px] leading-tight text-zinc-400 dark:text-slate-500 sm:text-[11px]">
                  <span className="sm:hidden">{assistantName} · Kiểm tra lại thông tin quan trọng.</span>
                  <span className="hidden sm:inline">
                    {assistantName} hỗ trợ phân tích &amp; thao tác theo phân quyền {roleLabel} · Hãy kiểm tra lại các thông tin quan trọng.
                  </span>
                </p>
              </div>
            </div>
          </>
        )}
      </div>

      {settingsModal}
      <AiImageLightbox image={lightboxImage} onClose={() => setLightboxImage(null)} />
    </div>
  )
}
