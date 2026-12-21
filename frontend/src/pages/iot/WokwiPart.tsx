// Mount một element @wokwi/elements vào trong <foreignObject> của CircuitCanvas —
// giữ nguyên hệ pan/zoom/drag/wire vì toàn bộ nằm trong cùng hệ toạ độ SVG.
import { useEffect, useRef } from 'react'
import './wokwiElements'

export interface WokwiElProps {
  /** tên tag không kèm prefix, vd 'arduino-uno' → <wokwi-arduino-uno> */
  el: string
  w: number
  h: number
  attrs?: Record<string, unknown>
  /** hook imperative sau khi gán attrs (setPixel, imageData + redraw, canvas) */
  apply?: (el: HTMLElement) => void
}

export function WokwiEl({ el, w, h, attrs, apply }: WokwiElProps) {
  const host = useRef<HTMLDivElement>(null)
  const elRef = useRef<HTMLElement | null>(null)

  // tạo element một lần theo tag
  useEffect(() => {
    const e = document.createElement(`wokwi-${el}`) as HTMLElement
    e.style.display = 'block'
    e.style.width = '100%'
    e.style.height = '100%'
    host.current?.appendChild(e)
    elRef.current = e
    // svg bên trong dùng đơn vị mm → chỉ chiếm một phần khung; ép fill 100%
    // để pinInfo (đo theo kích thước hiển thị trên wokwi.com) khớp khung part.
    // Chỉ fill svg artwork lớn nhất — element như buzzer có svg phụ (icon nhạc
    // 8×8) mà nếu cũng bị fill sẽ đẩy artwork ra khỏi khung.
    void (e as unknown as { updateComplete?: Promise<unknown> }).updateComplete?.then(() => {
      const svgs = [...(e.shadowRoot?.querySelectorAll('svg') ?? [])] as SVGElement[]
      const area = (s: SVGElement) =>
        (parseFloat(s.getAttribute('width') || '0') || 0) * (parseFloat(s.getAttribute('height') || '0') || 0)
      const main = svgs.reduce<SVGElement | null>((m, s) => (m && area(m) >= area(s) ? m : s), null)
      if (!main) return
      // svg phụ (icon, overlay…) đưa ra khỏi flow để không đẩy artwork
      for (const s of svgs) if (s !== main) s.style.position = 'absolute'
      // fill chuỗi parent từ svg chính lên tới shadow root (vd .buzzer-container)
      for (let p: Element | null = main; p; p = p.parentElement) {
        (p as HTMLElement).style?.setProperty('width', '100%')
        ;(p as HTMLElement).style?.setProperty('height', '100%')
      }
    })
    return () => { e.remove(); elRef.current = null }
  }, [el])

  // gán props mỗi lần state đổi (properties, không phải attributes —
  // các prop object/array như characters/values/imageData cần gán trực tiếp)
  useEffect(() => {
    const e = elRef.current
    if (!e) return
    for (const [k, v] of Object.entries(attrs ?? {})) {
      if (v === undefined) continue
      ;(e as unknown as Record<string, unknown>)[k] = v
    }
    // imperative hooks (setPixel, imageData…) cần DOM bên trong đã render —
    // lit render async, nên chờ updateComplete trước khi gọi.
    const run = () => { try { apply?.(e) } catch { /* element chưa sẵn sàng */ } }
    const lit = e as unknown as { updateComplete?: Promise<unknown> }
    if (lit.updateComplete && typeof lit.updateComplete.then === 'function') void lit.updateComplete.then(run)
    else run()
  })

  return (
    <div
      ref={host}
      style={{ width: w, height: h, pointerEvents: 'none', lineHeight: 0 }}
    />
  )
}
