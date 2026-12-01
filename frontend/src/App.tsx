import { useEffect, useState } from 'react'
import { BrowserRouter, Navigate, Outlet, Route, Routes, useNavigate } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useAuth, applyTheme } from './stores/auth'
import { ToastHost, Spinner } from './components/ui'
import { AppShell } from './shell/AppShell'
import LoginPage from './pages/auth/LoginPage'
import RegisterPage from './pages/auth/RegisterPage'
import { ForgotPasswordPage, ResetPasswordPage, VerifyEmailPage, MagicPage } from './pages/auth/MiscPages'
import { WorkspaceHome } from './pages/HomePage'
import { ProjectNew } from './pages/ProjectNew'
import { ProjectPage } from './pages/ProjectPage'
import { ItemDetailPage } from './pages/ItemDetailPage'
import { MembersPage } from './pages/MembersPage'
import { NotificationsPage } from './pages/NotificationsPage'
import { InvitesPage } from './pages/InvitesPage'
import { MyWorkPage } from './pages/MyWorkPage'
import { AnalyticsPage } from './pages/AnalyticsPage'
import { ProfilePage } from './pages/ProfilePage'
import { WorkspaceSettingsPage } from './pages/WorkspaceSettingsPage'
import { AdminPage } from './pages/AdminPage'
import { WelcomePage } from './pages/WelcomePage'
import { lastWorkspace } from './lib/api'

const qc = new QueryClient({ defaultOptions: { queries: { retry: 1, staleTime: 10_000, refetchOnWindowFocus: false } } })

function Guard() {
  const { me, ready, loadMe } = useAuth()
  const nav = useNavigate()
  useEffect(() => { loadMe() }, []) // eslint-disable-line
  useEffect(() => {
    const h = () => nav('/login')
    window.addEventListener('tw:logout', h)
    return () => window.removeEventListener('tw:logout', h)
  }, []) // eslint-disable-line
  useEffect(() => { if (me) applyTheme(me.theme) }, [me?.theme]) // eslint-disable-line

  if (!ready) return <div className="flex h-screen items-center justify-center bg-app"><Spinner size={28} /></div>
  if (!me) return <Navigate to="/login" replace />
  if (!me.isOnboarded && !location.pathname.startsWith('/welcome')) return <Navigate to="/welcome" replace />
  if (me.isOnboarded && location.pathname.startsWith('/welcome')) return <Navigate to="/" replace />
  return <Outlet />
}

function HomeRedirect() {
  const [target, setTarget] = useState<string | null>(null)
  useEffect(() => {
    const last = lastWorkspace.get()
    if (last) { setTarget(`/${last}`); return }
    import('./lib/api').then(({ get }) =>
      get<{ slug: string }[]>('/api/v1/workspaces')
        .then(list => setTarget(list.length ? `/${list[0].slug}` : '/invites'))
        .catch(() => setTarget('/invites'))
    )
  }, [])
  if (!target) return <div className="flex h-screen items-center justify-center bg-app"><Spinner size={28} /></div>
  return <Navigate to={target} replace />
}

export default function App() {
  return (
    <QueryClientProvider client={qc}>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/verify-email" element={<VerifyEmailPage />} />
          <Route path="/magic" element={<MagicPage />} />

          <Route element={<Guard />}>
            <Route path="/welcome" element={<WelcomePage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/admin" element={<AdminPage />} />
            <Route path="/invites" element={<InvitesPage />} />
            <Route element={<AppShell />}>
              <Route path="/:slug" element={<WorkspaceHome />} />
              <Route path="/:slug/my-work" element={<MyWorkPage />} />
              <Route path="/:slug/analytics" element={<AnalyticsPage />} />
              <Route path="/:slug/members" element={<MembersPage />} />
              <Route path="/:slug/notifications" element={<NotificationsPage />} />
              <Route path="/:slug/settings" element={<WorkspaceSettingsPage />} />
              <Route path="/:slug/projects/new" element={<ProjectNew />} />
              <Route path="/:slug/projects/:pid" element={<ProjectPage />} />
              <Route path="/:slug/projects/:pid/items/:iid" element={<ItemDetailPage />} />
              <Route path="/:slug/intake-inbox" element={<Navigate to="../intake" replace />} />
            </Route>
          </Route>

          <Route path="/" element={<Guard />}>
            <Route index element={<HomeRedirect />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        <ToastHost />
      </BrowserRouter>
    </QueryClientProvider>
  )
}
