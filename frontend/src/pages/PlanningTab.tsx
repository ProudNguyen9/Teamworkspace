import { useState, type FormEvent } from 'react'
import { tw } from '../api'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { CalendarDays, Flag, Package, Plus, Trash2 } from 'lucide-react'
import { EmptyState, toast, cx } from '../components/ui'
import { fmtDate } from '../lib/utils'
import type { Milestone, Release } from '../lib/types'

function Progress({ done, total }: { done: number; total: number }) {
  const pct = total ? Math.round((done / total) * 100) : 0
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 w-24 overflow-hidden rounded-full bg-ink-200 dark:bg-ink-700">
        <div className="h-full bg-mint-500 transition-all" style={{ width: `${pct}%` }} />
      </div>
      <span className="text-[12px] tabular-nums text-3">{done}/{total}</span>
    </div>
  )
}

/** Tab Mốc & phát hành: milestones (F48) + releases (F49). */
export function PlanningTab({ slug, pid }: { slug: string; pid: string }) {
  const qc = useQueryClient()
  const { data: milestones } = useQuery({ queryKey: ['milestones', pid], queryFn: () => tw.getApiV1WorkspacesSlugProjectsPidMilestones(slug, pid) })
  const { data: releases } = useQuery({ queryKey: ['releases', pid], queryFn: () => tw.getApiV1WorkspacesSlugProjectsPidReleases(slug, pid) })
  const refresh = () => { qc.invalidateQueries({ queryKey: ['milestones', pid] }); qc.invalidateQueries({ queryKey: ['releases', pid] }) }

  return (
    <div className="mx-auto max-w-3xl space-y-8 overflow-y-auto p-4 sm:p-6">
      <section className="card p-5">
        <div className="mb-1 flex items-center gap-2">
          <Flag size={16} className="text-dntu-600" />
          <h3 className="text-[14px] font-bold text-1">Mốc bàn giao</h3>
        </div>
        <p className="mb-4 text-xs text-3">Các mốc quan trọng của đồ án — báo cáo giữa kỳ, nghiệm thu, bảo vệ. Gán công việc vào mốc trong trang chi tiết.</p>
        {!milestones?.length && <EmptyState artwork="empty" title="Chưa có mốc nào" hint="Tạo mốc đầu tiên để nhóm công việc theo deadline lớn." />}
        {milestones?.map(m => (
          <div key={m.id} className="flex items-center gap-3 border-b border-app py-2.5 last:border-0">
            <div className="min-w-0 flex-1">
              <div className="truncate text-[13.5px] font-medium text-1">{m.name}</div>
              <div className="flex items-center gap-2 text-[12px] text-3">
                {m.dueDate ? <span className={cx('flex items-center gap-1', new Date(m.dueDate) < new Date() && m.doneItems < m.totalItems && 'font-medium text-dntu-600')}><CalendarDays size={12} />{fmtDate(m.dueDate)}</span> : <span>Chưa đặt hạn</span>}
                {m.description && <span className="truncate">· {m.description}</span>}
              </div>
            </div>
            <Progress done={m.doneItems} total={m.totalItems} />
            <MilestoneEdit slug={slug} pid={pid} m={m} onDone={refresh} />
            <button className="text-3 hover:text-dntu-600" title="Xóa mốc" onClick={async () => {
              try { await tw.deleteApiV1WorkspacesSlugProjectsPidMilestonesMid(slug, pid, m.id); refresh(); toast.ok('Đã xóa mốc.') }
              catch { toast.err('Không xóa được mốc.') }
            }}><Trash2 size={13} /></button>
          </div>
        ))}
        <MilestoneForm slug={slug} pid={pid} onDone={refresh} />
      </section>

      <section className="card p-5">
        <div className="mb-1 flex items-center gap-2">
          <Package size={16} className="text-dntu-600" />
          <h3 className="text-[14px] font-bold text-1">Phiên bản phát hành</h3>
        </div>
        <p className="mb-4 text-xs text-3">Gom công việc đã xong vào một lần phát hành — ví dụ bản demo cho thầy hướng dẫn.</p>
        {!releases?.length && <EmptyState artwork="empty" title="Chưa có phiên bản nào" hint="Tạo phiên bản để gom công việc vào một lần release." />}
        {releases?.map(r => (
          <div key={r.id} className="flex items-center gap-3 border-b border-app py-2.5 last:border-0">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 text-[13.5px] font-medium text-1">
                {r.name}
                {r.version && <span className="chip bg-ink-100 font-mono text-[11px] text-2 dark:bg-ink-800">v{r.version}</span>}
              </div>
              <div className="text-[12px] text-3">{r.releaseDate ? `Phát hành ${fmtDate(r.releaseDate)}` : 'Chưa đặt ngày phát hành'}</div>
            </div>
            <Progress done={r.doneItems} total={r.totalItems} />
            <select className="input w-auto py-1 text-xs" value={r.status}
              onChange={async e => { try { await tw.patchApiV1WorkspacesSlugProjectsPidReleasesRid(slug, pid, r.id, { status: e.target.value }); refresh() } catch { toast.err('Không đổi được trạng thái.') } }}>
              <option value="Planned">Kế hoạch</option><option value="Released">Đã phát hành</option><option value="Archived">Đã đóng</option>
            </select>
            <button className="text-3 hover:text-dntu-600" title="Xóa phiên bản" onClick={async () => {
              try { await tw.deleteApiV1WorkspacesSlugProjectsPidReleasesRid(slug, pid, r.id); refresh(); toast.ok('Đã xóa phiên bản.') }
              catch { toast.err('Không xóa được phiên bản.') }
            }}><Trash2 size={13} /></button>
          </div>
        ))}
        <ReleaseForm slug={slug} pid={pid} onDone={refresh} />
      </section>
    </div>
  )
}

function MilestoneForm({ slug, pid, onDone }: { slug: string; pid: string; onDone: () => void }) {
  const [name, setName] = useState('')
  const [due, setDue] = useState('')
  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!name.trim()) return
    try {
      await tw.postApiV1WorkspacesSlugProjectsPidMilestones(slug, pid, { name: name.trim(), dueDate: due || undefined })
      setName(''); setDue(''); onDone(); toast.ok('Đã tạo mốc.')
    } catch { toast.err('Không tạo được mốc.') }
  }
  return (
    <form onSubmit={submit} className="mt-4 flex flex-wrap gap-2 border-t border-app pt-4">
      <input className="input min-w-[200px] flex-1 py-1.5 text-xs" placeholder="Tên mốc — ví dụ: Báo cáo giữa kỳ" value={name} onChange={e => setName(e.target.value)} />
      <input type="date" className="input w-auto py-1.5 text-xs" value={due} onChange={e => setDue(e.target.value)} title="Hạn mốc" />
      <button className="btn btn-outline btn-sm" disabled={!name.trim()}><Plus size={12} /> Thêm</button>
    </form>
  )
}

function MilestoneEdit({ slug, pid, m, onDone }: { slug: string; pid: string; m: Milestone; onDone: () => void }) {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState(m.name)
  const [desc, setDesc] = useState(m.description)
  const [due, setDue] = useState(m.dueDate ?? '')
  if (!open) return <button className="text-xs text-3 hover:text-1" onClick={() => setOpen(true)}>Sửa</button>
  return (
    <div className="flex items-center gap-1.5">
      <input className="input w-32 py-1 text-xs" value={name} onChange={e => setName(e.target.value)} />
      <input className="input w-32 py-1 text-xs" placeholder="Ghi chú" value={desc} onChange={e => setDesc(e.target.value)} />
      <input type="date" className="input w-auto py-1 text-xs" value={due} onChange={e => setDue(e.target.value)} />
      <button className="btn btn-primary btn-sm" onClick={async () => {
        await tw.patchApiV1WorkspacesSlugProjectsPidMilestonesMid(slug, pid, m.id, { name, description: desc, dueDate: due || undefined, clearDueDate: !due })
        setOpen(false); onDone()
      }}>Lưu</button>
    </div>
  )
}

function ReleaseForm({ slug, pid, onDone }: { slug: string; pid: string; onDone: () => void }) {
  const [name, setName] = useState('')
  const [version, setVersion] = useState('')
  const [date, setDate] = useState('')
  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!name.trim()) return
    try {
      await tw.postApiV1WorkspacesSlugProjectsPidReleases(slug, pid, { name: name.trim(), version: version.trim() || undefined, releaseDate: date || undefined })
      setName(''); setVersion(''); setDate(''); onDone(); toast.ok('Đã tạo phiên bản.')
    } catch { toast.err('Không tạo được phiên bản.') }
  }
  return (
    <form onSubmit={submit} className="mt-4 flex flex-wrap gap-2 border-t border-app pt-4">
      <input className="input min-w-[160px] flex-1 py-1.5 text-xs" placeholder="Tên phiên bản — ví dụ: Bản demo HK1" value={name} onChange={e => setName(e.target.value)} />
      <input className="input w-24 py-1.5 font-mono text-xs" placeholder="1.0.0" value={version} onChange={e => setVersion(e.target.value)} />
      <input type="date" className="input w-auto py-1.5 text-xs" value={date} onChange={e => setDate(e.target.value)} title="Ngày phát hành" />
      <button className="btn btn-outline btn-sm" disabled={!name.trim()}><Plus size={12} /> Thêm</button>
    </form>
  )
}

export type { Release }
