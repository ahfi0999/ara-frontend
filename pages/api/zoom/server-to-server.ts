import { backendApi } from '../../../lib/backend-api';

/** Connect a Zoom account with its own Server-to-Server app keys (stored encrypted by the backend). */
export default backendApi('/api/lms/zoom/accounts/server-to-server', ['POST'], { timeoutMs: 60000 });
