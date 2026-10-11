import { backendApi } from '../../../lib/backend-api';
export default backendApi('/api/lms/users/roles', ['GET'], { timeoutMs: 60000 });
