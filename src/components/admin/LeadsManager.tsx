'use client';
// Admin → Leads & enquiries: one card per enquiry with WhatsApp / Email, "Create application" (or "Open application"
// when the enquiry has a client file), who it is assigned to, its status and a private note.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCheck, Download, MessageSquare, Plus, Search, Trash2 } from 'lucide-react';
import { SocialIcon } from '@/components/ui/Icon';
import { formatDateTime } from '@/lib/utils';
import { api, toast, Btn, Modal, PageTitle, Spinner, confirmDialog } from './ui';

type Lead = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  nationality: string | null;
  service: string | null;
  message: string | null;
  source: string | null;
  status: string;
  notes: string | null;
  seen: boolean;
  createdAt: string;
  assignee: string;
  app: { id: string; refNo: string } | null;
};
type Member = { email: string; name: string };

const STATUS: { v: string; label: string; pill: string }[] = [
  { v: 'new', label: 'New', pill: 'bg-amber-50 text-amber-800 ring-amber-200' },
  { v: 'contacted', label: 'Contacted', pill: 'bg-sky-50 text-sky-800 ring-sky-200' },
  { v: 'qualified', label: 'Qualified', pill: 'bg-violet-50 text-violet-800 ring-violet-200' },
  { v: 'converted', label: 'Converted', pill: 'bg-emerald-50 text-emerald-800 ring-emerald-200' },
  { v: 'closed', label: 'Closed', pill: 'bg-gray-100 text-gray-600 ring-gray-200' },
];
const statusOf = (v: string) => STATUS.find((s) => s.v === v) || STATUS[0];

const sourceLabel = (s?: string | null) => {
  const v = String(s || '').toLowerCase();
  if (v === 'chatbot') return 'website chat';
  if (v === 'portal') return 'client dashboard';
  if (v === 'website') return 'contact form';
  if (v.includes('old app')) return 'old website';
  return (s || 'website').replace(/\s*\(old system\)\s*/i, ' (old site)');
};

const goldBtn = 'inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-4 py-2.5 text-sm font-bold transition';
const BTN = {
  wa: `${goldBtn} bg-[#a91b20] text-white shadow-sm hover:bg-[#90171b]`,
  app: `${goldBtn} bg-gradient-to-br from-[#e86468] via-[#ce2227] to-[#a91b20] text-[#2c2104] shadow-sm hover:brightness-105`,
  line: `${goldBtn} bg-white text-gray-800 ring-1 ring-gray-200 hover:bg-gray-50`,
  del: `${goldBtn} bg-white text-red-600 ring-1 ring-red-200 hover:bg-red-50`,
};

/** The message, with the website chat link as a small button */
function LeadMessage({ text }: { text?: string | null }) {
  const raw = String(text || '');
  const m = raw.match(/Chat:\s*(\/admin\/chatbot\?chat=[A-Za-z0-9_-]+)/);
  const clean = raw.replace(/\s*Chat:\s*\/admin\/chatbot\?chat=[A-Za-z0-9_-]+/, '').trim();
  if (!clean && !m) return null;
  return (
    <div className="mt-3 text-sm text-gray-600">
      {clean && <p className="line-clamp-3 whitespace-pre-line">{clean}</p>}
      {m && (
        <a href={m[1]} className="mt-1 inline-flex items-center gap-1 text-xs font-bold text-emerald-800 hover:underline">
          <MessageSquare className="h-3.5 w-3.5" /> Open the chat
        </a>
      )}
    </div>
  );
}

function LeadCard({ l, team, checked, onCheck, reload }: { l: Lead; team: Member[]; checked: boolean; onCheck: (v: boolean) => void; reload: () => void }) {
  const [who, setWho] = useState(l.assignee);
  const [status, setStatus] = useState(l.status);
  const [note, setNote] = useState(l.notes || '');
  const [busy, setBusy] = useState('');
  useEffect(() => {
    setWho(l.assignee);
    setStatus(l.status);
    setNote(l.notes || '');
  }, [l.assignee, l.status, l.notes]);
  const st = statusOf(l.status);
  const wa = String(l.phone || '').replace(/[^0-9]/g, '');

  async function run(kind: string, fn: () => Promise<unknown>, done: string) {
    setBusy(kind);
    try {
      await fn();
      toast(done);
      reload();
    } catch (e: any) {
      toast(e.message, 'error');
    } finally {
      setBusy('');
    }
  }
  const assign = () => run('assign', () => api('/api/admin/leads-board', 'POST', { action: 'assign', id: l.id, email: who }), who ? 'Assigned' : 'Unassigned');
  const save = () => run('save', () => api(`/api/admin/leads/${l.id}`, 'PUT', { status, notes: note, seen: true }), 'Saved');
  const del = () => confirmDialog(`Delete the enquiry of ${l.name}?`) && run('del', () => api('/api/admin/leads-board', 'POST', { action: 'delete', ids: [l.id] }), 'Enquiry deleted');

  return (
    <div className={`rounded-2xl bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] ring-1 transition md:p-6 ${checked ? 'ring-[#ce2227]' : 'ring-gray-200/70'} ${l.seen ? '' : 'border-l-4 border-l-[#ce2227]'}`}>
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <input type="checkbox" className="h-[18px] w-[18px] accent-[#a91b20]" checked={checked} onChange={(e) => onCheck(e.target.checked)} aria-label={`Select ${l.name}`} />
            <h3 className="text-lg font-bold text-gray-900">{l.name}</h3>
            <span className={`rounded-md px-2 py-0.5 text-xs font-bold ring-1 ${st.pill}`}>{st.label.toLowerCase()}</span>
            {!l.seen && <span className="rounded bg-red-500 px-1.5 py-0.5 text-[0.6rem] font-bold text-white">NEW</span>}
          </div>
          <p className="mt-1 text-sm text-gray-500">
            {formatDateTime(l.createdAt)} · from {sourceLabel(l.source)}
          </p>
        </div>
        <div className="flex flex-wrap items-start gap-2 lg:justify-end">
          {wa && (
            <a className={BTN.wa} href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer">
              <SocialIcon name="whatsapp" className="h-4 w-4" /> WhatsApp
            </a>
          )}
          {l.email && (
            <a className={BTN.line} href={`mailto:${l.email}`}>
              Email
            </a>
          )}
          {l.app ? (
            <a className={BTN.app} href={`/admin/applications/${l.app.id}`} title={l.app.refNo}>
              Open application
            </a>
          ) : !(l.phone || l.email) ? null : (
            <a className={BTN.app} href={`/admin/applications/new?lead=${l.id}`}>
              Create application
            </a>
          )}
          <div className="flex flex-col items-center gap-1.5">
            <select className="admin-input !w-[170px] !py-2.5" value={who} onChange={(e) => setWho(e.target.value)} aria-label="Assign to">
              <option value="">Not assigned</option>
              {team.map((m) => (
                <option key={m.email} value={m.email}>
                  {(m.name || m.email).toUpperCase()}
                </option>
              ))}
            </select>
            <button type="button" className={`${BTN.line} !px-3 !py-1.5`} onClick={assign} disabled={busy === 'assign' || who === l.assignee}>
              Assign
            </button>
          </div>
          <button type="button" className={BTN.del} onClick={del} disabled={busy === 'del'}>
            Delete
          </button>
        </div>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        {[
          ['Phone', l.phone],
          ['Email', l.email],
          ['Service', l.service],
        ].map(([k, v]) => (
          <div key={k} className="min-w-0">
            <p className="text-sm font-semibold text-gray-500">{k}</p>
            <p className="truncate text-[0.95rem] text-gray-900">{v || '—'}</p>
          </div>
        ))}
      </div>
      {l.nationality && <p className="mt-2 text-sm text-gray-500">Nationality: <span className="text-gray-800">{l.nationality}</span></p>}
      <LeadMessage text={l.message} />
      {l.app && <p className="mt-2 text-xs font-bold text-emerald-800">Client file {l.app.refNo}</p>}

      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <select className="admin-input sm:!w-[150px]" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status">
          {STATUS.map((s) => (
            <option key={s.v} value={s.v}>
              {s.v}
            </option>
          ))}
        </select>
        <input className="admin-input flex-1" placeholder="Private note" value={note} onChange={(e) => setNote(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && save()} />
        <button type="button" className={BTN.line} onClick={save} disabled={busy === 'save' || (status === l.status && note === (l.notes || '') && l.seen)}>
          Save
        </button>
      </div>
    </div>
  );
}

function AddLead({ open, onClose, done }: { open: boolean; onClose: () => void; done: () => void }) {
  const empty = { name: '', phone: '', email: '', service: '', message: '' };
  const [f, setF] = useState(empty);
  const [busy, setBusy] = useState(false);
  const up = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  async function save() {
    setBusy(true);
    try {
      await api('/api/admin/leads', 'POST', { ...f, status: 'new', seen: true, source: 'Added by the team' });
      toast('Enquiry added');
      setF(empty);
      onClose();
      done();
    } catch (e: any) {
      toast(e.message, 'error');
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal open={open} onClose={onClose} title="Add an enquiry" footer={<Btn loading={busy} onClick={save}>Save enquiry</Btn>}>
      <div className="grid gap-3 sm:grid-cols-2">
        <div><label className="admin-label">Name</label><input className="admin-input" value={f.name} onChange={up('name')} /></div>
        <div><label className="admin-label">WhatsApp / phone</label><input className="admin-input" value={f.phone} onChange={up('phone')} placeholder="+971" /></div>
        <div><label className="admin-label">Email</label><input className="admin-input" type="email" value={f.email} onChange={up('email')} /></div>
        <div><label className="admin-label">Service</label><input className="admin-input" value={f.service} onChange={up('service')} placeholder="30-Day Tourist Visa" /></div>
        <div className="sm:col-span-2"><label className="admin-label">Message</label><textarea className="admin-input min-h-[80px]" value={f.message} onChange={up('message')} /></div>
      </div>
    </Modal>
  );
}

const PAGE = 30;
const isClick = (l: Lead) => /^whatsapp click/i.test(l.source || '') && !l.email && !l.phone;

export default function LeadsManager() {
  const [items, setItems] = useState<Lead[] | null>(null);
  const [team, setTeam] = useState<Member[]>([]);
  const [tab, setTab] = useState('all');
  const [q, setQ] = useState('');
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [shown, setShown] = useState(PAGE);
  const [adding, setAdding] = useState(false);

  const load = useCallback(async () => {
    try {
      const d = await api<{ items: Lead[]; team: Member[] }>('/api/admin/leads-board');
      setItems(d.items);
      setTeam(d.team);
      setSel((s) => new Set([...s].filter((id) => d.items.some((l) => l.id === id))));
    } catch (e: any) {
      toast(e.message, 'error');
      setItems([]);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  // "WhatsApp click" rows are button clicks with no name or number: kept apart in their own tab
  const counts = useMemo(() => {
    const c: Record<string, number> = { all: 0, clicks: 0 };
    for (const l of items || []) {
      if (isClick(l)) c.clicks++;
      else (c.all++, (c[l.status] = (c[l.status] || 0) + 1));
    }
    return c;
  }, [items]);
  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return (items || []).filter(
      (l) => (tab === 'clicks' ? isClick(l) : !isClick(l) && (tab === 'all' || l.status === tab)) && (!t || [l.name, l.email, l.phone, l.service, l.message, l.app?.refNo].some((v) => String(v || '').toLowerCase().includes(t)))
    );
  }, [items, tab, q]);
  useEffect(() => setShown(PAGE), [tab, q]);

  const allOn = list.length > 0 && list.every((l) => sel.has(l.id));
  const toggleAll = () => setSel(allOn ? new Set() : new Set(list.map((l) => l.id)));
  async function delSelected() {
    const ids = [...sel];
    if (!ids.length || !confirmDialog(`Delete ${ids.length} selected ${ids.length === 1 ? 'enquiry' : 'enquiries'}? This cannot be undone.`)) return;
    try {
      const r = await api<{ deleted: number }>('/api/admin/leads-board', 'POST', { action: 'delete', ids });
      toast(`${r.deleted} deleted`);
      setSel(new Set());
      load();
    } catch (e: any) {
      toast(e.message, 'error');
    }
  }
  async function markAll() {
    const unseen = (items || []).filter((l) => !l.seen);
    await Promise.all(unseen.map((l) => api(`/api/admin/leads/${l.id}`, 'PUT', { seen: true }).catch(() => null)));
    toast('All enquiries marked as seen');
    load();
  }

  const tabs = STATUS.filter((s) => s.v !== 'qualified' || counts.qualified);
  return (
    <div>
      <PageTitle
        title="Leads & enquiries"
        subtitle="Every contact form, consultation request, chat and online application. New enquiries appear here instantly."
        actions={
          <>
            <Btn variant="outline" onClick={markAll}><CheckCheck className="h-4 w-4" /> Mark all seen</Btn>
            <a className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-gray-700 ring-1 ring-gray-300 hover:bg-gray-50" href="/api/admin/export?type=leads"><Download className="h-4 w-4" /> Export CSV</a>
            <Btn onClick={() => setAdding(true)}><Plus className="h-4 w-4" /> Add enquiry</Btn>
          </>
        }
      />

      <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap gap-2">
          {[{ v: 'all', label: 'All' }, ...tabs, ...(counts.clicks ? [{ v: 'clicks', label: 'WhatsApp clicks' }] : [])].map((t) => (
            <button
              key={t.v}
              type="button"
              onClick={() => setTab(t.v)}
              className={`rounded-xl px-3.5 py-2 text-sm font-bold ring-1 transition ${tab === t.v ? 'bg-gradient-to-br from-[#e04348] to-[#a91b20] text-white ring-transparent shadow-sm' : 'bg-white text-gray-800 ring-gray-200 hover:ring-[#ce2227]'}`}
            >
              {t.label} ({counts[t.v] || 0})
            </button>
          ))}
        </div>
        <label className="relative md:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input className="admin-input !pl-9" placeholder="Search name, phone, email, ref…" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
      </div>

      <div className="mb-4 flex items-center justify-between gap-3 rounded-2xl bg-white px-5 py-4 ring-1 ring-gray-200/70">
        <label className="flex cursor-pointer items-center gap-3">
          <input type="checkbox" className="h-[18px] w-[18px] accent-[#a91b20]" checked={allOn} onChange={toggleAll} />
          <span className="font-bold text-gray-900">Select all</span>
          <span className="text-sm text-gray-500">
            {sel.size ? `${sel.size} of ${list.length} selected` : `${list.length} ${list.length === 1 ? 'enquiry' : 'enquiries'}`}
          </span>
        </label>
        <button type="button" className={`${BTN.del} !py-2 disabled:opacity-40`} onClick={delSelected} disabled={!sel.size}>
          <Trash2 className="h-4 w-4" /> Delete selected
        </button>
      </div>

      {items === null ? (
        <Spinner />
      ) : !list.length ? (
        <div className="rounded-2xl bg-white py-16 text-center text-sm text-gray-500 ring-1 ring-gray-200/70">No enquiries here.</div>
      ) : (
        <div className="space-y-4">
          {list.slice(0, shown).map((l) => (
            <LeadCard
              key={l.id}
              l={l}
              team={team}
              checked={sel.has(l.id)}
              onCheck={(v) => setSel((s) => { const n = new Set(s); if (v) n.add(l.id); else n.delete(l.id); return n; })}
              reload={load}
            />
          ))}
          {list.length > shown && (
            <div className="text-center">
              <Btn variant="outline" onClick={() => setShown((n) => n + PAGE)}>Show more ({list.length - shown} more)</Btn>
            </div>
          )}
        </div>
      )}
      <AddLead open={adding} onClose={() => setAdding(false)} done={load} />
    </div>
  );
}
