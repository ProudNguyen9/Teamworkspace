import { authApi, type SessionInfo, type SessionStatus } from '../api/auth'
import { tw } from '../api'
import { isSkillBridgeMode } from '../api/sb-mode'
import {
  resolveSbAssetUrl,
  sbProfileApi,
  stripSbProxyPrefix,
  type SbDeclaredSkill,
  type SbFaculty,
  type SbIndustry,
  type SbMajor,
  type SbSkill,
  type SbSkillLevel,
} from '../api/sb-profile'
import { lastWorkspace } from '../lib/api'
import { getSkillBridgeProfileUrl, SKILLBRIDGE_WEB_URL } from '../lib/nav'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth, applyTheme } from '../stores/auth'
import { useWorkspace } from '../stores/workspace'
import { Avatar, Confirm, EmptyState, toast } from '../components/ui'
import { timeAgo, fmtDate, cx } from '../lib/utils'
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileText,
  Globe,
  GraduationCap,
  KeyRound,
  Loader2,
  LogOut,
  Mail,
  MapPin,
  Monitor,
  Save,
  Search,
  ShieldCheck,
  Smartphone,
  Terminal,
  Upload,
  UserRound,
  X,
} from 'lucide-react'

type TabKey = 'profile' | 'security' | 'notifications' | 'tokens'

const PROFILE_CARD =
  'min-w-0 space-y-5 rounded-xl border border-app bg-surface p-4 shadow-xs sm:p-6'
const PROFILE_PREVIEW_CARD =
  'min-w-0 space-y-4 overflow-hidden rounded-xl border border-app bg-surface pb-5 text-center shadow-xs'
const PROFILE_LABEL = 'mb-1.5 block text-[12.5px] font-semibold text-1'
const PROFILE_INPUT =
  'w-full rounded-xl border border-app bg-app/40 px-3.5 py-2.5 text-[13px] text-1 transition-colors placeholder:text-3 focus:border-dntu-600 focus:bg-surface focus:outline-none focus:ring-2 focus:ring-dntu-600/15'
const PROFILE_READONLY =
  'w-full cursor-not-allowed rounded-xl border border-app bg-app px-3.5 py-2.5 text-[13px] text-2 focus:outline-none'
const PROFILE_SAVE_BTN =
  'inline-flex min-h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-dntu-600 px-5 py-2.5 text-[13px] font-semibold text-white shadow-xs transition-all hover:bg-dntu-700 active:scale-[0.98] disabled:opacity-50 sm:w-auto'

const KIND_LABEL: Record<string, string> = {
  Student: 'Sinh viên',
  Lecturer: 'Giảng viên',
  Company: 'Doanh nghiệp',
}

function getNameInitials(name: string, fallback: string): string {
  const parts = name.replace(/\([^)]*\)/g, ' ').trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return fallback
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

function normalizeUrl(val?: string | null): string | null {
  if (!val) return null
  const trimmed = val.trim()
  if (!trimmed) return null
  if (!/^https?:\/\//i.test(trimmed)) return `https://${trimmed}`
  return trimmed
}

export function ProfilePage() {
  const { slug } = useParams()
  const nav = useNavigate()
  const { me } = useAuth()
  const currentWs = useWorkspace(x => x.current)
  const [tab, setTab] = useState<TabKey>('profile')

  if (!me) return null

  const insideShell = Boolean(slug)
  const wsSlug = slug ?? currentWs?.slug ?? lastWorkspace.get() ?? ''
  const backTarget = wsSlug ? `/${wsSlug}` : '/'
  const sbMode = isSkillBridgeMode()
  const sbProfileUrl = getSkillBridgeProfileUrl(me.kind)
  const roleKey = (me.kind ?? 'Student').toLowerCase()
  const isCompany = roleKey === 'company'
  const isLecturer = roleKey === 'lecturer'

  const tabs: { key: TabKey; label: string }[] = [
    { key: 'profile', label: 'Hồ sơ' },
    { key: 'security', label: 'Bảo mật' },
    { key: 'notifications', label: 'Thông báo' },
    { key: 'tokens', label: 'API token' },
  ]

  const headerTitle = isCompany
    ? 'Hồ sơ Pháp nhân Doanh nghiệp'
    : isLecturer
      ? 'Hồ sơ Cán bộ Giảng viên'
      : 'Hồ sơ Cá nhân Sinh viên'
  const headerSubtitle = isCompany
    ? 'Quản lý thông tin pháp nhân, người đại diện và nhận diện đối tác — đồng bộ trực tiếp với SkillBridge.'
    : isLecturer
      ? 'Quản lý học hàm, bộ môn, thông tin liên hệ và thẻ hồ sơ cố vấn — đồng bộ trực tiếp với SkillBridge.'
      : 'Cập nhật thông tin học vụ, CV và kỹ năng năng lực — đồng bộ trực tiếp với SkillBridge.'

  const handleBack = () => {
    if (window.history.length > 1) nav(-1)
    else nav(backTarget)
  }

  return (
    <div className={cx('min-h-full bg-app/50', !insideShell && 'flex min-h-screen flex-col')}>
      {/* Khi mở trực tiếp /profile ngoài AppShell vẫn có thanh điều hướng quay về rõ ràng */}
      {!insideShell && (
        <header className="sticky top-0 z-30 flex h-10 shrink-0 items-center justify-between gap-3 border-b border-dntu-800 bg-dntu-600 px-3 text-white dark:bg-dntu-800 sm:px-5">
          <div className="flex min-w-0 items-center gap-2">
            <Link
              to={backTarget}
              className="flex shrink-0 items-center gap-2 rounded-md px-1.5 py-1 text-[13px] font-medium text-white/95 transition hover:bg-white/10"
            >
              <img src="/dntu-logo.svg" alt="" width={22} height={22} className="rounded-full ring-1 ring-white/40" />
              <span className="hidden sm:inline">{currentWs?.name || 'DNTU TeamWorkspace'}</span>
            </Link>
            <ChevronRight size={13} className="text-white/50" />
            <span className="truncate text-[13px] font-semibold">Hồ sơ &amp; cài đặt</span>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={handleBack}
              className="inline-flex h-7 items-center gap-1.5 rounded-md bg-white/15 px-2.5 text-[12px] font-semibold text-white transition hover:bg-white/25"
            >
              <ArrowLeft size={13} />
              <span>Quay lại</span>
            </button>
          </div>
        </header>
      )}

      <div className="mx-auto w-full max-w-7xl space-y-5 px-4 pb-16 pt-5 sm:px-6">
        {/* UNIFIED HEADER BAR đồng bộ SkillBridge */}
        <div className="flex flex-col gap-3 rounded-xl border border-app bg-surface p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div className="flex min-w-0 items-start gap-3.5 sm:items-center">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-dntu-600/20 bg-dntu-50 text-dntu-600 dark:bg-dntu-500/15 dark:text-dntu-200">
              {isCompany ? (
                <Building2 size={20} />
              ) : isLecturer ? (
                <GraduationCap size={20} />
              ) : (
                <UserRound size={20} />
              )}
            </div>
            <div className="min-w-0">
              <h1 className="flex flex-wrap items-center gap-2 text-lg font-semibold tracking-tight text-1 sm:text-xl">
                <span>{sbMode ? headerTitle : me.displayName}</span>
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
                  <ShieldCheck size={12} />
                  {sbMode ? 'Đã xác thực DNTU' : KIND_LABEL[me.kind] ?? me.kind}
                </span>
                {me.isSystemAdmin && (
                  <span className="chip bg-dntu-100 text-dntu-700 dark:bg-dntu-500/15 dark:text-dntu-200">
                    Quản trị hệ thống
                  </span>
                )}
              </h1>
              <p className="mt-0.5 text-[13px] text-2">
                {sbMode ? headerSubtitle : me.email}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
            {sbMode && (
              <a
                href={sbProfileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-dntu-600/25 bg-dntu-50 px-3.5 py-2 text-[12.5px] font-semibold text-dntu-700 transition-colors hover:bg-dntu-100 dark:border-dntu-400/30 dark:bg-dntu-500/10 dark:text-dntu-200"
              >
                <ExternalLink size={14} />
                <span>Mở trên SkillBridge</span>
              </a>
            )}
            <Link
              to={backTarget}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-app bg-surface px-3.5 py-2 text-[12.5px] font-semibold text-1 transition-colors hover:bg-app"
            >
              <ArrowLeft size={14} className="text-2" />
              <span>Quay lại workspace</span>
            </Link>
          </div>
        </div>

        {/* Tab bar */}
        <nav className="flex gap-1 overflow-x-auto border-b border-app scrollbar-none" aria-label="Phần cài đặt">
          {tabs.map(t => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              aria-current={tab === t.key ? 'page' : undefined}
              className={cx(
                '-mb-px shrink-0 border-b-2 px-3.5 py-2.5 text-[13.5px] font-semibold transition-colors',
                tab === t.key
                  ? 'border-dntu-600 text-dntu-600 dark:border-dntu-300 dark:text-dntu-200'
                  : 'border-transparent text-3 hover:text-2',
              )}
            >
              {t.label}
            </button>
          ))}
        </nav>

        {tab === 'profile' && (
          <div className="space-y-5">
            {sbMode ? (
              isCompany ? (
                <SkillBridgeCompanyProfileForm />
              ) : isLecturer ? (
                <SkillBridgeLecturerProfileForm />
              ) : (
                <SkillBridgeStudentProfileForm />
              )
            ) : (
              <StandaloneProfileTab />
            )}
            <PreferencesSection />
          </div>
        )}
        {tab === 'security' && <SecurityTab />}
        {tab === 'notifications' && <NotificationPrefsSection />}
        {tab === 'tokens' && <TokensTab wsSlug={wsSlug} />}
      </div>
    </div>
  )
}

// ==================== SKILLBRIDGE STUDENT PROFILE (đồng bộ 100% với SkillBridge) ====================
function SkillBridgeStudentProfileForm() {
  const { me, loadMe } = useAuth()
  const qc = useQueryClient()
  const [fullName, setFullName] = useState(me?.displayName ?? '')
  const [mssv, setMssv] = useState(me?.studentCode ?? '')
  const [phone, setPhone] = useState('')
  const [facultyId, setFacultyId] = useState('')
  const [majorId, setMajorId] = useState('')
  const [academicYear, setAcademicYear] = useState('')
  const [githubUrl, setGithubUrl] = useState('')
  const [linkedinUrl, setLinkedinUrl] = useState('')
  const [portfolioUrl, setPortfolioUrl] = useState('')
  const [cvUrl, setCvUrl] = useState('')
  const [avatarUrl, setAvatarUrl] = useState(me?.avatarUrl ?? '')
  const [bio, setBio] = useState('')
  const [skills, setSkills] = useState<SbDeclaredSkill[]>([])
  const [selectedSkillId, setSelectedSkillId] = useState('')
  const [selectedLevel, setSelectedLevel] = useState<SbSkillLevel>('INTERMEDIATE')
  const [majors, setMajors] = useState<SbMajor[]>([])
  const [isSaving, setIsSaving] = useState(false)
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false)
  const [isUploadingCv, setIsUploadingCv] = useState(false)
  const [savedOk, setSavedOk] = useState(false)

  const { data: faculties = [] } = useQuery<SbFaculty[]>({
    queryKey: ['sb-catalog-faculties'],
    queryFn: () => sbProfileApi.faculties(),
  })
  const { data: catalogSkills = [] } = useQuery<SbSkill[]>({
    queryKey: ['sb-catalog-skills'],
    queryFn: () => sbProfileApi.skills(),
  })
  const { data: profile, isLoading } = useQuery({
    queryKey: ['sb-student-profile'],
    queryFn: () => sbProfileApi.getStudentProfile(),
  })
  const { data: loadedSkills } = useQuery({
    queryKey: ['sb-student-skills'],
    queryFn: () => sbProfileApi.getStudentSkills(),
  })

  useEffect(() => {
    if (!profile) return
    setFullName(profile.fullName ?? me?.displayName ?? '')
    setMssv(profile.studentCode ?? me?.studentCode ?? '')
    setPhone(profile.phoneNumber ?? '')
    setFacultyId(profile.facultyId ?? '')
    setMajorId(profile.majorId ?? '')
    setAcademicYear(profile.academicYear ?? '')
    setGithubUrl(profile.githubUrl ?? '')
    setLinkedinUrl(profile.linkedinUrl ?? '')
    setPortfolioUrl(profile.portfolioUrl ?? '')
    setCvUrl(profile.cvUrl ?? '')
    setAvatarUrl(profile.avatarUrl ?? '')
    setBio(profile.bio ?? '')
    if (profile.facultyId) {
      void sbProfileApi.majors(profile.facultyId).then(setMajors).catch(() => setMajors([]))
    }
  }, [profile, me?.displayName, me?.studentCode])

  useEffect(() => {
    if (loadedSkills) setSkills(loadedSkills)
  }, [loadedSkills])

  const handleFacultyChange = async (id: string) => {
    setFacultyId(id)
    setMajorId('')
    if (!id) {
      setMajors([])
      return
    }
    try {
      setMajors(await sbProfileApi.majors(id))
    } catch {
      setMajors([])
    }
  }

  const handleUploadAvatar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (!file.type.startsWith('image/')) {
      toast.err('Vui lòng chọn file hình ảnh (JPG, PNG, WebP).')
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.err('Ảnh đại diện không được vượt quá 5MB.')
      return
    }
    setIsUploadingAvatar(true)
    try {
      const url = await sbProfileApi.uploadFile(file)
      if (url) {
        setAvatarUrl(url)
        toast.ok('Đã tải ảnh đại diện! Nhớ bấm Lưu thay đổi hồ sơ.')
      }
    } catch (err: any) {
      toast.err(err?.message || 'Tải ảnh thất bại.')
    } finally {
      setIsUploadingAvatar(false)
    }
  }

  const handleUploadCv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (file.size > 10 * 1024 * 1024) {
      toast.err('File CV không được vượt quá 10MB.')
      return
    }
    setIsUploadingCv(true)
    try {
      const url = await sbProfileApi.uploadFile(file)
      if (url) {
        setCvUrl(url)
        toast.ok('Đã tải file CV lên thành công!')
      }
    } catch (err: any) {
      toast.err(err?.message || 'Tải file CV thất bại.')
    } finally {
      setIsUploadingCv(false)
    }
  }

  const handleAddSkill = () => {
    if (!selectedSkillId) return
    const item = catalogSkills.find(s => s.id === selectedSkillId)
    if (!item) return
    if (skills.some(s => s.skillId === item.id)) {
      toast.err('Kỹ năng này đã được thêm.')
      return
    }
    setSkills(prev => [...prev, { skillId: item.id, skillName: item.name, level: selectedLevel }])
    setSelectedSkillId('')
  }

  const handleSave = async (e: FormEvent) => {
    e.preventDefault()
    setIsSaving(true)
    try {
      await sbProfileApi.updateStudentProfile({
        fullName: fullName.trim() || null,
        studentCode: mssv.trim() || null,
        facultyId: facultyId || null,
        majorId: majorId || null,
        academicYear: academicYear.trim() || null,
        phoneNumber: phone.trim() || null,
        bio: bio.trim() || null,
        githubUrl: normalizeUrl(githubUrl),
        linkedinUrl: normalizeUrl(linkedinUrl),
        portfolioUrl: normalizeUrl(portfolioUrl),
        cvUrl: normalizeUrl(stripSbProxyPrefix(cvUrl)),
        avatarUrl: stripSbProxyPrefix(avatarUrl),
      })
      if (skills.length > 0) {
        await sbProfileApi.replaceStudentSkills(skills.map(s => ({ skillId: s.skillId, level: s.level })))
      }
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['sb-student-profile'] }),
        qc.invalidateQueries({ queryKey: ['sb-student-skills'] }),
        loadMe(),
      ])
      setSavedOk(true)
      toast.ok('Đã lưu & đồng bộ hồ sơ sinh viên với SkillBridge!')
      window.setTimeout(() => setSavedOk(false), 3000)
    } catch (err: any) {
      toast.err(err?.message || 'Lưu hồ sơ thất bại.')
    } finally {
      setIsSaving(false)
    }
  }

  const previewAvatar = resolveSbAssetUrl(avatarUrl)
  const previewCv = resolveSbAssetUrl(cvUrl)
  const selectedMajorName = majors.find(m => m.id === majorId)?.name || profile?.majorName || 'Chuyên ngành đào tạo'

  if (isLoading) {
    return (
      <div className="flex items-center justify-center rounded-xl border border-app bg-surface py-16 text-sm text-3">
        <Loader2 size={18} className="mr-2 animate-spin" /> Đang tải hồ sơ từ SkillBridge…
      </div>
    )
  }

  return (
    <form onSubmit={handleSave} className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_350px]">
      <div className={PROFILE_CARD}>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-app pb-3.5">
          <h2 className="flex items-center gap-2 text-[15px] font-semibold text-1">
            <GraduationCap size={18} className="text-dntu-600" />
            <span>Thông tin sinh viên &amp; học vụ</span>
          </h2>
          <span className="inline-flex items-center gap-1 rounded-full border border-dntu-600/20 bg-dntu-50 px-3 py-1 text-[11px] font-semibold text-dntu-700 dark:bg-dntu-500/10 dark:text-dntu-200">
            Cổng Sinh viên DNTU
          </span>
        </div>

        {/* Avatar upload */}
        <div className="flex flex-col items-center gap-4 rounded-xl border border-app bg-app/40 p-4 sm:flex-row sm:items-start">
          <div className="group relative shrink-0">
            {previewAvatar ? (
              <img
                src={previewAvatar}
                alt="Ảnh đại diện"
                className="h-16 w-16 rounded-2xl object-cover shadow-xs ring-2 ring-dntu-600/20 sm:h-20 sm:w-20"
              />
            ) : (
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-tr from-[#AB1F24] via-[#981b20] to-[#7f1317] text-xl font-black text-white shadow-xs ring-2 ring-dntu-600/15 sm:h-20 sm:w-20">
                {getNameInitials(fullName, 'SV')}
              </div>
            )}
            <label className="absolute inset-0 flex cursor-pointer flex-col items-center justify-center rounded-2xl bg-black/45 text-[10px] font-bold text-white opacity-0 transition-opacity group-hover:opacity-100">
              {isUploadingAvatar ? <Loader2 size={16} className="animate-spin" /> : <><Camera size={16} /><span>Đổi ảnh</span></>}
              <input type="file" accept="image/*" className="sr-only" onChange={handleUploadAvatar} disabled={isUploadingAvatar} />
            </label>
          </div>
          <div className="flex-1 space-y-1.5 text-center sm:text-left">
            <h3 className="text-[13px] font-bold text-1">Ảnh đại diện sinh viên</h3>
            <p className="text-[12px] leading-relaxed text-2">
              Đồng bộ tức thì trên cả TeamWorkspace và SkillBridge. Hỗ trợ JPG, PNG, WebP (tối đa 5MB).
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1 sm:justify-start">
              <label className={cx('inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-app bg-surface px-3 py-1.5 text-[12px] font-semibold text-1 shadow-2xs transition hover:bg-app', isUploadingAvatar && 'cursor-wait opacity-50')}>
                {isUploadingAvatar ? <Loader2 size={12} className="animate-spin text-dntu-600" /> : <Camera size={12} className="text-dntu-600" />}
                <span>{isUploadingAvatar ? 'Đang tải…' : avatarUrl ? 'Thay đổi ảnh' : 'Tải ảnh đại diện'}</span>
                <input type="file" accept="image/*" className="sr-only" onChange={handleUploadAvatar} disabled={isUploadingAvatar} />
              </label>
              {avatarUrl && (
                <button type="button" onClick={() => setAvatarUrl('')} className="rounded-lg px-2.5 py-1.5 text-[12px] font-semibold text-rose-600 transition hover:bg-rose-50 dark:hover:bg-rose-500/10">
                  Gỡ ảnh
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className={PROFILE_LABEL}>Họ và tên sinh viên</label>
            <input type="text" value={fullName} onChange={e => setFullName(e.target.value)} className={cx(PROFILE_INPUT, 'font-semibold')} placeholder="Họ và tên..." />
          </div>
          <div>
            <label className={PROFILE_LABEL}>Mã số sinh viên (MSSV)</label>
            <input type="text" value={mssv} onChange={e => setMssv(e.target.value)} className={cx(PROFILE_INPUT, 'font-mono font-semibold')} placeholder="VD: 2280601234" />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className={PROFILE_LABEL}>Email sinh viên DNTU</label>
            <input type="email" value={me?.email ?? ''} readOnly className={PROFILE_READONLY} />
          </div>
          <div>
            <label className={PROFILE_LABEL}>Số điện thoại liên hệ</label>
            <input type="text" value={phone} onChange={e => setPhone(e.target.value)} className={PROFILE_INPUT} placeholder="Số điện thoại..." />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className={PROFILE_LABEL}>Khoa đào tạo</label>
            <select value={facultyId} onChange={e => void handleFacultyChange(e.target.value)} className={PROFILE_INPUT}>
              <option value="">-- Chọn Khoa --</option>
              {faculties.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
            </select>
          </div>
          <div>
            <label className={PROFILE_LABEL}>Chuyên ngành đào tạo</label>
            <select value={majorId} onChange={e => setMajorId(e.target.value)} disabled={!facultyId && majors.length === 0} className={cx(PROFILE_INPUT, 'disabled:opacity-50')}>
              <option value="">-- Chọn Chuyên ngành --</option>
              {majors.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className={PROFILE_LABEL}>Niên khóa / Năm học</label>
            <input type="text" value={academicYear} onChange={e => setAcademicYear(e.target.value)} className={PROFILE_INPUT} placeholder="VD: 2022-2026" />
          </div>
          <div>
            <label className={PROFILE_LABEL}>GitHub Profile</label>
            <input type="text" value={githubUrl} onChange={e => setGithubUrl(e.target.value)} className={cx(PROFILE_INPUT, 'font-mono')} placeholder="https://github.com/..." />
          </div>
          <div>
            <label className={PROFILE_LABEL}>LinkedIn / Portfolio</label>
            <input type="text" value={portfolioUrl || linkedinUrl} onChange={e => setPortfolioUrl(e.target.value)} className={cx(PROFILE_INPUT, 'font-mono')} placeholder="https://..." />
          </div>
        </div>

        {/* CV */}
        <div className="space-y-2 border-t border-app pt-4">
          <label className={PROFILE_LABEL}>Hồ sơ năng lực &amp; CV đính kèm</label>
          {cvUrl ? (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 dark:border-emerald-500/30 dark:bg-emerald-500/10">
              <div className="flex min-w-0 items-center gap-2.5">
                <FileText className="shrink-0 text-emerald-600" size={20} />
                <div className="min-w-0">
                  <p className="truncate text-[12.5px] font-bold text-1">CV hiện tại đã tải lên</p>
                  <a href={previewCv} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[11.5px] font-medium text-dntu-600 hover:underline">
                    <span>Xem / Tải file CV</span> <ExternalLink size={10} />
                  </a>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <label className="cursor-pointer rounded-lg border border-app bg-surface px-3 py-1.5 text-[12px] font-semibold hover:bg-app">
                  Thay đổi
                  <input type="file" accept=".pdf,.docx,.doc" className="sr-only" onChange={handleUploadCv} disabled={isUploadingCv} />
                </label>
                <button type="button" onClick={() => setCvUrl('')} className="rounded-lg px-2.5 py-1.5 text-[12px] font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10">
                  Xóa
                </button>
              </div>
            </div>
          ) : (
            <label className={cx('flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-app bg-app/40 p-5 transition hover:border-dntu-600', isUploadingCv && 'cursor-wait opacity-50')}>
              {isUploadingCv ? (
                <><Loader2 size={22} className="animate-spin text-dntu-600" /><span className="mt-1.5 text-[12.5px] font-semibold text-1">Đang tải CV…</span></>
              ) : (
                <><Upload className="mb-1.5 text-3" size={22} /><span className="text-[12.5px] font-semibold text-1">Tải lên file CV (PDF, DOCX)</span><span className="mt-0.5 text-[11px] text-3">Dung lượng tối đa 10 MB</span><input type="file" accept=".pdf,.docx,.doc" className="sr-only" onChange={handleUploadCv} /></>
              )}
            </label>
          )}
        </div>

        {/* Skills */}
        <div className="space-y-2 border-t border-app pt-4">
          <label className={PROFILE_LABEL}>Kỹ năng năng lực khai báo</label>
          <div className="flex min-h-12 flex-wrap items-center gap-2 rounded-xl border border-app bg-app/40 p-3">
            {skills.length === 0 ? (
              <span className="text-[12px] italic text-3">Chưa khai báo kỹ năng nào. Hãy chọn kỹ năng bên dưới.</span>
            ) : (
              skills.map(s => (
                <span key={s.skillId} className="inline-flex items-center gap-1.5 rounded-full border border-app bg-surface px-3 py-1 text-[12px] font-semibold text-1 shadow-2xs">
                  <span>{s.skillName || s.skillCode}</span>
                  <span className="rounded-full border border-dntu-600/20 bg-dntu-50 px-1.5 py-0.5 font-mono text-[10px] text-dntu-700 dark:bg-dntu-500/15 dark:text-dntu-200">{s.level}</span>
                  <button type="button" onClick={() => setSkills(p => p.filter(x => x.skillId !== s.skillId))} className="ml-0.5 text-3 hover:text-rose-600" aria-label={`Xóa ${s.skillName}`}>×</button>
                </span>
              ))
            )}
          </div>
          <div className="flex flex-col gap-2 pt-1 sm:flex-row">
            <select value={selectedSkillId} onChange={e => setSelectedSkillId(e.target.value)} className={cx(PROFILE_INPUT, 'flex-1')}>
              <option value="">-- Chọn kỹ năng từ danh mục chuẩn DNTU --</option>
              {catalogSkills.map(cs => <option key={cs.id} value={cs.id}>{cs.name}{cs.category ? ` (${cs.category})` : ''}</option>)}
            </select>
            <select value={selectedLevel} onChange={e => setSelectedLevel(e.target.value as SbSkillLevel)} className={cx(PROFILE_INPUT, 'sm:w-44')}>
              <option value="BEGINNER">BEGINNER</option>
              <option value="INTERMEDIATE">INTERMEDIATE</option>
              <option value="ADVANCED">ADVANCED</option>
              <option value="EXPERT">EXPERT</option>
            </select>
            <button type="button" onClick={handleAddSkill} disabled={!selectedSkillId} className="shrink-0 rounded-xl bg-ink-900 px-4 py-2.5 text-[12.5px] font-semibold text-white transition hover:opacity-90 disabled:opacity-40 dark:bg-white dark:text-ink-900">
              Thêm
            </button>
          </div>
        </div>

        <div>
          <label className={PROFILE_LABEL}>Tiểu sử &amp; Mục tiêu nghề nghiệp</label>
          <textarea rows={3} value={bio} onChange={e => setBio(e.target.value)} className={cx(PROFILE_INPUT, 'leading-relaxed')} placeholder="Mô tả ngắn về bạn, thế mạnh công nghệ và định hướng..." />
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-app pt-4">
          {savedOk && <span className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-emerald-600"><CheckCircle2 size={14} /> Đã lưu!</span>}
          <button type="submit" disabled={isSaving} className={PROFILE_SAVE_BTN}>
            {isSaving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
            <span>Lưu thay đổi hồ sơ</span>
          </button>
        </div>
      </div>

      {/* Preview Card đồng bộ SkillBridge */}
      <aside className={PROFILE_PREVIEW_CARD}>
        <div className="relative h-24 w-full overflow-hidden bg-gradient-to-r from-[#AB1F24] via-[#981b20] to-[#6E1216]">
          <span className="absolute right-3 top-2.5 rounded-md bg-black/35 px-2.5 py-0.5 text-[10px] font-semibold text-white">
            Sinh viên DNTU
          </span>
        </div>
        <div className="group relative mx-auto -mt-12 h-20 w-20">
          {previewAvatar ? (
            <img src={previewAvatar} alt={fullName || 'Ảnh sinh viên'} className="h-20 w-20 rounded-2xl border-4 border-white bg-white object-cover shadow-md" />
          ) : (
            <div className="flex h-20 w-20 items-center justify-center rounded-2xl border-4 border-white bg-gradient-to-tr from-[#AB1F24] via-[#981b20] to-[#7f1317] text-2xl font-black text-white shadow-md">
              {getNameInitials(fullName, 'SV')}
            </div>
          )}
          <span className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500 text-white ring-2 ring-white">
            <CheckCircle2 size={12} />
          </span>
        </div>
        <div className="px-4">
          <h3 className="text-[15px] font-bold leading-snug text-1">{fullName || 'Họ và tên'}</h3>
          <p className="mt-1 text-[12px] font-semibold text-dntu-600 dark:text-dntu-300">{selectedMajorName}</p>
          <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5">
            <span className="rounded-md border border-app bg-app px-2 py-0.5 font-mono text-[11px] font-semibold text-1">
              MSSV: {mssv || 'Chưa có'}
            </span>
          </div>
        </div>
        <div className="mx-4 space-y-2 rounded-xl border border-app bg-app/50 p-3.5 text-left text-[12px]">
          <div className="flex items-center justify-between gap-2">
            <span className="text-2">CV đính kèm:</span>
            <strong className={cx('font-semibold', cvUrl ? 'text-emerald-700 dark:text-emerald-300' : 'text-3')}>
              {cvUrl ? 'Đã đính kèm ✓' : 'Chưa có'}
            </strong>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-2">Kỹ năng khai báo:</span>
            <strong className="font-semibold tabular-nums text-1">{skills.length} Kỹ năng</strong>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-2">Điện thoại:</span>
            <strong className="font-semibold text-1">{phone || '—'}</strong>
          </div>
        </div>
        <div className="mx-4 space-y-1.5 rounded-xl border border-app bg-app/30 p-3 text-left text-[12px] text-2">
          <p className="line-clamp-3 break-words italic leading-relaxed">
            &ldquo;{bio || 'Chưa cập nhật tiểu sử bản thân.'}&rdquo;
          </p>
          {me?.email && (
            <div className="flex min-w-0 items-center gap-1.5 pt-1 text-3">
              <Mail size={12} className="shrink-0" />
              <span className="truncate">{me.email}</span>
            </div>
          )}
        </div>
        <div className="space-y-2 px-4">
          <a
            href={`${SKILLBRIDGE_WEB_URL}/student/portfolio`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-dntu-600/25 bg-dntu-50 px-3 py-2 text-[12px] font-semibold text-dntu-700 transition hover:bg-dntu-100 dark:bg-dntu-500/10 dark:text-dntu-200"
          >
            <span>Xem Hồ sơ năng lực (Passport)</span>
            <ArrowRight size={12} />
          </a>
        </div>
      </aside>
    </form>
  )
}

// ==================== SKILLBRIDGE COMPANY PROFILE ====================
function SkillBridgeCompanyProfileForm() {
  const { me, loadMe } = useAuth()
  const qc = useQueryClient()
  const logoRef = useRef<HTMLInputElement>(null)
  const bannerRef = useRef<HTMLInputElement>(null)
  const [name, setName] = useState('')
  const [taxCode, setTaxCode] = useState('')
  const [industryId, setIndustryId] = useState('')
  const [tagline, setTagline] = useState('')
  const [companyType, setCompanyType] = useState('')
  const [foundedYear, setFoundedYear] = useState('')
  const [website, setWebsite] = useState('')
  const [contactEmail, setContactEmail] = useState('')
  const [contactPhone, setContactPhone] = useState('')
  const [address, setAddress] = useState('')
  const [logoUrl, setLogoUrl] = useState('')
  const [bannerUrl, setBannerUrl] = useState('')
  const [description, setDescription] = useState('')
  const [verificationStatus, setVerificationStatus] = useState('PENDING')
  const [isSaving, setIsSaving] = useState(false)
  const [savedOk, setSavedOk] = useState(false)

  const { data: industries = [] } = useQuery<SbIndustry[]>({
    queryKey: ['sb-catalog-industries'],
    queryFn: () => sbProfileApi.industries(),
  })
  const { data: profile, isLoading } = useQuery({
    queryKey: ['sb-company-profile'],
    queryFn: () => sbProfileApi.getCompanyProfile(),
  })

  useEffect(() => {
    if (!profile) return
    setName(profile.name ?? '')
    setTaxCode(profile.taxCode ?? '')
    setIndustryId(profile.industryId ?? '')
    setTagline(profile.tagline ?? '')
    setCompanyType(profile.companyType ?? '')
    setFoundedYear(profile.foundedYear ? String(profile.foundedYear) : '')
    setWebsite(profile.website ?? '')
    setContactEmail(profile.contactEmail ?? me?.email ?? '')
    setContactPhone(profile.contactPhone ?? '')
    setAddress(profile.address ?? '')
    setLogoUrl(profile.logoUrl ?? '')
    setBannerUrl(profile.bannerUrl ?? '')
    setDescription(profile.description ?? '')
    setVerificationStatus(profile.verificationStatus ?? 'PENDING')
  }, [profile, me?.email])

  const uploadTo = async (file: File | undefined, onDone: (u: string) => void) => {
    if (!file) return
    try {
      const url = await sbProfileApi.uploadFile(file)
      if (url) {
        onDone(url)
        toast.ok('Đã tải ảnh lên! Nhớ bấm Lưu thông tin doanh nghiệp.')
      }
    } catch (err: any) {
      toast.err(err?.message || 'Tải ảnh thất bại.')
    }
  }

  const handleSave = async (e: FormEvent) => {
    e.preventDefault()
    setIsSaving(true)
    try {
      const yr = foundedYear.trim() ? Number.parseInt(foundedYear.trim(), 10) : null
      await sbProfileApi.updateCompanyProfile({
        name: name.trim(),
        taxCode: taxCode.trim() || null,
        industryId: industryId || null,
        tagline: tagline.trim() || null,
        companyType: companyType.trim() || null,
        foundedYear: yr && !Number.isNaN(yr) ? yr : null,
        website: normalizeUrl(website),
        contactEmail: contactEmail.trim() || null,
        contactPhone: contactPhone.trim() || null,
        address: address.trim() || null,
        description: description.trim() || null,
        logoUrl: stripSbProxyPrefix(logoUrl),
        bannerUrl: stripSbProxyPrefix(bannerUrl),
      })
      await Promise.all([qc.invalidateQueries({ queryKey: ['sb-company-profile'] }), loadMe()])
      setSavedOk(true)
      toast.ok('Đã lưu & đồng bộ hồ sơ doanh nghiệp với SkillBridge!')
      window.setTimeout(() => setSavedOk(false), 3000)
    } catch (err: any) {
      toast.err(err?.message || 'Lưu thông tin thất bại.')
    } finally {
      setIsSaving(false)
    }
  }

  const previewLogo = resolveSbAssetUrl(logoUrl)
  const previewBanner = resolveSbAssetUrl(bannerUrl)
  const domainLabel = industries.find(i => i.id === industryId)?.name || profile?.industryName || ''

  if (isLoading) {
    return (
      <div className="flex items-center justify-center rounded-xl border border-app bg-surface py-16 text-sm text-3">
        <Loader2 size={18} className="mr-2 animate-spin" /> Đang tải hồ sơ doanh nghiệp…
      </div>
    )
  }

  return (
    <form onSubmit={handleSave} className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_350px]">
      <input ref={logoRef} type="file" accept="image/*" className="hidden" onChange={e => { void uploadTo(e.target.files?.[0], setLogoUrl); e.target.value = '' }} />
      <input ref={bannerRef} type="file" accept="image/*" className="hidden" onChange={e => { void uploadTo(e.target.files?.[0], setBannerUrl); e.target.value = '' }} />

      <div className={PROFILE_CARD}>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-app pb-3.5">
          <h2 className="flex items-center gap-2 text-[15px] font-semibold text-1">
            <Building2 size={18} className="text-dntu-600" />
            <span>Thông tin Pháp nhân Doanh nghiệp</span>
          </h2>
          <span className="inline-flex items-center gap-1 rounded-full border border-dntu-600/20 bg-dntu-50 px-3 py-1 text-[11px] font-semibold text-dntu-700 dark:bg-dntu-500/10 dark:text-dntu-200">
            <CheckCircle2 size={12} /> {verificationStatus === 'VERIFIED' ? 'Đã xác thực DNTU' : 'Chờ duyệt'}
          </span>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className={PROFILE_LABEL}>Tên đầy đủ Doanh nghiệp</label>
            <input type="text" required value={name} onChange={e => setName(e.target.value)} className={cx(PROFILE_INPUT, 'font-semibold')} />
          </div>
          <div>
            <label className={PROFILE_LABEL}>Mã số thuế (MST)</label>
            <input type="text" value={taxCode} onChange={e => setTaxCode(e.target.value)} className={cx(PROFILE_INPUT, 'font-mono')} />
          </div>
        </div>

        <div>
          <label className={PROFILE_LABEL}>Khẩu hiệu / Sứ mệnh (Tagline)</label>
          <input type="text" value={tagline} onChange={e => setTagline(e.target.value)} className={PROFILE_INPUT} />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-[12.5px] font-semibold text-1">Logo doanh nghiệp</label>
              <button type="button" onClick={() => logoRef.current?.click()} className="inline-flex items-center gap-1 text-[12px] font-semibold text-dntu-600 hover:underline">
                <Upload size={12} /> Chọn ảnh
              </button>
            </div>
            <input type="text" value={logoUrl} onChange={e => setLogoUrl(e.target.value)} className={PROFILE_INPUT} placeholder="URL logo..." />
          </div>
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-[12.5px] font-semibold text-1">Ảnh bìa cơ sở (Banner)</label>
              <button type="button" onClick={() => bannerRef.current?.click()} className="inline-flex items-center gap-1 text-[12px] font-semibold text-dntu-600 hover:underline">
                <Upload size={12} /> Chọn ảnh
              </button>
            </div>
            <input type="text" value={bannerUrl} onChange={e => setBannerUrl(e.target.value)} className={PROFILE_INPUT} placeholder="URL ảnh bìa..." />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className={PROFILE_LABEL}>Lĩnh vực ngành nghề</label>
            <select value={industryId} onChange={e => setIndustryId(e.target.value)} className={PROFILE_INPUT}>
              <option value="">-- Chọn lĩnh vực --</option>
              {industries.map(ind => <option key={ind.id} value={ind.id}>{ind.name}</option>)}
            </select>
          </div>
          <div>
            <label className={PROFILE_LABEL}>Loại hình pháp nhân</label>
            <input type="text" value={companyType} onChange={e => setCompanyType(e.target.value)} className={PROFILE_INPUT} />
          </div>
          <div>
            <label className={PROFILE_LABEL}>Năm thành lập</label>
            <input type="text" value={foundedYear} onChange={e => setFoundedYear(e.target.value)} className={cx(PROFILE_INPUT, 'tabular-nums')} />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className={PROFILE_LABEL}>Email liên hệ hợp tác</label>
            <input type="email" value={contactEmail} onChange={e => setContactEmail(e.target.value)} className={PROFILE_INPUT} />
          </div>
          <div>
            <label className={PROFILE_LABEL}>Số điện thoại / Hotline</label>
            <input type="tel" value={contactPhone} onChange={e => setContactPhone(e.target.value)} className={PROFILE_INPUT} />
          </div>
        </div>

        <div>
          <label className={PROFILE_LABEL}>Địa chỉ trụ sở</label>
          <input type="text" value={address} onChange={e => setAddress(e.target.value)} className={PROFILE_INPUT} />
        </div>

        <div>
          <label className={PROFILE_LABEL}>Website chính thức</label>
          <input type="text" value={website} onChange={e => setWebsite(e.target.value)} className={PROFILE_INPUT} placeholder="https://..." />
        </div>

        <div>
          <label className={PROFILE_LABEL}>Giới thiệu doanh nghiệp</label>
          <textarea rows={3} value={description} onChange={e => setDescription(e.target.value)} className={cx(PROFILE_INPUT, 'leading-relaxed')} />
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-app pt-4">
          {savedOk && <span className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-emerald-600"><CheckCircle2 size={14} /> Đã lưu!</span>}
          <button type="submit" disabled={isSaving} className={PROFILE_SAVE_BTN}>
            {isSaving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
            <span>Lưu thông tin doanh nghiệp</span>
          </button>
        </div>
      </div>

      <aside className={PROFILE_PREVIEW_CARD}>
        <div onClick={() => bannerRef.current?.click()} className="group/banner relative h-28 w-full cursor-pointer overflow-hidden bg-gradient-to-r from-[#AB1F24] via-[#981b20] to-[#6E1216]">
          {previewBanner && <img src={previewBanner} alt="Banner" className="h-full w-full object-cover transition group-hover/banner:scale-105" />}
          <div className="absolute inset-0 flex items-center justify-center gap-1.5 bg-black/30 text-[12px] font-semibold text-white opacity-0 transition group-hover/banner:opacity-100">
            <Camera size={15} /> Đổi ảnh bìa
          </div>
        </div>
        <div onClick={() => logoRef.current?.click()} className="group/logo relative mx-auto -mt-10 flex h-20 w-20 cursor-pointer items-center justify-center overflow-hidden rounded-xl border-2 border-white bg-white p-1.5 shadow-sm">
          {previewLogo ? (
            <img src={previewLogo} alt={name} className="h-full w-full object-contain" />
          ) : (
            <span className="text-lg font-bold text-[#AB1F24]">{getNameInitials(name, 'DN')}</span>
          )}
          <div className="absolute inset-0 flex items-center justify-center bg-black/40 text-white opacity-0 transition group-hover/logo:opacity-100">
            <Camera size={16} />
          </div>
        </div>
        <div className="px-4">
          <h3 className="break-words text-[15px] font-semibold text-1">{name || 'Doanh nghiệp'}</h3>
          {tagline && <p className="mt-1 text-[12px] text-2">{tagline}</p>}
          {domainLabel && <p className="mt-1 text-[12px] font-semibold text-dntu-600">{domainLabel}</p>}
          <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5">
            {taxCode && <span className="rounded-md border border-app bg-app px-2 py-0.5 text-[11px] font-semibold text-1 tabular-nums">MST: {taxCode}</span>}
            {foundedYear && <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">Thành lập {foundedYear}</span>}
          </div>
        </div>
        <div className="mx-4 space-y-1.5 rounded-xl border border-app bg-app/30 p-3 text-left text-[12px] text-2">
          <p className="line-clamp-3 leading-relaxed">&ldquo;{description || 'Chưa cập nhật giới thiệu doanh nghiệp.'}&rdquo;</p>
          <div className="flex items-start gap-1.5 pt-1 text-3">
            <MapPin size={12} className="mt-0.5 shrink-0" />
            <span>{address || 'Chưa cập nhật địa chỉ'}</span>
          </div>
        </div>
        {website && (
          <div className="px-4">
            <a href={normalizeUrl(website) ?? '#'} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-app bg-surface px-3 py-2 text-[12px] font-semibold text-1 hover:bg-app">
              <Globe size={13} className="text-dntu-600" />
              <span>Truy cập Website</span>
              <ExternalLink size={11} className="text-3" />
            </a>
          </div>
        )}
      </aside>
    </form>
  )
}

// ==================== SKILLBRIDGE LECTURER PROFILE ====================
function SkillBridgeLecturerProfileForm() {
  const { me, loadMe } = useAuth()
  const qc = useQueryClient()
  const [academicTitle, setAcademicTitle] = useState('ThS.')
  const [displayName, setDisplayName] = useState(me?.displayName ?? '')
  const [lecturerCode, setLecturerCode] = useState(me?.lecturerCode ?? '')
  const [department, setDepartment] = useState('')
  const [phone, setPhone] = useState('')
  const [officeLocation, setOfficeLocation] = useState('')
  const [websiteUrl, setWebsiteUrl] = useState('')
  const [bio, setBio] = useState('')
  const [avatarUrl, setAvatarUrl] = useState(me?.avatarUrl ?? '')
  const [isSaving, setIsSaving] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
  const [savedOk, setSavedOk] = useState(false)

  const { data: profile, isLoading } = useQuery({
    queryKey: ['sb-lecturer-profile'],
    queryFn: () => sbProfileApi.getLecturerProfile(),
  })

  useEffect(() => {
    if (!profile) return
    setAcademicTitle(profile.academicTitle ?? 'ThS.')
    setLecturerCode(profile.lecturerCode ?? me?.lecturerCode ?? '')
    setDepartment(profile.department ?? '')
    setPhone(profile.phoneNumber ?? '')
    setOfficeLocation(profile.officeLocation ?? '')
    setWebsiteUrl(profile.websiteUrl ?? '')
    setBio(profile.bio ?? '')
    setAvatarUrl(profile.avatarUrl ?? '')
  }, [profile, me?.lecturerCode])

  const handleUploadAvatar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setIsUploading(true)
    try {
      const url = await sbProfileApi.uploadFile(file)
      if (url) {
        setAvatarUrl(url)
        toast.ok('Đã tải ảnh đại diện! Nhớ bấm Lưu hồ sơ giảng viên.')
      }
    } catch (err: any) {
      toast.err(err?.message || 'Tải ảnh thất bại.')
    } finally {
      setIsUploading(false)
    }
  }

  const handleSave = async (e: FormEvent) => {
    e.preventDefault()
    setIsSaving(true)
    try {
      await sbProfileApi.updateLecturerProfile({
        displayName: displayName.trim() || null,
        academicTitle: academicTitle.trim() || null,
        lecturerCode: lecturerCode.trim() || null,
        department: department.trim() || null,
        phoneNumber: phone.trim() || null,
        officeLocation: officeLocation.trim() || null,
        websiteUrl: normalizeUrl(websiteUrl),
        bio: bio.trim() || null,
        avatarUrl: stripSbProxyPrefix(avatarUrl),
        isProfilePublic: true,
        showContactInfo: true,
      })
      await Promise.all([qc.invalidateQueries({ queryKey: ['sb-lecturer-profile'] }), loadMe()])
      setSavedOk(true)
      toast.ok('Đã lưu & đồng bộ hồ sơ giảng viên với SkillBridge!')
      window.setTimeout(() => setSavedOk(false), 3000)
    } catch (err: any) {
      toast.err(err?.message || 'Lưu hồ sơ thất bại.')
    } finally {
      setIsSaving(false)
    }
  }

  const previewAvatar = resolveSbAssetUrl(avatarUrl)

  if (isLoading) {
    return (
      <div className="flex items-center justify-center rounded-xl border border-app bg-surface py-16 text-sm text-3">
        <Loader2 size={18} className="mr-2 animate-spin" /> Đang tải hồ sơ giảng viên…
      </div>
    )
  }

  return (
    <form onSubmit={handleSave} className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_350px]">
      <div className={PROFILE_CARD}>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-app pb-3.5">
          <h2 className="flex items-center gap-2 text-[15px] font-semibold text-1">
            <GraduationCap size={18} className="text-dntu-600" />
            <span>Thông tin Học hàm, Học vị &amp; Giảng viên</span>
          </h2>
          <span className="inline-flex items-center gap-1 rounded-full border border-dntu-600/20 bg-dntu-50 px-3 py-1 text-[11px] font-semibold text-dntu-700 dark:bg-dntu-500/10 dark:text-dntu-200">
            Cổng Giảng viên DNTU
          </span>
        </div>

        <div className="flex flex-col items-center gap-4 rounded-xl border border-app bg-app/40 p-4 sm:flex-row sm:items-start">
          <div className="group relative shrink-0">
            {previewAvatar ? (
              <img src={previewAvatar} alt="Ảnh đại diện" className="h-20 w-20 rounded-2xl object-cover shadow-xs ring-2 ring-rose-200" />
            ) : (
              <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-gradient-to-tr from-[#AB1F24] via-[#981b20] to-[#7f1317] text-xl font-black text-white shadow-xs ring-2 ring-rose-100">
                {getNameInitials(displayName, 'GV')}
              </div>
            )}
            <label className="absolute inset-0 flex cursor-pointer flex-col items-center justify-center rounded-2xl bg-black/40 text-[10px] font-bold text-white opacity-0 transition group-hover:opacity-100">
              {isUploading ? <Loader2 size={16} className="animate-spin" /> : <><Camera size={16} /><span>Đổi ảnh</span></>}
              <input type="file" accept="image/*" className="sr-only" onChange={handleUploadAvatar} disabled={isUploading} />
            </label>
          </div>
          <div className="flex-1 space-y-1.5 text-center sm:text-left">
            <h3 className="text-[13px] font-semibold text-1">Ảnh đại diện giảng viên</h3>
            <p className="text-xs leading-relaxed text-2">Đồng bộ trực tiếp với cổng cố vấn đề tài trên SkillBridge.</p>
            <div className="flex flex-wrap justify-center gap-2 pt-1 sm:justify-start">
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-app bg-surface px-3 py-1.5 text-xs font-semibold hover:bg-app">
                <Camera size={12} className="text-dntu-600" />
                <span>{avatarUrl ? 'Thay đổi ảnh' : 'Tải ảnh đại diện'}</span>
                <input type="file" accept="image/*" className="sr-only" onChange={handleUploadAvatar} disabled={isUploading} />
              </label>
              {avatarUrl && (
                <button type="button" onClick={() => setAvatarUrl('')} className="rounded-xl px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50">
                  Gỡ ảnh
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className={PROFILE_LABEL}>Học hàm / Học vị</label>
            <select value={academicTitle} onChange={e => setAcademicTitle(e.target.value)} className={PROFILE_INPUT}>
              <option value="ThS.">Thạc sĩ (ThS.)</option>
              <option value="TS.">Tiến sĩ (TS.)</option>
              <option value="PGS.TS.">Phó Giáo sư (PGS.TS.)</option>
              <option value="KS.">Kỹ sư (KS.)</option>
              <option value="CN.">Cử nhân (CN.)</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className={PROFILE_LABEL}>Họ và tên Giảng viên</label>
            <input type="text" required value={displayName} onChange={e => setDisplayName(e.target.value)} className={cx(PROFILE_INPUT, 'font-semibold')} />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className={PROFILE_LABEL}>Mã Cán bộ Giảng viên (CBGV)</label>
            <input type="text" value={lecturerCode} onChange={e => setLecturerCode(e.target.value)} className={cx(PROFILE_INPUT, 'font-mono')} />
          </div>
          <div>
            <label className={PROFILE_LABEL}>Bộ môn công tác</label>
            <input type="text" value={department} onChange={e => setDepartment(e.target.value)} className={PROFILE_INPUT} />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className={PROFILE_LABEL}>Email công vụ DNTU</label>
            <input type="email" value={me?.email ?? ''} readOnly className={PROFILE_READONLY} />
          </div>
          <div>
            <label className={PROFILE_LABEL}>Số điện thoại liên hệ</label>
            <input type="tel" value={phone} onChange={e => setPhone(e.target.value)} className={PROFILE_INPUT} />
          </div>
        </div>

        <div>
          <label className={PROFILE_LABEL}>Văn phòng làm việc / Phòng Lab</label>
          <input type="text" value={officeLocation} onChange={e => setOfficeLocation(e.target.value)} className={PROFILE_INPUT} />
        </div>

        <div>
          <label className={PROFILE_LABEL}>Tiểu sử &amp; Giới thiệu học thuật</label>
          <textarea rows={3} value={bio} onChange={e => setBio(e.target.value)} className={cx(PROFILE_INPUT, 'leading-relaxed')} />
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-app pt-4">
          {savedOk && <span className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-emerald-600"><CheckCircle2 size={14} /> Đã lưu!</span>}
          <button type="submit" disabled={isSaving} className={PROFILE_SAVE_BTN}>
            {isSaving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
            <span>Lưu hồ sơ giảng viên</span>
          </button>
        </div>
      </div>

      <aside className={PROFILE_PREVIEW_CARD}>
        <div className="relative h-24 w-full bg-gradient-to-r from-[#AB1F24] via-[#981b20] to-[#6E1216]">
          <span className="absolute right-3 top-2.5 rounded-md bg-black/35 px-2.5 py-0.5 text-[10px] font-semibold text-white">Cố vấn DNTU</span>
        </div>
        <div className="relative mx-auto -mt-12 h-20 w-20">
          {previewAvatar ? (
            <img src={previewAvatar} alt={displayName} className="h-20 w-20 rounded-2xl border-4 border-white bg-white object-cover shadow-md" />
          ) : (
            <div className="flex h-20 w-20 items-center justify-center rounded-2xl border-4 border-white bg-gradient-to-tr from-[#AB1F24] via-[#981b20] to-[#7f1317] text-2xl font-black text-white shadow-md">
              {getNameInitials(displayName, 'GV')}
            </div>
          )}
          <span className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500 text-white ring-2 ring-white">
            <CheckCircle2 size={12} />
          </span>
        </div>
        <div className="px-4">
          <h3 className="text-[15px] font-bold text-1">{academicTitle ? `${academicTitle} ` : ''}{displayName || 'Họ và tên'}</h3>
          <p className="mt-1 text-[12px] font-semibold text-dntu-600">{department || 'Bộ môn công tác'}</p>
          <div className="mt-2">
            <span className="rounded-md border border-app bg-app px-2 py-0.5 font-mono text-[11px] font-semibold text-1">Mã CBGV: {lecturerCode || '—'}</span>
          </div>
        </div>
        <div className="mx-4 space-y-2 rounded-xl border border-app bg-app/50 p-3.5 text-left text-[12px]">
          <div className="flex items-center justify-between gap-2">
            <span className="text-2">Văn phòng / Lab:</span>
            <strong className="truncate font-semibold text-1">{officeLocation || 'Chưa cập nhật'}</strong>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-2">Điện thoại:</span>
            <strong className="font-semibold tabular-nums text-1">{phone || '—'}</strong>
          </div>
        </div>
        <div className="mx-4 space-y-1.5 rounded-xl border border-app bg-app/30 p-3 text-left text-[12px] text-2">
          <p className="line-clamp-3 italic leading-relaxed">&ldquo;{bio || 'Chưa có thông tin giới thiệu học thuật.'}&rdquo;</p>
          {me?.email && (
            <div className="flex items-center gap-1.5 pt-1 text-3">
              <Mail size={12} className="shrink-0" />
              <span className="truncate">{me.email}</span>
            </div>
          )}
        </div>
        <div className="px-4">
          <a
            href={`${SKILLBRIDGE_WEB_URL}/lecturer/projects`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-dntu-600/25 bg-dntu-50 px-3 py-2 text-[12px] font-semibold text-dntu-700 transition hover:bg-dntu-100"
          >
            <span>Xem đề tài đang hướng dẫn</span>
            <ArrowRight size={12} />
          </a>
        </div>
      </aside>
    </form>
  )
}

// ---------- Standalone mode fallback (khi không bật SkillBridge) ----------
function StandaloneProfileTab() {
  const { me, loadMe } = useAuth()
  const [displayName, setDisplayName] = useState(me?.displayName ?? '')

  const saveProfile = useMutation({
    mutationFn: () => authApi.updateProfile(displayName),
    onSuccess: async () => {
      toast.ok('Đã lưu hồ sơ.')
      await loadMe()
    },
    onError: (e: any) => toast.err(e.message),
  })

  if (!me) return null
  return (
    <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
      <section className={PROFILE_CARD}>
        <h2 className="border-b border-app pb-3 text-[15px] font-semibold text-1">Thông tin cá nhân</h2>
        <form onSubmit={e => { e.preventDefault(); saveProfile.mutate() }} className="space-y-4">
          <label className="block">
            <span className={PROFILE_LABEL}>Tên hiển thị</span>
            <input className={PROFILE_INPUT} value={displayName} onChange={e => setDisplayName(e.target.value)} required minLength={2} />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <span className={PROFILE_LABEL}>Email</span>
              <input className={PROFILE_READONLY} value={me.email} readOnly />
            </div>
            {(me.studentCode || me.lecturerCode) && (
              <div>
                <span className={PROFILE_LABEL}>{me.studentCode ? 'Mã sinh viên' : 'Mã giảng viên'}</span>
                <input className={cx(PROFILE_READONLY, 'font-mono')} value={me.studentCode ?? me.lecturerCode ?? ''} readOnly />
              </div>
            )}
          </div>
          <div className="flex justify-end border-t border-app pt-4">
            <button className={PROFILE_SAVE_BTN} disabled={saveProfile.isPending || displayName.trim() === me.displayName || !displayName.trim()}>
              <Save size={14} /> {saveProfile.isPending ? 'Đang lưu…' : 'Lưu thay đổi'}
            </button>
          </div>
        </form>
      </section>
      <aside className={PROFILE_PREVIEW_CARD}>
        <div className="h-20 w-full bg-gradient-to-r from-[#AB1F24] via-[#981b20] to-[#6E1216]" />
        <div className="mx-auto -mt-10 flex justify-center">
          <Avatar name={displayName || me.displayName} src={me.avatarUrl} size={72} />
        </div>
        <div className="px-4">
          <h3 className="text-[15px] font-bold text-1">{displayName || me.displayName}</h3>
          <p className="mt-1 text-xs text-3">{me.email}</p>
        </div>
      </aside>
    </div>
  )
}

// ---------- bảo mật: mật khẩu + phiên đăng nhập ----------
function SecurityTab() {
  const [passwords, setPasswords] = useState({ current: '', next: '' })

  const changePw = useMutation({
    mutationFn: () => authApi.changePassword(passwords.current, passwords.next),
    onSuccess: () => { toast.ok('Đã đổi mật khẩu.'); setPasswords({ current: '', next: '' }) },
    onError: (e: any) => toast.err(e.message),
  })

  return (
    <div className="space-y-5">
      <section className={PROFILE_CARD}>
        <h2 className="border-b border-app pb-3 text-[15px] font-semibold text-1">Đổi mật khẩu</h2>
        <form onSubmit={e => { e.preventDefault(); changePw.mutate() }} className="space-y-3">
          <input className={PROFILE_INPUT} type="password" value={passwords.current} onChange={e => setPasswords(p => ({ ...p, current: e.target.value }))} placeholder="Mật khẩu hiện tại" required />
          <input className={PROFILE_INPUT} type="password" value={passwords.next} onChange={e => setPasswords(p => ({ ...p, next: e.target.value }))} placeholder="Mật khẩu mới (tối thiểu 8 ký tự)" required minLength={8} />
          <button className={PROFILE_SAVE_BTN} disabled={changePw.isPending}>{changePw.isPending ? 'Đang đổi…' : 'Đổi mật khẩu'}</button>
        </form>
      </section>

      <SessionsPanel />
    </div>
  )
}

function deviceMeta(ua?: string | null): { browser: string; os: string; icon: 'desktop' | 'mobile' | 'terminal' } {
  const s = ua ?? ''
  const browser = /Edg(e|A|iOS)\//.test(s) ? 'Edge'
    : /OPR\//.test(s) ? 'Opera'
    : /SamsungBrowser/.test(s) ? 'Samsung Internet'
    : /Chrome\//.test(s) ? 'Chrome'
    : /Firefox\//.test(s) ? 'Firefox'
    : /Safari\//.test(s) ? 'Safari'
    : /curl\//i.test(s) ? 'curl'
    : /postman/i.test(s) ? 'Postman'
    : s ? 'Trình duyệt khác' : 'Thiết bị không rõ'
  const os = /Windows/.test(s) ? 'Windows'
    : /Android/.test(s) ? 'Android'
    : /iPhone|iPad|iPod/.test(s) ? 'iOS'
    : /Mac OS X/.test(s) ? 'macOS'
    : /Linux/.test(s) ? 'Linux' : ''
  const icon = /Mobi|Android|iPhone|iPad/.test(s) ? 'mobile' : /curl|postman|python|node|java/i.test(s) ? 'terminal' : 'desktop'
  return { browser, os, icon }
}

function DeviceIcon({ kind }: { kind: 'desktop' | 'mobile' | 'terminal' }) {
  return (
    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-app bg-app/60 text-2">
      {kind === 'mobile' ? <Smartphone size={16} /> : kind === 'terminal' ? <Terminal size={16} /> : <Monitor size={16} />}
    </span>
  )
}

function SessionsPanel() {
  const qc = useQueryClient()
  const [status, setStatus] = useState<SessionStatus>('active')
  const [q, setQ] = useState('')
  const [term, setTerm] = useState('')
  const [page, setPage] = useState(1)
  const [confirmOthers, setConfirmOthers] = useState(false)
  const SIZE = 20

  useEffect(() => {
    const t = setTimeout(() => { setTerm(q.trim()); setPage(1) }, 300)
    return () => clearTimeout(t)
  }, [q])
  useEffect(() => { setPage(1) }, [status])

  const { data, isLoading, isError, isFetching, refetch } = useQuery({
    queryKey: ['sessions', status, term, page],
    queryFn: () => authApi.sessions({ status, q: term || undefined, page, pageSize: SIZE }),
    placeholderData: prev => prev,
  })

  const revoke = useMutation({
    mutationFn: (id: string) => authApi.revokeSession(id),
    onSuccess: () => { toast.ok('Đã đăng xuất phiên này.'); void qc.invalidateQueries({ queryKey: ['sessions'] }) },
    onError: (e: any) => toast.err(e.message ?? 'Không đăng xuất được phiên này.'),
  })

  const logoutOthers = useMutation({
    mutationFn: () => authApi.logoutOthers(),
    onSuccess: () => { toast.ok('Đã đăng xuất mọi thiết bị khác.'); void qc.invalidateQueries({ queryKey: ['sessions'] }) },
    onError: (e: any) => toast.err(e.message ?? 'Không thực hiện được.'),
  })

  const items = data?.items ?? []
  const total = data?.total ?? 0
  const from = data && total > 0 ? (data.page - 1) * data.pageSize + 1 : 0
  const to = data ? Math.min(data.page * data.pageSize, total) : 0
  const lastPage = Math.max(Math.ceil(total / SIZE), 1)
  const statusChips: [SessionStatus, string][] = [['active', 'Đang hoạt động'], ['ended', 'Đã kết thúc'], ['all', 'Tất cả']]

  return (
    <section className={PROFILE_CARD}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[15px] font-semibold text-1">Phiên đăng nhập</h2>
          <p className="mt-0.5 text-xs text-3">Các thiết bị đang đăng nhập bằng tài khoản của bạn.</p>
        </div>
        <button className="btn btn-outline btn-sm" onClick={() => setConfirmOthers(true)}>
          <LogOut size={14} /> Đăng xuất thiết bị khác
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Search size={15} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-3" />
          <input className="input pl-8 pr-8" value={q} onChange={e => setQ(e.target.value)} placeholder="Tìm theo thiết bị hoặc địa chỉ IP…" aria-label="Tìm phiên đăng nhập" />
          {q && <button onClick={() => setQ('')} aria-label="Xóa tìm kiếm" className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-3 hover:text-2"><X size={14} /></button>}
        </div>
        <div className="flex gap-0.5 rounded-lg border border-app bg-app p-0.5" role="tablist">
          {statusChips.map(([key, label]) => (
            <button key={key} onClick={() => setStatus(key)} role="tab" aria-selected={status === key}
              className={cx('rounded-md px-2.5 py-1 text-[12.5px] font-medium transition-colors', status === key ? 'bg-surface text-1 shadow-sm' : 'text-3 hover:text-2')}>
              {label}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-2">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-12 animate-pulse rounded-lg bg-ink-100 dark:bg-ink-800" />)}</div>
      ) : isError ? (
        <EmptyState artwork="error" title="Không tải được phiên đăng nhập" hint="Thử tải lại danh sách." action={<button className="btn btn-outline btn-sm" onClick={() => refetch()}>Thử lại</button>} />
      ) : items.length === 0 ? (
        <EmptyState artwork="empty" title="Chưa có phiên đăng nhập nào" hint="Khi bạn đăng nhập trên thiết bị khác, danh sách sẽ hiện ở đây." />
      ) : (
        <ul className="divide-y divide-(--tw-border)">
          {items.map(s => <SessionRow key={s.id} s={s} busy={revoke.isPending && revoke.variables === s.id} onRevoke={() => revoke.mutate(s.id)} />)}
        </ul>
      )}

      {total > 0 && !isLoading && !isError && (
        <div className="flex items-center justify-between border-t border-app pt-3 text-[12.5px] text-3">
          <span>Hiển thị {from}–{to} của {total} phiên{isFetching ? ' …' : ''}</span>
          <div className="flex items-center gap-1">
            <button className="btn btn-ghost btn-sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)} aria-label="Trang trước"><ChevronLeft size={14} /></button>
            <span className="tabular-nums">{page}/{lastPage}</span>
            <button className="btn btn-ghost btn-sm" disabled={page >= lastPage} onClick={() => setPage(p => p + 1)} aria-label="Trang sau"><ChevronRight size={14} /></button>
          </div>
        </div>
      )}

      <Confirm open={confirmOthers} onClose={() => setConfirmOthers(false)}
        title="Đăng xuất mọi thiết bị khác?"
        message="Mọi phiên đăng nhập trên thiết bị khác sẽ bị kết thúc ngay. Phiên hiện tại vẫn giữ nguyên."
        confirmLabel="Đăng xuất thiết bị khác" danger={false}
        onConfirm={() => logoutOthers.mutateAsync()} />
    </section>
  )
}

function SessionRow({ s, busy, onRevoke }: { s: SessionInfo; busy: boolean; onRevoke: () => void }) {
  const { browser, os, icon } = deviceMeta(s.userAgent)
  const ended = s.revokedAt != null
  return (
    <li className="flex items-center gap-3 py-3">
      <DeviceIcon kind={icon} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13.5px] font-medium text-1">
          <span className="truncate">{browser}</span>
          {os && <span className="font-normal text-3">· {os}</span>}
          {s.isCurrent && <span className="chip bg-mint-100 text-mint-700 dark:bg-mint-500/15">Phiên này</span>}
          {ended && <span className="chip bg-ink-100 text-3 dark:bg-ink-800">Đã kết thúc</span>}
        </div>
        <div className="mt-0.5 truncate text-[11.5px] text-3">
          IP {s.ip || '—'} · đăng nhập {timeAgo(s.createdAt)} · hết hạn {fmtDate(s.expiresAt)}
        </div>
      </div>
      {!s.isCurrent && !ended && (
        <button className="btn btn-ghost btn-sm shrink-0 text-dntu-600 dark:text-dntu-300" disabled={busy} onClick={onRevoke}>
          {busy ? 'Đang xử lý…' : 'Đăng xuất'}
        </button>
      )}
    </li>
  )
}

// ---------- giao diện & khu vực ----------
function PreferencesSection() {
  const { me } = useAuth()
  const [theme, setTheme] = useState(me?.theme ?? 'system')
  const [language, setLanguage] = useState((me as any)?.language ?? 'vi')
  const [timezone, setTimezone] = useState((me as any)?.timezone ?? 'Asia/Ho_Chi_Minh')
  const [startOfWeek, setStartOfWeek] = useState(1)

  async function save(body: Record<string, unknown>) {
    try {
      await authApi.updatePreferences(body)
      if (body.theme) applyTheme(body.theme as string)
      toast.ok('Đã lưu tùy chọn.')
    } catch {
      toast.err('Không lưu được.')
    }
  }

  return (
    <section className={PROFILE_CARD}>
      <h2 className="border-b border-app pb-3 text-[15px] font-semibold text-1">Giao diện &amp; khu vực</h2>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <span className={PROFILE_LABEL}>Giao diện</span>
          <select className={PROFILE_INPUT} value={theme} onChange={e => { setTheme(e.target.value); void save({ theme: e.target.value }) }}>
            <option value="system">Theo hệ thống</option>
            <option value="light">Sáng</option>
            <option value="dark">Tối</option>
          </select>
        </div>
        <div>
          <span className={PROFILE_LABEL}>Ngôn ngữ</span>
          <select className={PROFILE_INPUT} value={language} onChange={e => { setLanguage(e.target.value); void save({ language: e.target.value }) }}>
            <option value="vi">Tiếng Việt</option>
            <option value="en">English</option>
          </select>
        </div>
        <div>
          <span className={PROFILE_LABEL}>Múi giờ</span>
          <select className={PROFILE_INPUT} value={timezone} onChange={e => { setTimezone(e.target.value); void save({ timezone: e.target.value }) }}>
            <option value="Asia/Ho_Chi_Minh">Việt Nam (GMT+7)</option>
            <option value="Asia/Bangkok">Bangkok (GMT+7)</option>
            <option value="Asia/Singapore">Singapore (GMT+8)</option>
            <option value="Asia/Tokyo">Tokyo (GMT+9)</option>
            <option value="UTC">UTC</option>
          </select>
        </div>
        <div>
          <span className={PROFILE_LABEL}>Tuần bắt đầu</span>
          <select className={PROFILE_INPUT} value={startOfWeek} onChange={e => { setStartOfWeek(Number(e.target.value)); void save({ startOfWeek: Number(e.target.value) }) }}>
            <option value={1}>Thứ hai</option>
            <option value={0}>Chủ nhật</option>
          </select>
        </div>
      </div>
    </section>
  )
}

type NotifPrefs = { itemAssigned: boolean; commentOnSubscribed: boolean; invites: boolean; mentions: boolean; emailNotifications: boolean }
function NotificationPrefsSection() {
  const { data, refetch } = useQuery({ queryKey: ['notif-prefs'], queryFn: () => tw.getApiV1NotificationsPreferences() })
  async function toggle(key: keyof NotifPrefs, value: boolean) {
    if (!data) return
    await tw.putApiV1NotificationsPreferences({
      itemAssigned: data.itemAssigned ?? true,
      commentOnSubscribed: data.commentOnSubscribed ?? true,
      invites: data.invites ?? true,
      mentions: data.mentions ?? true,
      emailNotifications: data.emailNotifications ?? false,
      [key]: value,
    })
    void refetch()
    toast.ok('Đã lưu.')
  }
  if (!data) return null
  const rows: [keyof NotifPrefs, string, string][] = [
    ['itemAssigned', 'Được giao việc', 'Khi ai đó giao công việc cho bạn'],
    ['commentOnSubscribed', 'Bình luận mới', 'Trên công việc bạn đang theo dõi'],
    ['mentions', 'Nhắc tên', 'Khi ai đó @mention bạn'],
    ['invites', 'Lời mời', 'Mời vào workspace hoặc project'],
    ['emailNotifications', 'Gửi qua email', 'Nhận thông báo đồng thời qua email'],
  ]
  return (
    <section className={PROFILE_CARD}>
      <h2 className="border-b border-app pb-3 text-[15px] font-semibold text-1">Cài đặt thông báo</h2>
      <div>
        {rows.map(([key, label, hint]) => (
          <label key={key} className="flex cursor-pointer items-center gap-3 border-b border-app py-3 last:border-0">
            <input type="checkbox" className="h-4 w-4 accent-dntu-600" checked={!!data[key]} onChange={e => void toggle(key, e.target.checked)} />
            <span className="flex-1">
              <span className="block text-[13px] font-medium text-1">{label}</span>
              <span className="block text-[11.5px] text-3">{hint}</span>
            </span>
          </label>
        ))}
      </div>
    </section>
  )
}

function TokensTab({ wsSlug }: { wsSlug: string }) {
  const qc = useQueryClient()
  const [tokenName, setTokenName] = useState('')
  const [newToken, setNewToken] = useState('')

  const { data: tokens, refetch, isLoading } = useQuery({
    queryKey: ['api-tokens', wsSlug],
    queryFn: () => tw.getApiV1WorkspacesSlugApiTokens(wsSlug),
    enabled: !!wsSlug,
  })

  async function createToken(e: FormEvent) {
    e.preventDefault()
    try {
      const res = await tw.postApiV1WorkspacesSlugApiTokens(wsSlug, { name: tokenName })
      setNewToken(res.token)
      setTokenName('')
      void refetch()
    } catch (err: any) {
      toast.err(err.message)
    }
  }

  return (
    <section className={PROFILE_CARD}>
      <div>
        <h2 className="flex items-center gap-2 text-[15px] font-semibold text-1"><KeyRound size={15} className="text-2" /> API token</h2>
        <p className="mt-1 text-xs text-3">Dùng cho tích hợp/script gọi API ngoài. Token chỉ hiển thị một lần khi tạo.</p>
      </div>
      {newToken && (
        <div className="rounded-xl border border-mint-500/40 bg-mint-50 p-3 dark:bg-mint-500/10">
          <div className="mb-1 text-xs font-semibold text-mint-700 dark:text-mint-500">Token mới — copy ngay, sẽ không hiện lại:</div>
          <code className="block select-all break-all font-mono text-xs text-1">{newToken}</code>
        </div>
      )}
      {!wsSlug ? (
        <EmptyState artwork="empty" title="Chưa có workspace đang mở" hint="API token gắn với từng workspace. Hãy mở một workspace rồi quay lại trang này." />
      ) : (
        <>
          <form onSubmit={createToken} className="flex gap-2">
            <input className={PROFILE_INPUT} value={tokenName} onChange={e => setTokenName(e.target.value)} placeholder="Tên token (vd: script báo cáo)" required />
            <button className="btn btn-primary btn-sm shrink-0">Tạo token</button>
          </form>
          {isLoading ? (
            <div className="space-y-2">{Array.from({ length: 2 }).map((_, i) => <div key={i} className="h-10 animate-pulse rounded bg-ink-100 dark:bg-ink-800" />)}</div>
          ) : (tokens ?? []).length === 0 ? (
            <EmptyState artwork="empty" title="Chưa có token nào" hint="Tạo token đầu tiên để kết nối script hoặc tích hợp ngoài với workspace này." />
          ) : (
            (tokens ?? []).map(t => (
              <div key={t.id} className="flex items-center gap-3 border-b border-app py-2 last:border-0">
                <div className="flex-1">
                  <div className="text-[13px] font-medium text-1">{t.name}</div>
                  <div className="font-mono text-[11px] text-3">{t.prefix}… · tạo {timeAgo(t.createdAt)}{t.lastUsedAt ? ` · dùng ${timeAgo(t.lastUsedAt)}` : ''}</div>
                </div>
                <button className="btn btn-ghost btn-sm text-dntu-600 dark:text-dntu-300" onClick={async () => { await tw.deleteApiV1WorkspacesSlugApiTokensTid(wsSlug, t.id); void refetch(); void qc.invalidateQueries({ queryKey: ['api-tokens'] }) }}>Thu hồi</button>
              </div>
            ))
          )}
        </>
      )}
    </section>
  )
}
