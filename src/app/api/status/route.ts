// Tracking page and chat: status by reference + last name
import * as dvp from '@/lib/dvp/api';
export const dynamic = 'force-dynamic';
export const GET = (req: Request) => dvp.status(req);
