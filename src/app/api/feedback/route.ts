// The website's feedback popup ("How was your experience with Brightlink?"): saved as an enquiry in Admin → Leads
import * as dvp from '@/lib/dvp/api';
export const dynamic = 'force-dynamic';
export const POST = (req: Request) => dvp.feedback(req);
