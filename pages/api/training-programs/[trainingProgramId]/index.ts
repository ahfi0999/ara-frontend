import { backendApi } from '../../../../lib/backend-api';
export const config = { api: { bodyParser: false } };
export default backendApi(req => `/api/lms/training-programs/${encodeURIComponent(String(req.query.trainingProgramId))}`, ['PUT', 'DELETE'], { multipart: true });
