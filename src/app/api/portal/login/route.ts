// Client portal sign-in (/portal-login)
import * as dvp from '@/lib/dvp/api';
export const dynamic = 'force-dynamic';
export const POST = (req: Request) => dvp.portalLogin(req);
