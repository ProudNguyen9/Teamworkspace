import { useState, type FormEvent } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Archive, ArchiveRestore, Bell, BellOff, Download, GitBranch, History, Link2, Paperclip, Plus, Send, Trash2, X } from 'lucide-react'
import { del, get, patch, post, upload } from '../lib/api'
import { useAuth } from '../stores/auth'
import { Avatar, Dropdown, MenuItem, PriorityBadge, toast, cx } from '../components/ui'
import { fmtDate, timeAgo } from '../lib/utils'
import type { ItemDetail, State, Label, Sprint, Module, MemberInfo, Comment, Activity } from '../lib/types'

// Editor dùng chung cho peek panel và trang chi tiết
export function ItemEditor({ slug, pid, item, onChanged, compact }: {
  slug: string; pid: string; item: ItemDetail; onChanged: () => Promise<void> | void; compact?: boolean
}) {
  const { me } = useAuth()
  const [editingDesc, setEditingDesc] = useState(false)
  const [desc, setDesc] = useState('')
  const [tab, setTab] = useState<'comments' | 'activity'>('comments')

  const { data: states } = useQuery({ queryKey: ['states', pid], queryFn: () => get<State[]>(`/api/v1/workspaces/${slug}/projects/${pid}/states`) })
  const { data: labels } = useQuery({ queryKey: ['labels', pid], queryFn: () => get<Label[]>(`/api/v1/workspaces/${slug}/projects/${pid}/labels`) })
  const { data: sprints } = useQuery({ queryKey: ['sprints', pid], queryFn: () => get<Sprint[]>(`/api/v1/workspaces/${slug}/projects/${pid}/sprints`) })
  const { data: modules } = useQuery({ queryKey: ['modules', pid], queryFn: () => get<Module[]>(`/api/v1/workspaces/${slug}/projects/${pid}/modules`) })
  const { data: members } = useQuery({ queryKey: ['project-members', pid], queryFn: () => get<MemberInfo[]>(`/api/v1/workspaces/${slug}/projects/${pid}/members`) })
  const { data: links, refetch: refetchLinks } = useQuery({ queryKey: ['item-links', item.id], queryFn: () => get<any[]>(`/api/v1/workspaces/${slug}/projects/${pid}/items/${item.id}/links`) })
  const itemBase = `/api/v1/workspaces/${slug}/projects/${pid}/items/${item.id}`
  const { data: relations, refetch: refetchRelations } = useQuery({ queryKey: ['item-relations', item.id], queryFn: () => get<any[]>(`${itemBase}/relations`) })
  const { data: attachments, refetch: refetchAttachments } = useQuery({ queryKey: ['item-attachments', item.id], queryFn: () => get<any[]>(`${itemBase}/attachments`) })
  const { data: versions } = useQuery({ queryKey: ['item-versions', item.id], queryFn: () => get<any[]>(`${itemBase}/description-versions`), enabled: tab === 'activity' })

  async function update(body: Record<string, unknown>) {
    try {
      await patch(`/api/v1/workspaces/${slug}/projects/${pid}/items/${item.id}`, body)
      await onChanged()
    } catch { toast.err('Không cập nhật được.') }
  }

  async function toggleArchive() {
    await post(`/api/v1/workspaces/${slug}/projects/${pid}/items/${item.id}/archive${item.archived ? '?restore=true' : ''}`)
    toast.ok(item.archived ? 'Đã khôi phục.' : 'Đã lưu trữ công việc.')
    await onChanged()
  }

  async function toggleSubscribe() {
    await post(`/api/v1/workspaces/${slug}/projects/${pid}/items/${item.id}/subscribe${item.subscribed ? '?unsub=true' : ''}`)
    await onChanged()
  }

  return (
    <div className={cx('grid gap-0', compact ? 'grid-cols-1' : 'lg:grid-cols-[1fr_280px]')}>
      {/* main column */}
      <div className="px-5 py-4">
        <input className="w-full bg-transparent text-xl font-bold text-1 outline-none placeholder:text-3"
          defaultValue={item.title} key={item.id + item.title}
          onBlur={e => { const v = e.target.value.trim(); if (v && v !== item.title) update({ title: v }) }}
          onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }} />

        {item.parentTitle && <div className="mt-1 text-xs text-3">Thuộc: <span className="font-medium text-2">{item.parentKey} — {item.parentTitle}</span></div>}

        <ItemReactions base={itemBase} reactions={(item as any).reactions ?? []} onChanged={onChanged} />

        {/* description */}
        <div className="mt-5">
          <div className="mb-1.5 flex items-center justify-between">
            <h3 className="text-[13px] font-bold text-1">Mô tả</h3>
            {!editingDesc && <button className="text-xs font-medium text-dntu-600 hover:underline" onClick={() => { setDesc(htmlToText(item.descriptionHtml) ? stripTags(item.descriptionHtml) : ''); setEditingDesc(true) }}>Sửa</button>}
          </div>
          {editingDesc ? (
            <div>
              <textarea className="input font-normal" rows={7} value={desc} onChange={e => setDesc(e.target.value)} placeholder="Mô tả chi tiết, yêu cầu, tiêu chí nghiệm thu…" autoFocus />
              <div className="mt-2 flex gap-2">
                <button className="btn btn-primary btn-sm" onClick={async () => { await update({ descriptionHtml: desc.split('\n').filter(Boolean).map(l => `<p>${escapeHtml(l)}</p>`).join('') }); setEditingDesc(false) }}>Lưu mô tả</button>
                <button className="btn btn-outline btn-sm" onClick={() => setEditingDesc(false)}>Hủy</button>
              </div>
            </div>
          ) : item.descriptionHtml ? (
            <div className="rich-text cursor-text rounded-lg px-1 py-0.5 text-2 hover:bg-ink-50 dark:hover:bg-ink-800/40" onClick={() => { setDesc(stripTags(item.descriptionHtml)); setEditingDesc(true) }}
              dangerouslySetInnerHTML={{ __html: item.descriptionHtml }} />
          ) : (
            <button className="w-full rounded-lg border border-dashed border-app py-4 text-center text-[13px] text-3 hover:border-ink-400 hover:text-2"
              onClick={() => { setDesc(''); setEditingDesc(true) }}>Thêm mô tả…</button>
          )}
        </div>

        {/* links */}
        <div className="mt-5">
          <h3 className="mb-1.5 flex items-center gap-1.5 text-[13px] font-bold text-1"><Link2 size={13} /> Liên kết</h3>
          {links?.map(l => (
            <div key={l.id} className="group flex items-center gap-2 py-1 text-[13px]">
              <a href={l.url} target="_blank" rel="noreferrer" className="min-w-0 flex-1 truncate text-dntu-600 hover:underline">{l.title}</a>
              <button className="hidden text-3 hover:text-dntu-600 group-hover:block" onClick={async () => { await del(`/api/v1/workspaces/${slug}/projects/${pid}/items/${item.id}/links/${l.id}`); refetchLinks() }}><X size={12} /></button>
            </div>
          ))}
          <AddLink slug={slug} pid={pid} itemId={item.id} onDone={refetchLinks} />
        </div>

        <Relations slug={slug} pid={pid} itemId={item.id} relations={relations ?? []} onChanged={refetchRelations} />

        <Attachments slug={slug} itemId={item.id} base={itemBase} attachments={attachments ?? []} onChanged={refetchAttachments} />

        {/* comments / activity */}
        <div className="mt-6">
          <div className="mb-3 flex gap-1 border-b border-app">
            {(['comments', 'activity'] as const).map(t => (
              <button key={t} onClick={() => setTab(t)}
                className={cx('border-b-2 px-3 py-1.5 text-[13px] font-medium', tab === t ? 'border-dntu-600 text-dntu-600' : 'border-transparent text-3 hover:text-1')}>
                {t === 'comments' ? 'Bình luận' : 'Hoạt động'}
              </button>
            ))}
          </div>
          {tab === 'comments' ? <Comments slug={slug} pid={pid} itemId={item.id} meId={me?.id} /> : (
            <>
              <ActivityList slug={slug} pid={pid} itemId={item.id} />
              {!!versions?.length && (
                <details className="mt-4">
                  <summary className="flex cursor-pointer items-center gap-1.5 text-[12px] font-semibold text-3 hover:text-1"><History size={12} /> {versions.length} phiên bản mô tả</summary>
                  <div className="mt-2 space-y-2">
                    {versions.map((v: any) => (
                      <div key={v.id} className="rounded-lg border border-app p-2.5 text-xs">
                        <div className="mb-1 text-[10px] text-3">{timeAgo(v.createdAt)}</div>
                        <div className="line-clamp-3 text-2">{v.text || v.html?.replace(/<[^>]+>/g, '')}</div>
                      </div>
                    ))}
                  </div>
                </details>
              )}
            </>
          )}
        </div>
      </div>

      {/* properties sidebar */}
      <div className={cx('space-y-4 border-app px-5 py-4', compact ? 'border-t' : 'border-l bg-surface')}>
        <div className="flex gap-1.5">
          <button className="btn btn-outline btn-sm flex-1" onClick={toggleSubscribe}>
            {item.subscribed ? <><BellOff size={13} /> Bỏ theo dõi</> : <><Bell size={13} /> Theo dõi</>}
          </button>
          <button className="btn btn-outline btn-sm" onClick={toggleArchive} title={item.archived ? 'Khôi phục' : 'Lưu trữ'}>
            {item.archived ? <ArchiveRestore size={13} /> : <Archive size={13} />}
          </button>
        </div>

        <Prop label="Trạng thái">
          <select className="input py-1.5 text-[13px]" value={item.stateId} onChange={e => update({ stateId: e.target.value })}>
            {states?.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </Prop>

        <Prop label="Độ ưu tiên">
          <select className="input py-1.5 text-[13px]" value={item.priority} onChange={e => update({ priority: e.target.value })}>
            {[['None', 'Không'], ['Low', 'Thấp'], ['Medium', 'Trung bình'], ['High', 'Cao'], ['Urgent', 'Khẩn cấp']].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </Prop>

        <Prop label="Người thực hiện">
          <div className="mb-1.5 flex flex-wrap gap-1.5">
            {item.assignees.map(a => (
              <span key={a.id} className="chip bg-ink-100 text-1 dark:bg-ink-800">
                {a.displayName}
                <button className="text-3 hover:text-dntu-600" onClick={() => update({ assigneeIds: item.assignees.filter(x => x.id !== a.id).map(x => x.id) })}><X size={10} /></button>
              </span>
            ))}
          </div>
          <Dropdown trigger={<button className="btn btn-outline btn-sm w-full text-xs"><Plus size={12} /> Giao cho…</button>} width={240}>
            {close => members?.map(m => (
              <MenuItem key={m.userId} label={m.displayName} icon={<Avatar name={m.displayName} src={m.avatarUrl} size={18} />}
                onClick={() => { close(); if (!item.assignees.some(a => a.id === m.userId)) update({ assigneeIds: [...item.assignees.map(a => a.id), m.userId] }) }} />
            )) ?? <div className="p-2 text-xs text-3">Đang tải…</div>}
          </Dropdown>
        </Prop>

        <Prop label="Nhãn">
          <div className="flex flex-wrap gap-1.5">
            {labels?.map(l => {
              const active = item.labels.some(x => x.id === l.id)
              return (
                <button key={l.id} className={cx('chip border transition-all', active ? 'border-current' : 'border-transparent opacity-55 hover:opacity-100')}
                  style={{ background: l.color + '1c', color: l.color }}
                  onClick={() => update({ labelIds: active ? item.labels.filter(x => x.id !== l.id).map(x => x.id) : [...item.labels.map(x => x.id), l.id] })}>
                  {l.name}
                </button>
              )
            })}
            {!labels?.length && <span className="text-xs text-3">Chưa có nhãn — tạo trong cài đặt project.</span>}
          </div>
        </Prop>

        <Prop label="Ngày bắt đầu">
          <input type="date" className="input py-1.5 text-[13px]" value={item.startDate ?? ''} onChange={e => update(e.target.value ? { startDate: e.target.value } : { clearStartDate: true })} />
        </Prop>
        <Prop label="Hạn hoàn thành">
          <input type="date" className="input py-1.5 text-[13px]" value={item.dueDate ?? ''} onChange={e => update(e.target.value ? { dueDate: e.target.value } : { clearDueDate: true })} />
        </Prop>

        <Prop label="Ước lượng (điểm)">
          <input type="number" min={0} max={100} className="input py-1.5 text-[13px]" value={item.estimatePoints ?? ''} placeholder="—"
            onChange={e => update(e.target.value ? { estimatePoints: Number(e.target.value) } : { clearEstimate: true })} />
        </Prop>

        {!!sprints?.length && (
          <Prop label="Sprint">
            <select className="input py-1.5 text-[13px]" value={item.sprintId ?? ''} onChange={e => update(e.target.value ? { sprintId: e.target.value } : { clearSprint: true })}>
              <option value="">— Không thuộc sprint —</option>
              {sprints.filter(s => !s.archived).map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </Prop>
        )}

        {!!modules?.length && (
          <Prop label="Modules">
            <div className="flex flex-wrap gap-1.5">
              {modules.filter(m => !m.archived).map(m => {
                const active = item.moduleIds.includes(m.id)
                return (
                  <button key={m.id} className={cx('chip border', active ? 'border-dntu-600 bg-dntu-50 text-dntu-700 dark:bg-dntu-950 dark:text-dntu-300' : 'border-app text-2')}
                    onClick={() => update({ moduleIds: active ? item.moduleIds.filter(x => x !== m.id) : [...item.moduleIds, m.id] })}>
                    {m.name}
                  </button>
                )
              })}
            </div>
          </Prop>
        )}

        <div className="border-t border-app pt-3 text-[11px] leading-relaxed text-3">
          <div>Tạo: {fmtDate(item.createdAt)}</div>
          <div>Cập nhật: {timeAgo(item.updatedAt)}</div>
          {item.completedAt && <div>Hoàn thành: {fmtDate(item.completedAt)}</div>}
        </div>
      </div>
    </div>
  )
}

function Prop({ label, children }: { label: string; children: React.ReactNode }) {
  return <div><div className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-3">{label}</div>{children}</div>
}

function stripTags(html: string) { return html.replace(/<br\s*\/?>/gi, '\n').replace(/<\/p>\s*<p>/gi, '\n').replace(/<[^>]+>/g, '').trim() }
function htmlToText(html: string) { return html.replace(/<[^>]+>/g, '').trim().length > 0 }
function escapeHtml(s: string) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;') }

function AddLink({ slug, pid, itemId, onDone }: { slug: string; pid: string; itemId: string; onDone: () => void }) {
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [url, setUrl] = useState('')
  async function submit(e: FormEvent) {
    e.preventDefault()
    try {
      await post(`/api/v1/workspaces/${slug}/projects/${pid}/items/${itemId}/links`, { title: title.trim(), url: url.trim() })
      setTitle(''); setUrl(''); setOpen(false); onDone()
    } catch { toast.err('Liên kết không hợp lệ.') }
  }
  if (!open) return <button className="mt-1 text-xs font-medium text-dntu-600 hover:underline" onClick={() => setOpen(true)}>+ Thêm liên kết</button>
  return (
    <form onSubmit={submit} className="mt-2 space-y-1.5">
      <input className="input py-1 text-xs" placeholder="Tiêu đề" value={title} onChange={e => setTitle(e.target.value)} required autoFocus />
      <input className="input py-1 text-xs" placeholder="https://…" value={url} onChange={e => setUrl(e.target.value)} required />
      <div className="flex gap-1.5"><button className="btn btn-primary btn-sm">Thêm</button><button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpen(false)}>Hủy</button></div>
    </form>
  )
}

function Comments({ slug, pid, itemId, meId }: { slug: string; pid: string; itemId: string; meId?: string }) {
  const { data: comments, refetch } = useQuery({ queryKey: ['comments', itemId], queryFn: () => get<Comment[]>(`/api/v1/workspaces/${slug}/projects/${pid}/items/${itemId}/comments`) })
  const [text, setText] = useState('')

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!text.trim()) return
    try {
      await post(`/api/v1/workspaces/${slug}/projects/${pid}/items/${itemId}/comments`, { bodyHtml: `<p>${escapeHtml(text.trim()).replace(/\n/g, '<br/>')}</p>` })
      setText(''); refetch()
    } catch { toast.err('Không gửi được bình luận.') }
  }

  async function react(commentId: string, emoji: string) {
    await post(`/api/v1/workspaces/${slug}/projects/${pid}/items/${itemId}/comments/${commentId}/reactions`, { emoji })
    refetch()
  }

  return (
    <div>
      <form onSubmit={submit} className="mb-4 flex gap-2">
        <Avatar name="me" size={28} />
        <div className="flex-1">
          <textarea className="input py-2 text-[13px]" rows={2} placeholder="Viết bình luận…" value={text} onChange={e => setText(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) submit(e) }} />
          {text.trim() && <button className="btn btn-primary btn-sm mt-1.5"><Send size={12} /> Gửi <kbd className="text-[9px] opacity-70">Ctrl+Enter</kbd></button>}
        </div>
      </form>
      <div className="space-y-4">
        {comments?.map(c => (
          <div key={c.id} className="flex gap-2.5">
            <Avatar name={c.authorName} src={c.authorAvatar} size={28} />
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline gap-2">
                <span className="text-[13px] font-semibold text-1">{c.authorName}</span>
                <span className="text-[11px] text-3">{timeAgo(c.createdAt)}{c.editedAt ? ' · đã sửa' : ''}</span>
              </div>
              <div className="rich-text mt-0.5 text-2" dangerouslySetInnerHTML={{ __html: c.bodyHtml }} />
              <div className="mt-1 flex items-center gap-1">
                {c.reactions.map(r => (
                  <button key={r.emoji} onClick={() => react(c.id, r.emoji)}
                    className={cx('chip border text-xs', r.mine ? 'border-dntu-400 bg-dntu-50 dark:bg-dntu-950' : 'border-app')}>
                    {r.emoji} {r.count}
                  </button>
                ))}
                {['👍', '❤️', '🎉'].filter(e => !c.reactions.some(r => r.emoji === e && r.mine)).slice(0, 3).map(e => (
                  <button key={e} className="rounded px-1 text-xs opacity-0 transition-opacity hover:bg-ink-100 group-hover:opacity-100 dark:hover:bg-ink-800" style={{ opacity: 0.35 }}
                    onClick={() => react(c.id, e)}>{e}</button>
                ))}
                {c.authorId === meId && (
                  <button className="ml-1 text-[11px] text-3 hover:text-dntu-600" onClick={async () => { await del(`/api/v1/workspaces/${slug}/projects/${pid}/items/${itemId}/comments/${c.id}`); refetch() }}>
                    <Trash2 size={11} />
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
        {!comments?.length && <div className="py-3 text-center text-xs text-3">Chưa có bình luận — bắt đầu thảo luận với nhóm.</div>}
      </div>
    </div>
  )
}

function ActivityList({ slug, pid, itemId }: { slug: string; pid: string; itemId: string }) {
  const { data } = useQuery({ queryKey: ['activity', itemId], queryFn: () => get<Activity[]>(`/api/v1/workspaces/${slug}/projects/${pid}/items/${itemId}/activity`) })
  const label = (a: Activity) => {
    if (a.action === 'created') return 'đã tạo công việc'
    if (a.action === 'commented') return 'đã bình luận'
    if (a.action === 'archived') return 'đã lưu trữ'
    if (a.action === 'restored') return 'đã khôi phục'
    if (a.field === 'state') return 'đã đổi trạng thái'
    if (a.field === 'assignees') return 'đã đổi người thực hiện'
    if (a.field === 'priority') return 'đã đổi độ ưu tiên'
    if (a.field === 'dueDate') return 'đã đổi hạn hoàn thành'
    if (a.field === 'sprint') return 'đã đổi sprint'
    if (a.field === 'title') return 'đã đổi tiêu đề'
    if (a.field === 'description') return 'đã sửa mô tả'
    return 'đã cập nhật'
  }
  return (
    <div className="space-y-2.5">
      {data?.map(a => (
        <div key={a.id} className="flex items-baseline gap-2 text-[13px]">
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-dntu-400" />
          <span className="text-2"><b className="font-semibold text-1">{a.actorName}</b> {label(a)}</span>
          <span className="ml-auto shrink-0 text-[11px] text-3">{timeAgo(a.createdAt)}</span>
        </div>
      ))}
      {!data?.length && <div className="py-3 text-center text-xs text-3">Chưa có hoạt động nào.</div>}
    </div>
  )
}

export { PriorityBadge }


// ---------- reactions ----------
const EMOJIS = ['👍', '❤️', '🎉', '🚀', '👀']
function ItemReactions({ base, reactions, onChanged }: { base: string; reactions: { emoji: string; count: number; mine: boolean }[]; onChanged: () => Promise<void> | void }) {
  async function toggle(emoji: string) {
    await post(`${base}/reactions`, { emoji })
    await onChanged()
  }
  const grouped = new Map(reactions.map(r => [r.emoji, r]))
  return (
    <div className="mt-2 flex items-center gap-1.5">
      {EMOJIS.map(e => {
        const g = grouped.get(e)
        return (
          <button key={e} onClick={() => toggle(e)}
            className={cx('rounded-full border px-2 py-0.5 text-xs transition-all hover:scale-105',
              g?.mine ? 'border-dntu-500 bg-dntu-50 dark:bg-dntu-950' : 'border-app hover:border-ink-400')}>
            {e}{g ? ` ${g.count}` : ''}
          </button>
        )
      })}
    </div>
  )
}

// ---------- relations ----------
const REL_LABELS: Record<string, string> = {
  Relates: 'Liên quan tới', Duplicate: 'Trùng với', DuplicatedBy: 'Bị trùng bởi',
  BlockedBy: 'Bị chặn bởi', Blocking: 'Đang chặn', StartAfter: 'Bắt đầu sau', FinishBefore: 'Kết thúc trước',
}
function Relations({ slug, pid, itemId, relations, onChanged }: { slug: string; pid: string; itemId: string; relations: any[]; onChanged: () => void }) {
  const [adding, setAdding] = useState(false)
  const [type, setType] = useState('Relates')
  const [q, setQ] = useState('')
  const { data: found } = useQuery({
    queryKey: ['rel-search', pid, q],
    enabled: adding && q.length >= 2,
    queryFn: () => get<{ items: { id: string; title: string; key: string }[] }>(`/api/v1/workspaces/${slug}/search?q=${encodeURIComponent(q)}`),
  })
  return (
    <div className="mt-5">
      <h3 className="mb-1.5 flex items-center gap-1.5 text-[13px] font-bold text-1"><GitBranch size={13} /> Quan hệ</h3>
      {relations.map(r => (
        <div key={r.id} className="group flex items-center gap-2 py-1 text-[13px]">
          <span className="chip bg-ink-100 text-[10px] text-3 dark:bg-ink-800">{REL_LABELS[r.type] ?? r.type}</span>
          <span className="min-w-0 flex-1 truncate text-2">#{r.otherSequence} {r.otherTitle}</span>
          <button className="hidden text-3 hover:text-dntu-600 group-hover:block" onClick={async () => { await del(`/api/v1/workspaces/${slug}/projects/${pid}/items/${itemId}/relations/${r.id}`); onChanged() }}><X size={12} /></button>
        </div>
      ))}
      {adding ? (
        <div className="mt-1 space-y-1.5">
          <div className="flex gap-1.5">
            <select className="input w-auto py-1 text-xs" value={type} onChange={e => setType(e.target.value)}>
              {['Relates', 'Duplicate', 'BlockedBy', 'Blocking', 'StartAfter', 'FinishBefore'].map(t => <option key={t} value={t}>{REL_LABELS[t]}</option>)}
            </select>
            <input className="input py-1 text-xs" placeholder="Tìm công việc…" value={q} onChange={e => setQ(e.target.value)} autoFocus />
          </div>
          {found?.items?.filter((i: any) => i.id !== itemId).slice(0, 5).map((i: any) => (
            <button key={i.id} className="block w-full rounded px-2 py-1 text-left text-xs text-2 hover:bg-ink-100 dark:hover:bg-ink-800"
              onClick={async () => {
                try { await post(`/api/v1/workspaces/${slug}/projects/${pid}/items/${itemId}/relations`, { otherItemId: i.id, type }) } catch { /* trùng */ }
                setAdding(false); setQ(''); onChanged()
              }}>
              <span className="font-mono text-[10px] text-3">{i.key}</span> {i.title}
            </button>
          ))}
          <button className="text-xs text-3 hover:text-1" onClick={() => setAdding(false)}>Hủy</button>
        </div>
      ) : (
        <button className="mt-0.5 flex items-center gap-1 text-xs font-medium text-3 hover:text-dntu-600" onClick={() => setAdding(true)}><Plus size={11} /> Thêm quan hệ</button>
      )}
    </div>
  )
}

// ---------- attachments ----------
function Attachments({ slug, base, attachments, onChanged }: { slug: string; itemId: string; base: string; attachments: any[]; onChanged: () => void }) {
  const [busy, setBusy] = useState(false)
  async function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > 25 * 1024 * 1024) { toast.err('File tối đa 25MB.'); return }
    setBusy(true)
    try {
      const form = new FormData()
      form.append('file', file)
      await upload(`${base}/attachments`, form)
      onChanged()
    } catch { toast.err('Upload thất bại.') }
    finally { setBusy(false); e.target.value = '' }
  }
  const fmtSize = (n: number) => n > 1048576 ? `${(n / 1048576).toFixed(1)}MB` : `${Math.max(1, Math.round(n / 1024))}KB`
  return (
    <div className="mt-5">
      <h3 className="mb-1.5 flex items-center gap-1.5 text-[13px] font-bold text-1"><Paperclip size={13} /> Đính kèm</h3>
      {attachments.map(a => (
        <div key={a.id} className="group flex items-center gap-2 py-1 text-[13px]">
          <a href={`/api/v1/files/${a.assetId}`} target="_blank" rel="noreferrer" className="flex min-w-0 flex-1 items-center gap-1.5 truncate text-dntu-600 hover:underline">
            <Download size={11} /> {a.fileName}
          </a>
          <span className="text-[10px] text-3">{fmtSize(a.size)}</span>
          <button className="hidden text-3 hover:text-dntu-600 group-hover:block" onClick={async () => { await del(`/api/v1/workspaces/${slug}/attachments/${a.id}`); onChanged() }}><X size={12} /></button>
        </div>
      ))}
      <label className={cx('mt-0.5 inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-3 hover:text-dntu-600', busy && 'pointer-events-none opacity-50')}>
        <Plus size={11} /> {busy ? 'Đang tải lên…' : 'Đính kèm file'}
        <input type="file" className="hidden" onChange={pick} />
      </label>
    </div>
  )
}
