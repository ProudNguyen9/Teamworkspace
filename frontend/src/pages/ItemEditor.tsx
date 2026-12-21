import { useState, type FormEvent, type ReactNode } from 'react'
import { tw } from '../api'
import { useQuery } from '@tanstack/react-query'
import {
  Archive, ArchiveRestore, Bell, BellOff, Boxes, CalendarClock, CalendarDays, Check, Download, Flag, Gauge, GitBranch, GitCommitHorizontal, GitPullRequest, History, Layers,
  Link2, ListTree, Package, Paperclip, Plus, Send, Shapes, ShieldCheck, SmilePlus, Tag, Timer, Trash2, UsersRound, X, Link as LinkIcon, CornerDownRight, Clock3, CircleUser, Copy, Ban, Hand, ArrowRightToLine, ArrowLeftToLine,
} from 'lucide-react'
import { useAuth } from '../stores/auth'
import { Avatar, DateChip, Dropdown, MenuItem, PriorityBadge, PriorityIcon, SelectChip, StateIcon, toast, cx } from '../components/ui'
import { fmtDate, fmtActivityDate, priorityMeta, PRIORITIES, timeAgo } from '../lib/utils'
import { RichTextEditor } from '../components/RichTextEditor'
import type { ItemDetail, State, MemberInfo, Comment, Activity } from '../lib/types'

type Panel = 'sub' | 'link' | 'relation' | 'approvals' | 'worklogs' | null

// Editor dùng chung cho peek panel và trang chi tiết
export function ItemEditor({ slug, pid, item, onChanged, compact }: {
  slug: string; pid: string; item: ItemDetail; onChanged: () => Promise<void> | void; compact?: boolean
}) {
  const { me } = useAuth()
  const [editingDesc, setEditingDesc] = useState(false)
  const [tab, setTab] = useState<'comments' | 'activity'>('comments')
  const [panel, setPanel] = useState<Panel>(null)
  const [uploading, setUploading] = useState(false)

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
  const { data: milestones } = useQuery({ queryKey: ['milestones', pid], queryFn: () => tw.getApiV1WorkspacesSlugProjectsPidMilestones(slug, pid) })
  const { data: releases } = useQuery({ queryKey: ['releases', pid], queryFn: () => tw.getApiV1WorkspacesSlugProjectsPidReleases(slug, pid) })
  const { data: customFields } = useQuery({ queryKey: ['custom-fields', pid], queryFn: () => tw.getApiV1WorkspacesSlugProjectsPidCustomFields(slug, pid) })
  const { data: externalRefs, refetch: refetchRefs } = useQuery({ queryKey: ['item-refs', item.id], queryFn: () => tw.getApiV1WorkspacesSlugProjectsPidItemsIidExternalRefs(slug, pid, item.id) })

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

  async function upload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > 25 * 1024 * 1024) { toast.err('File tối đa 25MB.'); return }
    setUploading(true)
    try { await tw.postApiV1WorkspacesSlugProjectsPidItemsIidAttachments(slug, pid, item.id, { file }); refetchAttachments() }
    catch { toast.err('Upload thất bại.') }
    finally { setUploading(false); e.target.value = '' }
  }

  async function copyLink() {
    const url = `${location.origin}/${slug}/projects/${pid}/items/${item.id}`
    try { await navigator.clipboard.writeText(url); toast.ok('Đã sao chép liên kết công việc.') } catch { toast.err('Trình duyệt không cho sao chép.') }
  }

  const state = states?.find(s => s.id === item.stateId)
  const togglePanel = (p: Panel) => setPanel(cur => cur === p ? null : p)

  /* ---------- thuộc tính chính: nằm ngay dưới tiêu đề ---------- */
  const primaryProps = (
    <div className="flex flex-wrap items-center gap-1">
      <Dropdown width={220} trigger={<Chip>{state ? <StateIcon group={state.group} color={state.color} /> : <StateIcon group="Backlog" color="#8a93a5" />}<span>{state?.name ?? 'Trạng thái'}</span></Chip>}>
        {close => states?.map(s => (
          <MenuItem key={s.id} label={s.name} icon={<StateIcon group={s.group} color={s.color} />}
            onClick={() => { close(); if (s.id !== item.stateId) update({ stateId: s.id }) }} />
        ))}
      </Dropdown>
      <Dropdown width={200} trigger={<Chip><PriorityIcon value={item.priority} /><span className={cx(item.priority === 'None' && 'text-3')}>{item.priority === 'None' ? 'Độ ưu tiên' : priorityMeta(item.priority).label}</span></Chip>}>
        {close => PRIORITIES.map(p => (
          <MenuItem key={p.value} label={p.label} icon={<PriorityIcon value={p.value} />} onClick={() => { close(); if (p.value !== item.priority) update({ priority: p.value }) }} />
        ))}
      </Dropdown>
      <AssigneePicker item={item} members={members ?? []} update={update} compact={compact} />
      <DateChip icon={<CalendarClock size={14} strokeWidth={1.75} />} placeholder={compact ? '—' : 'Ngày bắt đầu'} value={item.startDate}
        onChange={v => update(v ? { startDate: v } : { clearStartDate: true })} />
      <DateChip icon={<CalendarDays size={14} strokeWidth={1.75} />} placeholder={compact ? 'Hạn' : 'Hạn hoàn thành'} value={item.dueDate}
        onChange={v => update(v ? { dueDate: v } : { clearDueDate: true })} />
    </div>
  )

  /* ---------- thuộc tính phụ: cột phải dạng nhãn — giá trị ---------- */
  const secondaryProps = (
    <div className={compact ? 'grid grid-cols-2 gap-x-3' : 'space-y-0.5'}>
      <PropRow icon={<Tag size={15} />} label="Nhãn">
        <Dropdown width={220} trigger={
          <ValueBtn empty={!item.labels.length} placeholder="Thêm nhãn">
            <span className="flex flex-wrap gap-1">
              {item.labels.map(l => (
                <span key={l.id} className="inline-flex items-center gap-1.5 rounded-md border border-app px-1.5 py-px text-[12px] text-1">
                  <span className="h-2 w-2 rounded-full" style={{ background: l.color }} />{l.name}
                </span>
              ))}
            </span>
          </ValueBtn>}>
          {() => labels?.length ? labels.map(l => {
            const active = item.labels.some(x => x.id === l.id)
            return <MenuItem key={l.id} label={l.name} icon={<CheckDot active={active} color={l.color} />}
              onClick={() => update({ labelIds: active ? item.labels.filter(x => x.id !== l.id).map(x => x.id) : [...item.labels.map(x => x.id), l.id] })} />
          }) : <div className="p-2 text-xs text-3">Chưa có nhãn — tạo trong cài đặt project.</div>}
        </Dropdown>
      </PropRow>

      {!!kinds?.length && (
        <PropRow icon={<Shapes size={15} />} label="Loại">
          <Dropdown width={220} trigger={<ValueBtn empty={!item.kindId} placeholder="Không phân loại">{kinds.find(k => k.id === item.kindId)?.name}</ValueBtn>}>
            {close => [
              <MenuItem key="none" label="Không phân loại" icon={<CheckMark active={!item.kindId} />} onClick={() => { close(); update({ kindId: '00000000-0000-0000-0000-000000000000' }) }} />,
              ...kinds.map(k => <MenuItem key={k.id} label={k.name} icon={<CheckMark active={item.kindId === k.id} />} onClick={() => { close(); update({ kindId: k.id }) }} />),
            ]}
          </Dropdown>
        </PropRow>
      )}

      {estimateScale !== 'None' && (
        <PropRow icon={<Gauge size={15} />} label={estimateScale === 'Time' ? 'Ước lượng (giờ)' : 'Ước lượng'}>
          <EstimateInput scale={estimateScale} value={item.estimatePoints} onChange={v => update(v == null ? { clearEstimate: true } : { estimatePoints: v })} />
        </PropRow>
      )}

      {!!sprints?.length && (
        <PropRow icon={<Layers size={15} />} label="Sprint">
          <Dropdown width={220} trigger={<ValueBtn empty={!item.sprintId} placeholder="Chưa xếp sprint">{item.sprintName ?? sprints.find(s => s.id === item.sprintId)?.name}</ValueBtn>}>
            {close => [
              <MenuItem key="none" label="Không thuộc sprint" icon={<CheckMark active={!item.sprintId} />} onClick={() => { close(); update({ clearSprint: true }) }} />,
              ...sprints.filter(s => !s.archived).map(s => <MenuItem key={s.id} label={s.name} icon={<CheckMark active={item.sprintId === s.id} />} onClick={() => { close(); update({ sprintId: s.id }) }} />),
            ]}
          </Dropdown>
        </PropRow>
      )}

      {!!modules?.filter(m => !m.archived).length && (
        <PropRow icon={<Boxes size={15} />} label="Modules">
          <Dropdown width={220} trigger={
            <ValueBtn empty={!item.moduleIds.length} placeholder="Thêm module">
              <span className="flex flex-wrap gap-1">
                {modules.filter(m => item.moduleIds.includes(m.id)).map(m => (
                  <span key={m.id} className="inline-flex items-center gap-1 rounded-md border border-app px-1.5 py-px text-[12px] text-1"><Boxes size={11} className="text-3" />{m.name}</span>
                ))}
              </span>
            </ValueBtn>}>
            {() => modules.filter(m => !m.archived).map(m => {
              const active = item.moduleIds.includes(m.id)
              return <MenuItem key={m.id} label={m.name} icon={<CheckMark active={active} />}
                onClick={() => update({ moduleIds: active ? item.moduleIds.filter(x => x !== m.id) : [...item.moduleIds, m.id] })} />
            })}
          </Dropdown>
        </PropRow>
      )}

      {!!teams?.length && (
        <PropRow icon={<UsersRound size={15} />} label="Team">
          <Dropdown width={220} trigger={<ValueBtn empty={!item.teamId} placeholder="Chưa gán team">{item.teamName ?? teams.find(t => t.id === item.teamId)?.name}</ValueBtn>}>
            {close => [
              <MenuItem key="none" label="Không gán team" icon={<CheckMark active={!item.teamId} />} onClick={() => { close(); update({ clearTeam: true }) }} />,
              ...teams.map(t => <MenuItem key={t.id} label={t.name} icon={<CheckMark active={item.teamId === t.id} />} onClick={() => { close(); update({ teamId: t.id }) }} />),
            ]}
          </Dropdown>
        </PropRow>
      )}

      {item.parentTitle && (
        <PropRow icon={<CornerDownRight size={15} />} label="Việc cha">
          <span className="block truncate px-2 text-[13px] text-1"><span className="font-mono text-[12px] text-3">{item.parentKey}</span> {item.parentTitle}</span>
        </PropRow>
      )}

      {!!milestones?.length && (
        <PropRow icon={<Flag size={15} />} label="Mốc">
          <Dropdown width={220} trigger={<ValueBtn empty={!item.milestoneId} placeholder="Chưa gán mốc">{item.milestoneName ?? milestones.find(m => m.id === item.milestoneId)?.name}</ValueBtn>}>
            {close => [
              <MenuItem key="none" label="Không gán mốc" icon={<CheckMark active={!item.milestoneId} />} onClick={() => { close(); update({ clearMilestone: true }) }} />,
              ...milestones.map(m => <MenuItem key={m.id} label={m.name} icon={<CheckMark active={item.milestoneId === m.id} />} onClick={() => { close(); update({ milestoneId: m.id }) }} />),
            ]}
          </Dropdown>
        </PropRow>
      )}

      {!!releases?.length && (
        <PropRow icon={<Package size={15} />} label="Phát hành">
          <Dropdown width={220} trigger={<ValueBtn empty={!item.releaseId} placeholder="Chưa xếp phiên bản">{item.releaseName ?? releases.find(r => r.id === item.releaseId)?.name}</ValueBtn>}>
            {close => [
              <MenuItem key="none" label="Không xếp phiên bản" icon={<CheckMark active={!item.releaseId} />} onClick={() => { close(); update({ clearRelease: true }) }} />,
              ...releases.map(r => <MenuItem key={r.id} label={r.version ? `${r.name} · v${r.version}` : r.name} icon={<CheckMark active={item.releaseId === r.id} />} onClick={() => { close(); update({ releaseId: r.id }) }} />),
            ]}
          </Dropdown>
        </PropRow>
      )}

      {/* F45 — trường tùy chỉnh áp cho loại công việc này */}
      {customFields?.filter(f => !f.kindId || f.kindId === item.kindId).map(f => (
        <CustomFieldRow key={f.id} field={f} value={(item.customValues ?? []).find(v => v.fieldId === f.id)?.value}
          onChange={v => update({ customValues: { [f.id]: v } })} />
      ))}
    </div>
  )

  const meta = (
    <div className={cx('text-[12.5px] text-3', compact ? 'flex flex-wrap gap-x-4 gap-y-1' : 'space-y-1.5')}>
      <div className="flex items-center gap-2"><CircleUser size={14} /> Tạo ngày {fmtDate(item.createdAt)}</div>
      <div className="flex items-center gap-2"><Clock3 size={14} /> Cập nhật {timeAgo(item.updatedAt)}</div>
      {item.completedAt && <div className="flex items-center gap-2 text-mint-700 dark:text-mint-100"><Check size={14} /> Hoàn thành ngày {fmtDate(item.completedAt)}</div>}
    </div>
  )

  const actions = (
    <div className="flex items-center gap-1">
      <button className="inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-app bg-surface px-2.5 text-[13px] font-medium text-1 transition-colors hover:bg-app" onClick={toggleSubscribe}>
        {item.subscribed ? <><BellOff size={14} /> Bỏ theo dõi</> : <><Bell size={14} /> Theo dõi</>}
      </button>
      <IconAction title="Sao chép liên kết" onClick={copyLink}><LinkIcon size={15} /></IconAction>
      <IconAction title={item.archived ? 'Khôi phục' : 'Lưu trữ'} onClick={toggleArchive}>{item.archived ? <ArchiveRestore size={15} /> : <Archive size={15} />}</IconAction>
    </div>
  )

  const actionsIcon = (
    <div className="flex shrink-0 items-center gap-1">
      <IconAction title={item.subscribed ? 'Bỏ theo dõi' : 'Theo dõi'} onClick={toggleSubscribe}>{item.subscribed ? <BellOff size={15} /> : <Bell size={15} />}</IconAction>
      <IconAction title="Sao chép liên kết" onClick={copyLink}><LinkIcon size={15} /></IconAction>
      <IconAction title={item.archived ? 'Khôi phục' : 'Lưu trữ'} onClick={toggleArchive}>{item.archived ? <ArchiveRestore size={15} /> : <Archive size={15} />}</IconAction>
    </div>
  )

  const main = (
    <div className={cx(compact ? 'px-5 py-3' : 'mx-auto w-full max-w-[820px] px-4 py-7 sm:px-6 lg:px-10')}>
      {(!compact || item.isDraft || item.archived) && (
        <div className="flex items-center gap-2 text-[12.5px]">
          {!compact && <span className="font-mono font-medium text-3">{item.key}</span>}
          {item.isDraft && <span className="rounded bg-amber-50 px-1.5 py-px text-[11px] font-semibold text-amber-700 dark:bg-amber-500/15 dark:text-amber-200">Bản nháp</span>}
          {item.archived && <span className="rounded bg-ink-100 px-1.5 py-px text-[11px] font-semibold text-2 dark:bg-ink-800">Đã lưu trữ</span>}
        </div>
      )}

      <div className={cx('flex items-start gap-3', !compact && 'block')}>
      <textarea rows={1} className="mt-1.5 w-full min-w-0 flex-1 resize-none overflow-hidden bg-transparent font-display text-[26px] font-semibold leading-tight text-1 outline-none no-focus-ring [field-sizing:content] placeholder:text-3"
        defaultValue={item.title} key={item.id + item.title}
        onBlur={e => { const v = e.target.value.trim(); if (v && v !== item.title) update({ title: v }) }}
        onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); (e.target as HTMLTextAreaElement).blur() } }} />
      {compact && <div className="pt-1.5">{actionsIcon}</div>}
      </div>

      <div className="mt-2 border-y border-app py-1">{primaryProps}</div>

      {item.isDraft && (
        <div className="mt-4 flex items-center justify-between rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-[13px] text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100">
          Công việc đang ở dạng nháp, chỉ bạn nhìn thấy.
          <button className="btn btn-primary btn-sm" onClick={() => update({ isDraft: false })}>Xuất bản</button>
        </div>
      )}

      {/* mô tả */}
      <div className="mt-3">
        {editingDesc ? (
          <RichTextEditor initialHtml={item.descriptionHtml} minHeight={160} saveLabel="Lưu mô tả"
            onCancel={() => setEditingDesc(false)}
            onSave={async html => { await update({ descriptionHtml: html }); setEditingDesc(false) }} />
        ) : item.descriptionHtml ? (
          <div className="rich-text -mx-2 cursor-text rounded-md px-2 py-1 text-[14.5px] text-1 transition-colors hover:bg-app" onClick={() => setEditingDesc(true)} title="Bấm để sửa mô tả"
            dangerouslySetInnerHTML={{ __html: item.descriptionHtml }} />
        ) : (
          <button className="-mx-2 w-[calc(100%+1rem)] rounded-md px-2 py-2 text-left text-[14.5px] text-3 transition-colors hover:bg-app" onClick={() => setEditingDesc(true)}>
            Thêm mô tả, tiêu chí nghiệm thu hoặc ghi chú cho nhóm…
          </button>
        )}
      </div>

      {/* reactions + thanh tác vụ */}
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <ItemReactions onToggle={async emoji => { await tw.postApiV1WorkspacesSlugProjectsPidItemsIidReactions(slug!, pid!, item.id, { emoji }) }} reactions={(item as any).reactions ?? []} onChanged={onChanged} />
      </div>
      <div className={cx('mt-3 inline-flex items-center divide-x divide-(--tw-border) rounded-md border border-app bg-surface', compact ? 'flex-nowrap [&_button_svg]:hidden' : 'flex-wrap')}>
        <ToolBtn active={panel === 'sub'} onClick={() => togglePanel('sub')}><ListTree size={14} /> Việc con</ToolBtn>
        <ToolBtn active={panel === 'relation'} onClick={() => togglePanel('relation')}><GitBranch size={14} /> Quan hệ</ToolBtn>
        <ToolBtn active={panel === 'link'} onClick={() => togglePanel('link')}><Link2 size={14} /> Liên kết</ToolBtn>
        <ToolBtn active={panel === 'approvals'} onClick={() => togglePanel('approvals')}>
          <ShieldCheck size={14} /> Phê duyệt{!!item.pendingApprovals && <span className="ml-0.5 rounded-full bg-amber-100 px-1.5 text-[11px] font-semibold text-amber-700 dark:bg-amber-500/15 dark:text-amber-200">{item.pendingApprovals}</span>}
        </ToolBtn>
        <ToolBtn active={panel === 'worklogs'} onClick={() => togglePanel('worklogs')}>
          <Timer size={14} /> Ghi giờ{!!item.worklogMinutes && <span className="ml-0.5 rounded-full bg-mint-100 px-1.5 text-[11px] font-semibold text-mint-700 dark:bg-mint-500/15">{(item.worklogMinutes / 60).toFixed(1).replace(/\.0$/, '')}h</span>}
        </ToolBtn>
        <label className={cx('inline-flex h-8 cursor-pointer items-center gap-1.5 whitespace-nowrap px-2 text-[12.5px] text-2 transition-colors hover:bg-app hover:text-1', uploading && 'pointer-events-none opacity-50')} title="Đính kèm file (tối đa 25MB)">
          <Paperclip size={14} />{uploading ? ' Đang tải…' : compact ? '' : ' Đính kèm'}
          <input type="file" className="hidden" onChange={upload} />
        </label>
      </div>

      <SubItems slug={slug} pid={pid} item={item} states={states ?? []} onChanged={onChanged} open={panel === 'sub'} onClose={() => setPanel(null)} />
      <Relations slug={slug} pid={pid} itemId={item.id} relations={relations ?? []} onChanged={refetchRelations} open={panel === 'relation'} onClose={() => setPanel(null)} />
      <Links slug={slug} pid={pid} itemId={item.id} links={links ?? []} onChanged={refetchLinks} open={panel === 'link'} onClose={() => setPanel(null)} />
      <Attachments slug={slug} itemAttachments={attachments ?? []} onChanged={refetchAttachments} />
      <ApprovalsPanel slug={slug} pid={pid} item={item} meId={me?.id} members={members ?? []} onChanged={onChanged} open={panel === 'approvals'} onClose={() => setPanel(null)} />
      <WorklogsPanel slug={slug} pid={pid} item={item} meId={me?.id} meRole={members?.find(m => m.userId === me?.id)?.role} open={panel === 'worklogs'} onClose={() => setPanel(null)} onChanged={onChanged} />

      {/* F51 — liên kết issue bên ngoài (GitHub/GitLab) */}
      {!!externalRefs?.length && (
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {externalRefs.map(r => (
            <span key={r.id} className="chip group border border-app text-[12px] text-2" title={r.title || r.externalKey}>
              {r.kind === 'pr' ? <GitPullRequest size={11} className={r.status === 'merged' ? 'text-violet-600' : r.status === 'closed' ? 'text-dntu-600' : 'text-mint-600'} /> : r.kind === 'commit' ? <GitCommitHorizontal size={11} className="text-3" /> : <GitBranch size={11} className="text-3" />}
              <a href={r.url} target="_blank" rel="noreferrer" className="hover:text-dntu-600">{r.provider} {r.externalKey}{r.title ? ` — ${r.title}` : ''}</a>
              {r.kind === 'pr' && r.status && <span className="rounded-sm bg-ink-100 px-1 text-[10px] font-semibold uppercase text-2 dark:bg-ink-800">{r.status === 'merged' ? 'Đã merge' : r.status === 'closed' ? 'Đã đóng' : 'Đang mở'}</span>}
              <button className="opacity-0 transition-opacity group-hover:opacity-100 hover:text-dntu-600" title="Gỡ liên kết"
                onClick={async () => { try { await tw.deleteApiV1WorkspacesSlugProjectsPidItemsIidExternalRefsRid(slug, pid, item.id, r.id); refetchRefs() } catch { toast.err('Không gỡ được liên kết.') } }}>
                <X size={11} />
              </button>
            </span>
          ))}
        </div>
      )}

      {/* thuộc tính phụ: peek luôn hiện; trang đầy đủ hiện inline ở màn <lg (màn rộng có cột riêng) */}
      <div className={cx('mt-4 border-t border-app pt-3', !compact && 'lg:hidden')}>
        {secondaryProps}
        <div className="mt-3">{meta}</div>
      </div>

      {/* bình luận / hoạt động */}
      <div className="mt-5">
        <div className="mb-3 flex gap-4 border-b border-app">
          {(['comments', 'activity'] as const).map(t => (
            <button key={t} onClick={() => setTab(t)}
              className={cx('-mb-px border-b-2 pb-2 text-[13.5px] font-medium transition-colors', tab === t ? 'border-dntu-600 text-1' : 'border-transparent text-3 hover:text-1')}>
              {t === 'comments' ? 'Bình luận' : 'Hoạt động'}
            </button>
          ))}
        </div>
        {tab === 'comments' ? <Comments slug={slug} pid={pid} itemId={item.id} meId={me?.id} meName={me?.displayName ?? ''} meAvatar={me?.avatarUrl} members={members ?? []} /> : (
          <>
            <ActivityList slug={slug} pid={pid} itemId={item.id} states={states ?? []} members={members ?? []} />
            {!!versions?.length && (
              <details className="mt-4">
                <summary className="flex cursor-pointer items-center gap-1.5 text-[12.5px] font-medium text-3 hover:text-1"><History size={13} /> {versions.length} phiên bản mô tả</summary>
                <div className="mt-2 space-y-2">
                  {versions.map((v: any) => (
                    <div key={v.id} className="rounded-md border border-app p-2.5 text-xs">
                      <div className="mb-1 text-[11px] text-3">{timeAgo(v.createdAt)}</div>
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
  )

  if (compact) return main

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex h-11 shrink-0 items-center gap-2 border-b border-app bg-surface px-4">
        <span className="flex h-5 w-5 items-center justify-center rounded-[4px] bg-dntu-600 text-[8px] font-bold text-white">{item.projectKey.slice(0, 2)}</span>
        <span className="truncate text-[13px] text-2">{item.projectName}</span>
        <span className="text-3">/</span>
        <span className="shrink-0 whitespace-nowrap font-mono text-[12.5px] font-medium text-1">{item.key}</span>
        <div className="flex-1" />
        {actions}
      </div>
      <div className="flex min-h-0 flex-1">
        <div className="min-w-0 flex-1 overflow-y-auto">{main}</div>
        <aside className="hidden w-[320px] shrink-0 overflow-y-auto border-l border-app bg-surface px-4 py-6 lg:block">
          <div className="mb-3 flex items-baseline justify-between px-2">
            <h3 className="text-[14px] font-semibold text-1">Thuộc tính</h3>
            <span className="text-[11.5px] text-3">cập nhật {timeAgo(item.updatedAt)}</span>
          </div>
          {secondaryProps}
          <div className="mx-2 mt-5 border-t border-app pt-4">{meta}</div>
        </aside>
      </div>
    </div>
  )
}

/* ---------- control nhỏ ---------- */
function Chip({ children }: { children: ReactNode }) {
  return <button type="button" className="inline-flex h-8 items-center gap-1.5 rounded-md px-2 text-[13px] text-1 transition-colors hover:bg-app">{children}</button>
}

function ToolBtn({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return <button type="button" onClick={onClick} className={cx('inline-flex h-8 items-center gap-1.5 whitespace-nowrap px-2 text-[12.5px] transition-colors first:rounded-l-md hover:bg-app hover:text-1', active ? 'bg-app text-1' : 'text-2')}>{children}</button>
}

function IconAction({ title, onClick, children }: { title: string; onClick: () => void; children: ReactNode }) {
  return <button type="button" title={title} aria-label={title} onClick={onClick} className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-app bg-surface text-2 transition-colors hover:bg-app hover:text-1">{children}</button>
}

function PropRow({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <div className="grid min-h-8 grid-cols-[104px_minmax(0,1fr)] items-center gap-1">
      <span className="flex items-center gap-2 px-2 text-[13px] text-3">{icon}<span className="truncate">{label}</span></span>
      <div className="min-w-0">{children}</div>
    </div>
  )
}

function ValueBtn({ empty, placeholder, children }: { empty: boolean; placeholder: string; children?: ReactNode }) {
  return (
    <button type="button" className="flex min-h-8 w-full items-center rounded-md px-2 py-1 text-left text-[13px] text-1 transition-colors hover:bg-app">
      {empty ? <span className="text-3">{placeholder}</span> : children}
    </button>
  )
}

function CheckMark({ active }: { active: boolean }) {
  return <span className="flex w-[14px] justify-center">{active && <Check size={14} className="text-dntu-600" />}</span>
}
function CheckDot({ active, color }: { active: boolean; color: string }) {
  return (
    <span className="flex h-[14px] w-[14px] items-center justify-center rounded-full" style={{ background: active ? color : 'transparent', boxShadow: `inset 0 0 0 1.5px ${color}` }}>
      {active && <Check size={9} strokeWidth={3.5} className="text-white" />}
    </span>
  )
}


function AssigneePicker({ item, members, update, compact }: { item: ItemDetail; members: MemberInfo[]; update: (b: Record<string, unknown>) => void; compact?: boolean }) {
  const ids = item.assignees.map(a => a.id)
  return (
    <Dropdown width={240} trigger={
      <Chip>
        {item.assignees.length ? (
          <>
            <span className="flex -space-x-1.5">{item.assignees.slice(0, 3).map(a => <span key={a.id} className="rounded-full ring-2 ring-(--tw-surface)"><Avatar name={a.displayName} src={a.avatarUrl} size={20} /></span>)}</span>
            <span className="max-w-[140px] truncate">{item.assignees.length === 1 ? item.assignees[0].displayName : `${item.assignees.length} người`}</span>
          </>
        ) : <><UsersRound size={14} strokeWidth={1.75} className="text-3" />{!compact && <span className="text-3">Người thực hiện</span>}</>}
      </Chip>}>
      {() => members.length ? members.map(m => {
        const active = ids.includes(m.userId)
        return <MenuItem key={m.userId} label={m.displayName} icon={<span className="relative flex"><Avatar name={m.displayName} src={m.avatarUrl} size={18} />{active && <span className="absolute -bottom-1 -right-1 flex h-3 w-3 items-center justify-center rounded-full bg-dntu-600 text-white ring-2 ring-(--tw-surface)"><Check size={8} strokeWidth={4} /></span>}</span>}
          onClick={() => update({ assigneeIds: active ? ids.filter(x => x !== m.userId) : [...ids, m.userId] })} />
      }) : <div className="p-2 text-xs text-3">Đang tải thành viên…</div>}
    </Dropdown>
  )
}


function EstimateInput({ scale, value, onChange }: { scale: string; value?: number | null; onChange: (value: number | null) => void }) {
  if (scale === 'Fibonacci' || scale === 'Linear') {
    const values = scale === 'Fibonacci' ? [1, 2, 3, 5, 8, 13, 21] : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
    return (
      <Dropdown width={180} trigger={<ValueBtn empty={value == null} placeholder="Chưa ước lượng">{value} điểm</ValueBtn>}>
        {close => [
          <MenuItem key="none" label="Chưa ước lượng" icon={<CheckMark active={value == null} />} onClick={() => { close(); onChange(null) }} />,
          ...values.map(v => <MenuItem key={v} label={`${v} điểm`} icon={<CheckMark active={value === v} />} onClick={() => { close(); onChange(v) }} />),
        ]}
      </Dropdown>
    )
  }
  return <input type="number" min={0} max={scale === 'Time' ? 999 : 100} className="no-focus-ring h-8 w-full rounded-md bg-transparent px-2 text-[13px] text-1 outline-none transition-colors placeholder:text-3 hover:bg-app focus:bg-app" defaultValue={value ?? ''} key={value ?? 'none'} placeholder="Chưa ước lượng"
    onBlur={e => { const v = e.target.value ? Number(e.target.value) : null; if (v !== (value ?? null)) onChange(v) }} />
}

function SectionHead({ icon, title, meta, onClose }: { icon: ReactNode; title: string; meta?: ReactNode; onClose?: () => void }) {
  return (
    <div className="mb-2 flex items-center gap-2">
      <span className="text-3">{icon}</span>
      <h3 className="text-[13.5px] font-semibold text-1">{title}</h3>
      {meta && <span className="text-[12px] text-3">{meta}</span>}
      <div className="flex-1" />
      {onClose && <button type="button" className="rounded p-1 text-3 hover:bg-app hover:text-1" title="Đóng" onClick={onClose}><X size={13} /></button>}
    </div>
  )
}

function stripTags(html: string) { return html.replace(/<br\s*\/?>/gi, '\n').replace(/<\/p>\s*<p>/gi, '\n').replace(/<[^>]+>/g, '').trim() }
function escapeHtml(s: string) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;') }

function SubItems({ slug, pid, item, states, onChanged, open, onClose }: { slug: string; pid: string; item: ItemDetail; states: State[]; onChanged: () => Promise<void> | void; open: boolean; onClose: () => void }) {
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

  if (!rows.length && !open) return null
  return (
    <div className="mt-6">
      <SectionHead icon={<ListTree size={14} />} title="Việc con" onClose={!rows.length ? onClose : undefined}
        meta={!!rows.length && <span className="inline-flex items-center gap-2"><span className="h-1 w-16 overflow-hidden rounded-full bg-ink-100 dark:bg-ink-800"><span className="block h-full rounded-full bg-mint-600" style={{ width: pct + '%' }} /></span>{done}/{rows.length}</span>} />
      <div className="overflow-hidden rounded-md border border-app">
        {rows.map(i => {
          const st = states.find(s => s.id === i.stateId)
          const closed = i.stateGroup === 'Completed' || i.stateGroup === 'Cancelled'
          return (
            <div key={i.id} className="flex h-10 items-center gap-2.5 border-b border-app px-3 text-[13.5px] last:border-b-0 hover:bg-app">
              <Dropdown width={200} trigger={<button type="button" className="flex items-center rounded p-0.5 hover:bg-surface" title={i.stateName}><StateIcon group={st?.group ?? i.stateGroup} color={st?.color ?? i.stateColor} /></button>}>
                {close => states.map(s => <MenuItem key={s.id} label={s.name} icon={<StateIcon group={s.group} color={s.color} />} onClick={() => { close(); setState(i.id, s.id) }} />)}
              </Dropdown>
              <span className="w-14 shrink-0 font-mono text-[12px] text-3">{i.key}</span>
              <span className={cx('min-w-0 flex-1 truncate', closed ? 'text-3 line-through' : 'text-1')}>{i.title}</span>
              <span className="shrink-0 text-[12px] text-3">{i.stateName}</span>
            </div>
          )
        })}
        {(open || !!rows.length) && (
          <form onSubmit={create} className={cx('flex h-10 items-center gap-2.5 px-3', !!rows.length && 'border-t border-app')}>
            <Plus size={14} className="shrink-0 text-3" />
            <input className="no-focus-ring min-w-0 flex-1 bg-transparent text-[13.5px] text-1 outline-none placeholder:text-3" placeholder="Thêm việc con rồi nhấn Enter…" value={title} onChange={e => setTitle(e.target.value)} autoFocus={open && !rows.length} />
          </form>
        )}
      </div>
    </div>
  )
}

function Links({ slug, pid, itemId, links, onChanged, open, onClose }: { slug: string; pid: string; itemId: string; links: { id: string; title?: string | null; url: string }[]; onChanged: () => void; open: boolean; onClose: () => void }) {
  const [title, setTitle] = useState('')
  const [url, setUrl] = useState('')
  async function submit(e: FormEvent) {
    e.preventDefault()
    try {
      await tw.postApiV1WorkspacesSlugProjectsPidItemsIidLinks(slug, pid, itemId, { title: title.trim(), url: url.trim() })
      setTitle(''); setUrl(''); onClose(); onChanged()
    } catch { toast.err('Liên kết không hợp lệ.') }
  }
  if (!links.length && !open) return null
  return (
    <div className="mt-6">
      <SectionHead icon={<Link2 size={14} />} title="Liên kết" meta={links.length || undefined} />
      <div className="space-y-1.5">
        {links.map(l => (
          <div key={l.id} className="group flex h-10 items-center gap-2.5 rounded-md border border-app px-3">
            <Link2 size={14} className="shrink-0 text-3" />
            <a href={l.url} target="_blank" rel="noreferrer" className="min-w-0 flex-1 truncate text-[13.5px] text-1 hover:text-dntu-600">{l.title || hostOf(l.url)}</a>
            <span className="hidden max-w-[200px] truncate text-[12px] text-3 sm:block">{hostOf(l.url)}</span>
            <button className="rounded p-1 text-3 opacity-0 transition-opacity hover:text-dntu-600 group-hover:opacity-100" title="Xóa liên kết" onClick={async () => { await tw.deleteApiV1WorkspacesSlugProjectsPidItemsIidLinksLid(slug, pid, itemId, l.id); onChanged() }}><X size={13} /></button>
          </div>
        ))}
        {open && (
          <form onSubmit={submit} className="flex flex-wrap items-center gap-2 rounded-md border border-app p-2">
            <input className="input h-8 min-w-[140px] flex-1 py-0" placeholder="Tiêu đề" value={title} onChange={e => setTitle(e.target.value)} required autoFocus />
            <input className="input h-8 min-w-[200px] flex-[2] py-0" type="url" placeholder="https://…" value={url} onChange={e => setUrl(e.target.value)} required />
            <button className="btn btn-primary btn-sm">Thêm</button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>Hủy</button>
          </form>
        )}
      </div>
    </div>
  )
}

function hostOf(url: string) {
  try { return new URL(url).hostname.replace(/^www\./, '') } catch { return url }
}

function Comments({ slug, pid, itemId, meId, meName, meAvatar, members }: { slug: string; pid: string; itemId: string; meId?: string; meName: string; meAvatar?: string | null; members: MemberInfo[] }) {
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
      <div className="space-y-5">
        {comments?.map(c => {
          const depth = depthOf(c)
          return (
            <div key={c.id} className={cx('group flex gap-3', depth > 0 && 'border-l border-app pl-4')} style={{ marginLeft: depth * 28 }}>
              <Avatar name={c.authorName} src={c.authorAvatar} size={28} />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline gap-2">
                  <span className="text-[13.5px] font-semibold text-1">{c.authorName}</span>
                  <span className="text-[12px] text-3">{timeAgo(c.createdAt)}{c.editedAt ? ' · đã sửa' : ''}</span>
                </div>
                {editing?.id === c.id ? (
                  <div className="mt-1.5">
                    <textarea className="input py-2 text-[13.5px]" rows={3} value={editText} onChange={e => setEditText(e.target.value)} autoFocus />
                    <div className="mt-1.5 flex gap-1.5">
                      <button className="btn btn-primary btn-sm" onClick={saveEdit} disabled={!editText.trim()}>Lưu</button>
                      <button className="btn btn-ghost btn-sm" onClick={() => { setEditing(null); setEditText('') }}>Hủy</button>
                    </div>
                  </div>
                ) : (
                  <div className="rich-text mt-0.5 text-[14px] text-1" dangerouslySetInnerHTML={{ __html: renderBody(c.bodyHtml) }} />
                )}
                <div className="mt-1.5 flex items-center gap-1">
                  {c.reactions.map(r => (
                    <button key={r.emoji} onClick={() => react(c.id, r.emoji)}
                      className={cx('inline-flex h-6 items-center gap-1 rounded-full border px-2 text-[12px]', r.mine ? 'border-dntu-300 bg-dntu-50 dark:border-dntu-800 dark:bg-dntu-950' : 'border-app')}>
                      {r.emoji} <span className="tabular-nums text-2">{r.count}</span>
                    </button>
                  ))}
                  <span className="flex items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
                    <Dropdown pill width={286} trigger={<button type="button" title="Thả cảm xúc" className="rounded p-1 text-3 hover:bg-app hover:text-1"><SmilePlus size={13} /></button>}>
                      {close => <div className="flex items-center justify-between px-1">{EMOJIS.map(e => <button key={e} className="rounded-full p-1 text-[23px] leading-none transition-transform duration-150 hover:-translate-y-1 hover:scale-[1.35]" onClick={() => { close(); react(c.id, e) }}>{e}</button>)}</div>}
                    </Dropdown>
                    <button className="ml-1 rounded px-1.5 py-0.5 text-[12px] font-medium text-3 hover:bg-app hover:text-1" onClick={() => { setReplyTo(c); setText('') }}>Trả lời</button>
                    {c.authorId === meId && (
                      <>
                        <button className="rounded px-1.5 py-0.5 text-[12px] font-medium text-3 hover:bg-app hover:text-1" onClick={() => { setEditing(c); setEditText(stripTags(c.bodyHtml)) }}>Sửa</button>
                        <button className="rounded p-1 text-3 hover:bg-app hover:text-dntu-600" title="Xóa bình luận" onClick={async () => { await tw.deleteApiV1WorkspacesSlugProjectsPidItemsIidCommentsCid(slug, pid, itemId, c.id); refetch() }}>
                          <Trash2 size={12} />
                        </button>
                      </>
                    )}
                  </span>
                </div>
              </div>
            </div>
          )
        })}
        {!comments?.length && <p className="text-[13px] text-3">Chưa có bình luận nào. Hãy mở đầu thảo luận với nhóm.</p>}
      </div>

      <form onSubmit={submit} className="mt-5 flex gap-3">
        <Avatar name={meName || 'Bạn'} src={meAvatar} size={28} />
        <div className="relative min-w-0 flex-1 rounded-lg border border-app bg-surface transition-colors focus-within:border-dntu-600">
          {replyTo && (
            <div className="flex items-center gap-2 border-b border-app px-3 py-1.5 text-[12px] text-2">
              Đang trả lời <b className="font-semibold text-1">{replyTo.authorName}</b>
              <button type="button" className="ml-auto rounded p-0.5 text-3 hover:text-dntu-600" onClick={() => setReplyTo(null)}><X size={12} /></button>
            </div>
          )}
          <textarea className="no-focus-ring block w-full resize-none bg-transparent px-3 pt-2.5 text-[14px] text-1 outline-none placeholder:text-3" rows={2}
            placeholder={replyTo ? 'Viết câu trả lời… (gõ @ để nhắc ai đó)' : 'Viết bình luận… (gõ @ để nhắc ai đó)'} value={text} onChange={onTextChange} onKeyDown={onMentionKeyDown} />
          <div className="flex items-center justify-between px-3 pb-2">
            <span className="text-[11.5px] text-3">Ctrl + Enter để gửi</span>
            <button className="btn btn-primary btn-sm" disabled={!text.trim()}><Send size={12} /> Bình luận</button>
          </div>
          {mention && mentionCandidates.length > 0 && (
            <div className="card absolute left-0 top-full z-30 mt-1 w-64 p-1 shadow-xl">
              {mentionCandidates.map((m, i) => (
                <button type="button" key={m.userId} onMouseDown={e => { e.preventDefault(); pickMember(m) }}
                  className={cx('flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[12.5px]', i === mentionIdx ? 'bg-dntu-50 dark:bg-dntu-950' : 'hover:bg-dntu-50 dark:hover:bg-dntu-950')}>
                  <Avatar name={m.displayName} src={m.avatarUrl} size={20} />
                  <span className="min-w-0 flex-1 truncate font-medium text-1">{m.displayName}</span>
                  <span className="truncate text-[11px] text-3">{m.email}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </form>
    </div>
  )
}

function ActivityList({ slug, pid, itemId, states, members }: { slug: string; pid: string; itemId: string; states: State[]; members: MemberInfo[] }) {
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
  const dash = <span className="text-3">—</span>
  const value = (field: string | null | undefined, v: string | null | undefined): ReactNode => {
    if (field === 'state') { const st = states.find(x => x.id === v); return st ? <span className="inline-flex items-center gap-1.5"><StateIcon group={st.group} color={st.color} size={14} />{st.name}</span> : dash }
    if (field === 'priority') return v && v !== 'None' ? <span className="inline-flex items-center gap-1.5"><PriorityIcon value={v} />{priorityMeta(v).label}</span> : dash
    if (field === 'dueDate') return v && v !== 'set' ? fmtActivityDate(v) : dash
    if (field === 'assignees') { const n = (v ?? '').split(',').filter(Boolean).map(id => members.find(m => m.userId === id)?.displayName ?? 'Thành viên'); return n.length ? n.join(', ') : dash }
    return v ? <span className="truncate">{v}</span> : dash
  }
  const fieldName: Record<string, string> = { state: 'Trạng thái', priority: 'Ưu tiên', dueDate: 'Hạn', assignees: 'Phụ trách', sprint: 'Sprint', title: 'Tiêu đề' }
  const dotColor = (a: Activity) => {
    if (a.action === 'created') return '#AB1F24'
    if (a.field === 'state') return states.find(x => x.id === a.newValue)?.color ?? '#8a93a5'
    if (a.field === 'priority' && a.newValue) return priorityMeta(a.newValue).color
    if (a.action === 'commented') return '#5d9cec'
    return '#b4bac6'
  }
  const showChange = (a: Activity) => a.action !== 'created' && !!a.field && ['state', 'priority', 'dueDate', 'assignees', 'sprint', 'title'].includes(a.field) && (a.oldValue != null || a.newValue != null)
  return (
    <div className="relative">
      <div className="relative">
        {!!data?.length && <span className="absolute bottom-3 left-[4px] top-3 w-px bg-ink-200 dark:bg-ink-700" aria-hidden />}
        {data?.map(a => (
          <div key={a.id} className="relative pb-4 pl-6 last:pb-0">
            <span className="absolute left-0 top-[6px] h-[9px] w-[9px] rounded-full ring-[3px] ring-(--tw-surface)" style={{ background: dotColor(a) }} aria-hidden />
            <div className="min-w-0">
              <div className="flex items-baseline gap-2 text-[13.5px]">
                <span className="min-w-0 flex-1 text-2"><b className="font-semibold text-1">{a.actorName}</b> {label(a)}</span>
                <span className="shrink-0 text-[12px] text-3">{timeAgo(a.createdAt)}</span>
              </div>
              {showChange(a) && (
                <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-1">
                  <span className="text-3">{fieldName[a.field ?? ''] ?? 'Giá trị'}</span>
                  {a.oldValue ? <><span className="text-3 line-through decoration-ink-300">{value(a.field, a.oldValue)}</span><span className="text-3">→</span></> : null}
                  <span className="font-medium">{value(a.field, a.newValue)}</span>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
      {!data?.length && <p className="text-[13px] text-3">Chưa có hoạt động nào.</p>}
    </div>
  )
}

export { PriorityBadge }


// ---------- reactions: chỉ hiện các emoji đã có + nút thêm ----------
const EMOJIS = ['👍', '❤️', '😄', '😮', '😢', '🎉', '🔥']
function ItemReactions({ onToggle, reactions, onChanged }: { onToggle: (emoji: string) => Promise<void>; reactions: { emoji: string; count: number; mine: boolean }[]; onChanged: () => Promise<void> | void }) {
  async function toggle(emoji: string) {
    await onToggle(emoji)
    await onChanged()
  }
  return (
    <div className="flex items-center gap-1.5">
      {reactions.filter(r => r.count > 0).map(r => (
        <button key={r.emoji} onClick={() => toggle(r.emoji)}
          className={cx('inline-flex h-7 items-center gap-1 rounded-full border px-2 text-[13px] transition-colors', r.mine ? 'border-dntu-300 bg-dntu-50 dark:border-dntu-800 dark:bg-dntu-950' : 'border-app hover:bg-app')}>
          {r.emoji} <span className="text-[12px] tabular-nums text-2">{r.count}</span>
        </button>
      ))}
      <Dropdown pill width={286} trigger={<button type="button" title="Thả cảm xúc" className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-app text-3 transition-colors hover:bg-app hover:text-1"><SmilePlus size={14} /></button>}>
        {close => <div className="flex items-center justify-between px-1">{EMOJIS.map(e => <button key={e} className="rounded-full p-1 text-[23px] leading-none transition-transform duration-150 hover:-translate-y-1 hover:scale-[1.35]" onClick={() => { close(); toggle(e) }}>{e}</button>)}</div>}
      </Dropdown>
    </div>
  )
}

// ---------- relations ----------
const REL_LABELS: Record<string, string> = {
  Relates: 'Liên quan tới', Duplicate: 'Trùng với', DuplicatedBy: 'Bị trùng bởi',
  BlockedBy: 'Bị chặn bởi', Blocking: 'Đang chặn', StartAfter: 'Bắt đầu sau', FinishBefore: 'Kết thúc trước',
}
const REL_ICONS: Record<string, ReactNode> = {
  Relates: <Link2 size={14} color="#5d9cec" />, Duplicate: <Copy size={14} color="#8b5cf6" />, BlockedBy: <Ban size={14} color="#e5484d" />, Blocking: <Hand size={14} color="#e8833a" />,
  StartAfter: <ArrowRightToLine size={14} color="#00a57d" />, FinishBefore: <ArrowLeftToLine size={14} color="#0e7490" />,
}
function Relations({ slug, pid, itemId, relations, onChanged, open, onClose }: { slug: string; pid: string; itemId: string; relations: any[]; onChanged: () => void; open: boolean; onClose: () => void }) {
  const [type, setType] = useState('Relates')
  const [q, setQ] = useState('')
  const { data: found } = useQuery({
    queryKey: ['rel-search', pid, q],
    enabled: open && q.length >= 2,
    queryFn: () => tw.getApiV1WorkspacesSlugSearch(slug, { q }),
  })
  if (!relations.length && !open) return null
  return (
    <div className="mt-6">
      <SectionHead icon={<GitBranch size={14} />} title="Quan hệ" meta={relations.length || undefined} />
      <div className="space-y-1.5">
        {relations.map(r => (
          <div key={r.id} className="group flex h-10 items-center gap-2.5 rounded-md border border-app px-3 text-[13.5px]">
            <span className="shrink-0 rounded bg-ink-100 px-1.5 py-px text-[11.5px] text-2 dark:bg-ink-800">{REL_LABELS[r.type] ?? r.type}</span>
            <span className="min-w-0 flex-1 truncate text-1"><span className="font-mono text-[12px] text-3">#{r.otherSequence}</span> {r.otherTitle}</span>
            <button className="rounded p-1 text-3 opacity-0 transition-opacity hover:text-dntu-600 group-hover:opacity-100" title="Gỡ quan hệ" onClick={async () => { await tw.deleteApiV1WorkspacesSlugProjectsPidItemsIidRelationsRid(slug, pid, itemId, r.id); onChanged() }}><X size={13} /></button>
          </div>
        ))}
        {open && (
          <div className="rounded-md border border-app p-2">
            <div className="flex gap-2">
              <SelectChip icon={REL_ICONS[type]} label="Quan hệ" compact outline width={170} value={type} onChange={setType}
                options={['Relates', 'Duplicate', 'BlockedBy', 'Blocking', 'StartAfter', 'FinishBefore'].map(t => ({ value: t, label: REL_LABELS[t], icon: REL_ICONS[t] }))} />
              <input className="input h-8 py-0 text-[13px]" placeholder="Tìm công việc theo tên hoặc mã…" value={q} onChange={e => setQ(e.target.value)} autoFocus />
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setQ(''); onClose() }}>Hủy</button>
            </div>
            {!!found?.items?.length && (
              <div className="mt-1.5">
                {found.items.filter((i: any) => i.id !== itemId).slice(0, 5).map((i: any) => (
                  <button key={i.id} className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[13px] text-1 hover:bg-dntu-50 dark:hover:bg-dntu-950"
                    onClick={async () => {
                      try { await tw.postApiV1WorkspacesSlugProjectsPidItemsIidRelations(slug, pid, itemId, { otherItemId: i.id, type }) } catch { /* trùng */ }
                      setQ(''); onClose(); onChanged()
                    }}>
                    <span className="font-mono text-[11.5px] text-3">{i.key}</span> <span className="truncate">{i.title}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

// ---------- attachments: lưới thẻ file ----------
function Attachments({ slug, itemAttachments, onChanged }: { slug: string; itemAttachments: any[]; onChanged: () => void }) {
  const fmtSize = (n: number) => n > 1048576 ? `${(n / 1048576).toFixed(1)}MB` : `${Math.max(1, Math.round(n / 1024))}KB`
  if (!itemAttachments.length) return null
  return (
    <div className="mt-6">
      <SectionHead icon={<Paperclip size={14} />} title="Đính kèm" meta={itemAttachments.length} />
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {itemAttachments.map(a => {
          const ext = (a.fileName.split('.').pop() ?? '').slice(0, 4).toUpperCase()
          return (
            <div key={a.id} className="group flex items-center gap-3 rounded-md border border-app px-3 py-2.5">
              <span className="flex h-9 w-8 shrink-0 items-center justify-center rounded border border-app bg-app font-mono text-[9px] font-semibold text-2">{ext || 'FILE'}</span>
              <a href={`/api/v1/files/${a.assetId}`} target="_blank" rel="noreferrer" className="min-w-0 flex-1">
                <div className="truncate text-[13px] font-medium text-1 group-hover:text-dntu-600">{a.fileName}</div>
                <div className="flex items-center gap-1 text-[11.5px] text-3"><Download size={11} /> {fmtSize(a.size)}</div>
              </a>
              <button className="rounded p-1 text-3 opacity-0 transition-opacity hover:text-dntu-600 group-hover:opacity-100" title="Xóa file" onClick={async () => { await tw.deleteApiV1WorkspacesSlugAttachmentsAid(slug, a.id); onChanged() }}><Trash2 size={13} /></button>
            </div>
          )
        })}
      </div>
    </div>
  )
}

/* ---------- F45: trường tùy chỉnh ---------- */
function CustomFieldRow({ field, value, onChange }: { field: { id: string; name: string; type: string; optionsJson: string; required: boolean }; value: unknown; onChange: (v: unknown) => void }) {
  let options: string[] = []
  try { options = JSON.parse(field.optionsJson || '[]') } catch { /* ignore */ }
  const label = field.required ? `${field.name} *` : field.name
  const control = (() => {
    switch (field.type) {
      case 'Checkbox':
        return <input type="checkbox" className="h-4 w-4 accent-dntu-600" checked={value === true} onChange={e => onChange(e.target.checked)} />
      case 'Number':
        return <input type="number" className="no-focus-ring h-8 w-full rounded-md bg-transparent px-2 text-[13px] text-1 outline-none transition-colors hover:bg-app focus:bg-app" defaultValue={value == null ? '' : String(value)} key={String(value ?? 'none')} placeholder="—"
          onBlur={e => { const v = e.target.value === '' ? null : Number(e.target.value); if (v !== value) onChange(v) }} />
      case 'Date':
        return <input type="date" className="no-focus-ring h-8 w-full rounded-md bg-transparent px-2 text-[13px] text-1 outline-none transition-colors hover:bg-app focus:bg-app" defaultValue={typeof value === 'string' ? value : ''} key={String(value ?? 'none')}
          onBlur={e => { if (e.target.value !== (value ?? '')) onChange(e.target.value || null) }} />
      case 'Select':
        return (
          <select className="input w-full py-1 text-[13px]" value={typeof value === 'string' ? value : ''} onChange={e => onChange(e.target.value || null)}>
            <option value="">— chưa chọn —</option>
            {options.map(o => <option key={o} value={o}>{o}</option>)}
          </select>
        )
      case 'MultiSelect':
        return (
          <div className="flex flex-wrap gap-1 py-1">
            {options.map(o => {
              const arr = Array.isArray(value) ? value as string[] : []
              const on = arr.includes(o)
              return <button type="button" key={o} onClick={() => onChange(on ? arr.filter(x => x !== o) : [...arr, o])}
                className={cx('chip border text-[12px]', on ? 'border-dntu-600 bg-dntu-50 text-dntu-700 dark:bg-dntu-950 dark:text-dntu-200' : 'border-app text-2 hover:text-1')}>{o}</button>
            })}
          </div>
        )
      case 'Url':
      case 'Text':
      default:
        return <input className="no-focus-ring h-8 w-full rounded-md bg-transparent px-2 text-[13px] text-1 outline-none transition-colors placeholder:text-3 hover:bg-app focus:bg-app" defaultValue={typeof value === 'string' ? value : ''} key={String(value ?? 'none')} placeholder="—"
          onBlur={e => { if (e.target.value !== (value ?? '')) onChange(e.target.value || null) }} />
    }
  })()
  return (
    <PropRow icon={<Shapes size={15} />} label={label}>
      <div className="px-1">{control}</div>
    </PropRow>
  )
}

/* ---------- F42: phê duyệt ---------- */
const APPROVAL_LABELS: Record<string, string> = { Pending: 'Chờ duyệt', Approved: 'Đã duyệt', Rejected: 'Từ chối' }
const APPROVAL_CLS: Record<string, string> = {
  Pending: 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-200',
  Approved: 'bg-mint-100 text-mint-700 dark:bg-mint-500/15',
  Rejected: 'bg-dntu-50 text-dntu-700 dark:bg-dntu-950 dark:text-dntu-200',
}

function ApprovalsPanel({ slug, pid, item, meId, members, onChanged, open, onClose }: {
  slug: string; pid: string; item: ItemDetail; meId?: string; members: MemberInfo[]; onChanged: () => Promise<void> | void; open: boolean; onClose: () => void
}) {
  const { data: approvals, refetch } = useQuery({
    queryKey: ['approvals', item.id], enabled: open,
    queryFn: () => tw.getApiV1WorkspacesSlugProjectsPidItemsIidApprovals(slug, pid, item.id),
  })
  const [approverId, setApproverId] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  if (!open) return null

  async function request(e: FormEvent) {
    e.preventDefault()
    if (!approverId || busy) return
    setBusy(true)
    try {
      await tw.postApiV1WorkspacesSlugProjectsPidItemsIidApprovals(slug, pid, item.id, { approverId, note: note.trim() || undefined })
      setApproverId(''); setNote(''); refetch(); toast.ok('Đã gửi yêu cầu phê duyệt.')
    } catch { toast.err('Không gửi được yêu cầu — có thể người này đã được mời.') }
    finally { setBusy(false) }
  }

  async function decide(aid: string, approve: boolean) {
    try {
      await tw.postApiV1WorkspacesSlugProjectsPidItemsIidApprovalsAidDecide(slug, pid, item.id, aid, { approve })
      refetch(); await onChanged(); toast.ok(approve ? 'Đã phê duyệt.' : 'Đã từ chối.')
    } catch { toast.err('Bạn không phải người được chỉ định duyệt.') }
  }

  return (
    <div className="mt-6">
      <SectionHead icon={<ShieldCheck size={14} />} title="Phê duyệt" onClose={onClose}
        meta={item.requireApprovalToComplete ? <span className="chip bg-amber-100 text-[11px] text-amber-700 dark:bg-amber-500/15 dark:text-amber-200">Bắt buộc trước khi hoàn thành</span> : undefined} />
      <div className="space-y-1.5">
        {approvals?.map(a => (
          <div key={a.id} className="flex items-center gap-3 rounded-md border border-app px-3 py-2">
            <Avatar name={a.approverName} src={a.approverAvatar} size={26} />
            <div className="min-w-0 flex-1">
              <div className="text-[13px] font-medium text-1">{a.approverName}</div>
              <div className="text-[11.5px] text-3">do {a.requestedByName} mời{a.note ? ` · "${a.note}"` : ''}{a.decidedAt ? ` · ${timeAgo(a.decidedAt)}` : ''}</div>
            </div>
            <span className={cx('chip text-[11px]', APPROVAL_CLS[a.status])}>{APPROVAL_LABELS[a.status] ?? a.status}</span>
            {a.status === 'Pending' && a.approverId === meId && (
              <span className="flex gap-1">
                <button className="btn btn-outline btn-sm text-mint-700" onClick={() => decide(a.id, true)}><Check size={12} /> Duyệt</button>
                <button className="btn btn-outline btn-sm text-dntu-600" onClick={() => decide(a.id, false)}><X size={12} /> Từ chối</button>
              </span>
            )}
            {a.status === 'Pending' && a.requestedById === meId && (
              <button className="text-3 hover:text-dntu-600" title="Thu hồi yêu cầu" onClick={async () => {
                try { await tw.deleteApiV1WorkspacesSlugProjectsPidItemsIidApprovalsAid(slug, pid, item.id, a.id); refetch() } catch { toast.err('Không thu hồi được.') }
              }}><Trash2 size={13} /></button>
            )}
          </div>
        ))}
        {!approvals?.length && <p className="text-[12.5px] text-3">Chưa có yêu cầu phê duyệt nào.</p>}
      </div>
      <form onSubmit={request} className="mt-3 flex flex-wrap items-center gap-2">
        <SelectChip icon={<ShieldCheck size={14} />} label="Mời thành viên duyệt" allLabel="Chưa chọn người duyệt" compact outline width={240} value={approverId} onChange={setApproverId}
          options={members.filter(m => m.userId !== meId && (m.role === 'Lead' || m.role === 'Admin' || m.role === 'Owner')).map(m => ({ value: m.userId, label: m.displayName + (m.role === 'Lead' ? ' (trưởng nhóm)' : ''), icon: <Avatar name={m.displayName} src={m.avatarUrl} size={16} /> }))} />
        <input className="input min-w-[140px] flex-1 py-1.5 text-[12.5px]" placeholder="Ghi chú cho người duyệt (tùy chọn)" value={note} onChange={e => setNote(e.target.value)} />
        <button className="btn btn-outline btn-sm" disabled={!approverId || busy}><Send size={12} /> Gửi yêu cầu</button>
      </form>
    </div>
  )
}

/* ---------- F47: ghi giờ ---------- */
function WorklogsPanel({ slug, pid, item, meId, meRole, open, onClose, onChanged }: {
  slug: string; pid: string; item: ItemDetail; meId?: string; meRole?: string; open: boolean; onClose: () => void; onChanged: () => Promise<void> | void
}) {
  const { data: logs, refetch } = useQuery({
    queryKey: ['worklogs', item.id], enabled: open,
    queryFn: () => tw.getApiV1WorkspacesSlugProjectsPidItemsIidWorklogs(slug, pid, item.id),
  })
  const [minutes, setMinutes] = useState('')
  const [date, setDate] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  if (!open) return null

  const total = (logs ?? []).reduce((s, l) => s + l.minutes, 0)

  async function submit(e: FormEvent) {
    e.preventDefault()
    const m = parseInt(minutes, 10)
    if (!m || m <= 0 || busy) return
    setBusy(true)
    try {
      await tw.postApiV1WorkspacesSlugProjectsPidItemsIidWorklogs(slug, pid, item.id, { minutes: m, workDate: date || undefined, note: note.trim() || undefined })
      setMinutes(''); setDate(''); setNote(''); refetch(); await onChanged(); toast.ok(`Đã ghi ${m} phút.`)
    } catch { toast.err('Không ghi được giờ.') }
    finally { setBusy(false) }
  }

  return (
    <div className="mt-6">
      <SectionHead icon={<Timer size={14} />} title="Ghi giờ làm việc" onClose={onClose}
        meta={total ? `${(total / 60).toFixed(1).replace(/\.0$/, '')} giờ tổng` : undefined} />
      <div className="space-y-1.5">
        {logs?.map(l => (
          <div key={l.id} className="flex items-center gap-3 rounded-md border border-app px-3 py-2">
            <Avatar name={l.userName} src={l.userAvatar} size={26} />
            <div className="min-w-0 flex-1">
              <div className="text-[13px] text-1"><b>{l.minutes} phút</b> · {l.userName}</div>
              <div className="text-[11.5px] text-3">{fmtDate(l.workDate)}{l.note ? ` · ${l.note}` : ''}</div>
            </div>
            {(l.userId === meId || meRole === 'Lead' || meRole === 'Admin') && (
              <button className="text-3 hover:text-dntu-600" title="Xóa bản ghi" onClick={async () => {
                try { await tw.deleteApiV1WorkspacesSlugProjectsPidItemsIidWorklogsWid(slug, pid, item.id, l.id); refetch(); await onChanged() } catch { toast.err('Không xóa được.') }
              }}><Trash2 size={13} /></button>
            )}
          </div>
        ))}
        {!logs?.length && <p className="text-[12.5px] text-3">Chưa ai ghi giờ cho công việc này.</p>}
      </div>
      <form onSubmit={submit} className="mt-3 flex flex-wrap items-center gap-2">
        <input type="number" min={1} max={1440} className="input w-24 py-1.5 text-[12.5px]" placeholder="Phút" value={minutes} onChange={e => setMinutes(e.target.value)} />
        <input type="date" className="input w-auto py-1.5 text-[12.5px]" value={date} onChange={e => setDate(e.target.value)} title="Ngày làm việc (mặc định hôm nay)" />
        <input className="input min-w-[140px] flex-1 py-1.5 text-[12.5px]" placeholder="Nội dung đã làm" value={note} onChange={e => setNote(e.target.value)} />
        <button className="btn btn-outline btn-sm" disabled={!minutes || busy}><Plus size={12} /> Ghi giờ</button>
      </form>
    </div>
  )
}
