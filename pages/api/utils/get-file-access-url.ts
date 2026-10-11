import { backendApi } from '../../../lib/backend-api';
export default backendApi(req => `/api/lms/utils/get-file-access-url?fileUrl=${encodeURIComponent(String(req.query.fileUrl || ''))}`, ['GET']);
