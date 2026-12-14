// One place for every query key. A key is an array; invalidating a prefix refreshes everything under it:
//   queryClient.invalidateQueries({ queryKey: qk.jobs.all() })   -> every jobs list and every job detail
// Filters go inside the key, so each filter combination is cached on its own.
export const qk = {
  me: {
    summary: () => ['me', 'summary'],
  },
  users: {
    all: () => ['users'],
    profile: (id) => ['users', 'profile', id],
  },
  mentors: {
    all: () => ['mentors'],
    matches: () => ['mentors', 'matches'],
    list: (filters = {}) => ['mentors', 'list', filters],
  },
  sessions: {
    all: () => ['sessions'],
    list: (filters = {}) => ['sessions', 'list', filters],
  },
  events: {
    all: () => ['events'],
    list: (filters = {}) => ['events', 'list', filters],
    detail: (id) => ['events', 'detail', id],
  },
  forum: {
    all: () => ['forum'],
    list: (filters = {}) => ['forum', 'list', filters],
    detail: (id) => ['forum', 'detail', id],
  },
  jobs: {
    all: () => ['jobs'],
    list: (filters = {}) => ['jobs', 'list', filters],
    detail: (id) => ['jobs', 'detail', id],
  },
  studyGroups: {
    all: () => ['studyGroups'],
    list: (filters = {}) => ['studyGroups', 'list', filters],
    mine: () => ['studyGroups', 'mine'],
    detail: (id) => ['studyGroups', 'detail', id],
  },
  notifications: {
    all: () => ['notifications'],
    list: (filters = {}) => ['notifications', 'list', filters],
    recent: () => ['notifications', 'recent'],
    unread: () => ['notifications', 'unread'],
  },
  chat: {
    all: () => ['chat'],
    rooms: () => ['chat', 'rooms'],
    messages: (room) => ['chat', 'messages', room],
  },
  admin: {
    all: () => ['admin'],
    stats: () => ['admin', 'stats'],
    users: (filters = {}) => ['admin', 'users', filters],
    fraud: () => ['admin', 'fraud'],
    verifications: (status) => ['admin', 'verifications', status],
  },
  verification: {
    mine: () => ['verification', 'mine'],
  },
  achievements: {
    all: () => ['achievements'],
    mine: (userId) => ['achievements', 'user', userId],
    leaderboard: () => ['achievements', 'leaderboard'],
  },
  search: {
    query: (q, limit) => ['search', q, limit],
  },
  ai: {
    jobRecs: () => ['ai', 'jobRecs'],
    resume: () => ['ai', 'resume'],
  },
};
