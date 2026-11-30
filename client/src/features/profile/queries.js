import { userApi } from './api';
import { qk } from '../../lib/queryKeys';

// The student dashboard numbers, top matches, next session and recommended jobs: one request
export const summaryQuery = () => ({
  queryKey: qk.me.summary(),
  queryFn: () => userApi.getSummary().then(r => r.data),
});

export const profileQuery = (id) => ({
  queryKey: qk.users.profile(id),
  queryFn: () => userApi.getProfile(id).then(r => r.data.user),
});
