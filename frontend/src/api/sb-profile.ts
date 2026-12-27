import { sbInstance } from './sb-instance'
import { uploadSbMultipart } from './sb-stream'

export type SbSkillLevel = 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED' | 'EXPERT'

export interface SbFaculty { id: string; code?: string; name: string }
export interface SbMajor { id: string; code?: string; name: string; facultyId?: string }
export interface SbIndustry { id: string; code?: string; name: string }
export interface SbSkill { id: string; code?: string; name: string; category?: string }

export interface SbStudentProfile {
  id: string
  fullName?: string | null
  studentCode?: string | null
  majorId?: string | null
  majorName?: string | null
  facultyId?: string | null
  facultyName?: string | null
  academicYear?: string | null
  phoneNumber?: string | null
  bio?: string | null
  githubUrl?: string | null
  linkedinUrl?: string | null
  portfolioUrl?: string | null
  cvUrl?: string | null
  avatarUrl?: string | null
  profileCompletionPercent?: number
}

export interface SbDeclaredSkill {
  skillId: string
  skillCode?: string
  skillName?: string
  category?: string
  level: SbSkillLevel
}

export interface SbCompanyProfile {
  id: string
  name: string
  slug?: string
  taxCode?: string | null
  industryId?: string | null
  industryName?: string | null
  website?: string | null
  description?: string | null
  logoUrl?: string | null
  address?: string | null
  contactEmail?: string | null
  contactPhone?: string | null
  tagline?: string | null
  companyType?: string | null
  foundedYear?: number | null
  bannerUrl?: string | null
  verificationStatus?: string
}

export interface SbLecturerProfile {
  id: string
  lecturerCode?: string | null
  department?: string | null
  academicTitle?: string | null
  bio?: string | null
  websiteUrl?: string | null
  officeLocation?: string | null
  phoneNumber?: string | null
  avatarUrl?: string | null
  isProfilePublic?: boolean
  showContactInfo?: boolean
}

export interface SbFileUploadResponse {
  directUrl?: string
  proxyUrl?: string
  downloadUrl?: string
  fileName?: string
}

/** Resolve a SkillBridge-stored file URL so it renders cleanly inside TeamWorkspace dev/proxy origin. */
export function resolveSbAssetUrl(raw?: string | null): string {
  if (!raw) return ''
  const trimmed = raw.trim()
  if (!trimmed) return ''
  if (/^(https?:|blob:|data:|\/sb\/)/i.test(trimmed)) return trimmed
  if (trimmed.startsWith('/api/') || trimmed.startsWith('/uploads/')) return `/sb${trimmed}`
  return trimmed
}

/** Strip TeamWorkspace /sb prefix before persisting URL back to SkillBridge backend. */
export function stripSbProxyPrefix(raw?: string | null): string | null {
  if (!raw) return null
  const trimmed = raw.trim()
  if (!trimmed) return null
  return trimmed.startsWith('/sb/') ? trimmed.slice(3) : trimmed
}

function asArray<T>(val: unknown): T[] {
  if (Array.isArray(val)) return val as T[]
  if (val && typeof val === 'object' && 'items' in val && Array.isArray((val as { items: unknown }).items)) {
    return (val as { items: T[] }).items
  }
  return []
}

export const sbProfileApi = {
  // Student
  getStudentProfile: () =>
    sbInstance<SbStudentProfile>({ url: '/api/v1/students/me', method: 'GET' }),
  updateStudentProfile: (data: Partial<SbStudentProfile>) =>
    sbInstance<SbStudentProfile>({ url: '/api/v1/students/me', method: 'PUT', data }),
  getStudentSkills: () =>
    sbInstance<SbDeclaredSkill[]>({ url: '/api/v1/students/me/skills', method: 'GET' }).then(asArray<SbDeclaredSkill>),
  replaceStudentSkills: (skills: { skillId: string; level: SbSkillLevel }[]) =>
    sbInstance<SbDeclaredSkill[]>({ url: '/api/v1/students/me/skills', method: 'PUT', data: { skills } }),

  // Company
  getCompanyProfile: () =>
    sbInstance<SbCompanyProfile>({ url: '/api/v1/companies/me', method: 'GET' }),
  updateCompanyProfile: (data: Partial<SbCompanyProfile>) =>
    sbInstance<SbCompanyProfile>({ url: '/api/v1/companies/me', method: 'PUT', data }),

  // Lecturer
  getLecturerProfile: () =>
    sbInstance<SbLecturerProfile>({ url: '/api/v1/lecturers/me', method: 'GET' }),
  updateLecturerProfile: (data: Partial<SbLecturerProfile> & { displayName?: string | null }) =>
    sbInstance<SbLecturerProfile>({ url: '/api/v1/lecturers/me', method: 'PUT', data }),

  // Catalogs
  faculties: () =>
    sbInstance<SbFaculty[]>({ url: '/api/v1/catalog/faculties', method: 'GET' }).then(asArray<SbFaculty>),
  majors: (facultyId?: string) =>
    sbInstance<SbMajor[]>({
      url: '/api/v1/catalog/majors',
      method: 'GET',
      params: facultyId ? { FacultyId: facultyId } : undefined,
    }).then(asArray<SbMajor>),
  industries: () =>
    sbInstance<SbIndustry[]>({ url: '/api/v1/catalog/industries', method: 'GET' }).then(asArray<SbIndustry>),
  skills: () =>
    sbInstance<SbSkill[]>({ url: '/api/v1/catalog/skills', method: 'GET' }).then(asArray<SbSkill>),

  // File upload (avatar / logo / banner / CV)
  async uploadFile(file: File): Promise<string> {
    const fd = new FormData()
    fd.append('file', file)
    const res = await uploadSbMultipart<SbFileUploadResponse>('/api/v1/files', fd)
    return res.directUrl || res.proxyUrl || res.downloadUrl || ''
  },
}
