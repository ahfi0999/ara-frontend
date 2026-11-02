import { backendApi } from '../../../lib/backend-api';
export default backendApi(
  (req) => {
    const parts = Array.isArray(req.query.path) ? req.query.path : [];
    return '/api/lms/leads/' + parts.map(encodeURIComponent).join('/');
  },
  ['GET', 'PUT', 'POST', 'PATCH'],
  { timeoutMs: 120000 }
);
