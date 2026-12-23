// Fills in any missing translations in the background after the server starts.
import { getSetting } from './lib/settings';
import { enqueueAll } from './lib/i18n/jobs';

// Not on Vercel: there a daily job (/api/cron/translate) and the admin panel do this instead.
if (process.env.DISABLE_AUTO_TRANSLATE !== '1' && !process.env.VERCEL) {
  setTimeout(async () => {
    try {
      const cfg = await getSetting('translation');
      if (!cfg.autoTranslate || cfg.provider === 'off') return;
      await enqueueAll(false);
      console.log('[translate] background translation started');
    } catch (e) {
      console.error('[translate] startup failed:', (e as Error).message);
    }
  }, 20_000);
}

// Auto Publisher: checks for work every minute when switched on in the admin (never on Vercel —
// there /api/cron/autopublish is called instead). DISABLE_AUTOPUBLISHER=1 turns the ticker off.
if (process.env.DISABLE_AUTOPUBLISHER !== '1' && !process.env.VERCEL) {
  const g = globalThis as unknown as { __apTicker?: NodeJS.Timeout };
  if (!g.__apTicker) {
    g.__apTicker = setInterval(async () => {
      try {
        const { tick } = await import('./lib/autopublisher/pipeline');
        await tick();
      } catch (e) {
        console.error('[autopublisher] tick failed:', (e as Error).message);
      }
    }, 60_000);
    g.__apTicker.unref?.();
  }
}

// Admin sign-in from the server environment (xCloud → Node.js → environment): ADMIN_EMAIL and ADMIN_PASSWORD
// make sure that admin account exists with that password, every time the server starts. Leave them out to
// manage admins only in Admin → Users. The values are never written to the log.
if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) {
  setTimeout(async () => {
    try {
      const { syncEnvAdmin } = await import('./lib/env-admin');
      console.log('[admin] environment admin: ' + (await syncEnvAdmin()));
    } catch (e) {
      console.error('[admin] environment admin failed:', (e as Error).message);
    }
  }, 1_000);
}

// Blog posts: every published post is translated into every language of the website (missing ones filled in
// 90 seconds after start, then every 30 minutes). DISABLE_POST_TRANSLATE=1 turns it off.
if (process.env.DISABLE_POST_TRANSLATE !== '1' && !process.env.VERCEL) {
  const g = globalThis as unknown as { __postTr?: NodeJS.Timeout };
  if (!g.__postTr) {
    const run = async () => {
      try { const { translateAllPosts } = await import('./lib/vs/autopost'); await translateAllPosts(); }
      catch (e) { console.error('[posts] background translation failed:', (e as Error).message); }
    };
    setTimeout(run, 90_000);
    g.__postTr = setInterval(run, 30 * 60_000);
    g.__postTr.unref?.();
  }
}
