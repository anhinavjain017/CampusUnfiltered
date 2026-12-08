import React, { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Award, CheckCircle2, IndianRupee, Wallet } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../lib/api';
import { EmptyState, SkeletonCard } from '../components/UI';
import type { CollegeReview, CounsellingSession, EarningLedgerItem, UserProfile } from '../types';

interface SeniorDashPayload {
  senior: UserProfile;
  ledger: EarningLedgerItem[];
  sessions: CounsellingSession[];
  reviews: CollegeReview[];
  conversationsCount: number;
}

export function SeniorDashboardPage() {
  const { token, user, navigate, refreshMe, pushToast } = useApp();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<SeniorDashPayload | null>(null);
  const [withdrawAmount, setWithdrawAmount] = useState('500');
  const [destination, setDestination] = useState('');
  const [withdrawing, setWithdrawing] = useState(false);

  const loadSeniorDash = async () => {
    if (!token) return;
    setLoading(true);
    try {
      const res = await apiRequest<SeniorDashPayload>('/api/senior/dashboard', { token });
      setData(res);
    } catch (err: any) {
      pushToast(err?.message || 'Could not load senior dashboard', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token && user?.role === 'senior') loadSeniorDash();
    else setLoading(false);
  }, [token, user?.role]);

  const chartData = useMemo(() => {
    if (!data) return [];
    const buckets: Record<string, number> = {
      Reviews: 0,
      Answers: 0,
      Discussions: 0,
      Counselling: 0,
    };
    for (const item of data.ledger) {
      if (item.amountInr <= 0) continue;
      if (item.type === 'review') buckets.Reviews += item.amountInr;
      else if (item.type === 'answer') buckets.Answers += item.amountInr;
      else if (item.type === 'discussion') buckets.Discussions += item.amountInr;
      else if (item.type === 'counselling') buckets.Counselling += item.amountInr;
    }
    return Object.entries(buckets).map(([source, amount]) => ({ source, amount }));
  }, [data]);

  const handleWithdraw = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setWithdrawing(true);
    try {
      await apiRequest('/api/senior/withdraw', {
        method: 'POST',
        token,
        body: { amountInr: Number(withdrawAmount), destination },
      });
      pushToast(`Withdrawal request for ₹${withdrawAmount} submitted`, 'success');
      setDestination('');
      await refreshMe();
      await loadSeniorDash();
    } catch (err: any) {
      pushToast(err?.message || 'Withdrawal failed', 'error');
    } finally {
      setWithdrawing(false);
    }
  };

  const handleCompleteSession = async (sessionId: string) => {
    if (!token) return;
    try {
      await apiRequest(`/api/sessions/${sessionId}/complete`, { method: 'POST', token });
      pushToast('Session marked completed! Points & payout credited to your balance.', 'success');
      await refreshMe();
      await loadSeniorDash();
    } catch (err: any) {
      pushToast(err?.message || 'Could not complete session', 'error');
    }
  };

  if (!token || !user || user.role !== 'senior') {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16">
        <EmptyState
          title="Senior Earnings Dashboard"
          description="Sign up or log in with a College Senior account to earn credibility points and INR payouts for honest reviews, Q&A, and 1-on-1 counselling."
          actionLabel="Create Senior Account"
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

  const s = data.senior;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
        <div>
          <p className="text-xs font-medium text-[#2563EB] dark:text-[#60A5FA]">
            Senior Contributor & Earnings Console
          </p>
          <h1 className="font-display text-3xl font-bold text-slate-950 dark:text-white mt-1">
            {s.name} · {s.collegeName || 'Campus Mentor'}
          </h1>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 flex flex-wrap items-center gap-2">
            {s.verificationStatus === 'verified' ? (
              <span className="text-emerald-600 dark:text-emerald-400 font-semibold inline-flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> Verified Campus ID
              </span>
            ) : (
              <span className="text-amber-600 dark:text-amber-400 font-medium">
                Verification pending admin review
              </span>
            )}
            <span>·</span>
            <span>Rewards are strictly tied to helpfulness & verified contributions, never positive bias.</span>
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => navigate('colleges')}
            className="px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold cursor-pointer"
          >
            Publish Review (+₹150)
          </button>
          <button
            type="button"
            onClick={() => navigate('community')}
            className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer"
          >
            Answer Questions (+₹40)
          </button>
        </div>
      </div>

      {/* 4 KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A]">
          <div className="text-xs text-slate-500">Total Earnings</div>
          <div className="font-mono text-2xl font-bold text-slate-950 dark:text-white mt-1">
            ₹{s.totalEarningsInr.toLocaleString('en-IN')}
          </div>
        </div>
        <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A]">
          <div className="text-xs text-slate-500">Available to Withdraw</div>
          <div className="font-mono text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">
            ₹{s.availableBalanceInr.toLocaleString('en-IN')}
          </div>
        </div>
        <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A]">
          <div className="text-xs text-slate-500">Credibility Points</div>
          <div className="font-mono text-2xl font-bold text-slate-950 dark:text-white mt-1">
            {s.credibilityPoints} pts
          </div>
        </div>
        <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A]">
          <div className="text-xs text-slate-500">Completed Interactions</div>
          <div className="font-mono text-2xl font-bold text-slate-950 dark:text-white mt-1">
            {s.studentsHelped + s.reviewsPublished}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left 8 Cols: Chart + Sessions + Transaction Ledger */}
        <div className="lg:col-span-8 space-y-6">
          {/* Earnings Breakdown Chart */}
          <section className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A]">
            <h2 className="font-display text-base font-bold text-slate-950 dark:text-white">
              Contribution Earnings by Source (INR)
            </h2>
            <div className="h-60 mt-4">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.2} />
                  <XAxis dataKey="source" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="amount" fill="#2563EB" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* Scheduled Counselling Sessions */}
          <section className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A]">
            <h2 className="font-display text-base font-bold text-slate-950 dark:text-white mb-4">
              Booked 1-on-1 Sessions ({data.sessions.length})
            </h2>
            {data.sessions.length === 0 ? (
              <p className="text-sm text-slate-500">
                No student bookings yet. Answering community questions boosts your profile discovery.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {data.sessions.map((ses) => (
                  <div key={ses.id} className="py-3 flex items-center justify-between gap-4">
                    <div>
                      <div className="text-sm font-semibold">{ses.studentName}</div>
                      <div className="text-xs text-slate-500">
                        {ses.slotLabel} · {ses.topic} · <span className="capitalize">{ses.status}</span>
                      </div>
                    </div>
                    {ses.status === 'scheduled' ? (
                      <button
                        type="button"
                        onClick={() => handleCompleteSession(ses.id)}
                        className="px-3.5 py-1.5 rounded-lg bg-[#2563EB] text-white text-xs font-semibold cursor-pointer"
                      >
                        Mark Completed
                      </button>
                    ) : (
                      <span className="text-xs font-mono text-emerald-600 dark:text-emerald-400">
                        Credited
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Transaction & Contribution Ledger */}
          <section className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A]">
            <h2 className="font-display text-base font-bold text-slate-950 dark:text-white mb-4">
              Contribution & Payout Ledger
            </h2>
            {data.ledger.length === 0 ? (
              <p className="text-sm text-slate-500">
                Your earnings history will populate automatically when you publish a college review, reply to a student question, or complete a counselling call.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                      <th className="py-2.5 pr-3">Contribution</th>
                      <th className="py-2.5 px-3 text-right">Points</th>
                      <th className="py-2.5 px-3 text-right">Amount</th>
                      <th className="py-2.5 pl-3 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {data.ledger.map((item) => (
                      <tr key={item.id}>
                        <td className="py-3 pr-3">
                          <div className="font-medium text-slate-900 dark:text-slate-100">
                            {item.description}
                          </div>
                          <div className="text-[11px] text-slate-400 capitalize">
                            {item.type} · {new Date(item.createdAt).toLocaleDateString()}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right font-mono">
                          {item.pointsDelta > 0 ? `+${item.pointsDelta}` : '—'}
                        </td>
                        <td
                          className={`py-3 px-3 text-right font-mono font-semibold ${
                            item.amountInr < 0
                              ? 'text-slate-600 dark:text-slate-300'
                              : 'text-emerald-600 dark:text-emerald-400'
                          }`}
                        >
                          {item.amountInr >= 0 ? `+₹${item.amountInr}` : `-₹${Math.abs(item.amountInr)}`}
                        </td>
                        <td className="py-3 pl-3 text-right capitalize text-slate-500">
                          {item.status}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>

        {/* Right 4 Cols: Withdrawal Interface & Badges */}
        <aside className="lg:col-span-4 space-y-6">
          <form
            onSubmit={handleWithdraw}
            className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] space-y-4"
          >
            <div className="flex items-center gap-2">
              <Wallet className="w-4 h-4 text-[#2563EB]" />
              <h2 className="font-display text-base font-bold">Withdraw Earnings</h2>
            </div>
            <p className="text-xs text-slate-500">
              Minimum withdrawal ₹250. Settled directly to Indian UPI IDs or IMPS bank accounts.
            </p>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Amount (INR)
              </label>
              <div className="relative">
                <IndianRupee className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="number"
                  min={250}
                  max={Math.max(250, s.availableBalanceInr)}
                  value={withdrawAmount}
                  onChange={(e) => setWithdrawAmount(e.target.value)}
                  className="w-full pl-8 pr-3 py-2 text-sm font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                UPI ID or Bank IFSC / Account
              </label>
              <input
                type="text"
                required
                minLength={5}
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                placeholder="yourname@okaxis"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
              />
            </div>
            <button
              type="submit"
              disabled={withdrawing || s.availableBalanceInr < 250}
              className="w-full py-2.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 text-white text-sm font-semibold cursor-pointer"
            >
              {withdrawing
                ? 'Processing...'
                : s.availableBalanceInr < 250
                  ? 'Earn ₹250 to Withdraw'
                  : 'Request Payout'}
            </button>
          </form>

          <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] space-y-3">
            <div className="flex items-center gap-2 font-display text-base font-bold">
              <Award className="w-4 h-4 text-[#2563EB]" />
              <span>Earned Milestones</span>
            </div>
            <div className="text-xs text-slate-600 dark:text-slate-400 space-y-2">
              {s.badges.map((b) => (
                <div key={b} className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  <span>{b}</span>
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
