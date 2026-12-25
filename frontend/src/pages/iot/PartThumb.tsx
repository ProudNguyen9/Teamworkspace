import { memo, useEffect, useRef, useState } from 'react'
import { CircuitCanvas, CircuitSvgDefs } from './CircuitCanvas'
import type { CircuitDoc, CircuitPart } from './iotModel'
import { WokwiEl } from './WokwiPart'
import { WOKWI_MAP, type WokwiCtx } from './wokwiMap'

const EMPTY_DOC: CircuitDoc = { version: 1, parts: [], wires: [] }
const EMPTY_PINS: Record<number, number> = {}
const NOOP = () => {}

function staticWokwiAttrs(type: string): Record<string, unknown> {
  const wd = WOKWI_MAP[type]
  if (!wd) return {}
  const part: CircuitPart = { id: 'th', type, x: 0, y: 0, props: {} }
  const ctx: WokwiCtx = {
    part,
    running: false,
    lvl: () => null,
    pwm: () => null,
    gpio: () => null,
    pinState: () => null,
    dev: () => undefined,
    down: () => false,
  }
  const base = wd.attrs?.(ctx) ?? {}
  if (type === 'lcd1602') return { ...base, backlight: true }
  if (type === 'rgb-led') return { ...base, ledRed: 0.95, ledGreen: 0.35, ledBlue: 0.55 }
  return base
}

/** Mount <defs> SVG dùng chung một lần ở cấp IotLabPage (không dùng display:none để url(#...) luôn resolve). */
export function IotPartThumbDefs() {
  return (
    <svg width={0} height={0} aria-hidden className="pointer-events-none fixed left-0 top-0 overflow-hidden">
      <CircuitSvgDefs />
    </svg>
  )
}

export const IotPartThumb = memo(function IotPartThumb({
  type,
  width = 34,
  height = 26,
}: {
  type: string
  width?: number
  height?: number
}) {
  const hostRef = useRef<HTMLSpanElement>(null)
  const [visible, setVisible] = useState(() => typeof IntersectionObserver === 'undefined')

  useEffect(() => {
    if (visible) return
    const el = hostRef.current
    if (!el || typeof IntersectionObserver === 'undefined') {
      setVisible(true)
      return
    }
    const io = new IntersectionObserver(
      entries => {
        if (entries.some(e => e.isIntersecting)) {
          setVisible(true)
          io.disconnect()
        }
      },
      { rootMargin: '240px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [visible])

  const wd = WOKWI_MAP[type]
  const pad = 4
  const scale = wd ? Math.min(Math.max(1, width - pad) / wd.w, Math.max(1, height - pad) / wd.h) : 1
  const darkTray = type === 'rgb-led' || type === 'dht22' || type === 'epaper-29'

  return (
    <span
      ref={hostRef}
      aria-hidden
      style={{ width, height }}
      className={
        darkTray
          ? 'relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-md border border-ink-300/80 bg-ink-800/85 p-0.5 dark:bg-ink-900'
          : 'relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-md border border-app/60 bg-[#f6f5f1] p-0.5 dark:bg-ink-900/70'
      }
    >
      {visible &&
        (wd ? (
          <span
            className="pointer-events-none absolute left-1/2 top-1/2"
            style={{
              width: wd.w,
              height: wd.h,
              transform: `translate(-50%, -50%) scale(${scale})`,
              transformOrigin: 'center center',
            }}
          >
            <WokwiEl el={wd.el} w={wd.w} h={wd.h} attrs={staticWokwiAttrs(type)} />
          </span>
        ) : (
          <CircuitCanvas
            thumbType={type}
            omitDefs
            doc={EMPTY_DOC}
            pinStates={EMPTY_PINS}
            running={false}
            onChange={NOOP}
            onInjectPin={NOOP}
            onKeypad={NOOP}
            readOnly
          />
        ))}
    </span>
  )
})
