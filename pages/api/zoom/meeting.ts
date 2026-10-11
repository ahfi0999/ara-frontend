import { backendApi } from '../../../lib/backend-api';
export default backendApi((req) => '/api/lms/zoom/meeting?' + new URLSearchParams({ accountId: String(req.query.accountId || ''), meetingId: String(req.query.meetingId || '') }), ['GET'], { timeoutMs: 60000 });
