import { type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { Maximize2, Square } from 'lucide-react'
import { OwlMascot } from '../OwlMascot'
import { useAgentCursor } from './cursor'
import { useAssistantRun } from './run-store'

interface AgentCursorOverlayProps {
  avatarSkin?: string | null
  assistantName?: string | null
  onOpenChat?: () => void
  chatOpen?: boolean
}

const COPILOT_SIZE = 64
const BUBBLE_MAX_W = 368
const BUBBLE_GAP = 12
const EDGE_MARGIN = 12

function computeBubbleLayout(owlX: number, owlY: number, vw: number, vh: number): {
  bubbleStyle: CSSProperties
  tailStyle: CSSProperties
} {
  const spaceRight = vw - EDGE_MARGIN - (owlX + COPILOT_SIZE + BUBBLE_GAP)
  const spaceLeft = owlX - BUBBLE_GAP - EDGE_MARGIN
  const nearBottom = owlY + COPILOT_SIZE + 128 > vh

  if (spaceRight >= 260) {
    return {
      bubbleStyle: {
        left: `${COPILOT_SIZE + BUBBLE_GAP}px`,
        right: 'auto',
        top: nearBottom ? 'auto' : '0px',
        bottom: nearBottom ? '0px' : 'auto',
        maxWidth: `${Math.min(BUBBLE_MAX_W, Math.max(240, Math.floor(spaceRight)))}px`,
      },
      tailStyle: {
        display: 'block',
        left: '-7px',
        right: 'auto',
        top: nearBottom ? 'auto' : '24px',
        bottom: nearBottom ? '24px' : 'auto',
        borderWidth: '0 0 1px 1px',
      },
    }
  }

  if (spaceLeft >= 260) {
    return {
      bubbleStyle: {
        left: 'auto',
        right: `${COPILOT_SIZE + BUBBLE_GAP}px`,
        top: nearBottom ? 'auto' : '0px',
        bottom: nearBottom ? '0px' : 'auto',
        maxWidth: `${Math.min(BUBBLE_MAX_W, Math.max(240, Math.floor(spaceLeft)))}px`,
      },
      tailStyle: {
        display: 'block',
        left: 'auto',
        right: '-7px',
        top: nearBottom ? 'auto' : '24px',
        bottom: nearBottom ? '24px' : 'auto',
        borderWidth: '1px 1px 0 0',
      },
    }
  }

  const placeAbove = owlY > vh * 0.52
  return {
    bubbleStyle: {
      left: `${Math.max(EDGE_MARGIN - owlX, Math.min(vw - EDGE_MARGIN - owlX - 280, -108))}px`,
      right: 'auto',
      top: placeAbove ? 'auto' : `${COPILOT_SIZE + BUBBLE_GAP}px`,
      bottom: placeAbove ? `${COPILOT_SIZE + BUBBLE_GAP}px` : 'auto',
      maxWidth: `${Math.min(BUBBLE_MAX_W, Math.max(240, vw - EDGE_MARGIN * 2))}px`,
    },
    tailStyle: { display: 'none' },
  }
}

/**
 * Widget duy nhất tích hợp Bé Cú bay điều khiển + thanh trạng thái HUD (đồng bộ phong cách SkillBridge),
 * tránh hiện trùng 2 khung đè nhau khi Cú thao tác ở góc dưới phải hoặc trên màn hình mô phỏng IoT.
 */
export function AgentCursorOverlay({
  avatarSkin = 'CLASSIC_OWL',
  assistantName = 'Cú Trí Tuệ',
  onOpenChat,
  chatOpen = false,
}: AgentCursorOverlayProps) {
  const { visible, pos, moveMs, label, holding, carry, tether, ripple, highlight } = useAgentCursor()
  const stepInfo = useAssistantRun(s => s.stepInfo)
  const statusLabel = useAssistantRun(s => s.statusLabel)
  const mood = useAssistantRun(s => s.mood)
  const steps = useAssistantRun(s => s.steps)
  const stop = useAssistantRun(s => s.stop)
  const activeRun = useAssistantRun(s => s.streaming || !!s.runId)
  const hasPrompt = useAssistantRun(s => !!s.prompt || !!s.serverAction)

  if (!visible || hasPrompt) return null

  const vw = typeof window !== 'undefined' ? window.innerWidth : 1440
  const vh = typeof window !== 'undefined' ? window.innerHeight : 900

  // Đặt Bé Cú chếch xuống phải so với tâm điểm chạm để không che khuất chân linh kiện / nút đang bấm
  const owlX = Math.max(EDGE_MARGIN, Math.min(vw - COPILOT_SIZE - EDGE_MARGIN, pos.x - 14))
  const owlY = Math.max(EDGE_MARGIN, Math.min(vh - COPILOT_SIZE - EDGE_MARGIN, pos.y + 8))
  const { bubbleStyle, tailStyle } = computeBubbleLayout(owlX, owlY, vw, vh)

  const displayDetail = carry ? `Đang giữ: ${carry}` : (label || statusLabel || 'Đang xử lý…')
  const lowerDetail = displayDetail.toLowerCase()
  const isSearchingState = !tether && !holding && (lowerDetail.includes('tìm') || lowerDetail.includes('tra ') || lowerDetail.includes('đọc trang') || lowerDetail.includes('đọc trạng thái'))
  const isThinkingState = !tether && !holding && !isSearchingState && (lowerDetail.includes('suy nghĩ') || mood === 'thinking')
  const owlMood = isSearchingState ? 'searching' : isThinkingState ? 'thinking' : 'browser_control'
  const verbText = tether
    ? 'Đang nối dây'
    : holding
      ? 'Đang kéo thả'
      : isSearchingState
        ? 'Đang tìm kiếm'
        : isThinkingState
          ? 'Đang suy nghĩ'
          : lowerDetail.includes('nhập') || lowerDetail.includes('code')
            ? 'Đang điền giúp'
            : 'Đang thao tác'

  const rippleTag = tether ? 'Nối!' : holding ? 'Kéo!' : 'Nhấn!'
  const transition = `transform ${moveMs}ms cubic-bezier(.3,.7,.3,1)`
  const recentStep = steps.length > 0 ? steps[steps.length - 1] : null

  return createPortal(
    <div
      data-ai-assistant-root
      data-ai-overlay="true"
      aria-live="polite"
      aria-label="Trợ lý AI đang điều khiển giao diện"
      className="pointer-events-none fixed inset-0 z-[9995] overflow-hidden"
    >
      {/* 1. Viền Highlight đồng bộ SkillBridge */}
      {highlight && (
        <div
          data-ai-element-highlight="true"
          className="absolute rounded-xl border-2 border-[#ab1f24]/80 bg-rose-500/[0.06] shadow-[0_0_0_4px_rgba(171,31,36,0.12)]"
          style={{
            left: highlight.left,
            top: highlight.top,
            width: highlight.width,
            height: highlight.height,
            transition: 'all 180ms ease-out',
          }}
        />
      )}

      {/* 2. Dây cao su nối chân IoT Lab */}
      {tether && (
        <svg className="absolute inset-0 h-full w-full">
          <line
            x1={tether.from.x}
            y1={tether.from.y}
            x2={pos.x}
            y2={pos.y}
            stroke={tether.color}
            strokeWidth={3}
            strokeLinecap="round"
            strokeDasharray="7 5"
            style={{ transition: `all ${moveMs}ms cubic-bezier(.3,.7,.3,1)` }}
          />
          <circle cx={tether.from.x} cy={tether.from.y} r={5.5} fill={tether.color} stroke="#fff" strokeWidth={1.5} />
          <circle cx={pos.x} cy={pos.y} r={4.5} fill={tether.color} stroke="#fff" strokeWidth={1.5} />
        </svg>
      )}

      {/* 3. Chấm định vị điểm chạm nhỏ để thao tác chân mạch ESP32/Arduino chính xác */}
      <div
        className="absolute left-0 top-0"
        style={{ transform: `translate(${pos.x - 5}px, ${pos.y - 5}px)`, transition }}
      >
        <span
          className="block h-2.5 w-2.5 rounded-full border-2 border-white bg-[#ab1f24] shadow-[0_0_0_3px_rgba(171,31,36,0.22)]"
          style={{ transform: holding ? 'scale(1.25)' : 'scale(1)', transition: 'transform 120ms ease-out' }}
        />
      </div>

      {/* 4. Sóng Click Ripple kép + nhãn ngắn kiểu SkillBridge */}
      {ripple && (
        <>
          <span
            key={`o-${ripple.key}`}
            className="agent-ripple-outer fixed h-12 w-12 rounded-full border-2 border-[#ab1f24] bg-rose-500/15"
            style={{ left: ripple.x - 24, top: ripple.y - 24 }}
          />
          <span
            key={`i-${ripple.key}`}
            className="agent-ripple-inner fixed h-9 w-9 rounded-full border-2 border-amber-400 bg-amber-400/20"
            style={{ left: ripple.x - 18, top: ripple.y - 18 }}
          />
          <span
            key={`t-${ripple.key}`}
            className="agent-click-tag fixed rounded-md bg-[#ab1f24] px-1.5 py-0.5 text-[10px] font-extrabold text-white shadow-md"
            style={{
              left: Math.min(vw - 60, ripple.x + 12),
              top: Math.max(12, ripple.y - 24),
            }}
          >
            {rippleTag}
          </span>
        </>
      )}

      {/* 5. Bé Cú Trí Tuệ + Bong bóng HUD hợp nhất (không còn khung HUD rời đè lên nhau) */}
      <div
        data-ai-copilot="true"
        className="fixed left-0 top-0 will-change-transform"
        style={{ width: COPILOT_SIZE, height: COPILOT_SIZE, transform: `translate(${owlX}px, ${owlY}px)`, transition }}
      >
        <div
          className="drop-shadow-[0_12px_22px_rgba(15,23,42,0.28)]"
          style={{ width: COPILOT_SIZE, height: COPILOT_SIZE, transform: holding ? 'scale(0.9)' : 'scale(1)', transition: 'transform 140ms ease-out' }}
        >
          <OwlMascot
            mood={owlMood}
            skin={avatarSkin}
            size={COPILOT_SIZE}
            trackCursor={false}
          />
        </div>

        <div
          data-ai-speech-bubble="true"
          data-agent-hud
          className="pointer-events-auto absolute w-max min-w-[min(272px,calc(100vw-24px))] max-w-[368px] rounded-2xl border border-slate-200/90 bg-white/95 text-slate-800 shadow-[0_22px_52px_-12px_rgba(15,23,42,0.20),0_6px_16px_-2px_rgba(171,31,36,0.09)] ring-1 ring-black/[0.04] backdrop-blur-xl dark:border-slate-700/80 dark:bg-[#131926]/95 dark:text-slate-100 dark:shadow-[0_24px_56px_-12px_rgba(0,0,0,0.65)]"
          style={bubbleStyle}
        >
          <span
            aria-hidden="true"
            className="absolute h-3 w-3 rotate-45 border-solid border-slate-200/90 bg-white/95 dark:border-slate-700/80 dark:bg-[#131926]/95"
            style={tailStyle}
          />
          <div className="px-3.5 py-2.5">
            <div className="flex items-center gap-1.5">
              <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-[#ab1f24]" />
              <span className="text-[12px] font-bold tracking-tight text-slate-900 dark:text-white">
                {assistantName || 'Cú Trí Tuệ'}
              </span>
              <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[10.5px] font-semibold text-[#ab1f24] dark:bg-rose-500/15 dark:text-rose-300">
                {verbText}
              </span>
              {stepInfo && (
                <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  B{stepInfo.step}
                </span>
              )}
              <div className="ml-auto flex items-center gap-1">
                {onOpenChat && !chatOpen && (
                  <button
                    type="button"
                    onClick={onOpenChat}
                    title="Mở khung chat"
                    aria-label="Mở khung chat"
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    <Maximize2 className="h-3.5 w-3.5" />
                  </button>
                )}
                {activeRun && (
                  <button
                    type="button"
                    onClick={() => stop('Đã dừng thao tác AI.')}
                    title="Dừng thao tác AI"
                    aria-label="Dừng Cú"
                    className="inline-flex h-6 items-center gap-1 rounded-full bg-[#ab1f24] px-2 text-[10.5px] font-semibold text-white transition hover:bg-[#8e191e]"
                  >
                    <Square className="h-2.5 w-2.5 fill-current" /> Dừng
                  </button>
                )}
              </div>
            </div>

            <p className="mt-1.5 line-clamp-2 text-[12.5px] font-medium leading-snug text-slate-700 dark:text-slate-200">
              {displayDetail}
            </p>

            {recentStep && recentStep.label !== displayDetail && (
              <div className="mt-1.5 flex items-center gap-1.5 border-t border-slate-100 pt-1.5 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <span className="truncate font-mono text-[10px] text-[#ab1f24] dark:text-rose-300">
                  {recentStep.toolName}
                </span>
                <span className="truncate">{recentStep.detail || recentStep.label}</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  )
}
