import { backendApi } from '../../../../lib/backend-api';

/** The signed-in trainer's batches with trainees, sessions and saved attendance. */
export default backendApi('/api/lms/trainer/batches', ['GET']);
