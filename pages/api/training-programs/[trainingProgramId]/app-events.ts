import { backendApi } from '../../../../lib/backend-api';
export default backendApi(req => `/api/lms/training-programs/${encodeURIComponent(String(req.query.trainingProgramId))}/app-events` + `?type=${encodeURIComponent(String(req.query.type || ""))}`, ['GET']);
