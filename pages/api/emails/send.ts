import { backendApi } from '../../../lib/backend-api';
export default backendApi('/api/lms/emails/send', ['POST'], { timeoutMs: 120000 });
