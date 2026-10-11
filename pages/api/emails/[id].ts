import { backendApi } from '../../../lib/backend-api';
export default backendApi(req => {
  const query = new URLSearchParams({ folder: String(req.query.folder || 'inbox') });
  if (req.query.accountId && req.query.accountId !== '0') query.set('accountId', String(req.query.accountId));
  if (req.query.page) query.set('page', String(req.query.page));
  return `/api/lms/emails/${encodeURIComponent(String(req.query.id))}` + '?' + query;
}, ['GET','PATCH','DELETE'], { timeoutMs: 120000 });
