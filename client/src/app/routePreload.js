import * as pages from './pages';
import { navGroups } from '../constants/navItems';

// URL -> the page chunk(s) it needs. A path with ":" matches any value there.
const ROUTES = [
  ['/dashboard', (role) => [role === 'admin' ? pages.AdminDashboard : role === 'alumni' ? pages.AlumniDashboard : pages.StudentDashboard]],
  ['/mentors', () => [pages.FindMentor]],
  ['/sessions', () => [pages.MySessions]],
  ['/events/create', () => [pages.CreateEvent]],
  ['/events/:id', () => [pages.EventDetail]],
  ['/events', () => [pages.EventList]],
  ['/forum/:id', () => [pages.ThreadDetail]],
  ['/forum', () => [pages.Forum]],
  ['/chat', () => [pages.ChatPage]],
  ['/profile/edit', () => [pages.EditProfile]],
  ['/profile/:id', () => [pages.ViewProfile]],
  ['/ai-jobs', () => [pages.JobRecommendations]],
  ['/resume', () => [pages.ResumeAnalyzer]],
  ['/skill-gap', () => [pages.SkillGap]],
  ['/interview-prep', () => [pages.InterviewPrep]],
  ['/verify', () => [pages.VerifyMe]],
  ['/admin/verify', () => [pages.AdminVerify]],
  ['/search', () => [pages.SearchPage]],
  ['/jobs/:id', () => [pages.JobDetail]],
  ['/jobs', () => [pages.JobsBoard]],
  ['/study-groups', () => [pages.StudyGroups]],
  ['/notifications', () => [pages.NotificationsPage]],
  ['/achievements', () => [pages.AchievementsPage]],
];

const matches = (pattern, path) => {
  const a = pattern.split('/'); const b = path.split('?')[0].split('/');
  return a.length === b.length && a.every((seg, i) => seg.startsWith(':') || seg === b[i]);
};

// Start downloading the chunk for a URL (hover/focus on a link). Unknown URLs are ignored.
export function preloadRoute(path, role) {
  if (!path) return;
  const hit = ROUTES.find(([pattern]) => matches(pattern, path));
  hit?.[1](role).forEach(p => p.preload());
}

// After the first page is up, fetch the rest of the current role's menu while the browser is idle.
export function preloadNavForRole(role) {
  const paths = (navGroups[role] || []).flatMap(g => g.items.map(i => i.to));
  const run = () => paths.forEach(p => preloadRoute(p, role));
  if (typeof window.requestIdleCallback === 'function') {
    const id = window.requestIdleCallback(run, { timeout: 4000 });
    return () => window.cancelIdleCallback?.(id);
  }
  const id = setTimeout(run, 1500);
  return () => clearTimeout(id);
}
