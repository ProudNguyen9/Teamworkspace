import { useMemo, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Cpu, FolderKanban, Lock, Server } from 'lucide-react'
import { tw } from '../api'
import { ApiError } from '../lib/api'
import { useWorkspace } from '../stores/workspace'
import { useProjectCreate } from '../stores/projectCreate'
import { Field, Modal, ModalFooter, Toggle, toast } from '../components/ui'
import { ProjectIdentityPicker } from '../components/ProjectIdentityPicker'
import { cx } from '../lib/utils'
import { PROJECT_COLORS } from '../lib/projectIcons'

const KINDS = [
  { value: 'Software', label: 'Phần mềm', hint: 'Bảng Kanban, danh sách, sprint và wiki cho nhóm.', icon: FolderKanban, mark: 'folder' },
  { value: 'Iot', label: 'IoT thực hành', hint: 'Lắp mạch, viết firmware ESP32 và chạy mô phỏng.', icon: Cpu, mark: 'chip' },
  { value: 'Network', label: 'Mạng & Server', hint: 'Lắp ráp Server/Rack 2D-3D, cấu hình Cisco IOS và mô phỏng gói tin thật.', icon: Server, mark: 'server' },
] as const
type Kind = typeof KINDS[number]['value']

function suggestKey(name: string, taken: Set<string>) {
  const words = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').replace(/[^a-zA-Z\s]/g, ' ').trim().split(/\s+/).filter(Boolean)
  const acronym = words.length > 1
  let key = (acronym ? words.map(w => w[0]).join('').slice(0, 4) : (words[0] ?? '').slice(0, 3)).toUpperCase()
  for (const letter of (words[words.length - 1] ?? '').slice(acronym ? 1 : 3).toUpperCase()) {
    if (!taken.has(key) || key.length >= 6) break
    key += letter
  }
  return key.length >= 2 ? key : ''
}

function templateSummary(payloadJson: string) {
  let payload: { description?: string; states?: { name: string }[]; labels?: { name: string }[] } = {}
  try { payload = JSON.parse(payloadJson || '{}') } catch { /* ignore */ }
  const parts = [
    payload.states?.length ? `${payload.states.length} trạng thái` : '',
    payload.labels?.length ? `${payload.labels.length} nhãn` : '',
    payload.description ?? '',
  ].filter(Boolean)
  return parts.join(', ') || 'Áp cấu hình mặc định của mẫu'
}

/** Modal tạo project — dùng chung cho nút "Project mới" ở trang Projects và chỗ trống. */
export function ProjectCreateModal() {
  const open = useProjectCreate(s => s.open)
  return open ? <ProjectCreateForm /> : null
}

function ProjectCreateForm() {
  const hide = useProjectCreate(s => s.hide)
  const nav = useNavigate()
  const qc = useQueryClient()
  const { current, projects, reloadProjects } = useWorkspace()
  const slug = current?.slug ?? ''
  const [name, setName] = useState('')
  const [typedKey, setTypedKey] = useState<string | null>(null)
  const [description, setDescription] = useState('')
  const [color, setColor] = useState(PROJECT_COLORS[0].value)
  const [icon, setIcon] = useState<string>(KINDS[0].mark)
  const [iconEdited, setIconEdited] = useState(false)
  const [isPrivate, setIsPrivate] = useState(false)
  const [kind, setKind] = useState<Kind>('Software')
  const [templateId, setTemplateId] = useState('')
  const [busy, setBusy] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const taken = useMemo(() => new Set(projects.map(p => p.key)), [projects])
  const key = typedKey ?? suggestKey(name, taken)

  // F46 — mẫu project cấp workspace: áp sẵn trạng thái/nhãn khi tạo
  const { data: templates } = useQuery({
    queryKey: ['templates', slug, 'Project'],
    queryFn: () => tw.getApiV1WorkspacesSlugTemplates(slug, { scope: 'Project' }),
    enabled: !!slug,
  })

  function onName(v: string) {
    setName(v)
    setErrors(e => ({ ...e, name: '' }))
    if (typedKey === '') setTypedKey(null)
  }

  function onKey(v: string) {
    setTypedKey(v.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 6))
    setErrors(e => ({ ...e, key: '' }))
  }

  function onKind(next: Kind) {
    setKind(next)
    if (!iconEdited) setIcon(KINDS.find(k => k.value === next)!.mark)
  }

  const keyError = errors.key || (taken.has(key) ? `Mã ${key} đã dùng cho project khác trong workspace này.` : '')
  const fieldError = errors.name || keyError
  const ready = name.trim().length >= 2 && key.length >= 2 && !taken.has(key) && !busy
  const template = templates?.find(t => t.id === templateId)

  async function submit(e?: FormEvent) {
    e?.preventDefault()
    if (!ready) return
    setBusy(true); setErrors({})
    try {
      const p = await tw.postApiV1WorkspacesSlugProjects(slug, {
        name: name.trim(), key, description: description.trim() || undefined, color, icon, isPrivate,
        kind,
        ...(templateId ? { templateId } : {}),
      })
      await reloadProjects().catch(() => {})
      qc.invalidateQueries({ queryKey: ['projects', slug] })
      toast.ok(`Đã tạo project ${p.name}.`)
      hide()
      nav(kind === 'Iot' ? `/${slug}/projects/${p.id}/iot` : kind === 'Network' ? `/${slug}/projects/${p.id}/network` : `/${slug}/projects/${p.id}`)
    } catch (err) {
      const fields = err instanceof ApiError && err.errors
        ? Object.fromEntries(Object.entries(err.errors).map(([k, v]) => [k, v[0]])) : {}
      setErrors(fields.name || fields.key ? fields
        : { form: Object.values(fields)[0] ?? (err instanceof ApiError ? err.message : 'Không tạo được project.') })
    } finally { setBusy(false) }
  }

  return (
    <Modal open onClose={hide} title="Tạo project"
      description={<>Thuộc workspace <span className="font-medium text-2">{current?.name}</span>.</>}>
      <form onSubmit={submit} onKeyDown={e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); void submit() } }} className="space-y-4">
        <div>
          <div className="flex items-end gap-3">
            <ProjectIdentityPicker color={color} icon={icon} onColor={setColor} onIcon={v => { setIcon(v); setIconEdited(true) }} />
            <label className="min-w-0 flex-1">
              <span className="mb-1.5 block text-[13px] font-medium text-1">Tên project</span>
              <input className="input h-10" value={name} onChange={e => onName(e.target.value)} placeholder="Đồ án tốt nghiệp"
                required autoFocus minLength={2} maxLength={120} aria-invalid={!!errors.name} />
            </label>
            <label className="w-[92px] shrink-0">
              <span className="mb-1.5 block text-[13px] font-medium text-1">Mã</span>
              <input className="input h-10 text-center font-mono uppercase" value={key} onChange={e => onKey(e.target.value)} placeholder="DATN"
                required minLength={2} maxLength={6} autoCapitalize="characters" spellCheck={false} aria-invalid={!!keyError} />
            </label>
          </div>
          <p role={fieldError ? 'alert' : undefined} className={cx('mt-1.5 pl-[52px] text-[12px] leading-relaxed', fieldError ? 'text-dntu-600 dark:text-dntu-300' : 'text-3')}>
            {fieldError || (key.length >= 2 ? `Công việc sẽ đánh số ${key}-1, ${key}-2…` : 'Mã gồm 2–6 chữ cái, dùng để đánh số công việc.')}
          </p>
        </div>

        <fieldset>
          <legend className="mb-1.5 text-[13px] font-medium text-1">Loại project</legend>
          <div className="grid grid-cols-3 gap-1 rounded-md border border-app p-0.5">
            {KINDS.map(k => (
              <label key={k.value} className={cx(
                'flex h-8 cursor-pointer items-center justify-center gap-2 rounded text-[13px] font-medium transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-1 has-[:focus-visible]:outline-dntu-600',
                kind === k.value ? 'bg-[color-mix(in_srgb,#ab1f24_10%,transparent)] font-semibold text-dntu-600 dark:bg-[color-mix(in_srgb,#ab1f24_26%,transparent)] dark:text-dntu-200' : 'text-2 hover:bg-app hover:text-1')}>
                <input type="radio" name="project-kind" className="sr-only" checked={kind === k.value} onChange={() => onKind(k.value)} />
                <k.icon size={15} strokeWidth={1.75} /> {k.label}
              </label>
            ))}
          </div>
          <p className="mt-1.5 text-[12px] leading-relaxed text-3">{KINDS.find(k => k.value === kind)!.hint}</p>
        </fieldset>

        <Field label="Mô tả" optional>
          <textarea className="input max-h-40 resize-y" rows={2} value={description} onChange={e => setDescription(e.target.value)} placeholder="Mục tiêu, phạm vi của project…" />
        </Field>

        {!!templates?.length && (
          <Field label="Mẫu project" optional hint={template ? templateSummary(template.payloadJson) : 'Mẫu áp sẵn trạng thái và nhãn cho project mới.'}>
            <select className="input" value={templateId} onChange={e => setTemplateId(e.target.value)}>
              <option value="">Không dùng mẫu</option>
              {templates.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </Field>
        )}

        {errors.form && <div role="alert" className="rounded-md border border-dntu-200 bg-dntu-50 px-3.5 py-2.5 text-[13px] text-dntu-700 dark:border-dntu-900 dark:bg-dntu-950 dark:text-dntu-200">{errors.form}</div>}

        <ModalFooter left={
          <span title="Chỉ thành viên được thêm mới xem được project">
            <Toggle checked={isPrivate} onChange={setIsPrivate} label={<span className="inline-flex items-center gap-1.5"><Lock size={13} /> Riêng tư</span>} />
          </span>
        }>
          <button type="button" className="btn btn-outline" onClick={hide}>Hủy</button>
          <button className="btn btn-primary" disabled={!ready}>{busy ? 'Đang tạo…' : 'Tạo project'}</button>
        </ModalFooter>
      </form>
    </Modal>
  )
}
