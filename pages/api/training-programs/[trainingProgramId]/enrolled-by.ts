import { backendApi } from '../../../../lib/backend-api';
export default backendApi(req => `/api/lms/training-programs/${encodeURIComponent(String(req.query.trainingProgramId))}/enrolled-by` + `?page=${encodeURIComponent(String(req.query.page || 0))}`, ['GET']);
