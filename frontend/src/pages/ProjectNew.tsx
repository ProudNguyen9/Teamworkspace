import { useEffect } from 'react'
import { Navigate, useParams } from 'react-router-dom'
import { useAbility } from '../lib/ability'
import { openProjectCreate } from '../stores/projectCreate'

export function ProjectNew() {
  const { slug = '' } = useParams()
  const allowed = useAbility().can('create', 'Project')
  useEffect(() => { if (allowed) openProjectCreate() }, [allowed])
  return <Navigate to={`/${slug}/projects`} replace />
}
