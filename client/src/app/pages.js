import lazyPage from './lazyPage';

// Every page behind the layout is its own chunk, loaded when first visited (or preloaded earlier, see routePreload.js).
export const StudentDashboard = lazyPage(() => import('../features/dashboard/pages/StudentDashboard'));
export const AlumniDashboard = lazyPage(() => import('../features/dashboard/pages/AlumniDashboard'));
export const AdminDashboard = lazyPage(() => import('../features/dashboard/pages/AdminDashboard'));
export const FindMentor = lazyPage(() => import('../features/mentorship/pages/FindMentor'));
export const MySessions = lazyPage(() => import('../features/mentorship/pages/MySessions'));
export const EventList = lazyPage(() => import('../features/events/pages/EventList'));
export const EventDetail = lazyPage(() => import('../features/events/pages/EventDetail'));
export const CreateEvent = lazyPage(() => import('../features/events/pages/CreateEvent'));
export const Forum = lazyPage(() => import('../features/forum/pages/Forum'));
export const ThreadDetail = lazyPage(() => import('../features/forum/pages/ThreadDetail'));
export const ChatPage = lazyPage(() => import('../features/chat/pages/ChatPage'));
export const ViewProfile = lazyPage(() => import('../features/profile/pages/ViewProfile'));
export const EditProfile = lazyPage(() => import('../features/profile/pages/EditProfile'));
export const JobRecommendations = lazyPage(() => import('../features/ai/pages/JobRecommendations'));
export const ResumeAnalyzer = lazyPage(() => import('../features/ai/pages/ResumeAnalyzer'));
export const SkillGap = lazyPage(() => import('../features/ai/pages/SkillGap'));
export const InterviewPrep = lazyPage(() => import('../features/ai/pages/InterviewPrep'));
export const VerifyMe = lazyPage(() => import('../features/verification/pages/VerifyMe'));
export const AdminVerify = lazyPage(() => import('../features/verification/pages/AdminVerify'));
export const JobsBoard = lazyPage(() => import('../features/jobs/pages/JobsBoard'));
export const JobDetail = lazyPage(() => import('../features/jobs/pages/JobDetail'));
export const SearchPage = lazyPage(() => import('../features/search/pages/SearchPage'));
export const StudyGroups = lazyPage(() => import('../features/study-groups/pages/StudyGroups'));
export const NotificationsPage = lazyPage(() => import('../features/notifications/pages/NotificationsPage'));
export const AchievementsPage = lazyPage(() => import('../features/achievements/pages/AchievementsPage'));
