import { backendApi } from '../../../lib/backend-api';

/** Admin -> Setup -> AI: status, connect or switch provider (tested before saving), disconnect. */
export default backendApi('/api/lms/ai', ['GET', 'PUT', 'DELETE'], { timeoutMs: 60000 });
