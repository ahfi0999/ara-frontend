import { backendApi } from '../../../lib/backend-api';
export const config = { api: { bodyParser: false } };
export default backendApi('/api/lms/users/import', ['POST'], { multipart: true, timeoutMs: 600000 });
