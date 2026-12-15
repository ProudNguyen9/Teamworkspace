import { Suspense, lazy, useEffect, useState } from 'react'
import { BrowserRouter, Navigate, Outlet, Route, Routes, useNavigate } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useAuth, applyTheme } from './stores/auth'
import { useWorkspace } from './stores/workspace'
import { ToastHost, Spinner, ErrorBoundary } from './components/ui'
import { AppShell } from './shell/AppShell'
import LoginPage from './pages/auth/CampusLoginPage'
import RegisterPage from './pages/auth/RegisterPage'
import { ForgotPasswordPage, ResetPasswordPage, VerifyEmailPage, MagicPage } from './pages/auth/MiscPages'
import { PublicSharePage } from './pages/PublicSharePage'
import { PublicIntakePage } from './pages/PublicIntakePage'
import { lastWorkspace } from './lib/api'


const WorkspaceHome = lazy(() => import('./pages/HomePage').then(m => ({ default: m.WorkspaceHome })))
const ProjectNew = lazy(() => import('./pages/ProjectNew').then(m => ({ default: m.ProjectNew })))
const ProjectPage = lazy(() => import('./pages/ProjectPage').then(m => ({ default: m.ProjectPage })))
const ItemDetailPage = lazy(() => import('./pages/ItemDetailPage').then(m => ({ default: m.ItemDetailPage })))
const MembersPage = lazy(() => import('./pages/MembersPage').then(m => ({ default: m.MembersPage })))
const NotificationsPage = lazy(() => import('./pages/NotificationsPage').then(m => ({ default: m.NotificationsPage })))
const InvitesPage = lazy(() => import('./pages/InvitesPage').then(m => ({ default: m.InvitesPage })))
const MyWorkPage = lazy(() => import('./pages/MyWorkPage').then(m => ({ default: m.MyWorkPage })))
const AnalyticsPage = lazy(() => import('./pages/AnalyticsPage').then(m => ({ default: m.AnalyticsPage })))
const ProfilePage = lazy(() => import('./pages/ProfilePage').then(m => ({ default: m.ProfilePage })))
const WorkspaceSettingsPage = lazy(() => import('./pages/WorkspaceSettingsPage').then(m => ({ default: m.WorkspaceSettingsPage })))
const AdminPage = lazy(() => import('./pages/AdminPage').then(m => ({ default: m.AdminPage })))
const WelcomePage = lazy(() => import('./pages/WelcomePage').then(m => ({ default: m.WelcomePage })))
const WorkspaceIntakePage = lazy(() => import('./pages/IntakeTab').then(m => ({ default: m.WorkspaceIntakePage })))
const ActivityPage = lazy(() => import('./pages/ActivityPage').then(m => ({ default: m.ActivityPage })))
const DraftsPage = lazy(() => import('./pages/DraftsPage').then(m => ({ default: m.DraftsPage })))
const ArchivesPage = lazy(() => import('./pages/ArchivesPage').then(m => ({ default: m.ArchivesPage })))
const ProjectsPage = lazy(() => import('./pages/ProjectsPage').then(m => ({ default: m.ProjectsPage })))
const StickiesPage = lazy(() => import('./pages/StickiesPage').then(m => ({ default: m.StickiesPage })))
const WorkspaceItemsPage = lazy(() => import('./pages/WorkspaceItemsPage').then(m => ({ default: m.WorkspaceItemsPage })))
const InitiativesPage = lazy(() => import('./pages/InitiativesPage').then(m => ({ default: m.InitiativesPage })))
const TeamspacesPage = lazy(() => import('./pages/TeamspacesPage').then(m => ({ default: m.TeamspacesPage })))
const DashboardsPage = lazy(() => import('./pages/DashboardsPage').then(m => ({ default: m.DashboardsPage })))
const IotLabPage = lazy(() => import('./pages/iot/IotLabPage').then(m => ({ default: m.IotLabPage })))
const IotSharedPage = lazy(() => import('./pages/iot/IotSharedPage').then(m => ({ default: m.IotSharedPage })))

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
    useWorkspace.getState().loadWorkspaces()
      .then(list => setTarget(list.length ? `/${list[0].slug}` : '/invites'))
      .catch(() => setTarget('/invites'))
  }, []) // eslint-disable-line
  if (!target) return <div className="flex h-screen items-center justify-center bg-app"><Spinner size={28} /></div>
  return <Navigate to={target} replace />
}

export default function App() {
  return (
    <QueryClientProvider client={qc}>
      <BrowserRouter>
        <ErrorBoundary>
        <Suspense fallback={<div className="flex h-screen items-center justify-center bg-app"><Spinner size={28} /></div>}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/verify-email" element={<VerifyEmailPage />} />
          <Route path="/magic" element={<MagicPage />} />
          <Route path="/share/pages/:shareId" element={<PublicSharePage />} />
          <Route path="/intake/:token" element={<PublicIntakePage />} />
          <Route path="/iot/shared/:token" element={<IotSharedPage />} />

          <Route element={<Guard />}>
            <Route path="/welcome" element={<WelcomePage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/admin" element={<AdminPage />} />
            <Route path="/invites" element={<InvitesPage />} />
            {/* IoT Lab mở full-page — không sidebar/shell, tự quản lý toolbar riêng */}
            <Route path="/:slug/projects/:pid/iot" element={<IotLabPage />} />
            <Route element={<AppShell />}>
              <Route path="/:slug" element={<WorkspaceHome />} />
              <Route path="/:slug/my-work" element={<MyWorkPage />} />
              <Route path="/:slug/analytics" element={<AnalyticsPage />} />
              <Route path="/:slug/activity" element={<ActivityPage />} />
              <Route path="/:slug/drafts" element={<DraftsPage />} />
              <Route path="/:slug/stickies" element={<StickiesPage />} />
              <Route path="/:slug/items" element={<WorkspaceItemsPage />} />
              <Route path="/:slug/initiatives" element={<InitiativesPage />} />
              <Route path="/:slug/teamspaces" element={<TeamspacesPage />} />
              <Route path="/:slug/dashboards" element={<DashboardsPage />} />
              <Route path="/:slug/archives" element={<ArchivesPage />} />
              <Route path="/:slug/members" element={<MembersPage />} />
              <Route path="/:slug/notifications" element={<NotificationsPage />} />
              <Route path="/:slug/settings" element={<WorkspaceSettingsPage />} />
              <Route path="/:slug/projects" element={<ProjectsPage />} />
              <Route path="/:slug/projects/new" element={<ProjectNew />} />
              <Route path="/:slug/projects/:pid" element={<ProjectPage />} />
              <Route path="/:slug/projects/:pid/items/:iid" element={<ItemDetailPage />} />
              <Route path="/:slug/intake" element={<WorkspaceIntakePage />} />
              <Route path="/:slug/intake-inbox" element={<Navigate to="../intake" replace />} />
            </Route>
          </Route>

          <Route path="/" element={<Guard />}>
            <Route index element={<HomeRedirect />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        </Suspense>
        </ErrorBoundary>
        <ToastHost />
      </BrowserRouter>
    </QueryClientProvider>
  )
}
