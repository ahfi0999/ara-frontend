import { backendApi } from '../../../lib/backend-api';
export default backendApi('/api/lms/users/password-reset', ['POST'], { timeoutMs: 60000 });
