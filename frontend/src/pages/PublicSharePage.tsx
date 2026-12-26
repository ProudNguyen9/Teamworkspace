import { useEffect, useState } from 'react'
import { useParams, Link, useSearchParams } from 'react-router-dom'
import { OwlMark } from './auth/AuthLayout'
import { Spinner } from '../components/ui'
import { timeAgo } from '../lib/utils'
import { tw } from '../api'
import { ApiError } from '../lib/api'
import type { PublicPageResponse } from '../api/generated'

// Trang Wiki public chỉ-đọc — mở không cần tài khoản bằng liên kết chia sẻ.
// Hỗ trợ chế độ nhúng iframe: ?embed=1
export function PublicSharePage() {
  const { shareId = '' } = useParams()
  const [searchParams] = useSearchParams()
  const isEmbed = searchParams.get('embed') === '1'
  const [page, setPage] = useState<PublicPageResponse | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let alive = true
    tw.getApiV1PublicPagesShareId(shareId!)
      .then(data => { if (!alive) return; setPage(data); setLoading(false) })
      .catch(err => {
        if (!alive) return
        if (err instanceof ApiError && err.status === 404) setError('Liên kết chia sẻ không tồn tại hoặc đã bị thu hồi.')
        else if (err instanceof ApiError) setError('Không tải được trang chia sẻ.')
        else setError('Không kết nối được máy chủ.')
        setLoading(false)
      })
    return () => { alive = false }
  }, [shareId])

  if (loading) return <div className="flex min-h-screen items-center justify-center bg-app"><Spinner size={28} /></div>
  if (error) return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-app p-6 text-center">
      <OwlMark size={54} />
      <h1 className="font-display mt-4 text-xl font-bold text-1">Không mở được trang chia sẻ</h1>
      <p className="mt-2 max-w-sm text-sm text-2">{error}</p>
      {!isEmbed && <Link to="/" className="btn btn-outline btn-sm mt-5">Về DNTU TeamWorkspace</Link>}
    </div>
  )

  if (isEmbed) {
    return (
      <div className="min-h-screen bg-surface p-5 sm:p-6">
        <div className="mx-auto max-w-3xl">
          <h1 className="font-display text-2xl font-bold text-1">{page?.title}</h1>
          <div className="mb-5 mt-1 text-xs text-3">Cập nhật {page ? timeAgo(page.updatedAt) : ''}</div>
          <article className="rich-text text-1" dangerouslySetInnerHTML={{ __html: page?.contentHtml || '<p>Trang chưa có nội dung.</p>' }} />
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-app">
      <header className="border-b border-app bg-surface">
        <div className="mx-auto flex max-w-4xl items-center gap-3 px-5 py-3">
          <OwlMark size={34} />
          <div className="min-w-0 flex-1">
            <div className="truncate text-[13px] font-bold text-1">DNTU TeamWorkspace</div>
            <div className="truncate text-[11px] text-3">{page?.workspaceName} · {page?.projectName}</div>
          </div>
          <span className="chip bg-dntu-50 text-dntu-700 dark:bg-dntu-950 dark:text-dntu-200">Bản chia sẻ chỉ đọc</span>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-5 py-10">
        <h1 className="font-display text-3xl font-bold text-1">{page?.title}</h1>
        <div className="mb-8 mt-2 text-xs text-3">Cập nhật {page ? timeAgo(page.updatedAt) : ''}</div>
        <article className="rich-text card p-6 text-1" dangerouslySetInnerHTML={{ __html: page?.contentHtml || '<p>Trang chưa có nội dung.</p>' }} />
        <footer className="mt-10 border-t border-app pt-4 text-center text-[11px] text-3">Được chia sẻ từ hệ thống quản lý đồ án và học tập của DNTU.</footer>
      </main>
    </div>
  )
}
