import React, { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import PublicRoute from './components/PublicRoute';
import AdminRoute from './components/AdminRoute';

// ── Auth pages ────────────────────────────────────────────────────────────────
import SignUp    from './pages/SignUp';
import Login     from './pages/Login';
import AuthNav   from './components/AuthNav';
import AcceptInvite from './pages/AcceptInvite';

// ── Existing user pages ───────────────────────────────────────────────────────
import Dashboard from './pages/Dashboard';
import Learning  from './pages/Learning';
import HLD       from './pages/HLD';
import Caching             from './pages/Caching';
import SystemArchitecture  from './pages/SystemArchitecture';
import Scalability         from './pages/Scalability';
import LoadBalancing       from './pages/LoadBalancing';
import DatabaseDesign      from './pages/DatabaseDesign';
import Microservices       from './pages/Microservices';
import ApiGateway          from './pages/ApiGateway';
import MessageQueues       from './pages/MessageQueues';
import CDN                 from './pages/CDN';
import DistributedSystems  from './pages/DistributedSystems';
import ReliabilityPatterns from './pages/ReliabilityPatterns';
import Estimation          from './pages/Estimation';
import RealtimeStreaming    from './pages/RealtimeStreaming';
import Observability       from './pages/Observability';
import Profile     from './pages/Profile';
import WeeklyQuiz  from './pages/WeeklyQuiz';
import QuizResults from './pages/QuizResults';
import MyProgress  from './pages/MyProgress';
import Achievements from './pages/Achievements';
import ArchitectureLab from './pages/ArchitectureLab';

// ── New user pages (lazy) ─────────────────────────────────────────────────────
const FeedbackPage    = lazy(() => import('./pages/FeedbackPage'));
const MyReports       = lazy(() => import('./pages/MyReports'));
const Notifications   = lazy(() => import('./pages/Notifications'));

// ── Group Quiz pages (lazy) ───────────────────────────────────────────────────
const Groups      = lazy(() => import('./pages/Groups'));
const GroupDetail = lazy(() => import('./pages/GroupDetail'));
const GroupQuiz   = lazy(() => import('./pages/GroupQuiz'));

// ── Admin pages (lazy) ────────────────────────────────────────────────────────
const AdminDashboard     = lazy(() => import('./pages/admin/AdminDashboard'));
const TicketView         = lazy(() => import('./pages/TicketView'));
const StudentActivity    = lazy(() => import('./pages/admin/StudentActivity'));
const StudentProfile     = lazy(() => import('./pages/admin/StudentProfile'));
const FeedbackResolver   = lazy(() => import('./pages/admin/FeedbackResolver'));
const TicketDetail       = lazy(() => import('./pages/admin/TicketDetail'));
const UserManagement     = lazy(() => import('./pages/admin/UserManagement'));
const LearningAnalytics  = lazy(() => import('./pages/admin/LearningAnalytics'));
const TestAnalytics      = lazy(() => import('./pages/admin/TestAnalytics'));
const AdminNotifications = lazy(() => import('./pages/admin/AdminNotifications'));
const AdminProfile       = lazy(() => import('./pages/admin/AdminProfile'));
const AdminSettings      = lazy(() => import('./pages/admin/AdminSettings'));

// Pre-warm AI backend on app load
const AI_URL = import.meta.env.VITE_AI_API_URL || 'http://localhost:8000';
fetch(`${AI_URL}/ping`, { method: 'GET' }).catch(() => {});

const PageLoader = () => (
  <div style={{ display:'flex', justifyContent:'center', alignItems:'center', height:'60vh' }}>
    <div style={{ width:36, height:36, border:'4px solid #EEE9FF', borderTopColor:'#7C5CFC', borderRadius:'50%', animation:'spin 0.75s linear infinite' }}/>
  </div>
);

const App = () => (
  <BrowserRouter>
    <AuthProvider>
      <AppRoutes />
    </AuthProvider>
  </BrowserRouter>
);

const AppRoutes = () => {
  const { pathname } = useLocation();

  return (
    <>
      {(pathname === '/login') && <AuthNav />}

      <Suspense fallback={<PageLoader />}>
        <Routes>
          {/* ── Root ── */}
          <Route path="/" element={<Navigate to="/login" replace />} />

          {/* ── Auth ── */}
          {/* SIGNUP_HIDDEN: route kept but redirects to login — restore by changing Navigate to <PublicRoute><SignUp /></PublicRoute> */}
          <Route path="/signup"        element={<Navigate to="/login" replace />} />
          <Route path="/login"         element={<PublicRoute><Login /></PublicRoute>} />
          <Route path="/accept-invite" element={<AcceptInvite />} />

          {/* ── User routes ── */}
          <Route path="/dashboard"   element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
          <Route path="/architecture-lab" element={<ProtectedRoute><ArchitectureLab /></ProtectedRoute>} />
          <Route path="/my-progress" element={<ProtectedRoute><MyProgress /></ProtectedRoute>} />
          <Route path="/achievements" element={<ProtectedRoute><Achievements /></ProtectedRoute>} />
          <Route path="/profile"     element={<ProtectedRoute><Profile /></ProtectedRoute>} />
          <Route path="/weekly-quiz" element={<ProtectedRoute><WeeklyQuiz /></ProtectedRoute>} />
          <Route path="/quiz-results/:resultId" element={<ProtectedRoute><QuizResults /></ProtectedRoute>} />
          <Route path="/feedback"    element={<ProtectedRoute><FeedbackPage /></ProtectedRoute>} />
          <Route path="/my-reports"  element={<ProtectedRoute><MyReports /></ProtectedRoute>} />
          <Route path="/my-report/:ticketId" element={<ProtectedRoute><TicketView /></ProtectedRoute>} />
          <Route path="/notifications" element={<ProtectedRoute><Notifications /></ProtectedRoute>} />

          {/* ── Groups ── */}
          <Route path="/groups"              element={<ProtectedRoute><Groups /></ProtectedRoute>} />
          <Route path="/groups/:id"          element={<ProtectedRoute><GroupDetail /></ProtectedRoute>} />
          <Route path="/groups/:id/quiz"     element={<ProtectedRoute><GroupQuiz /></ProtectedRoute>} />

          {/* ── Learning ── */}
          <Route path="/learning"      element={<Navigate to="/learning/hld" replace />} />
          <Route path="/learning/hld"  element={<ProtectedRoute><HLD /></ProtectedRoute>} />
          <Route path="/learning/hld/caching"              element={<ProtectedRoute><Caching /></ProtectedRoute>} />
          <Route path="/learning/hld/system-architecture"  element={<ProtectedRoute><SystemArchitecture /></ProtectedRoute>} />
          <Route path="/learning/hld/scalability"          element={<ProtectedRoute><Scalability /></ProtectedRoute>} />
          <Route path="/learning/hld/load-balancing"       element={<ProtectedRoute><LoadBalancing /></ProtectedRoute>} />
          <Route path="/learning/hld/database-design"      element={<ProtectedRoute><DatabaseDesign /></ProtectedRoute>} />
          <Route path="/learning/hld/microservices"        element={<ProtectedRoute><Microservices /></ProtectedRoute>} />
          <Route path="/learning/hld/api-gateway"          element={<ProtectedRoute><ApiGateway /></ProtectedRoute>} />
          <Route path="/learning/hld/message-queues"       element={<ProtectedRoute><MessageQueues /></ProtectedRoute>} />
          <Route path="/learning/hld/cdn"                  element={<ProtectedRoute><CDN /></ProtectedRoute>} />
          <Route path="/learning/hld/distributed-systems"  element={<ProtectedRoute><DistributedSystems /></ProtectedRoute>} />
          <Route path="/learning/hld/reliability-patterns" element={<ProtectedRoute><ReliabilityPatterns /></ProtectedRoute>} />
          <Route path="/learning/hld/estimation-capacity"  element={<ProtectedRoute><Estimation /></ProtectedRoute>} />
          <Route path="/learning/hld/realtime-streaming"   element={<ProtectedRoute><RealtimeStreaming /></ProtectedRoute>} />
          <Route path="/learning/hld/observability-slos"   element={<ProtectedRoute><Observability /></ProtectedRoute>} />

          {/* ── Admin routes ── */}
          <Route path="/admin/dashboard"      element={<AdminRoute><AdminDashboard /></AdminRoute>} />
          <Route path="/admin/student-activity" element={<AdminRoute><StudentActivity /></AdminRoute>} />
          <Route path="/admin/student-activity/:id" element={<AdminRoute><StudentProfile /></AdminRoute>} />
          <Route path="/admin/feedback"       element={<AdminRoute><FeedbackResolver /></AdminRoute>} />
          <Route path="/admin/feedback/:ticketId" element={<AdminRoute><TicketDetail /></AdminRoute>} />
          <Route path="/admin/users"          element={<AdminRoute><UserManagement /></AdminRoute>} />
          <Route path="/admin/analytics"      element={<AdminRoute><LearningAnalytics /></AdminRoute>} />
          <Route path="/admin/test-analytics" element={<AdminRoute><TestAnalytics /></AdminRoute>} />
          <Route path="/admin/notifications"  element={<AdminRoute><AdminNotifications /></AdminRoute>} />
          <Route path="/admin/profile"        element={<AdminRoute><AdminProfile /></AdminRoute>} />
          <Route path="/admin/settings"       element={<AdminRoute><AdminSettings /></AdminRoute>} />
          {/* Admin can also access learning modules */}
          <Route path="/admin/learning"       element={<Navigate to="/admin/learning/hld" replace />} />
          <Route path="/admin/learning/hld"   element={<AdminRoute><HLD /></AdminRoute>} />

          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </Suspense>
    </>
  );
};

export default App;
