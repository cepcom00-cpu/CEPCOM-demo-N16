import { useCallback, useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Activity,
  BarChart3,
  Clock,
  Crown,
  Link2,
  Lock,
  LogOut,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  ToggleLeft,
  ToggleRight,
  Trash2,
  Users,
} from 'lucide-react';
import { ADMIN_EMAIL } from '../firebase.ts';
import { CATEGORY_LIST } from '../i18n.ts';
import type {
  AiKnowledgeEntry,
  AiKnowledgeType,
  Lang,
  Opportunity,
  OpportunityCategory,
  PlanTier,
  PremiumConfig,
  PremiumGateMode,
  SiteTelemetrySnapshot,
  SourcePlatform,
  UserProfileDoc,
  UserSessionDoc,
} from '../types.ts';
import {
  adminCreateAiKnowledge,
  adminDeleteAiKnowledge,
  adminDeleteCustomOpportunity,
  adminFetchAllKnowledge,
  adminFetchAllUsers,
  adminFetchRecentSessions,
  adminPublishCustomOpportunity,
  adminSavePremiumConfig,
  adminToggleAiKnowledge,
  adminUpdateUserPlan,
} from '../utils/cepcomFirestore.ts';

interface AdminPageProps {
  lang: Lang;
  firebaseUser: User | null;
  authReady: boolean;
  isAdmin: boolean;
  adminToken: string | null;
  premiumConfig: PremiumConfig;
  customOpportunities: Opportunity[];
  onAdminTokenChange: (token: string | null) => void;
  onSignInGoogle: () => Promise<void>;
  onSignOutGoogle: () => Promise<void>;
  onPremiumConfigSaved: (next: PremiumConfig) => void;
  onKnowledgeChanged: () => Promise<void>;
  onCustomOpportunitiesChanged: () => Promise<void>;
  onBackToApp: () => void;
}

type AdminTab = 'analytics' | 'ai_feed' | 'users' | 'premium';

function formatDuration(totalSeconds: number, lang: Lang): string {
  const secs = Math.max(0, Math.round(totalSeconds));
  const hrs = Math.floor(secs / 3600);
  const mins = Math.floor((secs % 3600) / 60);
  const rem = secs % 60;
  if (hrs > 0) {
    return lang === 'ka' ? `${hrs} სთ ${mins} წთ` : `${hrs}h ${mins}m`;
  }
  if (mins > 0) {
    return lang === 'ka' ? `${mins} წთ ${rem} წმ` : `${mins}m ${rem}s`;
  }
  return lang === 'ka' ? `${rem} წმ` : `${rem}s`;
}

function getCategoryImage(cat: OpportunityCategory): string {
  const map: Record<OpportunityCategory, string> = {
    exchange: './src/assets/images/opp_exchange_europe_1797360492903.jpg',
    universities: './src/assets/images/opp_university_openday_1797360496453.jpg',
    coding: './src/assets/images/opp_coding_hackathon_1797360493269.jpg',
    design: './src/assets/images/opp_art_design_1797360493188.jpg',
    art: './src/assets/images/opp_art_design_1797360493188.jpg',
    law: './src/assets/images/hero_georgian_youth_1797360491872.jpg',
    math_science: './src/assets/images/opp_coding_hackathon_1797360493269.jpg',
    literature: './src/assets/images/opp_art_design_1797360493188.jpg',
    competitions: './src/assets/images/hero_georgian_youth_1797360491872.jpg',
    volunteering: './src/assets/images/opp_volunteering_eco_1797360492614.jpg',
    environment: './src/assets/images/opp_volunteering_eco_1797360492614.jpg',
    projects: './src/assets/images/hero_georgian_youth_1797360491872.jpg',
    other: './src/assets/images/opp_exchange_europe_1797360492903.jpg',
  };
  return map[cat] || './src/assets/images/opp_exchange_europe_1797360492903.jpg';
}

export function AdminPage({
  lang,
  firebaseUser,
  authReady,
  isAdmin,
  adminToken,
  premiumConfig,
  customOpportunities,
  onAdminTokenChange,
  onSignInGoogle,
  onSignOutGoogle,
  onPremiumConfigSaved,
  onKnowledgeChanged,
  onCustomOpportunitiesChanged,
  onBackToApp,
}: AdminPageProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('analytics');
  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Email + Password Admin Login & First-Run Claim Status
  const [authStatus, setAuthStatus] = useState<{
    loaded: boolean;
    configuredViaEnv: boolean;
    isClaimed: boolean;
  }>({ loaded: false, configuredViaEnv: false, isClaimed: true });
  const [loginEmail, setLoginEmail] = useState(ADMIN_EMAIL);
  const [loginPassword, setLoginPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);

  // Admin datasets
  const [users, setUsers] = useState<UserProfileDoc[]>([]);
  const [sessions, setSessions] = useState<UserSessionDoc[]>([]);
  const [knowledgeList, setKnowledgeList] = useState<AiKnowledgeEntry[]>([]);
  const [telemetry, setTelemetry] = useState<SiteTelemetrySnapshot | null>(null);

  // Filters
  const [userSearch, setUserSearch] = useState('');
  const [userFilter, setUserFilter] = useState<'all' | 'premium' | 'requested'>('all');

  // AI Knowledge form
  const [kType, setKType] = useState<AiKnowledgeType>('ai_instruction');
  const [kTitle, setKTitle] = useState('');
  const [kCategory, setKCategory] = useState('all');
  const [kSourceUrl, setKSourceUrl] = useState('');
  const [kContent, setKContent] = useState('');

  // Custom Opportunity direct publish form
  const [showCustomOppForm, setShowCustomOppForm] = useState(false);
  const [oppTitleKa, setOppTitleKa] = useState('');
  const [oppTitleEn, setOppTitleEn] = useState('');
  const [oppDescKa, setOppDescKa] = useState('');
  const [oppDescEn, setOppDescEn] = useState('');
  const [oppOrganizer, setOppOrganizer] = useState('');
  const [oppPlatform, setOppPlatform] = useState<SourcePlatform>('Official Website');
  const [oppCategory, setOppCategory] = useState<OpportunityCategory>('exchange');
  const [oppLocation, setOppLocation] = useState('თბილისი · Tbilisi');
  const [oppDeadline, setOppDeadline] = useState('2027-02-15');
  const [oppSourceUrl, setOppSourceUrl] = useState('https://');
  const [aiExtractUrl, setAiExtractUrl] = useState('');

  // Premium Config Draft
  const [configDraft, setConfigDraft] = useState<PremiumConfig>(premiumConfig);

  useEffect(() => {
    setConfigDraft(premiumConfig);
  }, [premiumConfig]);

  const hasAdminAccess = Boolean(adminToken) || isAdmin;

  const getActiveAuthToken = useCallback(async (): Promise<string | null> => {
    if (adminToken) return adminToken;
    if (firebaseUser && isAdmin) {
      return firebaseUser.getIdToken();
    }
    return null;
  }, [adminToken, firebaseUser, isAdmin]);

  useEffect(() => {
    let active = true;
    fetch('/api/admin/auth/status')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { configuredViaEnv?: boolean; isClaimed?: boolean } | null) => {
        if (!active || !data) return;
        setAuthStatus({
          loaded: true,
          configuredViaEnv: Boolean(data.configuredViaEnv),
          isClaimed: Boolean(data.isClaimed),
        });
      })
      .catch(() => {
        if (active) setAuthStatus({ loaded: true, configuredViaEnv: false, isClaimed: true });
      });
    return () => {
      active = false;
    };
  }, []);

  const loadAdminDashboard = useCallback(async () => {
    const token = await getActiveAuthToken();
    if (!token) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      let mergedKnowledge: AiKnowledgeEntry[] = [];

      if (firebaseUser && isAdmin) {
        const [uList, sList, kList] = await Promise.all([
          adminFetchAllUsers(),
          adminFetchRecentSessions(),
          adminFetchAllKnowledge(),
        ]);
        setUsers(uList);
        setSessions(sList);
        mergedKnowledge = kList;
      }

      try {
        const res = await fetch('/api/admin/telemetry', {
          headers: { Authorization: `Bearer ${token}` },
        });
        const ct = res.headers.get('content-type') || '';
        if (res.status === 401 || res.status === 403) {
          onAdminTokenChange(null);
          throw new Error(
            lang === 'ka'
              ? 'ადმინის სესია ამოიწურა — გთხოვთ თავიდან შეხვიდეთ.'
              : 'Admin session expired — please sign in again.'
          );
        }
        if (res.ok && ct.includes('application/json')) {
          const data = (await res.json()) as {
            telemetry?: SiteTelemetrySnapshot;
            adminStore?: {
              aiKnowledge?: AiKnowledgeEntry[];
              premiumConfig?: PremiumConfig;
            };
          };
          if (data.telemetry) setTelemetry(data.telemetry);
          if (data.adminStore?.aiKnowledge && mergedKnowledge.length === 0) {
            mergedKnowledge = data.adminStore.aiKnowledge;
          }
          if (data.adminStore?.premiumConfig && !isAdmin) {
            setConfigDraft(data.adminStore.premiumConfig);
          }
        }
      } catch (innerErr) {
        if (innerErr instanceof Error && innerErr.message.includes('session')) {
          throw innerErr;
        }
      }

      setKnowledgeList(mergedKnowledge);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load admin data.');
    } finally {
      setLoading(false);
    }
  }, [firebaseUser, isAdmin, getActiveAuthToken, onAdminTokenChange, lang]);

  useEffect(() => {
    if (hasAdminAccess && (authReady || Boolean(adminToken))) {
      void loadAdminDashboard();
    }
  }, [hasAdminAccess, authReady, adminToken, loadAdminDashboard]);

  // Computed Analytics Metrics
  const analytics = useMemo(() => {
    const googleUserCount = users.length;
    const externalRegs = telemetry?.totalExternalRegistrations || 0;
    const totalRegistered = Math.max(googleUserCount, googleUserCount + externalRegs);

    const googleVisits = users.reduce((sum, u) => sum + u.visitCount, 0);
    const totalVisits = Math.max(googleVisits, telemetry?.totalSiteVisits || 0);

    const googleSeconds = users.reduce((sum, u) => sum + u.totalSecondsSpent, 0);
    const totalSeconds = Math.max(googleSeconds, telemetry?.totalTrackedSeconds || 0);

    const avgSessionSeconds =
      sessions.length > 0
        ? Math.round(
            sessions.reduce((sum, s) => sum + s.durationSeconds, 0) / sessions.length
          )
        : totalVisits > 0
          ? Math.round(totalSeconds / totalVisits)
          : 0;

    const premiumUsersCount = users.filter((u) => u.plan === 'premium').length;
    const pendingRequestsCount = users.filter(
      (u) => u.premiumRequested && u.plan !== 'premium'
    ).length;

    const todayISO = new Date().toISOString().slice(0, 10);
    const todayStartMs = new Date(`${todayISO}T00:00:00`).getTime();
    const activeTodayCount = users.filter((u) => u.lastActiveAtMs >= todayStartMs).length;

    // 7-day trend combining server telemetry + Firestore sessions
    const days: Array<{ date: string; visits: number; minutes: number }> = [];
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const iso = d.toISOString().slice(0, 10);
      const serverDay = telemetry?.dailyStats?.[iso];
      const fsDaySessions = sessions.filter((s) => s.dateISO === iso);
      const fsSeconds = fsDaySessions.reduce((acc, s) => acc + s.durationSeconds, 0);
      const visits = Math.max(serverDay?.visits || 0, fsDaySessions.length);
      const secs = Math.max(serverDay?.seconds || 0, fsSeconds);
      days.push({
        date: iso.slice(5),
        visits,
        minutes: Math.round(secs / 60),
      });
    }

    return {
      totalRegistered,
      googleUserCount,
      externalRegs,
      totalVisits,
      totalSeconds,
      avgSessionSeconds,
      premiumUsersCount,
      pendingRequestsCount,
      activeTodayCount,
      days,
      pageHits: telemetry?.pageHits || {},
    };
  }, [users, sessions, telemetry]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users.filter((u) => {
      if (userFilter === 'premium' && u.plan !== 'premium') return false;
      if (userFilter === 'requested' && (!u.premiumRequested || u.plan === 'premium')) return false;
      if (!q) return true;
      return (
        u.email.toLowerCase().includes(q) ||
        u.displayName.toLowerCase().includes(q) ||
        u.uid.toLowerCase().includes(q)
      );
    });
  }, [users, userSearch, userFilter]);

  const handleAddKnowledge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasAdminAccess || !kTitle.trim() || !kContent.trim()) return;
    setLoading(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const token = await getActiveAuthToken();
      if (token) {
        const res = await fetch('/api/admin/knowledge', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            type: kType,
            title: kTitle,
            content: kContent,
            sourceUrl: kSourceUrl,
            category: kCategory,
          }),
        });
        if (!res.ok) {
          const errData = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(errData.error || 'Failed to save knowledge.');
        }
      }
      if (firebaseUser && isAdmin) {
        await adminCreateAiKnowledge(firebaseUser.uid, {
          type: kType,
          title: kTitle,
          content: kContent,
          sourceUrl: kSourceUrl,
          category: kCategory,
        });
      }
      setKTitle('');
      setKSourceUrl('');
      setKContent('');
      await Promise.all([loadAdminDashboard(), onKnowledgeChanged()]);
      setStatusMsg(
        lang === 'ka'
          ? 'ახალი ინფორმაცია დაემატა AI-ის ცოდნის ბაზაში.'
          : 'New knowledge entry saved to the AI knowledge base.'
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save knowledge.');
    } finally {
      setLoading(false);
    }
  };

  const handleToggleKnowledge = async (entry: AiKnowledgeEntry) => {
    setLoading(true);
    try {
      const token = await getActiveAuthToken();
      if (token && entry.id.startsWith('srv-')) {
        await fetch(`/api/admin/knowledge/${encodeURIComponent(entry.id)}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ active: !entry.active }),
        });
      } else if (firebaseUser && isAdmin) {
        await adminToggleAiKnowledge(entry.id, !entry.active);
      }
      await Promise.all([loadAdminDashboard(), onKnowledgeChanged()]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Update failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteKnowledge = async (id: string) => {
    setLoading(true);
    try {
      const token = await getActiveAuthToken();
      if (token && id.startsWith('srv-')) {
        await fetch(`/api/admin/knowledge/${encodeURIComponent(id)}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        });
      } else if (firebaseUser && isAdmin) {
        await adminDeleteAiKnowledge(id);
      }
      await Promise.all([loadAdminDashboard(), onKnowledgeChanged()]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Delete failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleAiExtractUrl = async () => {
    if (!hasAdminAccess || !aiExtractUrl.trim()) return;
    setLoading(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/opportunities/renew', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sourceUrl: aiExtractUrl.trim(),
          aiKnowledge: knowledgeList.filter((k) => k.active),
        }),
      });
      const ct = res.headers.get('content-type') || '';
      if (!ct.includes('application/json')) {
        throw new Error(
          lang === 'ka'
            ? 'URL-დან AI ამოღებისთვის გაუშვით Node სერვერი (npm run dev).'
            : 'Run the Node server (npm run dev) to extract opportunities from URLs.'
        );
      }
      const data = (await res.json()) as { added?: Opportunity[]; error?: string };
      if (!res.ok) throw new Error(data.error || 'Extraction failed');

      const added = data.added || [];
      const token = await getActiveAuthToken();
      for (const item of added) {
        if (token) {
          await fetch('/api/admin/opportunities', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify(item),
          });
        }
        if (firebaseUser && isAdmin) {
          await adminPublishCustomOpportunity(firebaseUser.uid, {
            titleKa: item.titleKa,
            titleEn: item.titleEn,
            descriptionKa: item.descriptionKa,
            descriptionEn: item.descriptionEn,
            organizer: item.organizer,
            organizerHandle: item.organizerHandle,
            sourcePlatform: item.sourcePlatform,
            category: item.category,
            location: item.location,
            deadline: item.deadline,
            postedAt: item.postedAt,
            imageUrl: item.imageUrl,
            sourceUrl: item.sourceUrl,
            isFree: item.isFree,
            isOpenDoorDay: Boolean(item.isOpenDoorDay),
            tags: item.tags,
          });
        }
      }
      setAiExtractUrl('');
      await onCustomOpportunitiesChanged();
      setStatusMsg(
        added.length > 0
          ? lang === 'ka'
            ? `AI-მ წაიკითხა ბმული და გამოაქვეყნა ${added.length} შესაძლებლობა.`
            : `AI extracted and published ${added.length} opportunity to the live feed.`
          : lang === 'ka'
            ? 'ბმულზე აქტიური ვადა ვერ მოიძებნა (ან ვადაგასულია).'
            : 'No active non-expired opportunity found at that link.'
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Extraction failed.');
    } finally {
      setLoading(false);
    }
  };

  const handlePublishCustomOpp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasAdminAccess || !oppTitleKa.trim() || !oppDescKa.trim()) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const todayISO = new Date().toISOString().slice(0, 10);
      const payload = {
        titleKa: oppTitleKa.trim(),
        titleEn: (oppTitleEn || oppTitleKa).trim(),
        descriptionKa: oppDescKa.trim(),
        descriptionEn: (oppDescEn || oppDescKa).trim(),
        organizer: oppOrganizer.trim() || 'CEPCOM Partner',
        organizerHandle: '@cepcom.ge',
        sourcePlatform: oppPlatform,
        category: oppCategory,
        location: oppLocation.trim() || 'თბილისი',
        deadline: oppDeadline,
        postedAt: todayISO,
        imageUrl: getCategoryImage(oppCategory),
        sourceUrl: oppSourceUrl.startsWith('http') ? oppSourceUrl : 'https://youthagency.gov.ge/',
        isFree: true,
        isOpenDoorDay: oppCategory === 'universities',
        tags: [oppCategory, 'Admin Verified'],
      };
      const token = await getActiveAuthToken();
      if (token) {
        const res = await fetch('/api/admin/opportunities', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(payload),
        });
        if (!res.ok) {
          const errData = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(errData.error || 'Publish failed.');
        }
      }
      if (firebaseUser && isAdmin) {
        await adminPublishCustomOpportunity(firebaseUser.uid, payload);
      }
      setOppTitleKa('');
      setOppTitleEn('');
      setOppDescKa('');
      setOppDescEn('');
      setOppOrganizer('');
      setShowCustomOppForm(false);
      await onCustomOpportunitiesChanged();
      setStatusMsg(
        lang === 'ka'
          ? 'ახალი შესაძლებლობა გამოქვეყნდა ლენტში ყველა მომხმარებლისთვის.'
          : 'Opportunity published to the live feed for all students.'
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Publish failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteCustomOpp = async (oppId: string) => {
    setLoading(true);
    try {
      const token = await getActiveAuthToken();
      if (token && oppId.startsWith('srv-')) {
        await fetch(`/api/admin/opportunities/${encodeURIComponent(oppId)}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        });
      }
      if (firebaseUser && isAdmin && oppId.startsWith('fs-')) {
        await adminDeleteCustomOpportunity(oppId);
      }
      await onCustomOpportunitiesChanged();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Delete failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleUpdatePlan = async (targetUser: UserProfileDoc, nextPlan: PlanTier) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      await adminUpdateUserPlan(targetUser.uid, nextPlan);
      await loadAdminDashboard();
      setStatusMsg(
        lang === 'ka'
          ? `${targetUser.email} განახლდა: ${nextPlan.toUpperCase()}`
          : `Updated ${targetUser.email} to ${nextPlan.toUpperCase()}`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update plan.');
    } finally {
      setLoading(false);
    }
  };

  const handleSavePremiumConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasAdminAccess) return;
    setLoading(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const token = await getActiveAuthToken();
      if (token) {
        const res = await fetch('/api/admin/premium', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(configDraft),
        });
        if (!res.ok) {
          const errData = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(errData.error || 'Failed to save Premium config.');
        }
      }
      if (firebaseUser && isAdmin) {
        await adminSavePremiumConfig(firebaseUser.uid, configDraft);
      }
      onPremiumConfigSaved(configDraft);
      setStatusMsg(
        lang === 'ka'
          ? 'პრემიუმ ვერსიის პარამეტრები შენახულია და გააქტიურებულია.'
          : 'Premium configuration saved and live across the platform.'
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save Premium config.');
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setAuthSubmitting(true);
    try {
      const isSetupMode = !authStatus.isClaimed && !authStatus.configuredViaEnv;
      if (isSetupMode) {
        if (loginPassword.length < 8) {
          throw new Error(
            lang === 'ka'
              ? 'პაროლი უნდა შეიცავდეს მინიმუმ 8 სიმბოლოს.'
              : 'Password must be at least 8 characters.'
          );
        }
        if (loginPassword !== confirmPassword) {
          throw new Error(
            lang === 'ka' ? 'პაროლები არ ემთხვევა.' : 'Passwords do not match.'
          );
        }
        const res = await fetch('/api/admin/auth/claim', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: loginEmail.trim(),
            password: loginPassword,
          }),
        });
        const data = (await res.json()) as { token?: string; error?: string };
        if (!res.ok || !data.token) {
          throw new Error(data.error || 'Admin password setup failed.');
        }
        setAuthStatus((prev) => ({ ...prev, isClaimed: true }));
        setLoginPassword('');
        setConfirmPassword('');
        onAdminTokenChange(data.token);
        return;
      }

      const res = await fetch('/api/admin/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: loginEmail.trim(),
          password: loginPassword,
        }),
      });
      const data = (await res.json()) as { token?: string; error?: string };
      if (res.status === 412) {
        setAuthStatus((prev) => ({ ...prev, isClaimed: false }));
        throw new Error(data.error || 'Please set up admin password first.');
      }
      if (!res.ok || !data.token) {
        throw new Error(data.error || 'Invalid credentials.');
      }
      setLoginPassword('');
      onAdminTokenChange(data.token);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleFullAdminSignOut = async () => {
    onAdminTokenChange(null);
    if (firebaseUser) {
      await onSignOutGoogle();
    }
  };

  // ==================== AUTHENTICATION & ACCESS GATE ====================
  if (!authReady && !authStatus.loaded) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center text-sm text-slate-500">
        {lang === 'ka' ? 'იტვირთება...' : 'Checking authentication...'}
      </div>
    );
  }

  if (!hasAdminAccess) {
    const isSetupMode = authStatus.loaded && !authStatus.isClaimed && !authStatus.configuredViaEnv;
    const wrongGoogleSignedIn =
      Boolean(firebaseUser) && firebaseUser?.email?.toLowerCase() !== ADMIN_EMAIL;

    return (
      <div className="mx-auto max-w-md px-4 py-12">
        <div className="rounded-3xl border border-sky-200 bg-white p-7 sm:p-8 shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-50 text-sky-600">
            <Lock className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-center text-2xl font-bold text-slate-900">
            {isSetupMode
              ? lang === 'ka'
                ? 'ადმინის პაროლის დაყენება'
                : 'Claim Admin Access'
              : lang === 'ka'
                ? 'CEPCOM ადმინ პანელი'
                : 'CEPCOM Admin Login'}
          </h1>
          <p className="mt-2 text-center text-xs leading-relaxed text-slate-600">
            {isSetupMode
              ? lang === 'ka'
                ? `ადმინისტრატორის შესვლა ნებადართულია მხოლოდ მეილით ${ADMIN_EMAIL}. დააყენეთ ადმინის პაროლი პირველ შესვლაზე.`
                : `Restricted to ${ADMIN_EMAIL}. Set your admin password to activate this console.`
              : lang === 'ka'
                ? `შესვლა ნებადართულია მხოლოდ ადმინისტრატორის მეილით (${ADMIN_EMAIL}) და პაროლით.`
                : `Restricted exclusively to ${ADMIN_EMAIL}.`}
          </p>

          {wrongGoogleSignedIn && (
            <div className="mt-4 rounded-xl border border-pink-200 bg-pink-50 p-3 text-xs text-pink-800">
              <div className="flex items-start gap-2">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-pink-600" />
                <div>
                  {lang === 'ka'
                    ? `Google-ით შესული ხართ როგორც ${firebaseUser?.email}, რასაც ადმინის უფლება არ აქვს.`
                    : `Signed into Google as ${firebaseUser?.email}, which is not an admin account.`}
                </div>
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
              {errorMsg}
            </div>
          )}

          <form onSubmit={handlePasswordAuthSubmit} className="mt-5 space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                {lang === 'ka' ? 'ადმინის მეილი' : 'Admin Email'}
              </label>
              <input
                type="email"
                required
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder={ADMIN_EMAIL}
                className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 px-3.5 text-sm text-slate-900 focus:border-sky-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                {lang === 'ka' ? 'პაროლი' : 'Password'}
              </label>
              <input
                type="password"
                required
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="••••••••••••"
                className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 px-3.5 text-sm text-slate-900 focus:border-sky-400 focus:outline-none"
              />
            </div>

            {isSetupMode && (
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  {lang === 'ka' ? 'გაიმეორეთ პაროლი' : 'Confirm Password'}
                </label>
                <input
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 px-3.5 text-sm text-slate-900 focus:border-sky-400 focus:outline-none"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={authSubmitting}
              className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-sky-500 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-sky-600 disabled:opacity-60 cursor-pointer"
            >
              <ShieldCheck className="h-4 w-4" />
              <span>
                {authSubmitting
                  ? lang === 'ka'
                    ? 'მოწმდება...'
                    : 'Verifying...'
                  : isSetupMode
                    ? lang === 'ka'
                      ? 'პაროლის დაყენება და შესვლა'
                      : 'Set Password & Enter Admin'
                    : lang === 'ka'
                      ? 'შესვლა ადმინ პანელში'
                      : 'Sign In to Admin'}
              </span>
            </button>
          </form>

          <div className="my-4 flex items-center gap-3 text-[11px] text-slate-400">
            <div className="h-px flex-1 bg-slate-200" />
            <span>{lang === 'ka' ? 'ან' : 'or'}</span>
            <div className="h-px flex-1 bg-slate-200" />
          </div>

          <button
            type="button"
            onClick={() => void onSignInGoogle()}
            className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 cursor-pointer"
          >
            <span>
              {lang === 'ka'
                ? `Google-ით შესვლა (${ADMIN_EMAIL})`
                : `Sign in with Google (${ADMIN_EMAIL})`}
            </span>
          </button>

          <button
            type="button"
            onClick={onBackToApp}
            className="mt-3 w-full rounded-xl py-2 text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
          >
            {lang === 'ka' ? 'დაბრუნება პლატფორმაზე' : 'Back to Platform'}
          </button>
        </div>
      </div>
    );
  }

  const maxDayVisits = Math.max(1, ...analytics.days.map((d) => d.visits));

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 lg:flex-row lg:items-end">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-600">
            <ShieldCheck className="h-4 w-4" />
            <span>{ADMIN_EMAIL}</span>
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            {lang === 'ka' ? 'CEPCOM ადმინ კონსოლი' : 'CEPCOM Admin Console'}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {lang === 'ka'
              ? 'მომხმარებლების სტატისტიკა, AI ცოდნის მართვა და პრემიუმ ვერსიის კონტროლი.'
              : 'User registrations, visit & time-spent analytics, AI knowledge feed, and Premium controls.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadAdminDashboard()}
            disabled={loading}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{lang === 'ka' ? 'განახლება' : 'Refresh'}</span>
          </button>
          <button
            type="button"
            onClick={() => void handleFullAdminSignOut()}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-pink-200 bg-pink-50 px-3.5 py-2 text-xs font-semibold text-pink-700 hover:bg-pink-100 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>{lang === 'ka' ? 'ადმინიდან გასვლა' : 'Sign Out'}</span>
          </button>
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="mt-6 grid grid-cols-2 gap-1.5 rounded-2xl bg-slate-100 p-1.5 sm:inline-grid sm:grid-cols-4">
        <button
          type="button"
          onClick={() => setActiveTab('analytics')}
          className={`flex min-h-[42px] items-center justify-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
            activeTab === 'analytics'
              ? 'bg-white text-sky-700 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <BarChart3 className="h-4 w-4" />
          <span>{lang === 'ka' ? 'ანალიტიკა' : 'Analytics'}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('ai_feed')}
          className={`flex min-h-[42px] items-center justify-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
            activeTab === 'ai_feed'
              ? 'bg-white text-pink-700 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Sparkles className="h-4 w-4" />
          <span>{lang === 'ka' ? 'AI ცოდნა და ლენტი' : 'Feed AI'}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('users')}
          className={`flex min-h-[42px] items-center justify-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
            activeTab === 'users'
              ? 'bg-white text-sky-700 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Users className="h-4 w-4" />
          <span>
            {lang === 'ka' ? 'მომხმარებლები' : 'Users'} ({users.length})
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('premium')}
          className={`flex min-h-[42px] items-center justify-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
            activeTab === 'premium'
              ? 'bg-white text-pink-700 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Crown className="h-4 w-4" />
          <span>{lang === 'ka' ? 'პრემიუმ კონტროლი' : 'Premium'}</span>
        </button>
      </div>

      {(statusMsg || errorMsg) && (
        <div
          className={`mt-4 rounded-xl px-4 py-3 text-xs font-medium ${
            errorMsg
              ? 'border border-red-200 bg-red-50 text-red-700'
              : 'border border-sky-200 bg-sky-50 text-sky-800'
          }`}
        >
          {errorMsg || statusMsg}
        </div>
      )}

      {/* TAB 1: ANALYTICS */}
      {activeTab === 'analytics' && (
        <div className="mt-6 space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-sky-200 bg-white p-5">
              <div className="flex items-center justify-between text-xs font-semibold text-sky-600">
                <span>{lang === 'ka' ? 'რეგისტრირებული' : 'Registered Users'}</span>
                <Users className="h-4 w-4" />
              </div>
              <p className="mt-2 font-mono text-3xl font-bold text-slate-900 tabular-nums">
                {analytics.totalRegistered}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {lang === 'ka'
                  ? `Google: ${analytics.googleUserCount} · ფორმით: ${analytics.externalRegs}`
                  : `Google: ${analytics.googleUserCount} · Link Reg: ${analytics.externalRegs}`}
              </p>
            </div>

            <div className="rounded-2xl border border-pink-200 bg-white p-5">
              <div className="flex items-center justify-between text-xs font-semibold text-pink-600">
                <span>{lang === 'ka' ? 'საიტის ვიზიტები' : 'Site Usage / Visits'}</span>
                <Activity className="h-4 w-4" />
              </div>
              <p className="mt-2 font-mono text-3xl font-bold text-slate-900 tabular-nums">
                {analytics.totalVisits}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {lang === 'ka'
                  ? `დღეს აქტიური: ${analytics.activeTodayCount} მომხმარებელი`
                  : `Active today: ${analytics.activeTodayCount} users`}
              </p>
            </div>

            <div className="rounded-2xl border border-sky-200 bg-white p-5">
              <div className="flex items-center justify-between text-xs font-semibold text-sky-600">
                <span>{lang === 'ka' ? 'საშუალო დრო სესიაზე' : 'Avg Time Spent'}</span>
                <Clock className="h-4 w-4" />
              </div>
              <p className="mt-2 font-mono text-3xl font-bold text-slate-900 tabular-nums">
                {formatDuration(analytics.avgSessionSeconds, lang)}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {lang === 'ka'
                  ? `სულ გატარებული: ${formatDuration(analytics.totalSeconds, lang)}`
                  : `Total tracked: ${formatDuration(analytics.totalSeconds, lang)}`}
              </p>
            </div>

            <div className="rounded-2xl border border-pink-200 bg-white p-5">
              <div className="flex items-center justify-between text-xs font-semibold text-pink-600">
                <span>{lang === 'ka' ? 'პრემიუმ სტატუსი' : 'Premium Overview'}</span>
                <Crown className="h-4 w-4" />
              </div>
              <p className="mt-2 font-mono text-3xl font-bold text-slate-900 tabular-nums">
                {analytics.premiumUsersCount}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {lang === 'ka'
                  ? `მოლოდინშია: ${analytics.pendingRequestsCount} მოთხოვნა`
                  : `Pending requests: ${analytics.pendingRequestsCount}`}
              </p>
            </div>
          </div>

          {/* 7-Day Frequency + Page Breakdown */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-7">
              <h2 className="text-base font-bold text-slate-900">
                {lang === 'ka'
                  ? 'ბოლო 7 დღის ვიზიტები და გატარებული დრო'
                  : 'Last 7 Days Visits & Time Spent'}
              </h2>
              <div className="mt-6 grid grid-cols-7 items-end gap-2 sm:gap-4">
                {analytics.days.map((d) => {
                  const pct = Math.max(8, Math.round((d.visits / maxDayVisits) * 100));
                  return (
                    <div key={d.date} className="flex flex-col items-center gap-2">
                      <span className="font-mono text-[11px] font-semibold text-slate-700 tabular-nums">
                        {d.visits}
                      </span>
                      <div className="flex h-36 w-full items-end rounded-xl bg-slate-50 p-1">
                        <div
                          className="w-full rounded-lg bg-sky-500 transition-all"
                          style={{ height: `${pct}%` }}
                        />
                      </div>
                      <div className="text-center">
                        <p className="font-mono text-[11px] text-slate-600">{d.date}</p>
                        <p className="font-mono text-[10px] text-pink-600 tabular-nums">
                          {d.minutes}m
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-5">
              <h2 className="text-base font-bold text-slate-900">
                {lang === 'ka' ? 'გვერდების გამოყენების სიხშირე' : 'Most Visited Sections'}
              </h2>
              <div className="mt-5 space-y-3.5">
                {(['discover', 'portfolio', 'archive', 'saved', 'plans'] as const).map((pg) => {
                  const hits = analytics.pageHits[pg] || 0;
                  const maxHits = Math.max(1, ...Object.values(analytics.pageHits));
                  const pct = Math.min(100, Math.round((hits / maxHits) * 100));
                  return (
                    <div key={pg}>
                      <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
                        <span className="capitalize">{pg}</span>
                        <span className="font-mono text-slate-500 tabular-nums">{hits}</span>
                      </div>
                      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full ${
                            pg === 'portfolio' || pg === 'saved' ? 'bg-pink-500' : 'bg-sky-500'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: GIVE AI NEW INFORMATION & FEED OPPORTUNITIES */}
      {activeTab === 'ai_feed' && (
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-6">
            {/* Form: Feed AI Knowledge */}
            <form
              onSubmit={handleAddKnowledge}
              className="rounded-2xl border border-sky-200 bg-white p-6 space-y-4"
            >
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  {lang === 'ka'
                    ? 'მიეცი AI-ს ახალი ინფორმაცია'
                    : 'Give AI New Information'}
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  {lang === 'ka'
                    ? 'აქ დამატებული ინსტრუქციები, ბმულები და ფაქტები ავტომატურად გამოიყენება AI ძიებაში, ლენტის განახლებაში და პორტფოლიო ასისტენტში.'
                    : 'Instructions, priority sources, and facts added here automatically guide AI Search, Feed Renewal, and the Portfolio Assistant.'}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    {lang === 'ka' ? 'ტიპი' : 'Type'}
                  </label>
                  <select
                    value={kType}
                    onChange={(e) => setKType(e.target.value as AiKnowledgeType)}
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
                  >
                    <option value="ai_instruction">
                      {lang === 'ka' ? 'AI ინსტრუქცია / პრიორიტეტი' : 'AI Instruction / Rule'}
                    </option>
                    <option value="opportunity_source">
                      {lang === 'ka' ? 'ახალი წყარო / პროგრამა' : 'Opportunity Source'}
                    </option>
                    <option value="faq_fact">
                      {lang === 'ka' ? 'ფაქტი / სტიპენდიის დეტალი' : 'Fact / Scholarship Detail'}
                    </option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    {lang === 'ka' ? 'კატეგორია' : 'Category'}
                  </label>
                  <select
                    value={kCategory}
                    onChange={(e) => setKCategory(e.target.value)}
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
                  >
                    <option value="all">{lang === 'ka' ? 'ყველა' : 'All'}</option>
                    {CATEGORY_LIST.map((c) => (
                      <option key={c.id} value={c.id}>
                        {lang === 'ka' ? c.labelKa : c.labelEn}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  {lang === 'ka' ? 'სათაური *' : 'Title *'}
                </label>
                <input
                  type="text"
                  required
                  value={kTitle}
                  onChange={(e) => setKTitle(e.target.value)}
                  placeholder={
                    lang === 'ka'
                      ? 'მაგ. თსუ 2027 გაზაფხულის სტიპენდიების პრიორიტეტი'
                      : 'e.g. TSU Spring 2027 Exchange Priority'
                  }
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 px-3 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  {lang === 'ka' ? 'წყაროს ლინკი (არასავალდებულო)' : 'Source URL (optional)'}
                </label>
                <input
                  type="url"
                  value={kSourceUrl}
                  onChange={(e) => setKSourceUrl(e.target.value)}
                  placeholder="https://..."
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 px-3 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  {lang === 'ka' ? 'ინფორმაცია AI-სთვის *' : 'Information for AI *'}
                </label>
                <textarea
                  rows={4}
                  required
                  value={kContent}
                  onChange={(e) => setKContent(e.target.value)}
                  placeholder={
                    lang === 'ka'
                      ? 'დაწერე ახალი პროგრამის დეტალები, ვადები, ვისთვისაა და რაზე გაამახვილოს AI-მ ყურადღება...'
                      : 'Write details, deadlines, eligibility, or instructions for the AI agent...'
                  }
                  className="mt-1 w-full rounded-xl border border-slate-200 p-3 text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-sky-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-sky-600 disabled:opacity-60 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>{lang === 'ka' ? 'AI-სთვის დამატება' : 'Add to AI Knowledge'}</span>
              </button>
            </form>

            {/* Quick URL Extractor + Custom Opportunity Publish */}
            <div className="rounded-2xl border border-pink-200 bg-white p-6 space-y-4">
              <h3 className="text-base font-bold text-slate-900">
                {lang === 'ka'
                  ? 'ბმულიდან ან ხელით შესაძლებლობის გამოქვეყნება'
                  : 'Publish Live Opportunity (AI URL or Direct)'}
              </h3>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="url"
                  value={aiExtractUrl}
                  onChange={(e) => setAiExtractUrl(e.target.value)}
                  placeholder="https://..."
                  className="min-h-[42px] flex-1 rounded-xl border border-slate-200 px-3 text-sm"
                />
                <button
                  type="button"
                  disabled={loading || !aiExtractUrl.trim()}
                  onClick={() => void handleAiExtractUrl()}
                  className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-pink-500 px-4 py-2 text-xs font-semibold text-white hover:bg-pink-600 disabled:opacity-50 whitespace-nowrap cursor-pointer"
                >
                  <Link2 className="h-4 w-4" />
                  <span>{lang === 'ka' ? 'AI-ით დამატება' : 'AI Extract & Publish'}</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setShowCustomOppForm((v) => !v)}
                className="text-xs font-semibold text-sky-600 hover:underline cursor-pointer"
              >
                {showCustomOppForm
                  ? lang === 'ka'
                    ? 'ფორმის დამალვა'
                    : 'Hide manual form'
                  : lang === 'ka'
                    ? '+ ხელით შეავსე ახალი პოსტი ლენტისთვის'
                    : '+ Publish opportunity manually'}
              </button>

              {showCustomOppForm && (
                <form onSubmit={handlePublishCustomOpp} className="space-y-3 border-t border-slate-100 pt-4">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <input
                      type="text"
                      required
                      value={oppTitleKa}
                      onChange={(e) => setOppTitleKa(e.target.value)}
                      placeholder={lang === 'ka' ? 'სათაური ქართულად *' : 'Georgian Title *'}
                      className="min-h-[40px] rounded-xl border border-slate-200 px-3 text-sm"
                    />
                    <input
                      type="text"
                      value={oppTitleEn}
                      onChange={(e) => setOppTitleEn(e.target.value)}
                      placeholder="English Title"
                      className="min-h-[40px] rounded-xl border border-slate-200 px-3 text-sm"
                    />
                  </div>
                  <textarea
                    rows={2}
                    required
                    value={oppDescKa}
                    onChange={(e) => setOppDescKa(e.target.value)}
                    placeholder={lang === 'ka' ? 'აღწერა ქართულად *' : 'Georgian Description *'}
                    className="w-full rounded-xl border border-slate-200 p-2.5 text-sm"
                  />
                  <textarea
                    rows={2}
                    value={oppDescEn}
                    onChange={(e) => setOppDescEn(e.target.value)}
                    placeholder="English Description"
                    className="w-full rounded-xl border border-slate-200 p-2.5 text-sm"
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <input
                      type="text"
                      value={oppOrganizer}
                      onChange={(e) => setOppOrganizer(e.target.value)}
                      placeholder={lang === 'ka' ? 'ორგანიზაცია' : 'Organizer'}
                      className="min-h-[40px] rounded-xl border border-slate-200 px-3 text-sm"
                    />
                    <select
                      value={oppCategory}
                      onChange={(e) => setOppCategory(e.target.value as OpportunityCategory)}
                      className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 text-sm"
                    >
                      {CATEGORY_LIST.map((c) => (
                        <option key={c.id} value={c.id}>
                          {lang === 'ka' ? c.labelKa : c.labelEn}
                        </option>
                      ))}
                    </select>
                    <input
                      type="date"
                      required
                      value={oppDeadline}
                      onChange={(e) => setOppDeadline(e.target.value)}
                      className="min-h-[40px] rounded-xl border border-slate-200 px-3 font-mono text-sm"
                    />
                    <select
                      value={oppPlatform}
                      onChange={(e) => setOppPlatform(e.target.value as SourcePlatform)}
                      className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 text-sm"
                    >
                      <option value="Official Website">Official Website</option>
                      <option value="Instagram">Instagram</option>
                      <option value="Facebook">Facebook</option>
                      <option value="LinkedIn">LinkedIn</option>
                      <option value="University Portal">University Portal</option>
                    </select>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <input
                      type="text"
                      value={oppLocation}
                      onChange={(e) => setOppLocation(e.target.value)}
                      placeholder="Location"
                      className="min-h-[40px] rounded-xl border border-slate-200 px-3 text-sm"
                    />
                    <input
                      type="url"
                      required
                      value={oppSourceUrl}
                      onChange={(e) => setOppSourceUrl(e.target.value)}
                      placeholder="https://..."
                      className="min-h-[40px] rounded-xl border border-slate-200 px-3 text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="min-h-[42px] w-full rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
                  >
                    {lang === 'ka' ? 'გამოქვეყნება ლენტში' : 'Publish to Feed'}
                  </button>
                </form>
              )}
            </div>
          </div>

          {/* Right column: Active AI Knowledge + Published Custom Opportunities */}
          <div className="space-y-6 lg:col-span-6">
            <div className="rounded-2xl border border-slate-200 bg-white p-6">
              <h3 className="text-base font-bold text-slate-900">
                {lang === 'ka' ? 'AI ცოდნის ბაზა' : 'AI Knowledge Entries'} ({knowledgeList.length})
              </h3>
              <div className="mt-4 space-y-3">
                {knowledgeList.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    {lang === 'ka'
                      ? 'ჯერ ჩანაწერები არ არის. დაამატე პირველი ინსტრუქცია ან წყარო.'
                      : 'No entries yet. Add your first AI instruction or source link.'}
                  </p>
                ) : (
                  knowledgeList.map((entry) => (
                    <div
                      key={entry.id}
                      className={`rounded-xl border p-3.5 ${
                        entry.active
                          ? 'border-sky-200 bg-sky-50/40'
                          : 'border-slate-200 bg-slate-50 opacity-70'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <span className="font-mono text-[10px] font-semibold uppercase text-sky-700">
                            {entry.type} · {entry.category}
                          </span>
                          <h4 className="text-sm font-bold text-slate-900">{entry.title}</h4>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => void handleToggleKnowledge(entry)}
                            className="rounded-lg p-1.5 text-slate-600 hover:bg-white cursor-pointer"
                            title={entry.active ? 'Disable' : 'Enable'}
                          >
                            {entry.active ? (
                              <ToggleRight className="h-5 w-5 text-sky-600" />
                            ) : (
                              <ToggleLeft className="h-5 w-5 text-slate-400" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteKnowledge(entry.id)}
                            className="rounded-lg p-1.5 text-pink-600 hover:bg-white cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                        {entry.content}
                      </p>
                      {entry.sourceUrl && (
                        <a
                          href={entry.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-1.5 inline-block truncate max-w-full text-[11px] font-medium text-sky-600 hover:underline"
                        >
                          {entry.sourceUrl}
                        </a>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6">
              <h3 className="text-base font-bold text-slate-900">
                {lang === 'ka' ? 'ადმინის გამოქვეყნებული პოსტები' : 'Admin-Published Feed Items'} (
                {customOpportunities.length})
              </h3>
              <div className="mt-4 space-y-2.5">
                {customOpportunities.map((opp) => (
                  <div
                    key={opp.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">
                        {lang === 'ka' ? opp.titleKa : opp.titleEn}
                      </p>
                      <p className="font-mono text-[11px] text-slate-500">
                        {opp.category} · {opp.deadline}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleDeleteCustomOpp(opp.id)}
                      className="rounded-lg p-1.5 text-pink-600 hover:bg-pink-50 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: REGISTERED USERS & ENGAGEMENT */}
      {activeTab === 'users' && (
        <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <input
              type="text"
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder={
                lang === 'ka' ? 'ძიება ელფოსტით ან სახელით...' : 'Search by email or name...'
              }
              className="min-h-[42px] w-full rounded-xl border border-slate-200 px-3.5 text-sm sm:max-w-xs"
            />
            <div className="flex flex-wrap gap-1.5">
              {(['all', 'premium', 'requested'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setUserFilter(f)}
                  className={`rounded-xl px-3 py-2 text-xs font-semibold cursor-pointer ${
                    userFilter === f
                      ? 'bg-sky-500 text-white'
                      : 'border border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {f === 'all'
                    ? lang === 'ka'
                      ? 'ყველა'
                      : 'All'
                    : f === 'premium'
                      ? 'Premium'
                      : lang === 'ka'
                        ? 'მოთხოვნები'
                        : 'Upgrade Requests'}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-5 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-3 pr-4 font-semibold">{lang === 'ka' ? 'მომხმარებელი' : 'User'}</th>
                  <th className="py-3 pr-4 font-semibold">{lang === 'ka' ? 'ვიზიტები' : 'Visits'}</th>
                  <th className="py-3 pr-4 font-semibold">{lang === 'ka' ? 'დრო' : 'Time Spent'}</th>
                  <th className="py-3 pr-4 font-semibold">{lang === 'ka' ? 'გეგმა' : 'Plan'}</th>
                  <th className="py-3 font-semibold">{lang === 'ka' ? 'მართვა' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredUsers.map((u) => (
                  <tr key={u.uid} className="hover:bg-slate-50/70">
                    <td className="py-3 pr-4">
                      <p className="font-semibold text-slate-900">{u.displayName}</p>
                      <p className="text-slate-500">{u.email}</p>
                      {u.premiumRequested && u.plan !== 'premium' && (
                        <span className="mt-0.5 inline-block text-[11px] font-semibold text-pink-600">
                          {lang === 'ka' ? 'ითხოვს პრემიუმს' : 'Requested Premium'}
                        </span>
                      )}
                    </td>
                    <td className="py-3 pr-4 font-mono tabular-nums text-slate-700">
                      {u.visitCount}
                    </td>
                    <td className="py-3 pr-4 font-mono tabular-nums text-slate-700">
                      {formatDuration(u.totalSecondsSpent, lang)}
                    </td>
                    <td className="py-3 pr-4">
                      <span
                        className={`font-semibold ${
                          u.plan === 'premium' ? 'text-pink-600' : 'text-sky-600'
                        }`}
                      >
                        {u.plan.toUpperCase()}
                      </span>
                    </td>
                    <td className="py-3">
                      <div className="flex flex-wrap gap-1.5">
                        {u.plan === 'free' ? (
                          <button
                            type="button"
                            onClick={() => void handleUpdatePlan(u, 'premium')}
                            className="rounded-lg bg-pink-500 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-pink-600 cursor-pointer"
                          >
                            {lang === 'ka' ? 'პრემიუმის ჩართვა' : 'Grant Premium'}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void handleUpdatePlan(u, 'free')}
                            className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                          >
                            {lang === 'ka' ? 'უფასოზე დაბრუნება' : 'Set Free'}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredUsers.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-500">
                      {lang === 'ka'
                        ? 'Google-ით შესული მომხმარებლები ჯერ არ მოიძებნა.'
                        : 'No Google-signed-in users found yet.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: PREMIUM VERSION CONTROL */}
      {activeTab === 'premium' && (
        <form
          onSubmit={handleSavePremiumConfig}
          className="mt-6 rounded-2xl border border-pink-200 bg-white p-6 space-y-6"
        >
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              {lang === 'ka'
                ? 'პრემიუმ ვერსიის გლობალური კონტროლი'
                : 'Global Premium Version Controls'}
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              {lang === 'ka'
                ? 'მართე ფასები, არქივის ფოტოების ლიმიტი, პრომო აქციები და პრემიუმ ფუნქციების ხელმისაწვდომობა.'
                : 'Control Premium pricing, archive photo limits, promo unlocks, and active Premium features live.'}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {(
              [
                {
                  id: 'standard',
                  ka: 'სტანდარტული (Free + Premium)',
                  en: 'Standard (Free + Paid Premium)',
                },
                {
                  id: 'promo_free_all',
                  ka: 'პრომო: პრემიუმი უფასოდ ყველასთვის',
                  en: 'Promo: Unlock Premium Free for All',
                },
                {
                  id: 'waitlist_only',
                  ka: 'მხოლოდ მოლოდინის სია',
                  en: 'Waitlist Only (Pause Upgrades)',
                },
              ] as Array<{ id: PremiumGateMode; ka: string; en: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setConfigDraft({ ...configDraft, mode: opt.id })}
                className={`rounded-xl border p-4 text-left text-xs font-semibold transition-colors cursor-pointer ${
                  configDraft.mode === opt.id
                    ? 'border-pink-500 bg-pink-50 text-pink-800'
                    : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                {lang === 'ka' ? opt.ka : opt.en}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                {lang === 'ka' ? 'პრემიუმ ფასი (KA)' : 'Premium Price (KA)'}
              </label>
              <input
                type="text"
                value={configDraft.premiumPriceKa}
                onChange={(e) =>
                  setConfigDraft({ ...configDraft, premiumPriceKa: e.target.value })
                }
                className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                {lang === 'ka' ? 'პრემიუმ ფასი (EN)' : 'Premium Price (EN)'}
              </label>
              <input
                type="text"
                value={configDraft.premiumPriceEn}
                onChange={(e) =>
                  setConfigDraft({ ...configDraft, premiumPriceEn: e.target.value })
                }
                className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                {lang === 'ka' ? 'უფასო არქივის ლიმიტი' : 'Free Archive Limit'}
              </label>
              <input
                type="number"
                min={1}
                max={500}
                value={configDraft.freeArchiveLimit}
                onChange={(e) =>
                  setConfigDraft({
                    ...configDraft,
                    freeArchiveLimit: Number(e.target.value || 50),
                  })
                }
                className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 px-3 font-mono text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                {lang === 'ka' ? 'პრემიუმ არქივის ლიმიტი' : 'Premium Archive Limit'}
              </label>
              <input
                type="number"
                min={50}
                max={5000}
                value={configDraft.premiumArchiveLimit}
                onChange={(e) =>
                  setConfigDraft({
                    ...configDraft,
                    premiumArchiveLimit: Number(e.target.value || 500),
                  })
                }
                className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 px-3 font-mono text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                {lang === 'ka' ? 'პრომო განცხადება (ქართ.)' : 'Promo Banner (KA)'}
              </label>
              <input
                type="text"
                value={configDraft.promoBannerKa}
                onChange={(e) =>
                  setConfigDraft({ ...configDraft, promoBannerKa: e.target.value })
                }
                placeholder={
                  lang === 'ka'
                    ? 'მაგ. დეკემბრის ბოლომდე პირველი თვე -50%'
                    : 'Optional Georgian banner...'
                }
                className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                {lang === 'ka' ? 'პრომო განცხადება (ინგ.)' : 'Promo Banner (EN)'}
              </label>
              <input
                type="text"
                value={configDraft.promoBannerEn}
                onChange={(e) =>
                  setConfigDraft({ ...configDraft, promoBannerEn: e.target.value })
                }
                placeholder="Optional English banner..."
                className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 px-3 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {(
              [
                {
                  key: 'enableExpandedArchive',
                  ka: 'გაფართოებული არქივი (500+ ფოტო)',
                  en: 'Expanded Archive Capacity',
                },
                {
                  key: 'enableDeadlineAlerts',
                  ka: '48-საათიანი ვადების შეტყობინებები',
                  en: '48h Smart Deadline Alerts',
                },
                {
                  key: 'enableMotivationLetters',
                  ka: 'AI სამოტივაციო წერილების მორგება',
                  en: 'AI Motivation Letter Tailoring',
                },
                {
                  key: 'enableMentorReview',
                  ka: '1-on-1 მენტორის პორტფოლიოს განხილვა',
                  en: '1-on-1 Mentor Portfolio Review',
                },
              ] as const
            ).map((feat) => (
              <label
                key={feat.key}
                className="flex items-center justify-between rounded-xl border border-slate-200 px-4 py-3 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                <span>{lang === 'ka' ? feat.ka : feat.en}</span>
                <input
                  type="checkbox"
                  checked={configDraft[feat.key]}
                  onChange={(e) =>
                    setConfigDraft({ ...configDraft, [feat.key]: e.target.checked })
                  }
                  className="h-4 w-4 accent-pink-500"
                />
              </label>
            ))}
          </div>

          <button
            type="submit"
            disabled={loading}
            className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-pink-500 px-6 py-3 text-sm font-semibold text-white hover:bg-pink-600 disabled:opacity-60 cursor-pointer"
          >
            <Crown className="h-4 w-4" />
            <span>{lang === 'ka' ? 'პრემიუმ პარამეტრების შენახვა' : 'Save Premium Settings'}</span>
          </button>
        </form>
      )}
    </div>
  );
}
