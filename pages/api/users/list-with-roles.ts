import { backendApi } from '../../../lib/backend-api';
export default backendApi(
  (req) =>
    '/api/lms/users/list-with-roles?' +
    new URLSearchParams({
      page: String(req.query.page || 0),
      search: String(req.query.search || ''),
      role: String(req.query.role || ''),
      ...(req.query.status ? { status: String(req.query.status) } : {}),
    }),
  ['GET'],
  { timeoutMs: 60000 }
);
