import { backendApi } from '../../../lib/backend-api';

export default backendApi(req => `/api/lms/modules/${encodeURIComponent(String(req.query.moduleId))}`, ['PUT', 'DELETE']);
