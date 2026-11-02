import { backendApi } from '../../../../lib/backend-api';
export default backendApi(
  (req) =>
    `/api/lms/admin/trainee-management?${new URLSearchParams({
      email: String(req.query.email || ''),
    })}`,
  ['GET']
);
