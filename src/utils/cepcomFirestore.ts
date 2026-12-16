import type { User } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { ADMIN_EMAIL, db, handleFirestoreError, OperationType } from '../firebase.ts';
import type {
  AdminMemberDoc,
  AiKnowledgeEntry,
  AiKnowledgeType,
  Opportunity,
  PlanTier,
  PremiumConfig,
  UserProfileDoc,
  UserRole,
  UserSessionDoc,
} from '../types.ts';

export const DEFAULT_PREMIUM_CONFIG: PremiumConfig = {
  mode: 'standard',
  premiumPriceKa: '19 ₾ / თვე',
  premiumPriceEn: '19 GEL / mo',
  freeArchiveLimit: 50,
  premiumArchiveLimit: 500,
  promoBannerKa: '',
  promoBannerEn: '',
  enableMotivationLetters: true,
  enableDeadlineAlerts: true,
  enableExpandedArchive: true,
  enableMentorReview: true,
};

function toMillis(val: unknown): number {
  if (!val) return Date.now();
  if (typeof val === 'number') return val;
  if (typeof val === 'object' && val !== null && 'toMillis' in val) {
    const fn = (val as { toMillis?: () => number }).toMillis;
    if (typeof fn === 'function') return fn();
  }
  return Date.now();
}

export async function checkIsAdminUser(user: User | null): Promise<boolean> {
  if (!user || !user.emailVerified || !user.email) return false;
  return user.email.trim().toLowerCase() === ADMIN_EMAIL;
}

export async function syncSignedInUserProfile(
  user: User,
  incrementVisit: boolean
): Promise<UserProfileDoc | null> {
  if (!user.emailVerified || !user.email) return null;
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      const payload = {
        uid: user.uid,
        email: user.email.slice(0, 200),
        displayName: (user.displayName || user.email.split('@')[0] || 'Student').slice(0, 120),
        role: 'user' as UserRole,
        plan: 'free' as PlanTier,
        premiumRequested: false,
        visitCount: 1,
        totalSecondsSpent: 0,
        lastActiveAt: serverTimestamp(),
        createdAt: serverTimestamp(),
      };
      await setDoc(ref, payload);
      return {
        uid: payload.uid,
        email: payload.email,
        displayName: payload.displayName,
        role: payload.role,
        plan: payload.plan,
        premiumRequested: false,
        visitCount: 1,
        totalSecondsSpent: 0,
        lastActiveAtMs: Date.now(),
        createdAtMs: Date.now(),
      };
    }

    const data = existing.data();
    if (incrementVisit) {
      await updateDoc(ref, {
        visitCount: increment(1),
        lastActiveAt: serverTimestamp(),
        displayName: (user.displayName || data.displayName || 'Student').slice(0, 120),
      });
    }

    return {
      uid: String(data.uid || user.uid),
      email: String(data.email || user.email),
      displayName: String(data.displayName || 'Student'),
      role: (data.role === 'admin' ? 'admin' : 'user') as UserRole,
      plan: (data.plan === 'premium' ? 'premium' : 'free') as PlanTier,
      premiumRequested: Boolean(data.premiumRequested),
      visitCount: Number(data.visitCount || 1) + (incrementVisit ? 1 : 0),
      totalSecondsSpent: Number(data.totalSecondsSpent || 0),
      lastActiveAtMs: Date.now(),
      createdAtMs: toMillis(data.createdAt),
      adminNotes: typeof data.adminNotes === 'string' ? data.adminNotes : undefined,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function recordUserEngagement(
  uid: string,
  sessionId: string,
  dateISO: string,
  totalSessionSeconds: number,
  deltaSeconds: number,
  lastPage: string,
  sessionCreated: boolean
): Promise<boolean> {
  const safeDelta = Math.max(0, Math.min(300, Math.round(deltaSeconds)));
  const safeTotal = Math.max(0, Math.min(86400, Math.round(totalSessionSeconds)));
  const safePage = (lastPage || 'discover').slice(0, 40);

  const sessionPath = `user_sessions/${sessionId}`;
  try {
    const sessionRef = doc(db, 'user_sessions', sessionId);
    if (!sessionCreated) {
      await setDoc(sessionRef, {
        uid,
        dateISO,
        durationSeconds: safeTotal,
        lastPage: safePage,
        startedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(sessionRef, {
        durationSeconds: safeTotal,
        lastPage: safePage,
        updatedAt: serverTimestamp(),
      });
    }

    if (safeDelta > 0) {
      await updateDoc(doc(db, 'users', uid), {
        totalSecondsSpent: increment(safeDelta),
        lastActiveAt: serverTimestamp(),
      });
    }
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, sessionPath);
  }
}

export async function requestUserPremiumUpgrade(uid: string): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      premiumRequested: true,
      lastActiveAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchPublicPremiumConfig(): Promise<PremiumConfig> {
  const path = 'app_config/premium';
  try {
    const snap = await getDoc(doc(db, 'app_config', 'premium'));
    if (!snap.exists()) return DEFAULT_PREMIUM_CONFIG;
    const d = snap.data();
    return {
      mode:
        d.mode === 'promo_free_all' || d.mode === 'waitlist_only' ? d.mode : 'standard',
      premiumPriceKa: String(d.premiumPriceKa || DEFAULT_PREMIUM_CONFIG.premiumPriceKa),
      premiumPriceEn: String(d.premiumPriceEn || DEFAULT_PREMIUM_CONFIG.premiumPriceEn),
      freeArchiveLimit: Number(d.freeArchiveLimit || DEFAULT_PREMIUM_CONFIG.freeArchiveLimit),
      premiumArchiveLimit: Number(
        d.premiumArchiveLimit || DEFAULT_PREMIUM_CONFIG.premiumArchiveLimit
      ),
      promoBannerKa: String(d.promoBannerKa || ''),
      promoBannerEn: String(d.promoBannerEn || ''),
      enableMotivationLetters: d.enableMotivationLetters !== false,
      enableDeadlineAlerts: d.enableDeadlineAlerts !== false,
      enableExpandedArchive: d.enableExpandedArchive !== false,
      enableMentorReview: d.enableMentorReview !== false,
      updatedByUid: typeof d.updatedByUid === 'string' ? d.updatedByUid : undefined,
      updatedAtMs: toMillis(d.updatedAt),
    };
  } catch {
    return DEFAULT_PREMIUM_CONFIG;
  }
}

export async function fetchActiveAiKnowledge(): Promise<AiKnowledgeEntry[]> {
  const path = 'ai_knowledge';
  try {
    const q = query(collection(db, path), where('active', '==', true), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        type: (data.type || 'ai_instruction') as AiKnowledgeType,
        title: String(data.title || ''),
        content: String(data.content || ''),
        sourceUrl: String(data.sourceUrl || ''),
        category: String(data.category || 'all'),
        active: Boolean(data.active),
        createdByUid: String(data.createdByUid || ''),
        createdAtMs: toMillis(data.createdAt),
        updatedAtMs: toMillis(data.updatedAt),
      };
    });
  } catch {
    return [];
  }
}

export async function fetchCustomOpportunities(): Promise<Opportunity[]> {
  const path = 'custom_opportunities';
  try {
    const q = query(collection(db, path), limit(60));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: `fs-${d.id}`,
        titleKa: String(data.titleKa || ''),
        titleEn: String(data.titleEn || ''),
        descriptionKa: String(data.descriptionKa || ''),
        descriptionEn: String(data.descriptionEn || ''),
        organizer: String(data.organizer || 'CEPCOM'),
        organizerHandle: String(data.organizerHandle || '@cepcom.ge'),
        sourcePlatform: (data.sourcePlatform || 'Official Website') as Opportunity['sourcePlatform'],
        category: (data.category || 'other') as Opportunity['category'],
        location: String(data.location || 'თბილისი'),
        deadline: String(data.deadline || ''),
        postedAt: String(data.postedAt || ''),
        imageUrl: String(data.imageUrl || './src/assets/images/opp_exchange_europe_1797360492903.jpg'),
        sourceUrl: String(data.sourceUrl || 'https://youthagency.gov.ge/'),
        isFree: Boolean(data.isFree),
        isOpenDoorDay: Boolean(data.isOpenDoorDay),
        tags: Array.isArray(data.tags) ? data.tags.map(String) : [],
        aiVerified: true,
      };
    });
  } catch {
    return [];
  }
}

// ==================== ADMIN ONLY OPERATIONS ====================

export async function adminFetchAllUsers(): Promise<UserProfileDoc[]> {
  const path = 'users';
  try {
    const snap = await getDocs(query(collection(db, path), limit(250)));
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          uid: String(data.uid || d.id),
          email: String(data.email || ''),
          displayName: String(data.displayName || 'Student'),
          role: (data.role === 'admin' ? 'admin' : 'user') as UserRole,
          plan: (data.plan === 'premium' ? 'premium' : 'free') as PlanTier,
          premiumRequested: Boolean(data.premiumRequested),
          visitCount: Number(data.visitCount || 0),
          totalSecondsSpent: Number(data.totalSecondsSpent || 0),
          lastActiveAtMs: toMillis(data.lastActiveAt),
          createdAtMs: toMillis(data.createdAt),
          adminNotes: typeof data.adminNotes === 'string' ? data.adminNotes : undefined,
        };
      })
      .sort((a, b) => b.lastActiveAtMs - a.lastActiveAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminFetchRecentSessions(): Promise<UserSessionDoc[]> {
  const path = 'user_sessions';
  try {
    const snap = await getDocs(query(collection(db, path), limit(300)));
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        uid: String(data.uid || ''),
        dateISO: String(data.dateISO || ''),
        durationSeconds: Number(data.durationSeconds || 0),
        lastPage: String(data.lastPage || 'discover'),
        startedAtMs: toMillis(data.startedAt),
        updatedAtMs: toMillis(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminFetchAllKnowledge(): Promise<AiKnowledgeEntry[]> {
  const path = 'ai_knowledge';
  try {
    const snap = await getDocs(query(collection(db, path), limit(150)));
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          type: (data.type || 'ai_instruction') as AiKnowledgeType,
          title: String(data.title || ''),
          content: String(data.content || ''),
          sourceUrl: String(data.sourceUrl || ''),
          category: String(data.category || 'all'),
          active: Boolean(data.active),
          createdByUid: String(data.createdByUid || ''),
          createdAtMs: toMillis(data.createdAt),
          updatedAtMs: toMillis(data.updatedAt),
        };
      })
      .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminCreateAiKnowledge(
  uid: string,
  input: {
    type: AiKnowledgeType;
    title: string;
    content: string;
    sourceUrl: string;
    category: string;
  }
): Promise<void> {
  const path = 'ai_knowledge';
  try {
    await addDoc(collection(db, path), {
      type: input.type,
      title: input.title.trim().slice(0, 180),
      content: input.content.trim().slice(0, 4000),
      sourceUrl: input.sourceUrl.trim().slice(0, 500),
      category: (input.category || 'all').slice(0, 40),
      active: true,
      createdByUid: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function adminToggleAiKnowledge(id: string, active: boolean): Promise<void> {
  const path = `ai_knowledge/${id}`;
  try {
    await updateDoc(doc(db, 'ai_knowledge', id), {
      active,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminDeleteAiKnowledge(id: string): Promise<void> {
  const path = `ai_knowledge/${id}`;
  try {
    await deleteDoc(doc(db, 'ai_knowledge', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function adminPublishCustomOpportunity(
  uid: string,
  opp: Omit<Opportunity, 'id' | 'aiVerified'>
): Promise<void> {
  const path = 'custom_opportunities';
  try {
    await addDoc(collection(db, path), {
      titleKa: opp.titleKa.trim().slice(0, 240),
      titleEn: opp.titleEn.trim().slice(0, 240),
      descriptionKa: opp.descriptionKa.trim().slice(0, 2000),
      descriptionEn: opp.descriptionEn.trim().slice(0, 2000),
      organizer: opp.organizer.trim().slice(0, 160),
      organizerHandle: opp.organizerHandle.trim().slice(0, 80),
      sourcePlatform: opp.sourcePlatform,
      category: opp.category,
      location: opp.location.trim().slice(0, 120),
      deadline: opp.deadline.slice(0, 10),
      postedAt: opp.postedAt.slice(0, 10),
      imageUrl: opp.imageUrl.slice(0, 500),
      sourceUrl: opp.sourceUrl.trim().slice(0, 500),
      isFree: Boolean(opp.isFree),
      isOpenDoorDay: Boolean(opp.isOpenDoorDay),
      tags: opp.tags.slice(0, 4).map((t) => String(t).slice(0, 40)),
      createdByUid: uid,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function adminDeleteCustomOpportunity(oppId: string): Promise<void> {
  const cleanId = oppId.startsWith('fs-') ? oppId.slice(3) : oppId;
  const path = `custom_opportunities/${cleanId}`;
  try {
    await deleteDoc(doc(db, 'custom_opportunities', cleanId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function adminUpdateUserPlan(
  targetUid: string,
  plan: PlanTier,
  role?: UserRole,
  adminNotes?: string
): Promise<void> {
  const path = `users/${targetUid}`;
  try {
    const patch: Record<string, unknown> = {
      plan,
      premiumRequested: false,
    };
    if (role) patch.role = role;
    if (typeof adminNotes === 'string') patch.adminNotes = adminNotes.slice(0, 500);
    await updateDoc(doc(db, 'users', targetUid), patch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminSavePremiumConfig(
  adminUid: string,
  config: PremiumConfig
): Promise<void> {
  const path = 'app_config/premium';
  try {
    await setDoc(doc(db, 'app_config', 'premium'), {
      mode: config.mode,
      premiumPriceKa: config.premiumPriceKa.trim().slice(0, 40) || '19 ₾ / თვე',
      premiumPriceEn: config.premiumPriceEn.trim().slice(0, 40) || '19 GEL / mo',
      freeArchiveLimit: Math.max(1, Math.min(500, Math.round(config.freeArchiveLimit))),
      premiumArchiveLimit: Math.max(50, Math.min(5000, Math.round(config.premiumArchiveLimit))),
      promoBannerKa: config.promoBannerKa.trim().slice(0, 300),
      promoBannerEn: config.promoBannerEn.trim().slice(0, 300),
      enableMotivationLetters: Boolean(config.enableMotivationLetters),
      enableDeadlineAlerts: Boolean(config.enableDeadlineAlerts),
      enableExpandedArchive: Boolean(config.enableExpandedArchive),
      enableMentorReview: Boolean(config.enableMentorReview),
      updatedByUid: adminUid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function adminFetchAdminList(): Promise<AdminMemberDoc[]> {
  const path = 'admins';
  try {
    const snap = await getDocs(query(collection(db, path), limit(50)));
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        uid: String(data.uid || d.id),
        email: String(data.email || ''),
        addedBy: String(data.addedBy || ''),
        createdAtMs: toMillis(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminGrantAdminAccess(
  targetUid: string,
  email: string,
  addedByUid: string
): Promise<void> {
  const path = `admins/${targetUid}`;
  try {
    await setDoc(doc(db, 'admins', targetUid), {
      uid: targetUid,
      email: email.slice(0, 200),
      addedBy: addedByUid,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function adminRevokeAdminAccess(targetUid: string): Promise<void> {
  const path = `admins/${targetUid}`;
  try {
    await deleteDoc(doc(db, 'admins', targetUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
