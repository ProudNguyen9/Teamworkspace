import { useMemo, useState, type FormEvent } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { CalendarClock, ChevronLeft, ChevronRight, ExternalLink, Plus, Trash2, Video } from 'lucide-react'
import { tw } from '../api'
import { cancelProjectMeeting, createProjectMeeting, listProjectMeetings, type ProjectMeeting } from '../api/meetings'
import { Modal, ModalFooter, toast } from '../components/ui'
import { useSkillBridgeCard } from '../features/skillbridge/SkillBridgeProjectCard'
import { cx } from '../lib/utils'
import type { ItemSummary } from '../lib/types'
import { ItemPeek } from './ItemPeek'

function toLocalIsoDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function fmtLocalTime(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

function defaultTomorrowIso(): string {
  const d = new Date()
  d.setDate(d.getDate() + 1)
  return toLocalIsoDate(d)
}

function isAllowedMeetingUrl(url: string): boolean {
  try {
    const u = new URL(url)
    if (u.protocol !== 'https:') return false
    const host = u.hostname.toLowerCase()
    return ['meet.google.com', 'teams.microsoft.com', 'teams.live.com', 'zoom.us', 'www.zoom.us'].includes(host)
  } catch {
    return false
  }
}

// Lịch tháng — công việc theo hạn hoàn thành + lịch họp SkillBridge đồng bộ
export function CalendarTab({ slug, pid }: { slug: string; pid: string }) {
  const qclient = useQueryClient()
  const [cursor, setCursor] = useState(() => { const d = new Date(); d.setDate(1); return d })
  const [peekId, setPeekId] = useState<string | null>(null)
  const [dragItemId, setDragItemId] = useState<string | null>(null)
  const [selectedMeeting, setSelectedMeeting] = useState<ProjectMeeting | null>(null)
  const [createOpen, setCreateOpen] = useState(false)
  const [cancelling, setCancelling] = useState(false)

  const { data } = useQuery({
    queryKey: ['items-cal', pid],
    queryFn: () => tw.getApiV1WorkspacesSlugProjectsPidItems(slug, pid, { pageSize: 200 }),
  })
  const { data: card } = useSkillBridgeCard(slug, pid)
  const sbProjectId = card?.linked ? card.sbProjectId : undefined

  const { data: rawMeetings = [] } = useQuery({
    queryKey: ['sb-project-meetings', sbProjectId],
    queryFn: () => listProjectMeetings(sbProjectId!),
    enabled: !!sbProjectId,
    staleTime: 20_000,
  })

  const activeMeetings = useMemo(
    () => rawMeetings.filter(m => !m.isCancelled && m.reminderState !== 'CANCELLED'),
    [rawMeetings],
  )

  const days = useMemo(() => {
    const y = cursor.getFullYear(), m = cursor.getMonth()
    const first = new Date(y, m, 1)
    const startDay = (first.getDay() + 6) % 7 // thứ 2 đầu tuần
    const count = new Date(y, m + 1, 0).getDate()
    const cells: (Date | null)[] = Array(startDay).fill(null)
    for (let d = 1; d <= count; d++) cells.push(new Date(y, m, d))
    while (cells.length % 7) cells.push(null)
    return cells
  }, [cursor])

  const byDate = useMemo(() => {
    const m = new Map<string, ItemSummary[]>()
    for (const i of data?.items ?? []) {
      if (!i.dueDate) continue
      const arr = m.get(i.dueDate) ?? []
      arr.push(i)
      m.set(i.dueDate, arr)
    }
    return m
  }, [data])

  const meetingsByDate = useMemo(() => {
    const m = new Map<string, ProjectMeeting[]>()
    for (const mt of activeMeetings) {
      const dt = new Date(mt.startAt)
      if (Number.isNaN(dt.getTime())) continue
      const key = toLocalIsoDate(dt)
      const arr = m.get(key) ?? []
      arr.push(mt)
      m.set(key, arr)
    }
    for (const arr of m.values()) {
      arr.sort((a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime())
    }
    return m
  }, [activeMeetings])

  async function moveToDate(itemId: string, iso: string) {
    try {
      await tw.patchApiV1WorkspacesSlugProjectsPidItemsIid(slug, pid, itemId, { dueDate: iso })
      qclient.invalidateQueries({ queryKey: ['items-cal', pid] })
      toast.ok('Đã đổi hạn công việc.')
    } catch { toast.err('Không đổi được hạn công việc.') }
  }

  async function handleCancelMeeting(meeting: ProjectMeeting) {
    setCancelling(true)
    try {
      await cancelProjectMeeting(meeting.id)
      await qclient.invalidateQueries({ queryKey: ['sb-project-meetings', sbProjectId] })
      toast.ok('Đã hủy cuộc họp.')
      setSelectedMeeting(null)
    } catch (err) {
      toast.err(err instanceof Error ? err.message : 'Không hủy được cuộc họp.')
    } finally {
      setCancelling(false)
    }
  }

  const today = toLocalIsoDate(new Date())
  const upcomingCount = activeMeetings.filter(m => new Date(m.endAt).getTime() >= Date.now()).length
  const canSchedule = !!sbProjectId && card?.canScheduleMeetings !== false

  return (
    <div className="flex h-full flex-col p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button aria-label="Tháng trước" title="Tháng trước" className="btn btn-outline btn-sm px-1.5" onClick={() => setCursor(d => new Date(d.getFullYear(), d.getMonth() - 1, 1))}><ChevronLeft size={14} /></button>
          <h2 className="min-w-40 text-center text-[15px] font-bold text-1">{cursor.toLocaleDateString('vi-VN', { month: 'long', year: 'numeric' })}</h2>
          <button aria-label="Tháng sau" title="Tháng sau" className="btn btn-outline btn-sm px-1.5" onClick={() => setCursor(d => new Date(d.getFullYear(), d.getMonth() + 1, 1))}><ChevronRight size={14} /></button>
          <button className="btn btn-ghost btn-sm" onClick={() => setCursor(new Date(new Date().getFullYear(), new Date().getMonth(), 1))}>Hôm nay</button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-3 text-[11.5px] text-2">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-dntu-600" />
              Công việc
            </span>
            {sbProjectId && (
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-indigo-600" />
                Lịch họp ({upcomingCount} sắp tới)
              </span>
            )}
          </div>
          {canSchedule && (
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setCreateOpen(true)}>
              <Plus size={14} /> Đặt lịch họp
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-7 gap-px overflow-hidden rounded-xl border border-app bg-ink-200 dark:bg-ink-800" style={{ flex: 1 }}>
        {['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map(d => (
          <div key={d} className="bg-surface px-2 py-1.5 text-center text-[11px] font-semibold text-3">{d}</div>
        ))}
        {days.map((d, idx) => {
          const iso = d ? toLocalIsoDate(d) : ''
          const items = iso ? byDate.get(iso) ?? [] : []
          const dayMeetings = iso ? meetingsByDate.get(iso) ?? [] : []
          const totalCount = items.length + dayMeetings.length
          const visibleMeetings = dayMeetings.slice(0, 4)
          const remainingSlots = Math.max(0, 4 - visibleMeetings.length)
          const visibleItems = items.slice(0, remainingSlots)
          const overflow = totalCount - (visibleMeetings.length + visibleItems.length)

          return (
            <div key={idx} data-ai-drop={d ? `Ngày ${iso}` : undefined} className={cx('min-h-24 bg-surface p-1.5 transition-colors', !d && 'opacity-40')}
              onDragOver={e => { if (d) e.preventDefault() }}
              onDrop={() => { if (d && dragItemId) void moveToDate(dragItemId, iso); setDragItemId(null) }}>
              {d && (
                <>
                  <div className={cx('mb-1 flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-medium', iso === today ? 'bg-dntu-600 text-white' : 'text-2')}>{d.getDate()}</div>
                  <div className="space-y-1">
                    {visibleMeetings.map(mt => (
                      <button
                        key={`mt-${mt.id}`}
                        type="button"
                        onClick={() => setSelectedMeeting(mt)}
                        title={`Họp: ${mt.title} (${fmtLocalTime(mt.startAt)} - ${fmtLocalTime(mt.endAt)})`}
                        className="flex w-full items-center gap-1 truncate rounded bg-indigo-600 px-1.5 py-0.5 text-left text-[10.5px] font-medium text-white transition hover:bg-indigo-700"
                      >
                        <Video size={10} className="shrink-0" />
                        <span className="truncate">{fmtLocalTime(mt.startAt)} · {mt.title}</span>
                      </button>
                    ))}
                    {visibleItems.map(i => (
                      <button key={i.id} onClick={() => setPeekId(i.id)} draggable
                        onDragStart={e => { setDragItemId(i.id); e.dataTransfer.effectAllowed = 'move' }}
                        onDragEnd={() => setDragItemId(null)}
                        className="block w-full cursor-grab truncate rounded px-1.5 py-0.5 text-left text-[10.5px] font-medium text-white active:cursor-grabbing" style={{ background: i.stateColor }}>
                        {i.title}
                      </button>
                    ))}
                    {overflow > 0 && <div className="px-1 text-[10px] text-3">+{overflow} nữa</div>}
                  </div>
                </>
              )}
            </div>
          )
        })}
      </div>

      {peekId && <ItemPeek slug={slug} pid={pid} itemId={peekId} onClose={() => setPeekId(null)}
        onChanged={() => qclient.invalidateQueries({ queryKey: ['items-cal', pid] })} onOpenFull={() => {}} />}

      {selectedMeeting && (
        <Modal
          open
          onClose={() => setSelectedMeeting(null)}
          title={selectedMeeting.title}
          size="md"
        >
          <div className="space-y-3 text-[13px]">
            <div className="flex items-center gap-2 rounded-lg bg-indigo-50 px-3 py-2 text-indigo-900 dark:bg-indigo-950/40 dark:text-indigo-200">
              <CalendarClock size={16} className="shrink-0 text-indigo-600 dark:text-indigo-400" />
              <div>
                <div className="font-semibold">
                  {new Date(selectedMeeting.startAt).toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' })}
                </div>
                <div className="text-[12px] opacity-85">
                  {fmtLocalTime(selectedMeeting.startAt)} – {fmtLocalTime(selectedMeeting.endAt)}
                  {selectedMeeting.durationMinutes ? ` (${selectedMeeting.durationMinutes} phút)` : ''}
                </div>
              </div>
            </div>
            {selectedMeeting.description && (
              <div>
                <div className="mb-1 text-[11.5px] font-semibold uppercase tracking-wide text-3">Nội dung / Ghi chú</div>
                <p className="whitespace-pre-wrap leading-relaxed text-2">{selectedMeeting.description}</p>
              </div>
            )}
            <div className="text-[11.5px] text-3">
              Đồng bộ trực tiếp với lịch họp dự án trên DNTU SkillBridge.
            </div>
          </div>
          <ModalFooter>
            {canSchedule && (
              <button
                type="button"
                disabled={cancelling}
                className="btn btn-outline btn-sm mr-auto text-rose-600 hover:border-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                onClick={() => void handleCancelMeeting(selectedMeeting)}
              >
                <Trash2 size={13} /> {cancelling ? 'Đang hủy...' : 'Hủy cuộc họp'}
              </button>
            )}
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSelectedMeeting(null)}>Đóng</button>
            {(selectedMeeting.externalUrl || selectedMeeting.meetingUrl) && (
              <a
                href={(selectedMeeting.externalUrl || selectedMeeting.meetingUrl)!}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-primary btn-sm"
              >
                <ExternalLink size={13} /> Tham gia cuộc họp
              </a>
            )}
          </ModalFooter>
        </Modal>
      )}

      {createOpen && sbProjectId && (
        <CreateMeetingModal
          sbProjectId={sbProjectId}
          onClose={() => setCreateOpen(false)}
          onCreated={async () => {
            await qclient.invalidateQueries({ queryKey: ['sb-project-meetings', sbProjectId] })
            setCreateOpen(false)
          }}
        />
      )}
    </div>
  )
}

function CreateMeetingModal({
  sbProjectId,
  onClose,
  onCreated,
}: {
  sbProjectId: string
  onClose: () => void
  onCreated: () => Promise<void>
}) {
  const [title, setTitle] = useState('')
  const [date, setDate] = useState(defaultTomorrowIso)
  const [time, setTime] = useState('09:00')
  const [duration, setDuration] = useState(45)
  const [externalUrl, setExternalUrl] = useState('')
  const [description, setDescription] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!title.trim()) {
      toast.err('Vui lòng nhập tiêu đề cuộc họp.')
      return
    }
    const start = new Date(`${date}T${time}:00`)
    if (Number.isNaN(start.getTime()) || start.getTime() <= Date.now()) {
      toast.err('Thời gian bắt đầu phải nằm trong tương lai.')
      return
    }
    const cleanUrl = externalUrl.trim()
    if (cleanUrl && !isAllowedMeetingUrl(cleanUrl)) {
      toast.err('Link họp phải là HTTPS từ Google Meet, Microsoft Teams hoặc Zoom.')
      return
    }
    setBusy(true)
    try {
      const end = new Date(start.getTime() + duration * 60_000)
      await createProjectMeeting(sbProjectId, {
        title: title.trim(),
        description: description.trim() || undefined,
        startAt: start.toISOString(),
        endAt: end.toISOString(),
        durationMinutes: duration,
        externalUrl: cleanUrl || undefined,
      })
      toast.ok('Đã đặt lịch họp dự án.')
      await onCreated()
    } catch (err) {
      toast.err(err instanceof Error ? err.message : 'Không đặt được lịch họp.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal open onClose={onClose} title="Đặt lịch họp dự án" size="md">
      <form onSubmit={submit} className="space-y-3 text-[13px]">
        <div>
          <label className="mb-1 block text-[12px] font-medium text-2">Tiêu đề cuộc họp *</label>
          <input className="input w-full" placeholder="Ví dụ: Kickoff Sprint 1" value={title} onChange={e => setTitle(e.target.value)} autoFocus />
        </div>
        <div className="grid grid-cols-3 gap-2">
          <div>
            <label className="mb-1 block text-[12px] font-medium text-2">Ngày *</label>
            <input type="date" className="input w-full" value={date} onChange={e => setDate(e.target.value)} />
          </div>
          <div>
            <label className="mb-1 block text-[12px] font-medium text-2">Giờ bắt đầu *</label>
            <input type="time" className="input w-full" value={time} onChange={e => setTime(e.target.value)} />
          </div>
          <div>
            <label className="mb-1 block text-[12px] font-medium text-2">Thời lượng (phút)</label>
            <input type="number" min={15} max={240} step={15} className="input w-full" value={duration} onChange={e => setDuration(Math.max(15, Math.min(240, Number(e.target.value) || 60)))} />
          </div>
        </div>
        <div>
          <label className="mb-1 block text-[12px] font-medium text-2">Link họp (tùy chọn)</label>
          <input className="input w-full" placeholder="https://meet.google.com/..." value={externalUrl} onChange={e => setExternalUrl(e.target.value)} />
        </div>
        <div>
          <label className="mb-1 block text-[12px] font-medium text-2">Nội dung / chương trình họp</label>
          <textarea className="input min-h-20 w-full py-2" placeholder="Các nội dung chính sẽ trao đổi..." value={description} onChange={e => setDescription(e.target.value)} />
        </div>
        <ModalFooter>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>Hủy</button>
          <button type="submit" disabled={busy} className="btn btn-primary btn-sm">
            {busy ? 'Đang tạo...' : 'Đặt lịch họp'}
          </button>
        </ModalFooter>
      </form>
    </Modal>
  )
}
