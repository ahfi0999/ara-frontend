import { backendApi } from '../../../../lib/backend-api';

export default backendApi(
  (req) => `/api/lms/trainee/recordings/${encodeURIComponent(String(req.query.recordingId))}`,
  ['GET']
);
