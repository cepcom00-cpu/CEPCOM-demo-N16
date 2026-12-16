import { useState } from 'react';
import type { User } from 'firebase/auth';
import { CheckCircle2, Crown, ShieldCheck, Sparkles } from 'lucide-react';
import { TEXTS } from '../i18n.ts';
import type { Lang, PremiumConfig, UserProfileDoc } from '../types.ts';
import { DEFAULT_PREMIUM_CONFIG } from '../utils/cepcomFirestore.ts';

interface PlansPageProps {
  lang: Lang;
  premiumConfig?: PremiumConfig;
  userProfile?: UserProfileDoc | null;
  isEffectivePremium?: boolean;
  firebaseUser?: User | null;
  onSignInGoogle?: () => Promise<void>;
  onRequestPremium?: () => Promise<void>;
}

export function PlansPage({
  lang,
  premiumConfig = DEFAULT_PREMIUM_CONFIG,
  userProfile = null,
  isEffectivePremium = false,
  firebaseUser = null,
  onSignInGoogle,
  onRequestPremium,
}: PlansPageProps) {
  const t = TEXTS[lang];
  const [requesting, setRequesting] = useState(false);
  const [localRequested, setLocalRequested] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const promoBanner = lang === 'ka' ? premiumConfig.promoBannerKa : premiumConfig.promoBannerEn;
  const premiumPrice = lang === 'ka' ? premiumConfig.premiumPriceKa : premiumConfig.premiumPriceEn;
  const hasRequested = localRequested || Boolean(userProfile?.premiumRequested);

  const freeFeatures =
    lang === 'ka'
      ? [
          'AI ძიება და ყველა კატეგორიის ფილტრი მარცხენა პანელში',
          'Instagram-ის სტილის ცოცხალი ლენტი და სწრაფი შენახვა',
          'ვადაგასული კონკურსების ავტომატური წაშლა AI-ით',
          `სერტიფიკატების და მტკიცებულებების არქივი (${premiumConfig.freeArchiveLimit} ფოტომდე)`,
          'AI პორტფოლიოსა და CV-ის ასისტენტი (6 სექცია + 30-კითხვიანი აუდიტი)',
        ]
      : [
          'AI Search & full left-sidebar category filters',
          'Instagram-style live opportunity feed & Saved Posts page',
          'Automatic AI pruning of expired deadlines',
          `Certificates & Evidence Archive (up to ${premiumConfig.freeArchiveLimit} photos)`,
          'AI Portfolio & CV Studio (6 Core Sections + 30-Point Audit)',
        ];

  const premiumFeatures: string[] = [
    lang === 'ka' ? 'ყველაფერი უფასო ვერსიიდან' : 'Everything included in Free Version',
  ];
  if (premiumConfig.enableExpandedArchive) {
    premiumFeatures.push(
      lang === 'ka'
        ? `არქივში ${premiumConfig.premiumArchiveLimit}+ ფოტოსა და PDF დოკუმენტის შენახვა`
        : `Expanded Archive for ${premiumConfig.premiumArchiveLimit}+ photos & PDF certificates`
    );
  }
  if (premiumConfig.enableDeadlineAlerts) {
    premiumFeatures.push(
      lang === 'ka'
        ? 'პერსონალური შეტყობინება ვადის გასვლამდე 48 საათით ადრე'
        : '48-hour smart alerts before saved deadlines expire'
    );
  }
  if (premiumConfig.enableMotivationLetters) {
    premiumFeatures.push(
      lang === 'ka'
        ? 'თითოეულ გაცვლით პროგრამაზე მორგებული AI სამოტივაციო წერილი'
        : 'Opportunity-specific AI motivation letter & CV tailoring'
    );
  }
  if (premiumConfig.enableMentorReview) {
    premiumFeatures.push(
      lang === 'ka'
        ? '1-on-1 მენტორის პორტფოლიოს განხილვა და უნივერსიტეტის კონსულტაცია'
        : '1-on-1 mentor portfolio review & university application prep'
    );
  }

  const handleRequestClick = async () => {
    setErrorMsg(null);
    setRequesting(true);
    try {
      if (!firebaseUser && onSignInGoogle) {
        await onSignInGoogle();
        return;
      }
      if (onRequestPremium) {
        await onRequestPremium();
      }
      setLocalRequested(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Request failed.');
    } finally {
      setRequesting(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <div className="border-b border-slate-200 pb-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            {t.plansTitle}
          </h1>

          {isEffectivePremium && (
            <span className="inline-flex items-center gap-1.5 rounded-xl bg-pink-500 px-3 py-1.5 text-xs font-semibold text-white">
              <Crown className="h-3.5 w-3.5" />
              <span>
                {premiumConfig.mode === 'promo_free_all'
                  ? lang === 'ka'
                    ? 'პრემიუმი უფასოა ყველასთვის'
                    : 'Promo: Premium Active for All'
                  : lang === 'ka'
                    ? 'აქტიური პრემიუმ წევრი'
                    : 'Premium Active'}
              </span>
            </span>
          )}
        </div>
        <p className="mt-2 max-w-2xl text-sm text-slate-600">{t.plansSubtitle}</p>

        {promoBanner && (
          <div className="mt-4 rounded-2xl border border-pink-200 bg-pink-50/70 px-4 py-3 text-xs font-semibold text-pink-800">
            {promoBanner}
          </div>
        )}
      </div>

      {errorMsg && (
        <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700">
          {errorMsg}
        </div>
      )}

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
              {freeFeatures.map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-sky-500" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-8 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-center text-xs font-semibold text-sky-800">
            {isEffectivePremium
              ? lang === 'ka'
                ? 'საბაზისო ფუნქციები ჩართულია'
                : 'Base Features Included'
              : lang === 'ka'
                ? 'მიმდინარე აქტიური ვერსია'
                : 'Current Active Plan'}
          </div>
        </div>

        {/* Premium Plan */}
        <div className="flex flex-col justify-between rounded-3xl border border-pink-200 bg-pink-50/25 p-7">
          <div>
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-pink-600">{t.premiumPlanAudience}</p>
              {premiumConfig.mode === 'waitlist_only' && (
                <span className="rounded-lg bg-slate-900 px-2 py-0.5 text-[10px] font-semibold text-white">
                  {lang === 'ka' ? 'მომლოდინეთა სია' : 'Waitlist Only'}
                </span>
              )}
            </div>
            <h2 className="mt-1 text-2xl font-bold text-slate-900">{t.premiumPlanName}</h2>
            <p className="mt-3 font-mono text-3xl font-bold text-slate-900 tabular-nums">
              {premiumConfig.mode === 'promo_free_all'
                ? lang === 'ka'
                  ? '0 ₾ (აქცია)'
                  : '0 GEL (Promo)'
                : premiumPrice}
            </p>
            <ul className="mt-6 space-y-3 text-sm text-slate-700">
              {premiumFeatures.map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-pink-500" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          {isEffectivePremium ? (
            <div className="mt-8 inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-pink-300 bg-pink-100 px-5 py-3 text-sm font-semibold text-pink-800">
              <Crown className="h-4 w-4" />
              <span>
                {lang === 'ka' ? 'პრემიუმ წვდომა გააქტიურებულია' : 'Premium Access Active'}
              </span>
            </div>
          ) : (
            <div className="mt-8 space-y-2.5">
              {!firebaseUser && onSignInGoogle && (
                <button
                  type="button"
                  onClick={() => void onSignInGoogle()}
                  className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-sky-200 bg-white px-4 py-2 text-xs font-semibold text-sky-700 transition-colors hover:bg-sky-50 cursor-pointer"
                >
                  <ShieldCheck className="h-4 w-4" />
                  <span>
                    {lang === 'ka'
                      ? 'დააკავშირე Google ანგარიში პრემიუმისთვის'
                      : 'Sign in with Google to Sync Plan'}
                  </span>
                </button>
              )}

              <button
                type="button"
                disabled={requesting || hasRequested}
                onClick={() => void handleRequestClick()}
                className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-pink-500 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-pink-600 disabled:opacity-75 cursor-pointer"
              >
                <Sparkles className="h-4 w-4" />
                <span>
                  {requesting
                    ? lang === 'ka'
                      ? 'იგზავნება...'
                      : 'Submitting...'
                    : hasRequested
                      ? lang === 'ka'
                        ? 'მოთხოვნა მიღებულია — დაგიკავშირდებით'
                        : 'Request recorded — awaiting admin approval'
                      : premiumConfig.mode === 'waitlist_only'
                        ? lang === 'ka'
                          ? 'ჩაეწერე პრემიუმის მოლოდინის სიაში'
                          : 'Join Premium Waitlist'
                        : lang === 'ka'
                          ? 'პრემიუმზე გადასვლის მოთხოვნა'
                          : 'Request Premium Upgrade'}
                </span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

