import { backendApi } from '../../../lib/backend-api';

/** Admin -> Setup -> Vimeo: status, connect/switch account, embed domains. */
export default backendApi('/api/lms/vimeo', ['GET', 'PUT'], { timeoutMs: 60000 });
