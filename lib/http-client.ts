import axios from 'axios';
import { prepareDirectUpload } from './direct-upload';

const http = axios.create();
http.interceptors.request.use(async (config) => {
  if (typeof window !== 'undefined' && config.data instanceof FormData) {
    config.data = await prepareDirectUpload(config.url || '', (config.method || 'get').toLowerCase(), config.data);
    // Let the browser include the multipart boundary for the metadata-only body.
    config.headers.delete('Content-Type');
  }
  return config;
});

export default http;
