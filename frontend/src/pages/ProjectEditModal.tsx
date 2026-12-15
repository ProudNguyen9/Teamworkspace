import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { ArrowUpRight } from 'lucide-react'
import { tw } from '../api'
import { Modal, ModalFooter, toast, cx } from '../components/ui'
import { useWorkspace } from '../stores/workspace'
import { PROJECT_ICON_CHOICES, ProjectIcon } from '../lib/projectIcons'
import type { Project } from '../lib/types'

const COLORS = ['#ab1f24', '#e8833a', '#f5a524', '#00a57d', '#5d9cec', '#8b5cf6', '#d6336c', '#46505c']
const FEATURES: { key: 'cyclesEnabled' | 'modulesEnabled' | 'pagesEnabled' | 'intakeEnabled' | 'viewsEnabled'; label: string }[] = [
  { key: 'cyclesEnabled', label: 'Sprints' },
  { key: 'modulesEnabled', label: 'Modules' },
  { key: 'pagesEnabled', label: 'Wiki' },
  { key: 'intakeEnabled', label: 'Intake' },
  { key: 'viewsEnabled', label: 'Views' },
]

/** Modal sửa nhanh project ngay tại trang Projects — phần thiết lập sâu hơn (trạng thái, nhãn, thành viên…) vẫn ở tab Cài đặt. */
export function ProjectEditModal({ slug, project, onClose }: { slug: string; project: Project | null; onClose: () => void }) {
  const nav = useNavigate()
  const qc = useQueryClient()
  const { reloadProjects } = useWorkspace()
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [color, setColor] = useState(COLORS[0])
  const [icon, setIcon] = useState('folder')
  const [isPrivate, setIsPrivate] = useState(false)
  const [flags, setFlags] = useState<Record<string, boolean>>({})
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!project) return
    setName(project.name); setDescription(project.description ?? ''); setColor(project.color); setIcon(project.icon || 'folder')
    setIsPrivate(project.isPrivate)
    setFlags(Object.fromEntries(FEATURES.map(f => [f.key, !!project[f.key]])))
  }, [project])

  async function save() {
    if (!project || busy || name.trim().length < 2) return
    setBusy(true)
    try {
      await tw.patchApiV1WorkspacesSlugProjectsPid(slug, project.id, { name: name.trim(), description, color, icon, isPrivate, ...flags })
      await reloadProjects()
      qc.invalidateQueries({ queryKey: ['project'] })
      qc.invalidateQueries({ queryKey: ['archived-projects', slug] })
      toast.ok('Đã lưu project.')
      onClose()
    } catch (e) { toast.err((e as Error).message || 'Không lưu được project.') }
    finally { setBusy(false) }
  }

  return (
    <Modal open={!!project} onClose={onClose} size="lg" title="Cài đặt project"
      description={project ? `Mã ${project.key} — mã dùng để đánh số công việc nên không đổi được.` : undefined}>
      <form onSubmit={e => { e.preventDefault(); void save() }} className="space-y-5">
        {/* 1 — thông tin: ô xem trước biểu tượng + tên, rồi mô tả */}
        <div className="space-y-3">
          <div className="flex items-end gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[5px] text-white shadow-[inset_0_0_0_1px_rgb(255_255_255/0.22)]" style={{ background: color }} title="Xem trước">
              <ProjectIcon name={icon} size={21} stroke={1.25} />
            </span>
            <div className="min-w-0 flex-1">
              <span className="mb-1.5 block text-[13px] font-medium text-2">Tên project</span>
              <input className="input" value={name} onChange={e => setName(e.target.value)} required minLength={2} autoFocus />
            </div>
          </div>
          <div>
            <span className="mb-1.5 block text-[13px] font-medium text-2">Mô tả</span>
            <textarea className="input" rows={2} value={description} onChange={e => setDescription(e.target.value)} placeholder="Mục tiêu, phạm vi của project…" />
          </div>
        </div>

        {/* 2 — nhận diện: màu rồi biểu tượng */}
        <div className="space-y-3 border-t border-app pt-4">
          <div className="flex items-center gap-4">
            <span className="w-[88px] shrink-0 text-[13px] font-medium text-2">Màu nhận diện</span>
            <div className="flex flex-wrap gap-2">
              {COLORS.map(c => (
                <button type="button" key={c} onClick={() => setColor(c)} aria-label={c}
                  className={cx('h-6 w-6 rounded-md transition-transform', color === c && 'scale-110 ring-2 ring-offset-2 ring-ink-400 dark:ring-offset-ink-900')}
                  style={{ background: c }} />
              ))}
            </div>
          </div>
          <div>
            <span className="mb-1.5 block text-[13px] font-medium text-2">Biểu tượng</span>
            <div className="grid grid-cols-12 gap-1.5">
              {PROJECT_ICON_CHOICES.map(i => (
                <button type="button" key={i.key} title={i.label} onClick={() => setIcon(i.key)}
                  className={cx('flex h-9 w-full items-center justify-center rounded-md border text-1 transition-colors',
                    icon === i.key ? 'bg-app' : 'border-app hover:bg-app')}
                  style={icon === i.key ? { borderColor: color, boxShadow: `inset 0 0 0 1px ${color}` } : undefined}>
                  <ProjectIcon name={i.key} size={20} color={icon === i.key ? color : undefined} />
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* 3 — tính năng & quyền riêng tư */}
        <div className="space-y-3 border-t border-app pt-4">
          <div className="flex items-start gap-4">
            <span className="w-[88px] shrink-0 pt-0.5 text-[13px] font-medium text-2">Tính năng</span>
            <div className="flex flex-wrap gap-x-5 gap-y-2">
              {FEATURES.map(f => (
                <label key={f.key} className="flex cursor-pointer items-center gap-2 text-[13px] text-2">
                  <input type="checkbox" className="h-4 w-4 accent-dntu-600" checked={!!flags[f.key]} onChange={e => setFlags(v => ({ ...v, [f.key]: e.target.checked }))} />
                  {f.label}
                </label>
              ))}
            </div>
          </div>
          <div className="flex items-start gap-4">
            <span className="w-[88px] shrink-0 pt-0.5 text-[13px] font-medium text-2">Quyền xem</span>
            <label className="flex cursor-pointer items-start gap-2.5">
              <input type="checkbox" checked={isPrivate} onChange={e => setIsPrivate(e.target.checked)} className="mt-0.5 h-4 w-4 accent-dntu-600" />
              <span className="text-[13px] text-2"><b className="text-1">Riêng tư</b> — chỉ thành viên được thêm mới xem được, thay vì toàn bộ workspace.</span>
            </label>
          </div>
        </div>
      </form>
      <ModalFooter left={project && (
        <button type="button" className="inline-flex h-8 items-center gap-1 rounded-md px-2 text-[12.5px] text-3 transition-colors hover:bg-app hover:text-1"
          onClick={() => { const id = project.id; onClose(); nav(`/${slug}/projects/${id}?tab=settings`) }}>
          Thiết lập nâng cao <ArrowUpRight size={13} />
        </button>
      )}>
        <button type="button" className="btn btn-outline" onClick={onClose}>Hủy</button>
        <button type="button" className="btn btn-primary" disabled={busy || name.trim().length < 2} onClick={() => void save()}>{busy ? 'Đang lưu…' : 'Lưu thay đổi'}</button>
      </ModalFooter>
    </Modal>
  )
}
