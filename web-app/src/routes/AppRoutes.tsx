import { lazy, Suspense, useEffect, useState } from 'react';
import { Loader2, Scale } from 'lucide-react';
import { Navigate, Outlet, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { AppShell } from '../layouts/AppShell';
import { notificationsService } from '../services';
import { getHomeRoute, useAuth } from '../store/AuthContext';
import type { UserRole } from '../types';

const LoginPage = lazy(() => import('../pages/auth/LoginPage').then((m) => ({ default: m.LoginPage })));
const SignupPage = lazy(() => import('../pages/auth/SignupPage').then((m) => ({ default: m.SignupPage })));
const ForgotPasswordPage = lazy(() =>
  import('../pages/auth/ForgotPasswordPage').then((m) => ({ default: m.ForgotPasswordPage })),
);
const StatusPage = lazy(() => import('../pages/auth/StatusPage').then((m) => ({ default: m.StatusPage })));
const NotificationsPage = lazy(() =>
  import('../pages/common/NotificationsPage').then((m) => ({ default: m.NotificationsPage })),
);
const ProfilePage = lazy(() => import('../pages/common/ProfilePage').then((m) => ({ default: m.ProfilePage })));

const LawyerDashboardPage = lazy(() =>
  import('../pages/lawyer/LawyerDashboardPage').then((m) => ({ default: m.LawyerDashboardPage })),
);
const CaseFormPage = lazy(() => import('../pages/lawyer/CaseFormPage').then((m) => ({ default: m.CaseFormPage })));
const LawyerCasePage = lazy(() =>
  import('../pages/lawyer/LawyerCasePage').then((m) => ({ default: m.LawyerCasePage })),
);
const DocumentsPage = lazy(() =>
  import('../pages/lawyer/DocumentsPage').then((m) => ({ default: m.DocumentsPage })),
);
const TeamPage = lazy(() => import('../pages/lawyer/TeamPage').then((m) => ({ default: m.TeamPage })));
const JoinCasePage = lazy(() => import('../pages/lawyer/JoinCasePage').then((m) => ({ default: m.JoinCasePage })));

const JudgeDashboardPage = lazy(() =>
  import('../pages/judge/JudgeDashboardPage').then((m) => ({ default: m.JudgeDashboardPage })),
);
const JudgeCasesPage = lazy(() => import('../pages/judge/JudgeCasesPage').then((m) => ({ default: m.JudgeCasesPage })));
const BenchCasePage = lazy(() => import('../pages/judge/BenchCasePage').then((m) => ({ default: m.BenchCasePage })));

const RegistryDashboardPage = lazy(() =>
  import('../pages/registry/RegistryDashboardPage').then((m) => ({ default: m.RegistryDashboardPage })),
);
const AccountRequestsPage = lazy(() =>
  import('../pages/registry/AccountRequestsPage').then((m) => ({ default: m.AccountRequestsPage })),
);
const DirectoryPage = lazy(() =>
  import('../pages/registry/DirectoryPage').then((m) => ({ default: m.DirectoryPage })),
);
const FilingQueuePage = lazy(() =>
  import('../pages/registry/FilingQueuePage').then((m) => ({ default: m.FilingQueuePage })),
);
const ScrutinyPage = lazy(() =>
  import('../pages/registry/ScrutinyPage').then((m) => ({ default: m.ScrutinyPage })),
);
const AllocationPage = lazy(() =>
  import('../pages/registry/AllocationPage').then((m) => ({ default: m.AllocationPage })),
);
const NoticesPage = lazy(() => import('../pages/registry/NoticesPage').then((m) => ({ default: m.NoticesPage })));
const AuditLogPage = lazy(() => import('../pages/registry/AuditLogPage').then((m) => ({ default: m.AuditLogPage })));
const ReportPage = lazy(() => import('../pages/registry/ReportPage').then((m) => ({ default: m.ReportPage })));

const AnalysisPage = lazy(() => import('../pages/shared/AnalysisPage').then((m) => ({ default: m.AnalysisPage })));
const LawSearchPage = lazy(() => import('../pages/shared/LawSearchPage').then((m) => ({ default: m.LawSearchPage })));
const SavedPrecedentsPage = lazy(() =>
  import('../pages/shared/SavedPrecedentsPage').then((m) => ({ default: m.SavedPrecedentsPage })),
);
const OutcomeInsightsPage = lazy(() =>
  import('../pages/lawyer/OutcomeInsightsPage').then((m) => ({ default: m.OutcomeInsightsPage })),
);

function FullScreenLoader() {
  return (
    <div className="min-h-screen bg-ce-bg flex flex-col items-center justify-center gap-3">
      <div className="h-12 w-12 rounded-2xl bg-ce-navy text-ce-gold flex items-center justify-center shadow-ce-card">
        <Scale className="h-6 w-6" />
      </div>
      <div className="flex items-center gap-2 text-sm font-medium text-ce-muted">
        <Loader2 className="h-4 w-4 animate-spin text-ce-teal" />
        <span>Loading CourtEase...</span>
      </div>
    </div>
  );
}

function PublicOnlyRoute() {
  const { user, initializing } = useAuth();
  if (initializing) return <FullScreenLoader />;
  if (user) return <Navigate to={getHomeRoute(user)} replace />;
  return <Outlet />;
}

function RequireStatusGate() {
  const { user, initializing } = useAuth();
  if (initializing) return <FullScreenLoader />;
  if (!user) return <Navigate to="/login" replace />;
  return <Outlet />;
}

function RequireApproved({ allowedRoles }: { allowedRoles?: UserRole[] }) {
  const { user, initializing } = useAuth();
  if (initializing) return <FullScreenLoader />;
  if (!user) return <Navigate to="/login" replace />;
  if (user.status !== 'approved') return <Navigate to="/status" replace />;
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to={getHomeRoute(user)} replace />;
  }
  return <Outlet />;
}

function AuthenticatedShell({ title }: { title: string }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout } = useAuth();
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (!user || user.status !== 'approved') return;
    let cancelled = false;

    const fetchUnread = () => {
      notificationsService
        .list()
        .then((list) => {
          if (!cancelled) setUnreadCount(list.filter((n) => !n.is_read).length);
        })
        .catch(() => {});
    };

    fetchUnread();
    const timer = window.setInterval(fetchUnread, 60_000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [user, location.pathname]);

  if (!user) return null;

  const subtitle =
    user.registry_id ||
    (user.role === 'registry' ? 'Court Registry' : user.court || user.email);

  function handleSignOut() {
    logout();
    navigate('/login', { replace: true });
  }

  return (
    <AppShell
      title={title}
      role={user.role}
      userName={user.full_name}
      userSubtitle={subtitle}
      unreadCount={unreadCount}
      onSignOut={handleSignOut}
    >
      <Suspense
        fallback={
          <div className="py-16 flex items-center justify-center gap-2 text-sm text-ce-muted">
            <Loader2 className="h-4 w-4 animate-spin text-ce-teal" />
            <span>Loading view...</span>
          </div>
        }
      >
        <Outlet />
      </Suspense>
    </AppShell>
  );
}

function RootRedirect() {
  const { user, initializing } = useAuth();
  if (initializing) return <FullScreenLoader />;
  return <Navigate to={getHomeRoute(user)} replace />;
}

export function AppRoutes() {
  return (
    <Suspense fallback={<FullScreenLoader />}>
      <Routes>
        <Route path="/" element={<RootRedirect />} />

        {/* Public / Auth Routes */}
        <Route element={<PublicOnlyRoute />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/signup" element={<SignupPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        </Route>

        {/* Account Status Gate */}
        <Route element={<RequireStatusGate />}>
          <Route path="/status" element={<StatusPage />} />
        </Route>

        {/* Common Approved Routes */}
        <Route element={<RequireApproved />}>
          <Route element={<AuthenticatedShell title="CourtEase" />}>
            <Route path="/notifications" element={<NotificationsPage />} />
            <Route path="/profile" element={<ProfilePage />} />
          </Route>
        </Route>

        {/* Shared Case Analysis, Law Search & Saved Precedents (Lawyers & Judges) */}
        <Route element={<RequireApproved allowedRoles={['lawyer', 'judge']} />}>
          <Route element={<AuthenticatedShell title="Case Research & Analysis" />}>
            <Route path="/cases/:id/analysis" element={<AnalysisPage />} />
            <Route path="/cases/:id/law" element={<LawSearchPage />} />
            <Route path="/cases/:id/precedents" element={<SavedPrecedentsPage />} />
          </Route>
        </Route>

        {/* Lawyer-only Outcome Insights */}
        <Route element={<RequireApproved allowedRoles={['lawyer']} />}>
          <Route element={<AuthenticatedShell title="Case Outcome Insights" />}>
            <Route path="/cases/:id/outcome-insights" element={<OutcomeInsightsPage />} />
          </Route>
        </Route>

      {/* Lawyer Routes */}
        <Route path="/lawyer" element={<RequireApproved allowedRoles={['lawyer']} />}>
          <Route element={<AuthenticatedShell title="Advocate Portal" />}>
            <Route index element={<LawyerDashboardPage />} />
            <Route path="cases/new" element={<CaseFormPage />} />
            <Route path="cases/:id/edit" element={<CaseFormPage />} />
            <Route path="cases/:id" element={<LawyerCasePage />} />
            <Route path="cases/:id/docs" element={<DocumentsPage />} />
            <Route path="cases/:id/team" element={<TeamPage />} />
            <Route path="join" element={<JoinCasePage />} />
          </Route>
        </Route>

        {/* Judge Routes */}
        <Route path="/judge" element={<RequireApproved allowedRoles={['judge']} />}>
          <Route element={<AuthenticatedShell title="Judicial Bench" />}>
            <Route index element={<JudgeDashboardPage />} />
            <Route path="cases" element={<JudgeCasesPage />} />
            <Route path="cases/:id" element={<BenchCasePage />} />
          </Route>
        </Route>

        {/* Registry Routes */}
        <Route path="/registry" element={<RequireApproved allowedRoles={['registry']} />}>
          <Route element={<AuthenticatedShell title="Court Registry" />}>
            <Route index element={<RegistryDashboardPage />} />
            <Route path="accounts" element={<AccountRequestsPage />} />
            <Route path="directory" element={<DirectoryPage />} />
            <Route path="queue" element={<FilingQueuePage />} />
            <Route path="scrutiny/:id" element={<ScrutinyPage />} />
            <Route path="allocation" element={<AllocationPage />} />
            <Route path="notices" element={<NoticesPage />} />
            <Route path="audit" element={<AuditLogPage />} />
            <Route path="report" element={<ReportPage />} />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
