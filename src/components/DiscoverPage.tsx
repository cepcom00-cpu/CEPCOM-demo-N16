import { useMemo, useState } from 'react';
import {
  Filter,
  Link2,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { CATEGORY_LIST, TEXTS } from '../i18n.ts';
import type {
  AiKnowledgeEntry,
  Lang,
  Opportunity,
  OpportunityCategory,
  SourcePlatform,
} from '../types.ts';
import { OpportunityCard } from './OpportunityCard.tsx';

interface DiscoverPageProps {
  lang: Lang;
  opportunities: Opportunity[];
  savedIds: string[];
  prunedCount: number;
  aiKnowledge?: AiKnowledgeEntry[];
  onToggleSave: (id: string) => void;
  onUpdateOpportunities: (items: Opportunity[], prunedCount?: number) => void;
}

const SOURCE_OPTIONS: Array<SourcePlatform> = [
  'Instagram',
  'Facebook',
  'LinkedIn',
  'University Portal',
  'Official Website',
];

function getDaysRemaining(deadlineISO: string): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(`${deadlineISO}T00:00:00`);
  return Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export function DiscoverPage({
  lang,
  opportunities,
  savedIds,
  prunedCount,
  aiKnowledge = [],
  onToggleSave,
  onUpdateOpportunities,
}: DiscoverPageProps) {
  const t = TEXTS[lang];

  const [selectedCategory, setSelectedCategory] = useState<'all' | OpportunityCategory>('all');
  const [selectedSource, setSelectedSource] = useState<'all' | SourcePlatform>('all');
  const [deadlineScope, setDeadlineScope] = useState<'all' | 'week'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [aiSearchResults, setAiSearchResults] = useState<Opportunity[] | null>(null);
  const [searchSources, setSearchSources] = useState<Array<{ url: string; title?: string }>>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isRenewing, setIsRenewing] = useState(false);
  const [showUrlIngest, setShowUrlIngest] = useState(false);
  const [ingestUrl, setIngestUrl] = useState('');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const categoryCounts = useMemo(() => {
    const map: Record<string, number> = { all: opportunities.length };
    for (const opp of opportunities) {
      map[opp.category] = (map[opp.category] || 0) + 1;
    }
    return map;
  }, [opportunities]);

  const filteredOpportunities = useMemo(() => {
    const base = aiSearchResults ?? opportunities;
    const tokens =
      aiSearchResults === null
        ? searchQuery
            .trim()
            .toLowerCase()
            .split(/\s+/)
            .filter((tok) => tok.length >= 1)
        : [];

    return base.filter((opp) => {
      if (selectedCategory !== 'all' && opp.category !== selectedCategory) return false;
      if (selectedSource !== 'all' && opp.sourcePlatform !== selectedSource) return false;
      if (deadlineScope === 'week' && getDaysRemaining(opp.deadline) > 7) return false;

      if (tokens.length > 0) {
        const catMeta = CATEGORY_LIST.find((c) => c.id === opp.category);
        const catText = catMeta ? `${catMeta.labelKa} ${catMeta.labelEn}` : opp.category;
        const hay =
          `${opp.titleKa} ${opp.titleEn} ${opp.descriptionKa} ${opp.descriptionEn} ${opp.organizer} ${opp.organizerHandle} ${opp.location} ${opp.sourcePlatform} ${opp.tags.join(' ')} ${catText}`.toLowerCase();
        return tokens.some((tok) => hay.includes(tok));
      }

      return true;
    });
  }, [
    aiSearchResults,
    opportunities,
    searchQuery,
    selectedCategory,
    selectedSource,
    deadlineScope,
  ]);

  const hasActiveFilter =
    selectedCategory !== 'all' ||
    selectedSource !== 'all' ||
    deadlineScope !== 'all' ||
    searchQuery.trim().length > 0 ||
    aiSearchResults !== null;

  const handleSearchInputChange = (val: string) => {
    setSearchQuery(val);
    setAiSearchResults(null);
    setSearchSources([]);
    setStatusMessage(null);
    setErrorMessage(null);
  };

  const handleAiSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) {
      setAiSearchResults(null);
      setSearchSources([]);
      return;
    }

    setIsSearching(true);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const res = await fetch('/api/opportunities/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: q,
          category: selectedCategory,
          lang,
          aiKnowledge,
        }),
      });
      const ct = res.headers.get('content-type') || '';
      if (!ct.includes('application/json')) {
        setAiSearchResults(null);
        setSearchSources([]);
        setStatusMessage(
          lang === 'ka'
            ? 'ლოკალური ძიება აქტიურია. AI-ით ახალი ვებსაიტების მოსაძებნად გაუშვით Node სერვერი GEMINI_API_KEY-ით.'
            : 'Local catalog search is active. Run the Node server with GEMINI_API_KEY for live AI discovery.'
        );
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'AI search failed.');
      }
      setAiSearchResults(data.results || []);
      setSearchSources(data.sources || []);
      if (Array.isArray(data.opportunities)) {
        onUpdateOpportunities(data.opportunities, data.prunedCount);
      }
      if (data.aiWarning) {
        setErrorMessage(
          lang === 'ka'
            ? `ნაჩვენებია არსებული შედეგები. AI გარე ძიება დროებით შეზღუდულია: ${data.aiWarning}`
            : `Showing catalog matches. AI discovery warning: ${data.aiWarning}`
        );
      } else {
        setStatusMessage(
          lang === 'ka'
            ? `AI ძიებამ იპოვა ${(data.results || []).length} აქტიური შესაძლებლობა.`
            : `AI search found ${(data.results || []).length} active opportunities.`
        );
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Search error');
    } finally {
      setIsSearching(false);
    }
  };

  const handleAiRenew = async (urlToParse?: string) => {
    setIsRenewing(true);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const res = await fetch('/api/opportunities/renew', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          urlToParse
            ? { sourceUrl: urlToParse, aiKnowledge }
            : { aiKnowledge }
        ),
      });
      const ct = res.headers.get('content-type') || '';
      if (!ct.includes('application/json')) {
        onUpdateOpportunities(opportunities, prunedCount);
        setStatusMessage(
          lang === 'ka'
            ? 'ვადაგასული პოსტები შემოწმდა ლოკალურად. AI-ით ახალი ბმულების დასამატებლად გაუშვით Node სერვერი GEMINI_API_KEY-ით.'
            : 'Local deadlines checked. Run the Node server with GEMINI_API_KEY to fetch new AI opportunities.'
        );
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'AI renewal failed.');
      }
      if (Array.isArray(data.opportunities)) {
        onUpdateOpportunities(data.opportunities, data.prunedCount);
      }
      const addedLen = Array.isArray(data.added) ? data.added.length : 0;
      setStatusMessage(
        urlToParse
          ? addedLen > 0
            ? lang === 'ka'
              ? 'ბმულიდან შესაძლებლობა დაემატა ლენტში.'
              : 'Opportunity extracted and added to the feed.'
            : lang === 'ka'
              ? 'ბმულზე აქტიური ვადა ვერ მოიძებნა (ან ვადაგასულია).'
              : 'No active non-expired opportunity found at that link.'
          : lang === 'ka'
            ? `ლენტი განახლდა: დაემატა ${addedLen} ახალი აქტიური შესაძლებლობა.`
            : `Feed renewed: ${addedLen} new active opportunities added.`
      );
      if (urlToParse) {
        setIngestUrl('');
        setShowUrlIngest(false);
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Renewal error');
    } finally {
      setIsRenewing(false);
    }
  };

  const clearFilters = () => {
    setSelectedCategory('all');
    setSelectedSource('all');
    setDeadlineScope('all');
    setSearchQuery('');
    setAiSearchResults(null);
    setSearchSources([]);
    setStatusMessage(null);
  };

  const renderSidebarContent = () => (
    <div className="space-y-6">
      {/* Categories */}
      <div>
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-bold tracking-wide text-slate-500">
            {t.filtersTitle}
          </h2>
          {hasActiveFilter && (
            <button
              type="button"
              onClick={clearFilters}
              className="text-xs font-semibold text-pink-600 hover:underline cursor-pointer"
            >
              {lang === 'ka' ? 'გასუფთავება' : 'Reset'}
            </button>
          )}
        </div>

        <div className="mt-3 flex flex-col gap-1">
          <button
            type="button"
            onClick={() => {
              setSelectedCategory('all');
              setMobileFiltersOpen(false);
            }}
            className={`flex min-h-[40px] w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm font-medium transition-colors cursor-pointer ${
              selectedCategory === 'all'
                ? 'bg-sky-500 text-white'
                : 'text-slate-700 hover:bg-sky-50 hover:text-sky-700'
            }`}
          >
            <span className="truncate">{t.allCategories}</span>
            <span
              className={`font-mono text-xs tabular-nums ${
                selectedCategory === 'all' ? 'text-sky-100' : 'text-slate-400'
              }`}
            >
              {categoryCounts.all || 0}
            </span>
          </button>

          {CATEGORY_LIST.map((cat) => {
            const active = selectedCategory === cat.id;
            const activeClass =
              cat.accent === 'pink'
                ? 'bg-pink-500 text-white'
                : 'bg-sky-500 text-white';
            const idleHoverClass =
              cat.accent === 'pink'
                ? 'text-slate-700 hover:bg-pink-50 hover:text-pink-700'
                : 'text-slate-700 hover:bg-sky-50 hover:text-sky-700';

            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setSelectedCategory(cat.id);
                  setMobileFiltersOpen(false);
                }}
                className={`flex min-h-[40px] w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm font-medium transition-colors cursor-pointer ${
                  active ? activeClass : idleHoverClass
                }`}
              >
                <span className="truncate">{lang === 'ka' ? cat.labelKa : cat.labelEn}</span>
                <span
                  className={`font-mono text-xs tabular-nums ${
                    active ? 'text-white/80' : 'text-slate-400'
                  }`}
                >
                  {categoryCounts[cat.id] || 0}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Deadline Filter */}
      <div className="border-t border-slate-100 pt-5">
        <h3 className="text-xs font-bold tracking-wide text-slate-500">
          {t.deadlineFilterTitle}
        </h3>
        <div className="mt-2.5 flex flex-col gap-1">
          <button
            type="button"
            onClick={() => setDeadlineScope('all')}
            className={`min-h-[38px] rounded-xl px-3 py-2 text-left text-xs font-semibold transition-colors cursor-pointer ${
              deadlineScope === 'all'
                ? 'bg-sky-50 text-sky-700 border border-sky-200'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            {t.deadlineAll}
          </button>
          <button
            type="button"
            onClick={() => setDeadlineScope('week')}
            className={`min-h-[38px] rounded-xl px-3 py-2 text-left text-xs font-semibold transition-colors cursor-pointer ${
              deadlineScope === 'week'
                ? 'bg-pink-50 text-pink-700 border border-pink-200'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            {t.deadlineWeek}
          </button>
        </div>
      </div>

      {/* Source Filter */}
      <div className="border-t border-slate-100 pt-5">
        <h3 className="text-xs font-bold tracking-wide text-slate-500">
          {t.sourceFilterTitle}
        </h3>
        <div className="mt-2.5 flex flex-col gap-1">
          <button
            type="button"
            onClick={() => setSelectedSource('all')}
            className={`min-h-[36px] rounded-xl px-3 py-1.5 text-left text-xs font-semibold transition-colors cursor-pointer ${
              selectedSource === 'all'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            {t.allSources}
          </button>
          {SOURCE_OPTIONS.map((src) => (
            <button
              key={src}
              type="button"
              onClick={() => setSelectedSource(src)}
              className={`min-h-[36px] rounded-xl px-3 py-1.5 text-left text-xs font-medium transition-colors cursor-pointer ${
                selectedSource === src
                  ? 'bg-sky-100 text-sky-800 font-semibold'
                  : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              {src}
            </button>
          ))}
        </div>
      </div>

      {/* AI Auto Cleanup Note */}
      <div className="rounded-2xl border border-pink-100 bg-pink-50/50 p-3.5 text-xs leading-relaxed text-slate-600">
        <div className="flex items-center gap-1.5 font-semibold text-pink-700">
          <Trash2 className="h-3.5 w-3.5 shrink-0" />
          <span>{t.autoCleanupNote}</span>
        </div>
        <p className="mt-1 font-mono text-[11px] text-slate-500 tabular-nums">
          {lang === 'ka'
            ? `ავტო-წაშლილი ვადაგასული: ${prunedCount}`
            : `Auto-removed expired: ${prunedCount}`}
        </p>
      </div>
    </div>
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      {/* Top AI Search Bar + AI Renew Actions */}
      <div className="rounded-2xl border border-sky-200 bg-white p-4 sm:p-5">
        <form onSubmit={handleAiSearch} className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-sky-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => handleSearchInputChange(e.target.value)}
              placeholder={t.searchPlaceholder}
              className="min-h-[46px] w-full rounded-xl border border-slate-200 bg-slate-50/60 py-2.5 pr-10 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-400 focus:bg-white focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setAiSearchResults(null);
                  setSearchSources([]);
                }}
                aria-label="Clear search"
                className="absolute top-1/2 right-3 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center sm:gap-2.5 shrink-0">
            <button
              type="submit"
              disabled={isSearching}
              className="col-span-2 inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-sky-500 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-sky-600 disabled:opacity-60 sm:col-span-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sparkles className="h-4 w-4" />
              <span>{isSearching ? (lang === 'ka' ? 'ეძებს...' : 'Searching...') : t.searchBtn}</span>
            </button>

            <button
              type="button"
              onClick={() => handleAiRenew()}
              disabled={isRenewing}
              className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-pink-200 bg-pink-50 px-4 py-2.5 text-sm font-semibold text-pink-700 transition-colors hover:bg-pink-100 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className={`h-4 w-4 ${isRenewing ? 'animate-spin' : ''}`} />
              <span>{isRenewing ? t.aiRenewing : t.aiRenewBtn}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowUrlIngest((v) => !v)}
              className="inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Link2 className="h-4 w-4 text-sky-500" />
              <span>{t.addUrlBtn}</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileFiltersOpen(true)}
              className="col-span-2 lg:hidden inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border border-pink-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-pink-700 hover:bg-pink-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Filter className="h-4 w-4 text-pink-500" />
              <span>{t.filtersTitle}</span>
            </button>
          </div>
        </form>

        {showUrlIngest && (
          <div className="mt-3 flex flex-col gap-2 border-t border-slate-100 pt-3 sm:flex-row">
            <input
              type="url"
              value={ingestUrl}
              onChange={(e) => setIngestUrl(e.target.value)}
              placeholder={t.addUrlPlaceholder}
              className="min-h-[42px] flex-1 rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-pink-400 focus:outline-none"
            />
            <button
              type="button"
              disabled={isRenewing || !ingestUrl.trim()}
              onClick={() => handleAiRenew(ingestUrl)}
              className="min-h-[42px] rounded-xl bg-pink-500 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-pink-600 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {lang === 'ka' ? 'AI-ით წაკითხვა და დამატება' : 'Extract & Add'}
            </button>
          </div>
        )}

        {(statusMessage || errorMessage) && (
          <div
            className={`mt-3 rounded-xl px-3.5 py-2.5 text-xs font-medium ${
              errorMessage
                ? 'border border-red-200 bg-red-50 text-red-700'
                : 'border border-sky-200 bg-sky-50 text-sky-800'
            }`}
          >
            {errorMessage || statusMessage}
          </div>
        )}

        {searchSources.length > 0 && (
          <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
            <span className="font-semibold text-slate-700">
              {lang === 'ka' ? 'წყაროები:' : 'Grounded sources:'}
            </span>
            {searchSources.slice(0, 4).map((s) => (
              <a
                key={s.url}
                href={s.url}
                target="_blank"
                rel="noopener noreferrer"
                className="truncate max-w-[220px] text-sky-600 hover:underline"
              >
                {s.title || s.url}
              </a>
            ))}
          </div>
        )}
      </div>

      {/* Mobile / Tablet Quick Horizontal Category Bar (Left Sidebar remains primary on lg+) */}
      <div className="no-scrollbar mt-4 flex items-center gap-2 overflow-x-auto pb-1 lg:hidden">
        <button
          type="button"
          onClick={() => setSelectedCategory('all')}
          className={`min-h-[40px] rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            selectedCategory === 'all'
              ? 'bg-sky-500 text-white'
              : 'border border-slate-200 bg-white text-slate-700'
          }`}
        >
          {t.allCategories}
        </button>
        {CATEGORY_LIST.map((cat) => {
          const active = selectedCategory === cat.id;
          return (
            <button
              key={`mob-${cat.id}`}
              type="button"
              onClick={() => setSelectedCategory(cat.id)}
              className={`min-h-[40px] rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? cat.accent === 'pink'
                    ? 'bg-pink-500 text-white'
                    : 'bg-sky-500 text-white'
                  : 'border border-slate-200 bg-white text-slate-700'
              }`}
            >
              {lang === 'ka' ? cat.labelKa : cat.labelEn}
            </button>
          );
        })}
      </div>

      {/* Main Two-Column Layout: LEFT Sidebar Filters + RIGHT Visual Feed */}
      <div className="mt-5 lg:mt-6 flex flex-col gap-8 lg:flex-row lg:items-start">
        {/* Desktop LEFT Sidebar */}
        <aside className="hidden lg:block lg:w-64 lg:shrink-0 lg:sticky lg:top-20">
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            {renderSidebarContent()}
          </div>
        </aside>

        {/* Mobile Left Filter Drawer */}
        {mobileFiltersOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div
              className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
              onClick={() => setMobileFiltersOpen(false)}
            />
            <div className="relative z-10 h-full w-72 overflow-y-auto bg-white p-5 shadow-xl">
              <div className="mb-4 flex items-center justify-between">
                <span className="text-base font-bold text-slate-900">{t.filtersTitle}</span>
                <button
                  type="button"
                  onClick={() => setMobileFiltersOpen(false)}
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              {renderSidebarContent()}
            </div>
          </div>
        )}

        {/* Feed Content */}
        <div className="min-w-0 flex-1 space-y-10">
          {/* Filtered Section (shown when a filter or search is active) */}
          {hasActiveFilter ? (
            <section>
              <div className="mb-4 flex items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl font-bold tracking-tight text-slate-900">
                    {t.filteredResultsTitle}
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500 font-mono tabular-nums">
                    {filteredOpportunities.length}{' '}
                    {lang === 'ka' ? 'აქტიური შედეგი' : 'active results'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={clearFilters}
                  className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  {lang === 'ka' ? 'ფილტრის მოხსნა' : 'Clear filter'}
                </button>
              </div>

              {filteredOpportunities.length > 0 ? (
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                  {filteredOpportunities.map((opp) => (
                    <OpportunityCard
                      key={`filtered-${opp.id}`}
                      opportunity={opp}
                      lang={lang}
                      isSaved={savedIds.includes(opp.id)}
                      onToggleSave={onToggleSave}
                    />
                  ))}
                </div>
              ) : (
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-8 text-center text-sm text-slate-600">
                  {t.noResults}
                </div>
              )}
            </section>
          ) : null}

          {/* Always-visible Unfiltered Instagram-style Feed Below */}
          <section className={hasActiveFilter ? 'border-t border-slate-200 pt-8' : ''}>
            <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold tracking-tight text-slate-900">
                  {t.unfilteredSectionTitle}
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  {t.unfilteredSectionDesc}
                </p>
              </div>
              <span className="font-mono text-xs font-medium text-sky-600 tabular-nums">
                {opportunities.length} {lang === 'ka' ? 'აქტიური პოსტი' : 'active posts'}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              {opportunities.map((opp) => (
                <OpportunityCard
                  key={opp.id}
                  opportunity={opp}
                  lang={lang}
                  isSaved={savedIds.includes(opp.id)}
                  onToggleSave={onToggleSave}
                />
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
