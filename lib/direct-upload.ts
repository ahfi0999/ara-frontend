type Purpose = 'attachment' | 'program-create' | 'program-edit' | 'profile' | 'blob' | 'crm-proof';

export function uploadTarget(url: string, method: string): { field: string; purpose: Purpose } | null {
  if (url === '/api/attachments' && method === 'post') return { field: 'attachment', purpose: 'attachment' };
  if (url === '/api/utils/upload-blob' && method === 'post') return { field: 'attachment', purpose: 'blob' };
  if (url === '/api/training-programs' && method === 'post') return { field: 'picture', purpose: 'program-create' };
  if (/^\/api\/training-programs\/\d+$/.test(url) && method === 'put') return { field: 'picture', purpose: 'program-edit' };
  if (url === '/api/update-profile' && method === 'put') return { field: 'picture', purpose: 'profile' };
  if (/^\/api\/crm(?:\/\d+)?$/.test(url) && ['post', 'put'].includes(method)) return { field: 'proofOfPayment', purpose: 'crm-proof' };
  return null;
}

export async function prepareDirectUpload(url: string, method: string, data: FormData): Promise<FormData> {
  const target = uploadTarget(url, method);
  if (!target) return data;
  const file = data.get(target.field);
  if (!(file instanceof File)) {
    // Existing picture URLs are display values, not replacement file uploads.
    if (target.field === 'picture' && typeof file === 'string') data.delete(target.field);
    return data;
  }
  // Local development can use the authenticated multipart proxy without S3 browser CORS.
  // Hosted deployments keep direct uploads to avoid serverless request-size limits.
  if (process.env.NODE_ENV === 'development' && typeof window !== 'undefined' && ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname)) return data;
  const response = await fetch('/api/utils/upload-request', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ purpose: target.purpose, filename: file.name, size: file.size,
      contentType: file.type || 'application/octet-stream' }),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.message || 'Could not authorize file upload');
  const upload = new FormData();
  for (const [key, value] of Object.entries(result.upload.fields as Record<string, string>)) upload.append(key, value);
  upload.append('file', file);
  const stored = await fetch(result.upload.url, { method: 'POST', body: upload, credentials: 'omit' });
  if (!stored.ok) throw new Error('File upload failed. Please try again.');
  const next = new FormData();
  data.forEach((value, key) => { if (key !== target.field) next.append(key, value); });
  next.set(`${target.field}Ticket`, result.ticket);
  return next;
}
