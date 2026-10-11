import { backendApi } from '../../../lib/backend-api';
/** Cookie boundary only: FastAPI verifies the token and resolves the CRM tenant/user. */
export default backendApi('/api/lead-management/identity', ['GET']);
