import { backendApi } from '../../../lib/backend-api';
export const config = { api: { bodyParser: false } };
export default backendApi(req => `/api/lms/crm/${encodeURIComponent(String(req.query.crmId))}`, ['PUT','DELETE'], { multipart: true });
