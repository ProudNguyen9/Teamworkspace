// Compatibility layer translating Next.js navigation primitives to React Router.
import { useMemo } from 'react'
import { Link as RouterLink, useLocation, useNavigate, useSearchParams as useRRSearchParams, type LinkProps } from 'react-router-dom'

export const SKILLBRIDGE_WEB_URL = (import.meta.env.VITE_SKILLBRIDGE_WEB_URL ?? 'http://localhost:3000').replace(/\/+$/, '')

export function getSkillBridgePortalUrl(
  kind?: string | null,
  options?: { sbProjectId?: string | null; isSystemAdmin?: boolean },
): string {
  const role = (kind ?? '').toLowerCase()
  if (role === 'student' || role === 'company' || role === 'lecturer') {
    if (options?.sbProjectId) {
      return `${SKILLBRIDGE_WEB_URL}/${role}/workspace/${options.sbProjectId}`
    }
    if (role === 'student') return `${SKILLBRIDGE_WEB_URL}/student/my-projects`
    if (role === 'company') return `${SKILLBRIDGE_WEB_URL}/company/projects`
    return `${SKILLBRIDGE_WEB_URL}/lecturer/projects`
  }
  if (options?.isSystemAdmin) return `${SKILLBRIDGE_WEB_URL}/admin/dashboard`
  return SKILLBRIDGE_WEB_URL
}

export function getSkillBridgeProfileUrl(kind?: string | null): string {
  const role = (kind ?? '').toLowerCase()
  if (role === 'company') return `${SKILLBRIDGE_WEB_URL}/company/profile`
  if (role === 'lecturer') return `${SKILLBRIDGE_WEB_URL}/lecturer/profile`
  return `${SKILLBRIDGE_WEB_URL}/student/profile`
}

const SB_PREFIXES = ['/student/', '/company/', '/lecturer/', '/admin/', '/projects/', '/companies', '/products', '/news', '/about']

export function isSkillBridgeRoute(route: string): boolean {
  return SB_PREFIXES.some(prefix => route === prefix || route.startsWith(prefix))
}

export function resolveAppLink(route: string, slug?: string, linkedProjectMap?: Record<string, string>): { href: string; external: boolean } {
  if (!route) return { href: slug ? `/${slug}` : '/', external: false }
  if (/^https?:\/\//i.test(route)) return { href: route, external: true }

  // Workspace link for a linked SkillBridge project opens the TeamWorkspace project directly
  const wsMatch = route.match(/^\/projects\/([^/]+)\/workspace/i)
  if (wsMatch && slug && linkedProjectMap?.[wsMatch[1]]) {
    return { href: `/${slug}/projects/${linkedProjectMap[wsMatch[1]]}`, external: false }
  }

  if (isSkillBridgeRoute(route)) {
    return { href: `${SKILLBRIDGE_WEB_URL}${route.startsWith('/') ? '' : '/'}${route}`, external: true }
  }

  return { href: route, external: false }
}

export function usePathname(): string {
  return useLocation().pathname
}

export function useSearchParams(): URLSearchParams {
  const [params] = useRRSearchParams()
  return params
}

export interface AppNavigator {
  push: (href: string) => void
  replace: (href: string) => void
  back: () => void
  refresh: () => void
}

export function useRouter(): AppNavigator {
  const navigate = useNavigate()
  return useMemo(() => ({
    push(href: string) {
      if (isSkillBridgeRoute(href) || /^https?:\/\//i.test(href)) {
        const target = /^https?:\/\//i.test(href) ? href : `${SKILLBRIDGE_WEB_URL}${href}`
        window.open(target, '_blank', 'noopener,noreferrer')
        return
      }
      navigate(href)
    },
    replace(href: string) {
      if (isSkillBridgeRoute(href) || /^https?:\/\//i.test(href)) {
        const target = /^https?:\/\//i.test(href) ? href : `${SKILLBRIDGE_WEB_URL}${href}`
        window.open(target, '_blank', 'noopener,noreferrer')
        return
      }
      navigate(href, { replace: true })
    },
    back: () => navigate(-1),
    refresh: () => window.location.reload(),
  }), [navigate])
}

export function Link({ href, to, ...rest }: Omit<LinkProps, 'to'> & { href?: string; to?: string }) {
  const target = href ?? to ?? '/'
  if (isSkillBridgeRoute(target) || /^https?:\/\//i.test(target)) {
    const abs = /^https?:\/\//i.test(target) ? target : `${SKILLBRIDGE_WEB_URL}${target}`
    return <a href={abs} target="_blank" rel="noopener noreferrer" {...(rest as any)} />
  }
  return <RouterLink to={target} {...rest} />
}
