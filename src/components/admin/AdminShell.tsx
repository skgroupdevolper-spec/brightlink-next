'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bot,
  Sparkles,
  LayoutDashboard,
  FileText,
  Newspaper,
  BadgeCheck,
  CircleHelp,
  MessageSquareQuote,
  Building,
  Image as ImageIcon,
  PanelTop,
  PanelBottom,
  Settings,
  Inbox,
  FolderKanban,
  Users,
  Mail,
  ShieldCheck,
  CircleUser,
  Bell,
  ExternalLink,
  LogOut,
  Menu,
  X,
  Crown,
  ChevronDown,
  Volume2,
  VolumeX,
  Languages,
  Calculator,
  Palette,
  DatabaseBackup,
  ListChecks,
  Wallet,
  FileStack,
} from 'lucide-react';
import { Toaster, toast } from './ui';
import { UiTranslate, UI_LANGS } from '@/components/UiTranslate';
import { cn, formatDateTime } from '@/lib/utils';
import { isConsoleStaff, STAFF_PAGES } from '@/lib/staff-scope';

type Counts = { newLeads: number; newApps: number; unreadMsgs: number; latestLeads: any[]; latestApps: any[]; latestMsgs: any[] };

/** the WhatsApp logo, sized like the menu's other icons */
function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true" style={{ color: '#25D366' }}>
      <path d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.64.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.61-.92-2.21-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.21 3.08c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.23 1.36.2 1.87.12.57-.09 1.76-.72 2.01-1.41.25-.69.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35zM12.05 21.5h-.01a9.43 9.43 0 01-4.8-1.31l-.35-.2-3.57.93.95-3.48-.22-.36a9.42 9.42 0 01-1.45-5.03c0-5.2 4.24-9.44 9.45-9.44 2.52 0 4.89.99 6.67 2.77a9.37 9.37 0 012.76 6.68c0 5.2-4.24 9.44-9.43 9.44zm8.04-17.48A11.3 11.3 0 0012.05.7C5.78.7.67 5.8.67 12.07c0 2 .52 3.96 1.52 5.69L.57 23.7l6.08-1.6a11.33 11.33 0 005.4 1.38h.01c6.27 0 11.38-5.1 11.38-11.37 0-3.04-1.18-5.9-3.35-8.05z" />
    </svg>
  );
}

const NAV = [
  { group: '', items: [{ href: '/admin', label: 'Dashboard', icon: LayoutDashboard }] },
  {
    group: 'Applications',
    items: [
      { href: '/admin/applications', label: 'Applications', icon: FolderKanban, badge: 'apps' },
      { href: '/admin/leads', label: 'Enquiries', icon: Inbox, badge: 'newLeads' },
      { href: '/admin/customers', label: 'Customers', icon: Users },
      { href: '/admin/steps', label: 'Application steps', icon: ListChecks, adminOnly: true },
      { href: '/admin/payments', label: 'Online payments', icon: Wallet, adminOnly: true },
      { href: '/admin/whatsapp', label: 'WhatsApp', icon: WhatsAppIcon, adminOnly: true },
      { href: '/admin/documents', label: 'Emails & PDFs', icon: FileStack, adminOnly: true },
    ],
  },
  {
    group: 'Website',
    items: [
      { href: '/admin/site-pages', label: 'Pages', icon: FileText, adminOnly: true },
      { href: '/admin/site-layout', label: 'Header, menu & footer', icon: PanelBottom, adminOnly: true },
      { href: '/admin/site-posts', label: 'Posts & guides', icon: Newspaper, adminOnly: true },
      { href: '/admin/languages', label: 'Languages & auto-translate', icon: Languages, adminOnly: true },
      { href: '/admin/site-texts', label: 'Translations (texts)', icon: Languages, adminOnly: true },
      { href: '/admin/site-styling', label: 'Page styling', icon: Palette, adminOnly: true },
      { href: '/admin/chatbot', label: 'Website chat (AI)', icon: Bot, adminOnly: true },
      { href: '/admin/autopublisher', label: 'Auto Publisher (AI)', icon: Sparkles, adminOnly: true },
      { href: '/admin/media', label: 'Media library', icon: ImageIcon },
      { href: '/admin/site-stats', label: 'Website stats', icon: Calculator },
    ],
  },
  {
    group: 'System',
    items: [
      { href: '/admin/settings', label: 'Settings & email', icon: Settings, adminOnly: true },
      { href: '/admin/backup', label: 'Backup & move', icon: DatabaseBackup, adminOnly: true },
      { href: '/admin/users', label: 'Admin users', icon: ShieldCheck, adminOnly: true },
      { href: '/admin/profile', label: 'My profile', icon: CircleUser },
    ],
  },
];


// one shared audio context, opened on the first click (browsers only allow sound after the user has clicked once)
let actx: AudioContext | null = null;
function audio() {
  try {
    const Ctx = (window as any).AudioContext || (window as any).webkitAudioContext;
    if (!actx) actx = new Ctx();
    if (actx!.state === 'suspended') actx!.resume();
    return actx;
  } catch {
    return null;
  }
}
/** a soft two-note chime (like a desk bell) for new enquiries, applications and messages */
function beep() {
  try {
    if (localStorage.getItem('bl_admin_sound') === 'off') return;
  } catch {}
  const ctx = audio();
  if (!ctx) return;
  const now = ctx.currentTime;
  [[880, 0], [1318.5, 0.16]].forEach(([f, t]) => {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.value = f;
    o.connect(g);
    g.connect(ctx.destination);
    g.gain.setValueAtTime(0.0001, now + t);
    g.gain.exponentialRampToValueAtTime(0.18, now + t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, now + t + 0.9);
    o.start(now + t);
    o.stop(now + t + 0.95);
  });
}

export default function AdminShell({ user, siteName, children }: { user: { name: string; email: string; role: string }; siteName: string; children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobile, setMobile] = useState(false);
  const [counts, setCounts] = useState<Counts | null>(null);
  const [bell, setBell] = useState(false);
  const prev = useRef<{ l: number; a: number; m: number } | null>(null);
  // the admin's language (each admin chooses; English is the original)
  const [lang, setLang] = useState('en');
  const [langOpen, setLangOpen] = useState(false);
  const [sound, setSound] = useState(true);
  useEffect(() => {
    try { setSound(localStorage.getItem('bl_admin_sound') !== 'off'); } catch {}
    // browsers allow sound only after a click: open the audio on the first one
    const unlock = () => { audio(); window.removeEventListener('pointerdown', unlock); };
    window.addEventListener('pointerdown', unlock);
    return () => window.removeEventListener('pointerdown', unlock);
  }, []);
  function toggleSound() {
    const on = !sound;
    setSound(on);
    try { localStorage.setItem('bl_admin_sound', on ? 'on' : 'off'); } catch {}
    if (on) setTimeout(beep, 50);
    toast(on ? 'Sound alerts on' : 'Sound alerts off', 'info');
  }
  useEffect(() => {
    let l = 'en';
    try { l = localStorage.getItem('bl_admin_lang') || 'en'; } catch {}
    if (!UI_LANGS.some((x) => x.code === l)) l = 'en';
    setLang(l);
  }, []);
  useEffect(() => {
    const info = UI_LANGS.find((x) => x.code === lang);
    document.documentElement.lang = lang;
    document.documentElement.dir = info?.rtl ? 'rtl' : 'ltr';
  }, [lang]);
  function pickLang(l: string) {
    try { localStorage.setItem('bl_admin_lang', l); } catch {}
    // back to English: show the original texts again
    if (l === 'en' || lang !== 'en') { location.reload(); return; }
    setLang(l);
  }

  useEffect(() => setMobile(false), [pathname]);

  useEffect(() => {
    let stop = false;
    async function poll() {
      try {
        const r = await fetch('/api/admin/notifications', { cache: 'no-store' });
        if (!r.ok) return;
        const d: Counts = await r.json();
        if (stop) return;
        const p = prev.current;
        if (p) {
          if (d.newLeads > p.l) {
            toast(`🔔 New enquiry from ${d.latestLeads[0]?.name || 'a visitor'}`, 'info');
            beep();
          }
          if (d.newApps > p.a) {
            toast(`📁 Application update: ${d.latestApps[0]?.refNo || ''}`, 'info');
            beep();
          }
          if (d.unreadMsgs > p.m) {
            toast(`💬 New message from ${d.latestMsgs[0]?.application?.fullName || 'a client'}`, 'info');
            beep();
          }
        }
        prev.current = { l: d.newLeads, a: d.newApps, m: d.unreadMsgs };
        setCounts(d);
      } catch {}
    }
    poll();
    const t = setInterval(poll, 10000);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, []);

  useEffect(() => {
    const total = (counts?.newLeads || 0) + (counts?.newApps || 0) + (counts?.unreadMsgs || 0);
    document.title = `${total ? `(${total}) ` : ''}Admin · ${siteName}`;
  }, [counts, siteName]);

  const badge = (k?: string) => {
    if (!k || !counts) return 0;
    if (k === 'newLeads') return counts.newLeads;
    if (k === 'apps') return counts.newApps + counts.unreadMsgs;
    return 0;
  };
  const totalBell = (counts?.newLeads || 0) + (counts?.newApps || 0) + (counts?.unreadMsgs || 0);

  async function logout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    window.location.href = '/admin/login';
  }

  const isActive = (href: string) => (href === '/admin' ? pathname === '/admin' : pathname.startsWith(href));

  const sidebar = (
    <div className="admin-side flex h-full flex-col text-gray-900">
      <div className="flex items-center gap-3 px-5 py-5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/vs-emblem-64.png" alt="" className="h-11 w-11 shrink-0 rounded-xl object-contain shadow-[0_8px_18px_-8px_rgba(180,2,8,0.6)]" />
        <div className="min-w-0">
          <p className="truncate text-sm font-extrabold">{siteName}</p>
          <p className="text-[0.65rem] uppercase tracking-[0.2em] text-[#c4161c]">Admin panel</p>
        </div>
      </div>
      <nav className="thin-scroll flex-1 overflow-y-auto px-3 pb-6">
        {NAV.map((g) => {
          // console staff see only their screens; other editors everything that is not for the owner only
          const items = g.items.filter((i: any) => (isConsoleStaff(user.email) ? STAFF_PAGES.includes(i.href) : !i.adminOnly || user.role === 'ADMIN'));
          if (!items.length) return null;
          return (
            <div key={g.group} className="mt-4">
              {g.group && <p className="mb-1.5 px-3 text-[0.62rem] font-extrabold uppercase tracking-[0.2em] text-gray-400">{g.group}</p>}
              {items.map((i: any) => {
                const n = badge(i.badge);
                return (
                  <Link key={i.href} href={i.href} className={cn('group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[0.85rem] font-semibold transition', isActive(i.href) ? 'admin-nav-on' : 'admin-nav text-gray-600 hover:text-gray-900')}>
                    <i.icon className="h-[18px] w-[18px]" />
                    <span className="flex-1">{i.label}</span>
                    {n > 0 && <span className={cn('rounded-full px-2 py-0.5 text-[0.65rem] font-extrabold', isActive(i.href) ? 'bg-white text-[#c4161c]' : 'bg-red-500 text-white')}>{n}</span>}
                  </Link>
                );
              })}
            </div>
          );
        })}
      </nav>
      <div className="border-t border-[#f1dede] p-4">
        <div className="flex items-center gap-3">
          <span className="grid h-9 w-9 place-items-center rounded-full text-sm font-bold text-white" style={{ background: 'var(--bl-grad)' }}>{user.name.charAt(0)}</span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold">{user.name}</p>
            <p className="truncate text-[0.7rem] text-gray-500">{user.role === 'ADMIN' ? 'Administrator' : isConsoleStaff(user.email) ? 'Staff' : 'Editor'}</p>
          </div>
          <button onClick={logout} className="rounded-lg p-2 text-gray-400 hover:bg-[#fdeeee] hover:text-gray-900" title="Logout">
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="admin-bg min-h-screen text-gray-900">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 lg:block">{sidebar}</aside>
      <AnimatePresence>
        {mobile && (
          <motion.div className="fixed inset-0 z-50 lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="absolute inset-0 bg-black/50" onClick={() => setMobile(false)} />
            <motion.aside initial={{ x: -280 }} animate={{ x: 0 }} exit={{ x: -280 }} transition={{ type: 'spring', damping: 30, stiffness: 300 }} className="absolute inset-y-0 left-0 w-64">
              {sidebar}
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="lg:pl-64">
        <header className="admin-top sticky top-0 z-30 flex h-16 items-center gap-3 px-4 backdrop-blur-xl md:px-8">
          <button onClick={() => setMobile(true)} className="rounded-lg p-2 text-gray-600 hover:bg-gray-100 lg:hidden" aria-label="Menu">
            <Menu className="h-5 w-5" />
          </button>
          <div className="flex-1" />
          <span className="hidden sm:flex items-center gap-1.5 text-xs text-emerald-600">
            <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" /> Live
          </span>
          <button type="button" onClick={toggleSound} className="admin-icon-btn rounded-xl p-2.5" aria-label={sound ? 'Sound alerts on' : 'Sound alerts off'} title={sound ? 'Sound alerts on (click to mute)' : 'Sound alerts off (click to turn on)'}>
            {sound ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}
          </button>
          <div className="relative">
            <button type="button" onClick={() => setLangOpen(!langOpen)} className="admin-lang-btn inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold" aria-haspopup="listbox" aria-expanded={langOpen}>
              <Languages className="h-4 w-4" />
              <span className="no-tr">{UI_LANGS.find((l) => l.code === lang)?.native || 'English'}</span>
              <ChevronDown className={cn('h-3.5 w-3.5 transition-transform', langOpen && 'rotate-180')} />
            </button>
            <AnimatePresence>
              {langOpen && (
                <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }} className="no-tr absolute right-0 z-50 mt-2 w-[min(360px,calc(100vw-1.5rem))] overflow-hidden rounded-2xl bg-white text-gray-900 shadow-2xl ring-1 ring-gray-200" role="listbox">
                  <div className="flex items-center justify-between border-b border-gray-100 bg-gradient-to-r from-[#fff1f1] to-white px-4 py-3">
                    <p className="text-sm font-bold">Admin language</p>
                    <button type="button" onClick={() => setLangOpen(false)} className="text-gray-400 hover:text-gray-700" aria-label="Close"><X className="h-4 w-4" /></button>
                  </div>
                  <div className="grid max-h-[60vh] grid-cols-2 gap-1 overflow-y-auto p-2 thin-scroll">
                    {UI_LANGS.map((l) => (
                      <button key={l.code} type="button" role="option" aria-selected={l.code === lang} onClick={() => { setLangOpen(false); if (l.code !== lang) pickLang(l.code); }} className={cn('flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-sm transition', l.code === lang ? 'bg-gradient-to-br from-[#ff4a50] via-[#e31e25] to-[#b40208] font-bold text-white' : 'hover:bg-[#fff1f1]')}>
                        <span className="truncate" dir={l.rtl ? 'rtl' : 'ltr'}>{l.native}</span>
                        <span className={cn('text-[10px] font-bold uppercase', l.code === lang ? 'text-white/80' : 'text-gray-400')}>{l.code}</span>
                      </button>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          <UiTranslate lang={lang} />
          <a href="/" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold text-gray-600 hover:bg-gray-100">
            <ExternalLink className="h-4 w-4" /> <span className="hidden sm:inline">View website</span>
          </a>
          <div className="relative">
            <button onClick={() => setBell(!bell)} className="relative rounded-xl p-2.5 text-gray-600 hover:bg-gray-100" aria-label="Notifications">
              <Bell className="h-5 w-5" />
              {totalBell > 0 && <span className="absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-red-500 px-1 text-[0.6rem] font-bold text-white">{totalBell}</span>}
            </button>
            <AnimatePresence>
              {bell && (
                <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }} className="absolute right-0 mt-2 w-[min(340px,calc(100vw-1.5rem))] overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-gray-200">
                  <div className="flex items-center justify-between border-b border-gray-100 px-4 py-3">
                    <p className="text-sm font-bold">Notifications</p>
                    <button onClick={() => setBell(false)} className="text-gray-400 hover:text-gray-700">
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="max-h-[420px] overflow-y-auto thin-scroll">
                    {!totalBell && <p className="px-4 py-10 text-center text-sm text-gray-400">You are all caught up ✨</p>}
                    {counts?.latestLeads.map((l) => (
                      <Link key={l.id} href="/admin/leads" onClick={() => setBell(false)} className="flex gap-3 border-b border-gray-50 px-4 py-3 hover:bg-gray-50">
                        <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-blue-100 text-blue-600"><Inbox className="h-4 w-4" /></span>
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-semibold">New enquiry: {l.name}</span>
                          <span className="block truncate text-xs text-gray-500">{l.service || 'General'} · {formatDateTime(l.createdAt)}</span>
                        </span>
                      </Link>
                    ))}
                    {counts?.latestApps.map((a) => (
                      <Link key={a.id} href={`/admin/applications/${a.id}`} onClick={() => setBell(false)} className="flex gap-3 border-b border-gray-50 px-4 py-3 hover:bg-gray-50">
                        <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-amber-100 text-amber-600"><FolderKanban className="h-4 w-4" /></span>
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-semibold">{a.refNo} · {a.fullName}</span>
                          <span className="block truncate text-xs text-gray-500">{a.service}</span>
                        </span>
                      </Link>
                    ))}
                    {counts?.latestMsgs.map((m) => (
                      <Link key={m.id} href={`/admin/applications/${m.applicationId}`} onClick={() => setBell(false)} className="flex gap-3 border-b border-gray-50 px-4 py-3 hover:bg-gray-50">
                        <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-emerald-100 text-emerald-600"><Mail className="h-4 w-4" /></span>
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-semibold">{m.application?.fullName}: message</span>
                          <span className="block truncate text-xs text-gray-500">{m.body}</span>
                        </span>
                      </Link>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </header>
        <main className="px-4 py-6 md:px-8 md:py-8">{children}</main>
      </div>
      <Toaster />
    </div>
  );
}
