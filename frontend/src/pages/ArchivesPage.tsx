import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Archive, ArchiveRestore } from 'lucide-react'
import { tw } from '../api'
import { EmptyState, toast } from '../components/ui'
import { useWorkspace } from '../stores/workspace'
import { fmtDate } from '../lib/utils'

export function ArchivesPage() {
  const { slug = '' } = useParams()
  const { current, reloadProjects } = useWorkspace()
  const [busy, setBusy] = useState<string | null>(null)
  const list = useQuery({
    queryKey: ['archived-projects', slug], enabled: !!slug,
    queryFn: async () => (await tw.getApiV1WorkspacesSlugProjects(slug, { includeArchived: true })).filter(p => !!p.archivedAt),
  })
  const wsAdmin = current?.role === 'Owner' || current?.role === 'Admin'

  async function restore(id: string, name: string) {
    setBusy(id)
    try {
      await tw.postApiV1WorkspacesSlugProjectsPidArchive(slug, id, { restore: true })
      toast.ok(`Đã khôi phục ${name}.`)
      await Promise.all([list.refetch(), reloadProjects()])
    } catch { toast.err('Không khôi phục được — cần quyền quản trị project.') }
    finally { setBusy(null) }
  }

  return (
    <div className="mx-auto w-full max-w-[1040px] px-4 pb-14 pt-6 sm:px-6 lg:px-8">
      <header className="border-b border-app pb-4">
        <h1 className="font-display text-[26px] font-semibold leading-tight text-1">Lưu trữ</h1>
        <p className="mt-1 text-[13px] text-2">Project đã kết thúc học kỳ hoặc tạm dừng. Dữ liệu vẫn còn nguyên, có thể mở xem hoặc khôi phục.</p>
      </header>

      {list.isLoading && (
        <div className="mt-5 space-y-2">{Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-14 animate-pulse rounded-md bg-ink-100 dark:bg-ink-800" />)}</div>
      )}
      {list.isError && (
        <div className="mt-6 rounded-md border border-dntu-200 bg-dntu-50 px-4 py-3 text-[13px] text-dntu-700 dark:border-dntu-900 dark:bg-dntu-950 dark:text-dntu-200">
          Không tải được danh sách lưu trữ. <button className="font-semibold underline" onClick={() => list.refetch()}>Thử lại</button>
        </div>
      )}
      {list.isSuccess && list.data.length === 0 && (
        <div className="mt-10"><EmptyState icon={<Archive size={22} />} title="Kho lưu trữ đang trống" hint="Khi một project kết thúc, lưu trữ nó từ menu “…” ở sidebar để gọn danh sách." /></div>
      )}
      {!!list.data?.length && (
        <ul className="mt-5 divide-y divide-(--tw-border) rounded-md border border-app bg-surface">
          {list.data.map(p => (
            <li key={p.id} className="flex items-center gap-3 px-4 py-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded text-[10px] font-bold text-white opacity-70" style={{ background: p.color }}>{p.key.slice(0, 3)}</span>
              <div className="min-w-0 flex-1">
                <Link to={`/${slug}/projects/${p.id}`} className="block truncate text-[13.5px] font-semibold text-1 hover:text-dntu-600">{p.name}</Link>
                <div className="text-[11.5px] text-3">{p.itemCount} công việc · lưu trữ ngày {fmtDate(p.archivedAt)}</div>
              </div>
              {(wsAdmin || p.myRole === 'Lead') && (
                <button className="btn btn-outline btn-sm" disabled={busy === p.id} onClick={() => restore(p.id, p.name)}><ArchiveRestore size={13} /> Khôi phục</button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
