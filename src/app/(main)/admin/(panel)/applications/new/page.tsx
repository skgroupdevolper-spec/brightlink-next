import { prisma } from '@/lib/db';
import NewApplication from '@/components/admin/NewApplication';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'New application' };

export default async function Page({ searchParams }: { searchParams: Promise<{ lead?: string }> }) {
  const { lead: leadId } = await searchParams;
  const services = (await prisma.service.findMany({ where: { active: true }, select: { title: true }, orderBy: [{ category: 'asc' }, { order: 'asc' }] })).map((x) => x.title);
  // "Create application" on an enquiry: the form starts with the enquiry's details
  const lead = leadId ? await prisma.lead.findUnique({ where: { id: leadId } }) : null;
  const list = services.length ? services : ['UAE Golden Visa'];
  if (lead?.service && !list.includes(lead.service)) list.unshift(lead.service);
  return (
    <NewApplication
      services={list}
      lead={lead ? { id: lead.id, name: lead.name, phone: lead.phone || '', email: lead.email || '', nationality: lead.nationality || '', service: lead.service || '', notes: lead.message || '' } : undefined}
    />
  );
}
