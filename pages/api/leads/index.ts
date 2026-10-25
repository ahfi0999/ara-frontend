import { backendApi } from '../../../lib/backend-api';
export default backendApi('/api/lms/leads', ['GET', 'POST'], { timeoutMs: 60000 });
