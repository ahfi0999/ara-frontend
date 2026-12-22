import { backendApi } from '../../../lib/backend-api';

/** Zoom class attendance: GET accounts, POST classes | report | export | export-range (Excel). */
const ALLOWED = ['accounts', 'classes', 'report', 'export', 'export-range'];

export default backendApi(
  (req) => {
    const parts = Array.isArray(req.query.path) ? req.query.path : [];
    const name = parts.length === 1 && ALLOWED.includes(parts[0]) ? parts[0] : 'unknown';
    return `/api/lms/zoom-attendance/${name}`;
  },
  ['GET', 'POST'],
  { timeoutMs: 55000 }
);
