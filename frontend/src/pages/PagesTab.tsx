import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { FileText, Plus, Trash2 } from 'lucide-react'
import { del, get, patch, post } from '../lib/api'
import { EmptyState, toast, cx } from '../components/ui'
import { timeAgo } from '../lib/utils'
import type { PageMeta, PageDetail } from '../lib/types'

// Wiki nội bộ của project — soạn văn bản đơn giản, lưu phiên bản phía server
export function PagesTab({ slug, pid }: { slug: string; pid: string }) {
  const { data: pages, refetch } = useQuery({ queryKey: ['pages', pid], queryFn: () => get<PageMeta[]>(`/api/v1/workspaces/${slug}/projects/${pid}/pages`) })
  const [activeId, setActiveId] = useState<string | null>(null)

  async function create() {
    const res = await post<{ id: string }>(`/api/v1/workspaces/${slug}/projects/${pid}/pages`, { title: 'Trang mới' })
    refetch()
    setActiveId(res.id)
  }

  return (
    <div className="flex h-full">
      <div className="w-60 shrink-0 overflow-y-auto border-r border-app bg-surface p-3">
        <button className="btn btn-primary btn-sm mb-3 w-full" onClick={create}><Plus size={13} /> Trang mới</button>
        {pages?.map(p => (
          <button key={p.id} onClick={() => setActiveId(p.id)}
            className={cx('nav-item w-full', activeId === p.id && 'active')}>
            <FileText size={14} className="shrink-0" /><span className="min-w-0 flex-1 truncate">{p.title}</span>
          </button>
        ))}
        {!pages?.length && <div className="px-2 py-3 text-xs text-3">Wiki của project — ghi tài liệu, quy ước, biên bản họp.</div>}
      </div>
      <div className="min-w-0 flex-1 overflow-y-auto">
        {activeId ? <PageEditor slug={slug} pid={pid} pageId={activeId} onDeleted={() => { setActiveId(null); refetch() }} />
          : <EmptyState title="Chọn hoặc tạo một trang" hint="Dùng wiki để lưu tài liệu dài hạn của project." />}
      </div>
    </div>
  )
}

function PageEditor({ slug, pid, pageId, onDeleted }: { slug: string; pid: string; pageId: string; onDeleted: () => void }) {
  const { data: page, refetch } = useQuery({ queryKey: ['page', pageId], queryFn: () => get<PageDetail>(`/api/v1/workspaces/${slug}/projects/${pid}/pages/${pageId}`) })
  const [dirty, setDirty] = useState(false)
  const [content, setContent] = useState<string | null>(null)

  if (!page) return null

  async function saveTitle(title: string) {
    if (!title.trim()) return
    await patch(`/api/v1/workspaces/${slug}/projects/${pid}/pages/${pageId}`, { title: title.trim() })
    refetch()
  }

  async function saveContent(html: string) {
    await patch(`/api/v1/workspaces/${slug}/projects/${pid}/pages/${pageId}`, { contentHtml: html })
    setDirty(false)
    toast.ok('Đã lưu trang.')
    refetch()
  }

  return (
    <div className="mx-auto max-w-3xl px-8 py-6">
      <div className="flex items-center gap-2">
        <input className="flex-1 bg-transparent font-display text-2xl font-bold text-1 outline-none" defaultValue={page.title} key={page.id + page.title}
          onBlur={e => saveTitle(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }} />
        <button className="btn btn-ghost btn-sm px-1.5 text-dntu-600" title="Xóa trang"
          onClick={async () => { await del(`/api/v1/workspaces/${slug}/projects/${pid}/pages/${pageId}`); onDeleted(); toast.ok('Đã xóa trang.') }}>
          <Trash2 size={15} />
        </button>
      </div>
      <div className="mb-3 text-[11px] text-3">Cập nhật {timeAgo(page.updatedAt)}</div>
      {content === null && !dirty ? (
        <div className="rich-text min-h-40 cursor-text rounded-lg text-2" onClick={() => setContent(page.contentHtml ? stripHtml(page.contentHtml) : '')}
          dangerouslySetInnerHTML={{ __html: page.contentHtml || '<p style="color:var(--tw-text-3)">Nhấn để viết nội dung…</p>' }} />
      ) : (
        <div>
          <textarea className="input min-h-72 font-normal leading-relaxed" value={content ?? ''} autoFocus
            onChange={e => { setContent(e.target.value); setDirty(true) }}
            placeholder="Viết tài liệu cho project… (mỗi đoạn một dòng trống)" />
          <div className="mt-2 flex gap-2">
            <button className="btn btn-primary btn-sm" onClick={() => saveContent((content ?? '').split(/\n{2,}|\n/).filter(Boolean).map(l => `<p>${l.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</p>`).join(''))}>Lưu</button>
            <button className="btn btn-outline btn-sm" onClick={() => { setContent(null); setDirty(false) }}>Hủy</button>
          </div>
        </div>
      )}
    </div>
  )
}

function stripHtml(html: string) { return html.replace(/<br\s*\/?>/gi, '\n').replace(/<\/p>\s*<p>/gi, '\n\n').replace(/<[^>]+>/g, '').trim() }
