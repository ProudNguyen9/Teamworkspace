import { useEffect, useState } from 'react'
import { Search } from 'lucide-react'
import { Modal } from '../components/ui'

// Danh sách khớp với các phím được xử lý trong AppShell / CommandPalette / ItemEditor.
const GROUPS: { title: string; items: { keys: string[][]; desc: string }[] }[] = [
  {
    title: 'Chung', items: [
      { keys: [['Ctrl', 'K']], desc: 'Mở bảng lệnh, tìm và điều hướng' },
      { keys: [['Ctrl', 'B']], desc: 'Ẩn / hiện sidebar' },
      { keys: [['?']], desc: 'Mở bảng phím tắt này' },
      { keys: [['Esc']], desc: 'Đóng modal, panel hoặc hủy nhập' },
    ],
  },
  {
    title: 'Tạo mới', items: [
      { keys: [['C']], desc: 'Tạo công việc khi đang ở project' },
      { keys: [['N', 'I']], desc: 'Tạo công việc' },
      { keys: [['N', 'P']], desc: 'Tạo project' },
      { keys: [['N', 'W']], desc: 'Tạo workspace' },
    ],
  },
  {
    title: 'Điều hướng', items: [
      { keys: [['G', 'H']], desc: 'Trang chủ' },
      { keys: [['G', 'M']], desc: 'Việc của tôi' },
      { keys: [['G', 'T']], desc: 'Thông báo' },
      { keys: [['G', 'I']], desc: 'Hộp thư Intake' },
      { keys: [['G', 'A']], desc: 'Phân tích' },
      { keys: [['O', 'P']], desc: 'Mở project' },
      { keys: [['O', 'S']], desc: 'Cài đặt workspace' },
      { keys: [['O', 'W']], desc: 'Chuyển workspace' },
    ],
  },
  {
    title: 'Soạn thảo', items: [
      { keys: [['Ctrl', 'Enter']], desc: 'Gửi bình luận' },
    ],
  },
]

export function ShortcutsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [q, setQ] = useState('')
  useEffect(() => { if (open) setQ('') }, [open])
  const term = q.trim().toLowerCase()
  const groups = GROUPS.map(g => ({ ...g, items: g.items.filter(i => !term || i.desc.toLowerCase().includes(term) || i.keys.flat().join(' ').toLowerCase().includes(term)) })).filter(g => g.items.length)
  const mod = typeof navigator !== 'undefined' && /Mac/i.test(navigator.platform) ? '⌘' : 'Ctrl'

  return (
    <Modal open={open} onClose={onClose} size="lg" title="Phím tắt">
      <div className="relative">
        <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-3" />
        <input className="input h-9 !pl-9" placeholder="Tìm phím tắt — ví dụ: tạo, sidebar, G" value={q} onChange={e => setQ(e.target.value)} autoFocus />
      </div>
      <div className="mt-4 max-h-[55vh] space-y-5 overflow-y-auto pr-1">
        {groups.map(g => (
          <section key={g.title}>
            <h4 className="mb-1.5 text-[12.5px] font-semibold text-3">{g.title}</h4>
            <div className="divide-y divide-(--tw-border) rounded-lg border border-app">
              {g.items.map(i => (
                <div key={i.desc} className="flex items-center gap-3 px-3.5 py-2.5">
                  <span className="min-w-0 flex-1 text-[13.5px] text-1">{i.desc}</span>
                  <span className="flex shrink-0 items-center gap-1">
                    {i.keys[0].map((k, idx) => (
                      <span key={idx} className="flex items-center gap-1">
                        {idx > 0 && i.keys[0][0].length === 1 && <span className="text-[11px] text-3">rồi</span>}
                        <kbd className="inline-flex h-6 min-w-6 items-center justify-center rounded-md border border-b-2 border-app bg-app px-1.5 font-sans text-[11.5px] font-semibold text-2">{k === 'Ctrl' ? mod : k}</kbd>
                      </span>
                    ))}
                  </span>
                </div>
              ))}
            </div>
          </section>
        ))}
        {!groups.length && <p className="py-6 text-center text-[13px] text-3">Không có phím tắt nào khớp “{q}”.</p>}
      </div>
    </Modal>
  )
}
