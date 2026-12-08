export type UserRole = 'student' | 'senior' | 'admin';
export type SubscriptionPlan = 'free' | 'monthly' | 'premium';
export type VerificationStatus = 'unverified' | 'pending' | 'verified';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatarUrl?: string;
  initials: string;
  avatarTone: string;
  subscriptionPlan: SubscriptionPlan;
  subscriptionExpiresAt?: string;
  // Senior-specific fields
  collegeId?: string;
  collegeName?: string;
  branch?: string;
  batchYear?: number;
  bio?: string;
  expertise: string[];
  verificationStatus: VerificationStatus;
  credibilityPoints: number;
  rating: number;
  ratingCount: number;
  studentsHelped: number;
  reviewsPublished: number;
  helpfulPercentage: number;
  badges: string[];
  sessionRateInr: number;
  availabilitySlots: string[];
  totalEarningsInr: number;
  availableBalanceInr: number;
  // Student preferences & privacy
  targetExam?: string;
  targetBudgetLakhs?: number;
  preferredStreams?: string[];
  privacyAnonymousDefault?: boolean;
  privacyShowEmail?: boolean;
  isDemoSeed?: boolean;
  createdAt: string;
}

export interface CollegeRatings {
  placements: number;
  academics: number;
  campusLife: number;
  faculty: number;
  infrastructure: number;
  roi: number;
}

export interface College {
  id: string;
  slug: string;
  name: string;
  shortName: string;
  city: string;
  state: string;
  type: 'IIT' | 'NIT' | 'BITS' | 'IIIT' | 'Private' | 'Central' | 'State';
  streams: string[];
  establishedYear: number;
  nirfRank: number;
  annualFeeLakhs: number;
  totalFeeLakhs: number;
  medianPackageLpa: number;
  highestPackageLpa: number;
  placementRatePct: number;
  internshipRatePct: number;
  hostelSummary: string;
  campusCulture: string;
  academicsSummary: string;
  infrastructureSummary: string;
  topRecruiters: string[];
  heroImage?: string;
  crestColor: string;
  ratings: CollegeRatings;
  overallRating: number;
  reviewCount: number;
  verifiedSeniorCount: number;
  groundTruthTakeaway: string;
  isDemoSeed?: boolean;
}

export interface CollegeReview {
  id: string;
  collegeId: string;
  authorId: string;
  authorName: string;
  authorBranch: string;
  authorBatch: number;
  isAnonymous: boolean;
  isVerified: boolean;
  isDemoSeed?: boolean;
  title: string;
  pros: string;
  cons: string;
  hostelNote: string;
  placementNote: string;
  ratings: CollegeRatings;
  overallRating: number;
  helpfulCount: number;
  helpfulBy: string[];
  createdAt: string;
}

export interface CommunityComment {
  id: string;
  postId: string;
  parentId?: string;
  authorId: string;
  authorName: string;
  authorRole: UserRole;
  authorCollege?: string;
  isAnonymous: boolean;
  isVerified: boolean;
  body: string;
  upvotes: number;
  upvotedBy: string[];
  createdAt: string;
}

export interface CommunityPost {
  id: string;
  community: string;
  collegeId?: string;
  category: 'Question' | 'Ground Reality' | 'Placements' | 'Hostel & Life' | 'Admissions' | 'Review';
  title: string;
  body: string;
  authorId: string;
  authorName: string;
  authorRole: UserRole;
  authorCollege?: string;
  isAnonymous: boolean;
  isVerified: boolean;
  isDemoSeed?: boolean;
  upvotes: number;
  downvotes: number;
  votesBy: Record<string, 1 | -1>;
  commentCount: number;
  createdAt: string;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  body: string;
  createdAt: string;
}

export interface Conversation {
  id: string;
  studentId: string;
  seniorId: string;
  collegeId?: string;
  topic: string;
  status: 'pending' | 'active' | 'completed';
  lastMessagePreview: string;
  lastMessageAt: string;
  createdAt: string;
}

export interface CounsellingSession {
  id: string;
  studentId: string;
  studentName: string;
  seniorId: string;
  seniorName: string;
  collegeName: string;
  slotLabel: string;
  topic: string;
  feeInr: number;
  status: 'scheduled' | 'completed' | 'cancelled';
  ratingGiven?: number;
  feedbackGiven?: string;
  createdAt: string;
}

export interface EarningLedgerItem {
  id: string;
  seniorId: string;
  type: 'review' | 'answer' | 'discussion' | 'counselling' | 'withdrawal';
  description: string;
  pointsDelta: number;
  amountInr: number;
  status: 'credited' | 'processing' | 'paid';
  createdAt: string;
}

export interface PaymentRecord {
  id: string;
  userId: string;
  userName: string;
  plan: SubscriptionPlan;
  amountInr: number;
  method: string;
  gatewayOrderId: string;
  mode: 'razorpay_live' | 'razorpay_test';
  status: 'paid' | 'failed';
  createdAt: string;
}

export interface ModerationReport {
  id: string;
  targetType: 'review' | 'post' | 'comment';
  targetId: string;
  targetExcerpt: string;
  reporterId: string;
  reporterName: string;
  reason: string;
  status: 'open' | 'dismissed' | 'removed';
  createdAt: string;
}

export interface AppNotification {
  id: string;
  userId: string;
  title: string;
  body: string;
  linkView: string;
  read: boolean;
  createdAt: string;
}

export interface AiCollegeMatchResult {
  summary: string;
  matches: Array<{
    collegeId: string;
    collegeName: string;
    fitLabel: 'Strong Fit' | 'Balanced Fit' | 'Stretch Option';
    rationale: string;
    questionsToAskSeniors: string[];
  }>;
  disclaimer: string;
}
