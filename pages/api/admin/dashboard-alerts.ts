import { backendApi } from '../../../lib/backend-api';
export default backendApi('/api/lms/admin/dashboard-alerts', ['GET'], { timeoutMs: 60000 });
