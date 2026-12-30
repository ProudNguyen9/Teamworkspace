import { Suspense, lazy, useCallback, useEffect, useState } from 'react'
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useAuth, applyTheme } from './stores/auth'
import { useWorkspace } from './stores/workspace'
import { ToastHost, Spinner, ErrorBoundary } from './components/ui'
import { FeedbackArt } from './components/FeedbackArt'
import { tw } from './api'
import { AppShell } from './shell/AppShell'
import LoginPage from './pages/auth/CampusLoginPage'
import RegisterPage from './pages/auth/RegisterPage'
import { ForgotPasswordPage, ResetPasswordPage, VerifyEmailPage, MagicPage } from './pages/auth/MiscPages'
import { SsoCallbackPage } from './pages/auth/SsoCallbackPage'
import { PublicSharePage } from './pages/PublicSharePage'
import { PublicIntakePage } from './pages/PublicIntakePage'
import { lastWorkspace, loadTokens } from './lib/api'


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
const DashboardsPage = lazy(() => import('./pages/DashboardsPage').then(m => ({ default: m.DashboardsPage })))
const IotLabPage = lazy(() => import('./pages/iot/IotLabPage').then(m => ({ default: m.IotLabPage })))
const IotSharedPage = lazy(() => import('./pages/iot/IotSharedPage').then(m => ({ default: m.IotSharedPage })))
const NetLabPage = lazy(() => import('./pages/network/NetLabPage').then(m => ({ default: m.NetLabPage })))
const NetSharedPage = lazy(() => import('./pages/network/NetSharedPage').then(m => ({ default: m.NetSharedPage })))
const MessagesPage = lazy(() => import('./features/chat/MessagesPage').then(m => ({ default: m.MessagesPage })))
const AssistantPage = lazy(() => import('./features/assistant/AssistantPage').then(m => ({ default: m.AssistantPage })))
import { ChatDockProvider } from './features/chat/ChatDockProvider'
import { FloatingAiAssistantHost } from './features/assistant/FloatingAiAssistantHost'

const qc = new QueryClient({ defaultOptions: { queries: { retry: 1, staleTime: 10_000, refetchOnWindowFocus: false } } })

function Guard() {
  const { me, ready, loadMe } = useAuth()
  const route = useLocation()
  const hasSession = !!loadTokens()?.accessToken
  useEffect(() => { if (hasSession && !me) void loadMe() }, [hasSession, me, loadMe])
  useEffect(() => {
    // Reload the protected route to discard account-specific query, chat and AI state.
    const h = () => window.location.reload()
    window.addEventListener('tw:logout', h)
    return () => window.removeEventListener('tw:logout', h)
  }, []) // eslint-disable-line
  useEffect(() => { if (me) applyTheme(me.theme) }, [me?.theme]) // eslint-disable-line

  if (hasSession && !ready) return <div className="flex h-screen items-center justify-center bg-app"><Spinner size={28} /></div>
  if (!hasSession || !me) return <Navigate to="/login" state={{ from: route.pathname + route.search + route.hash }} replace />
  if (!me.isOnboarded && !location.pathname.startsWith('/welcome')) return <Navigate to="/welcome" replace />
  if (me.isOnboarded && location.pathname.startsWith('/welcome')) return <Navigate to="/" replace />
  return <Outlet />
}

async function resolveHome(ownerName: string) {
  const store = useWorkspace.getState()
  const list = await store.loadWorkspaces(true)
  const workspace = list.find(w => w.slug === lastWorkspace.get()) ?? list[0]
  if (workspace) return `/${workspace.slug}`
  if ((await tw.getApiV1Invites()).length) return '/invites'
  return `/${(await store.ensurePersonal(ownerName)).slug}`
}

function HomeRedirect() {
  const ownerName = useAuth(s => s.me?.displayName ?? '')
  const [target, setTarget] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  const enter = useCallback(() => { resolveHome(ownerName).then(setTarget, () => setFailed(true)) }, [ownerName])
  useEffect(enter, [enter])

  if (failed) return (
    <div role="alert" className="flex h-screen flex-col items-center justify-center gap-3 bg-app p-6 text-center">
      <FeedbackArt kind="error" size={88} />
      <div className="text-[15px] font-semibold text-1">Chưa mở được không gian làm việc</div>
      <p className="max-w-sm text-[13px] text-2">Máy chủ chưa phản hồi. Kiểm tra kết nối rồi thử lại.</p>
      <div className="mt-1 flex gap-2">
        <button className="btn btn-primary" onClick={() => { setFailed(false); enter() }}>Thử lại</button>
        <button className="btn btn-outline" onClick={async () => { await useAuth.getState().logout(); window.location.replace('/login') }}>Đăng xuất</button>
      </div>
    </div>
  )
  if (!target) return (
    <div className="flex h-screen flex-col items-center justify-center gap-3 bg-app">
      <Spinner size={26} /><span className="text-sm text-3">Đang mở không gian làm việc…</span>
    </div>
  )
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
          <Route path="/sso" element={<SsoCallbackPage />} />
          <Route path="/share/pages/:shareId" element={<PublicSharePage />} />
          <Route path="/intake/:token" element={<PublicIntakePage />} />
          <Route path="/iot/shared/:token" element={<IotSharedPage />} />
          <Route path="/network/shared/:token" element={<NetSharedPage />} />

          <Route element={<Guard />}>
            <Route path="/welcome" element={<WelcomePage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/admin" element={<AdminPage />} />
            <Route path="/invites" element={<InvitesPage />} />
            {/* IoT Lab mở full-page — không sidebar/shell, tự quản lý toolbar riêng */}
            <Route element={<ChatDockProvider><AppShell /><FloatingAiAssistantHost /></ChatDockProvider>}>
              <Route path="/:slug/projects/:pid/iot" element={<IotLabPage />} />
              <Route path="/:slug/projects/:pid/network" element={<NetLabPage />} />
              <Route path="/:slug" element={<WorkspaceHome />} />
              <Route path="/:slug/messages" element={<MessagesPage />} />
              <Route path="/:slug/assistant" element={<AssistantPage />} />
              <Route path="/:slug/my-work" element={<MyWorkPage />} />
              <Route path="/:slug/analytics" element={<AnalyticsPage />} />
              <Route path="/:slug/activity" element={<ActivityPage />} />
              <Route path="/:slug/drafts" element={<DraftsPage />} />
              <Route path="/:slug/stickies" element={<StickiesPage />} />
              <Route path="/:slug/items" element={<WorkspaceItemsPage />} />
              <Route path="/:slug/initiatives" element={<InitiativesPage />} />
              <Route path="/:slug/dashboards" element={<DashboardsPage />} />
              <Route path="/:slug/archives" element={<ArchivesPage />} />
              <Route path="/:slug/members" element={<MembersPage />} />
              <Route path="/:slug/notifications" element={<NotificationsPage />} />
              <Route path="/:slug/profile" element={<ProfilePage />} />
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
