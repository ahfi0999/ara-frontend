import { backendApi } from '../../lib/backend-api';
export const config = { api: { bodyParser: false } };
export default backendApi('/api/lms/me/profile', ['PUT'], { multipart: true });
