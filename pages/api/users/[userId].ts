import { backendApi } from '../../../lib/backend-api';

export default backendApi(
  (req) => `/api/lms/users/${encodeURIComponent(String(req.query.userId || ''))}`,
  ['PATCH', 'DELETE']
);
