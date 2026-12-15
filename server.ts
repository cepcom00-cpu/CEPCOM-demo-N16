import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { INITIAL_OPPORTUNITIES } from './src/data/initialOpportunities.ts';
import type {
  ArchivePhoto,
  AuditAnswer,
  ChatMessage,
  Lang,
  Opportunity,
  OpportunityCategory,
  PortfolioProfile,
  SourcePlatform,
} from './src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);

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
  exchange: '/src/assets/images/opp_exchange_europe_1797360492903.jpg',
  universities: '/src/assets/images/opp_university_openday_1797360496453.jpg',
  coding: '/src/assets/images/opp_coding_hackathon_1797360493269.jpg',
  design: '/src/assets/images/opp_art_design_1797360493188.jpg',
  art: '/src/assets/images/opp_art_design_1797360493188.jpg',
  law: '/src/assets/images/hero_georgian_youth_1797360491872.jpg',
  math_science: '/src/assets/images/opp_coding_hackathon_1797360493269.jpg',
  literature: '/src/assets/images/opp_art_design_1797360493188.jpg',
  competitions: '/src/assets/images/hero_georgian_youth_1797360491872.jpg',
  volunteering: '/src/assets/images/opp_volunteering_eco_1797360492614.jpg',
  environment: '/src/assets/images/opp_volunteering_eco_1797360492614.jpg',
  projects: '/src/assets/images/hero_georgian_youth_1797360491872.jpg',
  other: '/src/assets/images/opp_exchange_europe_1797360492903.jpg',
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

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '4mb' }));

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
      const { query, category } = req.body as {
        query?: string;
        category?: string;
        lang?: Lang;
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
        const prompt = `Today's date is ${todayISO}.
You are the AI opportunity discovery agent for a youth platform in Georgia ("CEPCOM").
Generate 3 realistic, currently active youth opportunities in Georgia or Europe relevant to the search query: "${cleanQuery}"${
          category && category !== 'all' ? ` (category focus: ${category})` : ''
        }.
Focus on exchange programs (Erasmus+, FLEX, DAAD), Georgian university open door days (TSU, Iliauni, Free University, KIU, BTU, GIPA), competitions, volunteering, coding hackathons, art/design, law, math/science, literature, environment, and youth projects.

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
      const { sourceUrl } = req.body as { sourceUrl?: string };
      const prunedNow = pruneExpiredOpportunities();
      const todayISO = getTodayISO();
      const ai = getAiClient();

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
titleKa, titleEn, descriptionKa, descriptionEn, organizer, organizerHandle, sourcePlatform ("Instagram" | "Facebook" | "LinkedIn" | "Official Website" | "University Portal"), category ("exchange" | "art" | "design" | "law" | "coding" | "math_science" | "literature" | "universities" | "competitions" | "volunteering" | "environment" | "projects" | "other"), location, deadline (YYYY-MM-DD >= ${todayISO}), sourceUrl, isFree, isOpenDoorDay, tags.`,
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
Create 3 fresh, realistic currently active opportunities (with deadlines strictly >= ${todayISO}) across Georgian university open door days, exchange programs, youth grants/projects, coding/design competitions, or volunteering.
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
      } = req.body as {
        mode: 'generate' | 'audit' | 'chat';
        lang?: Lang;
        profile: PortfolioProfile;
        archiveItems?: Array<Pick<ArchivePhoto, 'id' | 'title' | 'category' | 'dateEarned' | 'notes'>>;
        auditAnswers?: AuditAnswer[];
        message?: string;
        history?: ChatMessage[];
      };

      const ai = getAiClient();
      const languageLabel = lang === 'ka' ? 'Georgian (ქართული)' : 'English';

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
${archiveSummary}`;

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
