import { backendApi } from '../../../lib/backend-api';
export default backendApi('/api/lms/zoom/sessions', ['POST'], { timeoutMs: 60000 });
