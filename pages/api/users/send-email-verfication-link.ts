import { backendApi } from '../../../lib/backend-api';
export default backendApi('/api/lms/users/send-email-verfication-link', ['PUT'], { timeoutMs: 60000 });
