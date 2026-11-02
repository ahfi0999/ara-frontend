import { backendApi } from '../../../../lib/backend-api';

/** The learner's batch recordings; optional ?courseId= narrows to one course. */
export default backendApi((req) => {
  const course = Number(req.query.courseId);
  return '/api/lms/trainee/recordings' + (Number.isSafeInteger(course) && course > 0 ? `?courseId=${course}` : '');
}, ['GET']);
