// Cầu nối giữa Cú Trí Tuệ AI và Project TeamWorkspace (không phải IoT Lab):
// cung cấp tw_read_project_context, tw_commit_plan, tw_schedule_meeting.
// Quy trình bắt buộc: Đọc ngữ cảnh -> Đề xuất bản nháp -> Tinh chỉnh cùng người dùng -> Hộp xác nhận -> Ghi hàng loạt.
import type { QueryClient } from '@tanstack/react-query'
import { tw } from '../../../api'
import { createProjectMeeting, listProjectMeetings } from '../../../api/meetings'
import { toast } from '../../../components/ui'
import type { AiClientToolCall, AiClientToolResult } from '../assistant.types'
import { setCursorLabel, showCursor } from './cursor'
import { sleep } from './dom'
import { registerSurface, type SurfaceRuntime } from './registry'

export interface TwWorkspaceSurfaceOptions {
  slug: string
  projectId: string
  sbProjectId: string | null
  canCreateTasks?: boolean
  canScheduleMeetings?: boolean
  queryClient: QueryClient
  navigate: (path: string) => void
}

interface MilestoneInput { name: string; description?: string; dueDate?: string }
interface SprintInput { name: string; description?: string; startDate?: string; endDate?: string }
interface ReleaseInput { name: string; version?: string; releaseDate?: string; status?: 'Planned' | 'Released' }
interface ItemInput {
  title: string
  description?: string
  priority?: string
  stateName?: string
  startDate?: string
  dueDate?: string
  estimatePoints?: number
  milestoneName?: string
  sprintName?: string
  releaseName?: string
  assigneeNames?: string[]
}
interface WikiPageInput { title: string; contentHtml: string }
interface MeetingInput { title: string; description?: string; startAtIso: string; durationMinutes?: number; meetingUrl?: string }

const ALLOWED_MEETING_HOSTS = new Set([
  'meet.google.com',
  'teams.microsoft.com',
  'teams.live.com',
  'zoom.us',
  'www.zoom.us',
])

function todayLocalIso(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function nowLocalIsoWithOffset(): string {
  const d = new Date()
  const offMin = -d.getTimezoneOffset()
  const sign = offMin >= 0 ? '+' : '-'
  const abs = Math.abs(offMin)
  const hh = String(Math.floor(abs / 60)).padStart(2, '0')
  const mm = String(abs % 60).padStart(2, '0')
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}${sign}${hh}:${mm}`
}

function norm(s?: string | null): string {
  return (s ?? '').trim().toLowerCase()
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

function toDescriptionHtml(desc?: string): string | undefined {
  const clean = desc?.trim()
  if (!clean) return undefined
  if (/<[a-z][\s\S]*>/i.test(clean)) return clean
  return clean.split(/\r?\n/).filter(Boolean).map(line => `<p>${escapeHtml(line)}</p>`).join('')
}

function normalizePriority(raw?: string): 'Urgent' | 'High' | 'Medium' | 'Low' | 'None' {
  const p = norm(raw)
  if (p === 'urgent' || p === 'critical' || p === 'khẩn cấp') return 'Urgent'
  if (p === 'high' || p === 'cao') return 'High'
  if (p === 'medium' || p === 'trung bình') return 'Medium'
  if (p === 'low' || p === 'thấp') return 'Low'
  return 'Medium'
}

function sanitizeDateOnly(raw?: string): string | undefined {
  if (!raw) return undefined
  const m = /^(\d{4}-\d{2}-\d{2})/.exec(raw.trim())
  return m ? m[1] : undefined
}

function sanitizeMeetingUrl(raw?: string): { url?: string; droppedReason?: string } {
  if (!raw || !raw.trim()) return {}
  try {
    const u = new URL(raw.trim())
    if (u.protocol === 'https:' && ALLOWED_MEETING_HOSTS.has(u.hostname.toLowerCase())) {
      return { url: u.toString() }
    }
    return { droppedReason: `Đã bỏ qua link họp không hợp lệ (${raw.trim()}) vì chỉ nhận HTTPS Meet/Teams/Zoom.` }
  } catch {
    return { droppedReason: `Đã bỏ qua link họp không hợp lệ (${raw.trim()}).` }
  }
}

function formatLocalDateTime(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')} ${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`
}

function resolveStartIso(raw: string): Date | null {
  const s = raw.trim()
  if (!s) return null
  const hasTz = /(Z|[+-]\d{2}:\d{2})$/i.test(s)
  const d = new Date(hasTz ? s : `${s}+07:00`)
  return Number.isNaN(d.getTime()) ? null : d
}

function asArray<T>(v: unknown): T[] {
  return Array.isArray(v) ? (v as T[]) : []
}

function errResult(call: AiClientToolCall, msg: string): AiClientToolResult {
  return { callId: call.callId, name: call.name, success: false, output: JSON.stringify({ error: msg }), summary: msg }
}

function okResult(call: AiClientToolCall, payload: unknown, summary: string): AiClientToolResult {
  return { callId: call.callId, name: call.name, success: true, output: JSON.stringify(payload), summary }
}

export function registerTwWorkspaceSurface(opts: TwWorkspaceSurfaceOptions): () => void {
  const { slug, projectId: pid, sbProjectId, queryClient, navigate } = opts

  async function invalidateAll() {
    const keys: unknown[][] = [
      ['items', pid],
      ['items-cal', pid],
      ['items-table', pid],
      ['items-gantt', pid],
      ['sprints', pid],
      ['milestones', pid],
      ['releases', pid],
      ['pages', pid],
      ['sb-project-card', slug, pid],
    ]
    if (sbProjectId) keys.push(['sb-project-meetings', sbProjectId])
    await Promise.all(keys.map(k => queryClient.invalidateQueries({ queryKey: k })))
  }

  async function readContext(call: AiClientToolCall): Promise<AiClientToolResult> {
    const includeItems = call.arguments?.includeItems !== false
    const [projects, states, members, milestones, sprints, releases, pages, itemsRes, meetings] = await Promise.all([
      tw.getApiV1WorkspacesSlugProjects(slug, { includeArchived: true }).catch(() => []),
      tw.getApiV1WorkspacesSlugProjectsPidStates(slug, pid).catch(() => []),
      tw.getApiV1WorkspacesSlugProjectsPidMembers(slug, pid).catch(() => []),
      tw.getApiV1WorkspacesSlugProjectsPidMilestones(slug, pid).catch(() => []),
      tw.getApiV1WorkspacesSlugProjectsPidSprints(slug, pid).catch(() => []),
      tw.getApiV1WorkspacesSlugProjectsPidReleases(slug, pid).catch(() => []),
      tw.getApiV1WorkspacesSlugProjectsPidPages(slug, pid).catch(() => []),
      includeItems ? tw.getApiV1WorkspacesSlugProjectsPidItems(slug, pid, { pageSize: 100 }).catch(() => ({ items: [] })) : Promise.resolve({ items: [] }),
      sbProjectId ? listProjectMeetings(sbProjectId).catch(() => []) : Promise.resolve([]),
    ])

    const project = projects.find(p => p.id === pid)
    const activeMeetings = meetings.filter(m => !m.isCancelled && m.reminderState !== 'CANCELLED')

    const payload = {
      todayIso: todayLocalIso(),
      nowLocalIso: nowLocalIsoWithOffset(),
      timezone: 'Asia/Ho_Chi_Minh (+07:00)',
      workspaceSlug: slug,
      projectId: pid,
      project: project ? { id: project.id, key: project.key, name: project.name, kind: project.kind, cyclesEnabled: project.cyclesEnabled, pagesEnabled: project.pagesEnabled } : null,
      linkedToSkillBridge: !!sbProjectId,
      sbProjectId,
      permissions: {
        canCreateTasks: opts.canCreateTasks !== false,
        canScheduleMeetings: !!sbProjectId && opts.canScheduleMeetings !== false,
      },
      states: states.map(s => ({ id: s.id, name: s.name, group: s.group, isDefault: s.isDefault })),
      members: members.map(m => ({ userId: m.userId, displayName: m.displayName, email: m.email, role: m.role })),
      milestones: milestones.map(m => ({ id: m.id, name: m.name, dueDate: m.dueDate, totalItems: m.totalItems, doneItems: m.doneItems })),
      sprints: sprints.map(s => ({ id: s.id, name: s.name, startDate: s.startDate, endDate: s.endDate, totalItems: s.totalItems, doneItems: s.doneItems })),
      releases: releases.map(r => ({ id: r.id, name: r.name, version: r.version, releaseDate: r.releaseDate, status: r.status })),
      wikiPages: pages.map(p => ({ id: p.id, title: p.title })),
      existingItems: includeItems
        ? (itemsRes.items ?? []).slice(0, 60).map(i => ({ id: i.id, key: i.key, title: i.title, stateName: i.stateName, priority: i.priority, dueDate: i.dueDate, sprintId: i.sprintId, assignees: (i.assignees ?? []).map(a => a.displayName) }))
        : undefined,
      meetings: activeMeetings.map(m => ({ id: m.id, title: m.title, startAt: m.startAt, endAt: m.endAt, durationMinutes: m.durationMinutes, externalUrl: m.externalUrl })),
    }

    return okResult(
      call,
      payload,
      `Đã đọc ngữ cảnh dự án (${members.length} thành viên, ${itemsRes.items?.length ?? 0} task, ${activeMeetings.length} lịch họp)`,
    )
  }

  async function commitPlan(call: AiClientToolCall, runtime: SurfaceRuntime): Promise<AiClientToolResult> {
    const args = call.arguments ?? {}
    const planSummary = typeof args.planSummary === 'string' && args.planSummary.trim()
      ? args.planSummary.trim()
      : 'Gắn kế hoạch đã thống nhất vào dự án'
    const milestonesIn = asArray<MilestoneInput>(args.milestones).filter(m => m?.name?.trim())
    const sprintsIn = asArray<SprintInput>(args.sprints).filter(s => s?.name?.trim())
    const releasesIn = asArray<ReleaseInput>(args.releases).filter(r => r?.name?.trim())
    const itemsIn = asArray<ItemInput>(args.items).filter(i => i?.title?.trim())
    const pagesIn = asArray<WikiPageInput>(args.wikiPages).filter(p => p?.title?.trim())
    const meetingsIn = asArray<MeetingInput>(args.meetings).filter(m => m?.title?.trim() && m?.startAtIso?.trim())

    const totalCount = milestonesIn.length + sprintsIn.length + releasesIn.length + itemsIn.length + pagesIn.length + meetingsIn.length
    if (totalCount === 0) {
      return errResult(call, 'Bản kế hoạch chưa có mục nào (mốc, sprint, công việc, wiki hoặc lịch họp).')
    }

    const lines: string[] = [planSummary, '']
    if (milestonesIn.length) {
      lines.push(`• Mốc bàn giao (${milestonesIn.length}):`)
      milestonesIn.forEach(m => lines.push(`  - ${m.name}${m.dueDate ? ` (hạn ${m.dueDate})` : ''}`))
    }
    if (sprintsIn.length) {
      lines.push(`• Sprint (${sprintsIn.length}):`)
      sprintsIn.forEach(s => lines.push(`  - ${s.name}${s.startDate || s.endDate ? ` (${s.startDate ?? '?'} → ${s.endDate ?? '?'})` : ''}`))
    }
    if (releasesIn.length) {
      lines.push(`• Release (${releasesIn.length}):`)
      releasesIn.forEach(r => lines.push(`  - ${r.name}${r.version ? ` v${r.version}` : ''}${r.releaseDate ? ` (${r.releaseDate})` : ''}`))
    }
    if (itemsIn.length) {
      lines.push(`• Công việc (${itemsIn.length}):`)
      itemsIn.slice(0, 12).forEach(i => {
        const meta: string[] = []
        if (i.priority) meta.push(normalizePriority(i.priority))
        if (i.dueDate) meta.push(`hạn ${i.dueDate}`)
        if (i.assigneeNames?.length) meta.push(i.assigneeNames.join(', '))
        lines.push(`  - ${i.title}${meta.length ? ` [${meta.join(' · ')}]` : ''}`)
      })
      if (itemsIn.length > 12) lines.push(`  - ... và ${itemsIn.length - 12} công việc khác`)
    }
    if (pagesIn.length) {
      lines.push(`• Trang Wiki (${pagesIn.length}):`)
      pagesIn.forEach(p => lines.push(`  - ${p.title}`))
    }
    if (meetingsIn.length) {
      lines.push(`• Lịch họp (${meetingsIn.length}):`)
      meetingsIn.forEach(m => lines.push(`  - ${m.title} (${formatLocalDateTime(m.startAtIso)}, ${m.durationMinutes ?? 60} phút)`))
    }

    const approved = await runtime.requestConsent(
      `tw-commit-plan:${Date.now()}`,
      'Chốt & gắn kế hoạch vào dự án?',
      lines.join('\n'),
      { always: true },
    )
    if (!approved) {
      return errResult(call, 'Người dùng đã từ chối gắn kế hoạch — hãy hỏi họ muốn chỉnh sửa điểm nào.')
    }

    return runtime.withApprovedBatch(async () => {
      showCursor()
      const warnings: string[] = []
      const [existingMilestones, existingSprints, existingReleases, states, members] = await Promise.all([
        tw.getApiV1WorkspacesSlugProjectsPidMilestones(slug, pid).catch(() => []),
        tw.getApiV1WorkspacesSlugProjectsPidSprints(slug, pid).catch(() => []),
        tw.getApiV1WorkspacesSlugProjectsPidReleases(slug, pid).catch(() => []),
        tw.getApiV1WorkspacesSlugProjectsPidStates(slug, pid).catch(() => []),
        tw.getApiV1WorkspacesSlugProjectsPidMembers(slug, pid).catch(() => []),
      ])

      const milestoneMap = new Map<string, string>()
      existingMilestones.forEach(m => milestoneMap.set(norm(m.name), m.id))
      const sprintMap = new Map<string, string>()
      existingSprints.forEach(s => sprintMap.set(norm(s.name), s.id))
      const releaseMap = new Map<string, string>()
      existingReleases.forEach(r => releaseMap.set(norm(r.name), r.id))

      const createdMilestones: { id: string; name: string }[] = []
      const createdSprints: { id: string; name: string }[] = []
      const createdReleases: { id: string; name: string }[] = []
      const createdItems: { id: string; key: string; title: string }[] = []
      const createdPages: { id: string; title: string }[] = []
      const createdMeetings: { id: string; title: string; startAt: string }[] = []

      // 1. Milestones
      if (milestonesIn.length) {
        setCursorLabel(`Đang tạo ${milestonesIn.length} mốc bàn giao…`)
        for (const m of milestonesIn) {
          const existingId = milestoneMap.get(norm(m.name))
          if (existingId) {
            createdMilestones.push({ id: existingId, name: m.name.trim() })
            continue
          }
          try {
            const res = await tw.postApiV1WorkspacesSlugProjectsPidMilestones(slug, pid, {
              name: m.name.trim(),
              description: m.description?.trim() ?? '',
              dueDate: sanitizeDateOnly(m.dueDate),
            })
            milestoneMap.set(norm(res.name), res.id)
            createdMilestones.push({ id: res.id, name: res.name })
          } catch (e) {
            warnings.push(`Không tạo được mốc "${m.name}": ${(e as Error).message}`)
          }
        }
        await sleep(220, runtime.signal)
      }

      // 2. Sprints
      if (sprintsIn.length) {
        setCursorLabel(`Đang tạo ${sprintsIn.length} Sprint…`)
        for (const s of sprintsIn) {
          const existingId = sprintMap.get(norm(s.name))
          if (existingId) {
            createdSprints.push({ id: existingId, name: s.name.trim() })
            continue
          }
          try {
            const res = await tw.postApiV1WorkspacesSlugProjectsPidSprints(slug, pid, {
              name: s.name.trim(),
              description: s.description?.trim() ?? '',
              startDate: sanitizeDateOnly(s.startDate),
              endDate: sanitizeDateOnly(s.endDate),
            })
            sprintMap.set(norm(res.name), res.id)
            createdSprints.push({ id: res.id, name: res.name })
          } catch (e) {
            warnings.push(`Không tạo được sprint "${s.name}": ${(e as Error).message}`)
          }
        }
        await sleep(220, runtime.signal)
      }

      // 3. Releases
      if (releasesIn.length) {
        setCursorLabel(`Đang tạo ${releasesIn.length} Release…`)
        for (const r of releasesIn) {
          const existingId = releaseMap.get(norm(r.name))
          if (existingId) {
            createdReleases.push({ id: existingId, name: r.name.trim() })
            continue
          }
          try {
            const res = await tw.postApiV1WorkspacesSlugProjectsPidReleases(slug, pid, {
              name: r.name.trim(),
              version: r.version?.trim() ?? '',
              releaseDate: sanitizeDateOnly(r.releaseDate),
              status: r.status === 'Released' ? 'Released' : 'Planned',
            })
            releaseMap.set(norm(res.name), res.id)
            createdReleases.push({ id: res.id, name: res.name })
          } catch (e) {
            warnings.push(`Không tạo được release "${r.name}": ${(e as Error).message}`)
          }
        }
        await sleep(220, runtime.signal)
      }

      // 4. Work Items
      if (itemsIn.length) {
        setCursorLabel(`Đang tạo ${itemsIn.length} công việc…`)
        const defaultState = states.find(s => s.isDefault) ?? states[0]
        for (const it of itemsIn) {
          if (runtime.signal?.aborted) break
          const stateMatch = it.stateName
            ? states.find(s => norm(s.name) === norm(it.stateName) || norm(s.group) === norm(it.stateName))
            : undefined
          const milestoneId = it.milestoneName ? milestoneMap.get(norm(it.milestoneName)) : undefined
          const sprintId = it.sprintName ? sprintMap.get(norm(it.sprintName)) : undefined
          const releaseId = it.releaseName ? releaseMap.get(norm(it.releaseName)) : undefined
          const assigneeIds = (it.assigneeNames ?? [])
            .map(token => {
              const t = norm(token)
              return members.find(m => norm(m.userId) === t || norm(m.email) === t || norm(m.displayName) === t || norm(m.displayName).includes(t))?.userId
            })
            .filter((x): x is string => Boolean(x))
            .filter((v, idx, arr) => arr.indexOf(v) === idx)

          try {
            const created = await tw.postApiV1WorkspacesSlugProjectsPidItems(slug, pid, {
              title: it.title.trim(),
              descriptionHtml: toDescriptionHtml(it.description),
              priority: normalizePriority(it.priority),
              stateId: (stateMatch ?? defaultState)?.id,
              startDate: sanitizeDateOnly(it.startDate),
              dueDate: sanitizeDateOnly(it.dueDate),
              estimatePoints: typeof it.estimatePoints === 'number' ? Math.max(0, Math.round(it.estimatePoints)) : undefined,
              milestoneId,
              sprintId,
              releaseId,
              assigneeIds: assigneeIds.length ? assigneeIds : undefined,
            })
            createdItems.push({ id: created.id, key: created.key, title: created.title })
            runtime.log(`Đã tạo [${created.key}] ${created.title}`)
          } catch (e) {
            warnings.push(`Không tạo được công việc "${it.title}": ${(e as Error).message}`)
          }
        }
        await sleep(220, runtime.signal)
      }

      // 5. Wiki Pages
      if (pagesIn.length) {
        setCursorLabel(`Đang tạo ${pagesIn.length} trang Wiki…`)
        for (const p of pagesIn) {
          try {
            const created = await tw.postApiV1WorkspacesSlugProjectsPidPages(slug, pid, { title: p.title.trim() })
            if (p.contentHtml?.trim()) {
              await tw.patchApiV1WorkspacesSlugProjectsPidPagesPgid(slug, pid, created.id, {
                contentHtml: p.contentHtml.trim(),
              })
            }
            createdPages.push({ id: created.id, title: created.title })
          } catch (e) {
            warnings.push(`Không tạo được trang Wiki "${p.title}": ${(e as Error).message}`)
          }
        }
        await sleep(220, runtime.signal)
      }

      // 6. Meetings (SkillBridge + synced Calendar)
      if (meetingsIn.length) {
        if (!sbProjectId) {
          warnings.push('Dự án chưa liên kết SkillBridge nên không thể đồng bộ lịch họp.')
        } else {
          setCursorLabel(`Đang đặt ${meetingsIn.length} buổi họp…`)
          for (const m of meetingsIn) {
            const startDate = resolveStartIso(m.startAtIso)
            if (!startDate || startDate.getTime() <= Date.now()) {
              warnings.push(`Không đặt được lịch họp "${m.title}": thời gian bắt đầu phải nằm trong tương lai.`)
              continue
            }
            const duration = Math.max(15, Math.min(240, Math.round(Number(m.durationMinutes) || 60)))
            const endDate = new Date(startDate.getTime() + duration * 60_000)
            const { url, droppedReason } = sanitizeMeetingUrl(m.meetingUrl)
            if (droppedReason) warnings.push(droppedReason)
            try {
              const res = await createProjectMeeting(sbProjectId, {
                title: m.title.trim(),
                description: m.description?.trim() || undefined,
                startAt: startDate.toISOString(),
                endAt: endDate.toISOString(),
                durationMinutes: duration,
                externalUrl: url,
              })
              createdMeetings.push({ id: res.id, title: res.title, startAt: res.startAt })
            } catch (e) {
              warnings.push(`Không đặt được lịch họp "${m.title}": ${(e as Error).message}`)
            }
          }
        }
      }

      await invalidateAll()
      const totalCreated =
        createdMilestones.length +
        createdSprints.length +
        createdReleases.length +
        createdItems.length +
        createdPages.length +
        createdMeetings.length
      if (totalCreated > 0) {
        toast.ok(`Đã gắn kế hoạch vào dự án (${createdItems.length} task, ${createdSprints.length} sprint, ${createdMilestones.length} mốc, ${createdMeetings.length} họp, ${createdPages.length} wiki).`)
      }
      if (warnings.length === totalCount) {
        return errResult(call, warnings.join(' | '))
      }
      return okResult(
        call,
        {
          createdMilestones,
          createdSprints,
          createdReleases,
          createdItems,
          createdPages,
          createdMeetings,
          warnings,
          links: {
            kanban: `/${slug}/projects/${pid}?tab=kanban`,
            calendar: `/${slug}/projects/${pid}?tab=calendar`,
            sprints: `/${slug}/projects/${pid}?tab=sprints`,
            planning: `/${slug}/projects/${pid}?tab=planning`,
            wiki: `/${slug}/projects/${pid}?tab=pages`,
          },
        },
        `Đã gắn ${createdItems.length} task, ${createdSprints.length} sprint, ${createdMilestones.length} mốc, ${createdPages.length} wiki, ${createdMeetings.length} họp`,
      )
    })
  }

  async function scheduleMeeting(call: AiClientToolCall, runtime: SurfaceRuntime): Promise<AiClientToolResult> {
    const args = call.arguments ?? {}
    const title = typeof args.title === 'string' ? args.title.trim() : ''
    const startRaw = typeof args.startAtIso === 'string' ? args.startAtIso.trim() : ''
    if (!title || !startRaw) return errResult(call, 'Thiếu tiêu đề hoặc thời gian bắt đầu cuộc họp.')
    if (!sbProjectId) return errResult(call, 'Dự án chưa liên kết SkillBridge nên chưa hỗ trợ đồng bộ lịch họp.')

    const startDate = resolveStartIso(startRaw)
    if (!startDate || startDate.getTime() <= Date.now()) {
      return errResult(call, 'Thời gian bắt đầu cuộc họp phải nằm trong tương lai.')
    }
    const duration = Math.max(15, Math.min(240, Math.round(Number(args.durationMinutes) || 60)))
    const { url, droppedReason } = sanitizeMeetingUrl(typeof args.meetingUrl === 'string' ? args.meetingUrl : undefined)

    const detailLines = [
      `Cuộc họp: ${title}`,
      `Thời gian: ${formatLocalDateTime(startDate.toISOString())} (${duration} phút)`,
    ]
    if (url) detailLines.push(`Link: ${url}`)
    if (typeof args.description === 'string' && args.description.trim()) detailLines.push(`Nội dung: ${args.description.trim()}`)
    if (droppedReason) detailLines.push(`Lưu ý: ${droppedReason}`)

    const approved = await runtime.requestConsent(
      `tw-meeting:${Date.now()}`,
      'Xác nhận đặt lịch họp dự án?',
      detailLines.join('\n'),
      { always: true },
    )
    if (!approved) {
      return errResult(call, 'Người dùng đã từ chối đặt lịch họp.')
    }

    return runtime.withApprovedBatch(async () => {
      showCursor()
      setCursorLabel(`Đang đặt lịch họp "${title}"…`)
      const endDate = new Date(startDate.getTime() + duration * 60_000)
      const created = await createProjectMeeting(sbProjectId, {
        title,
        description: typeof args.description === 'string' && args.description.trim() ? args.description.trim() : undefined,
        startAt: startDate.toISOString(),
        endAt: endDate.toISOString(),
        durationMinutes: duration,
        externalUrl: url,
      })
      await queryClient.invalidateQueries({ queryKey: ['sb-project-meetings', sbProjectId] })
      toast.ok(`Đã đặt lịch họp "${created.title}".`)
      if (window.location.pathname.includes(`/projects/${pid}`)) {
        navigate(`/${slug}/projects/${pid}?tab=calendar`)
      }
      return okResult(call, { meeting: created, calendarPath: `/${slug}/projects/${pid}?tab=calendar` }, `Đã đặt lịch họp "${created.title}"`)
    })
  }

  return registerSurface({
    name: 'tw-workspace',
    toolPrefix: 'tw_',
    describe: () =>
      `Đang mở project TeamWorkspace "${slug}/${pid}"${sbProjectId ? ' (đã liên kết SkillBridge — có đồng bộ lịch họp)' : ''}. Có thể dùng tw_read_project_context để đọc ngữ cảnh; khi lên kế hoạch/nhiều task/lịch họp hãy đề xuất bản nháp để tinh chỉnh cùng người dùng trước, chỉ gọi tw_commit_plan hoặc tw_schedule_meeting khi người dùng xác nhận chốt.`,
    execute: async (call, runtime) => {
      switch (call.name) {
        case 'tw_read_project_context': return readContext(call)
        case 'tw_commit_plan': return commitPlan(call, runtime)
        case 'tw_schedule_meeting': return scheduleMeeting(call, runtime)
        default: return errResult(call, `Không hỗ trợ công cụ "${call.name}".`)
      }
    },
  })
}
