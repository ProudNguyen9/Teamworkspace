import { sbInstance } from './sb-instance'

export interface ProjectMeeting {
  id: string
  projectId: string
  title: string
  description?: string | null
  startAt: string
  endAt: string
  externalUrl?: string | null
  meetingUrl?: string | null
  externalLinkType?: string
  reminderState?: string
  isCancelled?: boolean
  durationMinutes?: number
  meetingType?: string
}

export interface CreateProjectMeetingBody {
  title: string
  description?: string
  startAt: string
  endAt?: string
  durationMinutes?: number
  externalUrl?: string
}

export async function listProjectMeetings(sbProjectId: string): Promise<ProjectMeeting[]> {
  const res = await sbInstance<ProjectMeeting[]>({
    url: `/api/v1/projects/${sbProjectId}/meetings`,
    method: 'GET',
  })
  return Array.isArray(res) ? res : []
}

export async function createProjectMeeting(
  sbProjectId: string,
  body: CreateProjectMeetingBody,
): Promise<ProjectMeeting> {
  return sbInstance<ProjectMeeting>({
    url: `/api/v1/projects/${sbProjectId}/meetings`,
    method: 'POST',
    data: body,
  })
}

export async function cancelProjectMeeting(meetingId: string): Promise<void> {
  await sbInstance<void>({
    url: `/api/v1/meetings/${meetingId}/cancel`,
    method: 'POST',
  })
}
