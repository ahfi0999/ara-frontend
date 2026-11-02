import { backendApi } from '../../../../lib/backend-api';

export default backendApi(
  (req) => `/api/lms/trainer/announcements/${encodeURIComponent(String(req.query.announcementId))}`,
  ['DELETE']
);
