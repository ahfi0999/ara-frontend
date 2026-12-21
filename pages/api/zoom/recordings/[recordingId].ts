import { backendApi } from '../../../../lib/backend-api';

export default backendApi(
  (req) => `/api/lms/zoom/recordings/${encodeURIComponent(String(req.query.recordingId))}`,
  ['PATCH', 'DELETE']
);
