import { prepareDirectUpload } from './direct-upload';

describe('direct S3 uploads', () => {
  const originalFetch = global.fetch;
  afterEach(() => { global.fetch = originalFetch; });

  it('sends file bytes only to S3 and forwards a ticket with the record metadata', async () => {
    const fetchMock = jest.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ upload: { url: 'https://bucket.example', fields: { key: 'private/qa/file' } }, ticket: 'signed-ticket' }) })
      .mockResolvedValueOnce({ ok: true });
    global.fetch = fetchMock;
    const data = new FormData();
    const file = new File(['file content'], 'notes.pdf', { type: 'application/pdf' });
    data.append('attachment', file);
    data.append('title', 'Course notes');
    const result = await prepareDirectUpload('/api/attachments', 'post', data);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toMatchObject({ purpose: 'attachment', size: file.size });
    expect(fetchMock.mock.calls[1][0]).toBe('https://bucket.example');
    expect(fetchMock.mock.calls[1][1].body.get('file')).toBe(file);
    expect(result.get('attachment')).toBeNull();
    expect(result.get('attachmentTicket')).toBe('signed-ticket');
    expect(result.get('title')).toBe('Course notes');
  });

  it('does not submit record metadata when the storage upload fails', async () => {
    global.fetch = jest.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ upload: { url: 'https://bucket.example', fields: {} }, ticket: 'ticket' }) })
      .mockResolvedValueOnce({ ok: false });
    const data = new FormData();
    data.append('attachment', new File(['file'], 'notes.pdf'));
    await expect(prepareDirectUpload('/api/attachments', 'post', data)).rejects.toThrow('File upload failed');
    expect(data.has('attachmentTicket')).toBe(false);
  });

  it('leaves CSV imports on their existing small-file validation path', async () => {
    global.fetch = jest.fn();
    const data = new FormData();
    data.append('csv', new File(['email'], 'users.csv'));
    expect(await prepareDirectUpload('/api/users/import', 'post', data)).toBe(data);
    expect(global.fetch).not.toHaveBeenCalled();
  });
});
