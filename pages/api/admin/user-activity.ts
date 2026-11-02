import { backendApi } from '../../../lib/backend-api';
export default backendApi(
  (req) =>
    `/api/lms/admin/user-activity?${new URLSearchParams({
      userId: String(req.query.userId || ''),
      ...(req.query.before ? { before: String(req.query.before) } : {}),
    })}`,
  ['GET']
);
