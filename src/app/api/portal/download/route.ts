// Client portal: a document the team shared
import * as dvp from '@/lib/dvp/api';
export const dynamic = 'force-dynamic';
export const GET = (req: Request) => dvp.portalDownload(req);
