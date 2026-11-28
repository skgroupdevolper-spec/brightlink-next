// Contact form and WhatsApp clicks (old address, same answers)
import * as dvp from '@/lib/dvp/api';
export const dynamic = 'force-dynamic';
export const POST = (req: Request) => dvp.lead(req);
