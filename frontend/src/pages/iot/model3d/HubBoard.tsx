// Bảng mạch mở ra khi đứng trước hộp mạch trong nhà: rút, cắm, đổi dây ngay trên mạch thật rồi quay lại đi tiếp.
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Undo2, X } from 'lucide-react'
import { CircuitCanvas } from '../CircuitCanvas'
import type { CircuitDoc, CircuitWire } from '../iotModel'
import type { PartEnv } from '../partIO'

const nop = () => {}
/** Chỗ cắm của toàn bộ dây, bỏ qua điểm gấp và màu. */
const plugsOf = (ws: CircuitWire[]) => ws.map(w => `${w.id}:${w.a.part}.${w.a.pin}-${w.b.part}.${w.b.pin}`).join('|')

export function HubBoard({ circuit, env, onCircuit, onClose }: { circuit: CircuitDoc; env: PartEnv; onCircuit?: (d: CircuitDoc) => void; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null), [past, setPast] = useState<CircuitWire[][]>([])
  useEffect(() => { box.current?.focus({ preventScroll: true }) }, [])
  function change(d: CircuitDoc) {
    if (plugsOf(d.wires) !== plugsOf(circuit.wires)) setPast(h => [...h, circuit.wires].slice(-50))
    onCircuit?.(d)
  }
  function undo() {
    const last = past[past.length - 1]
    if (!last) return
    setPast(past.slice(0, -1)); onCircuit?.({ ...circuit, wires: last })
  }
  // đang xem toàn màn hình thì chỉ phần tử bên trong khung đó mới hiện
  return createPortal(<div data-floating className="anim-fade fixed inset-0 z-[58] flex items-center justify-center bg-ink-950/50 p-2 sm:p-5" onMouseDown={e => { if (e.target === e.currentTarget) onClose() }}>
    <div ref={box} role="dialog" aria-modal="true" aria-label="Bảng mạch trong hộp" tabIndex={-1}
      onKeyDown={e => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) { e.preventDefault(); e.stopPropagation(); undo(); return }
        if (e.ctrlKey || e.metaKey) return
        e.stopPropagation()
        if (e.key === 'Escape' && !e.defaultPrevented) onClose()
      }}
      style={{ outline: 'none' }}
      className="flex h-[min(820px,100%)] w-full max-w-[1240px] flex-col overflow-hidden rounded-lg border border-app bg-surface shadow-xl">
      <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-app px-4 py-2.5">
        <div className="min-w-[200px] flex-1">
          <h3 className="text-[15px] font-semibold text-1">Bảng mạch trong hộp</h3>
          <p className="text-[12px] text-3">{onCircuit ? 'Bấm vào dây rồi kéo một đầu sang chân khác. Kéo từ chân tới chân để cắm dây mới.' : 'Bản chia sẻ chỉ xem, không đổi dây được.'}</p>
        </div>
        {onCircuit && <button type="button" className="btn btn-outline btn-sm" disabled={!past.length} title="Hoàn tác lần đổi dây gần nhất (Ctrl+Z)" onClick={undo}><Undo2 size={13} /> Hoàn tác</button>}
        <button type="button" className="btn btn-primary btn-sm" onClick={onClose}><X size={13} /> Đóng hộp</button>
      </div>
      {env.running && !!past.length && <p role="status" className="shrink-0 border-b border-amber-300 bg-amber-50 px-4 py-1.5 text-[12px] text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300">Mạch đang chạy với cách nối cũ của cảm biến và màn hình. Đổi dây xong thì khởi động lại mô phỏng, và sửa số chân trong code cho khớp.</p>}
      <div className="min-h-0 flex-1">
        {/* `running` tắt: khung mạch chính vẫn lo phần giả lập, bảng này chỉ để đấu dây */}
        <CircuitCanvas doc={circuit} pinStates={env.pinStates} running={false} wiring readOnly={!onCircuit} onChange={change} onInjectPin={nop} onKeypad={nop} />
      </div>
    </div>
  </div>, document.fullscreenElement ?? document.body)
}
