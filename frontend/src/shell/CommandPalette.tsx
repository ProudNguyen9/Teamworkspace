import { useEffect, useMemo, useRef, useState } from 'react'
import { tw } from '../api'
import { useNavigate, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  Activity, Archive, BarChart3, Bell, Building2, FilePlus2, FileText, FolderPlus, Home, Inbox, PencilLine, Search, Settings, SquarePlus, StickyNote, Users,
} from 'lucide-react'
import { useWorkspace } from '../stores/workspace'
import { useAbility } from '../lib/ability'
import { cx } from '../lib/utils'
import { OwlMark } from '../pages/auth/AuthLayout'

type Entry = { id: string; icon: React.ReactNode; label: string; hint?: string; group: string; run: () => void }

// một ô tìm duy nhất: gõ là lọc cả lệnh, project, workspace; từ 2 ký tự thì tìm thêm công việc + wiki
export function CommandPalette({ open, onClose, onCreateWorkspace, onCreateItem }: {
  open: boolean
  onClose: () => void
  onCreateWorkspace: () => void
  onCreateItem: () => void
}) {
  const nav = useNavigate()
  const { slug = '' } = useParams()
  const { current, workspaces, projects } = useWorkspace()
  const ability = useAbility()
  const [q, setQ] = useState('')
  const [idx, setIdx] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)

  const searching = q.trim().length >= 2
  const { data } = useQuery({
    queryKey: ['palette-search', slug, q],
    queryFn: async () => {
      const [base, pages] = await Promise.all([
        tw.getApiV1WorkspacesSlugSearch(slug, { q }),
        tw.getApiV1WorkspacesSlugSearchPages(slug, { q }),
      ])
      return { ...base, pages }
    },
    enabled: open && !!slug && searching,
  })

  useEffect(() => {
    if (open) { setQ(''); setIdx(0); setTimeout(() => inputRef.current?.focus(), 30) }
  }, [open])

  const base = useMemo<Entry[]>(() => {
    if (!current) return []
    const go = (path: string) => () => nav(`/${current.slug}${path}`)
    const C = 'Tạo mới', N = 'Đi tới', P = 'Project', W = 'Workspace'
    const list: Entry[] = []
    if (ability.can('create', 'Item')) list.push({ id: 'new-item', group: C, icon: <SquarePlus size={15} />, label: 'Tạo công việc', run: onCreateItem })
    if (ability.can('create', 'Project')) list.push({ id: 'new-project', group: C, icon: <FolderPlus size={15} />, label: 'Tạo project', run: go('/projects/new') })
    list.push({ id: 'new-ws', group: C, icon: <FilePlus2 size={15} />, label: 'Tạo workspace', run: onCreateWorkspace })
    list.push(
      { id: 'go-home', group: N, icon: <Home size={15} />, label: 'Trang chủ', run: go('') },
      { id: 'go-mywork', group: N, icon: <Activity size={15} />, label: 'Việc của tôi', run: go('/my-work') },
      { id: 'go-noti', group: N, icon: <Bell size={15} />, label: 'Thông báo', run: go('/notifications') },
      { id: 'go-drafts', group: N, icon: <PencilLine size={15} />, label: 'Nháp', run: go('/drafts') },
      { id: 'go-stickies', group: N, icon: <StickyNote size={15} />, label: 'Ghi chú', run: go('/stickies') },
      { id: 'go-intake', group: N, icon: <Inbox size={15} />, label: 'Hộp thư đến', run: go('/intake') },
      { id: 'go-analytics', group: N, icon: <BarChart3 size={15} />, label: 'Phân tích', run: go('/analytics') },
      { id: 'go-members', group: N, icon: <Users size={15} />, label: 'Thành viên', run: go('/members') },
      { id: 'go-archives', group: N, icon: <Archive size={15} />, label: 'Lưu trữ', run: go('/archives') },
      { id: 'go-settings', group: N, icon: <Settings size={15} />, label: 'Cài đặt workspace', run: go('/settings') },
    )
    for (const p of projects)
      list.push({
        id: 'pj' + p.id, group: P, label: p.name, hint: p.key, run: go(`/projects/${p.id}`),
        icon: <span className="flex h-3.5 w-3.5 items-center justify-center rounded-[2px] text-[7px] font-bold text-white" style={{ background: p.color }}>{p.key.slice(0, 2)}</span>,
      })
    if (workspaces.length > 1)
      for (const w of workspaces.filter(x => x.slug !== current.slug))
        list.push({ id: 'ws' + w.slug, group: W, icon: <Building2 size={15} />, label: w.name, run: () => nav(`/${w.slug}`) })
    return list
  }, [current, projects, workspaces, ability]) // eslint-disable-line

  const entries = useMemo<Entry[]>(() => {
    const needle = q.trim().toLowerCase()
    const matched = needle ? base.filter(e => e.label.toLowerCase().includes(needle) || e.hint?.toLowerCase().includes(needle)) : base
    if (!searching) return matched
    const found: Entry[] = []
    for (const i of data?.items ?? [])
      found.push({ id: 'i' + i.id, group: 'Công việc', icon: <FileText size={15} />, label: i.title, hint: i.key, run: () => nav(`/${slug}/projects/${i.projectId}/items/${i.id}`) })
    for (const pg of data?.pages ?? [])
      found.push({ id: 'w' + pg.id, group: 'Wiki', icon: <FileText size={15} />, label: pg.title, hint: pg.projectKey, run: () => nav(`/${slug}/projects/${pg.projectId}?tab=pages&page=${pg.id}`) })
    return [...found, ...matched]
  }, [q, base, data, searching]) // eslint-disable-line

  useEffect(() => { setIdx(0) }, [entries.length])
  useEffect(() => { listRef.current?.querySelector(`[data-idx="${idx}"]`)?.scrollIntoView({ block: 'nearest' }) }, [idx])

  if (!open) return null

  function pick(e: Entry) { onClose(); e.run() }

  return (
    <div className="fixed inset-0 z-[70] flex items-start justify-center bg-black/10 px-3 pt-[56px] dark:bg-black/30" onMouseDown={onClose}>
      <div className="anim-pop w-full max-w-[600px] overflow-hidden rounded-[6px] border border-app bg-surface shadow-[0_12px_32px_-8px_rgba(36,38,43,0.3)] dark:shadow-[0_12px_32px_-8px_rgba(0,0,0,0.7)]"
        onMouseDown={e => e.stopPropagation()}>
        <div className="p-1.5">
          <div className="flex h-8 items-center gap-2 rounded-[4px] border border-app bg-surface px-2 transition focus-within:border-ink-300 focus-within:ring-[3px] focus-within:ring-dntu-600/10 dark:focus-within:border-ink-700">
            <Search size={14} className="shrink-0 text-2" />
            <input ref={inputRef} value={q} onChange={e => setQ(e.target.value)} placeholder="Tìm công việc, project, trang…"
              className="no-focus-ring min-w-0 flex-1 bg-transparent text-[13px] text-1 outline-none placeholder:text-ink-500 dark:placeholder:text-ink-300"
              onKeyDown={e => {
                if (e.key === 'ArrowDown') { e.preventDefault(); setIdx(i => Math.min(i + 1, entries.length - 1)) }
                if (e.key === 'ArrowUp') { e.preventDefault(); setIdx(i => Math.max(i - 1, 0)) }
                if (e.key === 'Escape') { e.preventDefault(); onClose() }
                if (e.key === 'Enter' && entries[idx]) { e.preventDefault(); pick(entries[idx]) }
              }} />
          </div>
        </div>

        <div ref={listRef} className="max-h-[min(400px,60vh)] overflow-y-auto px-1.5 pb-1.5">
          {entries.length === 0 && (
            <div className="flex items-center gap-2.5 px-2 py-3 text-[13px] text-3">
              <span className="opacity-80"><OwlMark size={18} /></span>
              Không tìm thấy kết quả.
            </div>
          )}
          {entries.map((e, i) => {
            const active = i === idx
            const first = i === 0 || entries[i - 1].group !== e.group
            return (
              <div key={e.id}>
                {first && <div className={cx('px-2 pb-0.5 pt-2 text-[11px] font-medium text-3', i > 0 && 'mt-1 border-t border-app')}>{e.group}</div>}
                <button data-idx={i} onClick={() => pick(e)} onMouseMove={() => idx !== i && setIdx(i)}
                  className={cx('flex h-7 w-full items-center gap-2 rounded-[3px] px-2 text-left text-[13px]', active ? 'bg-dntu-600 text-white' : 'text-1')}>
                  <span className={cx('flex w-4 shrink-0 justify-center [&>svg]:h-[14px] [&>svg]:w-[14px]', active ? 'text-white' : 'text-3')}>{e.icon}</span>
                  <span className="min-w-0 truncate">{e.label}</span>
                  {e.hint && <span className={cx('min-w-0 truncate text-[12px]', active ? 'text-white/75' : 'text-3')}>{e.hint}</span>}
                </button>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
