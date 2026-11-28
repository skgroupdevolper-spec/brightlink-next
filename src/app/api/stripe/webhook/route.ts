// Stripe notifications at the website's old address: handled like /api/pay/webhook/stripe (signature checked).
import { POST as providerWebhook } from '@/app/api/pay/webhook/[provider]/route';

export const dynamic = 'force-dynamic';
export const POST = (req: Request) => providerWebhook(req, { params: Promise.resolve({ provider: 'stripe' }) });
