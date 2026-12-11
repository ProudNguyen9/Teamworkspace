import { useState } from 'react'
import { tw } from '../api'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useParams, Link } from 'react-router-dom'
import { Check, FolderKanban, Plus, Trash2, X } from 'lucide-react'
import { EmptyState, Field, Modal, ModalFooter, Spinner, toast, cx } from '../components/ui'
import type { Teamspace } from '../lib/types'

/** Không gian nhóm liên dự án (F54) — nhóm các project theo khoa/lớp/nhóm nghiên cứu. */
export function TeamspacesPage() {
  const { slug = '' } = useParams()
  const qc = useQueryClient()
  const { data: items, isLoading } = useQuery({ queryKey: ['teamspaces', slug], queryFn: () => tw.getApiV1WorkspacesSlugTeamspaces(slug) })
  const { data: projects } = useQuery({ queryKey: ['projects', slug], queryFn: () => tw.getApiV1WorkspacesSlugProjects(slug) })
  const [open, setOpen] = useState(false)
  const refresh = () => qc.invalidateQueries({ queryKey: ['teamspaces', slug] })

  return (
    <div className="mx-auto max-w-3xl overflow-y-auto p-4 sm:p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="w-full sm:w-auto">
          <h1 className="flex items-center gap-2 font-display text-xl font-bold text-1"><FolderKanban size={20} className="text-dntu-600" /> Không gian nhóm</h1>
          <p className="mt-0.5 text-[13px] text-3">Nhóm các project liên quan — theo khoa, lớp học phần hoặc nhóm nghiên cứu.</p>
        </div>
        <button className="btn btn-primary btn-sm" onClick={() => setOpen(true)}><Plus size={14} /> Không gian mới</button>
      </div>

      {isLoading && <div className="flex justify-center py-16"><Spinner size={24} /></div>}
      {!isLoading && !items?.length && (
        <div className="card"><EmptyState artwork="empty" title="Chưa có không gian nhóm"
          hint="Tạo không gian nhóm để xem tiến độ gộp của nhiều project cùng một nhóm."
          action={<button className="btn btn-primary btn-sm" onClick={() => setOpen(true)}><Plus size={14} /> Tạo không gian</button>} /></div>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {items?.map(t => <TeamspaceCard key={t.id} slug={slug} t={t} allProjects={projects ?? []} onDone={refresh} />)}
      </div>

      <TeamspaceModal slug={slug} open={open} onClose={() => setOpen(false)} projects={projects ?? []} onDone={refresh} />
    </div>
  )
}

function TeamspaceCard({ slug, t, allProjects, onDone }: {
  slug: string; t: Teamspace; allProjects: { id: string; name: string; key: string; color: string }[]; onDone: () => void
}) {
  const [expanded, setExpanded] = useState(false)
  const [picking, setPicking] = useState(false)
  const [renaming, setRenaming] = useState(false)
  const [name, setName] = useState(t.name)
  const { data: detail, refetch: refetchDetail } = useQuery({
    queryKey: ['teamspace', t.id], enabled: expanded,
    queryFn: () => tw.getApiV1WorkspacesSlugTeamspacesTid(slug, t.id),
  })
  const pct = t.totalItems ? Math.round((t.doneItems / t.totalItems) * 100) : 0

  return (
    <div className="card p-4">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white" style={{ background: t.color }}>
          <FolderKanban size={15} />
        </span>
        <div className="min-w-0 flex-1 cursor-pointer" onClick={() => setExpanded(e => !e)}>
          {renaming ? (
            <span className="flex items-center gap-1.5" onClick={e => e.stopPropagation()}>
              <input className="input py-1 text-[13px]" value={name} onChange={e => setName(e.target.value)} autoFocus
                onKeyDown={async e => { if (e.key === 'Enter') { await tw.patchApiV1WorkspacesSlugTeamspacesTid(slug, t.id, { name }); setRenaming(false); onDone() } if (e.key === 'Escape') setRenaming(false) }} />
              <button className="text-mint-600" onClick={async () => { await tw.patchApiV1WorkspacesSlugTeamspacesTid(slug, t.id, { name }); setRenaming(false); onDone() }}><Check size={14} /></button>
              <button className="text-3" onClick={() => { setRenaming(false); setName(t.name) }}><X size={14} /></button>
            </span>
          ) : (
            <div className="truncate text-[14px] font-semibold text-1" onDoubleClick={() => setRenaming(true)} title="Bấm đúp để đổi tên">{t.name}</div>
          )}
          <div className="mt-0.5 text-[12px] text-3">{t.projectCount} project · {t.doneItems}/{t.totalItems} việc xong{t.description ? ` · ${t.description}` : ''}</div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-ink-200 dark:bg-ink-700">
            <div className="h-full transition-all" style={{ width: `${pct}%`, background: t.color }} />
          </div>
        </div>
        <button className="text-3 hover:text-dntu-600" title="Xóa không gian" onClick={async () => {
          try { await tw.deleteApiV1WorkspacesSlugTeamspacesTid(slug, t.id); onDone(); toast.ok('Đã xóa không gian nhóm.') }
          catch { toast.err('Không xóa được.') }
        }}><Trash2 size={14} /></button>
      </div>

      {expanded && (
        <div className="mt-3 border-t border-app pt-3">
          {!detail && <div className="flex justify-center py-3"><Spinner /></div>}
          {detail?.projects?.map(p => (
            <Link key={p.projectId} to={`/${slug}/projects/${p.projectId}`} className="flex items-center gap-2.5 rounded-md px-2 py-1.5 hover:bg-app">
              <span className="flex h-6 w-6 items-center justify-center rounded text-[9px] font-bold text-white" style={{ background: p.color }}>{p.key.slice(0, 2)}</span>
              <span className="min-w-0 flex-1 truncate text-[13px] text-1">{p.name}</span>
              <span className="text-[12px] tabular-nums text-3">{p.done}/{p.total}</span>
            </Link>
          ))}
          {detail && !detail.projects.length && <p className="py-1.5 text-[12.5px] text-3">Chưa có project nào trong không gian.</p>}
          <div className="mt-2">
            {!picking ? (
              <button className="btn btn-outline btn-sm" onClick={() => setPicking(true)}><Plus size={12} /> Thêm project</button>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                {allProjects.filter(p => !detail?.projects?.some(d => d.projectId === p.id)).map(p => (
                  <button key={p.id} className="chip border border-app text-[12px] text-2 hover:bg-app hover:text-1" onClick={async () => {
                    const ids = [...(detail?.projects?.map(d => d.projectId) ?? []), p.id]
                    await tw.patchApiV1WorkspacesSlugTeamspacesTid(slug, t.id, { projectIds: ids }); setPicking(false); onDone(); refetchDetail()
                  }}><span className="mr-1 inline-block h-2 w-2 rounded-full" style={{ background: p.color }} />{p.name}</button>
                ))}
                <button className="text-3 hover:text-1" onClick={() => setPicking(false)}><X size={14} /></button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

function TeamspaceModal({ slug, open, onClose, projects, onDone }: {
  slug: string; open: boolean; onClose: () => void
  projects: { id: string; name: string; color: string }[]; onDone: () => void
}) {
  const [name, setName] = useState('')
  const [desc, setDesc] = useState('')
  const [color, setColor] = useState('#ab1f24')
  const [picked, setPicked] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const COLORS = ['#ab1f24', '#e8833a', '#f5a524', '#00a57d', '#5d9cec', '#8b5cf6', '#d6336c', '#46505c']

  async function submit() {
    if (!name.trim() || busy) return
    setBusy(true)
    try {
      await tw.postApiV1WorkspacesSlugTeamspaces(slug, { name: name.trim(), description: desc.trim() || undefined, color, projectIds: picked })
      setName(''); setDesc(''); setPicked([])
      onDone(); onClose(); toast.ok('Đã tạo không gian nhóm.')
    } catch { toast.err('Không tạo được không gian nhóm.') }
    finally { setBusy(false) }
  }

  return (
    <Modal open={open} onClose={onClose} title="Không gian nhóm mới" description="Nhóm các project cùng khoa/lớp/nhóm để theo dõi tiến độ gộp.">
      <div className="space-y-4">
        <Field label="Tên không gian"><input className="input" value={name} onChange={e => setName(e.target.value)} placeholder="Ví dụ: Khoa CNTT — đồ án HK2" autoFocus /></Field>
        <Field label="Mô tả" optional><input className="input" value={desc} onChange={e => setDesc(e.target.value)} placeholder="Phạm vi nhóm…" /></Field>
        <Field label="Màu nhận diện">
          <div className="flex gap-2">
            {COLORS.map(c => <button type="button" key={c} onClick={() => setColor(c)} className={cx('h-6 w-6 rounded-md transition-transform', color === c && 'scale-110 ring-2 ring-offset-1 ring-ink-400')} style={{ background: c }} />)}
          </div>
        </Field>
        <Field label="Gắn project" optional>
          <div className="flex flex-wrap gap-1.5">
            {projects.map(p => {
              const on = picked.includes(p.id)
              return <button type="button" key={p.id} onClick={() => setPicked(s => on ? s.filter(x => x !== p.id) : [...s, p.id])}
                className={cx('chip border text-[12px]', on ? 'border-dntu-600 bg-dntu-50 text-dntu-700 dark:bg-dntu-950 dark:text-dntu-200' : 'border-app text-2 hover:text-1')}>
                {on && <Check size={11} />} {p.name}
              </button>
            })}
          </div>
        </Field>
      </div>
      <ModalFooter>
        <button className="btn btn-outline" onClick={onClose}>Hủy</button>
        <button className="btn btn-primary" disabled={busy || name.trim().length < 2} onClick={submit}><Check size={14} /> Tạo không gian</button>
      </ModalFooter>
    </Modal>
  )
}
