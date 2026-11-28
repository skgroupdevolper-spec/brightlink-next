// Client portal: one application
import * as dvp from '@/lib/dvp/api';
export const dynamic = 'force-dynamic';
export const GET = (req: Request) => dvp.portalApplication(req);
