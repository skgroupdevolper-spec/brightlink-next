// AI pictures: prompt builder, generation (OpenAI / Gemini), automatic quality control
// (sharpness, vision check, duplicate check), WebP output and saving to the Media library.
import { localiseCity, placeOf, SUBJECT_RULE, PEOPLE_RULE } from './image-prompt';
import sharp from 'sharp';
import { prisma } from '@/lib/db';
import { savePublicFile } from '@/lib/upload';
import { AutoConfig } from './config';
import { AiError, completeJson, http, isFakeAi, providerKey } from './ai';
import { autoLog, countAiCall } from './log';
import { pickSceneTypes, sceneType } from './scene-types';
import { designBrief, designCheck, designPrompt, designSizes, type DesignBrief } from './infographic';
import { slugify } from './text';
import { dhash, hamming, sharpness } from './imaging';
import { readLocal } from './local-file';
import { pickReference, referenceImage } from './references';
import { composeCover, watermark, type CoverBrand, type CoverText } from './cover-design';
import { coverBrand, coverText } from './cover';
import { companyFacts } from './prompts';
export { readLocal };

export { dhash, hamming, sharpness };

// ---------------------------------------------------------------- prompts

import { buildImagePrompt, pictureSafe } from './image-prompt';
import { personHeader } from './person';
export { personWaiting } from './person';
export { buildImagePrompt, peopleAllowed } from './image-prompt';

// ---------------------------------------------------------------- generation

export async function generateImage(prompt: string, cfg: AutoConfig, reference?: Buffer | null, opts: { openaiOnly?: boolean } = {}): Promise<Buffer> {
  if (isFakeAi()) return fakeImage(prompt);
  void opts;
  // the picture AI chosen in Auto Publisher → Pictures; with "Use only the AI I chose" off, the others (with a key)
  // take over when it fails. When none can draw (no credit, wrong key) the article waits and tries again later.
  const chosen = cfg.images.provider || 'openai';
  const order = [...new Set([chosen, ...(cfg.onlyChosenAi === false ? (['openai', 'gemini', 'openrouter'] as const) : [])])] as PictureAi[];
  let last: unknown = null;
  for (const which of order) {
    try {
      return await generateWith(which, prompt, cfg, reference);
    } catch (e) {
      last = e;
      if (!(e instanceof AiError) || !(e.kind === 'quota' || e.kind === 'auth' || e.kind === 'config')) throw e;
    }
  }
  const name = PICTURE_AI_NAME[chosen as PictureAi] || chosen;
  throw new AiError('quota', `Waiting for ${name} pictures: ${String((last as Error)?.message || last).slice(0, 200)}`);
}

type PictureAi = 'openai' | 'gemini' | 'openrouter' | 'kingmaker';
const PICTURE_AI_NAME: Record<PictureAi, string> = { openai: 'ChatGPT (OpenAI)', gemini: 'Google Gemini', openrouter: 'OpenRouter', kingmaker: 'Brightlink AI' };

async function generateWith(which: PictureAi, prompt: string, cfg: AutoConfig, reference?: Buffer | null): Promise<Buffer> {
  const key = await providerKey(cfg, which);
  if (!key) throw new AiError('config', `No ${PICTURE_AI_NAME[which]} key for pictures. Add it in AI & pictures.`);
  await countAiCall();
  if (which === 'kingmaker') return brightlinkPicture(key, prompt);
  if (which === 'openai') {
    // the chosen model first, then OpenAI's other picture models (accounts differ in which ones they have)
    const tried: string[] = [];
    for (const model of [...new Set([workingOpenAiModel, cfg.images.openaiModel, ...OPENAI_IMAGE_MODELS].filter(Boolean) as string[])]) {
      try {
        const out = await openAiPicture(model, key, prompt, cfg, reference);
        if (workingOpenAiModel !== model) {
          workingOpenAiModel = model;
          if (model !== cfg.images.openaiModel) await autoLog('info', `OpenAI picture model "${cfg.images.openaiModel}" is not available on this account, using "${model}".`);
        }
        return out;
      } catch (e) {
        if (!(e instanceof AiError) || !MODEL_MISSING.test(e.message)) throw e;
        tried.push(model);
      }
    }
    throw new AiError('config', `None of the OpenAI picture models works on this account (${tried.join(', ')}). Verify the organization at platform.openai.com → Settings → Organization.`);
  }
  if (which === 'openrouter') return openRouterPicture(key, prompt, cfg, reference);
  return geminiPicture(key, prompt, cfg, reference);
}

/** A picture from our own AI (Brightlink AI): the address and key from Settings -> AI keys. */
async function brightlinkPicture(key: string, prompt: string): Promise<Buffer> {
  const { kingMakerBase } = await import('./ai');
  const base = await kingMakerBase();
  const clean = prompt.replace(/["\u201c\u201d]/g, '').slice(0, 1900);
  const r = await fetch(`${base}/images/generations`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'content-type': 'application/json', ...personHeader() },
    body: JSON.stringify({ prompt: clean, size: '1216x832', n: 1, response_format: 'b64_json' }),
    signal: AbortSignal.timeout(10_800_000), // waits its turn on our AI (up to 3 hours)
  });
  const t = await r.text();
  let j: { data?: { b64_json?: string }[]; error?: { message?: string } } = {};
  try { j = JSON.parse(t); } catch { /* not JSON */ }
  if (!r.ok || j.error) {
    const kind = r.status === 401 || r.status === 403 ? 'auth' : r.status === 429 || r.status === 503 ? 'quota' : 'other';
    throw new AiError(kind as any, `Brightlink AI pictures HTTP ${r.status}: ${(j.error?.message || t).slice(0, 200)}`);
  }
  const b64 = j.data?.[0]?.b64_json;
  if (!b64) throw new AiError('bad_output' as any, 'Brightlink AI returned no picture');
  return Buffer.from(b64, 'base64');
}
/** A picture from OpenRouter (one key, many picture AIs): the model chosen in Auto Publisher → Pictures. */
async function openRouterPicture(key: string, prompt: string, cfg: AutoConfig, reference?: Buffer | null): Promise<Buffer> {
  const model = (cfg.images.openrouterModel || 'google/gemini-2.5-flash-image').trim();
  const content: unknown[] = [{ type: 'text', text: prompt }];
  if (reference) content.push({ type: 'image_url', image_url: { url: `data:image/png;base64,${reference.toString('base64')}` } });
  const j = await http('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'content-type': 'application/json' },
    body: JSON.stringify({ model, modalities: ['image', 'text'], messages: [{ role: 'user', content }] }),
  }, 180_000, 'OpenRouter pictures');
  const msg = j?.choices?.[0]?.message;
  const url: string = msg?.images?.[0]?.image_url?.url || msg?.images?.[0]?.url || '';
  const m = url.match(/^data:image\/[a-z+]+;base64,(.+)$/i);
  if (m) return Buffer.from(m[1], 'base64');
  if (/^https:\/\//.test(url)) {
    const r = await fetch(url, { signal: AbortSignal.timeout(60_000) });
    if (r.ok) return Buffer.from(await r.arrayBuffer());
  }
  throw new AiError('bad_output', `OpenRouter model "${model}" did not return a picture. Choose a picture model (for example google/gemini-2.5-flash-image).`);
}

const OPENAI_IMAGE_MODELS = ['gpt-image-2', 'gpt-image-1.5', 'gpt-image-1', 'gpt-image-1-mini'];
const MODEL_MISSING = /does not exist|model_not_found|not found|invalid model|do not have access|must be verified|verify your organization/i;
let workingOpenAiModel = '';

async function openAiPicture(model: string, key: string, prompt: string, cfg: AutoConfig, reference?: Buffer | null): Promise<Buffer> {
  {
    // with a library photo: the edits endpoint takes it as input and paints a new picture inspired by it
    if (reference && !model.startsWith('dall-e')) {
      const fd = new FormData();
      fd.append('model', model);
      fd.append('prompt', prompt);
      fd.append('size', '1536x1024');
      fd.append('quality', cfg.images.quality);
      fd.append('n', '1');
      fd.append('image', new Blob([new Uint8Array(reference)], { type: 'image/jpeg' }), 'reference.jpg');
      const j = await http('https://api.openai.com/v1/images/edits', { method: 'POST', headers: { Authorization: `Bearer ${key}` }, body: fd }, 180_000, 'OpenAI images');
      const b64 = j?.data?.[0]?.b64_json;
      if (!b64) throw new AiError('bad_output', 'OpenAI returned no picture');
      return Buffer.from(b64, 'base64');
    }
    // gpt-image-2 paints the site's 16:9 shape directly (nothing has to be trimmed afterwards); older models only know 3:2
    const wide = model.startsWith('gpt-image-2');
    const body: any = { model, prompt, n: 1, size: model.startsWith('dall-e') ? '1792x1024' : wide ? '1536x864' : '1536x1024' };
    if (model.startsWith('dall-e')) Object.assign(body, { response_format: 'b64_json', quality: cfg.images.quality === 'high' ? 'hd' : 'standard' });
    else body.quality = cfg.images.quality;
    const send = () => http('https://api.openai.com/v1/images/generations', { method: 'POST', headers: { Authorization: `Bearer ${key}`, 'content-type': 'application/json' }, body: JSON.stringify(body) }, 180_000, 'OpenAI images');
    const j = await send().catch((e) => {
      if (!wide || !(e instanceof AiError) || !/size/i.test(e.message)) throw e;
      body.size = '1536x1024';
      return send();
    });
    const b64 = j?.data?.[0]?.b64_json;
    if (!b64) throw new AiError('bad_output', 'OpenAI returned no picture');
    return Buffer.from(b64, 'base64');
  }
}

async function geminiPicture(key: string, prompt: string, cfg: AutoConfig, reference?: Buffer | null): Promise<Buffer> {
  const base = process.env.GEMINI_API_BASE || 'https://generativelanguage.googleapis.com';
  const model = cfg.images.geminiModel || 'gemini-2.5-flash-image';
  const j = await http(
    `${base}/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    { method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': key }, body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: `${prompt}\nWide 16:9 landscape format.` }, ...(reference ? [{ inlineData: { mimeType: 'image/jpeg', data: reference.toString('base64') } }] : [])] }], generationConfig: { responseModalities: ['IMAGE', 'TEXT'] } }) },
    180_000,
    'Gemini images',
  );
  const part = (j?.candidates?.[0]?.content?.parts || []).find((p: any) => p.inlineData?.data || p.inline_data?.data);
  const b64 = part?.inlineData?.data || part?.inline_data?.data;
  if (!b64) throw new AiError('bad_output', `Gemini returned no picture (${j?.candidates?.[0]?.finishReason || 'empty'})`);
  return Buffer.from(b64, 'base64');
}

/** Dry-run picture: a soft gradient with shapes and fine noise (sharp enough to pass the checks) */
async function fakeImage(seed: string): Promise<Buffer> {
  let h = Math.floor(Math.random() * 2 ** 31); // every dry-run picture differs
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  const hue = h % 360;
  const tilt = h % 2 ? 'x1="0" y1="0" x2="1" y2="1"' : 'x1="1" y1="0" x2="0" y2="1"';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1536" height="1024"><defs><linearGradient id="g" ${tilt}><stop offset="0" stop-color="hsl(${hue},45%,82%)"/><stop offset="1" stop-color="hsl(${(hue + 40) % 360},50%,55%)"/></linearGradient></defs><rect width="1536" height="1024" fill="url(#g)"/>${Array.from({ length: 40 }, (_, i) => `<circle cx="${(h >> (i % 16)) % 1536}" cy="${(h * (i + 3)) % 1024}" r="${20 + ((h >> i) % 90)}" fill="hsl(${(hue + i * 9) % 360},60%,${40 + (i % 30)}%)" opacity=".55"/>`).join('')}${Array.from({ length: 120 }, (_, i) => `<rect x="${(i * 97) % 1536}" y="${(i * 61) % 1024}" width="3" height="${40 + (i % 50)}" fill="#ffffff" opacity=".5"/>`).join('')}</svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}

// ---------------------------------------------------------------- quality control

/** Closest picture we have already used (by dHash) */
export async function nearestImage(hash: string): Promise<{ distance: number; refId?: string }> {
  const rows = await prisma.autoFingerprint.findMany({ where: { kind: 'image' }, select: { refId: true, sig: true } });
  let best = { distance: 64 } as { distance: number; refId?: string };
  for (const r of rows) {
    try {
      const h = JSON.parse(r.sig).h;
      const d = hamming(hash, h);
      if (d < best.distance) best = { distance: d, refId: r.refId };
    } catch {
      /* ignore */
    }
  }
  return best;
}

/** Vision check with the text AI: realism, text/letters, hands/faces, artefacts, topic */
/** Inline pictures are small and sit inside the text, so they pass one point below the cover minimum (never under 5) */
export function realismNeeded(minRealism: number, kind: 'cover' | 'inline'): number {
  return kind === 'inline' ? Math.max(5, minRealism - 1) : minRealism;
}

export async function visionCheck(buf: Buffer, purpose: string, cfg: AutoConfig, kind: 'cover' | 'inline' = 'cover', title = '', propText: 'none' | 'passport' | 'official' | 'visa' = 'none', designWords: string[] | null = null): Promise<{ ok: boolean; realism: number; match: number; issues: string[] }> {
  const small = await sharp(buf).resize(1024, 1024, { fit: 'inside' }).jpeg({ quality: 82 }).toBuffer();
  const r = await completeJson<any>({
    system: 'You are a strict picture quality inspector for a premium consultancy website. Be honest and critical.',
    prompt: `Check this picture, meant for: "${pictureSafe(purpose) || 'a UAE visa article'}"${title ? ` in an article titled "${pictureSafe(title)}"` : ''}.
${designWords ? designCheck(designWords) + '\nRealism here means overall quality: 9-10 = looks like a professional designer made it, 7-8 = good with tiny flaws, under 6 = clearly broken or amateur.\n' : 'Reject it if ANY of these is true: visible text, letters, numbers, logos or watermarks; deformed or extra fingers/hands; warped or uncanny faces; obvious AI artefacts; blurry or low detail; documents with readable details; off-topic or unrealistic scene.\n'}Off-topic too: plants or places that do not exist in the UAE (olive trees, cypresses, European streets, snow).
On-topic for this UAE visa and residency consultancy (the photo must say "UAE visa" at first sight): a small UAE flag, closed passports with a plain cover, visa application forms in a folder, entry stamps, blank Emirates-ID-style cards, a consultant's desk with visa folders, application forms being prepared, consultants going through papers with clients, families sorting paperwork, new home keys with a property brochure, modern offices and homes, luggage and travel, closed passports with a plain cover, blank gold or white cards. No landmarks or skylines are needed. Plain office objects alone (a wallet, mugs, a pen, a laptop) with no visa element are generic: match 4 or less. A plain passport cover or a blank card is fine as long as nothing on it is readable.
${propText === 'official' ? 'Allowed exception: the UAE national emblem and the exact words UNITED ARAB EMIRATES, PASSPORT or GOLDEN VISA on a passport cover or card prop. Reject them if the lettering is misspelled, garbled or invented, or if any personal data, ID number or face appears.\n' : propText === 'passport' ? 'Allowed exception: a simple crest and the single word PASSPORT, spelled exactly, on a passport cover. Any other lettering, or PASSPORT misspelled or garbled, still counts as visible text.\n' : propText === 'visa' ? 'Allowed exception: these exact words, spelled correctly and cleanly printed, on a card, folder, passport cover or form header: UAE GOLDEN VISA, GOLDEN VISA, UAE VISA, VISA, PASSPORT, RESIDENCE VISA. Small text on forms that is fully out of focus is fine too. Reject misspelled, garbled or invented words, and any personal data, names, numbers, dates or official emblems.\n' : ''}Realism: 9-10 = indistinguishable from a professional photo, 7-8 = convincing photo with tiny flaws, 5-6 = clearly AI-looking, under 5 = broken.
Do not fail a picture only because a small detail of the scene description is missing or different (the number of people or objects, a pose, an object left out); judge the photo itself.
Match: how clearly a reader connects this picture with the article title, 0-10 (7+ = obviously about this topic, under 5 = generic or unrelated).
Return JSON only: {"ok": true|false, "realism": 0-10, "match": 0-10, "issues": ["…"]}`,
    images: [{ mime: 'image/jpeg', data: small.toString('base64') }],
    temperature: 0,
    maxTokens: 1500,
    timeoutMs: 60_000,
  });
  const realism = Math.max(0, Math.min(10, Number(r?.realism) || 0));
  const ALLOWED = /^(uae golden visa|golden visa|uae visa|visa|passport|residence visa|uae)$/i;
  // a small checker model often flags our allowed visa words as 'text': such a note is dropped when every quoted
  // word is an allowed one and nothing says it is misspelled or garbled
  const issues = (Array.isArray(r?.issues) ? r.issues.map(String).slice(0, 6) : []).filter((i: string) => {
    if (propText !== 'visa') return true;
    const q = [...i.matchAll(/['"\u2018\u201c]([^'"\u2019\u201d]{2,30})['"\u2019\u201d]/g)].map((m) => m[1].trim());
    return !(q.length && q.every((w) => ALLOWED.test(w)) && !/garbl|misspel|wrong|distort|illegib|gibberish|nonsens|invented|partial/i.test(i));
  });
  const match = r?.match == null ? 10 : Math.max(0, Math.min(10, Number(r.match) || 0));
  if (title && match < 5) issues.push(`does not fit the article title (match ${match}/10)`);
  return { ok: !!r?.ok && realism >= realismNeeded(cfg.images.minRealism, kind) && (!title || match >= 5), realism, match, issues };
}

// ---------------------------------------------------------------- output

async function saveWebp(buf: Buffer, name: string, alt: string): Promise<{ url: string; size: number }> {
  const file = new File([new Uint8Array(buf)], `${name}.webp`, { type: 'image/webp' });
  const saved = await savePublicFile(file);
  await prisma.media.create({ data: { filename: saved.filename, url: saved.url, mime: 'image/webp', size: saved.size, alt: alt.slice(0, 300) } }).catch(() => null);
  return { url: saved.url, size: saved.size };
}

export type PictureSpec = { purpose: string; hint?: string; alt: string; kind: 'cover' | 'inline'; placement?: string; idea?: string; types?: string[]; section?: { heading: string; text: string }; brief?: DesignBrief; others?: string[]; safeOnly?: boolean; required?: boolean };
export type PictureResult = { ok: true; url: string; ogUrl?: string; width: number; height: number; alt: string; hash: string; sharpness: number; realism: number; attempts: number; sceneType?: string } | { ok: false; reason: string; attempts: number };

/**
 * The AI photo editor: three concrete, realistic scenes that clearly fit this article (title, section,
 * summary), in the style of the library photo when there is one. Safe for picture models: no readable
 * text or numbers, people only at a natural distance.
 */
export async function pictureConcept(spec: PictureSpec, ctx: { topic: string; focusKeyword: string; summary?: string; headings?: string[]; articleText?: string }, refCaption: string, cfg: AutoConfig, banner = false, types: string[] = [], recentAlts: string[] = [], backdrop = false, refIdea = false): Promise<{ scenes: string[]; alts: string[]; alt: string }> {
  const passportRule = cfg.images.officialSymbols
    ? 'Passports may show the UAE national emblem and the words UNITED ARAB EMIRATES and PASSPORT in gold on the cover (spelled exactly); cards may say GOLDEN VISA. No personal data, names, ID numbers, photos of a person or barcodes.'
    : 'Only these exact words may appear, written in quotes in the scene so they are printed right: "UAE GOLDEN VISA", "UAE VISA", "VISA", "PASSPORT". Nothing else readable: no names, numbers, dates, ID numbers, photos of a person, barcodes or official emblems.';
  // no fixed scene list: the AI reads the words and picks the subject; only the camera view differs per scene
  const kinds = backdrop
    ? (types.length ? types : ['desk']).map((id, i) => `${i + 1}. ${localiseCity(sceneType(id)?.brief || id, ctx.topic)}`).join('\n')
    : '1. a medium shot of the main moment or objects\n2. a different angle of the same subject\n3. a close-up of the most telling detail';
  void types;
  const task = backdrop
    ? `Write 3 scenes for the BACKDROP photo of a designed article cover. A gold card graphic is placed on the centre-right of the photo afterwards, so the photo is a clean, premium close-up scene that fits the title (for example a tidy desk with closed folders, a pen and a dark leather document wallet, or an application form being prepared), with the lower right corner calm and simple. Nobody's face. Soft warm light, left third pale and soft. NEVER skylines, city views, towers, buildings, palm trees, sea, river, water, desert or open sky: an indoor or close-up scene only.
Use these 3 kinds, in this order, as backdrops:
${kinds}
Rules:
- Photorealistic, indoors or close-up, no landscape.
- No text, numbers, logos or signs.
- Each scene 1-2 sentences, at most 50 words.`
    : banner
    ? `Write 3 rich, detailed scenes for the photo half of a designed article cover (the title is drawn on the left, so the photo itself carries no words). A reader must see "UAE visa" at a glance and connect it with THIS title. The people and the subject fill the RIGHT half of the frame, large and close, and nobody's face is in the left half; the left third stays bright and simple (soft warm daylight, pale out-of-focus background).
Make the 3 scenes 3 DIFFERENT kinds of picture, in this order:
${kinds}
Shape each kind around THIS title so it could not be used for another article. Build the scene from the COVER TEXT and the article: the objects and people that show what the left side says (documents being prepared, an application form being filled in at a desk, a consultant going through papers with a client, new house keys with a property brochure, a family sorting paperwork at a table). FIRST show exactly who or what the title is about, as the main subject (for example a doctor or nurse in scrubs for a doctors title, a blank Emirates-ID-style card held in a hand for an Emirates ID title, house keys in a new apartment for a property title, a grandmother and grandfather arriving with luggage for a parents title, a student in a graduation gown for a students title). THEN add one or two visa elements so it is clearly a UAE VISA story, chosen from what the words say, for example a small UAE flag on a desk stand, a closed passport with a plain cover, a visa application form in a clear folder (its text out of focus), an entry stamp next to a passport, a document folder whose cover shows only the two words "UAE VISA", a person holding up a gold card that shows only "GOLDEN VISA" and "UAE" (for a Golden Visa post), a passport whose cover shows only the word "PASSPORT" (no eagle, crest or national emblem), a document checklist on a clipboard, a consultant handing a client a folder of visa papers, a family with their passports ready. Never plain office objects alone (no wallets, mugs or pens as the subject). No laptops, tablets, phones, screens, brochures, books or newspapers: they fill up with wrong words. Forms and documents are generic, with no readable text, no logos and no official emblems. NEVER skylines, city views, towers, buildings, palm trees, sea, river, water, desert or open sky: an indoor or close-up scene only.
Rules:
- Photorealistic, bright warm golden-hour light, layered depth (detailed foreground, clear middle ground, a softly blurred modern office or home interior behind), gold, white and black tones. Never dark rooms or black backgrounds. Never an almost empty table.
- People only at a natural distance (medium shot, side, back or three-quarter view); no close-up faces or hands, and nobody holds a passport, card or document.
- One real place per scene, shot in one take: never a view of one place through the window of another (no airliner interiors, no scenes inside windows).
- ${passportRule}
- No other text, numbers, prices, logos, signs, flags with writing or screens with content.
- Each scene 2-3 sentences, at most 70 words.`
    : `Write 3 photo scenes for this picture. Read ${spec.section ? 'THE SECTION it belongs to' : 'the title and the article'} and show exactly what those words are about (who, what object, what moment): a reader must connect the photo with that text at a glance, and it could not be used for another text. Three views, in this order:
${kinds}
FIRST show exactly who or what the title is about, as the main subject (for example a doctor or nurse in scrubs for a doctors title, a blank Emirates-ID-style card held in a hand for an Emirates ID title, house keys in a new apartment for a property title, a grandmother and grandfather arriving with luggage for a parents title, a student in a graduation gown for a students title). THEN add one or two visa elements so it is clearly a UAE VISA story, chosen from what the words say, for example a small UAE flag on a desk stand, a closed passport with a plain cover, a visa application form in a clear folder (its text out of focus), an entry stamp next to a passport, a document folder whose cover shows only the two words "UAE VISA", a person holding up a gold card that shows only "GOLDEN VISA" and "UAE" (for a Golden Visa post), a passport whose cover shows only the word "PASSPORT" (no eagle, crest or national emblem), a document checklist on a clipboard, a consultant handing a client a folder of visa papers, a family with their passports ready. Never plain office objects alone (no wallets, mugs or pens as the subject). No laptops, tablets, phones, screens, brochures, books or newspapers: they fill up with wrong words. NEVER skylines, city views, towers, buildings, landmarks, palm trees, sea, river, water, desert or open sky: an indoor or close-up scene only. Nothing old-fashioned: modern, premium, professional.
Rules:
- Photorealistic editorial photo, natural light, believable details. Different place or camera angle in each scene.
- People are welcome when they help, but at a natural distance (side or back view, or medium shot); never close-up faces or hands.
- Nothing readable except the exact quoted words allowed above: no other text, numbers, prices, logos, signs, screens with content or open documents.
- One real place per scene, shot in one take (no view of another place inside a window).
- Each scene 1-2 sentences, at most 50 words.`;
  const r = await completeJson<{ scenes?: string[]; alts?: string[]; alt?: string }>({
    system: 'You are the photo editor of a UAE visa and Dubai travel blog. You pick realistic photos that a reader instantly connects with the article.',
    prompt: `ARTICLE TITLE: ${ctx.topic}
FOCUS KEYWORD: ${ctx.focusKeyword}
PICTURE FOR: ${spec.kind === 'cover' ? 'the cover (top of the article)' : 'a picture inside the article: another, different view of what the TITLE is about'}
${ctx.summary ? `ARTICLE SUMMARY: ${String(ctx.summary).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 600)}\n` : ''}${ctx.headings?.length ? `ARTICLE SECTIONS: ${ctx.headings.slice(0, 10).join(' | ')}\n` : ''}${spec.kind === 'inline' && spec.section ? `THIS PICTURE BELONGS TO THE SECTION: ${spec.section.heading}: ${String(spec.section.text || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 500)}\n` : ctx.articleText ? `ARTICLE START: ${String(ctx.articleText).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 1200)}\n` : ''}The picture follows the title AND what the article really says: its subject, who it is for and the place. ${backdrop ? 'This is a BACKDROP behind the gold card: no people near the camera, nobody in the centre or right half of the frame, only the place itself.' : `${SUBJECT_RULE} ${PEOPLE_RULE}`} ${placeOf(`${ctx.topic} ${ctx.summary || ''}`) ? `PLACE: ${placeOf(`${ctx.topic} ${ctx.summary || ''}`)!.name} only (${placeOf(`${ctx.topic} ${ctx.summary || ''}`)!.look}); never the Dubai skyline or Burj Khalifa.` : 'PLACE: the UAE city the article is about (the Dubai skyline only when the article is about Dubai or names no city).'}
${refCaption ? `${refIdea ? 'OUR LIBRARY PHOTO THAT FITS THIS TITLE (take it as an IDEA for the kind of scene and mood; create your own new scene, never a copy)' : 'OUR LIBRARY PHOTO TO TAKE STYLE FROM (colours and light only)'}: ${refCaption}\n` : ''}${recentAlts.length ? `OUR RECENT PICTURES (do NOT repeat their place, objects, people or composition; this picture must look clearly different): ${recentAlts.slice(0, 14).join(' | ')}\n` : ''}${spec.idea ? `THE ADMIN'S OWN IDEA FOR THIS PICTURE (follow it closely; only change what breaks the rules below): ${spec.idea}\n` : ''}HOUSE STYLE: ${cfg.images.houseStyle || 'bright, calm, premium, natural light, subtle warm gold accents'}

${task}
FIRST understand the title: in "understanding", say in one sentence what this post is about, who it is for and the one moment or object that shows it best. THEN write every scene from that understanding, so each photo clearly shows what this post is about, not a general visa photo. The whole main subject is fully in the frame: nothing important cut off at the edges, no cropped heads, hands or cards, and it stands out clearly (sharp, well lit, uncluttered background).
Return JSON only: {"understanding": "", "scenes": ["", "", ""], "alts": ["short alt text for scene 1", "for scene 2", "for scene 3"]} (alt texts describe what is visible and include the focus keyword where natural)`,
    temperature: 0.8,
    maxTokens: 2000,
    timeoutMs: 60_000,
  });
  const raw = (Array.isArray(r?.scenes) ? r.scenes : []).map((x: unknown) => localiseCity(String(x || ''), ctx.topic));
  const rawAlts = Array.isArray(r?.alts) ? r.alts : [];
  const keep = raw.map((x, i) => ({ scene: String(x).trim(), alt: String(rawAlts[i] || '').trim().slice(0, 200) })).filter((x) => x.scene.length > 15).slice(0, 4);
  return { scenes: keep.map((x) => x.scene), alts: keep.map((x) => x.alt), alt: keep[0]?.alt || String(r?.alt || '').trim().slice(0, 200) };
}

// ---------------------------------------------------------------- variety across the blog

const RECENT_KEY = 'autopublisher.recentScenes';
let recentChain: Promise<unknown> = Promise.resolve();

/** Kinds of picture used most recently (newest first) and the alt texts of the latest pictures */
export async function recentPictures(): Promise<{ types: string[]; alts: string[] }> {
  const row = await prisma.setting.findUnique({ where: { key: RECENT_KEY } }).catch(() => null);
  let types: string[] = [];
  try {
    const v = JSON.parse(row?.value || '[]');
    if (Array.isArray(v)) types = v.map(String).slice(0, 30);
  } catch {}
  const media = await prisma.media
    .findMany({ where: { OR: [{ filename: { contains: '-cover-' } }, { filename: { contains: '-inline-' } }], NOT: { alt: '' } }, orderBy: { createdAt: 'desc' }, take: 14, select: { alt: true } })
    .catch(() => [] as { alt: string }[]);
  return { types, alts: media.map((m) => String(m.alt || '').slice(0, 120)).filter(Boolean) };
}

/** Notes the kind of picture just used, so the next ones pick something else (one write at a time) */
async function remember(res: PictureResult, type?: string): Promise<PictureResult> {
  if (!res.ok || !type) return res;
  recentChain = recentChain
    .then(async () => {
      const { types } = await recentPictures();
      const value = JSON.stringify([type, ...types].slice(0, 30));
      await prisma.setting.upsert({ where: { key: RECENT_KEY }, create: { key: RECENT_KEY, value }, update: { value } });
    })
    .catch(() => null);
  await recentChain;
  return { ...res, sceneType: type };
}

/** What the cover photo must show, read straight from the title (so the picture always matches it).
 *  Two versions: people and objects only. People come first only when the title is about people. */
const CLEAR = ' Crisp, sharp, high detail, clear bright photo, true colours.';
const RIGHT = ' The main subject is on the RIGHT half of the frame (any people stand at the far right, no person in the left half); the left third is a plain pale wall with nothing in it. Bright warm daylight, photorealistic, nothing readable anywhere, no logos.' + CLEAR;
const SUBJECTS: [RegExp, string, string][] = [
  [/\b(family|families|spouse|wife|husband|child|children|kids|parents?|dependents?|sponsor)/, 'A happy family (father, mother and two young children) arriving with suitcases at the door of their bright new home.', 'Two big suitcases and two small children\'s backpacks standing together by the open door of a bright new family home, a closed document folder on a side table.'],
  [/\b(property|real estate|apartment|villa|off-plan|home ?owner|mortgage)/, 'A smiling couple receiving the keys to their new bright modern apartment from a consultant in a sunlit living room.', 'A set of plain smooth house keys on a gold ring (no engraving) lying on a closed property brochure on a marble table in a bright new modern apartment living room.'],
  [/\bretire/, 'A smiling retired couple in their sixties sitting at a bright home table with coffee, looking through a closed folder together.', 'Two coffee cups, reading glasses and a closed folder on a bright home table by a sunny window with a comfortable armchair.'],
  [/\b(student|university|graduate|education|school)/, 'A proud young graduate in a cap and gown holding a closed folder in a bright modern university hall.', 'A graduation cap resting on a stack of closed books and a closed folder on a bright library desk.'],
  [/\b(doctor|medical|healthcare|nurse|clinic|health)/, 'A friendly doctor in a white coat talking with a client in a bright modern clinic consultation room.', 'A stethoscope lying on a closed folder on a clean white clinic desk, a bright modern clinic room behind.'],
  [/\b(freelanc|remote work|digital nomad)/, 'A freelancer working at a tidy home office desk with a laptop seen from behind (screen not visible).', 'A closed laptop, a coffee cup, headphones and a closed notebook on a tidy bright home office desk.'],
  [/\b(employ|employment|job|work permit|labou?r|hr\b|employer|salary)/, 'A new employee shaking hands with a friendly HR manager across a bright modern office desk.', 'A new employee welcome set on a bright office desk: a closed folder, a lanyard with a blank card, a pen and a small plant.'],
  [/\b(business|company|entrepreneur|startup|start-up|trade licen|investor|invest)/, 'An investor and a consultant shaking hands across a modern meeting table in a bright premium office.', 'A premium meeting table with two closed leather folders, a fountain pen and two coffee cups, a bright modern boardroom behind.'],
  [/\b(renew|renewal|expir|extend|extension)/, 'A consultant handing a client a closed folder across a desk in a bright office.', 'A small desk calendar, a closed folder and a pen on a tidy bright office desk.'],
  [/\b(cost|fee|fees|price|how much|budget)/, 'A client and a consultant at a desk going through costs together, a closed folder between them.', 'A visa application folder, a closed passport and a gold pen on a clean bright desk, neatly arranged.'],
  [/\b(requirement|document|checklist|eligib|apply|application|how to|step)/, 'A consultant explaining a checklist on a clipboard (blank paper) to a client across a desk in a bright office.', 'A clipboard with blank paper, a pen and a neat stack of closed document folders on a bright consultant desk.'],
];
export function titleSubjects(title: string, layout: 'right' | 'free' = 'right'): string[] {
  const t = title.toLowerCase();
  const hit = SUBJECTS.find(([re]) => re.test(t));
  const pair = hit ? [hit[1], hit[2]] : ['A consultant going through papers with a client across a desk in a bright premium office.', 'A neat stack of closed document folders, a pen and a coffee cup on a bright consultant desk.'];
  // people only where the title is about people (family, retirees, students, doctors); otherwise the objects of the topic
  const aboutPeople = /\b(family|families|spouse|wife|husband|child|children|kids|parents?|dependents?|sponsor|retire|student|graduate|doctor|nurse)/.test(t);
  // a title not about people never gets people, not even on the second try (a closer view of the same objects instead)
  const order = aboutPeople ? pair : [pair[1], `${pair[1]} Seen closer, from a slightly higher angle, nobody in the picture.`];
  const visa = ' A closed passport with a plain dark cover and a small UAE flag on a desk stand are clearly in the scene.';
  return order.map((x) => x + visa + (layout === 'right' ? RIGHT : ' Bright natural daylight, photorealistic, indoors or close-up, nothing readable anywhere, no logos.' + CLEAR));
}
/** The picture inside the article follows its own section heading (falls back to the title) */
export function sectionSubjects(heading: string, title: string): string[] {
  const h = String(heading || '').toLowerCase();
  const base = titleSubjects(SUBJECTS.some(([re]) => re.test(h)) ? heading : title, 'free');
  // in a Golden Visa article a smooth plain gold card (blank, nothing on it) ties the scene to the visa
  return /golden visa/i.test(title) ? base.map((x) => x.replace(/^([^.]*\.)/, '$1 A smooth plain gold card, completely blank, lies among the items.')) : base;
}
export const titleSubject = (title: string) => titleSubjects(title)[0];

/** Who or what a title is about, and how to recognise it in a scene the AI wrote */
const MUST_SHOW: [RegExp, RegExp, string][] = [
  [/\bparents?\b/i, /\b(elderly|grand(mother|father|parents)|older|senior|sixties|seventies|parents)\b/i, 'An elderly couple in their sixties (the visiting parents)'],
  [/\b(student|graduate|universit|grades)/i, /\b(student|graduate|gown|mortarboard|campus)\b/i, 'A young student in a graduation cap and gown'],
  [/\b(doctor|nurse|medical|healthcare|physician)/i, /\b(doctor|nurse|scrubs|white coat|stethoscope)\b/i, 'A doctor in a white coat with a stethoscope'],
  [/emirates id/i, /\b(id card|emirates.id|identity card)\b/i, 'A smooth blank Emirates-ID-style card held in a hand, nothing printed on it'],
  [/\b(property|real estate|apartment|villa|home ?owner)/i, /\b(keys?|apartment|villa|new home|living room)\b/i, 'Shiny house keys on a gold key ring in a bright new apartment'],
  [/\b(family|wife|husband|children|kids|spouse|dependents?)\b/i, /\b(family|children|kids|wife|mother|father|daughter|son)\b/i, 'A family (father, mother and two young children)'],
  [/\bretire/i, /\b(retire|retired|elderly|older|senior|sixties)\b/i, 'A smiling retired couple in their sixties'],
  [/\b(investor|invest|business|company|entrepreneur)/i, /\b(investor|business|meeting|handshake|boardroom|entrepreneur)\b/i, 'An investor shaking hands with a consultant in a bright premium office'],
];
/** Makes sure the title's own subject is in the scene: the AI often leaves it out */
export function withTitleSubject(scene: string, title: string): string {
  const need = MUST_SHOW.filter(([t, sc]) => t.test(title) && !sc.test(scene));
  let out = need.length ? `${need.map((n) => n[2]).join(', and ')} is the main subject of the photo. ${scene}` : scene;
  return out;
}

/** Behind our drawn GOLDEN VISA card: calm, premium surfaces with nothing a picture model could print words on */
const CARD_BACKDROPS = [
  'A softly lit premium light walnut desk surface seen close up, a gold fountain pen and a small green plant at the edge, warm daylight from a window, very shallow depth of field, nothing else on the desk. No papers, no documents, no screens, no people, nothing readable.',
  'A clean white marble table top close up with soft warm daylight and gentle shadows, a cup of Arabic coffee at the far edge, very shallow depth of field, nothing else on the table. No papers, no documents, no screens, no people, nothing readable.',
];

const SAFE_SCENE = [
  'A tidy premium consultant desk in soft daylight: closed document folders, a fountain pen, a dark leather document wallet and a cup of Arabic coffee, a softly blurred modern office behind. No people, no readable text.',
  'An application form being prepared on a light marble desk: a pen resting on generic blank papers, a closed leather folder and a calculator, soft window light, blurred office interior. No people, no readable text.',
  'A neat stack of closed document folders with a gold paper clip and a fountain pen on a walnut desk, warm light, blurred modern office shelves behind. No people, no readable text.',
  'A modern consultation room table with two closed folders, a leather document wallet and a laptop with a dark screen, soft daylight, blurred interior. No people, no readable text.',
  'New house keys with a gold key ring on top of a closed property brochure folder on a light desk, soft warm light, blurred modern living room behind. No people, no readable text.',
  'A family document organiser with closed folders and a dark leather document wallet on a dining table, soft morning light, blurred bright home interior. No people, no readable text.',
];

/**
 * A picture the AI art director designs from scratch for this title (or for the heading it sits under):
 * free style and layout, words only from the article, our logo added afterwards. 3 tries for a cover, 2 inside.
 */
async function produceDesigned(spec: PictureSpec, ctx: { topic: string; focusKeyword: string; variant: number; jobId?: string; summary?: string; headings?: string[]; articleText?: string }, cfg: AutoConfig): Promise<PictureResult> {
  const reasons: string[] = [];
  const brand = cfg.images.showLogo !== false ? await coverBrand(cfg).catch(() => null) : null;
  const look: Look = { emblem: brand?.emblem || null, designed: spec.kind === 'cover' };
  const facts = (await companyFacts(cfg).catch(() => ({ text: '' }))).text;
  const recent = await recentPictures().catch(() => ({ types: [] as string[], alts: [] as string[] }));
  const text = spec.kind === 'inline' && spec.section ? `${spec.section.heading}\n${spec.section.text}` : ctx.articleText || [ctx.summary, ...(ctx.headings || [])].filter(Boolean).join('\n');
  const tries = cfg.images.saveCredit ? (spec.kind === 'cover' ? 2 : 1) : spec.kind === 'cover' ? 3 : 2;
  for (let attempt = 1; attempt <= tries; attempt++) {
    let brief;
    try {
      // a new design every try: never the same pattern twice
      brief =
        attempt === 1 && spec.brief
          ? spec.brief
          : await designBrief({ title: ctx.topic, kind: spec.kind, heading: spec.section?.heading, text, facts, recent: recent.alts, recentDesigns: await recentDesigns(), others: [...(spec.others || []), ...(spec.brief?.look ? [spec.brief.look] : [])], officialSymbols: cfg.images.officialSymbols });
    } catch (e: any) {
      if (e instanceof AiError && (e.kind === 'quota' || e.kind === 'config')) throw e;
      reasons.push(`attempt ${attempt}: design step failed (${e?.message || e})`);
      continue;
    }
    let raw: Buffer;
    try {
      raw = await generateImage(designPrompt(brief, cfg.images.officialSymbols, spec.kind === 'cover'), cfg, null, { openaiOnly: spec.kind === 'cover' });
    } catch (e: any) {
      if (e instanceof AiError && (e.kind === 'quota' || e.kind === 'config')) throw e;
      reasons.push(`attempt ${attempt}: ${e?.message || e}`);
      continue;
    }
    const sharpScore = await sharpness(raw);
    const hash = await dhash(raw);
    const near = await nearestImage(hash);
    if (near.distance <= Math.min(6, cfg.quality.maxImageDistance)) {
      reasons.push(`attempt ${attempt}: too similar to a picture we used (distance ${near.distance})`);
      continue;
    }
    let v: { ok: boolean; realism: number; match?: number; issues: string[] };
    try {
      v = await visionCheck(raw, spec.kind === 'cover' ? ctx.topic : spec.section?.heading || ctx.topic, cfg, spec.kind, ctx.topic, 'none', brief.words);
    } catch (e: any) {
      if (e instanceof AiError && (e.kind === 'quota' || e.kind === 'config' || e.kind === 'auth')) throw e;
      v = { ok: true, realism: 0, issues: ['vision check unavailable'] };
    }
    if (!v.ok) {
      reasons.push(`attempt ${attempt}: check failed (quality ${v.realism}${v.issues.length ? `: ${v.issues.join(', ')}` : ''})`);
      continue;
    }
    const alt = brief.alt || spec.alt;
    await rememberDesign(brief.look);
    const finalLook: Look = look;
    return remember(await savePicture({ ...spec, alt }, ctx, raw, hash, sharpScore, v.realism, attempt, finalLook), 'design');
  }
  return { ok: false, reason: reasons.join(' · ') || 'no attempt succeeded', attempts: tries };
}

const DESIGNS_KEY = 'autopublisher.recentDesigns';
/** What the latest designed pictures looked like (newest first), so new ones look different */
async function recentDesigns(): Promise<string[]> {
  const row = await prisma.setting.findUnique({ where: { key: DESIGNS_KEY } }).catch(() => null);
  try {
    const v = JSON.parse(row?.value || '[]');
    return Array.isArray(v) ? v.map(String).slice(0, 15) : [];
  } catch {
    return [];
  }
}
async function rememberDesign(look: string) {
  if (!look) return;
  recentChain = recentChain
    .then(async () => {
      const value = JSON.stringify([look, ...(await recentDesigns())].slice(0, 15));
      await prisma.setting.upsert({ where: { key: DESIGNS_KEY }, create: { key: DESIGNS_KEY, value }, update: { value } });
    })
    .catch(() => null);
  await recentChain;
}

/**
 * Designs all pictures of one article one after another, each seeing the designs before it, so the cover and
 * the inside pictures never look alike. The pictures themselves are then made at the same time.
 */
export async function planDesigns(specs: PictureSpec[], ctx: { topic: string; articleText?: string; summary?: string; headings?: string[] }, cfg: AutoConfig): Promise<PictureSpec[]> {
  if (cfg.images.coverStyle !== 'design' || isFakeAi()) return specs;
  const facts = (await companyFacts(cfg).catch(() => ({ text: '' }))).text;
  const recent = await recentPictures().catch(() => ({ types: [] as string[], alts: [] as string[] }));
  const past = await recentDesigns();
  const looks: string[] = [];
  const out: PictureSpec[] = [];
  for (const spec of specs) {
    const text = spec.kind === 'inline' && spec.section ? `${spec.section.heading}\n${spec.section.text}` : ctx.articleText || [ctx.summary, ...(ctx.headings || [])].filter(Boolean).join('\n');
    const brief = await designBrief({ title: ctx.topic, kind: spec.kind, heading: spec.section?.heading, text, facts, recent: recent.alts, recentDesigns: past, others: [...looks], officialSymbols: cfg.images.officialSymbols }).catch(() => undefined);
    if (brief?.look) looks.push(brief.look);
    out.push({ ...spec, brief, others: [...looks] });
  }
  return out;
}

/** Problems that make a picture unusable even as a fallback (text, logos, broken hands or faces) */
const SERIOUS = /\b(text|letters?|numbers?|digits?|logos?|watermarks?|brand(ing|s)?|fingers?|hands?|faces?|emblems?|signs?|signage|captions?|readable|writing|words?)\b/i;

/**
 * Makes one picture: generate → sharpness → duplicate check → vision check. Covers get 4 attempts,
 * inline pictures 2 (they are optional). If no cover attempt passes, the best clean attempt is used
 * when it is at most one point under the minimum and has no serious problem (text, logos, hands, faces).
 * Saves WebP files (cover 1600×900 + Open Graph 1200×630, inline 1200 wide).
 */
export async function producePicture(spec: PictureSpec, ctx: { topic: string; focusKeyword: string; variant: number; jobId?: string; summary?: string; headings?: string[]; articleText?: string }, cfg: AutoConfig): Promise<PictureResult> {
  if (cfg.images.coverStyle === 'design' && !isFakeAi()) {
    const designed = await produceDesigned(spec, ctx, cfg);
    if (designed.ok === true) return designed;
    // no plain stock-style photo instead: a cover is always a ChatGPT design (the article makes a new design
    // round when this one failed); an inside picture that failed is simply left out
    await autoLog('warn', `Designed picture failed (${designed.reason.slice(0, 300)})`, ctx.jobId);
    return designed;
  }
  const reasons: string[] = [];
  // covers in "banner" style: the AI makes the photo, the title/cards/logo are drawn on top in the site's style
  const banner = spec.kind === 'cover' && cfg.images.coverStyle === 'banner';
  const brand = banner || cfg.images.showLogo ? await coverBrand(cfg) : null;
  const words = banner ? await coverText({ title: ctx.topic, summary: ctx.summary, headings: ctx.headings, facts: (await companyFacts(cfg).catch(() => ({ text: '' }))).text }) : null;
  // a title about a visa gets the gold UAE GOLDEN VISA card on its cover (drawn by us, so the lettering is exact)
  // only when the cover designer says the visa itself is the subject, and not on every cover in a row
  const lastKinds = (await recentPictures().catch(() => ({ types: [] as string[] }))).types.slice(0, 2);
  // a GOLDEN VISA title always shows the gold card, so the reader sees "golden visa" at a glance
  // the right side follows the title: no fixed gold card (only if the card setting is on and the designer asks)
  // a GOLDEN VISA title about the visa itself (cost, requirements, how to apply, renewal, eligibility) shows our drawn
  // gold GOLDEN VISA card on a calm scene of its topic; titles about people, property, business, students or doctors
  // show their own real scene instead (so the card is never on every cover)
  const ownScene = /\b(family|families|spouse|wife|husband|child|children|kids|parents?|dependents?|sponsor|property|real estate|apartment|villa|retire|student|graduate|universit|doctor|nurse|medical|business|company|entrepreneur|startup|freelanc|employ|job)\b/i.test(ctx.topic);
  // the drawn card only when the admin switched it on (never fixed on every Golden Visa cover)
  const visaCard = !!(banner && cfg.images.visaCard === 'auto' && /golden visa|golden residen/i.test(ctx.topic) && !ownScene && !spec.idea);
  void lastKinds;
  const look: Look = { banner: banner && brand && words ? { text: words, brand, visaCard } : undefined, emblem: cfg.images.showLogo ? brand?.emblem || null : null };
  const symbols = banner && cfg.images.officialSymbols;
  // credit saver: cover = one scene try + the safe try; inside picture = one try
  const maxAttempts = spec.safeOnly ? 1 : cfg.images.saveCredit ? (spec.kind === 'cover' || spec.required ? 2 : 1) : spec.kind === 'cover' ? 4 : 2;
  const needed = realismNeeded(cfg.images.minRealism, spec.kind);
  let best: { raw: Buffer; hash: string; sharp: number; realism: number; attempt: number } | null = null;
  // a photo from the admin's library (best match for this title/section) as inspiration, if there are any
  const ref = await pickReference(`${ctx.topic} ${ctx.focusKeyword}`).catch((e) => {
    void autoLog('warn', `Photo library not available: ${e instanceof Error ? e.message : e}`, ctx.jobId);
    return null;
  });
  const refImg = ref ? await referenceImage(ref.url).catch(() => null) : null;
  if (ref && refImg) await autoLog('info', `Using library photo as inspiration (${spec.kind}): ${ref.caption || ref.url}`, ctx.jobId);
  // a different kind of picture than the blog's recent ones (and than the other pictures of this article)
  const recent = await recentPictures();
  const chosen = spec.types?.length ? spec.types : pickSceneTypes([`${ctx.topic} ${ctx.topic} ${ctx.focusKeyword} ${ctx.summary || ''} ${(ctx.headings || []).join(' ')}`], recent.types, ctx.variant)[0];
  // a second round of covers starts from the backup kinds
  const rotated = chosen.slice(ctx.variant % 2 && spec.kind === 'cover' && !spec.types ? 1 : 0).concat(chosen).slice(0, 3);
  // behind the gold card: the skyline with the UAE flag first, then calm backdrops fitted to the title
  const types = visaCard ? ['desk', ...rotated.filter((t) => t !== 'desk' && t !== 'flag-skyline')].slice(0, 3) : rotated;
  // scenes written for THIS article by the AI photo editor (so the picture fits the title)
  // the photo follows the words on the left side of the cover
  const conceptCtx = words ? { ...ctx, summary: `${ctx.summary || ''}\nCOVER TEXT (left side of the cover): ${words.line1} ${words.line2}. ${words.subtitle}. Points: ${(words.cards || []).map((c: { label: string }) => c.label).join(', ')}` } : ctx;
  // covers follow the title, inside pictures their own section: straight from the words (fast, and never a skyline)
  const direct = spec.idea ? null : visaCard ? CARD_BACKDROPS.map((x) => x + ' Bright, photorealistic, crisp.') : null;
  const concept = direct ? { scenes: direct, alts: direct.map((x) => `${x.split(/[;.(]/)[0].trim()}, ${spec.section?.heading || ctx.focusKeyword || ctx.topic}`.slice(0, 200)), alt: '' } : await pictureConcept(spec, conceptCtx, ref && refImg ? ref.caption : '', cfg, banner, types, recent.alts, visaCard, !!ref?.matched).catch((e) => {
    if (e instanceof AiError && (e.kind === 'quota' || e.kind === 'config')) throw e;
    void autoLog('warn', `Picture idea step failed, using house scenes: ${e instanceof Error ? e.message : e}`, ctx.jobId);
    return { scenes: [] as string[], alts: [] as string[], alt: '' };
  });
  // the AI writes the scenes from the words; any scene with a skyline, landmark, palm tree or water is dropped
  if (!direct) {
    const OUT = /\b(skylines?|city ?views?|cityscapes?|skyscrapers?|towers?|high-?rises?|city lights|burj|landmarks?|palm|palms|date trees?|sea|ocean|river|lagoon|waterfront|beach|desert|dunes|corniche|open sky|mosque|minaret|laptops?|tablets?|phones?|screens?|monitors?|brochures?|books?|newspapers?)\b/i;
    const keep = concept.scenes.map((sc, i) => ({ sc, alt: concept.alts[i] })).filter((x) => x.sc && !OUT.test(x.sc));
    // the subject of the title (or of the section, for a picture inside the article) is always in the scene
    const subjectText = spec.kind === 'inline' && spec.section?.heading ? `${spec.section.heading} ${ctx.topic}` : ctx.topic;
    if (keep.length) { concept.scenes = keep.map((x) => withTitleSubject(x.sc, subjectText)); concept.alts = keep.map((x) => x.alt); }
    else {
      // last resort only: a plain scene of the same subject read from the words (the AI gave nothing usable)
      const fb = banner ? titleSubjects(ctx.topic) : spec.kind === 'inline' ? sectionSubjects(spec.section?.heading || '', ctx.topic) : [];
      concept.scenes = fb; concept.alts = fb.map((x) => `${x.split(/[;.(]/)[0].trim()}, ${spec.section?.heading || ctx.focusKeyword || ctx.topic}`.slice(0, 200));
      if (fb.length) void autoLog('info', `Picture idea had only outdoor scenes, using a plain scene of the same subject (${spec.kind})`, ctx.jobId);
    }
  }
  // the alt text must describe the scene that was actually used (attempt k uses scene k)
  const generic = /—|^cover|illustration for/i.test(spec.alt);
  const safeAlt = `${titleSubject(ctx.topic).split(/[;.]/)[0]}, ${ctx.focusKeyword || ctx.topic}`.slice(0, 200);
  const altFor = (attempt: number) => (spec.kind === 'cover' && attempt === maxAttempts && (attempt > 1 || spec.safeOnly) ? (generic ? safeAlt : spec.alt) : '') || (generic && concept.scenes.length ? concept.alts[(attempt - 1) % concept.scenes.length] || concept.alt : '') || spec.alt;
  let safeRetry = 0;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    // the last cover try is the safest kind of photo (architecture, no people, no documents), so a cover is almost always ready
    const safeTry = spec.kind === 'cover' && attempt === maxAttempts && (attempt > 1 || !!spec.safeOnly);
    const scene0 = safeTry && visaCard ? CARD_BACKDROPS[(attempt + safeRetry) % CARD_BACKDROPS.length] : safeTry ? (safeRetry ? SAFE_SCENE[(Math.abs(ctx.variant) + safeRetry * 3) % SAFE_SCENE.length] : titleSubjects(ctx.topic)[1]) : concept.scenes.length ? concept.scenes[(attempt - 1) % concept.scenes.length] : undefined;
    // the last try after wrong words: the same subject with only the UAE flag (no passports, papers, cards or screens,
    // so nothing can be misspelled) - every article still gets a clean picture that fits it
    const wordsWentWrong = reasons.some((r) => /\b(text|letters?|reads|words?|spelled|misspell|garbled)\b/i.test(r));
    const lastClean = attempt === maxAttempts && attempt > 1 && wordsWentWrong && !visaCard
      ? `${withTitleSubject('', spec.kind === 'inline' && spec.section?.heading ? `${spec.section.heading} ${ctx.topic}` : ctx.topic) || 'A consultant welcoming a client in a bright premium office is the main subject of the photo.'} A small UAE flag stands on a desk stand beside them. Nothing written anywhere: no passports, papers, folders, cards, signs or screens.`
      : null;
    // behind the gold card the photo is only the place: nobody in it, so the card never covers a face
    const scene = lastClean ? lastClean : visaCard && scene0 ? `${scene0} The scene is completely empty, nobody in it, only the objects; the lower right corner is calm and simple.` : scene0;
    const prompt = buildImagePrompt({ purpose: spec.purpose, hint: attempt === 1 ? spec.hint : undefined, topic: ctx.topic, houseStyle: cfg.images.houseStyle, variant: ctx.variant + attempt * 5, scene, withReference: !!refImg && !safeTry, refIdea: !!ref?.matched, symbols, still: banner || spec.kind === 'inline' });
    let raw: Buffer;
    try {
      raw = await generateImage(prompt, cfg, safeTry ? null : refImg, { openaiOnly: spec.kind === 'cover' });
    } catch (e: any) {
      if (e instanceof AiError && (e.kind === 'quota' || e.kind === 'config')) throw e;
      reasons.push(`attempt ${attempt}: ${e?.message || e}`);
      continue;
    }
    const sharpScore = await sharpness(raw);
    if (sharpScore < cfg.images.minSharpness) {
      reasons.push(`attempt ${attempt}: too soft (sharpness ${sharpScore} < ${cfg.images.minSharpness})`);
      continue;
    }
    const hash = await dhash(raw);
    const near = await nearestImage(hash);
    if (near.distance <= cfg.quality.maxImageDistance) {
      reasons.push(`attempt ${attempt}: too similar to a picture we used (distance ${near.distance})`);
      // the safe skyline try gets one more go with a different place
      if (safeTry && safeRetry === 0) {
        safeRetry = 1;
        attempt--;
      }
      continue;
    }
    let v: { ok: boolean; realism: number; match?: number; issues: string[] };
    if (isFakeAi()) v = { ok: true, realism: 9, issues: [] };
    else {
      try {
        // behind the gold card the photo is only a calm backdrop: judge its quality, not whether it shows the topic
        v = await visionCheck(raw, visaCard ? 'a calm, clean close-up desk or office scene used behind a drawn card on a website header' : scene || spec.purpose, cfg, spec.kind, visaCard ? '' : ctx.topic, symbols ? 'official' : 'visa');
      } catch (e: any) {
        // budget / missing key stop the job as before; a garbled or failed answer from the checker is not a
        // verdict on the picture — it already passed sharpness and duplicate checks, so keep it and say so
        if (e instanceof AiError && (e.kind === 'quota' || e.kind === 'config' || e.kind === 'auth')) throw e;
        await autoLog('warn', `Vision check could not run (${e?.message || e}) — picture kept after sharpness and duplicate checks.`, ctx.jobId);
        v = { ok: true, realism: 0, issues: ['vision check unavailable'] };
      }
    }
    // behind our drawn card the photo is only a soft backdrop: a clean one (nothing readable, no logos) at realism 6 is fine
    const TEXTY = /\b(text|letters?|numbers?|digits?|logos?|watermarks?|brand(ing|s)?|readable|writing|words?)\b/i;
    if (!v.ok && visaCard && v.realism >= 6 && !v.issues.some((i) => TEXTY.test(i))) v = { ...v, ok: true };
    if (!v.ok) {
      reasons.push(`attempt ${attempt}: vision check failed (realism ${v.realism}${v.issues.length ? `: ${v.issues.join(', ')}` : ''})`);
      // the required inside picture follows its section heading, so a lower title match (4) is fine for it
      const clean = !v.issues.some((i) => SERIOUS.test(i)) && (v.match ?? 10) >= 4;
      if (clean && v.realism >= Math.max(5, needed - 1) && (!best || v.realism > best.realism)) best = { raw, hash, sharp: sharpScore, realism: v.realism, attempt };
      continue;
    }
    return remember(await savePicture({ ...spec, alt: altFor(attempt) }, ctx, raw, hash, sharpScore, v.realism, attempt, look), visaCard ? 'flag-skyline' : spec.kind === 'cover' && attempt === maxAttempts && attempt > 1 ? 'skyline-flight' : types[(attempt - 1) % types.length]);
  }
  // the cover, and the first inside picture (every article has at least one picture in its text, good for SEO), use
  // the best clean attempt when none reached the bar
  if (best && (spec.kind === 'cover' || (spec.kind === 'inline' && spec.required && best.realism >= 6))) {
    await autoLog('info', `No ${spec.kind} attempt reached ${needed}/10 — using the best clean attempt (realism ${best.realism}, no text, logos, hands or faces).`, ctx.jobId);
    return remember(await savePicture({ ...spec, alt: altFor(best.attempt) }, ctx, best.raw, best.hash, best.sharp, best.realism, maxAttempts, look), visaCard ? 'flag-skyline' : types[(best.attempt - 1) % types.length]);
  }
  await autoLog('warn', `Picture failed after ${maxAttempts} attempts (${spec.kind}): ${reasons.join(' · ')}`, ctx.jobId);
  return { ok: false, reason: reasons.join(' · '), attempts: maxAttempts };
}

type Look = { banner?: { text: CoverText; brand: CoverBrand; visaCard?: boolean }; emblem: Buffer | null; designed?: boolean; fullLogo?: { logo: Buffer; corner: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' } };

/** Small logo mark on photos (when "Show logo on pictures" is on) */
async function marked(buf: Buffer, look: Look, quality: number): Promise<Buffer> {
  if (!look.emblem) return buf;
  return sharp(await watermark(buf, look.emblem)).webp({ quality }).toBuffer();
}

async function savePicture(spec: PictureSpec, ctx: { topic: string; focusKeyword: string; jobId?: string }, raw: Buffer, hash: string, sharpScore: number, realism: number, attempt: number, look: Look = { emblem: null }): Promise<PictureResult> {
  const base = `${slugify(ctx.focusKeyword || ctx.topic, 40)}-${spec.kind}`;
  let out: { url: string }, ogUrl: string | undefined, width: number, height: number;
  if (spec.kind === 'cover') {
    const [cover, og] = look.designed
      ? await designSizes(raw).then(async (s) => [await marked(s.cover, look, 86), await marked(s.og, look, 84)])
      : look.banner
      ? await Promise.all([composeCover(raw, look.banner.text, look.banner.brand, 1600, 900, { visaCard: look.banner.visaCard }), composeCover(raw, look.banner.text, look.banner.brand, 1200, 630, { visaCard: look.banner.visaCard })])
      : // photo covers keep the whole picture too (nothing cut off), fitted into the site's cover frame
        await designSizes(raw).then(async (s) => [await marked(s.cover, look, 84), await marked(s.og, look, 82)]);
    out = await saveWebp(cover, base, spec.alt);
    ogUrl = (await saveWebp(og, `${base}-og`, spec.alt)).url;
    const cm = look.banner ? null : await sharp(cover).metadata();
    width = cm?.width || 1600;
    height = cm?.height || 900;
  } else {
    const buf = await marked(await sharp(raw).resize(1200, undefined, { withoutEnlargement: false }).webp({ quality: 80 }).toBuffer(), look, 80);
    const meta = await sharp(buf).metadata();
    out = await saveWebp(buf, base, spec.alt);
    width = meta.width || 1200;
    height = meta.height || 800;
  }
  await prisma.autoFingerprint
    .upsert({ where: { kind_refId: { kind: 'image', refId: out.url } }, update: { sig: JSON.stringify({ h: hash }) }, create: { kind: 'image', refId: out.url, sig: JSON.stringify({ h: hash }), title: spec.alt.slice(0, 200) } })
    .catch(() => null);
  await autoLog('info', `Picture ready (${spec.kind}, attempt ${attempt}, sharpness ${sharpScore}, realism ${realism}): ${out.url}`, ctx.jobId);
  return { ok: true, url: out.url, ogUrl, width, height, alt: spec.alt, hash, sharpness: sharpScore, realism, attempts: attempt };
}

/** Registers the dHash of pictures already on the site (blog covers in Media), so new ones never repeat them */
export async function fingerprintExistingImages(limit = 40): Promise<number> {
  const have = new Set((await prisma.autoFingerprint.findMany({ where: { kind: 'image' }, select: { refId: true } })).map((r) => r.refId));
  const covers = (await prisma.post.findMany({ select: { cover: true } })).map((p) => p.cover).filter((c): c is string => !!c && !have.has(c));
  let n = 0;
  for (const url of covers.slice(0, limit)) {
    try {
      const buf = await readLocal(url);
      if (!buf) continue;
      await prisma.autoFingerprint.create({ data: { kind: 'image', refId: url, sig: JSON.stringify({ h: await dhash(buf) }) } });
      n++;
    } catch {
      /* skip unreadable */
    }
  }
  return n;
}

/** <figure> markup for an inline picture */
export function figureHtml(p: { url: string; alt: string; width: number; height: number; caption?: string }) {
  const esc = (s: string) => String(s || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  return `<figure><img src="${p.url}" alt="${esc(p.alt)}" width="${p.width}" height="${p.height}" loading="lazy" decoding="async">${p.caption ? `<figcaption>${esc(p.caption)}</figcaption>` : ''}</figure>`;
}
