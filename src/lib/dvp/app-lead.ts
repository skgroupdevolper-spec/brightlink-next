// Every online application also gets its line in Admin → Leads & enquiries ("Online application", converted),
// which the enquiry board links to the client file ("Open application").
import type { Application } from '@prisma/client';
import { prisma } from '@/lib/db';

type AppLike = Pick<Application, 'refNo' | 'fullName' | 'email' | 'phone' | 'nationality' | 'service'>;

export async function applicationLead(app: AppLike, details: (string | false | null | undefined | 0)[] = []) {
  await prisma.lead
    .create({
      data: {
        name: app.fullName,
        email: app.email,
        phone: app.phone,
        nationality: app.nationality,
        service: app.service,
        message: [`Online application: ${app.service} · ${app.refNo}`, ...details].filter(Boolean).join('\n'),
        source: 'Online application',
        status: 'converted',
        seen: true,
      },
    })
    .catch((e) => console.error('[lead] online application', (e as Error).message));
}
