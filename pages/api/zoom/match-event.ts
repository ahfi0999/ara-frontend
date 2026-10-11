import { backendApi } from '../../../lib/backend-api';
export default backendApi('/api/lms/zoom/match-event', ['POST'], { timeoutMs: 60000 });
