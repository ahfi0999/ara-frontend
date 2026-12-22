import { backendApi } from '../../lib/backend-api';

/** Course editor: suggested topic names for a lesson's Vimeo link, from what was said in the class. */
export default backendApi('/api/lms/topic-suggestions', ['POST'], { timeoutMs: 60000 });
