import { backendApi } from '../../../../../lib/backend-api';

export default backendApi(
  (req) => `/api/lms/trainer/batches/${encodeURIComponent(String(req.query.batchId))}/announcements`,
  ['GET', 'POST']
);
