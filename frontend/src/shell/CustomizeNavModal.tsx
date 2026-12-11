import { useEffect, useState, type ReactNode } from 'react'
import { GripVertical } from 'lucide-react'
import { Modal, ModalFooter } from '../components/ui'
import { cx } from '../lib/utils'
import { PERSONAL_ITEMS, WORKSPACE_ITEMS, moveKey, type NavEntry, type NavMode, type NavPrefs } from './navPrefs'

export function CustomizeNavModal({ open, onClose, prefs, onSave }: {
  open: boolean; onClose: () => void; prefs: NavPrefs; onSave: (patch: Partial<NavPrefs>) => void
}) {
  const [limitOn, setLimitOn] = useState(prefs.projectLimit != null)
  const [limit, setLimit] = useState(String(prefs.projectLimit ?? 5))
  useEffect(() => {
    if (!open) return
    setLimitOn(prefs.projectLimit != null)
    setLimit(String(prefs.projectLimit ?? 5))
  }, [open]) // eslint-disable-line

  function commitLimit(on: boolean, raw: string) {
    const n = Number.parseInt(raw, 10)
    onSave({ projectLimit: on && n > 0 ? Math.min(n, 99) : null })
  }

  const personal = prefs.personalOrder.map(k => PERSONAL_ITEMS.find(i => i.key === k)!)
  const workspace = prefs.workspaceOrder.map(k => WORKSPACE_ITEMS.find(i => i.key === k)!)

  return (
    <Modal open={open} onClose={onClose} size="lg" title="Tùy chỉnh điều hướng" description="Chọn mục hiện trong sidebar. Cài đặt lưu riêng cho bạn, không ảnh hưởng thành viên khác.">
      <div className="space-y-5">
        <Section title="Cá nhân" note="Bật mục muốn hiện ngay dưới Trang chủ. Kéo để đổi thứ tự.">
          <SortableRows items={personal} onMove={(a, b) => onSave({ personalOrder: moveKey(prefs.personalOrder, a, b) })}
            render={it => (
              <Switch checked={prefs.personal[it.key]} label={`Hiện ${it.label}`} onChange={v => onSave({ personal: { ...prefs.personal, [it.key]: v } })} />
            )} />
        </Section>

        <Section title="Workspace" note="Mục được ghim hiện trong nhóm Workspace; mục còn lại nằm trong “Thêm”. Kéo để đổi thứ tự.">
          <SortableRows items={workspace} onMove={(a, b) => onSave({ workspaceOrder: moveKey(prefs.workspaceOrder, a, b) })}
            render={it => (
              <Switch checked={prefs.pinned[it.key]} label={`Ghim ${it.label}`} onChange={v => onSave({ pinned: { ...prefs.pinned, [it.key]: v } })} />
            )} />
        </Section>

        <Section title="Project" note="Cách mở các phần của một project và số project hiện trong sidebar.">
          <div className="space-y-px p-1.5">
            {([
              ['accordion', 'Menu xổ xuống trong sidebar', 'Bấm tên project để mở danh sách Công việc, Sprint, Modules, Wiki…'],
              ['tabs', 'Thanh tab ngang trong trang project', 'Bấm tên project là mở project; chuyển phần bằng tab phía trên.'],
            ] as [NavMode, string, string][]).map(([mode, label, hint]) => (
              <label key={mode} className={cx('flex cursor-pointer items-start gap-2.5 rounded px-2 py-2 transition-colors', prefs.navMode === mode ? 'bg-dntu-50 dark:bg-dntu-950/60' : 'hover:bg-app')}>
                <input type="radio" name="navMode" className="mt-0.5 accent-dntu-600" checked={prefs.navMode === mode} onChange={() => onSave({ navMode: mode })} />
                <span className="min-w-0">
                  <span className="block text-[13px] font-medium text-1">{label}</span>
                  <span className="block text-[11.5px] text-3">{hint}</span>
                </span>
              </label>
            ))}
          </div>
          <div className="flex items-center gap-3 border-t border-app px-3 py-2.5">
            <div className="min-w-0 flex-1">
              <div className="text-[13px] font-medium text-1">Giới hạn số project hiển thị</div>
              <div className="truncate text-[11.5px] text-3">Phần còn lại mở bằng “Xem thêm”.</div>
            </div>
            {limitOn && (
              <input type="number" min={1} max={99} className="input w-16 py-1 text-center text-[13px]" value={limit} aria-label="Số project"
                onChange={e => setLimit(e.target.value)} onBlur={() => commitLimit(true, limit)}
                onKeyDown={e => { if (e.key === 'Enter') commitLimit(true, limit) }} />
            )}
            <Switch checked={limitOn} label="Bật giới hạn số project" onChange={v => { setLimitOn(v); commitLimit(v, limit) }} />
          </div>
        </Section>
      </div>
      <ModalFooter left={<span className="text-[12px] text-3">Thay đổi được áp dụng ngay</span>}>
        <button type="button" className="btn btn-primary" onClick={onClose}>Xong</button>
      </ModalFooter>
    </Modal>
  )
}

function Section({ title, note, children }: { title: string; note: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="text-[13px] font-semibold text-1">{title}</h3>
      <p className="mb-2 mt-0.5 text-[12.5px] text-3">{note}</p>
      <div className="rounded-md border border-app">{children}</div>
    </section>
  )
}

function SortableRows<K extends string>({ items, onMove, render }: { items: NavEntry<K>[]; onMove: (from: K, to: K) => void; render: (it: NavEntry<K>) => ReactNode }) {
  const [drag, setDrag] = useState<K | null>(null)
  const [over, setOver] = useState<K | null>(null)
  return (
    <div className="divide-y divide-(--tw-border)">
      {items.map(it => (
        <div key={it.key} draggable onDragStart={e => { setDrag(it.key); e.dataTransfer.effectAllowed = 'move' }}
          onDragEnd={() => { setDrag(null); setOver(null) }}
          onDragOver={e => { if (drag) { e.preventDefault(); setOver(it.key) } }}
          onDrop={e => { e.preventDefault(); if (drag) onMove(drag, it.key); setDrag(null); setOver(null) }}
          className={cx('group flex items-center gap-2.5 px-2 py-2', drag === it.key && 'opacity-40', over === it.key && drag !== it.key && 'shadow-[inset_0_2px_0_0_var(--color-dntu-600)]')}>
          <GripVertical size={13} className="cursor-grab text-ink-300 group-hover:text-3" aria-hidden />
          <it.icon size={15} className="text-3" />
          <div className="min-w-0 flex-1">
            <div className="text-[13px] font-medium text-1">{it.label}</div>
            <div className="truncate text-[11.5px] text-3">{it.hint}</div>
          </div>
          {render(it)}
        </div>
      ))}
    </div>
  )
}

function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)}
      className={cx('relative h-[18px] w-8 shrink-0 rounded-full transition-colors', checked ? 'bg-dntu-600' : 'bg-ink-300 dark:bg-ink-600')}>
      <span className={cx('absolute top-[2px] h-[14px] w-[14px] rounded-full bg-white shadow transition-all', checked ? 'left-[16px]' : 'left-[2px]')} />
    </button>
  )
}
