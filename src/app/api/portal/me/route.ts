// Client portal: account and applications
import * as dvp from '@/lib/dvp/api';
export const dynamic = 'force-dynamic';
export const GET = (req: Request) => dvp.portalMe(req);
