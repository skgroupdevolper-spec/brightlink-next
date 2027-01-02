// Auto Publisher settings: one row in the Setting table (key "autopublisher"), deep-merged with defaults.
// Secrets are only returned to the browser masked (see maskSecrets / unmaskSecrets).
import { prisma } from '@/lib/db';
import { deepMerge, maskSecrets, unmaskSecrets } from './pure';

export type ProviderId = 'gemini' | 'claude' | 'openai' | 'openrouter' | 'kingmaker';
export const KING_MAKER_BASE = 'https://ollama-lrok.srv2184834.hstgr.cloud/api/v1';
export const PROVIDERS: { id: ProviderId; name: string; keyHint: string; keyUrl: string }[] = [
  { id: 'gemini', name: 'Google Gemini', keyHint: 'AIza…', keyUrl: 'https://aistudio.google.com/apikey' },
  { id: 'claude', name: 'Claude (Anthropic)', keyHint: 'sk-ant-…', keyUrl: 'https://console.anthropic.com/settings/keys' },
  { id: 'openai', name: 'ChatGPT (OpenAI)', keyHint: 'sk-…', keyUrl: 'https://platform.openai.com/api-keys' },
  { id: 'openrouter', name: 'OpenRouter', keyHint: 'sk-or-…', keyUrl: 'https://openrouter.ai/keys' },
  { id: 'kingmaker', name: 'Brightlink AI', keyHint: 'your Brightlink AI key', keyUrl: '' },
];

export const DEFAULT_BANNED = [
  'in conclusion', 'in today\'s fast-paced world', 'in the ever-evolving', 'delve', 'dive into', 'navigating the', 'embark on',
  'unlock the', 'unleash', 'game-changer', 'a testament to', 'tapestry', 'landscape of', 'look no further', 'rest assured',
  'seamless', 'cutting-edge', 'it is important to note', 'it\'s worth noting', 'whether you\'re', 'are you dreaming of',
  'in this article, we will', 'buckle up', 'elevate your', 'robust', 'myriad', 'plethora', 'pivotal', 'paramount',
  'guaranteed approval', '100% approval', 'guarantee your visa',
];

export type AutoConfig = {
  enabled: boolean;
  pausedUntil: string; // ISO date; publisher idles until then
  writer: ProviderId;
  onlyChosenAi: boolean; // true = only the AI chosen here writes and draws; false = another AI with a key takes over when it fails
  editor: ProviderId | ''; // '' = same as writer
  providers: Record<ProviderId, { key: string; model: string; baseUrl?: string }>;
  useTranslationGeminiKey: boolean; // reuse the Gemini key from Languages when none is set here
  images: {
    provider: 'openai' | 'gemini' | 'openrouter' | 'kingmaker';
    openrouterModel: string; // a picture model on openrouter.ai, e.g. google/gemini-2.5-flash-image
    openaiModel: string;
    geminiModel: string;
    quality: 'low' | 'medium' | 'high';
    inline: number; // inline pictures per article
    houseStyle: string;
    onFail: 'hold' | 'skip'; // a picture that fails QC: hold the article, or publish without that inline picture
    minSharpness: number; // Laplacian variance on a 512px grey copy; lower = blurry
    minRealism: number; // 0-10 from the vision check
    coverStyle: 'banner' | 'photo' | 'design'; // design = the AI designs each picture freely (like ChatGPT), our logo added // banner = designed cover with title, info cards, icons and logo
    showLogo: boolean; // site logo on every picture (banner: top left + ribbon; photos: small corner mark)
    ribbonText: string; // text in the banner's gold ribbon; empty = the site address
    officialSymbols: boolean;
    coverOpenAiOnly: boolean; // featured images only from ChatGPT (OpenAI); the article waits when it is unavailable
    saveCredit: boolean; // few picture tries, medium quality, no second round: keeps the AI bill small
    visaCard: 'auto' | 'off'; // drawn gold UAE GOLDEN VISA card on covers whose title is about a visa // allow the real UAE emblem / wording on passports and cards in banner photos
  };
  quality: {
    minQuality: number;
    minSeo: number;
    maxTextSimilarity: number;
    maxTitleSimilarity: number;
    maxImageDistance: number;
    meaningThreshold: number;
    bannedPhrases: string[];
    dailyCap: number; // posts per day for the whole site
    activeFrom: number; // hour 0-23 (Dubai time)
    activeTo: number;
    refreshPerWeek: number;
    maxAiCallsPerDay: number;
    embeddings: 'off' | 'gemini' | 'openai'; // meaning check (uses that provider's key)
    embedModelGemini: string;
    embedModelOpenai: string;
    refreshMode: 'review' | 'publish'; // refreshed / replaced posts: wait for approval, or update the live post directly
  };
  knowledge: { about: string; services: string; prices: string; timelines: string; cases: string; mistakes: string; rules: string; cta: string };
};

export const DEFAULT_CONFIG: AutoConfig = {
  enabled: false,
  pausedUntil: '',
  writer: 'gemini',
  onlyChosenAi: true,
  editor: '',
  providers: {
    gemini: { key: '', model: 'gemini-3.8-flash' },
    claude: { key: '', model: 'claude-sonnet-5-5' },
    openai: { key: '', model: 'gpt-4.1' },
    openrouter: { key: '', model: 'anthropic/claude-sonnet-5.5' },
    kingmaker: { key: '', model: 'qwen2.5:7b', baseUrl: KING_MAKER_BASE },
  },
  useTranslationGeminiKey: true,
  images: { provider: 'openai', openaiModel: 'gpt-image-2', geminiModel: 'gemini-2.5-flash-image', openrouterModel: 'google/gemini-2.5-flash-image', quality: 'medium', inline: 2, saveCredit: true, coverOpenAiOnly: true, houseStyle: '', onFail: 'skip', minSharpness: 60, minRealism: 7, coverStyle: 'banner', showLogo: true, ribbonText: '', officialSymbols: false, visaCard: 'off' },
  quality: {
    minQuality: 80,
    minSeo: 80,
    maxTextSimilarity: 0.3,
    maxTitleSimilarity: 0.6,
    maxImageDistance: 10,
    meaningThreshold: 0.86,
    bannedPhrases: DEFAULT_BANNED,
    dailyCap: 4,
    activeFrom: 0,
    activeTo: 24,
    refreshPerWeek: 7,
    maxAiCallsPerDay: 200,
    embeddings: 'off',
    embedModelGemini: 'text-embedding-004',
    embedModelOpenai: 'text-embedding-3-small',
    refreshMode: 'publish',
  },
  knowledge: {
    about: 'Brightlink (brightlink.ae) is an independent, Dubai-based assistance service for UAE tourist and transit visas, with an office in Business Bay. We are not a government website and not affiliated with the UAE immigration authorities. One dedicated helper owns each case from the first message to the final update: we check the documents, prepare and file the application with the client and keep them updated on WhatsApp until it is done. Every price is shown upfront and the total is confirmed with the client personally before anything is charged.',
    services: '',
    prices: '',
    timelines: '',
    cases: '',
    mistakes: '',
    rules: 'Never guarantee visa approval: the UAE immigration authorities decide.\nWe are an independent service, not a government authority, and we do not issue visas.\nNever invent prices, timelines, reviews or client stories.\nProcessing times are estimates, never guarantees; never tell readers to book non-refundable travel on an estimate.',
    cta: 'Apply online at /apply (about 5 minutes) or message us on WhatsApp: your helper checks your documents before anything is filed, and your total is confirmed with you before you pay.',
  },
};

const KEY = 'autopublisher';

export async function getAutoConfig(): Promise<AutoConfig> {
  try {
    const row = await prisma.setting.findUnique({ where: { key: KEY } });
    const cfg = deepMerge(DEFAULT_CONFIG, row ? JSON.parse(row.value) : {});
    cfg.images.showLogo = true; // our logo is on every picture, always
    return cfg;
  } catch {
    return DEFAULT_CONFIG;
  }
}

/** Saves a (possibly partial, possibly masked) config coming from the admin screen */
export async function saveAutoConfig(incoming: Partial<AutoConfig>): Promise<AutoConfig> {
  const current = await getAutoConfig();
  const clean = unmaskSecrets(incoming || {}, current);
  const next = deepMerge(current, clean);
  next.quality = sanitizeQuality(next.quality);
  next.images.inline = clamp(Math.round(Number(next.images.inline) || 0), 0, 6);
  next.images.minSharpness = clamp(Number(next.images.minSharpness) || 0, 0, 5000);
  next.images.minRealism = clamp(Number(next.images.minRealism) || 0, 0, 10);
  next.images.coverStyle = next.images.coverStyle === 'photo' || next.images.coverStyle === 'design' ? next.images.coverStyle : 'banner';
  // our logo is on every picture, always
  next.images.showLogo = true;
  next.images.ribbonText = String(next.images.ribbonText || '').trim().slice(0, 40);
  next.images.officialSymbols = false; // no national emblems or official wording in pictures
  next.images.saveCredit = next.images.saveCredit !== false;
  // the picture AI chosen in the admin is the one used (ChatGPT, Gemini or OpenRouter)
  next.images.provider = next.images.provider === 'gemini' || next.images.provider === 'openrouter' || next.images.provider === 'kingmaker' ? next.images.provider : 'openai';
  next.images.openrouterModel = String(next.images.openrouterModel || 'google/gemini-2.5-flash-image').trim().slice(0, 120);
  next.images.coverOpenAiOnly = false;
  next.onlyChosenAi = next.onlyChosenAi !== false;
  // the credit saver never pays for the most expensive picture quality
  if (next.images.saveCredit && next.images.quality === 'high') next.images.quality = 'medium';
  // the drawn gold UAE GOLDEN VISA card: only 'auto' (titles about the golden visa) or 'off'
  next.images.visaCard = next.images.visaCard === 'auto' ? 'auto' : 'off';
  const value = JSON.stringify(next);
  await prisma.setting.upsert({ where: { key: KEY }, update: { value }, create: { key: KEY, value } });
  return next;
}

/** What the admin screen receives: keys masked */
export function publicConfig(cfg: AutoConfig) {
  return maskSecrets(cfg);
}

function clamp(n: number, a: number, b: number) {
  return Math.min(b, Math.max(a, n));
}

function sanitizeQuality(q: AutoConfig['quality']): AutoConfig['quality'] {
  const num = (v: any, d: number) => (Number.isFinite(Number(v)) ? Number(v) : d);
  const D = DEFAULT_CONFIG.quality;
  return {
    minQuality: clamp(num(q.minQuality, D.minQuality), 0, 100),
    minSeo: clamp(num(q.minSeo, D.minSeo), 0, 100),
    maxTextSimilarity: clamp(num(q.maxTextSimilarity, D.maxTextSimilarity), 0.05, 0.95),
    maxTitleSimilarity: clamp(num(q.maxTitleSimilarity, D.maxTitleSimilarity), 0.05, 0.95),
    maxImageDistance: clamp(Math.round(num(q.maxImageDistance, D.maxImageDistance)), 0, 32),
    meaningThreshold: clamp(num(q.meaningThreshold, D.meaningThreshold), 0.5, 0.99),
    bannedPhrases: (Array.isArray(q.bannedPhrases) ? q.bannedPhrases : String(q.bannedPhrases || '').split('\n')).map((x) => String(x).trim()).filter(Boolean).slice(0, 300),
    dailyCap: clamp(Math.round(num(q.dailyCap, D.dailyCap)), 0, 50),
    activeFrom: clamp(Math.round(num(q.activeFrom, D.activeFrom)), 0, 23),
    activeTo: clamp(Math.round(num(q.activeTo, D.activeTo)), 1, 24),
    refreshPerWeek: clamp(Math.round(num(q.refreshPerWeek, D.refreshPerWeek)), 0, 100),
    maxAiCallsPerDay: clamp(Math.round(num(q.maxAiCallsPerDay, D.maxAiCallsPerDay)), 0, 5000),
    embeddings: (['off', 'gemini', 'openai'] as const).includes(q.embeddings as any) ? q.embeddings : 'off',
    embedModelGemini: String(q.embedModelGemini || D.embedModelGemini).trim(),
    embedModelOpenai: String(q.embedModelOpenai || D.embedModelOpenai).trim(),
    refreshMode: q.refreshMode === 'publish' ? 'publish' : 'review',
  };
}
