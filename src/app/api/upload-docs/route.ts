// Documents from the apply page, sent before the application (old address, same answers)
import * as dvp from '@/lib/dvp/api';
export const dynamic = 'force-dynamic';
export const POST = (req: Request) => dvp.uploadDocs(req);
