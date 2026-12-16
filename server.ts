import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { INITIAL_OPPORTUNITIES } from './src/data/initialOpportunities.ts';
import type {
  AiKnowledgeEntry,
  AiKnowledgeType,
  ArchivePhoto,
  AuditAnswer,
  ChatMessage,
  Lang,
  Opportunity,
  OpportunityCategory,
  PortfolioProfile,
  PremiumConfig,
  SiteTelemetrySnapshot,
  SourcePlatform,
} from './src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const ADMIN_EMAIL = 'kobravalika9@gmail.com';
const ADMIN_SESSION_SECRET =
  process.env.ADMIN_SESSION_SECRET || crypto.randomBytes(32).toString('hex');

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in the server environment.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function getTodayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

const CATEGORY_IMAGE_MAP: Record<OpportunityCategory, string> = {
  exchange: './src/assets/images/opp_exchange_europe_1797360492903.jpg',
  universities: './src/assets/images/opp_university_openday_1797360496453.jpg',
  coding: './src/assets/images/opp_coding_hackathon_1797360493269.jpg',
  design: './src/assets/images/opp_art_design_1797360493188.jpg',
  art: './src/assets/images/opp_art_design_1797360493188.jpg',
  law: './src/assets/images/hero_georgian_youth_1797360491872.jpg',
  math_science: './src/assets/images/opp_coding_hackathon_1797360493269.jpg',
  literature: './src/assets/images/opp_art_design_1797360493188.jpg',
  competitions: './src/assets/images/hero_georgian_youth_1797360491872.jpg',
  volunteering: './src/assets/images/opp_volunteering_eco_1797360492614.jpg',
  environment: './src/assets/images/opp_volunteering_eco_1797360492614.jpg',
  projects: './src/assets/images/hero_georgian_youth_1797360491872.jpg',
  other: './src/assets/images/opp_exchange_europe_1797360492903.jpg',
};

const VALID_CATEGORIES = new Set<OpportunityCategory>([
  'exchange',
  'art',
  'design',
  'law',
  'coding',
  'math_science',
  'literature',
  'universities',
  'competitions',
  'volunteering',
  'environment',
  'projects',
  'other',
]);

const VALID_PLATFORMS = new Set<SourcePlatform>([
  'Instagram',
  'Facebook',
  'LinkedIn',
  'Official Website',
  'University Portal',
]);

let opportunitiesStore: Opportunity[] = [...INITIAL_OPPORTUNITIES];
let totalPrunedCount = 0;

function pruneExpiredOpportunities(): number {
  const today = getTodayISO();
  const before = opportunitiesStore.length;
  opportunitiesStore = opportunitiesStore.filter((opp) => {
    if (!opp.deadline || !/^\d{4}-\d{2}-\d{2}$/.test(opp.deadline)) return false;
    return opp.deadline >= today;
  });
  const removed = before - opportunitiesStore.length;
  if (removed > 0) {
    totalPrunedCount += removed;
  }
  return removed;
}

function extractUrlCitations(interaction: unknown): Array<{ url: string; title?: string }> {
  const sources: Array<{ url: string; title?: string }> = [];
  const typed = interaction as {
    steps?: Array<{
      type?: string;
      content?: Array<{
        type?: string;
        annotations?: Array<{ type?: string; url?: string; title?: string }>;
      }>;
    }>;
  };

  for (const step of typed.steps ?? []) {
    if (step.type === 'model_output') {
      for (const block of step.content ?? []) {
        if (block.type === 'text') {
          for (const ann of block.annotations ?? []) {
            if (ann.type === 'url_citation' && ann.url) {
              sources.push({ url: ann.url, title: ann.title });
            }
          }
        }
      }
    }
  }
  return sources;
}

function parseJsonArrayFromText(rawText: string): Array<Record<string, unknown>> {
  const trimmed = rawText.trim();
  const codeBlockMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = codeBlockMatch ? codeBlockMatch[1].trim() : trimmed;
  const startIdx = candidate.indexOf('[');
  const endIdx = candidate.lastIndexOf(']');
  if (startIdx === -1 || endIdx === -1 || endIdx <= startIdx) {
    return [];
  }
  const slice = candidate.slice(startIdx, endIdx + 1);
  try {
    const parsed = JSON.parse(slice);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function normalizeAiOpportunity(
  raw: Record<string, unknown>,
  fallbackUrl: string,
  todayISO: string
): Opportunity | null {
  const deadline = typeof raw.deadline === 'string' ? raw.deadline.slice(0, 10) : '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(deadline) || deadline < todayISO) {
    return null;
  }

  const rawCategory = String(raw.category || 'other') as OpportunityCategory;
  const category: OpportunityCategory = VALID_CATEGORIES.has(rawCategory) ? rawCategory : 'other';
  const rawPlatform = String(raw.sourcePlatform || 'Official Website') as SourcePlatform;
  const sourcePlatform: SourcePlatform = VALID_PLATFORMS.has(rawPlatform)
    ? rawPlatform
    : 'Official Website';

  const titleKa = String(raw.titleKa || raw.titleEn || 'ახალი შესაძლებლობა').trim();
  const titleEn = String(raw.titleEn || raw.titleKa || 'New Opportunity').trim();
  const descriptionKa = String(raw.descriptionKa || raw.descriptionEn || '').trim();
  const descriptionEn = String(raw.descriptionEn || raw.descriptionKa || '').trim();
  if (!descriptionKa && !descriptionEn) return null;

  const sourceUrl =
    typeof raw.sourceUrl === 'string' && raw.sourceUrl.startsWith('http')
      ? raw.sourceUrl
      : fallbackUrl;

  const organizer = String(raw.organizer || 'Youth Opportunity Partner').trim();
  const handleSlug = organizer
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '.')
    .replace(/^\.+|\.+$/g, '')
    .slice(0, 22);

  const tags = Array.isArray(raw.tags)
    ? raw.tags.map((t) => String(t).trim()).filter(Boolean).slice(0, 4)
    : [];

  return {
    id: `ai-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    titleKa,
    titleEn,
    descriptionKa: descriptionKa || descriptionEn,
    descriptionEn: descriptionEn || descriptionKa,
    organizer,
    organizerHandle: String(raw.organizerHandle || `@${handleSlug || 'cepcom.ge'}`),
    sourcePlatform,
    category,
    location: String(raw.location || 'თბილისი / ონლაინ'),
    deadline,
    postedAt: todayISO,
    imageUrl: CATEGORY_IMAGE_MAP[category],
    sourceUrl,
    isFree: typeof raw.isFree === 'boolean' ? raw.isFree : true,
    isOpenDoorDay: Boolean(raw.isOpenDoorDay),
    tags,
    aiVerified: true,
  };
}

const TELEMETRY_DIR = path.resolve(__dirname, 'data');
const TELEMETRY_FILE = path.resolve(TELEMETRY_DIR, 'telemetry.json');
const ADMIN_AUTH_FILE = path.resolve(TELEMETRY_DIR, 'admin-auth.json');
const ADMIN_STORE_FILE = path.resolve(TELEMETRY_DIR, 'admin-store.json');

interface StoredAdminAuth {
  email: string;
  salt: string;
  hash: string;
  claimedAtMs: number;
}

interface InternalAdminStore {
  aiKnowledge: AiKnowledgeEntry[];
  customOpportunities: Opportunity[];
  premiumConfig: PremiumConfig;
}

const DEFAULT_PREMIUM_CONFIG: PremiumConfig = {
  mode: 'standard',
  premiumPriceKa: '19 ₾ / თვე',
  premiumPriceEn: '19 GEL / mo',
  freeArchiveLimit: 50,
  premiumArchiveLimit: 500,
  promoBannerKa: '',
  promoBannerEn: '',
  enableMotivationLetters: true,
  enableDeadlineAlerts: true,
  enableExpandedArchive: true,
  enableMentorReview: true,
};

function ensureDataDir() {
  if (!fs.existsSync(TELEMETRY_DIR)) {
    fs.mkdirSync(TELEMETRY_DIR, { recursive: true });
  }
}

function loadStoredAdminAuth(): StoredAdminAuth | null {
  try {
    if (!ADMIN_AUTH_FILE.startsWith(TELEMETRY_DIR + path.sep)) return null;
    if (!fs.existsSync(ADMIN_AUTH_FILE)) return null;
    const parsed = JSON.parse(fs.readFileSync(ADMIN_AUTH_FILE, 'utf8')) as Partial<StoredAdminAuth>;
    if (
      parsed &&
      typeof parsed.email === 'string' &&
      typeof parsed.salt === 'string' &&
      typeof parsed.hash === 'string'
    ) {
      return {
        email: parsed.email,
        salt: parsed.salt,
        hash: parsed.hash,
        claimedAtMs: Number(parsed.claimedAtMs || Date.now()),
      };
    }
  } catch {
    // Ignore read errors
  }
  return null;
}

function getEnvAdminPassword(): string {
  return (process.env.ADMIN_PASSWORD || '').trim();
}

function verifyScryptPassword(candidate: string, salt: string, expectedHexHash: string): boolean {
  try {
    const derived = crypto.scryptSync(candidate, salt, 64);
    const expected = Buffer.from(expectedHexHash, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function verifyAdminPassword(candidate: string): { ok: boolean; unconfigured?: boolean } {
  const envPass = getEnvAdminPassword();
  if (envPass) {
    const a = crypto.scryptSync(candidate, 'cepcom-admin-env', 32);
    const b = crypto.scryptSync(envPass, 'cepcom-admin-env', 32);
    return { ok: crypto.timingSafeEqual(a, b) };
  }
  const stored = loadStoredAdminAuth();
  if (!stored || stored.email.toLowerCase() !== ADMIN_EMAIL) {
    return { ok: false, unconfigured: true };
  }
  return { ok: verifyScryptPassword(candidate, stored.salt, stored.hash) };
}

function signAdminSessionToken(email: string): string {
  const payload = Buffer.from(
    JSON.stringify({ email, exp: Date.now() + 12 * 60 * 60 * 1000 }),
    'utf8'
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', ADMIN_SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return `adm.${payload}.${sig}`;
}

function verifySignedAdminSessionToken(token: string): boolean {
  if (!token.startsWith('adm.')) return false;
  const parts = token.split('.');
  if (parts.length !== 3) return false;
  const [, payload, sig] = parts;
  if (!payload || !sig) return false;
  const expectedSig = crypto
    .createHmac('sha256', ADMIN_SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length) return false;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return false;

  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      email?: string;
      exp?: number;
    };
    if (decoded.email?.toLowerCase() !== ADMIN_EMAIL) return false;
    if (!decoded.exp || decoded.exp < Date.now()) return false;
    return true;
  } catch {
    return false;
  }
}

function loadAdminStore(): InternalAdminStore {
  const empty: InternalAdminStore = {
    aiKnowledge: [],
    customOpportunities: [],
    premiumConfig: { ...DEFAULT_PREMIUM_CONFIG },
  };
  try {
    if (!ADMIN_STORE_FILE.startsWith(TELEMETRY_DIR + path.sep)) return empty;
    if (fs.existsSync(ADMIN_STORE_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(ADMIN_STORE_FILE, 'utf8')) as Partial<InternalAdminStore>;
      return {
        aiKnowledge: Array.isArray(parsed.aiKnowledge) ? parsed.aiKnowledge : [],
        customOpportunities: Array.isArray(parsed.customOpportunities)
          ? parsed.customOpportunities
          : [],
        premiumConfig:
          parsed.premiumConfig && typeof parsed.premiumConfig === 'object'
            ? { ...DEFAULT_PREMIUM_CONFIG, ...parsed.premiumConfig }
            : { ...DEFAULT_PREMIUM_CONFIG },
      };
    }
  } catch {
    // Fallback to empty
  }
  return empty;
}

const adminStore: InternalAdminStore = loadAdminStore();
if (adminStore.customOpportunities.length > 0) {
  const existingIds = new Set(opportunitiesStore.map((o) => o.id));
  for (const co of adminStore.customOpportunities) {
    if (!existingIds.has(co.id)) {
      opportunitiesStore.unshift(co);
    }
  }
}

function persistAdminStore() {
  try {
    if (!ADMIN_STORE_FILE.startsWith(TELEMETRY_DIR + path.sep)) return;
    ensureDataDir();
    fs.writeFileSync(ADMIN_STORE_FILE, JSON.stringify(adminStore), 'utf8');
  } catch {
    // Ignore write failures
  }
}

interface InternalTelemetryState {
  totalSiteVisits: number;
  totalExternalRegistrations: number;
  visitorIds: string[];
  registeredVisitorIds: string[];
  totalTrackedSeconds: number;
  dailyStats: Record<string, { visits: number; seconds: number; registrations: number }>;
  pageHits: Record<string, number>;
}

function loadTelemetryState(): InternalTelemetryState {
  const empty: InternalTelemetryState = {
    totalSiteVisits: 0,
    totalExternalRegistrations: 0,
    visitorIds: [],
    registeredVisitorIds: [],
    totalTrackedSeconds: 0,
    dailyStats: {},
    pageHits: { discover: 0, saved: 0, archive: 0, portfolio: 0, plans: 0 },
  };
  try {
    if (!TELEMETRY_FILE.startsWith(TELEMETRY_DIR + path.sep)) return empty;
    if (fs.existsSync(TELEMETRY_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(TELEMETRY_FILE, 'utf8')) as Partial<InternalTelemetryState>;
      return {
        totalSiteVisits: Number(parsed.totalSiteVisits || 0),
        totalExternalRegistrations: Number(parsed.totalExternalRegistrations || 0),
        visitorIds: Array.isArray(parsed.visitorIds) ? parsed.visitorIds.slice(-5000) : [],
        registeredVisitorIds: Array.isArray(parsed.registeredVisitorIds)
          ? parsed.registeredVisitorIds.slice(-5000)
          : [],
        totalTrackedSeconds: Number(parsed.totalTrackedSeconds || 0),
        dailyStats: parsed.dailyStats && typeof parsed.dailyStats === 'object' ? parsed.dailyStats : {},
        pageHits: parsed.pageHits && typeof parsed.pageHits === 'object' ? parsed.pageHits : empty.pageHits,
      };
    }
  } catch {
    // Start fresh if unreadable
  }
  return empty;
}

const telemetryState: InternalTelemetryState = loadTelemetryState();
const visitorSet = new Set<string>(telemetryState.visitorIds);
const registeredVisitorSet = new Set<string>(telemetryState.registeredVisitorIds);
let telemetryFlushPending = false;

function scheduleTelemetryPersist() {
  if (telemetryFlushPending) return;
  telemetryFlushPending = true;
  setTimeout(() => {
    telemetryFlushPending = false;
    try {
      if (!TELEMETRY_FILE.startsWith(TELEMETRY_DIR + path.sep)) return;
      ensureDataDir();
      telemetryState.visitorIds = Array.from(visitorSet).slice(-5000);
      telemetryState.registeredVisitorIds = Array.from(registeredVisitorSet).slice(-5000);
      fs.writeFileSync(TELEMETRY_FILE, JSON.stringify(telemetryState), 'utf8');
    } catch {
      // Ignore write failures on read-only containers
    }
  }, 1500);
}

function getTelemetrySnapshot(): SiteTelemetrySnapshot {
  return {
    totalSiteVisits: telemetryState.totalSiteVisits,
    totalExternalRegistrations: telemetryState.totalExternalRegistrations,
    uniqueVisitors: visitorSet.size,
    totalTrackedSeconds: telemetryState.totalTrackedSeconds,
    dailyStats: telemetryState.dailyStats,
    pageHits: telemetryState.pageHits,
  };
}

let cachedFirebaseConfig: { apiKey?: string; projectId?: string; firestoreDatabaseId?: string } | null = null;
function getFirebaseWebConfig() {
  if (cachedFirebaseConfig) return cachedFirebaseConfig;
  try {
    const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      cachedFirebaseConfig = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
      return cachedFirebaseConfig!;
    }
  } catch {
    // Ignore
  }
  return {};
}

async function verifyAdminRequest(authHeader?: string): Promise<boolean> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return false;
  const token = authHeader.slice(7).trim();
  if (!token || token.length > 4096) return false;

  if (verifySignedAdminSessionToken(token)) {
    return true;
  }

  const fbCfg = getFirebaseWebConfig();
  if (!fbCfg.apiKey) return false;

  try {
    const lookupRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(fbCfg.apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: token }),
      }
    );
    if (!lookupRes.ok) return false;
    const data = (await lookupRes.json()) as {
      users?: Array<{ localId?: string; email?: string; emailVerified?: boolean }>;
    };
    const user = data.users?.[0];
    if (!user || !user.emailVerified || !user.email) return false;
    return user.email.trim().toLowerCase() === ADMIN_EMAIL;
  } catch {
    return false;
  }
}

function formatAdminKnowledgeBlock(knowledge?: Array<Partial<AiKnowledgeEntry>>): string {
  const combined = [
    ...adminStore.aiKnowledge.filter((k) => k.active),
    ...(Array.isArray(knowledge) ? knowledge : []),
  ];
  if (combined.length === 0) return '';
  const seen = new Set<string>();
  const activeItems = combined
    .filter((k) => {
      if (!k || k.active === false || (!k.title && !k.content)) return false;
      const key = `${k.title || ''}::${k.content || ''}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, 25);
  if (activeItems.length === 0) return '';
  const lines = activeItems.map(
    (k, idx) =>
      `${idx + 1}. [${k.type || 'info'}] ${String(k.title || '').slice(0, 180)}: ${String(
        k.content || ''
      ).slice(0, 600)}${k.sourceUrl ? ` (Source: ${String(k.sourceUrl).slice(0, 300)})` : ''}`
  );
  return `\n\nADMIN-SUPPLIED KNOWLEDGE & PRIORITY INFORMATION (follow & incorporate where relevant):\n${lines.join(
    '\n'
  )}`;
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  app.get('/api/admin/auth/status', (_req, res) => {
    const configuredViaEnv = Boolean(getEnvAdminPassword());
    const stored = loadStoredAdminAuth();
    res.json({
      adminEmail: ADMIN_EMAIL,
      configuredViaEnv,
      isClaimed: configuredViaEnv || Boolean(stored && stored.email.toLowerCase() === ADMIN_EMAIL),
    });
  });

  app.post('/api/admin/auth/claim', (req, res) => {
    const envPass = getEnvAdminPassword();
    if (envPass || loadStoredAdminAuth()) {
      return res.status(409).json({
        error: 'Admin password is already configured. Please sign in.',
      });
    }

    const { email, password } = req.body as { email?: string; password?: string };
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    if (cleanEmail !== ADMIN_EMAIL) {
      return res.status(403).json({
        error: `Admin access is strictly restricted to ${ADMIN_EMAIL}.`,
      });
    }
    if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
      return res.status(400).json({
        error: 'Password must be between 8 and 128 characters.',
      });
    }

    try {
      if (!ADMIN_AUTH_FILE.startsWith(TELEMETRY_DIR + path.sep)) {
        return res.status(500).json({ error: 'Invalid auth storage path.' });
      }
      ensureDataDir();
      const salt = crypto.randomBytes(16).toString('hex');
      const hash = crypto.scryptSync(password, salt, 64).toString('hex');
      const record: StoredAdminAuth = {
        email: ADMIN_EMAIL,
        salt,
        hash,
        claimedAtMs: Date.now(),
      };
      fs.writeFileSync(ADMIN_AUTH_FILE, JSON.stringify(record), { encoding: 'utf8', flag: 'wx' });
      const token = signAdminSessionToken(ADMIN_EMAIL);
      return res.json({ token, email: ADMIN_EMAIL });
    } catch {
      return res.status(409).json({
        error: 'Admin password was already claimed.',
      });
    }
  });

  app.post('/api/admin/auth/login', (req, res) => {
    const { email, password } = req.body as { email?: string; password?: string };
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    if (cleanEmail !== ADMIN_EMAIL) {
      return res.status(403).json({
        error: `Admin access is strictly restricted to ${ADMIN_EMAIL}.`,
      });
    }
    if (typeof password !== 'string' || !password || password.length > 128) {
      return res.status(400).json({ error: 'Password is required.' });
    }

    const check = verifyAdminPassword(password);
    if (check.unconfigured) {
      return res.status(412).json({
        error: 'Admin password is not configured yet. Complete first-run setup.',
      });
    }
    if (!check.ok) {
      return res.status(401).json({ error: 'Invalid admin password.' });
    }

    const token = signAdminSessionToken(ADMIN_EMAIL);
    return res.json({ token, email: ADMIN_EMAIL });
  });

  app.get('/api/public/state', (_req, res) => {
    const today = getTodayISO();
    const activeCustomOpps = adminStore.customOpportunities.filter(
      (o) => o.deadline && o.deadline >= today
    );
    res.json({
      premiumConfig: adminStore.premiumConfig,
      aiKnowledge: adminStore.aiKnowledge.filter((k) => k.active),
      customOpportunities: activeCustomOpps,
    });
  });

  app.post('/api/analytics/ping', (req, res) => {
    const { visitorId, event, eventType, deltaSeconds, page } = req.body as {
      visitorId?: string;
      event?: string;
      eventType?: string;
      deltaSeconds?: number;
      page?: string;
    };

    const action = event || eventType;
    const cleanVisitor =
      typeof visitorId === 'string' && /^[a-zA-Z0-9_-]{4,80}$/.test(visitorId)
        ? visitorId
        : null;
    if (!cleanVisitor) {
      return res.status(400).json({ error: 'Invalid visitorId' });
    }

    const today = getTodayISO();
    if (!telemetryState.dailyStats[today]) {
      telemetryState.dailyStats[today] = { visits: 0, seconds: 0, registrations: 0 };
    }

    visitorSet.add(cleanVisitor);

    const allowedPages = new Set(['discover', 'saved', 'archive', 'portfolio', 'plans']);
    if (typeof page === 'string' && allowedPages.has(page)) {
      telemetryState.pageHits[page] = (telemetryState.pageHits[page] || 0) + 1;
    }

    if (action === 'visit') {
      telemetryState.totalSiteVisits += 1;
      telemetryState.dailyStats[today].visits += 1;
    } else if (action === 'register_external') {
      if (!registeredVisitorSet.has(cleanVisitor)) {
        registeredVisitorSet.add(cleanVisitor);
        telemetryState.totalExternalRegistrations += 1;
        telemetryState.dailyStats[today].registrations += 1;
      }
    }

    const safeDelta =
      typeof deltaSeconds === 'number' && Number.isFinite(deltaSeconds)
        ? Math.max(0, Math.min(120, Math.round(deltaSeconds)))
        : 0;
    if (safeDelta > 0) {
      telemetryState.totalTrackedSeconds += safeDelta;
      telemetryState.dailyStats[today].seconds += safeDelta;
    }

    // Keep last 30 days only
    const dates = Object.keys(telemetryState.dailyStats).sort();
    while (dates.length > 30) {
      const oldest = dates.shift();
      if (oldest) delete telemetryState.dailyStats[oldest];
    }

    scheduleTelemetryPersist();
    res.json({ ok: true });
  });

  app.get('/api/admin/telemetry', async (req, res) => {
    const isAuthorized = await verifyAdminRequest(req.headers.authorization);
    if (!isAuthorized) {
      return res.status(403).json({ error: 'Admin authentication required.' });
    }
    res.json({
      telemetry: getTelemetrySnapshot(),
      adminStore: {
        aiKnowledge: adminStore.aiKnowledge,
        customOpportunities: adminStore.customOpportunities,
        premiumConfig: adminStore.premiumConfig,
      },
    });
  });

  app.post('/api/admin/knowledge', async (req, res) => {
    const isAuthorized = await verifyAdminRequest(req.headers.authorization);
    if (!isAuthorized) {
      return res.status(403).json({ error: 'Admin authentication required.' });
    }
    const { type, title, content, sourceUrl, category } = req.body as {
      type?: AiKnowledgeType;
      title?: string;
      content?: string;
      sourceUrl?: string;
      category?: string;
    };
    const cleanTitle = typeof title === 'string' ? title.trim().slice(0, 180) : '';
    const cleanContent = typeof content === 'string' ? content.trim().slice(0, 4000) : '';
    if (cleanTitle.length < 2 || cleanContent.length < 2) {
      return res.status(400).json({ error: 'Title and content are required.' });
    }
    const validType: AiKnowledgeType =
      type === 'opportunity_source' || type === 'faq_fact' ? type : 'ai_instruction';
    const now = Date.now();
    const entry: AiKnowledgeEntry = {
      id: `srv-k-${now}-${Math.random().toString(36).slice(2, 6)}`,
      type: validType,
      title: cleanTitle,
      content: cleanContent,
      sourceUrl: typeof sourceUrl === 'string' ? sourceUrl.trim().slice(0, 500) : '',
      category: typeof category === 'string' && category.trim() ? category.trim().slice(0, 40) : 'all',
      active: true,
      createdByUid: 'admin-server',
      createdAtMs: now,
      updatedAtMs: now,
    };
    adminStore.aiKnowledge.unshift(entry);
    persistAdminStore();
    res.json({ entry, aiKnowledge: adminStore.aiKnowledge });
  });

  app.patch('/api/admin/knowledge/:id', async (req, res) => {
    const isAuthorized = await verifyAdminRequest(req.headers.authorization);
    if (!isAuthorized) {
      return res.status(403).json({ error: 'Admin authentication required.' });
    }
    const { id } = req.params;
    const { active } = req.body as { active?: boolean };
    const idx = adminStore.aiKnowledge.findIndex((k) => k.id === id);
    if (idx === -1) {
      return res.status(404).json({ error: 'Knowledge entry not found.' });
    }
    adminStore.aiKnowledge[idx] = {
      ...adminStore.aiKnowledge[idx],
      active: Boolean(active),
      updatedAtMs: Date.now(),
    };
    persistAdminStore();
    res.json({ aiKnowledge: adminStore.aiKnowledge });
  });

  app.delete('/api/admin/knowledge/:id', async (req, res) => {
    const isAuthorized = await verifyAdminRequest(req.headers.authorization);
    if (!isAuthorized) {
      return res.status(403).json({ error: 'Admin authentication required.' });
    }
    adminStore.aiKnowledge = adminStore.aiKnowledge.filter((k) => k.id !== req.params.id);
    persistAdminStore();
    res.json({ aiKnowledge: adminStore.aiKnowledge });
  });

  app.post('/api/admin/opportunities', async (req, res) => {
    const isAuthorized = await verifyAdminRequest(req.headers.authorization);
    if (!isAuthorized) {
      return res.status(403).json({ error: 'Admin authentication required.' });
    }
    const raw = req.body as Partial<Opportunity>;
    const todayISO = getTodayISO();
    const deadline = typeof raw.deadline === 'string' ? raw.deadline.slice(0, 10) : '';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(deadline) || deadline < todayISO) {
      return res.status(400).json({ error: 'Deadline must be YYYY-MM-DD and not expired.' });
    }
    const cat = VALID_CATEGORIES.has(raw.category as OpportunityCategory)
      ? (raw.category as OpportunityCategory)
      : 'other';
    const plat = VALID_PLATFORMS.has(raw.sourcePlatform as SourcePlatform)
      ? (raw.sourcePlatform as SourcePlatform)
      : 'Official Website';
    const opp: Opportunity = {
      id: `srv-opp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      titleKa: String(raw.titleKa || '').trim().slice(0, 240),
      titleEn: String(raw.titleEn || raw.titleKa || '').trim().slice(0, 240),
      descriptionKa: String(raw.descriptionKa || '').trim().slice(0, 2000),
      descriptionEn: String(raw.descriptionEn || raw.descriptionKa || '').trim().slice(0, 2000),
      organizer: String(raw.organizer || 'CEPCOM Partner').trim().slice(0, 160),
      organizerHandle: String(raw.organizerHandle || '@cepcom.ge').trim().slice(0, 80),
      sourcePlatform: plat,
      category: cat,
      location: String(raw.location || 'თბილისი').trim().slice(0, 120),
      deadline,
      postedAt: todayISO,
      imageUrl: String(raw.imageUrl || CATEGORY_IMAGE_MAP[cat]).slice(0, 500),
      sourceUrl:
        typeof raw.sourceUrl === 'string' && raw.sourceUrl.startsWith('http')
          ? raw.sourceUrl.trim().slice(0, 500)
          : 'https://youthagency.gov.ge/',
      isFree: raw.isFree !== false,
      isOpenDoorDay: Boolean(raw.isOpenDoorDay),
      tags: Array.isArray(raw.tags) ? raw.tags.slice(0, 4).map((t) => String(t).slice(0, 40)) : [],
      aiVerified: true,
    };
    if (!opp.titleKa || !opp.descriptionKa) {
      return res.status(400).json({ error: 'Title and description are required.' });
    }
    adminStore.customOpportunities.unshift(opp);
    opportunitiesStore.unshift(opp);
    persistAdminStore();
    res.json({ opportunity: opp, customOpportunities: adminStore.customOpportunities });
  });

  app.delete('/api/admin/opportunities/:id', async (req, res) => {
    const isAuthorized = await verifyAdminRequest(req.headers.authorization);
    if (!isAuthorized) {
      return res.status(403).json({ error: 'Admin authentication required.' });
    }
    const { id } = req.params;
    adminStore.customOpportunities = adminStore.customOpportunities.filter((o) => o.id !== id);
    opportunitiesStore = opportunitiesStore.filter((o) => o.id !== id);
    persistAdminStore();
    res.json({ customOpportunities: adminStore.customOpportunities });
  });

  app.put('/api/admin/premium', async (req, res) => {
    const isAuthorized = await verifyAdminRequest(req.headers.authorization);
    if (!isAuthorized) {
      return res.status(403).json({ error: 'Admin authentication required.' });
    }
    const cfg = req.body as Partial<PremiumConfig>;
    adminStore.premiumConfig = {
      mode: cfg.mode === 'promo_free_all' || cfg.mode === 'waitlist_only' ? cfg.mode : 'standard',
      premiumPriceKa: String(cfg.premiumPriceKa || '19 ₾ / თვე').trim().slice(0, 40),
      premiumPriceEn: String(cfg.premiumPriceEn || '19 GEL / mo').trim().slice(0, 40),
      freeArchiveLimit: Math.max(1, Math.min(500, Math.round(Number(cfg.freeArchiveLimit || 50)))),
      premiumArchiveLimit: Math.max(50, Math.min(5000, Math.round(Number(cfg.premiumArchiveLimit || 500)))),
      promoBannerKa: String(cfg.promoBannerKa || '').trim().slice(0, 300),
      promoBannerEn: String(cfg.promoBannerEn || '').trim().slice(0, 300),
      enableMotivationLetters: cfg.enableMotivationLetters !== false,
      enableDeadlineAlerts: cfg.enableDeadlineAlerts !== false,
      enableExpandedArchive: cfg.enableExpandedArchive !== false,
      enableMentorReview: cfg.enableMentorReview !== false,
      updatedAtMs: Date.now(),
    };
    persistAdminStore();
    res.json({ premiumConfig: adminStore.premiumConfig });
  });

  app.get('/api/opportunities', (_req, res) => {
    const prunedNow = pruneExpiredOpportunities();
    res.json({
      opportunities: opportunitiesStore,
      prunedCount: totalPrunedCount + prunedNow,
      today: getTodayISO(),
    });
  });

  function findLocalMatches(queryText: string, category?: string): Opportunity[] {
    const tokens = queryText
      .toLowerCase()
      .split(/\s+/)
      .map((t) => t.trim())
      .filter((t) => t.length >= 2);

    const categoryAliases: Record<OpportunityCategory, string> = {
      exchange: 'exchange გაცვლითი პროგრამები erasmus flex daad სტიპენდია',
      art: 'art ხელოვნება გამოფენა ფერწერა ფოტოგრაფია',
      design: 'design დიზაინი ui ux გრაფიკული',
      law: 'law სამართალი იურიდიული moot court',
      coding: 'coding კოდირება it პროგრამირება hackathon ai web',
      math_science: 'math science მათემატიკა მეცნიერება stem ოლიმპიადა ფიზიკა',
      literature: 'literature ლიტერატურა წერა ესე მოთხრობა',
      universities: 'universities უნივერსიტეტები ღია კარის დღე open door tsu თსუ freeuni kiu iliauni',
      competitions: 'competitions კონკურსები დებატები ჩემპიონატი',
      volunteering: 'volunteering მოხალისეობა ბანაკი',
      environment: 'environment გარემო ეკოლოგია კლიმატი მწვანე',
      projects: 'projects პროექტები გრანტი ინიციატივა',
      other: 'other სხვა მენტორობა სტაჟირება',
    };

    return opportunitiesStore.filter((opp) => {
      if (category && category !== 'all' && opp.category !== category) {
        return false;
      }
      if (tokens.length === 0) return true;
      const hay = `${opp.titleKa} ${opp.titleEn} ${opp.descriptionKa} ${opp.descriptionEn} ${opp.organizer} ${opp.organizerHandle} ${opp.location} ${opp.sourcePlatform} ${opp.tags.join(' ')} ${categoryAliases[opp.category] || ''}`.toLowerCase();
      return tokens.some((tok) => hay.includes(tok));
    });
  }

  app.post('/api/opportunities/search', async (req, res) => {
    try {
      const { query, category, aiKnowledge } = req.body as {
        query?: string;
        category?: string;
        lang?: Lang;
        aiKnowledge?: Array<Partial<AiKnowledgeEntry>>;
      };

      const cleanQuery = (query || '').trim();
      if (!cleanQuery) {
        return res.status(400).json({ error: 'Search query is required.' });
      }

      const prunedNow = pruneExpiredOpportunities();
      const todayISO = getTodayISO();
      const localMatches = findLocalMatches(cleanQuery, category);

      let discovered: Opportunity[] = [];
      let aiWarning: string | undefined;

      try {
        const ai = getAiClient();
        const knowledgeBlock = formatAdminKnowledgeBlock(aiKnowledge);
        const prompt = `Today's date is ${todayISO}.
You are the AI opportunity discovery agent for a youth platform in Georgia ("CEPCOM").
Generate 3 realistic, currently active youth opportunities in Georgia or Europe relevant to the search query: "${cleanQuery}"${
          category && category !== 'all' ? ` (category focus: ${category})` : ''
        }.
Focus on exchange programs (Erasmus+, FLEX, DAAD), Georgian university open door days (TSU, Iliauni, Free University, KIU, BTU, GIPA), competitions, volunteering, coding hackathons, art/design, law, math/science, literature, environment, and youth projects.${knowledgeBlock}

CRITICAL RULES:
1. Every deadline MUST be STRICTLY ON OR AFTER ${todayISO} (e.g. 2027-01-15 to 2027-03-30).
2. Use real official Georgian/European organization websites (tsu.ge, iliauni.edu.ge, kiu.edu.ge, gita.gov.ge, youthagency.gov.ge, creativegeorgia.ge, erasmus-plus.ec.europa.eu, etc.).
3. Return ONLY a valid JSON array (wrapped in \`\`\`json ... \`\`\`) of 3 objects with these exact keys:
   - titleKa (Georgian title)
   - titleEn (English title)
   - descriptionKa (clear 2-3 sentence Georgian summary)
   - descriptionEn (clear 2-3 sentence English summary)
   - organizer (organization or university name)
   - organizerHandle (social handle like @organization)
   - sourcePlatform (one of: "Instagram", "Facebook", "LinkedIn", "Official Website", "University Portal")
   - category (one of: "exchange", "art", "design", "law", "coding", "math_science", "literature", "universities", "competitions", "volunteering", "environment", "projects", "other")
   - location (city/country or Online)
   - deadline (YYYY-MM-DD, must be >= ${todayISO})
   - sourceUrl (direct official URL)
   - isFree (boolean)
   - isOpenDoorDay (boolean)
   - tags (array of 2-3 short strings)`;

        const interaction = await ai.interactions.create({
          model: 'gemini-3.5-flash-lite',
          input: prompt,
          store: false,
        });

        const rawItems = parseJsonArrayFromText(interaction.output_text || '');
        for (let i = 0; i < rawItems.length; i += 1) {
          const item = normalizeAiOpportunity(
            rawItems[i],
            'https://youthagency.gov.ge/',
            todayISO
          );
          if (item) {
            discovered.push(item);
          }
        }

        if (discovered.length > 0) {
          const existingTitles = new Set(opportunitiesStore.map((o) => o.titleEn.toLowerCase()));
          const uniqueNew = discovered.filter(
            (d) => !existingTitles.has(d.titleEn.toLowerCase())
          );
          opportunitiesStore = [...uniqueNew, ...opportunitiesStore];
        }
      } catch (aiErr) {
        aiWarning = aiErr instanceof Error ? aiErr.message : 'AI search service unavailable.';
      }

      const merged = [...localMatches];
      for (const aiItem of discovered) {
        if (!merged.some((m) => m.titleEn.toLowerCase() === aiItem.titleEn.toLowerCase())) {
          merged.unshift(aiItem);
        }
      }

      res.json({
        results: merged,
        opportunities: opportunitiesStore,
        sources: [],
        prunedCount: totalPrunedCount + prunedNow,
        discoveredCount: discovered.length,
        aiWarning,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to execute AI search.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/opportunities/renew', async (req, res) => {
    try {
      const { sourceUrl, aiKnowledge } = req.body as {
        sourceUrl?: string;
        aiKnowledge?: Array<Partial<AiKnowledgeEntry>>;
      };
      const prunedNow = pruneExpiredOpportunities();
      const todayISO = getTodayISO();
      const ai = getAiClient();
      const knowledgeBlock = formatAdminKnowledgeBlock(aiKnowledge);

      if (sourceUrl && sourceUrl.trim()) {
        const cleanUrl = sourceUrl.trim();
        if (!/^https?:\/\//i.test(cleanUrl)) {
          return res.status(400).json({ error: 'Please provide a valid http/https URL.' });
        }

        const interaction = await ai.interactions.create({
          model: 'gemini-4-hydrogen',
          input: `Today's date is ${todayISO}. Inspect the page at ${cleanUrl} and extract the youth opportunity, contest, exchange program, volunteering call, or Georgian university open door day listed there.
If the deadline has already passed (before ${todayISO}), return an empty JSON array \`[]\`.
Otherwise return a JSON array \`[ ... ]\` with 1 object containing:
titleKa, titleEn, descriptionKa, descriptionEn, organizer, organizerHandle, sourcePlatform ("Instagram" | "Facebook" | "LinkedIn" | "Official Website" | "University Portal"), category ("exchange" | "art" | "design" | "law" | "coding" | "math_science" | "literature" | "universities" | "competitions" | "volunteering" | "environment" | "projects" | "other"), location, deadline (YYYY-MM-DD >= ${todayISO}), sourceUrl, isFree, isOpenDoorDay, tags.${knowledgeBlock}`,
          tools: [{ type: 'url_context' }],
          generation_config: { thinking_level: 'low' },
          store: false,
        });

        const rawItems = parseJsonArrayFromText(interaction.output_text || '');
        const added: Opportunity[] = [];
        for (const raw of rawItems) {
          const opp = normalizeAiOpportunity(raw, cleanUrl, todayISO);
          if (opp) added.push(opp);
        }

        if (added.length > 0) {
          opportunitiesStore = [...added, ...opportunitiesStore];
        }

        return res.json({
          added,
          opportunities: opportunitiesStore,
          prunedCount: totalPrunedCount + prunedNow,
        });
      }

      const interaction = await ai.interactions.create({
        model: 'gemini-3.5-flash-lite',
        input: `Today's date is ${todayISO}. You are renewing the live opportunity feed for young people in Georgia.
Create 3 fresh, realistic currently active opportunities (with deadlines strictly >= ${todayISO}) across Georgian university open door days, exchange programs, youth grants/projects, coding/design competitions, or volunteering.${knowledgeBlock}
Return ONLY a JSON array wrapped in \`\`\`json ... \`\`\` where each object has:
titleKa, titleEn, descriptionKa, descriptionEn, organizer, organizerHandle, sourcePlatform ("Instagram" | "Facebook" | "LinkedIn" | "Official Website" | "University Portal"), category ("exchange" | "art" | "design" | "law" | "coding" | "math_science" | "literature" | "universities" | "competitions" | "volunteering" | "environment" | "projects" | "other"), location, deadline (YYYY-MM-DD >= ${todayISO}), sourceUrl, isFree, isOpenDoorDay, tags.`,
        store: false,
      });

      const rawItems = parseJsonArrayFromText(interaction.output_text || '');
      const added: Opportunity[] = [];

      for (let i = 0; i < rawItems.length; i += 1) {
        const opp = normalizeAiOpportunity(
          rawItems[i],
          'https://youthagency.gov.ge/',
          todayISO
        );
        if (opp) added.push(opp);
      }

      if (added.length > 0) {
        const existingTitles = new Set(opportunitiesStore.map((o) => o.titleEn.toLowerCase()));
        const uniqueNew = added.filter((a) => !existingTitles.has(a.titleEn.toLowerCase()));
        opportunitiesStore = [...uniqueNew, ...opportunitiesStore];
      }

      res.json({
        added,
        opportunities: opportunitiesStore,
        sources: [],
        prunedCount: totalPrunedCount + prunedNow,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to renew AI feed.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/ai/portfolio', async (req, res) => {
    try {
      const {
        mode,
        lang = 'ka',
        profile,
        archiveItems = [],
        auditAnswers = [],
        message = '',
        history = [],
        aiKnowledge = [],
      } = req.body as {
        mode: 'generate' | 'audit' | 'chat';
        lang?: Lang;
        profile: PortfolioProfile;
        archiveItems?: Array<Pick<ArchivePhoto, 'id' | 'title' | 'category' | 'dateEarned' | 'notes'>>;
        auditAnswers?: AuditAnswer[];
        message?: string;
        history?: ChatMessage[];
        aiKnowledge?: Array<Partial<AiKnowledgeEntry>>;
      };

      const ai = getAiClient();
      const languageLabel = lang === 'ka' ? 'Georgian (ქართული)' : 'English';
      const knowledgeBlock = formatAdminKnowledgeBlock(aiKnowledge);

      const archiveSummary =
        archiveItems.length > 0
          ? archiveItems
              .map(
                (item, idx) =>
                  `${idx + 1}. [${item.category}] ${item.title} (${item.dateEarned || 'n/a'}) — ${item.notes || 'Certificate/Evidence'}`
              )
              .join('\n')
          : 'No archive certificates uploaded yet.';

      const caseStudiesSummary =
        profile.caseStudies && profile.caseStudies.length > 0
          ? profile.caseStudies
              .map(
                (cs, idx) =>
                  `Case Study ${idx + 1}: ${cs.title}\n- Problem: ${cs.problem}\n- Role & Approach: ${cs.roleAndApproach}\n- Tools: ${cs.toolsUsed}\n- Measurable Outcome: ${cs.measurableOutcome}`
              )
              .join('\n\n')
          : 'No case studies entered yet.';

      const profileContext = `Student Profile:
Name: ${profile.fullName || 'Not specified'}
Headline: ${profile.headline || 'Not specified'}
Target Role / University Track: ${profile.targetRole || 'Not specified'}
Education: ${profile.education || 'Not specified'}
Languages: ${profile.languages || 'Georgian, English'}
Short Bio: ${profile.shortBio || 'Not specified'}
Skills: ${profile.skills || 'Not specified'}
Tools & Software: ${profile.tools || 'Not specified'}
Proof, Awards & Certifications: ${profile.awardsAndProof || 'Not specified'}
Contact & Links: Email=${profile.email || ''}, LinkedIn=${profile.linkedinUrl || ''}, Links=${profile.githubOrLinks || ''}

Featured Case Studies:
${caseStudiesSummary}

Uploaded Certificate & Evidence Archive (${archiveItems.length} items):
${archiveSummary}${knowledgeBlock}`;

      if (mode === 'generate') {
        const interaction = await ai.interactions.create({
          model: 'gemini-4-hydrogen',
          system_instruction: `You are an expert career mentor and CV/portfolio architect for students and young professionals. Write the entire output in ${languageLabel}. Follow best practices: curate 3 to 10 strongest work samples rather than dumping everything, emphasize process (problem -> role -> tools -> measurable outcomes), keep formatting scannable, and produce BOTH a Professional Portfolio Document and a crisp, ATS-friendly CV.`,
          input: `Based on the student's real data below, generate a complete, ready-to-use Professional Portfolio and CV in ${languageLabel}.
Include these exact sections with clear headings:
1. Short Intro / Bio
2. Featured Work Samples & Mini Case Studies (Problem, Role & Approach, Tools Used, Measurable Outcomes)
3. Skills & Tools
4. Proof & Credibility (integrating their uploaded Archive certificates and awards)
5. Contact Info & Links
6. Formatted One-Page CV / Resume Draft
7. 3 Actionable Next Steps to make the portfolio stand out further.

${profileContext}`,
          generation_config: { thinking_level: 'low' },
          store: false,
        });

        return res.json({ output: interaction.output_text || '' });
      }

      if (mode === 'audit') {
        const auditText =
          auditAnswers.length > 0
            ? auditAnswers
                .map(
                  (a) =>
                    `Q${a.questionIndex}: status=${a.rating}${a.note ? ` | note: ${a.note}` : ''}`
                )
                .join('\n')
            : 'No individual audit ratings selected yet.';

        const interaction = await ai.interactions.create({
          model: 'gemini-4-hydrogen',
          system_instruction: `You are a senior career & application portfolio reviewer. Respond in ${languageLabel}. Evaluate the student's portfolio readiness across the 30-question capability & portfolio assessment framework (core value, competitive advantage, reliability/evidence, usability, adaptability, documentation, collaboration, security/ethics, uniqueness, modern tooling, lifecycle stage).`,
          input: `Review this student's profile, uploaded evidence archive, and self-assessment responses against the 30-point Portfolio Readiness framework. Provide:
1. Overall Strengths (what already proves credibility)
2. Critical Gaps to Fix Before Applying (e.g. missing measurable outcomes, weak process walkthrough, unlinked certificates)
3. Tailored Improvements for the 6 Core Sections (Intro, Work Samples, Mini Case Studies, Skills/Tools, Proof/Credibility, Contact)
4. Recommended Next Milestone based on their current lifecycle stage.

${profileContext}

30-Question Self-Assessment Responses:
${auditText}`,
          generation_config: { thinking_level: 'low' },
          store: false,
        });

        return res.json({ output: interaction.output_text || '' });
      }

      // Chat mode
      const historyText = history
        .slice(-8)
        .map((m) => `${m.role === 'user' ? 'Student' : 'AI Mentor'}: ${m.content}`)
        .join('\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        system_instruction: `You are the AI Portfolio & CV Assistant on the Georgian youth platform "CEPCOM". Always respond in ${languageLabel}. Help the student craft standout case studies (Problem -> Role/Approach -> Tools -> Measurable Results), polish their bio, select the strongest 3–10 pieces, integrate certificates from their Archive, and refine their CV. Keep answers concise, practical, and encouraging.`,
        input: `${profileContext}

Conversation so far:
${historyText}

Student's question:
${message}`,
        generation_config: { thinking_level: 'low' },
        store: false,
      });

      return res.json({ output: interaction.output_text || '' });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'AI Portfolio service failed.';
      res.status(500).json({ error: message });
    }
  });

  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: { server: httpServer },
        allowedHosts: true,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`CEPCOM platform server listening on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
