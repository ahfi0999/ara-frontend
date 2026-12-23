import { backendApi } from '../../../lib/backend-api';

/** Admin -> Setup -> AI: ask the saved provider for a one-word answer. */
export default backendApi('/api/lms/ai/test', ['POST'], { timeoutMs: 45000 });
