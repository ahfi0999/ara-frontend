import { backendApi } from '../../../../lib/backend-api';
export default backendApi(req => `/api/lms/training-programs/${encodeURIComponent(String(req.query.trainingProgramId))}/bulk-enroll`, ['POST'], { timeoutMs: 120000 });
