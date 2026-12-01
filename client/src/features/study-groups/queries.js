import { studyGroupApi } from './api';
import { qk } from '../../lib/queryKeys';

export const studyGroupsListArgs = () => [
  qk.studyGroups.list({}),
  async (page) => {
    const { data } = await studyGroupApi.getAll({ page, limit: 12 });
    return { items: data.groups || [], total: data.total, pages: data.pages };
  },
];

export const myStudyGroupsQuery = () => ({
  queryKey: qk.studyGroups.mine(),
  queryFn: () => studyGroupApi.getMine().then(r => r.data.groups || []),
});
