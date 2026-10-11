import { backendApi } from '../../../lib/backend-api';
export default backendApi(req => `/api/lms/attachments/${encodeURIComponent(String(req.query.attachmentId))}`, ['DELETE']);
