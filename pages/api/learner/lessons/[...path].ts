import type { NextApiRequest, NextApiResponse } from 'next';
import { backendApi } from '../../../../lib/backend-api';

export default function handler(req: NextApiRequest, res: NextApiResponse) {
  const parts = req.query.path;
  if (!Array.isArray(parts) || !/^\d+$/.test(parts[0]) || parts[1] !== 'playback' ||
      (parts.length !== 2 && !(parts.length === 3 && parts[2] === 'session'))) {
    return res.status(404).json({ message: 'Not found' });
  }
  return backendApi(`/api/lms/trainee/lessons/${parts.join('/')}`, parts.length === 3 ? ['POST'] : ['GET', 'POST'])(req, res);
}
