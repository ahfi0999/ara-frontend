import { backendApi } from '../../../../lib/backend-api';

/** Check every connected Zoom account for new cloud recordings now. */
export default backendApi('/api/lms/zoom/recordings/sync', ['POST'], { timeoutMs: 120000 });
