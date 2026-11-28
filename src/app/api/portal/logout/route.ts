// Client portal sign-out
import * as dvp from '@/lib/dvp/api';
export const dynamic = 'force-dynamic';
export const POST = () => dvp.portalLogout();
