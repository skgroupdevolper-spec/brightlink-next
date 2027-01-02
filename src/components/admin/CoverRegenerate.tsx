'use client';

// "Regenerate cover": our own AI makes a new cover for this article (same design and checks as the
// Auto Publisher). It goes first in our AI's line and can take a few minutes, so the new picture is also
// picked up from the media library when it is ready, even if the first request is cut off on the way.
import { useState } from 'react';
import { api } from './ui';

async function mediaUrls(): Promise<string[]> {
  try {
    const d = await api<{ items: { url: string }[] }>('/api/admin/media?take=60&q=');
    return (d.items || []).map((i) => i.url);
  } catch {
    return [];
  }
}

export function CoverRegenerate({ title, onDone }: { title: string; onDone: (url: string) => void }) {
  const [idea, setIdea] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  async function run() {
    if (!title.trim() || busy) return;
    setBusy(true);
    setMsg('Our AI is making a new cover. It goes first in our AI queue and usually takes a few minutes (longer when our AI is busy); you can keep editing.');
    const before = new Set(await mediaUrls());
    let found = '';
    const req = fetch('/api/admin/autopublisher', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'testPicture', title: title.slice(0, 200), idea: idea.slice(0, 400) }),
    })
      .then((r) => r.json())
      .then((j) => {
        const u = j?.url || j?.data?.url;
        if (typeof u === 'string' && u) found = u;
        else if (j && j.error) setMsg(String(j.error));
      })
      .catch(() => {});
    const started = Date.now();
    while (!found && Date.now() - started < 30 * 60_000) {
      await new Promise((r) => setTimeout(r, 10_000));
      const fresh = (await mediaUrls()).find((u) => !before.has(u) && /cover/i.test(u) && !/-og-/i.test(u));
      if (fresh) found = fresh;
    }
    await Promise.race([req, Promise.resolve()]);
    if (found) {
      onDone(found);
      setMsg('New cover ready and set. Press "Save" to keep it.');
    } else setMsg('No new cover yet. Try again, or look in the Media library in a few minutes.');
    setBusy(false);
  }

  return (
    <div className="mt-4 border-t border-gray-100 pt-4">
      <label className="admin-label">Regenerate cover with our AI</label>
      <textarea className="admin-input" rows={2} value={idea} onChange={(e) => setIdea(e.target.value)} placeholder="Optional: your picture idea, e.g. a family arriving at a Dubai villa" />
      <button type="button" className="mt-2 rounded-lg bg-gold px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-50" disabled={busy || !title.trim()} onClick={run}>
        {busy ? 'Making a new cover...' : 'Regenerate cover'}
      </button>
      {msg && <p className="mt-2 text-xs text-gray-600">{msg}</p>}
    </div>
  );
}
