import { Bookmark, ArrowRight } from 'lucide-react';
import { TEXTS } from '../i18n.ts';
import type { Lang, Opportunity } from '../types.ts';
import { OpportunityCard } from './OpportunityCard.tsx';

interface SavedPageProps {
  lang: Lang;
  opportunities: Opportunity[];
  savedIds: string[];
  onToggleSave: (id: string) => void;
  onGoDiscover: () => void;
}

export function SavedPage({
  lang,
  opportunities,
  savedIds,
  onToggleSave,
  onGoDiscover,
}: SavedPageProps) {
  const t = TEXTS[lang];

  const savedOpportunities = opportunities.filter((opp) => savedIds.includes(opp.id));

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            {t.savedPageTitle}
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-600">{t.savedPageDesc}</p>
        </div>
        <div className="font-mono text-sm font-semibold text-pink-600 tabular-nums">
          {savedOpportunities.length} {lang === 'ka' ? 'შენახული პოსტი' : 'saved'}
        </div>
      </div>

      {savedOpportunities.length > 0 ? (
        <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {savedOpportunities.map((opp) => (
            <OpportunityCard
              key={opp.id}
              opportunity={opp}
              lang={lang}
              isSaved
              onToggleSave={onToggleSave}
            />
          ))}
        </div>
      ) : (
        <div className="mt-10 flex flex-col items-center justify-center rounded-3xl border border-pink-200 bg-pink-50/35 px-6 py-16 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-pink-100 text-pink-600">
            <Bookmark className="h-7 w-7" />
          </div>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-slate-700">
            {t.savedEmpty}
          </p>
          <button
            type="button"
            onClick={onGoDiscover}
            className="mt-6 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-sky-500 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-sky-600 cursor-pointer"
          >
            <span>{t.navDiscover}</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
