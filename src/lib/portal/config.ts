// Settings of the client system: payments, WhatsApp, client emails & PDFs, application steps and the
// client dashboard address. All edited in the admin; saved in the Setting table (one JSON per key).

export type PayProvider = 'none' | 'ziina' | 'stripe' | 'totalpay' | 'ngenius' | 'telr';

export type PaymentSettings = {
  provider: PayProvider;
  test: boolean;
  currency: string;
  stripeSecret: string;
  stripeWebhook: string;
  ziinaToken: string;
  /** secret of the Ziina webhook (https://brightlink.ae/api/ziina/webhook); the account has one webhook */
  ziinaWebhook: string;
  ngeniusKey: string;
  ngeniusOutlet: string;
  telrStore: string;
  telrKey: string;
  totalpayKey: string;
  totalpayPass: string;
  totalpayHost: string;
  /** the client can pay the whole quote straight away ("Pay & confirm") */
  payOnQuote: boolean;
  /** move the file to "Payment received" when everything is paid */
  autoStage: boolean;
  /** send the receipt PDF on WhatsApp */
  receiptWa: boolean;
  /** card fee the client sees before paying (UAE card / international card) */
  feeOn: boolean;
  feeLocalPct: number;
  feeIntlPct: number;
  feeFixed: number;
  /** VAT on the card fee (%), as Ziina charges it */
  feeVatPct?: number;
  /** bank transfer as a second way to pay (the client uploads the transfer slip) */
  bankOn: boolean;
  bankName: string;
  bankHolder: string;
  bankIban: string;
  bankAccount: string;
  bankSwift: string;
  bankNote: string;
  /** text above the payment buttons */
  payText: string;
};

export const defaultPayments: PaymentSettings = {
  provider: 'none',
  test: true,
  currency: 'AED',
  stripeSecret: '',
  stripeWebhook: '',
  ziinaToken: '',
  ziinaWebhook: '',
  ngeniusKey: '',
  ngeniusOutlet: '',
  telrStore: '',
  telrKey: '',
  totalpayKey: '',
  totalpayPass: '',
  totalpayHost: 'https://checkout.totalpay.global',
  payOnQuote: true,
  autoStage: true,
  receiptWa: true,
  feeOn: false,
  feeLocalPct: 2.6,
  feeIntlPct: 4.1,
  feeFixed: 1,
  feeVatPct: 5,
  bankOn: false,
  bankName: '',
  bankHolder: '',
  bankIban: '',
  bankAccount: '',
  bankSwift: '',
  bankNote: '',
  payText: 'Pay securely online by card. You can also pay by bank transfer to our company account and upload the transfer slip.',
};

export type ClientEvent = 'welcome' | 'status' | 'quote' | 'confirmed' | 'payment' | 'paid' | 'message' | 'document' | 'decision';
export type TeamEvent = 'teamApplication' | 'teamPayment' | 'teamMessage' | 'teamSlip';
export type NotifyEvent = ClientEvent | TeamEvent;

export type WhatsAppSettings = {
  /** off: only "chat on WhatsApp" buttons; cloud: automatic messages through the WhatsApp Cloud API */
  mode: 'off' | 'cloud';
  phoneNumberId: string;
  businessId: string;
  accessToken: string;
  /** App secret of the Meta app: checks that webhook calls really come from Meta */
  appSecret: string;
  verifyToken: string;
  /** language code of the approved templates, e.g. en or en_US */
  templateLang: string;
  /** approved template name per message (used outside the 24-hour window) */
  templates: Partial<Record<NotifyEvent, string>>;
  /** automatic message on/off per event */
  autos: Record<NotifyEvent, boolean>;
  /** company numbers that get the team alerts (one per line) */
  teamNumbers: string;
  /** own WhatsApp text per message (empty: the text of Emails & PDFs > Emails is used) */
  waTexts?: Partial<Record<NotifyEvent, string>>;
  /** the team numbers also get every update sent to a client */
  copyTeam?: boolean;
  /** Google review request when a file reaches its last step */
  reviewLink?: string;
  reviewAsk?: boolean;
  reviewText?: string;
};

export const NOTIFY_EVENTS: { key: NotifyEvent; label: string; to: 'client' | 'team'; vars: string[] }[] = [
  { key: 'welcome', label: 'Application received', to: 'client', vars: ['name', 'ref', 'service', 'link'] },
  { key: 'status', label: 'Status update (new step)', to: 'client', vars: ['name', 'ref', 'status', 'next', 'link'] },
  { key: 'quote', label: 'Quote ready', to: 'client', vars: ['name', 'ref', 'service', 'total', 'link'] },
  { key: 'confirmed', label: 'Order confirmed (quote accepted)', to: 'client', vars: ['name', 'ref', 'service', 'total', 'link'] },
  { key: 'payment', label: 'Payment request', to: 'client', vars: ['name', 'ref', 'item', 'amount', 'link'] },
  { key: 'paid', label: 'Payment received', to: 'client', vars: ['name', 'ref', 'item', 'amount', 'receipt', 'link'] },
  { key: 'message', label: 'New message from your advisor', to: 'client', vars: ['name', 'ref', 'text', 'link'] },
  { key: 'document', label: 'New document shared', to: 'client', vars: ['name', 'ref', 'document', 'link'] },
  { key: 'decision', label: 'Authority decision', to: 'client', vars: ['name', 'ref', 'status', 'reason', 'link'] },
  { key: 'teamApplication', label: 'New application (to your team)', to: 'team', vars: ['name', 'phone', 'email', 'service', 'ref', 'link'] },
  { key: 'teamPayment', label: 'Payment received (to your team)', to: 'team', vars: ['name', 'ref', 'item', 'amount', 'link'] },
  { key: 'teamMessage', label: 'Client sent a message (to your team)', to: 'team', vars: ['name', 'ref', 'text', 'link'] },
  { key: 'teamSlip', label: 'Bank transfer slip uploaded (to your team)', to: 'team', vars: ['name', 'ref', 'item', 'amount', 'link'] },
];

const allOn = Object.fromEntries(NOTIFY_EVENTS.map((e) => [e.key, true])) as Record<NotifyEvent, boolean>;

export const defaultWhatsApp: WhatsAppSettings = {
  mode: 'off',
  phoneNumberId: '',
  businessId: '',
  accessToken: '',
  appSecret: '',
  verifyToken: '',
  templateLang: 'en',
  templates: {},
  autos: allOn,
  teamNumbers: '',
};

export type MailTemplate = { on: boolean; subject: string; body: string };

/** One text per event: used for the email and (outside templates) for WhatsApp. "Label: value" lines show as a table. */
export const defaultClientMail: { events: Record<NotifyEvent, MailTemplate>; signOff: string } = {
  signOff: 'Kind regards,\nBrightlink',
  events: {
    welcome: { on: true, subject: 'We received your application {ref}', body: 'Hello {name},\n\nThank you for choosing us. We have received your application and your advisor will review it shortly.\n\nReference: {ref}\nService: {service}\n\nFollow your application, upload documents and message your advisor here:\n{link}' },
    status: { on: true, subject: 'Update on your application {ref}: {status}', body: 'Hello {name},\n\nYour application has moved to a new step.\n\nReference: {ref}\nCurrent step: {status}\n\n{next}\n\nSee the details in your dashboard:\n{link}' },
    quote: { on: true, subject: 'Your quotation for {ref} is ready', body: 'Hello {name},\n\nYour quotation is ready. Please review the government fees, our service fee and the next steps.\n\nReference: {ref}\nService: {service}\nTotal: {total}\n\nView, accept and pay your quotation here:\n{link}' },
    confirmed: { on: true, subject: 'Order confirmed: {ref}', body: 'Hello {name},\n\nThank you for confirming your order. We will now prepare your application.\n\nReference: {ref}\nService: {service}\nTotal: {total}\n\nTrack every step here:\n{link}' },
    payment: { on: true, subject: 'Payment request for {ref}', body: 'Hello {name},\n\nA payment is due for your application.\n\nReference: {ref}\nItem: {item}\nAmount: {amount}\n\nPay securely here:\n{link}' },
    paid: { on: true, subject: 'Payment received for {ref}', body: 'Hello {name},\n\nThank you, we have received your payment.\n\nReference: {ref}\nItem: {item}\nAmount: {amount}\nReceipt: {receipt}\n\nYour receipt is in your dashboard:\n{link}' },
    message: { on: true, subject: 'New message about your application {ref}', body: 'Hello {name},\n\nYour advisor sent you a message:\n\n{text}\n\nReply here:\n{link}' },
    document: { on: true, subject: 'New document for your application {ref}', body: 'Hello {name},\n\nWe shared a new document with you.\n\nReference: {ref}\nDocument: {document}\n\nDownload it here:\n{link}' },
    decision: { on: true, subject: 'Decision on your application {ref}', body: 'Hello {name},\n\nThe authority has made a decision on your application.\n\nReference: {ref}\nDecision: {status}\n{reason}\n\nSee the details and next steps here:\n{link}' },
    teamApplication: { on: true, subject: 'New application {ref}: {name}', body: 'New application received.\n\nName: {name}\nPhone: {phone}\nEmail: {email}\nService: {service}\nReference: {ref}\n\nOpen in admin:\n{link}' },
    teamPayment: { on: true, subject: 'Payment received: {ref} ({amount})', body: 'A client paid online.\n\nName: {name}\nReference: {ref}\nItem: {item}\nAmount: {amount}\n\nOpen in admin:\n{link}' },
    teamMessage: { on: true, subject: 'Client message: {ref}', body: '{name} wrote about {ref}:\n\n{text}\n\nReply in admin:\n{link}' },
    teamSlip: { on: true, subject: 'Bank transfer slip uploaded: {ref}', body: '{name} uploaded a bank transfer slip.\n\nReference: {ref}\nItem: {item}\nAmount: {amount}\n\nCheck it and mark the payment as paid:\n{link}' },
  },
};
export type ClientMailSettings = typeof defaultClientMail;

export type PdfSettings = {
  accent: string;
  quoteTitle: string;
  receiptTitle: string;
  intro: string;
  notes: string;
  footer: string;
  signName: string;
  signTitle: string;
  showLogo?: boolean;
  showDate?: boolean;
  pageNumbers?: boolean;
  quoteLabel?: string;
  receiptLabel?: string;
  showCompany?: boolean;
  /** company block above the footer, one line each (empty: name, address, phone, email from Site settings) */
  company?: string;
};
export const defaultPdf: PdfSettings = {
  showLogo: true,
  showDate: true,
  pageNumbers: true,
  quoteLabel: 'QUOTATION',
  receiptLabel: 'PAYMENT RECEIPT',
  showCompany: false,
  company: '',
  accent: '#e31e25',
  quoteTitle: 'UAE visa quotation',
  receiptTitle: 'Payment receipt',
  intro: '',
  notes: 'Government fees are set by the UAE authorities and can change. We confirm the final amount in writing before you pay. Visa approval is decided by the authorities only.',
  footer: '',
  signName: '',
  signTitle: '',
};

export type StepDef = { id: string; name: string; group: string; next: string; notify?: boolean };
export type StepState = 'done' | 'progress' | 'pending' | 'hold' | 'action' | 'na';
export const STEP_STATE_LABEL: Record<StepState, string> = {
  done: 'Completed',
  progress: 'In progress',
  pending: 'Pending',
  hold: 'On hold',
  action: 'Action required',
  na: 'Not applicable',
};

const G1 = 'Enquiry, quotation & payment';
const G2 = 'Immigration & residency';
const G3 = 'Emirates ID & completion';
export const GOLDEN_STEPS: StepDef[] = [
  { id: 'enquiry', group: G1, name: 'Application received', next: 'Thank you. Our team has received your application and will contact you to review your eligibility and the documents needed.' },
  { id: 'elig-check', group: G1, name: 'Eligibility check', next: 'Our team is reviewing your documents and eligibility against the current UAE Golden Visa requirements.' },
  { id: 'elig-ok', group: G1, name: 'Eligibility confirmed', next: 'Your initial eligibility review is complete. We are preparing your quotation and next steps. Final approval is decided by the authorities.' },
  { id: 'quote-sent', group: G1, name: 'Quote sent', next: 'Your quotation is ready in your dashboard: government fees, our service fee and the estimated timeline.' },
  { id: 'quote-ok', group: G1, name: 'Quote accepted', next: 'Thank you for accepting the quotation. We will now arrange payment and prepare your application.' },
  { id: 'pay-wait', group: G1, name: 'Waiting for payment', next: 'Your application is waiting for payment. Please use the payment button in your dashboard so we can continue.' },
  { id: 'paid', group: G1, name: 'Payment received', next: 'Your payment has been received. Our team will now complete your application and submit it to the authority.' },
  { id: 'submitted', group: G2, name: 'Application submitted', next: 'Your application has been submitted to the immigration authority (ICP or GDRFA). We are following it and will update you as soon as there is news.' },
  { id: 'entry-permit', group: G2, name: 'Entry permit / pre-approval', next: 'Your entry permit or pre-approval has been issued. We will coordinate the next step: entry to the UAE or change of status.' },
  { id: 'cos', group: G2, name: 'Change of status', next: 'Your immigration status is being changed for the residency application.' },
  { id: 'medical', group: G2, name: 'Medical fitness test', next: 'The medical fitness test is the next step. We will book the appointment and send you the instructions.' },
  { id: 'insurance', group: G2, name: 'Health insurance', next: 'We are arranging the required health insurance for your residency.' },
  { id: 'eid-app', group: G2, name: 'Emirates ID application', next: 'Your Emirates ID application is being prepared and submitted.' },
  { id: 'biometrics', group: G2, name: 'Biometrics', next: 'Your Emirates ID biometrics appointment is the next step. Please attend with your passport at the booked time.' },
  { id: 'approved', group: G2, name: 'Residence approved', next: 'Congratulations! Your Golden Visa residency has been approved. We are now following the Emirates ID printing and delivery.' },
  { id: 'eid-printed', group: G3, name: 'Emirates ID printed', next: 'Your Emirates ID has been printed and is waiting for delivery.' },
  { id: 'eid-delivered', group: G3, name: 'Emirates ID delivered', next: 'Your Emirates ID has been delivered and your Golden Visa is complete. Thank you for choosing us.' },
];

const S1 = 'Enquiry, quotation & payment';
const S2 = 'Processing';
const S3 = 'Completion';
export const OTHER_STEPS: StepDef[] = [
  { id: 'enquiry', group: S1, name: 'Application received', next: 'Thank you. Our team has received your request and will contact you about the documents needed.' },
  { id: 'docs-check', group: S1, name: 'Documents check', next: 'We are checking your documents and will tell you if anything is missing.' },
  { id: 'quote-sent', group: S1, name: 'Quote sent', next: 'Your quotation is ready in your dashboard.' },
  { id: 'quote-ok', group: S1, name: 'Quote accepted', next: 'Thank you for accepting the quotation. We will now arrange payment.' },
  { id: 'pay-wait', group: S1, name: 'Waiting for payment', next: 'Your request is waiting for payment. Please use the payment button in your dashboard.' },
  { id: 'paid', group: S1, name: 'Payment received', next: 'Your payment has been received. We will now prepare and submit your application.' },
  { id: 'submitted', group: S2, name: 'Submitted to the authority', next: 'Your application has been submitted. We will update you as soon as there is news.' },
  { id: 'in-process', group: S2, name: 'In process', next: 'Your application is being processed by the authority.' },
  { id: 'approved', group: S3, name: 'Approved', next: 'Your application has been approved.' },
  { id: 'completed', group: S3, name: 'Completed', next: 'Your service is complete. Thank you for choosing us.' },
];

/** golden: Golden Visa steps; other: the standard list for every other service; groups: own lists per service group */
export type StepSettings = { golden: StepDef[]; other: StepDef[]; groups?: Record<string, StepDef[]> };

/** Service groups with their own step list (Admin > Application steps). A file follows the list of its service's group. */
export const STEP_SERVICES = ['Visas', 'Golden Visa', 'Residence & family', 'Company formation', 'PRO & documents', 'Banking & tax', 'Other services'] as const;

/** Which step list a service follows, from its name. */
export function stepGroupFor(service?: string | null): string {
  const s = String(service || '').toLowerCase();
  if (/golden/.test(s)) return 'Golden Visa';
  if (/tourist|transit|visit visa|\bvisit\b|e-?visa|tour|holiday|multiple entry|single entry|30 days|60 days|90 days|96 hours|48 hours/.test(s)) return 'Visas';
  if (/residen|family|dependent|dependant|spouse|maid|domestic|newborn|employment|employee|investor visa|work visa|work permit|virtual work|freelance|retire|partner visa|sponsor/.test(s)) return 'Residence & family';
  if (/business setup|company|licen[cs]e|free ?zone|mainland|offshore|trading|holding|liquidation|nominee|flexi|virtual office|establish|e-commerce|industrial|commercial|professional/.test(s)) return 'Company formation';
  if (/bank|vat|tax|accounting|bookkeeping|audit|esr|aml/.test(s)) return 'Banking & tax';
  if (/\bpro\b|attest|translat|power of attorney|\bwill|testament|amer|tasheel|emirates id|document|notar|typing|medical/.test(s)) return 'PRO & documents';
  if (/visa/.test(s)) return 'Residence & family';
  return 'Other services';
}

// the start every service shares: enquiry, documents, quote and payment (quotes and payments move files to these steps)
const F1 = 'Enquiry, quotation & payment';
const start = (doc = 'We are checking your documents and will tell you if anything is missing.'): StepDef[] => [
  { id: 'enquiry', group: F1, name: 'Application received', next: 'Thank you. Our team has received your request and will contact you about the documents needed.' },
  { id: 'docs-check', group: F1, name: 'Documents check', next: doc },
  { id: 'quote-sent', group: F1, name: 'Quote sent', next: 'Your quotation is ready in your dashboard.' },
  { id: 'quote-ok', group: F1, name: 'Quote accepted', next: 'Thank you for accepting the quotation. Please complete the payment to start.' },
  { id: 'pay-wait', group: F1, name: 'Waiting for payment', next: 'Your request is waiting for payment. Please use the payment button in your dashboard.' },
  { id: 'paid', group: F1, name: 'Payment received', next: 'Your payment has been received. We are now preparing your application.' },
];
/** each service group's own procedure, as the website describes it */
export const GROUP_STEPS: Record<string, StepDef[]> = {
  'Golden Visa': [
    { id: 'enquiry', group: F1, name: 'Application received', next: 'Thank you. Our team has received your Golden Visa request.' },
    { id: 'elig-check', group: F1, name: 'Eligibility check', next: 'We are checking your Golden Visa route and eligibility.' },
    ...start('We are checking your documents for your Golden Visa route.').slice(1),
    { id: 'pre-approval', group: 'Golden Visa approval', name: 'Golden Visa approval', next: 'Your Golden Visa application has been filed and is waiting for approval from the immigration authority.' },
    { id: 'entry-permit', group: 'Golden Visa approval', name: 'Entry permit / change of status', next: 'Your entry permit is issued, or your status is being changed inside the UAE.' },
    { id: 'medical', group: 'Residency', name: 'Medical fitness test', next: 'Please attend your medical fitness test. We will share the place and time.' },
    { id: 'eid-app', group: 'Residency', name: 'Emirates ID biometrics', next: 'Your Emirates ID application is filed. Please attend biometrics if asked.' },
    { id: 'approved', group: 'Residency', name: 'Golden Visa issued', next: 'Congratulations! Your Golden Visa has been issued.' },
    { id: 'eid-delivered', group: 'Residency', name: 'Emirates ID delivered', next: 'Your Emirates ID has been delivered. Your Golden Visa is complete. Thank you for choosing Brightlink.' },
  ],
  'Residence & family': [
    ...start(),
    { id: 'entry-permit', group: 'Immigration', name: 'Entry permit issued', next: 'The entry permit has been issued. We will share it with you.' },
    { id: 'cos', group: 'Immigration', name: 'Change of status / entry', next: 'The status is being changed inside the UAE, or the visa holder is entering the UAE.' },
    { id: 'medical', group: 'Residency', name: 'Medical fitness test', next: 'Please attend the medical fitness test. We will share the place and time.' },
    { id: 'insurance', group: 'Residency', name: 'Health insurance', next: 'Health insurance is being arranged for the visa holder.' },
    { id: 'eid-app', group: 'Residency', name: 'Emirates ID biometrics', next: 'The Emirates ID application is filed. Please attend biometrics if asked.' },
    { id: 'approved', group: 'Residency', name: 'Residence visa issued', next: 'The residence visa has been issued.' },
    { id: 'completed', group: 'Residency', name: 'Emirates ID delivered', next: 'The Emirates ID has been delivered. Your file is complete. Thank you for choosing Brightlink.' },
  ],
  'Company formation': [
    ...start('We are checking the shareholders’ documents and your business activity.'),
    { id: 'name-res', group: 'Licensing', name: 'Trade name reserved', next: 'Your trade name has been reserved.' },
    { id: 'initial-approval', group: 'Licensing', name: 'Initial approval', next: 'Initial approval for your company has been received.' },
    { id: 'moa', group: 'Licensing', name: 'MOA / legal documents signed', next: 'Your company’s legal documents are ready to sign.' },
    { id: 'approved', group: 'Licensing', name: 'Trade licence issued', next: 'Congratulations! Your trade licence has been issued.' },
    { id: 'est-card', group: 'After the licence', name: 'Establishment / immigration card', next: 'Your establishment and immigration cards are being issued.' },
    { id: 'completed', group: 'After the licence', name: 'Company ready', next: 'Your company is set up. Next: visas and a bank account, whenever you are ready.' },
  ],
  'PRO & documents': [
    ...start(),
    { id: 'submitted', group: 'Processing', name: 'Submitted to the authority', next: 'Your documents have been submitted to the authority.' },
    { id: 'in-process', group: 'Processing', name: 'In process', next: 'Your request is being processed.' },
    { id: 'approved', group: 'Completion', name: 'Approved / attested', next: 'Your request has been approved.' },
    { id: 'completed', group: 'Completion', name: 'Documents delivered', next: 'Your documents are ready and delivered. Thank you for choosing Brightlink.' },
  ],
  'Banking & tax': [
    ...start(),
    { id: 'submitted', group: 'Processing', name: 'Application submitted', next: 'Your application has been submitted to the bank or the Federal Tax Authority.' },
    { id: 'in-process', group: 'Processing', name: 'Review and compliance', next: 'The bank or authority is reviewing your application. They may ask a few questions.' },
    { id: 'approved', group: 'Completion', name: 'Account opened / registered', next: 'Your account is opened or your registration is approved.' },
    { id: 'completed', group: 'Completion', name: 'Completed', next: 'Your service is complete. Thank you for choosing Brightlink.' },
  ],
};

/** Dubai visa steps: the ten stages the website's tracking page and client portal show (ids = the old status keys,
 * their names are translated on the site; the text is what the client reads at that stage) */
const V1 = 'Application';
const V2 = 'Immigration';
const V3 = 'Result';
export const VS_STEPS: StepDef[] = [
  { id: 'new', group: V1, name: 'Application Received', next: 'Thank you for submitting your visa application. Our team has received your request and will review the information provided.' },
  { id: 'docs-required', group: V1, name: 'Documents Required', next: 'Please upload the outstanding documents through your secure client portal.' },
  { id: 'doc-check', group: V1, name: 'Documents Under Review', next: 'Your documents have been received and are being reviewed by our processing team.' },
  { id: 'awaiting-payment', group: V1, name: 'Payment Pending', next: 'Your application is ready for the next stage. Please complete the outstanding payment to proceed.' },
  { id: 'preparation', group: V2, name: 'Application Being Prepared', next: 'Our team is preparing your application for submission to the relevant immigration authority.' },
  { id: 'submitted', group: V2, name: 'Submitted to Immigration', next: 'Your visa application has been submitted to the relevant UAE immigration authority.' },
  { id: 'processing', group: V2, name: 'Under Immigration Review', next: 'Your application is under review by immigration. Timelines may vary if further verification is needed.' },
  { id: 'approved', group: V3, name: 'Visa Approved', next: 'Your visa application has been approved. We are preparing the remaining documents and procedures.' },
  { id: 'issued', group: V3, name: 'E-Visa Ready for Download', next: 'Your e-visa has been issued. You can securely download it from your client portal.' },
  { id: 'completed', group: V3, name: 'Application Completed', next: 'Your visa application has been completed. Thank you for choosing Brightlink.' },
];
export const defaultSteps: StepSettings = { golden: GROUP_STEPS['Golden Visa'], other: OTHER_STEPS };
/** the list a service group follows: its own (edited in the admin), else the one made for it */
export function groupSteps(s: Partial<StepSettings> | null | undefined, g: string): StepDef[] {
  const own = s?.groups?.[g];
  if (Array.isArray(own) && own.length) return own;
  if (g === 'Visas') return VS_STEPS;
  if (g === 'Other services') return Array.isArray(s?.other) && s!.other!.length && s!.other![0]?.id !== 'new' ? s!.other! : OTHER_STEPS;
  return GROUP_STEPS[g] || OTHER_STEPS;
}

export type PortalSettings = {
  /** address of the client dashboard, e.g. https://app.brightlink.ae — empty: the main site's /account */
  url: string;
  /** advisor shown to clients when a file has none */
  advisorName: string;
  advisorPhone: string;
};
export const defaultPortal: PortalSettings = { url: '', advisorName: '', advisorPhone: '' };

/** Secret fields per setting: shown masked in the admin and kept when the mask is saved back */
export const SECRET_FIELDS: Record<string, string[]> = {
  payments: ['stripeSecret', 'stripeWebhook', 'ziinaToken', 'ziinaWebhook', 'ngeniusKey', 'telrKey', 'totalpayPass'],
  whatsapp: ['accessToken', 'appSecret'],
};
export const MASK = '••••••••';
