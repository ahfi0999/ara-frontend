import { backendApi } from '../../../lib/backend-api';

/** Admin -> Setup -> Vimeo: what is stored in Vimeo (totals, folders, latest videos, sync status). */
export default backendApi('/api/lms/vimeo/library', ['GET'], { timeoutMs: 60000 });
