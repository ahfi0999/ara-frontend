import { backendApi } from '../../../../lib/backend-api';
export default backendApi(req => `/api/lms/crm/${encodeURIComponent(String(req.query.crmId))}/activity`, ['GET']);
