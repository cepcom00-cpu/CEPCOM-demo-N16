import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  Compass,
  Crown,
  FolderArchive,
  Globe,
  LogOut,
  Sparkles,
} from 'lucide-react';
import { ArchivePage } from './components/ArchivePage.tsx';
import { DiscoverPage } from './components/DiscoverPage.tsx';
import { LandingPage } from './components/LandingPage.tsx';
import { PlansPage } from './components/PlansPage.tsx';
import { PortfolioStudioPage } from './components/PortfolioStudioPage.tsx';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton.tsx';
import { SavedPage } from './components/SavedPage.tsx';
import { INITIAL_OPPORTUNITIES } from './data/initialOpportunities.ts';
import { TEXTS } from './i18n.ts';
import type { AppPage, ArchivePhoto, Lang, Opportunity, PortfolioProfile } from './types.ts';
import { getAllArchivePhotos, MAX_ARCHIVE_PHOTOS } from './utils/archiveDb.ts';

const STORAGE_KEYS = {
  registered: 'cepcom_registered_v1',
  lang: 'cepcom_lang_v1',
  savedIds: 'cepcom_saved_ids_v1',
  profile: 'cepcom_portfolio_profile_v1',
};

const DEFAULT_PROFILE: PortfolioProfile = {
  fullName: '',
  headline: '',
  targetRole: '',
  shortBio: '',
  skills: '',
  tools: '',
  awardsAndProof: '',
  email: '',
  linkedinUrl: '',
  githubOrLinks: '',
  education: '',
  languages: 'ქართული, English',
  caseStudies: [
    {
      id: 'cs-1',
      title: '',
      problem: '',
      roleAndApproach: '',
      toolsUsed: '',
      measurableOutcome: '',
    },
  ],
};

function pruneExpiredClient(items: Opportunity[]): Opportunity[] {
  const todayISO = new Date().toISOString().slice(0, 10);
  return items.filter((o) => o.deadline >= todayISO);
}

function detectDeviceLanguage(): { code: Lang; rawLabel: string } {
  if (typeof navigator === 'undefined') {
    return { code: 'ka', rawLabel: 'ka-GE' };
  }
  const raw = navigator.language || navigator.languages?.[0] || 'ka-GE';
  const lower = raw.toLowerCase();
  if (lower.startsWith('en')) {
    return { code: 'en', rawLabel: raw };
  }
  return { code: 'ka', rawLabel: raw };
}

export default function App() {
  const deviceLang = useMemo(() => detectDeviceLanguage(), []);

  const [lang, setLang] = useState<Lang>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.lang);
      if (saved === 'ka' || saved === 'en') return saved;
    } catch {
      // Ignore storage error
    }
    return 'ka';
  });

  const [showPhoneLangPrompt, setShowPhoneLangPrompt] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.lang);
      return !saved && deviceLang.code === 'en';
    } catch {
      return false;
    }
  });

  const [isRegistered, setIsRegistered] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.registered) === 'true';
    } catch {
      return false;
    }
  });

  const [activePage, setActivePage] = useState<AppPage>('discover');
  const [opportunities, setOpportunities] = useState<Opportunity[]>(() =>
    pruneExpiredClient(INITIAL_OPPORTUNITIES)
  );
  const [prunedCount, setPrunedCount] = useState<number>(0);

  const [savedIds, setSavedIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.savedIds);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  const [archivePhotos, setArchivePhotos] = useState<ArchivePhoto[]>([]);

  const [profile, setProfile] = useState<PortfolioProfile>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.profile);
      if (raw) {
        const parsed = JSON.parse(raw) as PortfolioProfile;
        if (parsed && Array.isArray(parsed.caseStudies)) {
          return parsed;
        }
      }
    } catch {
      // Ignore
    }
    return DEFAULT_PROFILE;
  });

  const handleChangeLang = useCallback((next: Lang) => {
    setLang(next);
    setShowPhoneLangPrompt(false);
    try {
      localStorage.setItem(STORAGE_KEYS.lang, next);
    } catch {
      // Ignore
    }
    document.documentElement.lang = next;
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  // Sync active opportunities from backend and load IndexedDB archive
  useEffect(() => {
    let active = true;
    fetch('/api/opportunities')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data || !Array.isArray(data.opportunities)) return;
        const fresh = pruneExpiredClient(data.opportunities);
        setOpportunities(fresh);
        if (typeof data.prunedCount === 'number') {
          setPrunedCount(data.prunedCount);
        }
      })
      .catch(() => {
        // Keep initial client-pruned opportunities if offline
      });

    getAllArchivePhotos().then((items) => {
      if (active) setArchivePhotos(items);
    });

    return () => {
      active = false;
    };
  }, []);

  // Automatically remove expired bookmarks if their deadline passed
  useEffect(() => {
    const activeSet = new Set(opportunities.map((o) => o.id));
    setSavedIds((prev) => {
      const filtered = prev.filter((id) => activeSet.has(id));
      if (filtered.length !== prev.length) {
        try {
          localStorage.setItem(STORAGE_KEYS.savedIds, JSON.stringify(filtered));
        } catch {
          // Ignore
        }
      }
      return filtered;
    });
  }, [opportunities]);

  const handleCompleteRegistration = useCallback(() => {
    setIsRegistered(true);
    try {
      localStorage.setItem(STORAGE_KEYS.registered, 'true');
    } catch {
      // Ignore
    }
  }, []);

  const handleSignOut = () => {
    setIsRegistered(false);
    try {
      localStorage.removeItem(STORAGE_KEYS.registered);
    } catch {
      // Ignore
    }
  };

  const handleToggleSave = (id: string) => {
    setSavedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((item) => item !== id) : [id, ...prev];
      try {
        localStorage.setItem(STORAGE_KEYS.savedIds, JSON.stringify(next));
      } catch {
        // Ignore
      }
      return next;
    });
  };

  const handleUpdateOpportunities = (items: Opportunity[], nextPruned?: number) => {
    setOpportunities(pruneExpiredClient(items));
    if (typeof nextPruned === 'number') {
      setPrunedCount(nextPruned);
    }
  };

  const handleProfileChange = (next: PortfolioProfile) => {
    setProfile(next);
    try {
      localStorage.setItem(STORAGE_KEYS.profile, JSON.stringify(next));
    } catch {
      // Ignore
    }
  };

  const t = TEXTS[lang];

  if (!isRegistered) {
    return (
      <>
        {showPhoneLangPrompt && (
          <div className="border-b border-sky-200 bg-sky-50 px-4 py-2 text-center text-xs text-sky-900">
            <span>
              Device language detected ({deviceLang.rawLabel}): Switch interface to English?{' '}
            </span>
            <button
              type="button"
              onClick={() => handleChangeLang('en')}
              className="ml-2 font-semibold text-sky-700 underline cursor-pointer"
            >
              Switch to English
            </button>
            <button
              type="button"
              onClick={() => setShowPhoneLangPrompt(false)}
              className="ml-3 text-slate-500 hover:text-slate-800 cursor-pointer"
            >
              Keep ქართული
            </button>
          </div>
        )}
        <LandingPage
          lang={lang}
          onChangeLang={handleChangeLang}
          deviceLangLabel={deviceLang.rawLabel}
          onCompleteRegistration={handleCompleteRegistration}
        />
        <OfflineIndicator lang={lang} />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50/60 pb-20 text-slate-900 lg:pb-10">
      {/* Device Language Switch Prompt (if English phone detected on first visit) */}
      {showPhoneLangPrompt && (
        <div className="no-print border-b border-sky-200 bg-sky-50 px-4 py-2 text-center text-xs text-sky-900">
          <span>
            Device language detected ({deviceLang.rawLabel}): Switch to English?{' '}
          </span>
          <button
            type="button"
            onClick={() => handleChangeLang('en')}
            className="ml-2 font-semibold text-sky-700 underline cursor-pointer"
          >
            Yes, English
          </button>
          <button
            type="button"
            onClick={() => setShowPhoneLangPrompt(false)}
            className="ml-3 text-slate-500 hover:text-slate-800 cursor-pointer"
          >
            Keep ქართული
          </button>
        </div>
      )}

      {/* Top Navigation Bar (3-Zone Contract) */}
      <header className="no-print sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-4 py-3 sm:px-6">
          {/* Zone 1: Brand */}
          <button
            type="button"
            onClick={() => setActivePage('discover')}
            className="flex items-center gap-2.5 text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <img
              src="/assets/aistudio/LOGO_6d7e4b32.png"
              alt={t.brand}
              className="h-8 w-8 rounded-lg object-contain"
            />
            <span>{t.brand}</span>
          </button>

          {/* Zone 2: Nav Links */}
          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-600">
            <button
              type="button"
              onClick={() => setActivePage('discover')}
              className={`border-b-2 py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activePage === 'discover'
                  ? 'border-sky-500 text-sky-700 font-semibold'
                  : 'border-transparent hover:text-slate-900'
              }`}
            >
              {t.navDiscover}
            </button>

            <button
              type="button"
              onClick={() => setActivePage('saved')}
              className={`border-b-2 py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activePage === 'saved'
                  ? 'border-pink-500 text-pink-700 font-semibold'
                  : 'border-transparent hover:text-slate-900'
              }`}
            >
              {t.navSaved} ({savedIds.length})
            </button>

            <button
              type="button"
              onClick={() => setActivePage('archive')}
              className={`border-b-2 py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activePage === 'archive'
                  ? 'border-sky-500 text-sky-700 font-semibold'
                  : 'border-transparent hover:text-slate-900'
              }`}
            >
              {t.navArchive} ({archivePhotos.length}/{MAX_ARCHIVE_PHOTOS})
            </button>

            <button
              type="button"
              onClick={() => setActivePage('portfolio')}
              className={`border-b-2 py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activePage === 'portfolio'
                  ? 'border-pink-500 text-pink-700 font-semibold'
                  : 'border-transparent hover:text-slate-900'
              }`}
            >
              {t.navPortfolio}
            </button>

            <button
              type="button"
              onClick={() => setActivePage('plans')}
              className={`border-b-2 py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activePage === 'plans'
                  ? 'border-sky-500 text-sky-700 font-semibold'
                  : 'border-transparent hover:text-slate-900'
              }`}
            >
              {t.navPlans}
            </button>
          </nav>

          {/* Zone 3: Language + Install/Sign out */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden sm:block">
              <PWAInstallButton lang={lang} />
            </div>

            <button
              type="button"
              onClick={() => handleChangeLang(lang === 'ka' ? 'en' : 'ka')}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Globe className="h-3.5 w-3.5 text-sky-500" />
              <span>{lang === 'ka' ? 'ქარ / ENG' : 'ENG / ქარ'}</span>
            </button>

            <button
              type="button"
              onClick={handleSignOut}
              title={t.logout}
              aria-label={t.logout}
              className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center gap-1.5 rounded-xl border border-pink-200 bg-pink-50 px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-pink-700 hover:bg-pink-100 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t.logout}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Active Workspace Page */}
      <main>
        {activePage === 'discover' && (
          <DiscoverPage
            lang={lang}
            opportunities={opportunities}
            savedIds={savedIds}
            prunedCount={prunedCount}
            onToggleSave={handleToggleSave}
            onUpdateOpportunities={handleUpdateOpportunities}
          />
        )}

        {activePage === 'saved' && (
          <SavedPage
            lang={lang}
            opportunities={opportunities}
            savedIds={savedIds}
            onToggleSave={handleToggleSave}
            onGoDiscover={() => setActivePage('discover')}
          />
        )}

        {activePage === 'archive' && (
          <ArchivePage
            lang={lang}
            photos={archivePhotos}
            onPhotosChange={setArchivePhotos}
          />
        )}

        {activePage === 'portfolio' && (
          <PortfolioStudioPage
            lang={lang}
            profile={profile}
            archivePhotos={archivePhotos}
            onProfileChange={handleProfileChange}
          />
        )}

        {activePage === 'plans' && <PlansPage lang={lang} />}
      </main>

      {/* Mobile Fixed Bottom Navigation Bar (5 tabs, <= 15% mobile height cap) */}
      <nav
        aria-label="Mobile Navigation"
        className="no-print fixed right-0 bottom-0 left-0 z-40 grid h-16 grid-cols-5 border-t border-slate-200 bg-white/95 backdrop-blur-md lg:hidden"
      >
        <button
          type="button"
          onClick={() => setActivePage('discover')}
          className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 px-1 text-[10px] font-medium cursor-pointer ${
            activePage === 'discover' ? 'text-sky-600 font-semibold' : 'text-slate-500'
          }`}
        >
          <Compass className="h-5 w-5" />
          <span className="truncate max-w-[64px]">{t.navDiscover}</span>
        </button>

        <button
          type="button"
          onClick={() => setActivePage('saved')}
          className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 px-1 text-[10px] font-medium cursor-pointer ${
            activePage === 'saved' ? 'text-pink-600 font-semibold' : 'text-slate-500'
          }`}
        >
          <Bookmark className="h-5 w-5" />
          <span className="truncate max-w-[64px]">
            {t.navSaved} ({savedIds.length})
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActivePage('archive')}
          className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 px-1 text-[10px] font-medium cursor-pointer ${
            activePage === 'archive' ? 'text-sky-600 font-semibold' : 'text-slate-500'
          }`}
        >
          <FolderArchive className="h-5 w-5" />
          <span className="truncate max-w-[64px]">
            {t.navArchive} ({archivePhotos.length})
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActivePage('portfolio')}
          className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 px-1 text-[10px] font-medium cursor-pointer ${
            activePage === 'portfolio' ? 'text-pink-600 font-semibold' : 'text-slate-500'
          }`}
        >
          <Sparkles className="h-5 w-5" />
          <span className="truncate max-w-[64px]">{t.navPortfolio}</span>
        </button>

        <button
          type="button"
          onClick={() => setActivePage('plans')}
          className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 px-1 text-[10px] font-medium cursor-pointer ${
            activePage === 'plans' ? 'text-sky-600 font-semibold' : 'text-slate-500'
          }`}
        >
          <Crown className="h-5 w-5" />
          <span className="truncate max-w-[64px]">{t.navPlans}</span>
        </button>
      </nav>

      <OfflineIndicator lang={lang} />
    </div>
  );
}
