import { backendApi } from '../../../lib/backend-api';

export default backendApi(
  (req) => {
    const query = new URLSearchParams({ folder: String(req.query.folder || 'inbox') });
    if (req.query.accountId && req.query.accountId !== '0') {
      query.set('accountId', String(req.query.accountId));
    }
    if (req.query.page) {
      query.set('page', String(req.query.page));
    }
    if (req.query.q) {
      query.set('q', String(req.query.q).slice(0, 200));
    }
    return `/api/lms/emails/list?${query}`;
  },
  ['GET'],
  { timeoutMs: 120000 }
);
