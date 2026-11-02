import { backendApi } from '../../../../../lib/backend-api';

/** Create a recurring Zoom meeting for the batch and save its classes. */
export default backendApi(
  (req) => `/api/lms/zoom/batches/${encodeURIComponent(String(req.query.batchId))}/schedule`,
  ['POST'],
  { timeoutMs: 60000 }
);
