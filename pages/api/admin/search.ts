import { backendApi } from '../../../lib/backend-api';
export default backendApi(
  (req) => '/api/lms/admin/search?' + new URLSearchParams({ q: String(req.query.q || '') }),
  ['GET']
);
