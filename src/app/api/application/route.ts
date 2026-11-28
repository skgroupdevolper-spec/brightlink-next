// Applications from the website's apply page (old address, same answers)
import * as dvp from '@/lib/dvp/api';
export const dynamic = 'force-dynamic';
export const POST = (req: Request) => dvp.application(req);
