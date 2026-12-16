import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  ArrowLeft,
  Bookmark,
  Compass,
  Crown,
  FolderArchive,
  Globe,
  LogOut,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { AdminPage } from './components/AdminPage.tsx';
import { ArchivePage } from './components/ArchivePage.tsx';
import { DiscoverPage } from './components/DiscoverPage.tsx';
import { LandingPage } from './components/LandingPage.tsx';
import { PlansPage } from './components/PlansPage.tsx';
import { PortfolioStudioPage } from './components/PortfolioStudioPage.tsx';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton.tsx';
import { SavedPage } from './components/SavedPage.tsx';
import { INITIAL_OPPORTUNITIES } from './data/initialOpportunities.ts';
import { auth, googleProvider } from './firebase.ts';
import { TEXTS } from './i18n.ts';
import type {
  AiKnowledgeEntry,
  AppPage,
  ArchivePhoto,
  Lang,
  Opportunity,
  PortfolioProfile,
  PremiumConfig,
  UserProfileDoc,
} from './types.ts';
import { getAllArchivePhotos } from './utils/archiveDb.ts';
import {
  checkIsAdminUser,
  DEFAULT_PREMIUM_CONFIG,
  fetchActiveAiKnowledge,
  fetchCustomOpportunities,
  fetchPublicPremiumConfig,
  recordUserEngagement,
  requestUserPremiumUpgrade,
  syncSignedInUserProfile,
} from './utils/cepcomFirestore.ts';

const STORAGE_KEYS = {
  registered: 'cepcom_registered_v1',
  lang: 'cepcom_lang_v1',
  savedIds: 'cepcom_saved_ids_v1',
  profile: 'cepcom_portfolio_profile_v1',
  visitorId: 'cepcom_visitor_id_v1',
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

function getOrCreateVisitorId(): string {
  try {
    const existing = localStorage.getItem(STORAGE_KEYS.visitorId);
    if (existing) return existing;
    const generated = `v-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(STORAGE_KEYS.visitorId, generated);
    return generated;
  } catch {
    return `v-${Date.now()}`;
  }
}

export default function App() {
  const deviceLang = useMemo(() => detectDeviceLanguage(), []);
  const visitorId = useMemo(() => getOrCreateVisitorId(), []);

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

  const [activePage, setActivePage] = useState<AppPage>(() => {
    if (typeof window !== 'undefined' && window.location.hash === '#admin') {
      return 'admin';
    }
    return 'discover';
  });
  const [showAdminPreReg, setShowAdminPreReg] = useState<boolean>(
    () => typeof window !== 'undefined' && window.location.hash === '#admin'
  );

  // Firebase Auth & Firestore / Server Admin State
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [isAdmin, setIsAdmin] = useState<boolean>(false);
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfileDoc | null>(null);
  const [premiumConfig, setPremiumConfig] = useState<PremiumConfig>(DEFAULT_PREMIUM_CONFIG);
  const [activeAiKnowledge, setActiveAiKnowledge] = useState<AiKnowledgeEntry[]>([]);
  const [customOpportunities, setCustomOpportunities] = useState<Opportunity[]>([]);

  const [serverOpportunities, setServerOpportunities] = useState<Opportunity[]>(() =>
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

  // Refs for accurate session/engagement tracking
  const activePageRef = useRef<string>(activePage);
  useEffect(() => {
    activePageRef.current = activePage;
  }, [activePage]);

  const sessionIdRef = useRef<string>(`sess-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
  const sessionCreatedRef = useRef<boolean>(false);
  const sessionSecondsRef = useRef<number>(0);

  const refreshPublicFirestoreData = useCallback(async () => {
    const [cfg, kb, customOpps, srvPublic] = await Promise.all([
      fetchPublicPremiumConfig(),
      fetchActiveAiKnowledge(),
      fetchCustomOpportunities(),
      fetch('/api/public/state')
        .then((r) => (r.ok && (r.headers.get('content-type') || '').includes('application/json') ? r.json() : null))
        .catch(() => null) as Promise<{
        premiumConfig?: PremiumConfig;
        aiKnowledge?: AiKnowledgeEntry[];
        customOpportunities?: Opportunity[];
      } | null>,
    ]);

    const resolvedCfg =
      srvPublic?.premiumConfig && (srvPublic.premiumConfig.updatedAtMs || 0) >= (cfg.updatedAtMs || 0)
        ? srvPublic.premiumConfig
        : cfg;
    const mergedKb = [...(srvPublic?.aiKnowledge || []), ...kb];
    const mergedCustom = [...(srvPublic?.customOpportunities || []), ...customOpps];

    setPremiumConfig(resolvedCfg);
    setActiveAiKnowledge(mergedKb);
    setCustomOpportunities(pruneExpiredClient(mergedCustom));
  }, []);

  // Firebase Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        try {
          const [adminFlag, syncedProfile] = await Promise.all([
            checkIsAdminUser(user),
            syncSignedInUserProfile(user, true),
          ]);
          setIsAdmin(adminFlag);
          setUserProfile(syncedProfile);
          sessionCreatedRef.current = false;
          sessionSecondsRef.current = 0;
        } catch {
          setIsAdmin(false);
          setUserProfile(null);
        }
      } else {
        setIsAdmin(false);
        setUserProfile(null);
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  // Load initial Firestore config/knowledge + backend opportunities + IndexedDB archive
  useEffect(() => {
    let active = true;
    void refreshPublicFirestoreData();

    fetch('/api/opportunities')
      .then((res) => {
        const ct = res.headers.get('content-type') || '';
        return res.ok && ct.includes('application/json') ? res.json() : null;
      })
      .then((data) => {
        if (!active || !data || !Array.isArray(data.opportunities)) return;
        const fresh = pruneExpiredClient(data.opportunities);
        setServerOpportunities(fresh);
        if (typeof data.prunedCount === 'number') {
          setPrunedCount(data.prunedCount);
        }
      })
      .catch(() => {
        // Keep initial client-pruned opportunities if offline or hosted statically
      });

    getAllArchivePhotos().then((items) => {
      if (active) setArchivePhotos(items);
    });

    return () => {
      active = false;
    };
  }, [refreshPublicFirestoreData]);

  // Anonymous & registered site telemetry pings (/api/analytics/ping)
  useEffect(() => {
    const sendPing = (event: 'visit' | 'heartbeat', deltaSeconds = 0) => {
      fetch('/api/analytics/ping', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          visitorId,
          event,
          page: isRegistered ? activePageRef.current : 'landing',
          deltaSeconds,
        }),
      }).catch(() => {
        // Ignore on static hosting
      });
    };

    sendPing('visit', 0);

    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        sendPing('heartbeat', 30);
      }
    }, 30000);

    return () => {
      window.clearInterval(interval);
    };
  }, [visitorId, isRegistered]);

  // Authenticated Firestore engagement tracking (every 45s while visible)
  useEffect(() => {
    if (!firebaseUser || !firebaseUser.emailVerified) return;

    const uid = firebaseUser.uid;
    const todayISO = new Date().toISOString().slice(0, 10);

    const flushEngagement = (delta: number) => {
      sessionSecondsRef.current += delta;
      void recordUserEngagement(
        uid,
        sessionIdRef.current,
        todayISO,
        sessionSecondsRef.current,
        delta,
        activePageRef.current,
        sessionCreatedRef.current
      )
        .then((ok) => {
          if (ok) sessionCreatedRef.current = true;
        })
        .catch(() => {
          // Ignore transient engagement error
        });
    };

    flushEngagement(0);

    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        flushEngagement(45);
      }
    }, 45000);

    return () => {
      window.clearInterval(timer);
    };
  }, [firebaseUser]);

  const opportunities = useMemo(() => {
    const merged = [...customOpportunities, ...serverOpportunities];
    const seen = new Set<string>();
    const deduped: Opportunity[] = [];
    for (const item of merged) {
      if (!seen.has(item.id)) {
        seen.add(item.id);
        deduped.push(item);
      }
    }
    return pruneExpiredClient(deduped);
  }, [customOpportunities, serverOpportunities]);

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

  const handleCompleteRegistration = useCallback(() => {
    setIsRegistered(true);
    setShowAdminPreReg(false);
    try {
      localStorage.setItem(STORAGE_KEYS.registered, 'true');
    } catch {
      // Ignore
    }
    fetch('/api/analytics/ping', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        visitorId,
        eventType: 'register_external',
        page: 'landing',
      }),
    }).catch(() => {
      // Ignore offline
    });
  }, [visitorId]);

  const handleSignOut = () => {
    setIsRegistered(false);
    setShowAdminPreReg(false);
    try {
      localStorage.removeItem(STORAGE_KEYS.registered);
    } catch {
      // Ignore
    }
  };

  const handleSignInGoogle = useCallback(async () => {
    await signInWithPopup(auth, googleProvider);
  }, []);

  const handleSignOutGoogle = useCallback(async () => {
    await signOut(auth);
  }, []);

  const handleRequestPremium = useCallback(async () => {
    if (!firebaseUser) return;
    await requestUserPremiumUpgrade(firebaseUser.uid);
    const updated = await syncSignedInUserProfile(firebaseUser, false);
    if (updated) setUserProfile(updated);
  }, [firebaseUser]);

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
    setServerOpportunities(pruneExpiredClient(items));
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

  const isEffectivePremium =
    premiumConfig.mode === 'promo_free_all' || userProfile?.plan === 'premium';
  const effectiveArchiveLimit = isEffectivePremium
    ? premiumConfig.premiumArchiveLimit
    : premiumConfig.freeArchiveLimit;

  const t = TEXTS[lang];

  // Allow direct Admin Console access before student registration
  if (!isRegistered && showAdminPreReg) {
    return (
      <div className="min-h-screen bg-slate-50/60 text-slate-900">
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-md">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
            <button
              type="button"
              onClick={() => setShowAdminPreReg(false)}
              className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700 hover:text-slate-900 cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>{lang === 'ka' ? 'მთავარ გვერდზე დაბრუნება' : 'Back to Landing'}</span>
            </button>
            <button
              type="button"
              onClick={() => handleChangeLang(lang === 'ka' ? 'en' : 'ka')}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <Globe className="h-3.5 w-3.5 text-sky-500" />
              <span>{lang === 'ka' ? 'ქარ / ENG' : 'ENG / ქარ'}</span>
            </button>
          </div>
        </header>

        <AdminPage
          lang={lang}
          firebaseUser={firebaseUser}
          authReady={authReady}
          isAdmin={isAdmin}
          adminToken={adminToken}
          premiumConfig={premiumConfig}
          customOpportunities={customOpportunities}
          onAdminTokenChange={setAdminToken}
          onSignInGoogle={handleSignInGoogle}
          onSignOutGoogle={handleSignOutGoogle}
          onPremiumConfigSaved={setPremiumConfig}
          onKnowledgeChanged={refreshPublicFirestoreData}
          onCustomOpportunitiesChanged={refreshPublicFirestoreData}
          onBackToApp={() => setShowAdminPreReg(false)}
        />
        <OfflineIndicator lang={lang} />
      </div>
    );
  }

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
          onOpenAdmin={() => setShowAdminPreReg(true)}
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
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 sm:gap-8 px-4 py-3 sm:px-6">
          {/* Zone 1: Brand */}
          <button
            type="button"
            onClick={() => setActivePage('discover')}
            className="flex items-center gap-2.5 text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <img
              src="./assets/aistudio/LOGO_6d7e4b32.png"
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
              {t.navArchive} ({archivePhotos.length}/{effectiveArchiveLimit})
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
              className={`inline-flex items-center gap-1 border-b-2 py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activePage === 'plans'
                  ? 'border-sky-500 text-sky-700 font-semibold'
                  : 'border-transparent hover:text-slate-900'
              }`}
            >
              <span>{t.navPlans}</span>
              {isEffectivePremium && <Crown className="h-3.5 w-3.5 text-pink-500" />}
            </button>
          </nav>

          {/* Zone 3: Language + Admin + Sign out */}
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
              onClick={() =>
                setActivePage(activePage === 'admin' ? 'discover' : 'admin')
              }
              title="Admin Console"
              aria-label="Admin Console"
              className={`inline-flex min-h-[40px] min-w-[40px] items-center justify-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activePage === 'admin'
                  ? 'border-sky-500 bg-sky-500 text-white'
                  : isAdmin || adminToken
                    ? 'border-sky-200 bg-sky-50 text-sky-700 hover:bg-sky-100'
                    : 'border-slate-200 bg-white text-slate-500 hover:text-slate-800 hover:bg-slate-50'
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Admin</span>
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
            aiKnowledge={activeAiKnowledge}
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
            maxPhotos={effectiveArchiveLimit}
            onPhotosChange={setArchivePhotos}
          />
        )}

        {activePage === 'portfolio' && (
          <PortfolioStudioPage
            lang={lang}
            profile={profile}
            archivePhotos={archivePhotos}
            aiKnowledge={activeAiKnowledge}
            onProfileChange={handleProfileChange}
          />
        )}

        {activePage === 'plans' && (
          <PlansPage
            lang={lang}
            premiumConfig={premiumConfig}
            userProfile={userProfile}
            isEffectivePremium={isEffectivePremium}
            firebaseUser={firebaseUser}
            onSignInGoogle={handleSignInGoogle}
            onRequestPremium={handleRequestPremium}
          />
        )}

        {activePage === 'admin' && (
          <AdminPage
            lang={lang}
            firebaseUser={firebaseUser}
            authReady={authReady}
            isAdmin={isAdmin}
            adminToken={adminToken}
            premiumConfig={premiumConfig}
            customOpportunities={customOpportunities}
            onAdminTokenChange={setAdminToken}
            onSignInGoogle={handleSignInGoogle}
            onSignOutGoogle={handleSignOutGoogle}
            onPremiumConfigSaved={setPremiumConfig}
            onKnowledgeChanged={refreshPublicFirestoreData}
            onCustomOpportunitiesChanged={refreshPublicFirestoreData}
            onBackToApp={() => setActivePage('discover')}
          />
        )}
      </main>

      {/* Mobile Fixed Bottom Navigation Bar (5 student tabs, <= 15% mobile height cap) */}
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

