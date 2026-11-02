import { backendApi } from '../../../../lib/backend-api';

/** Ready class recordings that can be used as a lesson video in this course. */
export default backendApi(
  (req) => `/api/lms/training-programs/${encodeURIComponent(String(req.query.trainingProgramId))}/lesson-recordings`,
  ['GET']
);
