import { useQuery } from '@tanstack/react-query'
import { ExternalLink, MessageSquare } from 'lucide-react'
import { getTeamWorkspaceApiV1 } from '../../api/skillbridge-link.generated'
import { isSkillBridgeMode } from '../../api/sb-mode'
import { SKILLBRIDGE_WEB_URL } from '../../lib/nav'
import { useAuth } from '../../stores/auth'
import { useChatDock } from '../chat/chat-dock-store'
import { toast } from '../../components/ui'

const linkApi = getTeamWorkspaceApiV1()

interface SkillBridgeCardResponse {
  linked: boolean
  sbProjectId?: string
  code?: string
  title?: string
  slug?: string
  status?: string
  companyName?: string
  lecturer?: { id: string; displayName: string; email: string } | null
  nextMilestone?: { id: string; title: string; dueAt: string; status: string } | null
  isReadOnly?: boolean
  canCreateTasks?: boolean
  membersCanScheduleMeetings?: boolean
  canScheduleMeetings?: boolean
}

export function useSkillBridgeCard(slug?: string, projectId?: string, enabled = true) {
  return useQuery({
    queryKey: ['sb-project-card', slug, projectId],
    // The endpoint returns anonymous JSON, so Orval cannot infer its response type.
    queryFn: async () => {
      const card: unknown = await linkApi.getApiV1WorkspacesSlugProjectsProjectIdSkillbridgeCard(slug!, projectId!)
      return card as SkillBridgeCardResponse
    },
    staleTime: 30_000,
    refetchOnWindowFocus: true,
    enabled: enabled && isSkillBridgeMode() && !!slug && !!projectId,
  })

}

export function SkillBridgeProjectCard({ slug, projectId }: { slug: string; projectId: string }) {
  const openProjectChat = useChatDock(s => s.openProject)
  const sbMode = isSkillBridgeMode()

  const role = useAuth(s => s.me?.kind.toLowerCase())
  const { data, isError, refetch } = useSkillBridgeCard(slug, projectId)
  if (sbMode && isError) return (
    <div role="alert" className="mb-2 flex items-center gap-3 text-xs text-2">
      Không tải được liên kết SkillBridge.
      <button className="btn btn-outline btn-sm" onClick={() => void refetch()}>Thử lại</button>
    </div>
  )

  if (!sbMode || !data?.linked || !data.sbProjectId) return null

  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#ab1f24]/25 bg-[#ab1f24]/5 px-3.5 py-2.5 text-xs">
      <div className="min-w-0 space-y-0.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded bg-[#ab1f24] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white">{data.code}</span>
          <span className="truncate font-semibold text-1">{data.title}</span>
          <span className="rounded border border-line bg-surface px-1.5 py-0.5 text-[10px] text-2">{data.status}</span>
          {data.isReadOnly && (
            <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300">Chỉ đọc</span>
          )}
          {!data.isReadOnly && data.canCreateTasks === false && (
            <span className="text-2">Quy định dự án không cho phép bạn tạo công việc.</span>
          )}
        </div>
        <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-3">
          {data.companyName && <span>DN: <strong className="text-2">{data.companyName}</strong></span>}
          {data.lecturer && <span>GVHD: <strong className="text-2">{data.lecturer.displayName}</strong></span>}
          {data.nextMilestone && (
            <span>Mốc tiếp: <strong className="text-2">{data.nextMilestone.title}</strong> ({new Date(data.nextMilestone.dueAt).toLocaleDateString('vi-VN')})</span>
          )}
          <span>• Thành viên được quản lý tại SkillBridge</span>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          onClick={() => void openProjectChat(data.sbProjectId!).catch(e => toast.err((e as Error).message || 'Không mở được phòng chat dự án.'))}
          className="inline-flex items-center gap-1.5 rounded-md border border-line bg-surface px-2.5 py-1.5 font-medium text-1 hover:border-[#ab1f24] hover:text-[#ab1f24]"
        >
          <MessageSquare className="h-3.5 w-3.5" /> Chat nhóm dự án
        </button>
        {role && ['student', 'company', 'lecturer'].includes(role) && <a
          href={`${SKILLBRIDGE_WEB_URL}/${role}/workspace/${data.sbProjectId}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 rounded-md bg-[#ab1f24] px-2.5 py-1.5 font-semibold text-white hover:bg-[#8e191e]"
        >
          <ExternalLink className="h-3.5 w-3.5" /> Mở SkillBridge
        </a>}
      </div>
    </div>
  )
}
