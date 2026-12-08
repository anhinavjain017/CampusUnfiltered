import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  Calendar,
  CreditCard,
  MessageSquare,
  Settings,
  Star,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../lib/api';
import { EmptyState, InteractiveStars, SkeletonCard } from '../components/UI';
import type {
  College,
  CommunityPost,
  Conversation,
  CounsellingSession,
  PaymentRecord,
  UserProfile,
} from '../types';

interface StudentDashboardData {
  user: UserProfile;
  bookmarkedColleges: College[];
  savedPosts: CommunityPost[];
  sessions: CounsellingSession[];
  payments: PaymentRecord[];
  conversations: Array<Conversation & { otherUser: UserProfile | null }>;
  recommendedColleges: College[];
}

export function StudentDashboardPage() {
  const { token, user, navigate, toggleBookmark, refreshMe, pushToast } = useApp();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<StudentDashboardData | null>(null);

  // Rating modal state
  const [ratingSession, setRatingSession] = useState<CounsellingSession | null>(null);
  const [ratingVal, setRatingVal] = useState(5);
  const [ratingFeedback, setRatingFeedback] = useState('');

  // Privacy & Preferences state
  const [targetExam, setTargetExam] = useState('');
  const [targetBudget, setTargetBudget] = useState('18');
  const [anonDefault, setAnonDefault] = useState(false);
  const [savingPrefs, setSavingPrefs] = useState(false);

  const loadDashboard = async () => {
    if (!token) return;
    setLoading(true);
    try {
      const res = await apiRequest<StudentDashboardData>('/api/student/dashboard', { token });
      setData(res);
      setTargetExam(res.user.targetExam || 'JEE Main / BITSAT');
      setTargetBudget(String(res.user.targetBudgetLakhs || 18));
      setAnonDefault(Boolean(res.user.privacyAnonymousDefault));
    } catch (err: any) {
      pushToast(err?.message || 'Could not load student dashboard', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) loadDashboard();
    else setLoading(false);
  }, [token]);

  const handleRateSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !ratingSession) return;
    try {
      await apiRequest(`/api/sessions/${ratingSession.id}/rate`, {
        method: 'POST',
        token,
        body: { rating: ratingVal, feedback: ratingFeedback },
      });
      pushToast('Feedback submitted! Senior credibility and rating updated.', 'success');
      setRatingSession(null);
      setRatingFeedback('');
      loadDashboard();
    } catch (err: any) {
      pushToast(err?.message || 'Failed to submit feedback', 'error');
    }
  };

  const handleSavePreferences = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSavingPrefs(true);
    try {
      await apiRequest('/api/auth/profile', {
        method: 'PATCH',
        token,
        body: {
          targetExam,
          targetBudgetLakhs: Number(targetBudget) || 18,
          privacyAnonymousDefault: anonDefault,
        },
      });
      await refreshMe();
      await loadDashboard();
      pushToast('Preferences and privacy settings saved', 'success');
    } catch (err: any) {
      pushToast(err?.message || 'Could not save settings', 'error');
    } finally {
      setSavingPrefs(false);
    }
  };

  if (!token || !user) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16">
        <EmptyState
          title="Sign in to view your Student Dashboard"
          description="Track bookmarked colleges, active senior conversations, booked 1-on-1 calls, and subscription receipts in one place."
          actionLabel="Sign In or Create Account"
          onAction={() => navigate('auth')}
        />
      </div>
    );
  }

  if (loading || !data) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-10 grid grid-cols-1 md:grid-cols-3 gap-6">
        <SkeletonCard />
        <SkeletonCard />
        <SkeletonCard />
      </div>
    );
  }

  const planLabel =
    data.user.subscriptionPlan === 'premium'
      ? 'Decision Pro'
      : data.user.subscriptionPlan === 'monthly'
        ? 'Explorer Monthly'
        : 'Free Plan';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
        <div>
          <p className="text-xs font-medium text-[#2563EB] dark:text-[#60A5FA]">
            Student Decision Workspace
          </p>
          <h1 className="font-display text-3xl font-bold text-slate-950 dark:text-white mt-1">
            Welcome, {data.user.name}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Current tier: <strong className="text-slate-900 dark:text-white">{planLabel}</strong> ·{' '}
            {data.bookmarkedColleges.length} shortlisted colleges · {data.sessions.length} counselling sessions
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('pricing')}
            className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold cursor-pointer"
          >
            Manage Subscription
          </button>
          <button
            type="button"
            onClick={() => navigate('colleges')}
            className="px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold cursor-pointer"
          >
            Explore Colleges
          </button>
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left 8 Cols */}
        <div className="lg:col-span-8 space-y-8">
          {/* Bookmarked Colleges */}
          <section className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A]">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-lg font-bold flex items-center gap-2">
                <Bookmark className="w-4 h-4 text-[#2563EB]" />
                <span>Saved Colleges ({data.bookmarkedColleges.length})</span>
              </h2>
              <button
                type="button"
                onClick={() => navigate('colleges')}
                className="text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA] hover:underline cursor-pointer"
              >
                Add more
              </button>
            </div>
            {data.bookmarkedColleges.length === 0 ? (
              <p className="text-sm text-slate-500">
                No colleges bookmarked yet. Save campuses while browsing to compare fees and connect with their seniors.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {data.bookmarkedColleges.map((c) => (
                  <div key={c.id} className="py-3.5 flex items-center justify-between gap-4">
                    <div>
                      <button
                        type="button"
                        onClick={() => navigate('college-detail', c.slug)}
                        className="font-semibold text-sm text-slate-950 dark:text-white hover:text-[#2563EB] cursor-pointer"
                      >
                        {c.shortName}
                      </button>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {c.city} · Median ₹{c.medianPackageLpa} LPA · Total Fee ₹{c.totalFeeLakhs}L ·{' '}
                        {c.verifiedSeniorCount} seniors
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <button
                        type="button"
                        onClick={() => navigate('college-detail', c.slug)}
                        className="text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA] cursor-pointer"
                      >
                        Open
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await toggleBookmark(c.id);
                          loadDashboard();
                        }}
                        className="text-xs text-slate-400 hover:text-rose-500 cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Booked 1-on-1 Counselling Sessions */}
          <section className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A]">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-lg font-bold flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[#2563EB]" />
                <span>1-on-1 Counselling Sessions ({data.sessions.length})</span>
              </h2>
              <button
                type="button"
                onClick={() => navigate('seniors')}
                className="text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA] hover:underline cursor-pointer"
              >
                Book new session
              </button>
            </div>
            {data.sessions.length === 0 ? (
              <p className="text-sm text-slate-500">
                No counselling sessions scheduled yet. Visit any verified senior profile to reserve a 30-minute slot.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {data.sessions.map((s) => (
                  <div key={s.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-semibold text-slate-950 dark:text-white">
                        {s.seniorName} · {s.collegeName}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {s.slotLabel} · {s.topic} ·{' '}
                        <span className="capitalize font-medium text-slate-700 dark:text-slate-300">
                          {s.status}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {s.ratingGiven ? (
                        <span className="font-mono text-xs text-amber-600 dark:text-amber-400 inline-flex items-center gap-1">
                          <Star className="w-3.5 h-3.5 fill-current" /> Rated {s.ratingGiven}/5
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setRatingSession(s);
                            setRatingVal(5);
                          }}
                          className="px-3 py-1.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold cursor-pointer"
                        >
                          Complete & Rate
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Recommendations based on Budget */}
          <section className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A]">
            <h2 className="font-display text-lg font-bold">
              High-ROI Picks Within Your ₹{targetBudget}L Budget
            </h2>
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
              {data.recommendedColleges.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => navigate('college-detail', c.slug)}
                  className="text-left p-4 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-[#2563EB] transition-colors cursor-pointer"
                >
                  <div className="font-display font-bold text-sm text-slate-950 dark:text-white">
                    {c.shortName}
                  </div>
                  <div className="text-xs text-slate-500 mt-1">
                    Fee ₹{c.totalFeeLakhs}L · Median ₹{c.medianPackageLpa} LPA
                  </div>
                  <div className="text-xs font-mono text-emerald-600 dark:text-emerald-400 mt-2">
                    ROI {c.ratings.roi.toFixed(1)} / 5.0
                  </div>
                </button>
              ))}
            </div>
          </section>
        </div>

        {/* Right 4 Cols: Conversations + Payments + Privacy */}
        <div className="lg:col-span-4 space-y-6">
          <section className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A]">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-display text-base font-bold flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-[#2563EB]" />
                <span>Recent Chats</span>
              </h3>
              <button
                type="button"
                onClick={() => navigate('messages')}
                className="text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA] inline-flex items-center gap-1 cursor-pointer"
              >
                Open <ArrowRight className="w-3 h-3" />
              </button>
            </div>
            {data.conversations.length === 0 ? (
              <p className="text-xs text-slate-500">No active senior chats yet.</p>
            ) : (
              <div className="space-y-3">
                {data.conversations.slice(0, 4).map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => navigate('messages')}
                    className="w-full text-left pb-3 border-b border-slate-100 dark:border-slate-800 last:border-0 last:pb-0 cursor-pointer"
                  >
                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {c.otherUser?.name || 'Senior'}
                    </div>
                    <div className="text-xs text-slate-500 truncate mt-0.5">
                      {c.lastMessagePreview}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </section>

          <section className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A]">
            <h3 className="font-display text-base font-bold flex items-center gap-2 mb-3">
              <CreditCard className="w-4 h-4 text-[#2563EB]" />
              <span>Payment History</span>
            </h3>
            {data.payments.length === 0 ? (
              <p className="text-xs text-slate-500">
                Currently on Free plan. Upgrade any time for unlimited senior conversations.
              </p>
            ) : (
              <div className="space-y-2.5 text-xs">
                {data.payments.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800 last:border-0"
                  >
                    <div>
                      <div className="font-semibold capitalize">{p.plan} plan</div>
                      <div className="text-slate-500 font-mono">{p.gatewayOrderId}</div>
                    </div>
                    <div className="font-mono font-semibold">₹{p.amountInr}</div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <form
            onSubmit={handleSavePreferences}
            className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] space-y-3"
          >
            <h3 className="font-display text-base font-bold flex items-center gap-2">
              <Settings className="w-4 h-4 text-[#2563EB]" />
              <span>Preferences & Privacy</span>
            </h3>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Target Entrance Exam</label>
              <input
                type="text"
                value={targetExam}
                onChange={(e) => setTargetExam(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Max 4-Year Budget (₹ Lakhs)</label>
              <input
                type="number"
                min={2}
                max={50}
                value={targetBudget}
                onChange={(e) => setTargetBudget(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
              />
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={anonDefault}
                onChange={(e) => setAnonDefault(e.target.checked)}
              />
              <span>Default to anonymous posting in community</span>
            </label>
            <button
              type="submit"
              disabled={savingPrefs}
              className="w-full py-2 rounded-lg bg-slate-900 dark:bg-slate-800 hover:bg-[#2563EB] text-white text-xs font-semibold cursor-pointer"
            >
              {savingPrefs ? 'Saving...' : 'Save Settings'}
            </button>
          </form>
        </div>
      </div>

      {/* Rate Senior Modal */}
      {ratingSession && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleRateSession}
            className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6 space-y-4"
          >
            <h3 className="font-display text-lg font-bold">
              Rate Your Session with {ratingSession.seniorName}
            </h3>
            <p className="text-xs text-slate-500">
              Rate based on honesty and clarity — never whether the opinion was positive or negative.
            </p>
            <InteractiveStars label="Helpfulness Rating" value={ratingVal} onChange={setRatingVal} />
            <textarea
              rows={3}
              value={ratingFeedback}
              onChange={(e) => setRatingFeedback(e.target.value)}
              placeholder="Optional note on what helped you most..."
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRatingSession(null)}
                className="px-4 py-2 text-xs font-medium text-slate-500 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#2563EB] text-white text-xs font-semibold cursor-pointer"
              >
                Submit Rating
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
