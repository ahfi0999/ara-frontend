import { backendApi } from '../../../../lib/backend-api';
export default backendApi(req => `/api/lms/email-logs/${encodeURIComponent(String(req.query.id))}/resend`, ['POST'], { timeoutMs: 120000 });
