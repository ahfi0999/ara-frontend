import { backendApi } from '../../../lib/backend-api';
export default backendApi('/api/lms/zoom/accounts', ['PATCH'], { timeoutMs: 60000 });
