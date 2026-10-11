import { backendApi } from '../../../lib/backend-api';
export default backendApi(req => '/api/lms/email-logs?' + new URLSearchParams({page: String(req.query.page || 1), limit: String(req.query.limit || 20), status: String(req.query.status || 'ALL'), search: String(req.query.search || ''), template: String(req.query.template || '')}), ['GET']);
