import { aiApi } from './api';
import { qk } from '../../lib/queryKeys';

// Each answer costs an AI call: keep it for 10 minutes and never retry automatically
export const jobRecsQuery = () => ({
  queryKey: qk.ai.jobRecs(),
  queryFn: () => aiApi.getJobRecs().then(r => r.data), // { source, unavailable, jobs, boardJobs }
  // a real AI answer is kept 10 minutes; the "AI unavailable" answer is stale at once, so a revisit tries again
  staleTime: (query) => (query.state.data?.unavailable ? 0 : 10 * 60 * 1000),
  retry: false,
  refetchOnWindowFocus: false,
});

// The resume analysis saved on the server (null if there is none yet)
export const savedResumeQuery = () => ({
  queryKey: qk.ai.resume(),
  queryFn: () => aiApi.getResumeAnalysis().then(r => r.data.analysis || null),
});
