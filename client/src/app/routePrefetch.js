import { queryClient } from '../lib/queryClient';
import { prefetchPaged } from '../lib/usePagedList';
import { summaryQuery } from '../features/profile/queries';
import { jobsListArgs } from '../features/jobs/queries';
import { eventsListArgs, upcomingEventsQuery } from '../features/events/queries';
import { forumListArgs, recentPostsQuery } from '../features/forum/queries';
import { matchesQuery, mentorsListArgs, sessionsForDashboardQuery, sessionsListArgs } from '../features/mentorship/queries';
import { roomsQuery } from '../features/chat/queries';
import { myStudyGroupsQuery, studyGroupsListArgs } from '../features/study-groups/queries';
import { adminStatsQuery, adminUsersArgs, fraudLogsQuery } from '../features/dashboard/queries';
import { leaderboardQuery, myAchievementsQuery } from '../features/achievements/queries';
import { myVerificationQuery, verificationsQuery } from '../features/verification/queries';

// Main sidebar pages -> the data they open with. Each entry uses the SAME query definitions as the page, so what is
// prefetched is exactly what the page reads. A prefetch only fetches if the cached copy is missing or stale (older
// than a minute), so hovering a link again and again costs nothing.
const PREFETCH = {
  '/dashboard': (role) => (
    role === 'admin' ? [q(adminStatsQuery()), q(fraudLogsQuery()), p(...adminUsersArgs())]
    : role === 'alumni' ? [q(sessionsForDashboardQuery())]
    : [q(summaryQuery()), q(upcomingEventsQuery(3)), q(recentPostsQuery(3))]
  ),
  '/mentors': () => [q(matchesQuery()), p(...mentorsListArgs())],
  '/sessions': () => [p(...sessionsListArgs())],
  '/jobs': () => [p(...jobsListArgs({}))],
  '/events': () => [p(...eventsListArgs({}))],
  '/forum': () => [p(...forumListArgs({}))],
  '/chat': () => [q(roomsQuery())],
  '/study-groups': () => [p(...studyGroupsListArgs()), q(myStudyGroupsQuery())],
  '/achievements': (_role, userId) => [q(leaderboardQuery()), userId && q(myAchievementsQuery(userId))],
  '/verify': () => [q(myVerificationQuery())],
  '/admin/verify': () => [q(verificationsQuery('pending'))],
};

function q(options) { return queryClient.prefetchQuery(options); }
function p(key, loader) { return prefetchPaged(key, loader); }

// Called when a sidebar link is hovered or focused. Errors are ignored: this is only a head start.
export function prefetchRouteData(path, role, userId) {
  const build = PREFETCH[path];
  if (!build) return;
  Promise.allSettled(build(role, userId).filter(Boolean));
}
