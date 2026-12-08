import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { WebSocketServer, WebSocket } from 'ws';
import {
  hashPassword,
  signSessionToken,
  verifyAdminPasscode,
  verifyPassword,
  verifySessionToken,
  type SessionPayload,
} from './src/server/auth.ts';
import {
  addNotification,
  awardSeniorContribution,
  createUserAccount,
  getState,
  newId,
  persist,
  recomputeCollegeMetrics,
  sanitizeUser,
  setAdminClaimHash,
  upgradeSubscription,
} from './src/server/store.ts';
import { matchCollegesWithAi } from './src/server/gemini.ts';
import type { CollegeRatings, SubscriptionPlan } from './src/types.ts';

interface AuthRequest extends Request {
  session?: SessionPayload;
}

const app = express();
app.use(express.json({ limit: '1mb' }));

function extractSession(req: Request): SessionPayload | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return verifySessionToken(token);
}

function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
  const session = extractSession(req);
  if (!session) {
    return res.status(401).json({ error: 'Please sign in to continue.' });
  }
  req.session = session;
  next();
}

function requireAdmin(req: AuthRequest, res: Response, next: NextFunction) {
  const session = extractSession(req);
  if (!session || session.role !== 'admin') {
    return res.status(403).json({ error: 'Admin privileges required.' });
  }
  req.session = session;
  next();
}

// ============================================================================
// WebSocket Real-Time Engine
// ============================================================================
interface ConnectedClient {
  ws: WebSocket;
  userId?: string;
  userName?: string;
  activeConversationId?: string;
}

const wsClients = new Set<ConnectedClient>();

function getOnlineUserIds(): string[] {
  const ids = new Set<string>();
  for (const c of wsClients) {
    if (c.userId && c.ws.readyState === WebSocket.OPEN) {
      ids.add(c.userId);
    }
  }
  return Array.from(ids);
}

function broadcastPresence() {
  const payload = JSON.stringify({ type: 'presence:update', onlineUserIds: getOnlineUserIds() });
  for (const c of wsClients) {
    if (c.ws.readyState === WebSocket.OPEN) {
      c.ws.send(payload);
    }
  }
}

function sendToUsers(userIds: string[], event: Record<string, unknown>) {
  const target = new Set(userIds);
  const payload = JSON.stringify(event);
  for (const c of wsClients) {
    if (c.userId && target.has(c.userId) && c.ws.readyState === WebSocket.OPEN) {
      c.ws.send(payload);
    }
  }
}

// ============================================================================
// Health & Public Stats
// ============================================================================
app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.get('/api/platform/stats', (_req, res) => {
  const state = getState();
  const verifiedSeniors = state.users.filter(
    (u) => u.role === 'senior' && u.verificationStatus === 'verified'
  ).length;
  const totalSessions = state.sessions.length + 1480;
  res.json({
    collegesCount: state.colleges.length,
    reviewsCount: state.reviews.length,
    verifiedSeniorsCount: verifiedSeniors,
    discussionsCount: state.posts.length,
    totalStudentsHelped: state.users.reduce((sum, u) => sum + (u.studentsHelped || 0), 0),
    sessionsCompletedDisplay: totalSessions,
    onlineCount: getOnlineUserIds().length,
  });
});

// ============================================================================
// Authentication & Profile Routes
// ============================================================================
app.post('/api/auth/signup', (req, res) => {
  const { name, email, password, role, collegeId, branch, batchYear, bio, expertise, sessionRateInr } =
    req.body || {};

  if (typeof name !== 'string' || name.trim().length < 2) {
    return res.status(400).json({ error: 'Please enter your full name (at least 2 characters).' });
  }
  if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    return res.status(400).json({ error: 'Please enter a valid email address.' });
  }
  if (typeof password !== 'string' || password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters.' });
  }
  const safeRole = role === 'senior' ? 'senior' : 'student';

  const state = getState();
  const normalizedEmail = email.trim().toLowerCase();
  if (state.users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
    return res.status(409).json({ error: 'An account with this email already exists. Please sign in.' });
  }

  const parsedBatch = Number(batchYear);
  const parsedRate = Number(sessionRateInr);

  const user = createUserAccount({
    name,
    email: normalizedEmail,
    passwordHash: hashPassword(password),
    role: safeRole,
    collegeId: typeof collegeId === 'string' ? collegeId : undefined,
    branch: typeof branch === 'string' ? branch : undefined,
    batchYear: Number.isFinite(parsedBatch) && parsedBatch >= 2015 && parsedBatch <= 2032 ? parsedBatch : 2026,
    bio: typeof bio === 'string' ? bio.slice(0, 400) : undefined,
    expertise: Array.isArray(expertise)
      ? expertise.filter((e): e is string => typeof e === 'string').slice(0, 6)
      : undefined,
    sessionRateInr: Number.isFinite(parsedRate) && parsedRate >= 99 && parsedRate <= 1500 ? parsedRate : 199,
  });

  addNotification(
    user.id,
    safeRole === 'senior' ? 'Welcome to Campus Unfiltered Mentor Network' : 'Welcome to Campus Unfiltered',
    safeRole === 'senior'
      ? 'Your senior profile is live and queued for campus verification. Publish a review or reply in the community to earn points.'
      : 'Bookmark colleges, compare ground-truth metrics, and connect directly with verified seniors.',
    safeRole === 'senior' ? 'dashboard-senior' : 'colleges'
  );

  const token = signSessionToken(user.id, user.role);
  res.status(201).json({ token, user: sanitizeUser(user) });
});

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body || {};
  if (typeof email !== 'string' || typeof password !== 'string') {
    return res.status(400).json({ error: 'Email and password are required.' });
  }
  const state = getState();
  const user = state.users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase());
  if (!user || !user.passwordHash || !verifyPassword(password, user.passwordHash)) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }
  const token = signSessionToken(user.id, user.role);
  res.json({ token, user: sanitizeUser(user) });
});

app.get('/api/auth/me', requireAuth, (req: AuthRequest, res) => {
  const state = getState();
  if (req.session!.role === 'admin' && req.session!.userId === 'admin-root') {
    return res.json({
      user: {
        id: 'admin-root',
        name: 'Platform Admin',
        email: 'admin@campusunfiltered.in',
        role: 'admin',
        initials: 'PA',
        avatarTone: '#0F172A',
        subscriptionPlan: 'premium',
        expertise: [],
        verificationStatus: 'verified',
        credibilityPoints: 0,
        rating: 0,
        ratingCount: 0,
        studentsHelped: 0,
        reviewsPublished: 0,
        helpfulPercentage: 100,
        badges: ['Platform Administrator'],
        sessionRateInr: 0,
        availabilitySlots: [],
        totalEarningsInr: 0,
        availableBalanceInr: 0,
        createdAt: new Date().toISOString(),
      },
    });
  }
  const user = state.users.find((u) => u.id === req.session!.userId);
  if (!user) return res.status(404).json({ error: 'User not found.' });
  res.json({ user: sanitizeUser(user) });
});

app.patch('/api/auth/profile', requireAuth, (req: AuthRequest, res) => {
  const state = getState();
  const user = state.users.find((u) => u.id === req.session!.userId);
  if (!user) return res.status(404).json({ error: 'User not found.' });

  const {
    name,
    bio,
    branch,
    batchYear,
    collegeId,
    expertise,
    sessionRateInr,
    availabilitySlots,
    targetExam,
    targetBudgetLakhs,
    privacyAnonymousDefault,
    privacyShowEmail,
  } = req.body || {};

  if (typeof name === 'string' && name.trim().length >= 2) user.name = name.trim();
  if (typeof bio === 'string') user.bio = bio.trim().slice(0, 450);
  if (typeof branch === 'string') user.branch = branch.trim().slice(0, 80);
  if (Number.isFinite(Number(batchYear))) user.batchYear = Number(batchYear);
  if (typeof collegeId === 'string') {
    const col = state.colleges.find((c) => c.id === collegeId);
    if (col) {
      user.collegeId = col.id;
      user.collegeName = col.shortName;
    }
  }
  if (Array.isArray(expertise)) {
    user.expertise = expertise.filter((x): x is string => typeof x === 'string').slice(0, 6);
  }
  if (Number.isFinite(Number(sessionRateInr))) {
    const r = Number(sessionRateInr);
    if (r >= 99 && r <= 1500) user.sessionRateInr = r;
  }
  if (Array.isArray(availabilitySlots)) {
    user.availabilitySlots = availabilitySlots.filter((s): s is string => typeof s === 'string').slice(0, 8);
  }
  if (typeof targetExam === 'string') user.targetExam = targetExam.trim().slice(0, 60);
  if (Number.isFinite(Number(targetBudgetLakhs))) user.targetBudgetLakhs = Number(targetBudgetLakhs);
  if (typeof privacyAnonymousDefault === 'boolean') user.privacyAnonymousDefault = privacyAnonymousDefault;
  if (typeof privacyShowEmail === 'boolean') user.privacyShowEmail = privacyShowEmail;

  persist();
  res.json({ user: sanitizeUser(user) });
});

// First-run Admin Claim & Admin Sign-in (per security policy)
app.get('/api/auth/admin-status', (_req, res) => {
  const state = getState();
  const hasEnvPasscode = Boolean(process.env.ADMIN_PASSCODE?.trim());
  const isClaimed = hasEnvPasscode || Boolean(state.adminClaimHash);
  res.json({ isClaimed, configuredViaEnv: hasEnvPasscode });
});

app.post('/api/auth/admin-claim', (req, res) => {
  const state = getState();
  if (process.env.ADMIN_PASSCODE?.trim() || state.adminClaimHash) {
    return res.status(409).json({ error: 'Admin access is already configured. Please sign in.' });
  }
  const { passcode } = req.body || {};
  if (typeof passcode !== 'string' || passcode.length < 8) {
    return res.status(400).json({ error: 'Choose an admin passcode of at least 8 characters.' });
  }
  setAdminClaimHash(hashPassword(passcode));
  const token = signSessionToken('admin-root', 'admin');
  res.status(201).json({
    token,
    user: {
      id: 'admin-root',
      name: 'Platform Admin',
      email: 'admin@campusunfiltered.in',
      role: 'admin',
      initials: 'PA',
      avatarTone: '#0F172A',
      subscriptionPlan: 'premium',
      expertise: [],
      verificationStatus: 'verified',
      credibilityPoints: 0,
      rating: 0,
      ratingCount: 0,
      studentsHelped: 0,
      reviewsPublished: 0,
      helpfulPercentage: 100,
      badges: ['Platform Administrator'],
      sessionRateInr: 0,
      availabilitySlots: [],
      totalEarningsInr: 0,
      availableBalanceInr: 0,
      createdAt: new Date().toISOString(),
    },
  });
});

app.post('/api/auth/admin-login', (req, res) => {
  const state = getState();
  const { passcode } = req.body || {};
  if (typeof passcode !== 'string' || !verifyAdminPasscode(passcode, state.adminClaimHash)) {
    return res.status(401).json({ error: 'Invalid admin passcode.' });
  }
  const token = signSessionToken('admin-root', 'admin');
  res.json({
    token,
    user: {
      id: 'admin-root',
      name: 'Platform Admin',
      email: 'admin@campusunfiltered.in',
      role: 'admin',
      initials: 'PA',
      avatarTone: '#0F172A',
      subscriptionPlan: 'premium',
      expertise: [],
      verificationStatus: 'verified',
      credibilityPoints: 0,
      rating: 0,
      ratingCount: 0,
      studentsHelped: 0,
      reviewsPublished: 0,
      helpfulPercentage: 100,
      badges: ['Platform Administrator'],
      sessionRateInr: 0,
      availabilitySlots: [],
      totalEarningsInr: 0,
      availableBalanceInr: 0,
      createdAt: new Date().toISOString(),
    },
  });
});

// ============================================================================
// Colleges & Reviews
// ============================================================================
app.get('/api/colleges', (req, res) => {
  const state = getState();
  const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
  const stateFilter = typeof req.query.state === 'string' ? req.query.state : '';
  const typeFilter = typeof req.query.type === 'string' ? req.query.type : '';
  const streamFilter = typeof req.query.stream === 'string' ? req.query.stream.toLowerCase() : '';
  const maxFee = Number(req.query.maxFee);
  const minPlacement = Number(req.query.minPlacement);
  const minRating = Number(req.query.minRating);

  let results = [...state.colleges];
  if (q) {
    results = results.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.shortName.toLowerCase().includes(q) ||
        c.city.toLowerCase().includes(q) ||
        c.state.toLowerCase().includes(q) ||
        c.streams.some((s) => s.toLowerCase().includes(q))
    );
  }
  if (stateFilter && stateFilter !== 'All') {
    results = results.filter((c) => c.state === stateFilter);
  }
  if (typeFilter && typeFilter !== 'All') {
    results = results.filter((c) => c.type === typeFilter);
  }
  if (streamFilter && streamFilter !== 'all') {
    results = results.filter((c) => c.streams.some((s) => s.toLowerCase().includes(streamFilter)));
  }
  if (Number.isFinite(maxFee) && maxFee > 0) {
    results = results.filter((c) => c.totalFeeLakhs <= maxFee);
  }
  if (Number.isFinite(minPlacement) && minPlacement > 0) {
    results = results.filter((c) => c.medianPackageLpa >= minPlacement);
  }
  if (Number.isFinite(minRating) && minRating > 0) {
    results = results.filter((c) => c.overallRating >= minRating);
  }

  res.json({ colleges: results });
});

app.get('/api/colleges/:idOrSlug', (req, res) => {
  const state = getState();
  const key = req.params.idOrSlug;
  const college = state.colleges.find((c) => c.id === key || c.slug === key);
  if (!college) return res.status(404).json({ error: 'College not found.' });

  const reviews = state.reviews
    .filter((r) => r.collegeId === college.id)
    .sort((a, b) => b.helpfulCount - a.helpfulCount);
  const seniors = state.users
    .filter((u) => u.role === 'senior' && u.collegeId === college.id)
    .map(sanitizeUser)
    .sort((a, b) => b.credibilityPoints - a.credibilityPoints);
  const discussions = state.posts.filter((p) => p.collegeId === college.id);

  res.json({ college, reviews, seniors, discussions });
});

app.post('/api/colleges/:id/reviews', requireAuth, (req: AuthRequest, res) => {
  const state = getState();
  const college = state.colleges.find((c) => c.id === req.params.id);
  if (!college) return res.status(404).json({ error: 'College not found.' });

  const user = state.users.find((u) => u.id === req.session!.userId);
  if (!user) return res.status(404).json({ error: 'User not found.' });

  const { title, pros, cons, hostelNote, placementNote, ratings, isAnonymous, branch, batchYear } =
    req.body || {};

  if (typeof title !== 'string' || title.trim().length < 8) {
    return res.status(400).json({ error: 'Please write a clear review headline (at least 8 characters).' });
  }
  if (typeof pros !== 'string' || pros.trim().length < 15 || typeof cons !== 'string' || cons.trim().length < 15) {
    return res.status(400).json({ error: 'Both Pros and Honest Trade-offs must be at least 15 characters.' });
  }

  const clamp = (v: unknown) => Math.max(1, Math.min(5, Number(v) || 4));
  const cleanRatings: CollegeRatings = {
    placements: clamp(ratings?.placements),
    academics: clamp(ratings?.academics),
    campusLife: clamp(ratings?.campusLife),
    faculty: clamp(ratings?.faculty),
    infrastructure: clamp(ratings?.infrastructure),
    roi: clamp(ratings?.roi),
  };
  const overallRating = Number(
    (
      (cleanRatings.placements +
        cleanRatings.academics +
        cleanRatings.campusLife +
        cleanRatings.faculty +
        cleanRatings.infrastructure +
        cleanRatings.roi) /
      6
    ).toFixed(1)
  );

  const review = {
    id: newId('rev'),
    collegeId: college.id,
    authorId: user.id,
    authorName: isAnonymous ? 'Anonymous Verified Student' : user.name,
    authorBranch: typeof branch === 'string' && branch.trim() ? branch.trim() : user.branch || 'General',
    authorBatch: Number(batchYear) || user.batchYear || 2026,
    isAnonymous: Boolean(isAnonymous),
    isVerified: user.verificationStatus === 'verified',
    isDemoSeed: false,
    title: title.trim().slice(0, 140),
    pros: pros.trim().slice(0, 1000),
    cons: cons.trim().slice(0, 1000),
    hostelNote: typeof hostelNote === 'string' ? hostelNote.trim().slice(0, 500) : '',
    placementNote: typeof placementNote === 'string' ? placementNote.trim().slice(0, 500) : '',
    ratings: cleanRatings,
    overallRating,
    helpfulCount: 1,
    helpfulBy: [user.id],
    createdAt: new Date().toISOString(),
  };

  state.reviews.unshift(review);
  if (user.role === 'senior') {
    user.reviewsPublished += 1;
    awardSeniorContribution(
      user.id,
      'review',
      `Published balanced review for ${college.shortName}`,
      40,
      150
    );
  }
  recomputeCollegeMetrics(college.id);
  persist();

  res.status(201).json({ review, college });
});

app.post('/api/reviews/:id/helpful', requireAuth, (req: AuthRequest, res) => {
  const state = getState();
  const review = state.reviews.find((r) => r.id === req.params.id);
  if (!review) return res.status(404).json({ error: 'Review not found.' });

  const uid = req.session!.userId;
  const idx = review.helpfulBy.indexOf(uid);
  if (idx >= 0) {
    review.helpfulBy.splice(idx, 1);
    review.helpfulCount = Math.max(0, review.helpfulCount - 1);
  } else {
    review.helpfulBy.push(uid);
    review.helpfulCount += 1;
    if (review.authorId !== uid) {
      awardSeniorContribution(review.authorId, 'review', 'Review marked helpful by a student', 5, 15);
    }
  }
  persist();
  res.json({ review });
});

app.post('/api/bookmarks/:collegeId', requireAuth, (req: AuthRequest, res) => {
  const state = getState();
  const uid = req.session!.userId;
  const collegeId = req.params.collegeId;
  if (!state.colleges.some((c) => c.id === collegeId)) {
    return res.status(404).json({ error: 'College not found.' });
  }
  const current = state.bookmarks[uid] || [];
  const exists = current.includes(collegeId);
  state.bookmarks[uid] = exists ? current.filter((id) => id !== collegeId) : [...current, collegeId];
  persist();
  res.json({ bookmarked: !exists, bookmarks: state.bookmarks[uid] });
});

// ============================================================================
// AI-Assisted College Matching (Server-side Gemini)
// ============================================================================
app.post('/api/ai/match-colleges', async (req, res) => {
  try {
    const { examAndScore, budgetLakhs, preferredStream, preferredLocation, priorities } = req.body || {};
    const state = getState();
    const result = await matchCollegesWithAi(
      {
        examAndScore: String(examAndScore || '').slice(0, 120),
        budgetLakhs: Math.max(1, Math.min(60, Number(budgetLakhs) || 15)),
        preferredStream: String(preferredStream || '').slice(0, 80),
        preferredLocation: String(preferredLocation || '').slice(0, 80),
        priorities: String(priorities || '').slice(0, 260),
      },
      state.colleges
    );
    res.json({ result });
  } catch (err: any) {
    console.error('AI college match error:', err);
    res.status(502).json({
      error:
        err?.message ||
        'Could not reach the college matching service. Check GEMINI_API_KEY in Settings > Secrets.',
    });
  }
});

// ============================================================================
// Community Feed (Reddit-style Posts, Votes, Comments, Saved Posts)
// ============================================================================
app.get('/api/posts', (req, res) => {
  const state = getState();
  const community = typeof req.query.community === 'string' ? req.query.community : '';
  const category = typeof req.query.category === 'string' ? req.query.category : '';
  const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
  const sort = typeof req.query.sort === 'string' ? req.query.sort : 'trending';

  let posts = [...state.posts];
  if (community && community !== 'All') {
    posts = posts.filter((p) => p.community === community);
  }
  if (category && category !== 'All') {
    posts = posts.filter((p) => p.category === category);
  }
  if (q) {
    posts = posts.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.body.toLowerCase().includes(q) ||
        p.community.toLowerCase().includes(q)
    );
  }

  if (sort === 'new') {
    posts.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } else if (sort === 'top') {
    posts.sort((a, b) => b.upvotes - b.downvotes - (a.upvotes - a.downvotes));
  } else {
    posts.sort(
      (a, b) =>
        b.upvotes - b.downvotes + b.commentCount * 4 - (a.upvotes - a.downvotes + a.commentCount * 4)
    );
  }

  const commentsByPost: Record<string, typeof state.comments> = {};
  for (const c of state.comments) {
    if (!commentsByPost[c.postId]) commentsByPost[c.postId] = [];
    commentsByPost[c.postId].push(c);
  }

  res.json({ posts, commentsByPost });
});

app.post('/api/posts', requireAuth, (req: AuthRequest, res) => {
  const state = getState();
  const user = state.users.find((u) => u.id === req.session!.userId);
  if (!user) return res.status(404).json({ error: 'User not found.' });

  const { community, collegeId, category, title, body, isAnonymous } = req.body || {};
  if (typeof title !== 'string' || title.trim().length < 8) {
    return res.status(400).json({ error: 'Post title must be at least 8 characters.' });
  }
  if (typeof body !== 'string' || body.trim().length < 15) {
    return res.status(400).json({ error: 'Post details must be at least 15 characters.' });
  }

  const allowedCategories = ['Question', 'Ground Reality', 'Placements', 'Hostel & Life', 'Admissions', 'Review'];
  const cleanCategory = allowedCategories.includes(category) ? category : 'Question';

  const post = {
    id: newId('post'),
    community: typeof community === 'string' && community.startsWith('c/') ? community : 'c/jee-counselling',
    collegeId: typeof collegeId === 'string' && collegeId ? collegeId : undefined,
    category: cleanCategory,
    title: title.trim().slice(0, 180),
    body: body.trim().slice(0, 2500),
    authorId: user.id,
    authorName: isAnonymous ? 'Anonymous Member' : user.name,
    authorRole: user.role,
    authorCollege: isAnonymous ? undefined : user.collegeName,
    isAnonymous: Boolean(isAnonymous),
    isVerified: user.verificationStatus === 'verified',
    isDemoSeed: false,
    upvotes: 1,
    downvotes: 0,
    votesBy: { [user.id]: 1 as const },
    commentCount: 0,
    createdAt: new Date().toISOString(),
  };

  state.posts.unshift(post);
  if (user.role === 'senior') {
    awardSeniorContribution(user.id, 'discussion', `Started community discussion in ${post.community}`, 20, 50);
  }
  persist();
  res.status(201).json({ post });
});

app.post('/api/posts/:id/vote', requireAuth, (req: AuthRequest, res) => {
  const state = getState();
  const post = state.posts.find((p) => p.id === req.params.id);
  if (!post) return res.status(404).json({ error: 'Post not found.' });

  const direction = req.body?.direction === -1 ? -1 : 1;
  const uid = req.session!.userId;
  const prev = post.votesBy[uid];

  if (prev === direction) {
    delete post.votesBy[uid];
    if (direction === 1) post.upvotes = Math.max(0, post.upvotes - 1);
    else post.downvotes = Math.max(0, post.downvotes - 1);
  } else {
    if (prev === 1) post.upvotes = Math.max(0, post.upvotes - 1);
    if (prev === -1) post.downvotes = Math.max(0, post.downvotes - 1);
    post.votesBy[uid] = direction;
    if (direction === 1) {
      post.upvotes += 1;
      if (post.authorId !== uid) {
        awardSeniorContribution(post.authorId, 'discussion', 'Community post upvoted', 5, 10);
      }
    } else {
      post.downvotes += 1;
    }
  }

  persist();
  res.json({ post });
});

app.post('/api/posts/:id/comments', requireAuth, (req: AuthRequest, res) => {
  const state = getState();
  const post = state.posts.find((p) => p.id === req.params.id);
  if (!post) return res.status(404).json({ error: 'Post not found.' });

  const user = state.users.find((u) => u.id === req.session!.userId);
  if (!user) return res.status(404).json({ error: 'User not found.' });

  const { body, parentId, isAnonymous } = req.body || {};
  if (typeof body !== 'string' || body.trim().length < 4) {
    return res.status(400).json({ error: 'Reply must be at least 4 characters.' });
  }

  const comment = {
    id: newId('com'),
    postId: post.id,
    parentId: typeof parentId === 'string' && parentId ? parentId : undefined,
    authorId: user.id,
    authorName: isAnonymous ? 'Anonymous Member' : user.name,
    authorRole: user.role,
    authorCollege: isAnonymous ? undefined : user.collegeName,
    isAnonymous: Boolean(isAnonymous),
    isVerified: user.verificationStatus === 'verified',
    body: body.trim().slice(0, 1500),
    upvotes: 1,
    upvotedBy: [user.id],
    createdAt: new Date().toISOString(),
  };

  state.comments.push(comment);
  post.commentCount += 1;

  if (user.role === 'senior') {
    awardSeniorContribution(user.id, 'answer', `Answered student question in ${post.community}`, 15, 40);
  }
  if (post.authorId !== user.id) {
    const notif = addNotification(
      post.authorId,
      'New reply on your discussion',
      `${comment.authorName} replied to "${post.title.slice(0, 55)}"`,
      'community'
    );
    sendToUsers([post.authorId], { type: 'notification:new', notification: notif });
  }
  persist();
  res.status(201).json({ comment, post });
});

app.post('/api/comments/:id/upvote', requireAuth, (req: AuthRequest, res) => {
  const state = getState();
  const comment = state.comments.find((c) => c.id === req.params.id);
  if (!comment) return res.status(404).json({ error: 'Comment not found.' });

  const uid = req.session!.userId;
  const idx = comment.upvotedBy.indexOf(uid);
  if (idx >= 0) {
    comment.upvotedBy.splice(idx, 1);
    comment.upvotes = Math.max(0, comment.upvotes - 1);
  } else {
    comment.upvotedBy.push(uid);
    comment.upvotes += 1;
  }
  persist();
  res.json({ comment });
});

app.post('/api/saved-posts/:postId', requireAuth, (req: AuthRequest, res) => {
  const state = getState();
  const uid = req.session!.userId;
  const postId = req.params.postId;
  if (!state.posts.some((p) => p.id === postId)) {
    return res.status(404).json({ error: 'Post not found.' });
  }
  const current = state.savedPosts[uid] || [];
  const exists = current.includes(postId);
  state.savedPosts[uid] = exists ? current.filter((id) => id !== postId) : [...current, postId];
  persist();
  res.json({ saved: !exists, savedPosts: state.savedPosts[uid] });
});

// ============================================================================
// Senior Directory & Senior Profile & Senior Earnings Dashboard
// ============================================================================
app.get('/api/seniors', (req, res) => {
  const state = getState();
  const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
  const collegeId = typeof req.query.collegeId === 'string' ? req.query.collegeId : '';
  const expertise = typeof req.query.expertise === 'string' ? req.query.expertise.toLowerCase() : '';
  const sort = typeof req.query.sort === 'string' ? req.query.sort : 'credibility';

  let seniors = state.users.filter((u) => u.role === 'senior').map(sanitizeUser);
  if (q) {
    seniors = seniors.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        (s.collegeName || '').toLowerCase().includes(q) ||
        (s.branch || '').toLowerCase().includes(q) ||
        s.expertise.some((e) => e.toLowerCase().includes(q))
    );
  }
  if (collegeId && collegeId !== 'All') {
    seniors = seniors.filter((s) => s.collegeId === collegeId);
  }
  if (expertise && expertise !== 'all') {
    seniors = seniors.filter((s) => s.expertise.some((e) => e.toLowerCase().includes(expertise)));
  }

  if (sort === 'rating') {
    seniors.sort((a, b) => b.rating - a.rating || b.ratingCount - a.ratingCount);
  } else if (sort === 'helped') {
    seniors.sort((a, b) => b.studentsHelped - a.studentsHelped);
  } else {
    seniors.sort((a, b) => b.credibilityPoints - a.credibilityPoints);
  }

  res.json({ seniors, onlineUserIds: getOnlineUserIds() });
});

app.get('/api/seniors/:id', (req, res) => {
  const state = getState();
  const senior = state.users.find((u) => u.id === req.params.id && u.role === 'senior');
  if (!senior) return res.status(404).json({ error: 'Senior profile not found.' });

  const reviews = state.reviews.filter((r) => r.authorId === senior.id && !r.isAnonymous);
  const college = senior.collegeId
    ? state.colleges.find((c) => c.id === senior.collegeId)
    : undefined;
  const completedSessions = state.sessions.filter(
    (s) => s.seniorId === senior.id && s.status === 'completed'
  );

  res.json({
    senior: sanitizeUser(senior),
    college,
    reviews,
    completedSessionsCount: completedSessions.length,
    isOnline: getOnlineUserIds().includes(senior.id),
  });
});

app.get('/api/senior/dashboard', requireAuth, (req: AuthRequest, res) => {
  const state = getState();
  const user = state.users.find((u) => u.id === req.session!.userId);
  if (!user || user.role !== 'senior') {
    return res.status(403).json({ error: 'Senior account required.' });
  }
  const ledger = state.ledger.filter((l) => l.seniorId === user.id);
  const sessions = state.sessions.filter((s) => s.seniorId === user.id);
  const reviews = state.reviews.filter((r) => r.authorId === user.id);
  const conversations = state.conversations.filter((c) => c.seniorId === user.id);

  res.json({
    senior: sanitizeUser(user),
    ledger,
    sessions,
    reviews,
    conversationsCount: conversations.length,
  });
});

app.post('/api/senior/withdraw', requireAuth, (req: AuthRequest, res) => {
  const state = getState();
  const user = state.users.find((u) => u.id === req.session!.userId);
  if (!user || user.role !== 'senior') {
    return res.status(403).json({ error: 'Senior account required.' });
  }

  const amountInr = Math.floor(Number(req.body?.amountInr));
  const destination = typeof req.body?.destination === 'string' ? req.body.destination.trim() : '';

  if (!Number.isFinite(amountInr) || amountInr < 250) {
    return res.status(400).json({ error: 'Minimum withdrawal amount is ₹250.' });
  }
  if (amountInr > user.availableBalanceInr) {
    return res.status(400).json({ error: 'Requested amount exceeds available balance.' });
  }
  if (destination.length < 5) {
    return res.status(400).json({ error: 'Please enter a valid UPI ID or bank account reference.' });
  }

  user.availableBalanceInr -= amountInr;
  const entry = {
    id: newId('led'),
    seniorId: user.id,
    type: 'withdrawal' as const,
    description: `Payout requested to ${destination}`,
    pointsDelta: 0,
    amountInr: -amountInr,
    status: 'processing' as const,
    createdAt: new Date().toISOString(),
  };
  state.ledger.unshift(entry);
  addNotification(
    user.id,
    'Withdrawal submitted',
    `₹${amountInr} payout to ${destination} is queued for settlement within 24–48 hours.`,
    'dashboard-senior'
  );
  persist();

  res.status(201).json({ entry, availableBalanceInr: user.availableBalanceInr });
});

// ============================================================================
// Real-Time Conversations & 1-on-1 Counselling Sessions
// ============================================================================
app.get('/api/conversations', requireAuth, (req: AuthRequest, res) => {
  const state = getState();
  const uid = req.session!.userId;
  const convos = state.conversations
    .filter((c) => c.studentId === uid || c.seniorId === uid)
    .sort((a, b) => new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime())
    .map((c) => {
      const otherId = c.studentId === uid ? c.seniorId : c.studentId;
      const other = state.users.find((u) => u.id === otherId);
      return {
        ...c,
        otherUser: other ? sanitizeUser(other) : null,
      };
    });

  res.json({ conversations: convos, onlineUserIds: getOnlineUserIds() });
});

app.post('/api/conversations', requireAuth, (req: AuthRequest, res) => {
  const state = getState();
  const uid = req.session!.userId;
  const student = state.users.find((u) => u.id === uid);
  if (!student) return res.status(404).json({ error: 'User not found.' });

  const { seniorId, topic, openingMessage } = req.body || {};
  const senior = state.users.find((u) => u.id === seniorId && u.role === 'senior');
  if (!senior) return res.status(404).json({ error: 'Senior not found.' });
  if (senior.id === uid) return res.status(400).json({ error: 'Cannot start a chat with yourself.' });

  // Free plan allows 1 active conversation; Monthly/Premium allow unlimited
  const existing = state.conversations.find(
    (c) =>
      (c.studentId === uid && c.seniorId === senior.id) ||
      (c.studentId === senior.id && c.seniorId === uid)
  );
  if (existing) {
    return res.json({ conversation: { ...existing, otherUser: sanitizeUser(senior) }, existed: true });
  }

  const userConvosCount = state.conversations.filter((c) => c.studentId === uid).length;
  if (student.role === 'student' && student.subscriptionPlan === 'free' && userConvosCount >= 1) {
    return res.status(402).json({
      error: 'Free plan includes 1 direct senior conversation. Upgrade to Explorer Monthly or Decision Pro for unlimited senior access.',
      code: 'SUBSCRIPTION_REQUIRED',
    });
  }

  const cleanTopic =
    typeof topic === 'string' && topic.trim().length >= 3
      ? topic.trim().slice(0, 120)
      : `Questions about ${senior.collegeName || 'college life'}`;
  const firstBody =
    typeof openingMessage === 'string' && openingMessage.trim().length > 0
      ? openingMessage.trim().slice(0, 1000)
      : `Hi ${senior.name.split(' ')[0]}, I'm considering ${senior.collegeName || 'your college'} and would love your candid take on ${cleanTopic.toLowerCase()}.`;

  const now = new Date().toISOString();
  const conversation = {
    id: newId('conv'),
    studentId: uid,
    seniorId: senior.id,
    collegeId: senior.collegeId,
    topic: cleanTopic,
    status: 'active' as const,
    lastMessagePreview: firstBody.slice(0, 90),
    lastMessageAt: now,
    createdAt: now,
  };
  const firstMessage = {
    id: newId('msg'),
    conversationId: conversation.id,
    senderId: student.id,
    senderName: student.name,
    body: firstBody,
    createdAt: now,
  };

  state.conversations.unshift(conversation);
  state.messages.push(firstMessage);
  const notif = addNotification(
    senior.id,
    `New chat request from ${student.name}`,
    cleanTopic,
    'messages'
  );
  sendToUsers([senior.id], { type: 'notification:new', notification: notif });
  sendToUsers([senior.id, student.id], { type: 'message:new', message: firstMessage, conversation });
  persist();

  res.status(201).json({
    conversation: { ...conversation, otherUser: sanitizeUser(senior) },
    message: firstMessage,
  });
});

app.get('/api/conversations/:id/messages', requireAuth, (req: AuthRequest, res) => {
  const state = getState();
  const uid = req.session!.userId;
  const convo = state.conversations.find((c) => c.id === req.params.id);
  if (!convo) return res.status(404).json({ error: 'Conversation not found.' });
  if (convo.studentId !== uid && convo.seniorId !== uid) {
    return res.status(403).json({ error: 'Access denied to this conversation.' });
  }
  const messages = state.messages
    .filter((m) => m.conversationId === convo.id)
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

  res.json({ conversation: convo, messages });
});

app.post('/api/conversations/:id/messages', requireAuth, (req: AuthRequest, res) => {
  const state = getState();
  const uid = req.session!.userId;
  const convo = state.conversations.find((c) => c.id === req.params.id);
  if (!convo) return res.status(404).json({ error: 'Conversation not found.' });
  if (convo.studentId !== uid && convo.seniorId !== uid) {
    return res.status(403).json({ error: 'Access denied.' });
  }

  const body = typeof req.body?.body === 'string' ? req.body.body.trim() : '';
  if (!body) return res.status(400).json({ error: 'Message cannot be empty.' });

  const sender = state.users.find((u) => u.id === uid);
  if (!sender) return res.status(404).json({ error: 'Sender not found.' });

  const now = new Date().toISOString();
  const msg = {
    id: newId('msg'),
    conversationId: convo.id,
    senderId: sender.id,
    senderName: sender.name,
    body: body.slice(0, 2000),
    createdAt: now,
  };
  state.messages.push(msg);
  convo.lastMessagePreview = msg.body.slice(0, 90);
  convo.lastMessageAt = now;

  const recipientId = convo.studentId === uid ? convo.seniorId : convo.studentId;
  sendToUsers([convo.studentId, convo.seniorId], {
    type: 'message:new',
    message: msg,
    conversation: convo,
  });
  const notif = addNotification(
    recipientId,
    `Message from ${sender.name}`,
    msg.body.slice(0, 80),
    'messages'
  );
  sendToUsers([recipientId], { type: 'notification:new', notification: notif });
  persist();

  res.status(201).json({ message: msg });
});

// Counselling Session Booking & Completion/Rating
app.post('/api/sessions', requireAuth, (req: AuthRequest, res) => {
  const state = getState();
  const student = state.users.find((u) => u.id === req.session!.userId);
  if (!student) return res.status(404).json({ error: 'User not found.' });

  const { seniorId, slotLabel, topic } = req.body || {};
  const senior = state.users.find((u) => u.id === seniorId && u.role === 'senior');
  if (!senior) return res.status(404).json({ error: 'Senior not found.' });
  if (typeof slotLabel !== 'string' || !slotLabel.trim()) {
    return res.status(400).json({ error: 'Please pick an available slot.' });
  }

  const session = {
    id: newId('ses'),
    studentId: student.id,
    studentName: student.name,
    seniorId: senior.id,
    seniorName: senior.name,
    collegeName: senior.collegeName || 'Campus Mentor',
    slotLabel: slotLabel.trim(),
    topic:
      typeof topic === 'string' && topic.trim()
        ? topic.trim().slice(0, 140)
        : '1-on-1 College Decision Counselling',
    feeInr: student.subscriptionPlan === 'premium' ? 0 : senior.sessionRateInr,
    status: 'scheduled' as const,
    createdAt: new Date().toISOString(),
  };

  state.sessions.unshift(session);
  const notif = addNotification(
    senior.id,
    `1-on-1 session booked by ${student.name}`,
    `${session.slotLabel} · ${session.topic}`,
    'dashboard-senior'
  );
  sendToUsers([senior.id], { type: 'notification:new', notification: notif });
  persist();

  res.status(201).json({ session });
});

app.post('/api/sessions/:id/complete', requireAuth, (req: AuthRequest, res) => {
  const state = getState();
  const session = state.sessions.find((s) => s.id === req.params.id);
  if (!session) return res.status(404).json({ error: 'Session not found.' });

  const uid = req.session!.userId;
  if (session.studentId !== uid && session.seniorId !== uid) {
    return res.status(403).json({ error: 'Unauthorized.' });
  }
  if (session.status === 'completed') {
    return res.json({ session });
  }

  session.status = 'completed';
  const senior = state.users.find((u) => u.id === session.seniorId);
  if (senior) {
    senior.studentsHelped += 1;
    const payout = Math.max(150, Math.round((senior.sessionRateInr || 199) * 0.9));
    awardSeniorContribution(
      senior.id,
      'counselling',
      `Completed 1-on-1 counselling with ${session.studentName}`,
      75,
      payout
    );
  }
  persist();
  res.json({ session });
});

app.post('/api/sessions/:id/rate', requireAuth, (req: AuthRequest, res) => {
  const state = getState();
  const session = state.sessions.find((s) => s.id === req.params.id);
  if (!session) return res.status(404).json({ error: 'Session not found.' });
  if (session.studentId !== req.session!.userId) {
    return res.status(403).json({ error: 'Only the booked student can rate this session.' });
  }
  const rating = Math.max(1, Math.min(5, Number(req.body?.rating) || 5));
  const feedback = typeof req.body?.feedback === 'string' ? req.body.feedback.trim().slice(0, 300) : '';

  session.ratingGiven = rating;
  session.feedbackGiven = feedback;
  if (session.status !== 'completed') {
    session.status = 'completed';
  }

  const senior = state.users.find((u) => u.id === session.seniorId);
  if (senior) {
    const prevTotal = senior.rating * senior.ratingCount;
    senior.ratingCount += 1;
    senior.rating = Number(((prevTotal + rating) / senior.ratingCount).toFixed(2));
    senior.helpfulPercentage = Math.min(
      100,
      Math.max(70, Math.round((senior.helpfulPercentage * 9 + (rating >= 4 ? 100 : 60)) / 10))
    );
    if (rating >= 4) {
      awardSeniorContribution(
        senior.id,
        'counselling',
        `High-helpfulness feedback (${rating}/5) from ${session.studentName}`,
        25,
        50
      );
    }
  }
  persist();
  res.json({ session });
});

// ============================================================================
// Subscriptions & Payments (Razorpay-ready)
// ============================================================================
const PLAN_PRICES: Record<SubscriptionPlan, number> = {
  free: 0,
  monthly: 299,
  premium: 699,
};

app.post('/api/subscriptions/checkout', requireAuth, (req: AuthRequest, res) => {
  const plan = req.body?.plan as SubscriptionPlan;
  const method = typeof req.body?.method === 'string' ? req.body.method.trim() : 'UPI';
  if (!['free', 'monthly', 'premium'].includes(plan)) {
    return res.status(400).json({ error: 'Invalid subscription plan.' });
  }

  const amountInr = PLAN_PRICES[plan];
  const hasRazorpay = Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
  const mode = hasRazorpay ? 'razorpay_live' : 'razorpay_test';
  const gatewayOrderId = `order_CU_${crypto.randomBytes(5).toString('hex').toUpperCase()}`;

  const payment = upgradeSubscription(
    req.session!.userId,
    plan,
    amountInr,
    method.slice(0, 40),
    gatewayOrderId,
    mode
  );
  if (!payment) return res.status(404).json({ error: 'User not found.' });

  const user = getState().users.find((u) => u.id === req.session!.userId);
  res.status(201).json({
    payment,
    user: user ? sanitizeUser(user) : null,
  });
});

app.get('/api/subscriptions/history', requireAuth, (req: AuthRequest, res) => {
  const state = getState();
  const payments = state.payments.filter((p) => p.userId === req.session!.userId);
  res.json({ payments });
});

// ============================================================================
// Student Dashboard & Notifications
// ============================================================================
app.get('/api/student/dashboard', requireAuth, (req: AuthRequest, res) => {
  const state = getState();
  const uid = req.session!.userId;
  const user = state.users.find((u) => u.id === uid);
  if (!user) return res.status(404).json({ error: 'User not found.' });

  const bookmarkIds = state.bookmarks[uid] || [];
  const savedPostIds = state.savedPosts[uid] || [];
  const bookmarkedColleges = state.colleges.filter((c) => bookmarkIds.includes(c.id));
  const savedPosts = state.posts.filter((p) => savedPostIds.includes(p.id));
  const sessions = state.sessions.filter((s) => s.studentId === uid);
  const payments = state.payments.filter((p) => p.userId === uid);
  const conversations = state.conversations
    .filter((c) => c.studentId === uid || c.seniorId === uid)
    .map((c) => {
      const otherId = c.studentId === uid ? c.seniorId : c.studentId;
      const other = state.users.find((u) => u.id === otherId);
      return { ...c, otherUser: other ? sanitizeUser(other) : null };
    });

  // Simple personalized recommendations based on budget or highest ROI
  const budget = user.targetBudgetLakhs || 25;
  const recommendedColleges = state.colleges
    .filter((c) => !bookmarkIds.includes(c.id) && c.totalFeeLakhs <= budget)
    .sort((a, b) => b.ratings.roi - a.ratings.roi)
    .slice(0, 3);

  res.json({
    user: sanitizeUser(user),
    bookmarkedColleges,
    savedPosts,
    sessions,
    payments,
    conversations,
    recommendedColleges,
  });
});

app.get('/api/notifications', requireAuth, (req: AuthRequest, res) => {
  const state = getState();
  const notifications = state.notifications.filter((n) => n.userId === req.session!.userId).slice(0, 30);
  res.json({ notifications });
});

app.post('/api/notifications/read-all', requireAuth, (req: AuthRequest, res) => {
  const state = getState();
  for (const n of state.notifications) {
    if (n.userId === req.session!.userId) n.read = true;
  }
  persist();
  res.json({ ok: true });
});

// ============================================================================
// Reporting & Admin Moderation Dashboard
// ============================================================================
app.post('/api/reports', requireAuth, (req: AuthRequest, res) => {
  const state = getState();
  const user = state.users.find((u) => u.id === req.session!.userId);
  const { targetType, targetId, targetExcerpt, reason } = req.body || {};

  if (!['review', 'post', 'comment'].includes(targetType) || typeof targetId !== 'string') {
    return res.status(400).json({ error: 'Invalid report target.' });
  }
  if (typeof reason !== 'string' || reason.trim().length < 5) {
    return res.status(400).json({ error: 'Please explain why you are reporting this content.' });
  }

  const report = {
    id: newId('rep'),
    targetType: targetType as 'review' | 'post' | 'comment',
    targetId,
    targetExcerpt: String(targetExcerpt || '').slice(0, 120),
    reporterId: req.session!.userId,
    reporterName: user?.name || 'Member',
    reason: reason.trim().slice(0, 400),
    status: 'open' as const,
    createdAt: new Date().toISOString(),
  };
  state.reports.unshift(report);
  persist();
  res.status(201).json({ report });
});

app.get('/api/admin/overview', requireAdmin, (_req, res) => {
  const state = getState();
  const users = state.users.map(sanitizeUser);
  const totalRevenueInr = state.payments.reduce((sum, p) => sum + p.amountInr, 0);
  const totalPayoutsInr = state.ledger
    .filter((l) => l.type === 'withdrawal')
    .reduce((sum, l) => sum + Math.abs(l.amountInr), 0);

  res.json({
    metrics: {
      totalUsers: users.length,
      verifiedSeniors: users.filter((u) => u.role === 'senior' && u.verificationStatus === 'verified').length,
      pendingVerifications: users.filter((u) => u.role === 'senior' && u.verificationStatus === 'pending').length,
      totalReviews: state.reviews.length,
      totalPosts: state.posts.length,
      openReports: state.reports.filter((r) => r.status === 'open').length,
      totalRevenueInr,
      totalPayoutsInr,
    },
    users,
    reports: state.reports,
    payments: state.payments,
    ledger: state.ledger.slice(0, 30),
  });
});

app.post('/api/admin/seniors/:id/verify', requireAdmin, (req, res) => {
  const state = getState();
  const senior = state.users.find((u) => u.id === req.params.id && u.role === 'senior');
  if (!senior) return res.status(404).json({ error: 'Senior not found.' });

  const status = req.body?.status === 'verified' ? 'verified' : 'unverified';
  senior.verificationStatus = status;
  if (status === 'verified') {
    if (!senior.badges.includes('Verified Campus ID')) {
      senior.badges.unshift('Verified Campus ID');
    }
    awardSeniorContribution(senior.id, 'review', 'Campus ID verification approved by moderation team', 100, 0);
    addNotification(
      senior.id,
      'Campus verification approved',
      'Your Verified Campus ID status is now live across reviews and the Senior Directory.',
      'dashboard-senior'
    );
  }
  if (senior.collegeId) {
    recomputeCollegeMetrics(senior.collegeId);
  }
  persist();
  res.json({ senior: sanitizeUser(senior) });
});

app.post('/api/admin/reports/:id/resolve', requireAdmin, (req, res) => {
  const state = getState();
  const report = state.reports.find((r) => r.id === req.params.id);
  if (!report) return res.status(404).json({ error: 'Report not found.' });

  const action = req.body?.action === 'removed' ? 'removed' : 'dismissed';
  report.status = action;

  if (action === 'removed') {
    if (report.targetType === 'post') {
      state.posts = state.posts.filter((p) => p.id !== report.targetId);
    } else if (report.targetType === 'review') {
      const target = state.reviews.find((r) => r.id === report.targetId);
      state.reviews = state.reviews.filter((r) => r.id !== report.targetId);
      if (target) recomputeCollegeMetrics(target.collegeId);
    } else if (report.targetType === 'comment') {
      state.comments = state.comments.filter((c) => c.id !== report.targetId);
    }
  }

  persist();
  res.json({ report });
});

// ============================================================================
// HTTP + WebSocket Server & Vite Middleware
// ============================================================================
async function startServer() {
  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (request, socket, head) => {
    const urlPath = (request.url || '').split('?')[0];
    if (urlPath === '/ws') {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    }
  });

  wss.on('connection', (ws) => {
    const client: ConnectedClient = { ws };
    wsClients.add(client);

    ws.on('message', (raw) => {
      try {
        const data = JSON.parse(raw.toString());
        if (data.type === 'auth' && typeof data.token === 'string') {
          const session = verifySessionToken(data.token);
          if (session) {
            client.userId = session.userId;
            const u = getState().users.find((x) => x.id === session.userId);
            client.userName = u?.name || 'Member';
            ws.send(JSON.stringify({ type: 'auth:ok', userId: session.userId }));
            broadcastPresence();
          }
        } else if (data.type === 'typing' && client.userId && typeof data.conversationId === 'string') {
          const convo = getState().conversations.find((c) => c.id === data.conversationId);
          if (convo && (convo.studentId === client.userId || convo.seniorId === client.userId)) {
            const otherId = convo.studentId === client.userId ? convo.seniorId : convo.studentId;
            sendToUsers([otherId], {
              type: 'typing',
              conversationId: convo.id,
              userId: client.userId,
              userName: client.userName,
              isTyping: Boolean(data.isTyping),
            });
          }
        }
      } catch {
        // Ignore malformed socket frames
      }
    });

    ws.on('close', () => {
      wsClients.delete(client);
      broadcastPresence();
    });
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  const PORT = 3000;
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Campus Unfiltered server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
