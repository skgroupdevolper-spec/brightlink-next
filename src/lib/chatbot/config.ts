// Chatbot settings (Setting key "chatbot"). Keys are masked for the browser like the publisher's.
import { prisma } from '@/lib/db';
import { deepMerge, maskSecrets, unmaskSecrets } from '@/lib/autopublisher/pure';
import type { ProviderId } from '@/lib/autopublisher/config';

export const GREETINGS: Record<string, string> = {
  en: 'Hello 👋 I can help with UAE visas: which visa fits your trip, documents, prices, processing times and tracking. How can I help?',
  ar: 'مرحباً 👋 يمكنني مساعدتك في تأشيرات الإمارات: التأشيرة المناسبة لرحلتك، المستندات، الأسعار، مدة المعالجة وتتبع الطلب. كيف أساعدك؟',
  ru: 'Здравствуйте 👋 Помогу с визами в ОАЭ: какая виза подходит для поездки, документы, цены, сроки оформления и отслеживание заявки. Чем помочь?',
  de: 'Hallo 👋 Ich helfe bei VAE-Visa: welches Visum zu Ihrer Reise passt, Unterlagen, Preise, Bearbeitungszeiten und Statusverfolgung. Wie kann ich helfen?',
  es: 'Hola 👋 Te ayudo con los visados para los EAU: qué visado encaja con tu viaje, documentos, precios, plazos y seguimiento. ¿En qué te ayudo?',
  fr: 'Bonjour 👋 Je vous aide pour les visas des Émirats : quel visa pour votre voyage, documents, prix, délais et suivi de la demande. Comment puis-je vous aider ?',
  tr: 'Merhaba 👋 BAE vizeleri konusunda yardımcı olurum: seyahatinize uygun vize, belgeler, fiyatlar, işlem süreleri ve başvuru takibi. Nasıl yardımcı olabilirim?',
  zh: '您好 👋 我可以帮您办理阿联酋签证：适合您行程的签证、所需材料、价格、办理时间和申请进度查询。请问有什么可以帮您？',
  ur: 'السلام علیکم 👋 میں متحدہ عرب امارات کے ویزوں میں مدد کر سکتی ہوں: آپ کے سفر کے لیے کون سا ویزا، دستاویزات، قیمتیں، پراسیسنگ کا وقت اور درخواست کی ٹریکنگ۔ میں کیسے مدد کروں؟',
  hi: 'नमस्ते 👋 मैं यूएई वीज़ा में मदद कर सकती हूँ: आपकी यात्रा के लिए सही वीज़ा, दस्तावेज़, कीमतें, प्रोसेसिंग समय और आवेदन ट्रैकिंग। मैं कैसे मदद करूँ?',
};

export type ChatConfig = {
  enabled: boolean;
  provider: ProviderId;
  model: string;
  key: string; // own key; empty = use the Auto Publisher / environment key for this provider
  botName: string;
  role: string; // shown under the name, e.g. "UAE visa helper"
  avatar: string; // picture next to the chat; empty = built-in advisor picture
  greetings: Record<string, string>;
  color: string;
  position: 'end' | 'start'; // right / left in left-to-right languages
  whatsapp: string; // empty = site WhatsApp number
  handover: { apply: boolean; quote: boolean; unknown: boolean; human: boolean; askContact: boolean };
  maxRepliesPerDay: number;
  maxMessagesPerChat: number;
  deleteAfterDays: number;
  extraRules: string;
};

export const DEFAULT_CHAT: ChatConfig = {
  enabled: true,
  provider: 'gemini',
  model: 'gemini-3.8-flash',
  key: '',
  botName: 'Sara',
  role: 'Business setup & visa helper',
  avatar: '',
  greetings: GREETINGS,
  color: '#e31e25',
  position: 'end',
  whatsapp: '',
  handover: { apply: true, quote: true, unknown: true, human: true, askContact: true },
  maxRepliesPerDay: 500,
  maxMessagesPerChat: 30,
  deleteAfterDays: 180,
  extraRules: '',
};

const KEY = 'chatbot';

export async function getChatConfig(): Promise<ChatConfig> {
  try {
    const row = await prisma.setting.findUnique({ where: { key: KEY } });
    return deepMerge(DEFAULT_CHAT, row ? JSON.parse(row.value) : {});
  } catch {
    return DEFAULT_CHAT;
  }
}

export async function saveChatConfig(incoming: Partial<ChatConfig>): Promise<ChatConfig> {
  const cur = await getChatConfig();
  const next = deepMerge(cur, unmaskSecrets(incoming || {}, cur));
  const n = (v: any, d: number, a: number, b: number) => Math.min(b, Math.max(a, Math.round(Number.isFinite(Number(v)) ? Number(v) : d)));
  next.maxRepliesPerDay = n(next.maxRepliesPerDay, 500, 0, 100000);
  next.maxMessagesPerChat = n(next.maxMessagesPerChat, 30, 2, 200);
  next.deleteAfterDays = n(next.deleteAfterDays, 180, 0, 3650);
  next.color = /^#[0-9a-f]{3,8}$/i.test(next.color) ? next.color : DEFAULT_CHAT.color;
  next.position = next.position === 'start' ? 'start' : 'end';
  next.botName = String(next.botName || DEFAULT_CHAT.botName).slice(0, 60);
  next.role = String(next.role ?? DEFAULT_CHAT.role).slice(0, 60);
  next.avatar = /^(\/|https:\/\/)[^\s"'<>]*$/.test(String(next.avatar || '')) ? String(next.avatar) : '';
  next.extraRules = String(next.extraRules || '').slice(0, 4000);
  next.whatsapp = String(next.whatsapp || '').replace(/[^\d+]/g, '');
  for (const k of Object.keys(next.greetings || {})) next.greetings[k] = String(next.greetings[k] || '').slice(0, 400);
  const value = JSON.stringify(next);
  await prisma.setting.upsert({ where: { key: KEY }, update: { value }, create: { key: KEY, value } });
  return next;
}

export const publicChatConfig = (c: ChatConfig) => maskSecrets(c);

/** What the website widget needs (no secrets) */
export function widgetConfig(c: ChatConfig, locale: string) {
  return { botName: c.botName, role: c.role || '', avatar: c.avatar || '/brand/advisor.svg', greeting: c.greetings?.[locale] || GREETINGS[locale] || c.greetings?.en || GREETINGS.en, color: c.color, position: c.position };
}
