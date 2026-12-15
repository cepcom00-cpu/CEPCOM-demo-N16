import { useState } from 'react';
import { Bookmark, Calendar, ExternalLink, MapPin } from 'lucide-react';
import { CATEGORY_LIST, TEXTS } from '../i18n.ts';
import type { Lang, Opportunity } from '../types.ts';

interface OpportunityCardProps {
  opportunity: Opportunity;
  lang: Lang;
  isSaved: boolean;
  onToggleSave: (id: string) => void;
}

function getDaysRemaining(deadlineISO: string): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(`${deadlineISO}T00:00:00`);
  return Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export function OpportunityCard({
  opportunity,
  lang,
  isSaved,
  onToggleSave,
}: OpportunityCardProps) {
  const [imgError, setImgError] = useState(false);
  const t = TEXTS[lang];

  const catMeta = CATEGORY_LIST.find((c) => c.id === opportunity.category);
  const categoryLabel = catMeta
    ? lang === 'ka'
      ? catMeta.labelKa
      : catMeta.labelEn
    : opportunity.category;
  const accent = catMeta?.accent || 'blue';

  const daysLeft = getDaysRemaining(opportunity.deadline);
  const isUrgent = daysLeft <= 7;

  const title = lang === 'ka' ? opportunity.titleKa : opportunity.titleEn;
  const description = lang === 'ka' ? opportunity.descriptionKa : opportunity.descriptionEn;
  const initials = opportunity.organizer
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('');

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md hover:shadow-slate-900/5">
      {/* Instagram-style Post Header */}
      <div className="flex items-center justify-between gap-3 px-4 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <div
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
              accent === 'pink'
                ? 'bg-pink-100 text-pink-700'
                : 'bg-sky-100 text-sky-700'
            }`}
          >
            {initials || 'OP'}
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-900">
              {opportunity.organizer}
            </p>
            <p className="truncate text-xs text-slate-500">
              <span>{opportunity.organizerHandle}</span>
              <span aria-hidden="true"> · </span>
              <span>{opportunity.sourcePlatform}</span>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onToggleSave(opportunity.id)}
          aria-label={isSaved ? t.savedPost : t.savePost}
          className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            isSaved
              ? 'bg-pink-50 text-pink-600 border border-pink-200'
              : 'bg-slate-50 text-slate-600 border border-slate-200 hover:bg-slate-100'
          }`}
        >
          <Bookmark className={`h-3.5 w-3.5 ${isSaved ? 'fill-pink-500 text-pink-500' : ''}`} />
          <span>{isSaved ? t.savedPost : t.savePost}</span>
        </button>
      </div>

      {/* Post Visual Media */}
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100">
        {!imgError ? (
          <img
            src={opportunity.imageUrl}
            alt={title}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
          />
        ) : (
          <div
            className={`flex h-full w-full flex-col items-center justify-center p-6 text-center ${
              accent === 'pink' ? 'bg-pink-50 text-pink-700' : 'bg-sky-50 text-sky-700'
            }`}
          >
            <span className="text-sm font-semibold">{categoryLabel}</span>
            <span className="mt-1 text-xs opacity-80">{opportunity.organizer}</span>
          </div>
        )}
      </div>

      {/* Post Content */}
      <div className="flex flex-1 flex-col justify-between p-4">
        <div>
          {/* Unboxed Metadata Line (Zero-pill discipline) */}
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
            <span className={accent === 'pink' ? 'font-semibold text-pink-600' : 'font-semibold text-sky-600'}>
              {categoryLabel}
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3 w-3" />
              {opportunity.location}
            </span>
            <span aria-hidden="true">·</span>
            <span
              className={`inline-flex items-center gap-1 font-mono tabular-nums ${
                isUrgent ? 'font-semibold text-pink-600' : 'text-slate-600'
              }`}
            >
              <Calendar className="h-3 w-3" />
              {t.deadlineLabel}: {opportunity.deadline}
              {daysLeft >= 0 && (
                <span>
                  {' '}
                  ({daysLeft === 0 ? t.expiresToday : `${daysLeft} ${t.daysLeft}`})
                </span>
              )}
            </span>
          </div>

          <h3 className="mt-2.5 text-base font-bold leading-snug text-slate-900">
            {title}
          </h3>

          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            {description}
          </p>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
          <div className="min-w-0 flex-1 truncate text-xs text-slate-400">
            {opportunity.tags.join(' · ')}
          </div>

          <a
            href={opportunity.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={`inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors whitespace-nowrap shrink-0 ${
              accent === 'pink'
                ? 'bg-pink-500 hover:bg-pink-600'
                : 'bg-sky-500 hover:bg-sky-600'
            }`}
          >
            <span>{t.visitSite}</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>
    </article>
  );
}
