import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { BookOpen, Maximize2, Sparkles, Square, Wand2, X } from 'lucide-react'
import { useSkillBridgeCard } from '../skillbridge/SkillBridgeProjectCard'
import { isSkillBridgeMode } from '../../api/sb-mode'
import { cx } from '../../components/ui'
import { useAuth } from '../../stores/auth'
import { assistantApi } from './assistant.api'
import { AgentCursorOverlay } from './agent/AgentCursorOverlay'
import { useAgentCursor } from './agent/cursor'
import { setAgentNavigator, useAssistantRun } from './agent/run-store'
import { registerTwWorkspaceSurface } from './agent/twWorkspaceBridge'
import { AgentPrompts, AgentStepLog, AssistantPanel } from './AssistantPanel'
import { OwlMascot, preloadActiveChatClips } from './OwlMascot'

const PROJECT_ROUTE = /^\/([^/]+)\/projects\/([0-9a-f-]{20,})(?:\/|$)/i

/**
 * Chủ quản trợ lý toàn cục (gắn một lần cạnh AppShell) — đồng bộ 100% khung nổi & selection popover với SkillBridge.
 */
export function FloatingAiAssistantHost() {
  const { me } = useAuth()
  const loc = useLocation()
  const nav = useNavigate()
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [autoMinimizedForAgent, setAutoMinimizedForAgent] = useState(false)
  const [zenDoneNotice, setZenDoneNotice] = useState(false)
  const userOpenedDuringRunRef = useRef(false)
  const [isExpandedPanel, setIsExpandedPanel] = useState(false)
  const [isMutedDnd, setIsMutedDnd] = useState(false)
  const [selection, setSelection] = useState<{ text: string; x: number; y: number; placeBelow: boolean } | null>(null)
  const [inlineResult, setInlineResult] = useState<string | null>(null)
  const [inlineLoading, setInlineLoading] = useState(false)

  const streaming = useAssistantRun(s => s.streaming)
  const executing = useAssistantRun(s => s.executing)
  const runId = useAssistantRun(s => s.runId)
  const steps = useAssistantRun(s => s.steps)
  const mood = useAssistantRun(s => s.mood)
  const statusLabel = useAssistantRun(s => s.statusLabel)
  const hasPrompt = useAssistantRun(s => !!s.prompt || !!s.serverAction)
  const stepInfo = useAssistantRun(s => s.stepInfo)
  const scopeProjectId = useAssistantRun(s => s.scopeProjectId)
  const stop = useAssistantRun(s => s.stop)
  const send = useAssistantRun(s => s.send)
  const setScopeProjectId = useAssistantRun(s => s.setScopeProjectId)

  const enabled = Boolean(me) && isSkillBridgeMode()
  const onAssistantPage = /^\/[^/]+\/assistant\/?$/.test(loc.pathname)
  const hiddenRoute =
    onAssistantPage ||
    loc.pathname.startsWith('/login') ||
    loc.pathname.startsWith('/register') ||
    loc.pathname.startsWith('/sso') ||
    loc.pathname.startsWith('/share/') ||
    loc.pathname.startsWith('/intake/') ||
    loc.pathname.startsWith('/iot/shared/')

  // agent điều hướng qua router của ứng dụng (không tải lại trang)
  useEffect(() => {
    setAgentNavigator(path => nav(path))
    return () => setAgentNavigator(null)
  }, [nav])

  // ngữ cảnh dự án: project TeamWorkspace đang mở có liên kết đề tài SkillBridge không
  const match = PROJECT_ROUTE.exec(loc.pathname)
  const slug = match?.[1]
  const projectId = match?.[2]
  const { data: card } = useSkillBridgeCard(slug, projectId, enabled)
  useEffect(() => {
    setScopeProjectId(projectId && card?.linked && card.sbProjectId ? card.sbProjectId : null)
  }, [projectId, card, setScopeProjectId])

  useEffect(() => {
    if (!enabled || !slug || !projectId) return
    return registerTwWorkspaceSurface({
      slug,
      projectId,
      sbProjectId: card?.linked && card.sbProjectId ? card.sbProjectId : null,
      canCreateTasks: card?.canCreateTasks,
      canScheduleMeetings: card?.canScheduleMeetings,
      queryClient,
      navigate: path => nav(path),
    })
  }, [enabled, slug, projectId, card?.linked, card?.sbProjectId, card?.canCreateTasks, card?.canScheduleMeetings, queryClient, nav])

  const { data: bootstrap } = useQuery({
    queryKey: ['sb-ai-bootstrap'],
    queryFn: () => assistantApi.bootstrap(),
    enabled,
  })
  const selectionEnabled = bootstrap?.preferences?.enableSelectionPopover !== false
  const avatarSkin = bootstrap?.preferences?.avatarSkin ?? 'CLASSIC_OWL'
  const assistantName = bootstrap?.preferences?.assistantName ?? 'Cú Trí Tuệ'
  const cursorVisible = useAgentCursor(s => s.visible)

  useEffect(() => {
    if (streaming) {
      userOpenedDuringRunRef.current = false
      setZenDoneNotice(false)
    }
  }, [streaming])

  // Tự thu gọn khung chat thành HUD nhỏ khi Cú bắt đầu thao tác trực tiếp trên màn hình
  // (kể cả ngay sau khi bấm Cho phép ở hộp xác nhận), để người dùng thấy toàn bộ 3D/canvas.
  useEffect(() => {
    if ((executing || cursorVisible) && !hasPrompt && open && !userOpenedDuringRunRef.current) {
      setOpen(false)
      setAutoMinimizedForAgent(true)
      return
    }
    if (!streaming && autoMinimizedForAgent) {
      setAutoMinimizedForAgent(false)
      const inIotZen = Boolean(document.querySelector('[data-iot-zen="true"]'))
      if (inIotZen) {
        setZenDoneNotice(true)
      } else {
        setOpen(true)
      }
    }
  }, [executing, cursorVisible, hasPrompt, open, streaming, autoMinimizedForAgent])

  // Phím tắt toàn cục Ctrl+J / Cmd+J để bật/tắt khung chat nhanh giống SkillBridge
  useEffect(() => {
    if (!enabled || hiddenRoute) return
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'j') {
        e.preventDefault()
        setOpen(prev => {
          if (!prev) preloadActiveChatClips(avatarSkin)
          return !prev
        })
      } else if (e.key === 'Escape' && open && !streaming) {
        const hasModal = document.querySelector('[role="dialog"][aria-modal="true"]')
        if (!hasModal) setOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [avatarSkin, enabled, hiddenRoute, open, streaming])

  // bôi đen văn bản → trợ lý nhanh kiểu pill tối giống SkillBridge
  useEffect(() => {
    if (!enabled || hiddenRoute || !selectionEnabled) return
    const onMouseUp = (e: MouseEvent) => {
      if (!e.isTrusted) return
      const sel = window.getSelection()
      const text = sel?.toString().trim() ?? ''
      if (text.length < 14 || text.length > 1500 || !sel || sel.rangeCount === 0 || sel.isCollapsed) {
        setSelection(null)
        return
      }
      const node = sel.anchorNode?.parentElement
      if (node?.closest('[data-ai-assistant-root]') || node?.closest('input, textarea, .monaco-editor, [contenteditable]')) return
      const rect = sel.getRangeAt(0).getBoundingClientRect()
      if (rect.width === 0 && rect.height === 0) return
      const vw = window.innerWidth
      const halfSafe = Math.min(165, Math.max(120, vw * 0.42))
      const clampedX = Math.min(vw - halfSafe, Math.max(halfSafe, rect.left + rect.width / 2))
      const placeBelow = rect.top < 110
      setInlineResult(null)
      setSelection({
        text,
        x: clampedX,
        y: placeBelow ? Math.min(window.innerHeight - 64, rect.bottom + 10) : Math.max(16, rect.top - 10),
        placeBelow,
      })
    }
    document.addEventListener('mouseup', onMouseUp)
    return () => document.removeEventListener('mouseup', onMouseUp)
  }, [enabled, hiddenRoute, selectionEnabled])

  if (!enabled) return null

  async function runInline(mode: string) {
    if (!selection) return
    setInlineLoading(true)
    try {
      const res = await assistantApi.inlineAssist({
        mode,
        selectedText: selection.text,
        clientRoute: loc.pathname,
        projectId: scopeProjectId,
      })
      setInlineResult(res.resultText)
    } catch (e) {
      setInlineResult((e as Error).message || 'Lỗi trợ lý nhanh.')
    } finally {
      setInlineLoading(false)
    }
  }

  const runActive = streaming && (!!runId || steps.length > 0)
  const showBubble = !hiddenRoute && !open && !runActive
  const showDrawer = !hiddenRoute && open
  // Khi Bé Cú bay (AgentCursorOverlay) đang hiện thì nó đã tích hợp sẵn HUD — chỉ hiện HUD tĩnh lúc chưa có cursor hoặc đang chờ bấm xác nhận
  const showHud = !onAssistantPage && !open && runActive && (!cursorVisible || hasPrompt)
  const openChatFromAgent = () => {
    userOpenedDuringRunRef.current = true
    setAutoMinimizedForAgent(false)
    setZenDoneNotice(false)
    setOpen(true)
  }

  return (
    <>
      <AgentCursorOverlay
        avatarSkin={avatarSkin}
        assistantName={assistantName}
        chatOpen={open}
        onOpenChat={openChatFromAgent}
      />
      <div data-ai-assistant-root>
        {selection && !hiddenRoute && (
          <div
            style={{ left: selection.x, top: selection.y }}
            className={cx(
              'fixed z-[9980] -translate-x-1/2 anim-pop',
              selection.placeBelow ? 'translate-y-0' : '-translate-y-full',
            )}
          >
            {!inlineResult ? (
              <div className="flex max-w-[calc(100vw-1.5rem)] items-center gap-1 rounded-full border border-white/15 bg-zinc-900/95 px-2 py-1 text-white shadow-xl backdrop-blur-md">
                <button
                  type="button"
                  disabled={inlineLoading}
                  onPointerDown={e => e.preventDefault()}
                  onClick={() => void runInline('EXPLAIN')}
                  className="inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold transition hover:bg-white/15"
                >
                  <BookOpen className="h-3 w-3 text-amber-300" />
                  {inlineLoading ? 'Đang đọc...' : 'Giải thích'}
                </button>
                <span className="h-3.5 w-px bg-white/20" />
                <button
                  type="button"
                  disabled={inlineLoading}
                  onPointerDown={e => e.preventDefault()}
                  onClick={() => void runInline('SUMMARIZE')}
                  className="inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold transition hover:bg-white/15"
                >
                  <Wand2 className="h-3 w-3 text-sky-300" />
                  Tóm tắt
                </button>
                <span className="h-3.5 w-px bg-white/20" />
                <button
                  type="button"
                  onPointerDown={e => e.preventDefault()}
                  onClick={() => {
                    const txt = selection.text
                    setSelection(null)
                    preloadActiveChatClips(avatarSkin)
                    setOpen(true)
                    void send(`Hỏi nhanh về đoạn sau:\n"${txt}"`)
                  }}
                  className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-[#AB1F24] px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-[#8E191E]"
                >
                  <Sparkles className="h-3 w-3" />
                  Hỏi Cú AI
                </button>
                <button
                  type="button"
                  aria-label="Đóng trợ lý nhanh"
                  onPointerDown={e => e.preventDefault()}
                  onClick={() => setSelection(null)}
                  className="ml-0.5 flex items-center justify-center rounded-full p-1 text-zinc-400 transition hover:text-white"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ) : (
              <div className="w-[min(320px,calc(100vw-1.5rem))] rounded-2xl border border-[#e4e7ec] bg-white/98 p-3.5 shadow-2xl backdrop-blur-xl dark:border-slate-700 dark:bg-[#151C2C]/98">
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-[11px] font-bold text-[#AB1F24] dark:text-rose-400">
                    <Sparkles className="h-3.5 w-3.5" /> Giải thích nhanh · {assistantName}
                  </span>
                  <button
                    type="button"
                    aria-label="Đóng kết quả"
                    onPointerDown={e => e.preventDefault()}
                    onClick={() => {
                      setSelection(null)
                      setInlineResult(null)
                    }}
                    className="rounded-full p-1 text-[#8A93A5] transition hover:bg-[#F1F3F5] hover:text-[#181C23] dark:text-slate-400 dark:hover:bg-slate-800"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <p className="max-h-48 overflow-y-auto whitespace-pre-wrap text-[12px] leading-relaxed text-[#181C23] dark:text-slate-200">
                  {inlineResult}
                </p>
                <div className="mt-2.5 flex justify-end border-t border-[#ECEEF2] pt-2 dark:border-slate-800">
                  <button
                    type="button"
                    onPointerDown={e => e.preventDefault()}
                    onClick={() => {
                      const txt = selection.text
                      setSelection(null)
                      setInlineResult(null)
                      preloadActiveChatClips(avatarSkin)
                      setOpen(true)
                      void send(`Trao đổi sâu hơn về nội dung này:\n"${txt}"`)
                    }}
                    className="text-[11px] font-semibold text-[#AB1F24] hover:underline dark:text-rose-300"
                  >
                    Mở vào khung chat AI →
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {zenDoneNotice && !open && !runActive && !hiddenRoute && (
          <div
            data-ai-zen-done="true"
            className="fixed bottom-7 right-24 z-[76] flex items-center gap-1.5 rounded-full border border-rose-200/90 bg-white/95 py-1.5 pl-3.5 pr-1.5 text-[12px] font-semibold text-slate-800 shadow-xl backdrop-blur-md dark:border-rose-500/35 dark:bg-[#131926]/95 dark:text-slate-100 anim-pop"
          >
            <button
              type="button"
              onClick={() => { setZenDoneNotice(false); setOpen(true) }}
              className="whitespace-nowrap text-[#AB1F24] hover:underline dark:text-rose-300"
            >
              Cú đã hoàn tất · Xem tóm tắt
            </button>
            <button
              type="button"
              aria-label="Ẩn thông báo hoàn tất"
              onClick={() => setZenDoneNotice(false)}
              className="flex h-6 w-6 items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {showBubble && (
          <button
            type="button"
            onClick={() => {
              preloadActiveChatClips(avatarSkin)
              setZenDoneNotice(false)
              setOpen(true)
            }}
            aria-label={`Mở ${assistantName} AI`}
            title={`${assistantName} · Bấm để trò chuyện (Ctrl+J)`}
            className={`${loc.pathname.endsWith('/messages') && loc.search ? 'bottom-20' : 'bottom-5'} fixed right-5 z-[75] flex h-14 w-14 items-center justify-center rounded-2xl border-0 bg-transparent p-0 shadow-none transition hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#AB1F24]/50 md:h-[72px] md:w-[72px]`}
          >
            <div className="drop-shadow-[0_10px_18px_rgba(24,28,35,0.22)] dark:drop-shadow-[0_10px_22px_rgba(0,0,0,0.55)]">
              <OwlMascot mood={isMutedDnd ? 'sleeping_dnd' : streaming ? mood : 'idle'} skin={avatarSkin} size={68} triggerGreetOnHover={!isMutedDnd} />
            </div>
          </button>
        )}

        {showHud && (
          <div
            data-agent-hud
            className={cx(
              'fixed bottom-5 right-5 max-h-[calc(100dvh-2.5rem)] w-[348px] max-w-[calc(100vw-2rem)] space-y-2 overflow-y-auto rounded-2xl border border-rose-200/90 bg-white/95 p-3 shadow-2xl backdrop-blur-md dark:border-rose-500/35 dark:bg-[#131926]/95',
              hasPrompt ? 'z-[9996]' : 'z-[95]',
            )}
          >
            <div className="flex items-center gap-2">
              <OwlMascot mood={mood} skin={avatarSkin} size={34} />
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold text-[#AB1F24] dark:text-rose-300">
                  Cú đang tự thao tác{stepInfo ? ` · Bước ${stepInfo.step}` : ''}
                </div>
                <div className="truncate text-[10.5px] text-[#5D6779] dark:text-slate-300" aria-live="polite">
                  {statusLabel || 'Đang xử lý...'}
                </div>
              </div>
              <button
                type="button"
                onClick={openChatFromAgent}
                className="rounded-lg p-1.5 text-[#5D6779] transition hover:bg-[#F1F3F5] dark:text-slate-300 dark:hover:bg-slate-800"
                aria-label="Mở khung chat"
                title="Mở khung chat"
              >
                <Maximize2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => stop()}
                className="inline-flex items-center gap-1 rounded-full bg-[#AB1F24] px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-[#8E191E]"
                aria-label="Dừng Cú"
              >
                <Square className="h-3 w-3 fill-current" /> Dừng
              </button>
            </div>
            <AgentStepLog steps={steps} max={4} />
            {hasPrompt && <AgentPrompts />}
          </div>
        )}

        {showDrawer && (
          <div
            data-ai-chat-panel="true"
            onWheel={e => e.stopPropagation()}
            className={cx(
              'fixed z-[95] flex flex-col overflow-hidden bg-white transition-[width,height] duration-300 ease-out dark:bg-[#0F1420] anim-pop',
              'inset-0 h-[100dvh] w-full sm:inset-auto sm:bottom-5 sm:right-5',
              isExpandedPanel
                ? 'sm:h-[min(680px,calc(100dvh-2.25rem))] sm:w-[min(640px,calc(100vw-2.5rem))]'
                : 'sm:h-[min(520px,calc(100dvh-2.5rem))] sm:w-[360px]',
              'sm:rounded-[22px] sm:border sm:border-[#e4e7ec] sm:shadow-[0_24px_64px_-16px_rgba(15,23,42,0.22)] dark:sm:border-slate-700/80 dark:sm:shadow-[0_28px_72px_-16px_rgba(0,0,0,0.68)]',
            )}
          >
            <AssistantPanel
              compact
              isExpandedPanel={isExpandedPanel}
              onToggleExpand={() => setIsExpandedPanel(v => !v)}
              isMutedDnd={isMutedDnd}
              onToggleMutedDnd={() => setIsMutedDnd(v => !v)}
              onClose={() => setOpen(false)}
            />
          </div>
        )}
      </div>
    </>
  )
}
