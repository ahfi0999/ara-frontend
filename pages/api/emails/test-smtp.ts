import { backendApi } from '../../../lib/backend-api';
export default backendApi('/api/lms/emails/test-smtp', ['GET'], { timeoutMs: 120000 });
