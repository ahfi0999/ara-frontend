import { nativeJob } from '@crm/lib/native-job';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const handler = (request: Request) => nativeJob(request, 'campaigns');
export { handler as GET, handler as POST };
