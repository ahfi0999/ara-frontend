import { backendApi } from '../../../lib/backend-api';
export const config = { api: { bodyParser: false } };
export default backendApi('/api/lms/training-programs', ['POST'], { multipart: true });
