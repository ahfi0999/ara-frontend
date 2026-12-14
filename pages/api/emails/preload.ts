import { backendApi } from '../../../lib/backend-api';

// A few messages fetched ahead of time; the server does not mark them as read.
export default backendApi(
  (req) => {
    const query = new URLSearchParams({
      folder: String(req.query.folder || 'inbox'),
      uids: String(req.query.uids || ''),
    });
    if (req.query.accountId && req.query.accountId !== '0') {
      query.set('accountId', String(req.query.accountId));
    }
    return `/api/lms/emails/preload?${query}`;
  },
  ['GET'],
  { timeoutMs: 120000 }
);
