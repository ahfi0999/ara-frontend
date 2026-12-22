import { backendApi } from '../../../lib/backend-api';

/** Admin -> Setup -> AI: the models a pasted key can use. */
export default backendApi('/api/lms/ai/models', ['POST'], { timeoutMs: 30000 });
