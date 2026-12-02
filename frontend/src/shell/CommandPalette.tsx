import { useEffect, useMemo, useRef, useState } from 'react'
import { tw } from '../api'
import { useNavigate, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { FileText, FolderKanban, Home, Plus, Search, Settings, Users } from 'lucide-react'
import { useWorkspace } from '../stores/workspace'
import { cx } from '../lib/utils'


export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const nav = useNavigate()
  const { slug = '' } = useParams()
  const { current } = useWorkspace()
  const [q, setQ] = useState('')
  const [idx, setIdx] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  const { data } = useQuery({
    queryKey: ['palette-search', slug, q],
    queryFn: async () => {
      const [base, pages] = await Promise.all([
        tw.getApiV1WorkspacesSlugSearch(slug, { q }),
        tw.getApiV1WorkspacesSlugSearchPages(slug, { q }),
      ])
      return { ...base, pages }
    },
    enabled: open && !!slug && q.trim().length >= 2,
  })

  useEffect(() => { if (open) { setQ(''); setIdx(0); setTimeout(() => inputRef.current?.focus(), 30) } }, [open])

  const actions = useMemo(() => {
    if (!current) return []
    return [
      { icon: <Home size={15} />, label: 'Về trang chủ workspace', run: () => nav(`/${current.slug}`) },
      { icon: <Plus size={15} />, label: 'Tạo project mới', run: () => nav(`/${current.slug}/projects/new`) },
      { icon: <Users size={15} />, label: 'Quản lý thành viên', run: () => nav(`/${current.slug}/members`) },
      { icon: <Settings size={15} />, label: 'Cài đặt workspace', run: () => nav(`/${current.slug}/settings`) },
    ]
  }, [current]) // eslint-disable-line

  const entries = useMemo(() => {
    type Entry = { icon: React.ReactNode; label: string; hint?: string; run: () => void }
    const list: Entry[] = []
    if (q.trim().length < 2) return actions.map(a => ({ ...a, hint: 'Lệnh' }))
    for (const p of data?.projects ?? [])
      list.push({ icon: <FolderKanban size={15} />, label: p.name, hint: 'Project', run: () => nav(`/${slug}/projects/${p.id}`) })
    for (const pg of data?.pages ?? [])
      list.push({ icon: <FileText size={15} />, label: pg.title, hint: 'Wiki · ' + pg.projectKey, run: () => nav(`/${slug}/projects/${pg.projectId}?tab=pages&page=${pg.id}`) })
    for (const i of data?.items ?? [])
      list.push({ icon: <FileText size={15} />, label: i.title, hint: i.key, run: () => nav(`/${slug}/projects/${i.projectId}/items/${i.id}`) })
    for (const a of actions.filter(a => a.label.toLowerCase().includes(q.toLowerCase())))
      list.push({ ...a, hint: 'Lệnh' })
    return list
  }, [q, data, actions]) // eslint-disable-line

  useEffect(() => { setIdx(0) }, [entries.length])

  if (!open) return null

  function go(run: () => void) { onClose(); run() }

  return (
    <div className="fixed inset-0 z-[70] flex items-start justify-center bg-black/45 pt-[12vh]" onMouseDown={onClose}>
      <div className="card anim-pop w-full max-w-xl overflow-hidden shadow-2xl" onMouseDown={e => e.stopPropagation()}>
        <div className="flex items-center gap-2.5 border-b border-app px-4 py-3">
          <Search size={16} className="text-3" />
          <input ref={inputRef} value={q} onChange={e => setQ(e.target.value)} placeholder="Tìm công việc, project, hoặc gõ lệnh…"
            className="flex-1 bg-transparent text-[15px] text-1 outline-none placeholder:text-3"
            onKeyDown={e => {
              if (e.key === 'ArrowDown') { e.preventDefault(); setIdx(i => Math.min(i + 1, entries.length - 1)) }
              if (e.key === 'ArrowUp') { e.preventDefault(); setIdx(i => Math.max(i - 1, 0)) }
              if (e.key === 'Escape') { e.preventDefault(); onClose() }
              if (e.key === 'Enter' && entries[idx]) go(entries[idx].run)
            }} />
          <kbd className="rounded border border-app px-1.5 py-0.5 text-[10px] font-semibold text-3">ESC</kbd>
        </div>
        <div className="max-h-96 overflow-y-auto p-2">
          {entries.length === 0 && <div className="px-3 py-8 text-center text-sm text-3">{q.trim().length >= 2 ? 'Không tìm thấy kết quả.' : 'Gõ ít nhất 2 ký tự để tìm kiếm.'}</div>}
          {entries.map((e, i) => (
            <button key={i} onClick={() => go(e.run)} onMouseEnter={() => setIdx(i)}
              className={cx('flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left', i === idx && 'bg-ink-100 dark:bg-ink-800')}>
              <span className="text-3">{e.icon}</span>
              <span className="min-w-0 flex-1 truncate text-[13.5px] font-medium text-1">{e.label}</span>
              {e.hint && <span className="chip bg-ink-100 text-3 dark:bg-ink-800">{e.hint}</span>}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
