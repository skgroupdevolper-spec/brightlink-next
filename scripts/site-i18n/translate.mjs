// Translates scripts/site-i18n/strings.json (every text of the English pages) into one language with the
// free Google endpoint and writes site/i18n/<lang>.json ({ English: translation }). Texts already translated are kept.
// Usage: LANG_TO=ar node scripts/site-i18n/translate.mjs
import fs from 'fs';

const tl = process.env.LANG_TO;
if (!tl) throw new Error('LANG_TO missing');
const GL = { zh: 'zh-CN' };
// STRINGS / OUT_DIR: another website's texts (e.g. Visit Saudi: scripts/vs-i18n/strings.json -> vs-i18n)
const strings = JSON.parse(fs.readFileSync(process.env.STRINGS || 'scripts/site-i18n/strings.json', 'utf8'));
const OUT = process.env.OUT_DIR || 'site/i18n';
fs.mkdirSync(OUT, { recursive: true });
const file = `${OUT}/${tl}.json`;
const done = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// the job must end (and save) before GitHub stops it: no wait may go past this time
const started = Date.now();
const LIMIT = +(process.env.TIME_LIMIT_MIN || 100) * 60000;
const deadline = started + LIMIT;
const timeLeft = () => deadline - Date.now();
// words that stay as they are (names)
const KEEP = ['Brightlink', 'Brightlink Consulting', 'WhatsApp', 'DET', 'DIFC', 'DMCC', 'RAKEZ', 'IFZA', 'SPC', 'ICP', 'GDRFA', 'MOFA', 'MOHRE', 'Ejari', 'Amer', 'Tasheel'];

async function tr(text, tries = 0) {
  try {
    const body = new URLSearchParams({ q: text });
    const r = await fetch(`https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=${GL[tl] || tl}&dt=t`, {
      method: 'POST',
      headers: { 'user-agent': 'Mozilla/5.0', 'content-type': 'application/x-www-form-urlencoded;charset=UTF-8' },
      body,
      // a request that never answers would hold the whole job until GitHub stops it: give up and retry
      signal: AbortSignal.timeout(45000),
    });
    if (r.status === 429 || r.status >= 500) throw new Error('busy ' + r.status);
    const j = await r.json();
    return (j[0] || []).map((x) => x[0]).join('');
  } catch (e) {
    // the free endpoint limits requests: wait longer each time (up to a few minutes), then stop for now
    const wait = Math.min(240000, 15000 * 2 ** tries);
    if (tries > 8 || wait > timeLeft() - 60000) throw e;
    console.log(tl, 'busy, waiting', Math.round(wait / 1000), 's');
    await sleep(wait);
    return tr(text, tries + 1);
  }
}

// any script's digits to a number
const toNum = (d) => +[...d].map((c) => { const n = c.codePointAt(0); for (const z of [0x30, 0x660, 0x6f0, 0x966, 0x9e6, 0xa66, 0xe50, 0xff10]) if (n >= z && n < z + 10) return n - z; return c; }).join('');
let lastLog = Date.now();
const todo = strings.filter((s) => !done[s]);
console.log(tl, 'to translate', todo.length, 'of', strings.length);
let n = 0;
const save = () => fs.writeFileSync(file, JSON.stringify(done));
let fails = 0;
for (let i = 0; i < todo.length; ) {
  if (Date.now() - started > LIMIT) { console.log(tl, 'time is up, the rest next run'); break; }
  // many texts in one request: one per line, numbered so they can be matched back
  const batch = [];
  let len = 0;
  while (i < todo.length && batch.length < 60 && len + todo[i].length < 4200) { batch.push(todo[i]); len += todo[i].length + 8; i++; }
  if (!batch.length) { batch.push(todo[i]); i++; }
  const text = batch.map((s, k) => `<${k}> ${s.replace(/\n/g, ' ')}`).join('\n');
  let out;
  try {
    out = await tr(text);
  } catch (e) {
    console.log(tl, 'stopped for now:', e.message, '- the rest next run');
    break;
  }
  const got = {};
  for (const line of out.split('\n')) {
    // the translator may write the line numbers in the language's own digits (Bengali ০১২, Hindi ०१२, Persian ۰۱۲)
    const m = line.match(/^\s*[<‹〈＜]\s*(\p{Nd}+)\s*[>›〉＞]\s?(.*)$/u);
    if (m) got[toNum(m[1])] = m[2].trim();
  }
  // the numbered lines could not be read back at all: try again next run (one by one would take hours)
  if (!Object.keys(got).length) {
    console.log(tl, 'answer without line numbers, skipped', batch.length);
    if (++fails > 20) break;
    continue;
  }
  for (let k = 0; k < batch.length; k++) {
    let t = got[k];
    if (t === undefined) {
      if (timeLeft() < 120000) continue;
      try { t = (await tr(batch[k])).trim(); } catch { continue; }
      await sleep(400);
    }
    // names keep their spelling
    for (const w of KEEP) if (batch[k].includes(w) && !t.includes(w)) { /* the translator changed a name: keep its translation */ }
    done[batch[k]] = t;
  }
  n += batch.length;
  if (n % 300 < batch.length) save();
  if (timeLeft() < 60000) break;
  if (n % 1200 < batch.length || Date.now() - lastLog > 300000) { lastLog = Date.now(); console.log(tl, n, '/', todo.length); }
  await sleep(1200);
}
save();
console.log(tl, 'translated', Object.keys(done).length, 'of', strings.length);
