import { useEffect, useMemo, useRef, useState } from 'react'
import { tw } from '../api'
import { useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { FileText, History, Link2, Lock, LockOpen, Plus, Share2, Star, Trash2 } from 'lucide-react'
import { Avatar, Dropdown, EmptyState, MenuItem, toast, cx } from '../components/ui'
import { timeAgo } from '../lib/utils'
import type { PageMeta } from '../lib/types'
import { useAuth } from '../stores/auth'
import { usePagePresence } from '../lib/realtime'
import { CollaborativePageEditor } from '../components/CollaborativePageEditor'

// Wiki nội bộ của project — soạn văn bản đơn giản, lưu phiên bản phía server
export function PagesTab({ slug, pid }: { slug: string; pid: string }) {
  const { data: pages, refetch } = useQuery({ queryKey: ['pages', pid], queryFn: () => tw.getApiV1WorkspacesSlugProjectsPidPages(slug, pid) })
  const [activeId, setActiveId] = useState<string | null>(null)
  const [searchParams] = useSearchParams()

  useEffect(() => {
    const wanted = searchParams.get('page')
    if (wanted && pages?.some(p => p.id === wanted)) setActiveId(wanted)
  }, [searchParams, pages])

  async function create(parentId?: string) {
    const res = await tw.postApiV1WorkspacesSlugProjectsPidPages(slug, pid, { title: 'Trang mới', parentId })
    refetch()
    setActiveId(res.id)
  }

  // cây trang lồng nhau theo parentId
  const tree = useMemo(() => {
    const list = pages ?? []
    const childrenOf = new Map<string | null, PageMeta[]>()
    for (const p of list) {
      const key = p.parentId ?? null
      if (!childrenOf.has(key)) childrenOf.set(key, [])
      childrenOf.get(key)!.push(p)
    }
    const out: { page: PageMeta; depth: number }[] = []
    const walk = (parentKey: string | null, depth: number, guard: Set<string>) => {
      for (const p of childrenOf.get(parentKey) ?? []) {
        if (guard.has(p.id)) continue
        guard.add(p.id)
        out.push({ page: p, depth })
        walk(p.id, depth + 1, guard)
      }
    }
    walk(null, 0, new Set())
    // trang mồ côi (parent bị xóa) vẫn hiện ở gốc
    for (const p of list) if (!out.some(o => o.page.id === p.id)) out.push({ page: p, depth: 0 })
    return out
  }, [pages])

  return (
    <div className="flex h-full flex-col md:flex-row">
      <div className="w-full max-h-44 shrink-0 overflow-y-auto border-b border-app bg-surface p-3 md:max-h-none md:w-60 md:border-b-0 md:border-r">
        <button className="btn btn-primary btn-sm mb-3 w-full" onClick={() => create()}><Plus size={13} /> Trang mới</button>
        {tree.map(({ page: p, depth }) => (
          <div key={p.id} className="group relative" style={{ paddingLeft: depth * 14 }}>
            <button onClick={() => setActiveId(p.id)}
              className={cx('nav-item w-full', activeId === p.id && 'active')}>
              <FileText size={14} className="shrink-0" /><span className="min-w-0 flex-1 truncate">{p.title}</span>
            </button>
            <button title="Thêm trang con" onClick={() => create(p.id)}
              className="absolute right-1 top-1/2 hidden -translate-y-1/2 rounded p-0.5 text-3 hover:bg-ink-200 hover:text-1 group-hover:block dark:hover:bg-ink-700">
              <Plus size={12} />
            </button>
          </div>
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
  const { data: page, refetch } = useQuery({ queryKey: ['page', pageId], queryFn: () => tw.getApiV1WorkspacesSlugProjectsPidPagesPgid(slug, pid, pageId) })
  const [editing, setEditing] = useState(false)
  const { me } = useAuth()
  const editingRef = useRef(editing)
  const editorNoticeTimer = useRef<number | null>(null)
  const [activeEditor, setActiveEditor] = useState<string | null>(null)
  useEffect(() => { editingRef.current = editing }, [editing])
  useEffect(() => { setActiveEditor(null) }, [pageId])
  const presence = usePagePresence(pageId, me, (kind, payload) => {
    if (kind === 'page-content') {
      if (payload?.editorId === me?.id) return
      if (!editingRef.current) refetch()
    }
    if (kind === 'page-update') {
      setActiveEditor(payload.editorName ?? 'Một thành viên')
      if (editorNoticeTimer.current) window.clearTimeout(editorNoticeTimer.current)
      editorNoticeTimer.current = window.setTimeout(() => setActiveEditor(null), 2500)
    }
  })
  const { data: favorites, refetch: refetchFavorites } = useQuery({
    queryKey: ['favorites', slug],
    queryFn: () => tw.getApiV1WorkspacesSlugFavorites(slug),
  })

  if (!page) return null

  async function saveTitle(title: string) {
    if (!title.trim()) return
    await tw.patchApiV1WorkspacesSlugProjectsPidPagesPgid(slug, pid, pageId, { title: title.trim() })
    refetch()
  }

  async function saveContent(html: string) {
    await tw.patchApiV1WorkspacesSlugProjectsPidPagesPgid(slug, pid, pageId, { contentHtml: html })
    setEditing(false)
    toast.ok('Đã lưu trang.')
    refetch()
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:px-8">
      <div className="flex items-center gap-2">
        <input className="flex-1 bg-transparent font-display text-2xl font-bold text-1 outline-none disabled:opacity-60" defaultValue={page.title} key={page.id + page.title}
          disabled={page.isLocked}
          onBlur={e => saveTitle(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }} />
        <PageHistory slug={slug} pid={pid} pageId={pageId} onRestore={async html => { await saveContent(html) }} />
        <SharePageMenu slug={slug} pid={pid} pageId={pageId} shareId={page.shareId} onChanged={refetch} />
        <button className={cx('btn btn-ghost btn-sm px-1.5', favorites?.some(f => f.targetType === 'page' && f.targetId === pageId) ? 'text-amber-500' : 'text-3')} title="Yêu thích trang"
          onClick={async () => {
            const fav = favorites?.some(f => f.targetType === 'page' && f.targetId === pageId)
            if (fav) await tw.deleteApiV1WorkspacesSlugFavorites(slug, { targetType: 'page', targetId: pageId })
            else await tw.postApiV1WorkspacesSlugFavorites(slug, { targetType: 'page', targetId: pageId })
            refetchFavorites(); toast.ok(fav ? 'Đã bỏ yêu thích.' : 'Đã thêm vào yêu thích.')
          }}>
          <Star size={15} fill={favorites?.some(f => f.targetType === 'page' && f.targetId === pageId) ? 'currentColor' : 'none'} />
        </button>
        <button className={cx('btn btn-ghost btn-sm px-1.5', page.isLocked ? 'text-dntu-600' : 'text-3')} title={page.isLocked ? 'Mở khóa trang' : 'Khóa trang (chỉ đọc)'}
          onClick={async () => { await tw.patchApiV1WorkspacesSlugProjectsPidPagesPgid(slug, pid, pageId, { isLocked: !page.isLocked }); refetch(); toast.ok(page.isLocked ? 'Đã mở khóa.' : 'Đã khóa trang — chỉ đọc.') }}>
          {page.isLocked ? <Lock size={15} /> : <LockOpen size={15} />}
        </button>
        <button className="btn btn-ghost btn-sm px-1.5 text-dntu-600" title="Xóa trang"
          onClick={async () => { await tw.deleteApiV1WorkspacesSlugProjectsPidPagesPgid(slug, pid, pageId); onDeleted(); toast.ok('Đã xóa trang.') }}>
          <Trash2 size={15} />
        </button>
      </div>
      <div className="mb-3 flex items-center gap-2 text-[11px] text-3">
        <span>Cập nhật {timeAgo(page.updatedAt)}{page.isLocked ? ' · Đã khóa (chỉ đọc)' : ''}</span>
        {activeEditor && <span className="rounded-full bg-mint-500/10 px-2 py-0.5 text-[10px] font-semibold text-mint-700 dark:text-mint-300">{activeEditor} đang soạn trực tiếp</span>}
        {presence.length > 0 && (
          <span className="ml-auto flex items-center gap-1.5 rounded-full border border-app px-2 py-0.5">
            <span className="flex -space-x-1">{presence.slice(0, 4).map(u => <Avatar key={u.userId} name={u.displayName} src={u.avatarUrl} size={16} />)}</span>
            <span className="text-[10px] font-medium text-2">{presence.length} đang xem</span>
          </span>
        )}
      </div>
      {!editing ? (
        <div className={cx('rich-text min-h-40 rounded-lg text-2', !page.isLocked && 'cursor-text')} onClick={() => { if (!page.isLocked) setEditing(true) }}
          dangerouslySetInnerHTML={{ __html: page.contentHtml || '<p style="color:var(--tw-text-3)">Nhấn để viết nội dung…</p>' }} />
      ) : (
        <CollaborativePageEditor key={page.id} slug={slug} pid={pid} page={page} onDone={() => { setEditing(false); refetch() }} />
      )}
    </div>
  )
}

function SharePageMenu({ slug, pid, pageId, shareId, onChanged }: { slug: string; pid: string; pageId: string; shareId?: string | null; onChanged: () => void }) {
  async function copyLink(id: string) {
    const url = `${location.origin}/share/pages/${id}`
    try { await navigator.clipboard.writeText(url); toast.ok('Đã copy liên kết chia sẻ.') }
    catch { window.prompt('Copy liên kết chia sẻ:', url) }
  }
  async function enable() {
    const r = await tw.postApiV1WorkspacesSlugProjectsPidPagesPgidShare(slug, pid, pageId, { enable: true }) as { shareId?: string | null }
    if (r.shareId) await copyLink(r.shareId)
    onChanged()
  }
  async function disable() {
    await tw.postApiV1WorkspacesSlugProjectsPidPagesPgidShare(slug, pid, pageId, { enable: false })
    toast.ok('Đã thu hồi liên kết chia sẻ.')
    onChanged()
  }
  return (
    <Dropdown align="right" width={240} trigger={
      <button className={cx('btn btn-ghost btn-sm px-1.5', shareId ? 'text-mint-600' : 'text-3')} title="Chia sẻ trang"><Share2 size={15} /></button>
    }>
      {close => (
        <>
          {shareId
            ? <MenuItem icon={<Link2 size={14} />} label="Copy liên kết public" onClick={() => { close(); copyLink(shareId) }} />
            : <MenuItem icon={<Share2 size={14} />} label="Tạo liên kết public" onClick={() => { close(); void enable() }} />}
          {shareId && <MenuItem icon={<Trash2 size={14} />} label="Thu hồi chia sẻ" danger onClick={() => { close(); void disable() }} />}
          <div className="px-2.5 pb-1.5 pt-1 text-[10.5px] leading-relaxed text-3">Người có liên kết xem được bản chỉ-đọc, không cần tài khoản.</div>
        </>
      )}
    </Dropdown>
  )
}

function PageHistory({ slug, pid, pageId, onRestore }: { slug: string; pid: string; pageId: string; onRestore: (html: string) => Promise<void> }) {
  const [open, setOpen] = useState(false)
  const [preview, setPreview] = useState<{ id: string; html: string; createdAt: string } | null>(null)
  const { data } = useQuery({
    queryKey: ['page-versions', pageId],
    queryFn: () => tw.getApiV1WorkspacesSlugProjectsPidPagesPgidVersions(slug, pid, pageId),
    enabled: open,
  })
  return (
    <>
      <button className="btn btn-ghost btn-sm px-1.5 text-3" title="Lịch sử phiên bản" onClick={() => setOpen(true)}><History size={15} /></button>
      {open && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/30" onClick={() => { setOpen(false); setPreview(null) }}>
          <div className="h-full w-[420px] overflow-y-auto bg-surface p-4 shadow-2xl" onClick={e => e.stopPropagation()}>
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-[14px] font-bold text-1">Lịch sử phiên bản</h3>
              <button className="text-3 hover:text-1" onClick={() => { setOpen(false); setPreview(null) }}>✕</button>
            </div>
            {preview ? (
              <div>
                <div className="mb-2 flex items-center gap-2">
                  <button className="btn btn-ghost btn-sm" onClick={() => setPreview(null)}>← Danh sách</button>
                  <span className="text-[11px] text-3">{timeAgo(preview.createdAt)}</span>
                  <button className="btn btn-primary btn-sm ml-auto" onClick={async () => { await onRestore(preview.html); setOpen(false); setPreview(null); toast.ok('Đã khôi phục phiên bản cũ.') }}>Khôi phục bản này</button>
                </div>
                <div className="rich-text rounded-lg border border-app p-3 text-2" dangerouslySetInnerHTML={{ __html: preview.html }} />
              </div>
            ) : (
              <div className="space-y-1">
                {(data ?? []).map((v, i) => (
                  <button key={v.id} onClick={() => setPreview(v)}
                    className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-[12.5px] transition-colors hover:bg-ink-100 dark:hover:bg-ink-800">
                    <span className={cx('h-2 w-2 shrink-0 rounded-full', i === 0 ? 'bg-mint-500' : 'bg-ink-300')} />
                    <span className="flex-1 text-2">{i === 0 ? 'Phiên bản gần nhất' : 'Phiên bản cũ'}</span>
                    <span className="text-[11px] text-3">{timeAgo(v.createdAt)}</span>
                  </button>
                ))}
                {!data?.length && <div className="py-6 text-center text-xs text-3">Chưa có phiên bản nào — bản lưu sẽ xuất hiện sau mỗi lần sửa nội dung.</div>}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  )
}

