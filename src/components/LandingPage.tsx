import { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookmarkCheck,
  CheckCircle2,
  Clock,
  FolderArchive,
  Globe,
  Search,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { REGISTRATION_URL, TEXTS } from '../i18n.ts';
import type { Lang } from '../types.ts';
import { PWAInstallButton } from './PWAInstallButton.tsx';

interface LandingPageProps {
  lang: Lang;
  onChangeLang: (lang: Lang) => void;
  deviceLangLabel: string;
  onCompleteRegistration: () => void;
  onOpenAdmin: () => void;
}

export function LandingPage({
  lang,
  onChangeLang,
  deviceLangLabel,
  onCompleteRegistration,
  onOpenAdmin,
}: LandingPageProps) {
  const t = TEXTS[lang];
  const [registrationStarted, setRegistrationStarted] = useState(false);

  // When user clicks the external registration link and completes registration in the new tab,
  // automatically transition them into the platform as soon as they return to this tab.
  useEffect(() => {
    if (!registrationStarted) return;

    const handleReturn = () => {
      if (document.visibilityState === 'visible') {
        onCompleteRegistration();
      }
    };

    window.addEventListener('focus', onCompleteRegistration);
    document.addEventListener('visibilitychange', handleReturn);
    return () => {
      window.removeEventListener('focus', onCompleteRegistration);
      document.removeEventListener('visibilitychange', handleReturn);
    };
  }, [registrationStarted, onCompleteRegistration]);

  const handleRegisterClick = () => {
    setRegistrationStarted(true);
  };

  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* Top Bar Contract: Brand — Nav Links — Primary Action */}
      <header className="sticky top-0 z-30 border-b border-slate-100 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-4 py-3.5 sm:px-6">
          {/* Zone 1: Brand */}
          <a
            href="#top"
            className="flex items-center gap-2.5 text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            <img
              src="./assets/aistudio/LOGO_6d7e4b32.png"
              alt={t.brand}
              className="h-9 w-9 rounded-lg object-contain"
            />
            <span>{t.brand}</span>
          </a>

          {/* Zone 2: Nav links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a
              href="#about"
              className="hover:text-sky-600 transition-colors whitespace-nowrap shrink-0"
            >
              {t.landingNavAbout}
            </a>
            <a
              href="#features"
              className="hover:text-pink-600 transition-colors whitespace-nowrap shrink-0"
            >
              {t.landingNavFeatures}
            </a>
            <a
              href="#plans"
              className="hover:text-sky-600 transition-colors whitespace-nowrap shrink-0"
            >
              {t.landingNavPlans}
            </a>
            <button
              type="button"
              onClick={() => onChangeLang(lang === 'ka' ? 'en' : 'ka')}
              className="inline-flex items-center gap-1.5 text-slate-600 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title={`${t.deviceLangNotice}: ${deviceLangLabel}`}
            >
              <Globe className="h-4 w-4 text-sky-500" />
              <span>{lang === 'ka' ? 'ქარ / ENG' : 'ENG / ქარ'}</span>
            </button>
          </nav>

          {/* Zone 3: 1 Primary Action */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onChangeLang(lang === 'ka' ? 'en' : 'ka')}
              className="md:hidden inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-2 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Globe className="h-3.5 w-3.5 text-sky-500" />
              <span>{lang === 'ka' ? 'ENG' : 'ქარ'}</span>
            </button>
            <a
              href={REGISTRATION_URL}
              target="_blank"
              rel="noopener noreferrer"
              onClick={handleRegisterClick}
              className="inline-flex items-center gap-2 rounded-xl bg-pink-500 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-pink-600 whitespace-nowrap shrink-0"
            >
              <span>{t.landingRegisterBtn}</span>
              <ArrowRight className="h-4 w-4" />
            </a>
          </div>
        </div>
      </header>

      <main id="top">
        {/* Hero Section */}
        <section className="relative overflow-hidden bg-gradient-to-b from-sky-50/40 via-white to-white">
          <div className="mx-auto max-w-7xl px-4 pt-8 pb-14 sm:px-6 lg:pt-14 lg:pb-20">
            <div className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12 lg:gap-12">
              <div className="flex flex-col justify-between lg:col-span-6">
                <div>
                  <p className="text-sm font-semibold tracking-tight text-sky-600">
                    {t.heroKicker}
                  </p>
                  <h1 className="mt-3 text-3xl font-bold leading-[1.18] tracking-tight text-slate-900 sm:text-4xl lg:text-[2.75rem]">
                    {t.heroTitle}
                  </h1>
                  <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
                    {t.heroSubtitle}
                  </p>

                  <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
                    <a
                      href={REGISTRATION_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={handleRegisterClick}
                      className="inline-flex min-h-[48px] w-full items-center justify-center gap-2.5 rounded-xl bg-sky-500 px-6 py-3 text-sm font-semibold text-white shadow-sm shadow-sky-500/20 transition-all hover:bg-sky-600 sm:w-auto whitespace-nowrap shrink-0"
                    >
                      <span>{t.heroCtaPrimary}</span>
                      <ArrowRight className="h-4 w-4" />
                    </a>

                    <button
                      type="button"
                      onClick={onCompleteRegistration}
                      className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-pink-200 bg-pink-50 px-5 py-3 text-sm font-semibold text-pink-700 transition-colors hover:bg-pink-100 sm:w-auto whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <span>
                        {registrationStarted
                          ? lang === 'ka'
                            ? 'რეგისტრაცია დავასრულე — შესვლა'
                            : 'I Finished Registration — Enter'
                          : t.landingAlreadyRegistered}
                      </span>
                    </button>

                    <PWAInstallButton lang={lang} />
                  </div>

                  {registrationStarted && (
                    <div className="mt-4 rounded-xl border border-sky-200 bg-sky-50 p-4 text-sm text-sky-900">
                      {lang === 'ka'
                        ? 'რეგისტრაციის ფორმა გაიხსნა. შევსების დასრულების შემდეგ ამ ფანჯარაში დაბრუნებისთანავე ავტომატურად გადახვალ პლატფორმაზე.'
                        : 'The registration form opened in a new tab. Once submitted, returning to this tab will automatically take you inside the platform.'}
                    </div>
                  )}
                </div>

                {/* Clean 3-metric row (separated sky-blue and pink surfaces) */}
                <div className="mt-8 grid grid-cols-3 gap-3 border-t border-slate-100 pt-6 sm:gap-6">
                  <div>
                    <p className="font-mono text-2xl font-bold text-sky-600 tabular-nums sm:text-3xl">13+</p>
                    <p className="mt-1 text-xs font-medium text-slate-600">
                      {lang === 'ka' ? 'აქტიური კატეგორია' : 'Active Categories'}
                    </p>
                  </div>
                  <div>
                    <p className="font-mono text-2xl font-bold text-pink-600 tabular-nums sm:text-3xl">50</p>
                    <p className="mt-1 text-xs font-medium text-slate-600">
                      {lang === 'ka' ? 'არქივის ფოტო ლიმიტი' : 'Archive Certificate Slots'}
                    </p>
                  </div>
                  <div>
                    <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums sm:text-3xl">24/7</p>
                    <p className="mt-1 text-xs font-medium text-slate-600">
                      {lang === 'ka' ? 'AI ვადების კონტროლი' : 'AI Deadline Pruning'}
                    </p>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-6">
                <div className="relative aspect-[16/10] w-full overflow-hidden rounded-3xl border border-slate-200 bg-slate-50 shadow-sm lg:aspect-auto lg:h-full lg:min-h-[440px]">
                  <img
                    src="./src/assets/images/hero_georgian_youth_1797360491872.jpg"
                    alt={lang === 'ka' ? 'ახალგაზრდები საქართველოში' : 'Georgian university students'}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/85 via-slate-950/40 to-transparent p-5 text-white sm:p-6">
                    <p className="text-xs font-medium text-sky-200">
                      {lang === 'ka'
                        ? 'სოც. ქსელები · უნივერსიტეტები · ოფიციალური საიტები'
                        : 'Social Feeds · Georgian Universities · Official Portals'}
                    </p>
                    <p className="mt-1 text-sm font-semibold sm:text-base">
                      {lang === 'ka'
                        ? 'გაცვლითი პროგრამები, ღია კარის დღეები, კონკურსები და AI პორტფოლიო'
                        : 'Exchange programs, open door days, contests, and AI portfolio studio'}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* About Section */}
        <section id="about" className="border-y border-slate-100 bg-sky-50/50 py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-5">
                <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                  {t.aboutTitle}
                </h2>
                <p className="mt-4 text-base leading-relaxed text-slate-600">
                  {t.aboutDesc}
                </p>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-7">
                <div className="rounded-2xl border border-sky-200 bg-white p-6">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-100 text-sky-600">
                    <Clock className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-base font-semibold text-slate-900">
                    {lang === 'ka'
                      ? '01. ვადაგასული პოსტების წაშლა'
                      : '01. Zero Expired Opportunities'}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    {lang === 'ka'
                      ? 'AI აგენტი ამოწმებს ვადის გასვლას და ავტომატურად შლის უკვე დასრულებულ კონკურსებსა და პროგრამებს.'
                      : 'Our AI agent checks every deadline and automatically deletes closed competitions and expired programs.'}
                  </p>
                </div>

                <div className="rounded-2xl border border-pink-200 bg-white p-6">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-pink-100 text-pink-600">
                    <Sparkles className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-base font-semibold text-slate-900">
                    {lang === 'ka'
                      ? '02. მოკლე აღწერა, ფოტო და ლინკი'
                      : '02. Summary, Photo & Direct Link'}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    {lang === 'ka'
                      ? 'ყოველი პოსტი იქმნება Instagram-ის სტილში: მკაფიო აღწერით, ვიზუალით და საიტზე გადასასვლელი ბმულით.'
                      : 'Every post features an Instagram-style card with a clear AI description, photo, and direct link to apply.'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Features Section (Bento Grid with separate Pink & Sky-Blue modules) */}
        <section id="features" className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              {t.featuresTitle}
            </h2>
            <p className="mt-3 text-base text-slate-600">
              {lang === 'ka'
                ? 'ყველა ძირითადი ინსტრუმენტი ხელმისაწვდომია რეგისტრაციისთანავე უფასო ვერსიაში.'
                : 'Every core workspace tool is immediately available after registration in the Free version.'}
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-sky-200 bg-sky-50/45 p-6 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:shadow-sky-500/5">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-sky-500 text-white shadow-xs">
                <Search className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-base font-semibold text-slate-900">
                {lang === 'ka' ? '01. AI ძიება და მარცხენა ფილტრები' : '01. AI Search & Left Filters'}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                {lang === 'ka'
                  ? 'მოძებნე გაცვლითი პროგრამები, უნივერსიტეტების ღია კარის დღეები, კოდირება, ხელოვნება, სამართალი, სხვა.'
                  : 'Search across exchange programs, Georgian university open days, coding, art, law, environment, and other.'}
              </p>
            </div>

            <div className="rounded-2xl border border-pink-200 bg-pink-50/45 p-6 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:shadow-pink-500/5">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-pink-500 text-white shadow-xs">
                <BookmarkCheck className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-base font-semibold text-slate-900">
                {lang === 'ka' ? '02. შენახული პოსტების გვერდი' : '02. Saved Posts Page'}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                {lang === 'ka'
                  ? 'შეინახე სასურველი შესაძლებლობები ერთი შეხებით, რომ არ დაკარგო ვადის გასვლამდე.'
                  : 'Bookmark opportunities in one tap so you can revisit and apply before the deadline passes.'}
              </p>
            </div>

            <div className="rounded-2xl border border-sky-200 bg-white p-6 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:shadow-sky-500/5">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-sky-100 text-sky-600">
                <FolderArchive className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-base font-semibold text-slate-900">
                {lang === 'ka' ? '03. 50-ფოტოიანი სერტიფიკატების არქივი' : '03. 50-Photo Certificate Archive'}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                {lang === 'ka'
                  ? 'ატვირთე 50-მდე დიპლომი, სერტიფიკატი და პროექტის მტკიცებულება შენს პირად არქივში.'
                  : 'Store up to 50 diplomas, certificates, and project evidence photos for your portfolio.'}
              </p>
            </div>

            <div className="rounded-2xl border border-pink-200 bg-white p-6 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:shadow-pink-500/5">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-pink-100 text-pink-600">
                <Sparkles className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-base font-semibold text-slate-900">
                {lang === 'ka' ? '04. AI პორტფოლიო და CV ასისტენტი' : '04. AI Portfolio & CV Assistant'}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                {lang === 'ka'
                  ? 'ააწყვე პროფესიული პორტფოლიო 3–10 რჩეული ქეისითა და 30-კითხვიანი აუდიტით.'
                  : 'Craft a standout portfolio with 3–10 curated case studies, measurable results, and a 30-point audit.'}
              </p>
            </div>
          </div>
        </section>

        {/* Free vs Premium Plans */}
        <section id="plans" className="border-t border-slate-100 bg-pink-50/35 py-16">
          <div className="mx-auto max-w-5xl px-4 sm:px-6">
            <div className="text-center">
              <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                {t.plansTitle}
              </h2>
              <p className="mx-auto mt-3 max-w-2xl text-base text-slate-600">
                {t.plansSubtitle}
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
              {/* Free Plan */}
              <div className="flex flex-col justify-between rounded-3xl border border-sky-200 bg-white p-8">
                <div>
                  <p className="text-sm font-semibold text-sky-600">{t.freePlanAudience}</p>
                  <h3 className="mt-1 text-2xl font-bold text-slate-900">{t.freePlanName}</h3>
                  <p className="mt-4 font-mono text-3xl font-bold text-slate-900 tabular-nums">
                    {t.freePlanPrice}
                  </p>
                  <ul className="mt-6 space-y-3 text-sm text-slate-700">
                    {(lang === 'ka'
                      ? [
                          'AI ძიება და 13+ კატეგორიის ფილტრი მარცხენა პანელში',
                          'Instagram-ის სტილის ლენტი ფილტრის გარეშე ქვედა ნაწილში',
                          'ვადაგასული კონკურსებისა და პროგრამების ავტომატური წაშლა',
                          'შენახული პოსტების ცალკე გვერდი',
                          '50 ფოტომდე სერტიფიკატების და მტკიცებულებების არქივი',
                          'AI პორტფოლიოსა და CV-ის ასისტენტი (6 სექცია + 30 კითხვა)',
                        ]
                      : [
                          'AI Search & 13+ left-sidebar category filters',
                          'Full unfiltered Instagram-style opportunity feed below',
                          'Automatic AI removal of expired deadlines',
                          'Dedicated Saved Posts page',
                          'Up to 50 photos in Certificates & Evidence Archive',
                          'AI Portfolio & CV Assistant (6 Core Sections + 30-Point Audit)',
                        ]
                    ).map((item) => (
                      <li key={item} className="flex items-start gap-2.5">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-sky-500" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <a
                  href={REGISTRATION_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={handleRegisterClick}
                  className="mt-8 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-sky-500 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-sky-600"
                >
                  <span>{t.heroCtaPrimary}</span>
                  <ArrowRight className="h-4 w-4" />
                </a>
              </div>

              {/* Premium Plan */}
              <div className="flex flex-col justify-between rounded-3xl border border-pink-200 bg-white p-8">
                <div>
                  <p className="text-sm font-semibold text-pink-600">{t.premiumPlanAudience}</p>
                  <h3 className="mt-1 text-2xl font-bold text-slate-900">{t.premiumPlanName}</h3>
                  <p className="mt-4 font-mono text-3xl font-bold text-slate-900 tabular-nums">
                    {t.premiumPlanPrice}
                  </p>
                  <ul className="mt-6 space-y-3 text-sm text-slate-700">
                    {(lang === 'ka'
                      ? [
                          'ყველაფერი უფასო ვერსიიდან',
                          'არქივში 500+ ფოტო და PDF სერტიფიკატის შენახვა',
                          'პერსონალური შეტყობინებები ვადის გასვლამდე 48 სთ-ით ადრე',
                          'თითოეულ პროგრამაზე მორგებული AI სამოტივაციო წერილი და CV',
                          'ადრეული წვდომა დახურულ საგრანტო და სტიპენდიების სიაზე',
                          'მენტორთან 1-on-1 პორტფოლიოს განხილვა',
                        ]
                      : [
                          'Everything in the Free Version',
                          '500+ certificate & PDF storage in Archive',
                          'Instant deadline alerts 48h before expiration',
                          'Custom AI motivation letters & CV tailored per opportunity',
                          'Early access to curated scholarship & grant drops',
                          '1-on-1 mentor portfolio review session',
                        ]
                    ).map((item) => (
                      <li key={item} className="flex items-start gap-2.5">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-pink-500" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <a
                  href={REGISTRATION_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={handleRegisterClick}
                  className="mt-8 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-pink-300 bg-pink-50 px-5 py-3 text-sm font-semibold text-pink-700 transition-colors hover:bg-pink-100"
                >
                  <span>
                    {lang === 'ka'
                      ? 'დაიწყე რეგისტრაციით'
                      : 'Start with Registration'}
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </a>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-100 bg-white py-8">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 text-sm text-slate-500 sm:flex-row sm:px-6">
          <div className="flex items-center gap-2.5">
            <img
              src="./assets/aistudio/LOGO_6d7e4b32.png"
              alt={t.brand}
              className="h-7 w-7 rounded object-contain"
            />
            <span className="font-semibold text-slate-800">{t.brand}</span>
            <span aria-hidden="true">·</span>
            <span>{lang === 'ka' ? 'ახალგაზრდული შესაძლებლობების პლატფორმა' : 'Youth Opportunities Platform'}</span>
          </div>
          <div className="flex items-center gap-6">
            <a
              href={REGISTRATION_URL}
              target="_blank"
              rel="noopener noreferrer"
              onClick={handleRegisterClick}
              className="font-medium text-sky-600 hover:underline"
            >
              {t.landingRegisterBtn}
            </a>
            <button
              type="button"
              onClick={() => onChangeLang(lang === 'ka' ? 'en' : 'ka')}
              className="font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              {lang === 'ka' ? 'English' : 'ქართული'}
            </button>
            <button
              type="button"
              onClick={onOpenAdmin}
              className="inline-flex items-center gap-1 font-medium text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Admin</span>
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
