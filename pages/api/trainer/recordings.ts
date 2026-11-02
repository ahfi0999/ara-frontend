import { backendApi } from '../../../lib/backend-api';

/** Recordings of the trainer's batches; optional ?courseId= narrows to one course. */
export default backendApi((req) => {
  const course = Number(req.query.courseId);
  return '/api/lms/trainer/recordings' + (Number.isSafeInteger(course) && course > 0 ? `?courseId=${course}` : '');
}, ['GET']);
