import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import type {
  AppNotification,
  ChatMessage,
  College,
  CollegeRatings,
  CollegeReview,
  CommunityComment,
  CommunityPost,
  Conversation,
  CounsellingSession,
  EarningLedgerItem,
  ModerationReport,
  PaymentRecord,
  SubscriptionPlan,
  UserProfile,
  UserRole,
} from '../types.ts';
import {
  SEED_COLLEGES,
  SEED_COMMENTS,
  SEED_LEDGER,
  SEED_POSTS,
  SEED_REPORTS,
  SEED_REVIEWS,
  SEED_USERS,
} from './seedData.ts';

export interface StoredUser extends UserProfile {
  passwordHash?: string;
}

export interface DatabaseState {
  adminClaimHash?: string;
  users: StoredUser[];
  colleges: College[];
  reviews: CollegeReview[];
  posts: CommunityPost[];
  comments: CommunityComment[];
  conversations: Conversation[];
  messages: ChatMessage[];
  sessions: CounsellingSession[];
  bookmarks: Record<string, string[]>; // userId -> collegeIds
  savedPosts: Record<string, string[]>; // userId -> postIds
  ledger: EarningLedgerItem[];
  payments: PaymentRecord[];
  reports: ModerationReport[];
  notifications: AppNotification[];
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DATA_FILE = path.join(DATA_DIR, 'campus-unfiltered-db.json');

function createInitialState(): DatabaseState {
  return {
    users: structuredClone(SEED_USERS),
    colleges: structuredClone(SEED_COLLEGES),
    reviews: structuredClone(SEED_REVIEWS),
    posts: structuredClone(SEED_POSTS),
    comments: structuredClone(SEED_COMMENTS),
    conversations: [],
    messages: [],
    sessions: [],
    bookmarks: {},
    savedPosts: {},
    ledger: structuredClone(SEED_LEDGER),
    payments: [],
    reports: structuredClone(SEED_REPORTS),
    notifications: [],
  };
}

let state: DatabaseState = loadState();

function loadState(): DatabaseState {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const raw = fs.readFileSync(DATA_FILE, 'utf8');
      const parsed = JSON.parse(raw) as DatabaseState;
      if (parsed && Array.isArray(parsed.colleges) && Array.isArray(parsed.users)) {
        return parsed;
      }
    }
  } catch (err) {
    console.error('Failed to load persisted store, initializing fresh seed:', err);
  }
  const initial = createInitialState();
  saveState(initial);
  return initial;
}

function saveState(nextState: DatabaseState = state) {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmpFile = `${DATA_FILE}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(nextState, null, 2), 'utf8');
    fs.renameSync(tmpFile, DATA_FILE);
  } catch (err) {
    console.error('Failed to persist store:', err);
  }
}

export function sanitizeUser(user: StoredUser): UserProfile {
  const { passwordHash: _ignored, ...safe } = user;
  return safe;
}

export function getState(): DatabaseState {
  return state;
}

export function persist() {
  saveState(state);
}

export function newId(prefix: string): string {
  return `${prefix}-${crypto.randomBytes(6).toString('hex')}`;
}

export function computeInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'CU';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

const AVATAR_TONES = ['#1E3A8A', '#0F766E', '#4338CA', '#0369A1', '#7C3AED', '#B45309', '#15803D'];

export function pickAvatarTone(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return AVATAR_TONES[hash % AVATAR_TONES.length];
}

export function addNotification(
  userId: string,
  title: string,
  body: string,
  linkView: string
): AppNotification {
  const notif: AppNotification = {
    id: newId('notif'),
    userId,
    title,
    body,
    linkView,
    read: false,
    createdAt: new Date().toISOString(),
  };
  state.notifications.unshift(notif);
  if (state.notifications.length > 500) {
    state.notifications = state.notifications.slice(0, 500);
  }
  persist();
  return notif;
}

export function awardSeniorContribution(
  seniorId: string,
  type: EarningLedgerItem['type'],
  description: string,
  pointsDelta: number,
  amountInr: number
) {
  const user = state.users.find((u) => u.id === seniorId);
  if (!user || user.role !== 'senior') return;

  user.credibilityPoints = Math.max(0, user.credibilityPoints + pointsDelta);
  if (amountInr > 0) {
    user.totalEarningsInr += amountInr;
    user.availableBalanceInr += amountInr;
  }

  // Update achievement badges automatically based on real milestones
  const badges = new Set(user.badges);
  if (user.verificationStatus === 'verified') badges.add('Verified Campus ID');
  if (user.reviewsPublished >= 1) badges.add('Verified Reviewer');
  if (user.studentsHelped >= 5) badges.add('Active Mentor');
  if (user.credibilityPoints >= 500) badges.add('High Trust Score');
  if (user.credibilityPoints >= 1000) badges.add('Top 1% Mentor');
  user.badges = Array.from(badges);

  state.ledger.unshift({
    id: newId('led'),
    seniorId,
    type,
    description,
    pointsDelta,
    amountInr,
    status: 'credited',
    createdAt: new Date().toISOString(),
  });
  persist();
}

export function recomputeCollegeMetrics(collegeId: string) {
  const college = state.colleges.find((c) => c.id === collegeId);
  if (!college) return;

  const reviews = state.reviews.filter((r) => r.collegeId === collegeId);
  college.reviewCount = reviews.length;

  if (reviews.length > 0) {
    const keys: Array<keyof CollegeRatings> = [
      'placements',
      'academics',
      'campusLife',
      'faculty',
      'infrastructure',
      'roi',
    ];
    for (const k of keys) {
      const avg = reviews.reduce((sum, r) => sum + r.ratings[k], 0) / reviews.length;
      college.ratings[k] = Number(avg.toFixed(1));
    }
    const overallAvg = reviews.reduce((sum, r) => sum + r.overallRating, 0) / reviews.length;
    college.overallRating = Number(overallAvg.toFixed(1));
  }

  college.verifiedSeniorCount = state.users.filter(
    (u) => u.role === 'senior' && u.collegeId === collegeId && u.verificationStatus === 'verified'
  ).length;
  persist();
}

export function createUserAccount(input: {
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  collegeId?: string;
  branch?: string;
  batchYear?: number;
  bio?: string;
  expertise?: string[];
  sessionRateInr?: number;
}): StoredUser {
  const college = input.collegeId
    ? state.colleges.find((c) => c.id === input.collegeId)
    : undefined;

  const user: StoredUser = {
    id: newId(input.role === 'senior' ? 'sen' : input.role === 'admin' ? 'adm' : 'stu'),
    name: input.name.trim(),
    email: input.email.trim().toLowerCase(),
    passwordHash: input.passwordHash,
    role: input.role,
    initials: computeInitials(input.name),
    avatarTone: pickAvatarTone(input.email),
    subscriptionPlan: 'free',
    collegeId: college?.id,
    collegeName: college?.shortName,
    branch: input.branch?.trim() || (input.role === 'senior' ? 'Computer Science' : undefined),
    batchYear: input.batchYear || (input.role === 'senior' ? 2026 : undefined),
    bio:
      input.bio?.trim() ||
      (input.role === 'senior'
        ? 'Current student sharing candid campus experiences and placement guidance.'
        : 'Exploring Indian colleges with honest student perspectives.'),
    expertise:
      input.expertise && input.expertise.length > 0
        ? input.expertise
        : input.role === 'senior'
          ? ['Placements', 'Hostels', 'Academics']
          : [],
    verificationStatus: input.role === 'senior' ? 'pending' : 'unverified',
    credibilityPoints: input.role === 'senior' ? 100 : 0,
    rating: input.role === 'senior' ? 5.0 : 0,
    ratingCount: 0,
    studentsHelped: 0,
    reviewsPublished: 0,
    helpfulPercentage: 100,
    badges: input.role === 'senior' ? ['New Senior Contributor'] : [],
    sessionRateInr: input.sessionRateInr || 199,
    availabilitySlots:
      input.role === 'senior'
        ? ['Today, 8:00 PM IST', 'Tomorrow, 7:00 PM IST', 'Sat, 5:00 PM IST']
        : [],
    totalEarningsInr: 0,
    availableBalanceInr: 0,
    privacyAnonymousDefault: false,
    privacyShowEmail: false,
    isDemoSeed: false,
    createdAt: new Date().toISOString(),
  };

  state.users.push(user);
  persist();
  return user;
}

export function setAdminClaimHash(hash: string) {
  state.adminClaimHash = hash;
  persist();
}

export function upgradeSubscription(
  userId: string,
  plan: SubscriptionPlan,
  amountInr: number,
  method: string,
  gatewayOrderId: string,
  mode: 'razorpay_live' | 'razorpay_test'
): PaymentRecord | null {
  const user = state.users.find((u) => u.id === userId);
  if (!user) return null;

  user.subscriptionPlan = plan;
  const days = plan === 'premium' ? 90 : plan === 'monthly' ? 30 : 0;
  user.subscriptionExpiresAt =
    days > 0 ? new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString() : undefined;

  const payment: PaymentRecord = {
    id: newId('pay'),
    userId: user.id,
    userName: user.name,
    plan,
    amountInr,
    method,
    gatewayOrderId,
    mode,
    status: 'paid',
    createdAt: new Date().toISOString(),
  };

  state.payments.unshift(payment);
  addNotification(
    user.id,
    `Plan updated to ${plan === 'premium' ? 'Decision Pro' : plan === 'monthly' ? 'Explorer Monthly' : 'Free'}`,
    amountInr > 0
      ? `Payment of ₹${amountInr} confirmed (${gatewayOrderId}). Direct senior messaging is active.`
      : 'Your account has been switched to the Free plan.',
    'dashboard-student'
  );
  persist();
  return payment;
}
