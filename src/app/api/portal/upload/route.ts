// Client portal: send a missing document
import * as dvp from '@/lib/dvp/api';
export const dynamic = 'force-dynamic';
export const POST = (req: Request) => dvp.portalUpload(req);
