import { useState } from 'react';
import { CheckCircle2, Sparkles } from 'lucide-react';
import { TEXTS } from '../i18n.ts';
import type { Lang } from '../types.ts';

export function PlansPage({ lang }: { lang: Lang }) {
  const t = TEXTS[lang];
  const [requestedWaitlist, setRequestedWaitlist] = useState(false);

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <div className="border-b border-slate-200 pb-6">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          {t.plansTitle}
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-600">{t.plansSubtitle}</p>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2">
        {/* Free Active Plan */}
        <div className="flex flex-col justify-between rounded-3xl border border-sky-200 bg-white p-7">
          <div>
            <p className="text-xs font-semibold text-sky-600">{t.freePlanAudience}</p>
            <h2 className="mt-1 text-2xl font-bold text-slate-900">{t.freePlanName}</h2>
            <p className="mt-3 font-mono text-3xl font-bold text-slate-900 tabular-nums">
              {t.freePlanPrice}
            </p>
            <ul className="mt-6 space-y-3 text-sm text-slate-700">
              {(lang === 'ka'
                ? [
                    'AI ძიება და ყველა კატეგორიის ფილტრი მარცხენა პანელში',
                    'Instagram-ის სტილის ცოცხალი ლენტი და სწრაფი შენახვა',
                    'ვადაგასული კონკურსების ავტომატური წაშლა AI-ით',
                    'სერტიფიკატების და მტკიცებულებების არქივი (50 ფოტომდე)',
                    'AI პორტფოლიოსა და CV-ის ასისტენტი (6 სექცია + 30-კითხვიანი აუდიტი)',
                  ]
                : [
                    'AI Search & full left-sidebar category filters',
                    'Instagram-style live opportunity feed & Saved Posts page',
                    'Automatic AI pruning of expired deadlines',
                    'Certificates & Evidence Archive (up to 50 photos)',
                    'AI Portfolio & CV Studio (6 Core Sections + 30-Point Audit)',
                  ]
              ).map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-sky-500" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-8 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-center text-xs font-semibold text-sky-800">
            {lang === 'ka' ? 'მიმდინარე აქტიური ვერსია' : 'Current Active Plan'}
          </div>
        </div>

        {/* Premium Plan */}
        <div className="flex flex-col justify-between rounded-3xl border border-pink-200 bg-pink-50/25 p-7">
          <div>
            <p className="text-xs font-semibold text-pink-600">{t.premiumPlanAudience}</p>
            <h2 className="mt-1 text-2xl font-bold text-slate-900">{t.premiumPlanName}</h2>
            <p className="mt-3 font-mono text-3xl font-bold text-slate-900 tabular-nums">
              {t.premiumPlanPrice}
            </p>
            <ul className="mt-6 space-y-3 text-sm text-slate-700">
              {(lang === 'ka'
                ? [
                    'ყველაფერი უფასო ვერსიიდან',
                    'არქივში 500+ ფოტოსა და PDF დოკუმენტის შენახვა',
                    'პერსონალური შეტყობინება ვადის გასვლამდე 48 საათით ადრე',
                    'თითოეულ გაცვლით პროგრამაზე მორგებული AI სამოტივაციო წერილი',
                    '1-on-1 მენტორის პორტფოლიოს განხილვა და უნივერსიტეტის კონსულტაცია',
                  ]
                : [
                    'Everything included in Free Version',
                    'Expanded Archive for 500+ photos & PDF certificates',
                    '48-hour smart alerts before saved deadlines expire',
                    'Opportunity-specific AI motivation letter & CV tailoring',
                    '1-on-1 mentor portfolio review & university application prep',
                  ]
              ).map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-pink-500" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <button
            type="button"
            onClick={() => setRequestedWaitlist(true)}
            className="mt-8 inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-pink-500 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-pink-600 cursor-pointer"
          >
            <Sparkles className="h-4 w-4" />
            <span>
              {requestedWaitlist
                ? lang === 'ka'
                  ? 'მოთხოვნა მიღებულია — დაგიკავშირდებით'
                  : 'Request recorded — we will reach out'
                : lang === 'ka'
                  ? 'პრემიუმზე გადასვლის მოთხოვნა'
                  : 'Request Premium Upgrade'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
