export type Lang = 'ka' | 'en';

export type OpportunityCategory =
  | 'exchange'
  | 'art'
  | 'design'
  | 'law'
  | 'coding'
  | 'math_science'
  | 'literature'
  | 'universities'
  | 'competitions'
  | 'volunteering'
  | 'environment'
  | 'projects'
  | 'other';

export type SourcePlatform =
  | 'Instagram'
  | 'Facebook'
  | 'LinkedIn'
  | 'Official Website'
  | 'University Portal';

export interface Opportunity {
  id: string;
  titleKa: string;
  titleEn: string;
  descriptionKa: string;
  descriptionEn: string;
  organizer: string;
  organizerHandle: string;
  sourcePlatform: SourcePlatform;
  category: OpportunityCategory;
  location: string;
  deadline: string; // YYYY-MM-DD
  postedAt: string; // YYYY-MM-DD
  imageUrl: string;
  sourceUrl: string;
  isFree: boolean;
  isOpenDoorDay?: boolean;
  tags: string[];
  aiVerified?: boolean;
}

export interface ArchivePhoto {
  id: string;
  title: string;
  category: string;
  dateEarned: string;
  notes: string;
  dataUrl: string;
  createdAt: number;
}

export interface CaseStudyInput {
  id: string;
  title: string;
  problem: string;
  roleAndApproach: string;
  toolsUsed: string;
  measurableOutcome: string;
  linkedArchiveId?: string;
}

export interface PortfolioProfile {
  fullName: string;
  headline: string;
  targetRole: string;
  shortBio: string;
  skills: string;
  tools: string;
  awardsAndProof: string;
  email: string;
  linkedinUrl: string;
  githubOrLinks: string;
  education: string;
  languages: string;
  caseStudies: CaseStudyInput[];
}

export interface AuditAnswer {
  questionIndex: number;
  rating: 'strong' | 'developing' | 'missing';
  note: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
}

export type AppPage = 'discover' | 'saved' | 'archive' | 'portfolio' | 'plans' | 'admin';

export type UserRole = 'user' | 'admin';
export type PlanTier = 'free' | 'premium';
export type PremiumGateMode = 'standard' | 'promo_free_all' | 'waitlist_only';
export type AiKnowledgeType = 'ai_instruction' | 'opportunity_source' | 'faq_fact';

export interface UserProfileDoc {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  plan: PlanTier;
  premiumRequested: boolean;
  visitCount: number;
  totalSecondsSpent: number;
  lastActiveAtMs: number;
  createdAtMs: number;
  adminNotes?: string;
}

export interface UserSessionDoc {
  id: string;
  uid: string;
  dateISO: string;
  durationSeconds: number;
  lastPage: string;
  startedAtMs: number;
  updatedAtMs: number;
}

export interface AiKnowledgeEntry {
  id: string;
  type: AiKnowledgeType;
  title: string;
  content: string;
  sourceUrl: string;
  category: string;
  active: boolean;
  createdByUid: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface AdminMemberDoc {
  uid: string;
  email: string;
  addedBy: string;
  createdAtMs: number;
}

export interface PremiumConfig {
  mode: PremiumGateMode;
  premiumPriceKa: string;
  premiumPriceEn: string;
  freeArchiveLimit: number;
  premiumArchiveLimit: number;
  promoBannerKa: string;
  promoBannerEn: string;
  enableMotivationLetters: boolean;
  enableDeadlineAlerts: boolean;
  enableExpandedArchive: boolean;
  enableMentorReview: boolean;
  updatedByUid?: string;
  updatedAtMs?: number;
}

export interface SiteTelemetrySnapshot {
  totalSiteVisits: number;
  totalExternalRegistrations: number;
  uniqueVisitors: number;
  totalTrackedSeconds: number;
  dailyStats: Record<string, { visits: number; seconds: number; registrations: number }>;
  pageHits: Record<string, number>;
}

