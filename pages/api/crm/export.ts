import { backendApi } from '../../../lib/backend-api';
export default backendApi(req => '/api/lms/crm/export?' + new URLSearchParams({ search: String(req.query.search || ''), paymentStatus: String(req.query.paymentStatus || 'all'), status: String(req.query.status || 'all'), followUp: String(req.query.followUp || 'all') }), ['GET']);
