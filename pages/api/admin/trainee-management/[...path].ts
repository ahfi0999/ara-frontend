import { backendApi } from '../../../../lib/backend-api';
export default backendApi(
  (req) =>
    `/api/lms/admin/trainee-management/${(Array.isArray(req.query.path) ? req.query.path : [])
      .map(encodeURIComponent)
      .join('/')}`,
  ['PUT', 'POST', 'PATCH']
);
