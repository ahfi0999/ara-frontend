import { backendApi } from '../../../lib/backend-api';

export default backendApi('/api/lms/admin/trainers', ['GET', 'PUT'], { timeoutMs: 60000 });
