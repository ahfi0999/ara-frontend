import { backendApi } from '../../../lib/backend-api';

/** Zoom accounts, batches and trainers (used by the schedule dialog). */
export default backendApi('/api/lms/zoom/overview', ['GET'], { timeoutMs: 60000 });
