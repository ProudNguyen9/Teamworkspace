import { useEffect, useState, type FormEvent } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Check, Cpu, FolderKanban, LayoutTemplate } from 'lucide-react'
import { tw } from '../api'
import { ApiError } from '../lib/api'
import { useWorkspace } from '../stores/workspace'
import { Modal, ModalFooter, toast } from '../components/ui'
import { cx } from '../lib/utils'
import { PROJECT_ICON_CHOICES, ProjectIcon } from '../lib/projectIcons'

const COLORS = ['#ab1f24', '#e8833a', '#f5a524', '#00a57d', '#5d9cec', '#8b5cf6', '#d6336c', '#46505c']

/** Modal tạo project — dùng chung cho nút "Project mới" ở trang Projects và chỗ trống. */
export function ProjectCreateModal({ slug, open, onClose }: { slug: string; open: boolean; onClose: () => void }) {
  const { reloadProjects } = useWorkspace()
  const [name, setName] = useState('')
  const [key, setKey] = useState('')
  const [description, setDescription] = useState('')
  const [color, setColor] = useState(COLORS[0])
  const [icon, setIcon] = useState('folder')
  const [isPrivate, setIsPrivate] = useState(false)
  const [kind, setKind] = useState<'Software' | 'Iot'>('Software')
  const [templateId, setTemplateId] = useState('')
  const [busy, setBusy] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})

  // F46 — mẫu project cấp workspace: áp sẵn trạng thái/nhãn khi tạo
  const { data: templates } = useQuery({
    queryKey: ['templates', slug, 'Project'],
    queryFn: () => tw.getApiV1WorkspacesSlugTemplates(slug, { scope: 'Project' }),
    enabled: open && !!slug,
  })

  useEffect(() => {
    if (!open) return
    setName(''); setKey(''); setDescription(''); setColor(COLORS[0]); setIcon('folder')
    setIsPrivate(false); setKind('Software'); setTemplateId(''); setErrors({})
  }, [open])

  function onName(v: string) { setName(v) }

  async function submit(e?: FormEvent) {
    e?.preventDefault()
    if (busy) return
    setBusy(true); setErrors({})
    try {
      const p = await tw.postApiV1WorkspacesSlugProjects(slug, {
        name: name.trim(), key: key.trim().toUpperCase(), description: description.trim() || undefined, color, icon, isPrivate,
        kind,
        ...(templateId ? { templateId } : {}),
      })
      await reloadProjects()
      toast.ok(`Đã tạo project ${p.name}.`)
      onClose()
    } catch (err) {
      if (err instanceof ApiError && err.errors) {
        const m: Record<string, string> = {}
        for (const [k, v] of Object.entries(err.errors)) m[k] = v[0]
        setErrors(m)
      } else setErrors({ name: err instanceof ApiError ? err.message : 'Không tạo được project.' })
    } finally { setBusy(false) }
  }

  return (
    <Modal open={open} onClose={onClose} size="lg" title="Tạo project mới"
      description="Project là nơi chứa công việc của một đồ án, môn học hoặc team.">
      <form onSubmit={submit} className="space-y-4">
        <div>
          <span className="mb-1.5 block text-[13px] font-medium text-2">Tên project</span>
          <input className="input" value={name} onChange={e => onName(e.target.value)} placeholder="Đồ án tốt nghiệp" required autoFocus minLength={2} />
          {errors.name && <span className="mt-1 block text-xs text-dntu-600">{errors.name}</span>}
        </div>
        <div>
          <span className="mb-1.5 block text-[13px] font-medium text-2">Loại project</span>
          <div className="grid grid-cols-2 gap-2">
            {([
              { v: 'Software' as const, name: 'Phần mềm', hint: 'Board, danh sách, sprint…', icon: FolderKanban },
              { v: 'Iot' as const, name: 'IoT thực hành', hint: 'Viết firmware ESP32, mô phỏng mạch', icon: Cpu },
            ]).map(o => {
              const Icon = o.icon
              const active = kind === o.v
              return (
                <button type="button" key={o.v} onClick={() => { setKind(o.v); setIcon(o.v === 'Iot' ? 'chip' : 'folder') }}
                  className={cx('flex items-start gap-2.5 rounded-lg border p-3 text-left transition-colors',
                    active ? 'border-dntu-600 bg-dntu-50 dark:bg-dntu-950' : 'border-app hover:bg-app')}>
                  <Icon size={17} className={active ? 'mt-0.5 text-dntu-600' : 'mt-0.5 text-3'} />
                  <span>
                    <span className="block text-[13px] font-medium text-1">{o.name}</span>
                    <span className="block text-[11.5px] text-3">{o.hint}</span>
                  </span>
                </button>
              )
            })}
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <span className="mb-1.5 block text-[13px] font-medium text-2">Mã project</span>
            <input className="input font-mono uppercase" value={key} onChange={e => setKey(e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 6))} placeholder="DATN" required minLength={2} />
            <span className="mt-1 block text-xs text-3">Công việc sẽ đánh số {key || 'KEY'}-1, {key || 'KEY'}-2…</span>
            {errors.key && <span className="mt-1 block text-xs text-dntu-600">{errors.key}</span>}
          </div>
          <div>
            <span className="mb-1.5 block text-[13px] font-medium text-2">Màu nhận diện</span>
            <div className="flex flex-wrap gap-2 pt-1">
              {COLORS.map(c => (
                <button type="button" key={c} onClick={() => setColor(c)}
                  className={cx('h-7 w-7 rounded-lg transition-transform', color === c && 'scale-110 ring-2 ring-offset-2 ring-ink-400 dark:ring-offset-ink-900')}
                  style={{ background: c }} />
              ))}
            </div>
          </div>
        </div>
        <div>
          <span className="mb-1.5 block text-[13px] font-medium text-2">Biểu tượng</span>
          <div className="grid grid-cols-12 gap-1.5">
            {PROJECT_ICON_CHOICES.map(i => (
              <button type="button" key={i.key} title={i.label} onClick={() => setIcon(i.key)}
                className={cx('flex h-10 w-full items-center justify-center rounded-md border text-1 transition-colors',
                  icon === i.key ? 'bg-app' : 'border-app hover:bg-app')}
                style={icon === i.key ? { borderColor: color, boxShadow: `inset 0 0 0 1px ${color}` } : undefined}>
                <ProjectIcon name={i.key} size={22} color={icon === i.key ? color : undefined} />
              </button>
            ))}
          </div>
        </div>
        <div>
          <span className="mb-1.5 block text-[13px] font-medium text-2">Mô tả</span>
          <textarea className="input" rows={2} value={description} onChange={e => setDescription(e.target.value)} placeholder="Mục tiêu, phạm vi của project…" />
        </div>
        {!!templates?.length && (
          <div>
            <span className="mb-1.5 flex items-center gap-1.5 text-[13px] font-medium text-2"><LayoutTemplate size={14} className="text-3" /> Mẫu project</span>
            <div className="grid gap-1.5">
              {templates.map(t => {
                let payload: { description?: string; states?: { name: string }[]; labels?: { name: string }[] } = {}
                try { payload = JSON.parse(t.payloadJson || '{}') } catch { /* ignore */ }
                const active = templateId === t.id
                return (
                  <button type="button" key={t.id} onClick={() => setTemplateId(active ? '' : t.id)}
                    className={cx('flex items-center gap-3 rounded-lg border p-2.5 text-left transition-colors',
                      active ? 'border-dntu-600 bg-dntu-50 dark:bg-dntu-950' : 'border-app hover:bg-app')}>
                    <span className={cx('flex h-5 w-5 shrink-0 items-center justify-center rounded-full border', active ? 'border-dntu-600 bg-dntu-600 text-white' : 'border-ink-300 dark:border-ink-600')}>
                      {active && <Check size={11} />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[13px] font-medium text-1">{t.name}</span>
                      <span className="block truncate text-[11.5px] text-3">
                        {payload.states?.length ? `${payload.states.length} trạng thái` : ''}
                        {payload.labels?.length ? ` · ${payload.labels.length} nhãn` : ''}
                        {payload.description ? ` · ${payload.description}` : ''}
                        {!payload.states?.length && !payload.labels?.length && !payload.description ? 'Áp cấu hình mặc định của mẫu' : ''}
                      </span>
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        )}
        <label className="flex cursor-pointer items-center gap-3">
          <input type="checkbox" checked={isPrivate} onChange={e => setIsPrivate(e.target.checked)} className="h-4 w-4 accent-dntu-600" />
          <span className="text-[13px] text-2"><b className="text-1">Project riêng tư</b> — chỉ thành viên được thêm mới xem được (thay vì toàn bộ workspace).</span>
        </label>
      </form>
      <ModalFooter>
        <button type="button" className="btn btn-outline" onClick={onClose}>Hủy</button>
        <button type="button" className="btn btn-primary" disabled={busy || name.trim().length < 2 || key.length < 2} onClick={() => void submit()}>
          {busy ? 'Đang tạo…' : 'Tạo project'}
        </button>
      </ModalFooter>
    </Modal>
  )
}
