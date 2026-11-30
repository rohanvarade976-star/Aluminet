import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import useAuthStore from "../features/auth/store";
import { ROLES } from "../constants/roles";
import Layout from "../components/layout/Layout";
import Spinner from "../components/ui/Spinner";
import Login from "../features/auth/pages/Login";
import Register from "../features/auth/pages/Register";
import VerifyEmail from "../features/auth/pages/VerifyEmail";
import ForgotPassword from "../features/auth/pages/ForgotPassword";
import ResetPassword from "../features/auth/pages/ResetPassword";
import StudentDashboard from "../features/dashboard/pages/StudentDashboard";
import AlumniDashboard from "../features/dashboard/pages/AlumniDashboard";
import AdminDashboard from "../features/dashboard/pages/AdminDashboard";
import FindMentor from "../features/mentorship/pages/FindMentor";
import MySessions from "../features/mentorship/pages/MySessions";
import EventList from "../features/events/pages/EventList";
import EventDetail from "../features/events/pages/EventDetail";
import CreateEvent from "../features/events/pages/CreateEvent";
import Forum from "../features/forum/pages/Forum";
import ThreadDetail from "../features/forum/pages/ThreadDetail";
import ChatPage from "../features/chat/pages/ChatPage";
import ViewProfile from "../features/profile/pages/ViewProfile";
import EditProfile from "../features/profile/pages/EditProfile";
import ChatBot from "../features/ai/components/ChatBot";
import JobRecommendations from "../features/ai/pages/JobRecommendations";
import ResumeAnalyzer from "../features/ai/pages/ResumeAnalyzer";
import VerifyMe from "../features/verification/pages/VerifyMe";
import AdminVerify from "../features/verification/pages/AdminVerify";
import JobsBoard from "../features/jobs/pages/JobsBoard";
import JobDetail from "../features/jobs/pages/JobDetail";
import SearchPage from "../features/search/pages/SearchPage";
import StudyGroups from "../features/study-groups/pages/StudyGroups";
import NotificationsPage from "../features/notifications/pages/NotificationsPage";
import AchievementsPage from "../features/achievements/pages/AchievementsPage";
import SkillGap from "../features/ai/pages/SkillGap";
import InterviewPrep from "../features/ai/pages/InterviewPrep";

// Sends visitors who are not logged in to /login, and users without one of `roles` to their dashboard
export const ProtectedRoute = ({ children, roles }) => {
  const { user, loading } = useAuthStore();
  if (loading) return <Spinner full />;
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/dashboard" replace />;
  return children;
};

// One URL (/dashboard), a different dashboard per role
const DashboardRouter = () => {
  const { user } = useAuthStore();
  if (user?.role === "admin") return <AdminDashboard />;
  if (user?.role === "alumni") return <AlumniDashboard />;
  return <StudentDashboard />;
};

export default function AppRouter() {
  const { user } = useAuthStore();

  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/verify-email/:token" element={<VerifyEmail />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password/:token" element={<ResetPassword />} />
        <Route path="/" element={<ProtectedRoute><Layout /></ProtectedRoute>}>
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="dashboard" element={<DashboardRouter />} />
          <Route path="mentors" element={<ProtectedRoute roles={[ROLES.STUDENT]}><FindMentor /></ProtectedRoute>} />
          <Route path="sessions" element={<MySessions />} />
          <Route path="events" element={<EventList />} />
          <Route path="events/create" element={<ProtectedRoute roles={["alumni","admin"]}><CreateEvent /></ProtectedRoute>} />
          <Route path="events/:id" element={<EventDetail />} />
          <Route path="forum" element={<Forum />} />
          <Route path="forum/:id" element={<ThreadDetail />} />
          <Route path="chat" element={<ChatPage />} />
          <Route path="chat/:room" element={<ChatPage />} />
          <Route path="profile/:id" element={<ViewProfile />} />
          <Route path="profile/edit" element={<EditProfile />} />
          <Route path="ai-jobs" element={<ProtectedRoute roles={[ROLES.STUDENT]}><JobRecommendations /></ProtectedRoute>} />
          <Route path="resume" element={<ProtectedRoute roles={[ROLES.STUDENT]}><ResumeAnalyzer /></ProtectedRoute>} />
          <Route path="skill-gap" element={<ProtectedRoute roles={[ROLES.STUDENT]}><SkillGap /></ProtectedRoute>} />
          <Route path="interview-prep" element={<ProtectedRoute roles={[ROLES.STUDENT]}><InterviewPrep /></ProtectedRoute>} />
          <Route path="verify" element={<ProtectedRoute roles={[ROLES.STUDENT, ROLES.ALUMNI]}><VerifyMe /></ProtectedRoute>} />
          <Route path="admin/verify" element={<ProtectedRoute roles={["admin"]}><AdminVerify /></ProtectedRoute>} />
          <Route path="search" element={<SearchPage />} />
          <Route path="jobs" element={<JobsBoard />} />
          <Route path="jobs/:id" element={<JobDetail />} />
          <Route path="study-groups" element={<StudyGroups />} />
          <Route path="notifications" element={<NotificationsPage />} />
          <Route path="achievements" element={<AchievementsPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
      {user && [ROLES.STUDENT, ROLES.ALUMNI].includes(user.role) && <ChatBot />}
    </BrowserRouter>
  );
}
