import { useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  Copy,
  FileText,
  MessageSquare,
  Plus,
  Printer,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { PORTFOLIO_30_QUESTIONS, TEXTS } from '../i18n.ts';
import type {
  AiKnowledgeEntry,
  ArchivePhoto,
  AuditAnswer,
  CaseStudyInput,
  ChatMessage,
  Lang,
  PortfolioProfile,
} from '../types.ts';

interface PortfolioStudioPageProps {
  lang: Lang;
  profile: PortfolioProfile;
  archivePhotos: ArchivePhoto[];
  aiKnowledge?: AiKnowledgeEntry[];
  onProfileChange: (next: PortfolioProfile) => void;
}

type StudioTab = 'builder' | 'audit' | 'chat';

export function PortfolioStudioPage({
  lang,
  profile,
  archivePhotos,
  aiKnowledge = [],
  onProfileChange,
}: PortfolioStudioPageProps) {
  const t = TEXTS[lang];
  const [activeTab, setActiveTab] = useState<StudioTab>('builder');

  const [generatedOutput, setGeneratedOutput] = useState('');
  const [auditOutput, setAuditOutput] = useState('');
  const [auditAnswers, setAuditAnswers] = useState<Record<number, AuditAnswer>>({});
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const [chatInput, setChatInput] = useState('');
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content:
        lang === 'ka'
          ? 'გამარჯობა! მე ვარ შენი AI პორტფოლიოსა და CV-ის ასისტენტი. შეგვიძლია ერთად ავაწყოთ შენი 3–10 საუკეთესო პროექტის ქეისი, გამოვიყენოთ შენი არქივის სერტიფიკატები და მოვამზადოთ პროფესიული CV. მკითხე რაც გაინტერესებს!'
          : 'Hi! I am your AI Portfolio & CV Assistant. Together we can turn your top 3–10 work samples into strong mini case studies, connect your archive certificates, and draft a crisp CV. What would you like to work on first?',
      timestamp: Date.now(),
    },
  ]);

  const updateField = <K extends keyof PortfolioProfile>(
    key: K,
    value: PortfolioProfile[K]
  ) => {
    onProfileChange({ ...profile, [key]: value });
  };

  const addCaseStudy = () => {
    if (profile.caseStudies.length >= 10) return;
    const nextItem: CaseStudyInput = {
      id: `cs-${Date.now()}`,
      title: '',
      problem: '',
      roleAndApproach: '',
      toolsUsed: '',
      measurableOutcome: '',
    };
    updateField('caseStudies', [...profile.caseStudies, nextItem]);
  };

  const updateCaseStudy = (id: string, patch: Partial<CaseStudyInput>) => {
    updateField(
      'caseStudies',
      profile.caseStudies.map((cs) => (cs.id === id ? { ...cs, ...patch } : cs))
    );
  };

  const removeCaseStudy = (id: string) => {
    updateField(
      'caseStudies',
      profile.caseStudies.filter((cs) => cs.id !== id)
    );
  };

  const compactArchivePayload = archivePhotos.map((p) => ({
    id: p.id,
    title: p.title,
    category: p.category,
    dateEarned: p.dateEarned,
    notes: p.notes,
  }));

  const compileLocalPortfolioDraft = () => {
    const studies = profile.caseStudies
      .filter((cs) => cs.title || cs.problem || cs.measurableOutcome)
      .map(
        (cs, i) =>
          `${i + 1}. ${cs.title || 'Project'}\n- Problem: ${cs.problem || '-'}\n- Role & Approach: ${cs.roleAndApproach || '-'}\n- Tools: ${cs.toolsUsed || '-'}\n- Measurable Outcome: ${cs.measurableOutcome || '-'}`
      )
      .join('\n\n');
    const archiveLines = archivePhotos
      .map((a, i) => `${i + 1}. ${a.title} (${a.category}, ${a.dateEarned || 'n/a'})`)
      .join('\n');

    return [
      `${profile.fullName || (lang === 'ka' ? 'სტუდენტის პორტფოლიო' : 'Student Portfolio')} — ${profile.headline || ''}`,
      `Target: ${profile.targetRole || '-'} | Education: ${profile.education || '-'}`,
      `\n1. Intro / Bio\n${profile.shortBio || '-'}`,
      `\n2. Featured Case Studies\n${studies || '-'}`,
      `\n3. Skills & Tools\nSkills: ${profile.skills || '-'}\nTools: ${profile.tools || '-'}`,
      `\n4. Proof & Archive Certificates\n${profile.awardsAndProof || '-'}\n${archiveLines}`,
      `\n5. Contact & Links\nEmail: ${profile.email || '-'} | LinkedIn: ${profile.linkedinUrl || '-'} | Links: ${profile.githubOrLinks || '-'}`,
    ].join('\n');
  };

  const handleGeneratePortfolio = async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/ai/portfolio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'generate',
          lang,
          profile,
          archiveItems: compactArchivePayload,
          aiKnowledge,
        }),
      });
      const ct = res.headers.get('content-type') || '';
      if (!ct.includes('application/json')) {
        setGeneratedOutput(compileLocalPortfolioDraft());
        setErrorMsg(
          lang === 'ka'
            ? 'შედგენილია თქვენი შეყვანილი მონაცემებით. AI-ით გასაუმჯობესებლად გაუშვით Node სერვერი GEMINI_API_KEY-ით.'
            : 'Compiled directly from your entered profile fields. Run the Node server with GEMINI_API_KEY for AI polishing.'
        );
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to generate portfolio');
      setGeneratedOutput(data.output || '');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Generation error');
    } finally {
      setIsLoading(false);
    }
  };

  const handleRunAudit = async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const answersArray = Object.values(auditAnswers);
      const res = await fetch('/api/ai/portfolio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'audit',
          lang,
          profile,
          archiveItems: compactArchivePayload,
          auditAnswers: answersArray,
          aiKnowledge,
        }),
      });
      const ct = res.headers.get('content-type') || '';
      if (!ct.includes('application/json')) {
        throw new Error(
          lang === 'ka'
            ? 'AI აუდიტისთვის საჭიროა Node სერვერის გაშვება (npm run dev) GEMINI_API_KEY-ით.'
            : 'Running the Node server (npm run dev) with GEMINI_API_KEY is required for live AI audit.'
        );
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Audit failed');
      setAuditOutput(data.output || '');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Audit error');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSendChat = async (textOverride?: string) => {
    const msg = (textOverride ?? chatInput).trim();
    if (!msg || isLoading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: msg,
      timestamp: Date.now(),
    };
    const nextHistory = [...chatHistory, userMsg];
    setChatHistory(nextHistory);
    if (!textOverride) setChatInput('');
    setIsLoading(true);
    setErrorMsg(null);

    try {
      const res = await fetch('/api/ai/portfolio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'chat',
          lang,
          profile,
          archiveItems: compactArchivePayload,
          message: msg,
          history: nextHistory,
          aiKnowledge,
        }),
      });
      const ct = res.headers.get('content-type') || '';
      if (!ct.includes('application/json')) {
        throw new Error(
          lang === 'ka'
            ? 'AI ჩატისთვის საჭიროა Node სერვერის გაშვება (npm run dev) GEMINI_API_KEY-ით.'
            : 'Running the Node server (npm run dev) with GEMINI_API_KEY is required for AI chat.'
        );
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Chat failed');
      setChatHistory((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: data.output || '',
          timestamp: Date.now(),
        },
      ]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Chat error');
    } finally {
      setIsLoading(false);
    }
  };

  const setAuditRating = (qIndex: number, rating: AuditAnswer['rating']) => {
    setAuditAnswers((prev) => ({
      ...prev,
      [qIndex]: {
        questionIndex: qIndex,
        rating,
        note: prev[qIndex]?.note || '',
      },
    }));
  };

  const setAuditNote = (qIndex: number, note: string) => {
    setAuditAnswers((prev) => ({
      ...prev,
      [qIndex]: {
        questionIndex: qIndex,
        rating: prev[qIndex]?.rating || 'developing',
        note,
      },
    }));
  };

  const handleCopy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      {/* Header */}
      <div className="no-print flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 md:flex-row md:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            {t.portfolioPageTitle}
          </h1>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-600">
            {t.portfolioPageDesc}
          </p>
        </div>

        {/* Segmented Control Tabs */}
        <div className="grid w-full grid-cols-3 rounded-xl bg-slate-100 p-1 sm:inline-flex sm:w-auto shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('builder')}
            className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-2 sm:px-3.5 py-2 text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'builder'
                ? 'bg-white text-sky-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <FileText className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{lang === 'ka' ? 'პორტფოლიო' : 'Portfolio'}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('audit')}
            className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-2 sm:px-3.5 py-2 text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'audit'
                ? 'bg-white text-pink-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ClipboardCheck className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{lang === 'ka' ? '30 აუდიტი' : '30 Audit'}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('chat')}
            className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-2 sm:px-3.5 py-2 text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'chat'
                ? 'bg-white text-sky-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <MessageSquare className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{lang === 'ka' ? 'AI ჩატი' : 'AI Chat'}</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="no-print mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {errorMsg}
        </div>
      )}

      {/* TAB 1: PORTFOLIO & CV BUILDER */}
      {activeTab === 'builder' && (
        <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Left Form (Core 6 Sections) */}
          <div className="no-print space-y-6 lg:col-span-7">
            {/* Quick Tips Banner */}
            <div className="rounded-2xl border border-sky-200 bg-sky-50/50 p-4 text-xs leading-relaxed text-slate-700">
              <p className="font-semibold text-sky-800">
                {lang === 'ka'
                  ? 'მთავარი პრინციპი: შეარჩიე 3–10 საუკეთესო ნამუშევარი (ხარისხი > რაოდენობა)'
                  : 'Core Principle: Curate 3 to 10 strongest pieces — show your process & measurable outcomes.'}
              </p>
              <p className="mt-1">
                {lang === 'ka'
                  ? 'აჩვენე როგორ გადაჭერი რეალური პრობლემა, რა ხელსაწყოები გამოიყენე და რა შედეგი მიიღე.'
                  : 'Explain how you solved a real problem, tools used, and measurable proof from your Archive.'}
              </p>
            </div>

            {/* Section 1: Short Intro / Bio */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="text-base font-bold text-slate-900">
                {lang === 'ka' ? '01. მოკლე შესავალი / ბიო' : '01. Short Intro / Bio'}
              </h2>
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    {lang === 'ka' ? 'სახელი და გვარი' : 'Full Name'}
                  </label>
                  <input
                    type="text"
                    value={profile.fullName}
                    onChange={(e) => updateField('fullName', e.target.value)}
                    placeholder={lang === 'ka' ? 'მაგ. ნინო ბერიძე' : 'e.g. Nino Beridze'}
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-sky-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    {lang === 'ka' ? 'მიზნობრივი პოზიცია / პროგრამა' : 'Target Role / Program'}
                  </label>
                  <input
                    type="text"
                    value={profile.targetRole}
                    onChange={(e) => updateField('targetRole', e.target.value)}
                    placeholder={
                      lang === 'ka'
                        ? 'მაგ. UI/UX დიზაინერი / Erasmus+ აპლიკანტი'
                        : 'e.g. Junior Frontend Developer / Erasmus+'
                    }
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-sky-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    {lang === 'ka' ? 'განათლება' : 'Education'}
                  </label>
                  <input
                    type="text"
                    value={profile.education}
                    onChange={(e) => updateField('education', e.target.value)}
                    placeholder={
                      lang === 'ka'
                        ? 'მაგ. თსუ, კომპიუტერული მეცნიერებები'
                        : 'e.g. TSU, Computer Science'
                    }
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-sky-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    {lang === 'ka' ? 'ენები' : 'Languages'}
                  </label>
                  <input
                    type="text"
                    value={profile.languages}
                    onChange={(e) => updateField('languages', e.target.value)}
                    placeholder={lang === 'ka' ? 'ქართული (მშობლიური), ინგლისური (C1)' : 'Georgian, English (C1)'}
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-sky-400 focus:outline-none"
                  />
                </div>
              </div>
              <div className="mt-4">
                <label className="block text-xs font-semibold text-slate-700">
                  {lang === 'ka'
                    ? 'ვინ ხარ, რაზე სპეციალიზდები და რა პრობლემებს წყვეტ?'
                    : 'Who you are, specialization, and problems you solve'}
                </label>
                <textarea
                  rows={3}
                  value={profile.shortBio}
                  onChange={(e) => updateField('shortBio', e.target.value)}
                  placeholder={
                    lang === 'ka'
                      ? 'მოკლედ აღწერე შენი ინტერესები, მთავარი ძლიერი მხარე და რის შექმნაზე მუშაობ...'
                      : 'Briefly describe who you are, your focus area, and the outcomes you deliver...'
                  }
                  className="mt-1 w-full rounded-xl border border-slate-200 p-3 text-sm focus:border-sky-400 focus:outline-none"
                />
              </div>
            </section>

            {/* Section 2 & 3: Featured Work Samples & Mini Case Studies */}
            <section className="rounded-2xl border border-pink-200 bg-white p-5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    {lang === 'ka'
                      ? '02. რჩეული ნამუშევრები და მინი ქეისები (3–10)'
                      : '02. Featured Work Samples & Mini Case Studies'}
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {lang === 'ka'
                      ? 'პრობლემა · შენი როლი და მიდგომა · ხელსაწყოები · გაზომვადი შედეგი'
                      : 'Problem · Role & Approach · Tools · Measurable Outcome'}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={addCaseStudy}
                  disabled={profile.caseStudies.length >= 10}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-pink-500 px-3.5 py-2 text-xs font-semibold text-white hover:bg-pink-600 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{lang === 'ka' ? 'ქეისის დამატება' : 'Add Case Study'}</span>
                </button>
              </div>

              <div className="mt-4 space-y-5">
                {profile.caseStudies.map((cs, idx) => (
                  <div
                    key={cs.id}
                    className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-mono text-xs font-bold text-pink-600 tabular-nums">
                        #{idx + 1}
                      </span>
                      {profile.caseStudies.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeCaseStudy(cs.id)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-red-600 hover:underline cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>{lang === 'ka' ? 'წაშლა' : 'Remove'}</span>
                        </button>
                      )}
                    </div>

                    <input
                      type="text"
                      value={cs.title}
                      onChange={(e) => updateCaseStudy(cs.id, { title: e.target.value })}
                      placeholder={
                        lang === 'ka'
                          ? 'პროექტის ან კამპანიის სახელწოდება'
                          : 'Project / Deliverable Title'
                      }
                      className="min-h-[40px] w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium focus:border-pink-400 focus:outline-none"
                    />

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <textarea
                        rows={2}
                        value={cs.problem}
                        onChange={(e) => updateCaseStudy(cs.id, { problem: e.target.value })}
                        placeholder={
                          lang === 'ka'
                            ? 'პრობლემა: რა გამოწვევა გადაჭერი?'
                            : 'Problem: What challenge needed solving?'
                        }
                        className="w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs focus:border-pink-400 focus:outline-none"
                      />
                      <textarea
                        rows={2}
                        value={cs.roleAndApproach}
                        onChange={(e) =>
                          updateCaseStudy(cs.id, { roleAndApproach: e.target.value })
                        }
                        placeholder={
                          lang === 'ka'
                            ? 'შენი როლი და მიდგომა (როგორ მიხვედი შედეგამდე)'
                            : 'Your role & process (how you reached the result)'
                        }
                        className="w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs focus:border-pink-400 focus:outline-none"
                      />
                      <input
                        type="text"
                        value={cs.toolsUsed}
                        onChange={(e) => updateCaseStudy(cs.id, { toolsUsed: e.target.value })}
                        placeholder={
                          lang === 'ka'
                            ? 'ხელსაწყოები (მაგ. Figma, Python, React)'
                            : 'Tools used (e.g. Figma, Python, React)'
                        }
                        className="min-h-[40px] w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs focus:border-pink-400 focus:outline-none"
                      />
                      <input
                        type="text"
                        value={cs.measurableOutcome}
                        onChange={(e) =>
                          updateCaseStudy(cs.id, { measurableOutcome: e.target.value })
                        }
                        placeholder={
                          lang === 'ka'
                            ? 'გაზომვადი შედეგი (მაგ. +40% ჩართულობა, 1-ლი ადგილი)'
                            : 'Measurable outcome (e.g. +40% engagement, 1st place)'
                        }
                        className="min-h-[40px] w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs focus:border-pink-400 focus:outline-none"
                      />
                    </div>

                    {archivePhotos.length > 0 && (
                      <div>
                        <select
                          value={cs.linkedArchiveId || ''}
                          onChange={(e) =>
                            updateCaseStudy(cs.id, { linkedArchiveId: e.target.value })
                          }
                          className="min-h-[38px] w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700 focus:border-sky-400 focus:outline-none"
                        >
                          <option value="">
                            {lang === 'ka'
                              ? 'მიაბი სერტიფიკატი/ფოტო არქივიდან (არასავალდებულო)'
                              : 'Link evidence photo from Archive (optional)'}
                          </option>
                          {archivePhotos.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.title} ({p.dateEarned})
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>

            {/* Section 4 & 5: Skills, Proof & Contact */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
              <h2 className="text-base font-bold text-slate-900">
                {lang === 'ka'
                  ? '03. უნარები, მტკიცებულებები და კონტაქტი'
                  : '03. Skills, Proof & Contact Info'}
              </h2>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    {lang === 'ka' ? 'მთავარი უნარები და მეთოდები' : 'Key Hard Skills & Methods'}
                  </label>
                  <input
                    type="text"
                    value={profile.skills}
                    onChange={(e) => updateField('skills', e.target.value)}
                    placeholder={
                      lang === 'ka'
                        ? 'მაგ. UX Research, Frontend Dev, საჯარო გამოსვლა'
                        : 'e.g. UX Research, Data Analysis, Public Speaking'
                    }
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-sky-400 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    {lang === 'ka' ? 'პროგრამები და ხელსაწყოები' : 'Software & Tools'}
                  </label>
                  <input
                    type="text"
                    value={profile.tools}
                    onChange={(e) => updateField('tools', e.target.value)}
                    placeholder="Figma, TypeScript, React, Excel, Notion"
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-sky-400 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  {lang === 'ka'
                    ? 'სანდოობა და მიღწევები (ჯილდოები, რეკომენდაციები, სერტიფიკატები)'
                    : 'Proof & Credibility (Awards, Certifications, Testimonials)'}
                </label>
                <textarea
                  rows={2}
                  value={profile.awardsAndProof}
                  onChange={(e) => updateField('awardsAndProof', e.target.value)}
                  placeholder={
                    lang === 'ka'
                      ? `არქივში უკვე ატვირთულია ${archivePhotos.length} სერტიფიკატი/ფოტო. დაამატე დამატებითი ჯილდოები ან რეკომენდაციები...`
                      : `${archivePhotos.length} archive certificates are linked automatically. Add awards or testimonials...`
                  }
                  className="mt-1 w-full rounded-xl border border-slate-200 p-3 text-sm focus:border-sky-400 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <input
                  type="email"
                  value={profile.email}
                  onChange={(e) => updateField('email', e.target.value)}
                  placeholder="Email"
                  className="min-h-[42px] w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-sky-400 focus:outline-none"
                />
                <input
                  type="url"
                  value={profile.linkedinUrl}
                  onChange={(e) => updateField('linkedinUrl', e.target.value)}
                  placeholder="LinkedIn URL"
                  className="min-h-[42px] w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-sky-400 focus:outline-none"
                />
                <input
                  type="text"
                  value={profile.githubOrLinks}
                  onChange={(e) => updateField('githubOrLinks', e.target.value)}
                  placeholder="GitHub / Portfolio Link"
                  className="min-h-[42px] w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-sky-400 focus:outline-none"
                />
              </div>
            </section>

            <button
              type="button"
              onClick={handleGeneratePortfolio}
              disabled={isLoading}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-sky-500 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-sky-600 disabled:opacity-60 cursor-pointer"
            >
              <Sparkles className="h-4 w-4" />
              <span>
                {isLoading
                  ? lang === 'ka'
                    ? 'AI ქმნის პორტფოლიოს და CV-ის...'
                    : 'AI is writing your Portfolio & CV...'
                  : lang === 'ka'
                    ? 'შექმენი პროფესიული პორტფოლიო და CV AI-ით'
                    : 'Generate Professional Portfolio & CV with AI'}
              </span>
            </button>
          </div>

          {/* Right Live AI Output & Preview */}
          <div className="lg:col-span-5">
            <div className="print-full sticky top-20 rounded-2xl border border-slate-200 bg-white p-5">
              <div className="no-print flex items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <h3 className="text-sm font-bold text-slate-900">
                  {lang === 'ka' ? 'პორტფოლიო & CV დოკუმენტი' : 'Generated Portfolio & CV'}
                </h3>
                {generatedOutput && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleCopy(generatedOutput)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      <span>{copied ? (lang === 'ka' ? 'დაკოპირდა' : 'Copied') : 'Copy'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="inline-flex items-center gap-1 rounded-lg bg-pink-500 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-pink-600 cursor-pointer"
                    >
                      <Printer className="h-3.5 w-3.5" />
                      <span>PDF</span>
                    </button>
                  </div>
                )}
              </div>

              {generatedOutput ? (
                <div className="mt-4 max-h-[70vh] overflow-y-auto whitespace-pre-wrap text-sm leading-relaxed text-slate-800 print:max-h-none">
                  {generatedOutput}
                </div>
              ) : (
                <div className="mt-6 rounded-xl border border-dashed border-sky-200 bg-sky-50/35 p-6 text-center text-xs leading-relaxed text-slate-600">
                  <p className="font-semibold text-slate-800">
                    {lang === 'ka'
                      ? 'შეავსე მარცხენა ველები და დააჭირე გენერაციას'
                      : 'Fill out the core sections on the left and click Generate'}
                  </p>
                  <p className="mt-2">
                    {lang === 'ka'
                      ? `AI ავტომატურად ჩართავს შენს არქივში ატვირთულ ${archivePhotos.length} სერტიფიკატს და ჩამოაყალიბებს სტრუქტურირებულ პორტფოლიოსა და CV-ის.`
                      : `AI automatically integrates your ${archivePhotos.length} uploaded archive certificates into a polished Portfolio & CV.`}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: 30-POINT PORTFOLIO AUDIT */}
      {activeTab === 'audit' && (
        <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            <div className="rounded-2xl border border-pink-200 bg-pink-50/40 p-4 text-xs leading-relaxed text-slate-700">
              {lang === 'ka'
                ? 'შეაფასე შენი პორტფოლიო და პროექტები ქვემოთ მოცემული 30 კითხვის მიხედვით — შემდეგ დააჭირე „AI აუდიტის ჩატარებას“ დეტალური რეკომენდაციების მისაღებად.'
                : 'Rate your portfolio and projects across the 30 capability & quality questions below, then run the AI Audit for tailored recommendations.'}
            </div>

            <div className="space-y-3">
              {PORTFOLIO_30_QUESTIONS.map((q) => {
                const current = auditAnswers[q.id];
                return (
                  <div
                    key={q.id}
                    className="rounded-2xl border border-slate-200 bg-white p-4"
                  >
                    <p className="text-[11px] font-semibold text-sky-600">
                      {lang === 'ka' ? q.groupKa : q.groupEn}
                    </p>
                    <p className="mt-1 text-sm font-medium text-slate-900">
                      {lang === 'ka' ? q.questionKa : q.questionEn}
                    </p>

                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      {(
                        [
                          { id: 'strong', ka: 'ძლიერია', en: 'Strong' },
                          { id: 'developing', ka: 'გასაუმჯობესებელია', en: 'Developing' },
                          { id: 'missing', ka: 'აკლია', en: 'Missing' },
                        ] as const
                      ).map((opt) => {
                        const active = current?.rating === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setAuditRating(q.id, opt.id)}
                            className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                              active
                                ? opt.id === 'strong'
                                  ? 'bg-sky-500 text-white'
                                  : opt.id === 'developing'
                                    ? 'bg-pink-500 text-white'
                                    : 'bg-slate-900 text-white'
                                : 'border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                            }`}
                          >
                            {lang === 'ka' ? opt.ka : opt.en}
                          </button>
                        );
                      })}
                    </div>

                    <input
                      type="text"
                      value={current?.note || ''}
                      onChange={(e) => setAuditNote(q.id, e.target.value)}
                      placeholder={
                        lang === 'ka' ? 'მოკლე კომენტარი (არასავალდებულო)...' : 'Optional note...'
                      }
                      className="mt-2.5 min-h-[36px] w-full rounded-xl border border-slate-200 px-3 py-1.5 text-xs focus:border-sky-400 focus:outline-none"
                    />
                  </div>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="sticky top-20 rounded-2xl border border-slate-200 bg-white p-5">
              <h3 className="text-base font-bold text-slate-900">
                {lang === 'ka' ? 'AI 30-პუნქტიანი შეფასება' : 'AI 30-Point Readiness Review'}
              </h3>
              <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
                {Object.keys(auditAnswers).length} / 30{' '}
                {lang === 'ka' ? 'კითხვა მონიშნულია' : 'questions rated'}
              </p>

              <button
                type="button"
                onClick={handleRunAudit}
                disabled={isLoading}
                className="mt-4 inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-pink-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-pink-600 disabled:opacity-60 cursor-pointer"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>
                  {isLoading
                    ? lang === 'ka'
                      ? 'მიმდინარეობს ანალიზი...'
                      : 'Analyzing...'
                    : lang === 'ka'
                      ? 'AI აუდიტის ჩატარება'
                      : 'Run AI Portfolio Audit'}
                </span>
              </button>

              {auditOutput && (
                <div className="mt-5 max-h-[60vh] overflow-y-auto whitespace-pre-wrap border-t border-slate-100 pt-4 text-sm leading-relaxed text-slate-800">
                  {auditOutput}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: INTERACTIVE AI CHAT */}
      {activeTab === 'chat' && (
        <div className="mt-6 rounded-2xl border border-slate-200 bg-white overflow-hidden">
          <div className="border-b border-slate-100 bg-sky-50/40 px-5 py-3 flex flex-wrap gap-2">
            {(lang === 'ka'
              ? [
                  'დამეხმარე მინი ქეისის დაწერაში გაზომვადი შედეგით',
                  'შემიმოწმე CV და მითხარი რა აკლია',
                  'როგორ გამოვაჩინო ჩემი არქივის სერტიფიკატები?',
                ]
              : [
                  'Help me write a mini case study with measurable outcomes',
                  'Review my CV draft and highlight gaps',
                  'How should I showcase my archive certificates?',
                ]
            ).map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => handleSendChat(prompt)}
                className="rounded-lg border border-sky-200 bg-white px-3 py-1.5 text-xs font-medium text-sky-700 hover:bg-sky-50 cursor-pointer"
              >
                {prompt}
              </button>
            ))}
          </div>

          <div className="h-[54vh] min-h-[320px] max-h-[500px] overflow-y-auto p-4 sm:p-5 space-y-4">
            {chatHistory.map((m) => (
              <div
                key={m.id}
                className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[90%] sm:max-w-[82%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                    m.role === 'user'
                      ? 'bg-sky-500 text-white'
                      : 'border border-pink-100 bg-pink-50/40 text-slate-800'
                  }`}
                >
                  {m.content}
                </div>
              </div>
            ))}
            {isLoading && (
              <div className="text-xs font-medium text-slate-400">
                {lang === 'ka' ? 'AI წერს პასუხს...' : 'AI is thinking...'}
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendChat();
            }}
            className="flex items-center gap-2 border-t border-slate-100 p-3 sm:p-4"
          >
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder={
                lang === 'ka'
                  ? 'დაუსვი კითხვა AI პორტფოლიოსა და CV-ის ასისტენტს...'
                  : 'Ask the AI Portfolio & CV Assistant...'
              }
              className="min-h-[46px] min-w-0 flex-1 rounded-xl border border-slate-200 px-3.5 sm:px-4 py-2 text-sm focus:border-sky-400 focus:outline-none"
            />
            <button
              type="submit"
              disabled={isLoading || !chatInput.trim()}
              className="inline-flex min-h-[46px] items-center gap-1.5 rounded-xl bg-pink-500 px-4 sm:px-5 py-2.5 text-sm font-semibold text-white hover:bg-pink-600 disabled:opacity-50 shrink-0 cursor-pointer"
            >
              <Send className="h-4 w-4" />
              <span className="hidden sm:inline">{lang === 'ka' ? 'გაგზავნა' : 'Send'}</span>
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
