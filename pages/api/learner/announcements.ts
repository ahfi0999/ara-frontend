import { backendApi } from '../../../lib/backend-api';

/** Announcements from the trainers of the learner's current batches. */
export default backendApi('/api/lms/trainee/announcements', ['GET']);
