// Translates scripts/admin-i18n/strings.json into the website's other languages with the free Google endpoint
// and writes public/ui-i18n/<lang>.json ({ English: translation }). Existing translations are kept.
import fs from 'fs';
const LANGS = (process.env.LANGS || 'ar ru de es fr tr zh hi ur fa it pt nl pl id ja ko bn uk kk').split(/\s+/).filter(Boolean);
const strings = JSON.parse(fs.readFileSync('scripts/admin-i18n/strings.json', 'utf8'));
fs.mkdirSync('public/ui-i18n', { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const GL = { zh: 'zh-CN' };
async function one(text, tl, tries = 0) {
  const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=${GL[tl] || tl}&dt=t&q=${encodeURIComponent(text)}`;
  try {
    const r = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0' } });
    if (r.status === 429 || r.status >= 500) throw new Error('busy ' + r.status);
    const j = await r.json();
    return (j[0] || []).map((x) => x[0]).join('');
  } catch (e) {
    if (tries > 5) throw e;
    await sleep(2000 * (tries + 1));
    return one(text, tl, tries + 1);
  }
}
// keep {placeholders}, numbers and brand names as they are
const keep = (src, out) => {
  const ph = src.match(/\{[^}]+\}/g) || [];
  let i = 0;
  return ph.length ? out.replace(/\{[^}]+\}/g, () => ph[i++] || '') : out;
};
for (const l of LANGS) {
  const file = `public/ui-i18n/${l}.json`;
  const done = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
  const todo = strings.filter((s) => !done[s]);
  // batches of lines: one request for many short texts
  for (let i = 0; i < todo.length; ) {
    const batch = [];
    let len = 0;
    while (i < todo.length && batch.length < 40 && len + todo[i].length < 1500) { batch.push(todo[i]); len += todo[i].length + 1; i++; }
    const out = (await one(batch.join('\n'), l)).split('\n');
    if (out.length === batch.length) batch.forEach((s, k) => (done[s] = keep(s, out[k].trim())));
    else for (const s of batch) { done[s] = keep(s, (await one(s, l)).trim()); await sleep(120); }
    await sleep(300);
  }
  fs.writeFileSync(file, JSON.stringify(done));
  console.log(l, Object.keys(done).length);
}
