import { backendApi } from '../../../lib/backend-api';
export default backendApi(
  (req) => {
    const parts = Array.isArray(req.query.path) ? req.query.path : [];
    return (
      '/api/lms/batch-workflow' +
      (parts.length ? '/' + parts.map(encodeURIComponent).join('/') : '')
    );
  },
  ['GET', 'POST', 'PUT'],
  { timeoutMs: 120000 }
);
