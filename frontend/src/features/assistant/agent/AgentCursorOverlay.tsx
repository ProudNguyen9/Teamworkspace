import { createPortal } from 'react-dom'
import { useAgentCursor } from './cursor'

/** Lớp phủ vẽ con trỏ ảo, khung tô sáng, vòng gợn và dây cao su. Không nhận sự kiện chuột. */
export function AgentCursorOverlay() {
  const { visible, pos, moveMs, label, holding, carry, tether, ripple, highlight } = useAgentCursor()
  if (!visible) return null

  return createPortal(
    <div data-ai-assistant-root aria-hidden className="pointer-events-none fixed inset-0 z-[90]">
      {highlight && (
        <div
          className="absolute rounded-[5px] border-2 border-dntu-600 bg-dntu-600/5"
          style={{ left: highlight.left, top: highlight.top, width: highlight.width, height: highlight.height, transition: 'all 160ms ease-out' }}
        />
      )}

      {tether && (
        <svg className="absolute inset-0 h-full w-full">
          <line x1={tether.from.x} y1={tether.from.y} x2={pos.x} y2={pos.y}
            stroke={tether.color} strokeWidth={3} strokeLinecap="round" strokeDasharray="7 5"
            style={{ transition: `all ${moveMs}ms cubic-bezier(.3,.7,.3,1)` }} />
          <circle cx={tether.from.x} cy={tether.from.y} r={5} fill={tether.color} />
        </svg>
      )}

      {ripple && (
        <span key={ripple.key} className="agent-ripple absolute h-9 w-9 rounded-full border-2 border-dntu-600"
          style={{ left: ripple.x - 18, top: ripple.y - 18 }} />
      )}

      <div className="absolute left-0 top-0" style={{ transform: `translate(${pos.x}px, ${pos.y}px)`, transition: `transform ${moveMs}ms cubic-bezier(.3,.7,.3,1)` }}>
        <svg width="26" height="26" viewBox="0 0 26 26" className="drop-shadow-md" style={{ transform: holding ? 'scale(.86)' : undefined, transition: 'transform 120ms' }}>
          <path d="M3 2 L3 20 L8.2 15.4 L11.6 23 L14.8 21.6 L11.5 14.2 L18.4 14 Z" fill="#ab1f24" stroke="#fff" strokeWidth="1.6" strokeLinejoin="round" />
        </svg>
        {(carry || label) && (
          <span className="absolute left-5 top-5 max-w-[260px] truncate whitespace-nowrap rounded-[4px] bg-ink-900 px-2 py-1 text-[11.5px] font-medium leading-none text-white shadow-lg">
            {carry ? `⇢ ${carry}` : label}
          </span>
        )}
      </div>
    </div>,
    document.body,
  )
}
