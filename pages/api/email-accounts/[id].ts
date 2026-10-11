import { backendApi } from '../../../lib/backend-api';
export default backendApi(req => `/api/lms/email-accounts/${encodeURIComponent(String(req.query.id))}`, ['PATCH','DELETE']);
