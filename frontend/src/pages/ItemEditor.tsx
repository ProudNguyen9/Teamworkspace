import { useState, type FormEvent } from 'react'
import { tw } from '../api'
import { useQuery } from '@tanstack/react-query'
import { Archive, ArchiveRestore, Bell, BellOff, Download, GitBranch, History, Link2, Paperclip, Plus, Send, Trash2, X } from 'lucide-react'
import { useAuth } from '../stores/auth'
import { Avatar, Dropdown, MenuItem, PriorityBadge, toast, cx } from '../components/ui'
import { fmtDate, timeAgo } from '../lib/utils'
import { RichTextEditor } from '../components/RichTextEditor'
import type { ItemDetail, State, MemberInfo, Comment, Activity } from '../lib/types'

// Editor dùng chung cho peek panel và trang chi tiết
export function ItemEditor({ slug, pid, item, onChanged, compact }: {
  slug: string; pid: string; item: ItemDetail; onChanged: () => Promise<void> | void; compact?: boolean
}) {
  const { me } = useAuth()
  const [editingDesc, setEditingDesc] = useState(false)
  const [tab, setTab] = useState<'comments' | 'activity'>('comments')

  const { data: states } = useQuery({ queryKey: ['states', pid], queryFn: () => tw.getApiV1WorkspacesSlugProjectsPidStates(slug, pid) })
  const { data: labels } = useQuery({ queryKey: ['labels', pid], queryFn: () => tw.getApiV1WorkspacesSlugProjectsPidLabels(slug, pid) })
  const { data: kinds } = useQuery({ queryKey: ['kinds', pid], queryFn: () => tw.getApiV1WorkspacesSlugProjectsPidKinds(slug, pid) })
  const { data: sprints } = useQuery({ queryKey: ['sprints', pid], queryFn: () => tw.getApiV1WorkspacesSlugProjectsPidSprints(slug, pid) })
  const { data: modules } = useQuery({ queryKey: ['modules', pid], queryFn: () => tw.getApiV1WorkspacesSlugProjectsPidModules(slug, pid) })
  const { data: members } = useQuery({ queryKey: ['project-members', pid], queryFn: () => tw.getApiV1WorkspacesSlugProjectsPidMembers(slug, pid) })
  const { data: projects } = useQuery({ queryKey: ['projects', slug], queryFn: () => tw.getApiV1WorkspacesSlugProjects(slug) })
  const { data: teams } = useQuery({ queryKey: ['teams', slug], queryFn: () => tw.getApiV1WorkspacesSlugTeams(slug) })
  const estimateScale = projects?.find(p => p.id === pid)?.estimateScale ?? 'Points'
  const { data: links, refetch: refetchLinks } = useQuery({ queryKey: ['item-links', item.id], queryFn: () => tw.getApiV1WorkspacesSlugProjectsPidItemsIidLinks(slug, pid, item.id) })
  const { data: relations, refetch: refetchRelations } = useQuery({ queryKey: ['item-relations', item.id], queryFn: () => tw.getApiV1WorkspacesSlugProjectsPidItemsIidRelations(slug!, pid!, item.id) })
  const { data: attachments, refetch: refetchAttachments } = useQuery({ queryKey: ['item-attachments', item.id], queryFn: () => tw.getApiV1WorkspacesSlugProjectsPidItemsIidAttachments(slug!, pid!, item.id) })
  const { data: versions } = useQuery({ queryKey: ['item-versions', item.id], queryFn: () => tw.getApiV1WorkspacesSlugProjectsPidItemsIidDescriptionVersions(slug!, pid!, item.id), enabled: tab === 'activity' })

  async function update(body: Record<string, unknown>) {
    try {
      await tw.patchApiV1WorkspacesSlugProjectsPidItemsIid(slug, pid, item.id, body)
      await onChanged()
    } catch { toast.err('Không cập nhật được.') }
  }

  async function toggleArchive() {
    await tw.postApiV1WorkspacesSlugProjectsPidItemsIidArchive(slug, pid, item.id, (item.archived ? { restore: true } : {}))
    toast.ok(item.archived ? 'Đã khôi phục.' : 'Đã lưu trữ công việc.')
    await onChanged()
  }

  async function toggleSubscribe() {
    await tw.postApiV1WorkspacesSlugProjectsPidItemsIidSubscribe(slug, pid, item.id, (item.subscribed ? { unsub: true } : {}))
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

        <ItemReactions onToggle={async emoji => { await tw.postApiV1WorkspacesSlugProjectsPidItemsIidReactions(slug!, pid!, item.id, { emoji }) }} reactions={(item as any).reactions ?? []} onChanged={onChanged} />

        {/* description */}
        <div className="mt-5">
          <div className="mb-1.5 flex items-center justify-between">
            <h3 className="text-[13px] font-bold text-1">Mô tả</h3>
            {!editingDesc && <button className="text-xs font-medium text-dntu-600 hover:underline" onClick={() => setEditingDesc(true)}>Sửa</button>}
          </div>
          {editingDesc ? (
            <RichTextEditor initialHtml={item.descriptionHtml} minHeight={150} saveLabel="Lưu mô tả"
              onCancel={() => setEditingDesc(false)}
              onSave={async html => { await update({ descriptionHtml: html }); setEditingDesc(false) }} />
          ) : item.descriptionHtml ? (
            <div className="rich-text cursor-text rounded-lg px-1 py-0.5 text-2 hover:bg-ink-50 dark:hover:bg-ink-800/40" onClick={() => setEditingDesc(true)}
              dangerouslySetInnerHTML={{ __html: item.descriptionHtml }} />
          ) : (
            <button className="w-full rounded-lg border border-dashed border-app py-4 text-center text-[13px] text-3 hover:border-ink-400 hover:text-2"
              onClick={() => setEditingDesc(true)}>Thêm mô tả…</button>
          )}
        </div>

        {/* links */}
        <div className="mt-5">
          <h3 className="mb-1.5 flex items-center gap-1.5 text-[13px] font-bold text-1"><Link2 size={13} /> Liên kết</h3>
          {links?.map(l => (
            <div key={l.id} className="group flex items-center gap-2 py-1 text-[13px]">
              <a href={l.url} target="_blank" rel="noreferrer" className="min-w-0 flex-1 truncate text-dntu-600 hover:underline">{l.title}</a>
              <button className="hidden text-3 hover:text-dntu-600 group-hover:block" onClick={async () => { await tw.deleteApiV1WorkspacesSlugProjectsPidItemsIidLinksLid(slug, pid, item.id, l.id); refetchLinks() }}><X size={12} /></button>
            </div>
          ))}
          <AddLink slug={slug} pid={pid} itemId={item.id} onDone={refetchLinks} />
        </div>

        <Relations slug={slug} pid={pid} itemId={item.id} relations={relations ?? []} onChanged={refetchRelations} />

        <SubItems slug={slug} pid={pid} item={item} states={states ?? []} onChanged={onChanged} />

        <Attachments slug={slug} pid={pid} itemId={item.id} attachments={attachments ?? []} onChanged={refetchAttachments} />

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
          {tab === 'comments' ? <Comments slug={slug} pid={pid} itemId={item.id} meId={me?.id} members={members ?? []} /> : (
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
        {item.isDraft && (
          <button className="btn btn-primary btn-sm mb-2 w-full" onClick={() => update({ isDraft: false })}>Xuất bản nháp</button>
        )}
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

        {!!kinds?.length && (
          <Prop label="Loại công việc">
            <select className="input py-1.5 text-[13px]" value={item.kindId ?? ''} onChange={e => update({ kindId: e.target.value || '00000000-0000-0000-0000-000000000000' })}>
              <option value="">— Không phân loại —</option>
              {kinds.map(k => <option key={k.id} value={k.id}>{k.name}</option>)}
            </select>
          </Prop>
        )}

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

        {estimateScale !== 'None' && (
          <Prop label={estimateScale === 'Time' ? 'Ước lượng (giờ)' : 'Ước lượng (điểm)'}>
            <EstimateInput scale={estimateScale} value={item.estimatePoints} onChange={v => update(v == null ? { clearEstimate: true } : { estimatePoints: v })} />
          </Prop>
        )}

        {!!sprints?.length && (
          <Prop label="Sprint">
            <select className="input py-1.5 text-[13px]" value={item.sprintId ?? ''} onChange={e => update(e.target.value ? { sprintId: e.target.value } : { clearSprint: true })}>
              <option value="">— Không thuộc sprint —</option>
              {sprints.filter(s => !s.archived).map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </Prop>
        )}

        {!!teams?.length && (
          <Prop label="Team phụ trách">
            <select className="input py-1.5 text-[13px]" value={item.teamId ?? ''} onChange={e => update(e.target.value ? { teamId: e.target.value } : { clearTeam: true })}>
              <option value="">— Không gán team —</option>
              {teams.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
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

function EstimateInput({ scale, value, onChange }: { scale: string; value?: number | null; onChange: (value: number | null) => void }) {
  if (scale === 'Fibonacci' || scale === 'Linear') {
    const values = scale === 'Fibonacci' ? [1, 2, 3, 5, 8, 13, 21] : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
    return (
      <select className="input py-1.5 text-[13px]" value={value ?? ''} onChange={e => onChange(e.target.value ? Number(e.target.value) : null)}>
        <option value="">— Chưa ước lượng —</option>
        {values.map(v => <option key={v} value={v}>{v} điểm</option>)}
      </select>
    )
  }
  return <input type="number" min={0} max={scale === 'Time' ? 999 : 100} className="input py-1.5 text-[13px]" value={value ?? ''} placeholder="—"
    onChange={e => onChange(e.target.value ? Number(e.target.value) : null)} />
}

function Prop({ label, children }: { label: string; children: React.ReactNode }) {
  return <div><div className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-3">{label}</div>{children}</div>
}

function stripTags(html: string) { return html.replace(/<br\s*\/?>/gi, '\n').replace(/<\/p>\s*<p>/gi, '\n').replace(/<[^>]+>/g, '').trim() }
function escapeHtml(s: string) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;') }

function SubItems({ slug, pid, item, states, onChanged }: { slug: string; pid: string; item: ItemDetail; states: State[]; onChanged: () => Promise<void> | void }) {
  const [title, setTitle] = useState('')
  const { data, refetch } = useQuery({
    queryKey: ['subitems', item.id],
    queryFn: () => tw.getApiV1WorkspacesSlugProjectsPidItems(slug, pid, { parentId: item.id, includeSubtasks: true, pageSize: 100 }),
  })
  const rows = data?.items ?? []
  const done = rows.filter(i => i.stateGroup === 'Completed' || i.stateGroup === 'Cancelled').length
  const pct = rows.length ? Math.round(done * 100 / rows.length) : 0

  async function create(e: FormEvent) {
    e.preventDefault()
    if (!title.trim()) return
    try {
      await tw.postApiV1WorkspacesSlugProjectsPidItems(slug, pid, { title: title.trim(), parentId: item.id })
      setTitle(''); refetch(); await onChanged()
    } catch { toast.err('Không tạo được việc con.') }
  }

  async function setState(id: string, stateId: string) {
    try { await tw.patchApiV1WorkspacesSlugProjectsPidItemsIid(slug, pid, id, { stateId }); refetch(); await onChanged() }
    catch { toast.err('Không đổi được trạng thái việc con.') }
  }

  return (
    <div className="mt-5">
      <div className="mb-1.5 flex items-center justify-between">
        <h3 className="text-[13px] font-bold text-1">Việc con</h3>
        {!!rows.length && <span className="text-[11px] text-3">{done}/{rows.length} · {pct}%</span>}
      </div>
      {!!rows.length && <div className="mb-2 h-1.5 overflow-hidden rounded-full bg-ink-100 dark:bg-ink-800"><div className="h-full rounded-full bg-mint-500 transition-all" style={{ width: pct + '%' }} /></div>}
      <div className="space-y-1">
        {rows.map(i => (
          <div key={i.id} className="flex items-center gap-2 rounded-lg px-1 py-1 text-[13px] hover:bg-ink-50 dark:hover:bg-ink-800/40">
            <span className="chip shrink-0 bg-ink-100 font-mono text-[10px] text-3 dark:bg-ink-800">{i.key}</span>
            <span className={cx('min-w-0 flex-1 truncate text-2', (i.stateGroup === 'Completed' || i.stateGroup === 'Cancelled') && 'line-through opacity-60')}>{i.title}</span>
            <select className="w-28 cursor-pointer rounded border-0 bg-transparent py-0.5 text-xs focus:ring-1 focus:ring-dntu-500" style={{ color: i.stateColor }}
              value={i.stateId} onChange={e => setState(i.id, e.target.value)}>
              {states.map(st => <option key={st.id} value={st.id}>{st.name}</option>)}
            </select>
          </div>
        ))}
        {!rows.length && <div className="text-xs text-3">Chia nhỏ công việc thành các bước nghiệm thu hoặc task cho từng thành viên.</div>}
      </div>
      <form onSubmit={create} className="mt-2 flex gap-1.5">
        <input className="input py-1 text-xs" placeholder="Thêm việc con…" value={title} onChange={e => setTitle(e.target.value)} />
        <button className="btn btn-outline btn-sm" disabled={!title.trim()}><Plus size={12} /></button>
      </form>
    </div>
  )
}

function AddLink({ slug, pid, itemId, onDone }: { slug: string; pid: string; itemId: string; onDone: () => void }) {
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [url, setUrl] = useState('')
  async function submit(e: FormEvent) {
    e.preventDefault()
    try {
      await tw.postApiV1WorkspacesSlugProjectsPidItemsIidLinks(slug, pid, itemId, { title: title.trim(), url: url.trim() })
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

function Comments({ slug, pid, itemId, meId, members }: { slug: string; pid: string; itemId: string; meId?: string; members: MemberInfo[] }) {
  const { data: comments, refetch } = useQuery({ queryKey: ['comments', itemId], queryFn: () => tw.getApiV1WorkspacesSlugProjectsPidItemsIidComments(slug, pid, itemId) })
  const [text, setText] = useState('')
  const [replyTo, setReplyTo] = useState<Comment | null>(null)
  const [editing, setEditing] = useState<Comment | null>(null)
  const [editText, setEditText] = useState('')
  const [mention, setMention] = useState<{ start: number; query: string } | null>(null)
  const [mentionIdx, setMentionIdx] = useState(0)

  const mentionCandidates = mention
    ? members.filter(m => (m.displayName + ' ' + m.email).toLowerCase().includes(mention.query.toLowerCase())).slice(0, 5)
    : []

  function onTextChange(e: React.ChangeEvent<HTMLTextAreaElement>) {
    const v = e.target.value
    setText(v)
    const caret = e.target.selectionStart ?? v.length
    const before = v.slice(0, caret)
    const m = before.match(/(?:^|\s)@([\w.+-]*)$/)
    if (m) setMention({ start: caret - m[1].length - 1, query: m[1] })
    else setMention(null)
    setMentionIdx(0)
  }

  function pickMember(m: MemberInfo) {
    if (!mention) return
    const caret = mention.start + mention.query.length + 1
    setText(text.slice(0, mention.start) + '@' + m.email + ' ' + text.slice(caret))
    setMention(null)
  }

  function onMentionKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (mention && mentionCandidates.length) {
      if (e.key === 'ArrowDown') { e.preventDefault(); setMentionIdx(i => (i + 1) % mentionCandidates.length); return }
      if (e.key === 'ArrowUp') { e.preventDefault(); setMentionIdx(i => (i - 1 + mentionCandidates.length) % mentionCandidates.length); return }
      if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); pickMember(mentionCandidates[mentionIdx]); return }
      if (e.key === 'Escape') { setMention(null); return }
    }
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) submit(e)
  }

  // hiển thị mention @email thành chip tên người dùng
  const renderBody = (html: string) => {
    let out = html
    for (const m of members) {
      const escaped = m.email.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      out = out.replace(new RegExp('@' + escaped.replace('@', '\\@'), 'g'),
        `<span class="mention-chip">@${escapeHtml(m.displayName)}</span>`)
    }
    return out
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!text.trim()) return
    try {
      await tw.postApiV1WorkspacesSlugProjectsPidItemsIidComments(slug, pid, itemId, { bodyHtml: `<p>${escapeHtml(text.trim()).replace(/\n/g, '<br/>')}</p>`, parentId: replyTo?.id })
      setText(''); setReplyTo(null); refetch()
    } catch { toast.err('Không gửi được bình luận.') }
  }

  async function react(commentId: string, emoji: string) {
    await tw.postApiV1WorkspacesSlugProjectsPidItemsIidCommentsCidReactions(slug, pid, itemId, commentId, { emoji })
    refetch()
  }

  async function saveEdit() {
    if (!editing || !editText.trim()) return
    try {
      await tw.patchApiV1WorkspacesSlugProjectsPidItemsIidCommentsCid(slug, pid, itemId, editing.id, { bodyHtml: `<p>${escapeHtml(editText.trim()).replace(/\n/g, '<br/>')}</p>` })
      setEditing(null); setEditText(''); refetch()
    } catch { toast.err('Không sửa được bình luận.') }
  }

  const depthOf = (c: Comment) => {
    let depth = 0, cur: Comment | undefined = c, guard = 0
    while (cur?.parentId && guard++ < 8) { depth++; cur = comments?.find(x => x.id === cur?.parentId) }
    return depth
  }

  return (
    <div>
      <form onSubmit={submit} className="mb-4 flex gap-2">
        <Avatar name="me" size={28} />
        <div className="flex-1">
          {replyTo && (
            <div className="mb-1.5 flex items-center gap-2 rounded-lg bg-ink-100 px-2 py-1 text-[11px] text-2 dark:bg-ink-800">
              Đang trả lời <b>{replyTo.authorName}</b>
              <button type="button" className="ml-auto text-3 hover:text-dntu-600" onClick={() => setReplyTo(null)}><X size={11} /></button>
            </div>
          )}
          <div className="relative">
            <textarea className="input py-2 text-[13px]" rows={2} placeholder={replyTo ? 'Viết câu trả lời… (gõ @ để nhắc ai đó)' : 'Viết bình luận… (gõ @ để nhắc ai đó)'} value={text} onChange={onTextChange}
              onKeyDown={onMentionKeyDown} />
            {mention && mentionCandidates.length > 0 && (
              <div className="card absolute left-0 top-full z-30 mt-1 w-64 p-1 shadow-xl">
                {mentionCandidates.map((m, i) => (
                  <button type="button" key={m.userId} onMouseDown={e => { e.preventDefault(); pickMember(m) }}
                    className={cx('flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[12px]', i === mentionIdx ? 'bg-dntu-50 dark:bg-dntu-950' : 'hover:bg-ink-100 dark:hover:bg-ink-800')}>
                    <Avatar name={m.displayName} src={m.avatarUrl} size={20} />
                    <span className="min-w-0 flex-1 truncate font-medium text-1">{m.displayName}</span>
                    <span className="truncate text-[10px] text-3">{m.email}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
          {text.trim() && <button className="btn btn-primary btn-sm mt-1.5"><Send size={12} /> Gửi <kbd className="text-[9px] opacity-70">Ctrl+Enter</kbd></button>}
        </div>
      </form>
      <div className="space-y-4">
        {comments?.map(c => {
          const depth = depthOf(c)
          return (
            <div key={c.id} className={cx('flex gap-2.5', depth > 0 && 'border-l-2 border-app pl-3')} style={{ marginLeft: depth * 24 }}>
              <Avatar name={c.authorName} src={c.authorAvatar} size={28} />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline gap-2">
                  <span className="text-[13px] font-semibold text-1">{c.authorName}</span>
                  <span className="text-[11px] text-3">{timeAgo(c.createdAt)}{c.editedAt ? ' · đã sửa' : ''}</span>
                </div>
                {editing?.id === c.id ? (
                  <div className="mt-1.5">
                    <textarea className="input py-2 text-[13px]" rows={3} value={editText} onChange={e => setEditText(e.target.value)} autoFocus />
                    <div className="mt-1.5 flex gap-1.5">
                      <button className="btn btn-primary btn-sm" onClick={saveEdit} disabled={!editText.trim()}>Lưu</button>
                      <button className="btn btn-ghost btn-sm" onClick={() => { setEditing(null); setEditText('') }}>Hủy</button>
                    </div>
                  </div>
                ) : (
                  <div className="rich-text mt-0.5 text-2" dangerouslySetInnerHTML={{ __html: renderBody(c.bodyHtml) }} />
                )}
                <div className="mt-1 flex items-center gap-1">
                  {c.reactions.map(r => (
                    <button key={r.emoji} onClick={() => react(c.id, r.emoji)}
                      className={cx('chip border text-xs', r.mine ? 'border-dntu-400 bg-dntu-50 dark:bg-dntu-950' : 'border-app')}>
                      {r.emoji} {r.count}
                    </button>
                  ))}
                  {['👍', '❤️', '🎉'].filter(e => !c.reactions.some(r => r.emoji === e && r.mine)).slice(0, 3).map(e => (
                    <button key={e} className="rounded px-1 text-xs hover:bg-ink-100 dark:hover:bg-ink-800" style={{ opacity: 0.45 }}
                      onClick={() => react(c.id, e)}>{e}</button>
                  ))}
                  <button className="ml-1 text-[11px] font-medium text-3 hover:text-dntu-600" onClick={() => { setReplyTo(c); setText('') }}>Trả lời</button>
                  {c.authorId === meId && (
                    <>
                      <button className="text-[11px] font-medium text-3 hover:text-dntu-600" onClick={() => { setEditing(c); setEditText(stripTags(c.bodyHtml)) }}>Sửa</button>
                      <button className="text-[11px] text-3 hover:text-dntu-600" onClick={async () => { await tw.deleteApiV1WorkspacesSlugProjectsPidItemsIidCommentsCid(slug, pid, itemId, c.id); refetch() }}>
                        <Trash2 size={11} />
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          )
        })}
        {!comments?.length && <div className="py-3 text-center text-xs text-3">Chưa có bình luận — bắt đầu thảo luận với nhóm.</div>}
      </div>
    </div>
  )
}

function ActivityList({ slug, pid, itemId }: { slug: string; pid: string; itemId: string }) {
  const { data } = useQuery({ queryKey: ['activity', itemId], queryFn: () => tw.getApiV1WorkspacesSlugProjectsPidItemsIidActivity(slug, pid, itemId) })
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
function ItemReactions({ onToggle, reactions, onChanged }: { onToggle: (emoji: string) => Promise<void>; reactions: { emoji: string; count: number; mine: boolean }[]; onChanged: () => Promise<void> | void }) {
  async function toggle(emoji: string) {
    await onToggle(emoji)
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
    queryFn: () => tw.getApiV1WorkspacesSlugSearch(slug, { q }),
  })
  return (
    <div className="mt-5">
      <h3 className="mb-1.5 flex items-center gap-1.5 text-[13px] font-bold text-1"><GitBranch size={13} /> Quan hệ</h3>
      {relations.map(r => (
        <div key={r.id} className="group flex items-center gap-2 py-1 text-[13px]">
          <span className="chip bg-ink-100 text-[10px] text-3 dark:bg-ink-800">{REL_LABELS[r.type] ?? r.type}</span>
          <span className="min-w-0 flex-1 truncate text-2">#{r.otherSequence} {r.otherTitle}</span>
          <button className="hidden text-3 hover:text-dntu-600 group-hover:block" onClick={async () => { await tw.deleteApiV1WorkspacesSlugProjectsPidItemsIidRelationsRid(slug, pid, itemId, r.id); onChanged() }}><X size={12} /></button>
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
                try { await tw.postApiV1WorkspacesSlugProjectsPidItemsIidRelations(slug, pid, itemId, { otherItemId: i.id, type }) } catch { /* trùng */ }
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
function Attachments({ slug, pid, itemId, attachments, onChanged }: { slug: string; pid: string; itemId: string; attachments: any[]; onChanged: () => void }) {
  const [busy, setBusy] = useState(false)
  async function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > 25 * 1024 * 1024) { toast.err('File tối đa 25MB.'); return }
    setBusy(true)
    try {
      await tw.postApiV1WorkspacesSlugProjectsPidItemsIidAttachments(slug, pid, itemId, { file })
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
          <button className="hidden text-3 hover:text-dntu-600 group-hover:block" onClick={async () => { await tw.deleteApiV1WorkspacesSlugAttachmentsAid(slug, a.id); onChanged() }}><X size={12} /></button>
        </div>
      ))}
      <label className={cx('mt-0.5 inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-3 hover:text-dntu-600', busy && 'pointer-events-none opacity-50')}>
        <Plus size={11} /> {busy ? 'Đang tải lên…' : 'Đính kèm file'}
        <input type="file" className="hidden" onChange={pick} />
      </label>
    </div>
  )
}
