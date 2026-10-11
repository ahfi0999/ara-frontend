import { Remarkable } from 'remarkable';
import { backendApi } from '../../../lib/backend-api';
const markdown = new Remarkable({ html: false });
// Markdown rendering belongs to presentation; FastAPI owns authorization, limits and AI calls.
export default backendApi('/api/lms/utils/fiona-ai', ['POST'], { timeoutMs: 70000, mapResponse: (data) => ({ answer: markdown.render((data as { answer: string }).answer) }) });
