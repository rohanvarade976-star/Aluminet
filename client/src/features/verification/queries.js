import { verificationApi } from './api';
import { qk } from '../../lib/queryKeys';

export const myVerificationQuery = () => ({
  queryKey: qk.verification.mine(),
  queryFn: () => verificationApi.getMyStatus().then(r => r.data.verif),
});
export const verificationsQuery = (status) => ({
  queryKey: qk.admin.verifications(status),
  queryFn: () => verificationApi.getAll(status).then(r => r.data),
});
