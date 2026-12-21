import { prepareDirectUpload } from './direct-upload';

describe('direct S3 uploads', () => {
  const originalFetch = global.fetch;
  const originalLocation = window.location;
  beforeEach(() => {
    Object.defineProperty(window, 'location', { configurable: true, value: new URL('https://lms.example.com') });
  });
  afterEach(() => {
    global.fetch = originalFetch;
    Object.defineProperty(window, 'location', { configurable: true, value: originalLocation });
  });

  it.each(['localhost', '127.0.0.1', '[::1]'])('keeps local course uploads authenticated and same-origin on %s', async hostname => {
    Object.defineProperty(window, 'location', { configurable: true, value: new URL(`http://${hostname}:3000`) });
    global.fetch = jest.fn();
    const data = new FormData();
    const picture = new File(['image'], 'course.png', { type: 'image/png' });
    data.append('picture', picture);
    data.append('title', 'Local demo course');
    expect(await prepareDirectUpload('/api/training-programs', 'post', data)).toBe(data);
    expect(data.get('picture')).toBe(picture);
    expect(global.fetch).not.toHaveBeenCalled();
  });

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
    await expect(prepareDirectUpload('/api/attachments', 'post', data)).rejects.toThrow('notes.pdf could not be uploaded');
    expect(data.has('attachmentTicket')).toBe(false);
  });

  it('gives forms a readable reason when the browser blocks the storage upload', async () => {
    global.fetch = jest.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ upload: { url: 'https://bucket.example', fields: {} }, ticket: 'ticket' }) })
      .mockRejectedValueOnce(new TypeError('Failed to fetch'));
    const data = new FormData();
    data.append('picture', new File(['image'], 'course.png', { type: 'image/png' }));
    await expect(prepareDirectUpload('/api/training-programs', 'post', data)).rejects.toMatchObject({
      response: { data: { message: 'course.png could not be uploaded. Please try again.' } },
    });
  });

  it('passes the size limit message to the form', async () => {
    global.fetch = jest.fn().mockResolvedValueOnce({ ok: false, status: 413, json: async () => ({ message: 'File must be 10 MB or smaller' }) });
    const data = new FormData();
    data.append('picture', new File(['image'], 'course.png', { type: 'image/png' }));
    await expect(prepareDirectUpload('/api/training-programs', 'post', data)).rejects.toMatchObject({
      response: { status: 413, data: { message: 'File must be 10 MB or smaller' } },
    });
  });

  it('leaves CSV imports on their existing small-file validation path', async () => {
    global.fetch = jest.fn();
    const data = new FormData();
    data.append('csv', new File(['email'], 'users.csv'));
    expect(await prepareDirectUpload('/api/users/import', 'post', data)).toBe(data);
    expect(global.fetch).not.toHaveBeenCalled();
  });
});
