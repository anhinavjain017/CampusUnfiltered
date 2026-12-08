import React, { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CheckCircle2, Shield, Trash2, XCircle } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../lib/api';
import type { EarningLedgerItem, ModerationReport, PaymentRecord, UserProfile } from '../types';

interface AdminOverview {
  metrics: {
    totalUsers: number;
    verifiedSeniors: number;
    pendingVerifications: number;
    totalReviews: number;
    totalPosts: number;
    openReports: number;
    totalRevenueInr: number;
    totalPayoutsInr: number;
  };
  users: UserProfile[];
  reports: ModerationReport[];
  payments: PaymentRecord[];
  ledger: EarningLedgerItem[];
}

export function AdminDashboardPage() {
  const { token, user, setSession, pushToast } = useApp();
  const [adminStatus, setAdminStatus] = useState<{ isClaimed: boolean; configuredViaEnv: boolean } | null>(
    null
  );
  const [passcode, setPasscode] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    apiRequest<{ isClaimed: boolean; configuredViaEnv: boolean }>('/api/auth/admin-status')
      .then(setAdminStatus)
      .catch(() => {});
  }, []);

  const loadOverview = async (authToken: string) => {
    setLoading(true);
    try {
      const res = await apiRequest<AdminOverview>('/api/admin/overview', { token: authToken });
      setOverview(res);
    } catch (err: any) {
      pushToast(err?.message || 'Could not load admin analytics', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token && user?.role === 'admin') {
      loadOverview(token);
    }
  }, [token, user?.role]);

  const handleAdminAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);
    try {
      const endpoint = adminStatus?.isClaimed ? '/api/auth/admin-login' : '/api/auth/admin-claim';
      const res = await apiRequest<{ token: string; user: UserProfile }>(endpoint, {
        method: 'POST',
        body: { passcode },
      });
      setSession(res.token, res.user);
      setPasscode('');
      pushToast('Signed in to Admin Console', 'success');
    } catch (err: any) {
      setAuthError(err?.message || 'Admin authentication failed');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleVerifySenior = async (seniorId: string, status: 'verified' | 'unverified') => {
    if (!token) return;
    try {
      await apiRequest(`/api/admin/seniors/${seniorId}/verify`, {
        method: 'POST',
        token,
        body: { status },
      });
      pushToast(
        status === 'verified' ? 'Senior campus ID verified' : 'Senior verification revoked',
        'success'
      );
      loadOverview(token);
    } catch (err: any) {
      pushToast(err?.message || 'Action failed', 'error');
    }
  };

  const handleResolveReport = async (reportId: string, action: 'dismissed' | 'removed') => {
    if (!token) return;
    try {
      await apiRequest(`/api/admin/reports/${reportId}/resolve`, {
        method: 'POST',
        token,
        body: { action },
      });
      pushToast(
        action === 'removed' ? 'Flagged content removed' : 'Report dismissed',
        'success'
      );
      loadOverview(token);
    } catch (err: any) {
      pushToast(err?.message || 'Could not resolve report', 'error');
    }
  };

  // First-Run Admin Claim or Passcode Gate
  if (!token || user?.role !== 'admin') {
    return (
      <div className="max-w-md mx-auto px-4 py-16">
        <form
          onSubmit={handleAdminAuth}
          className="p-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] space-y-5"
        >
          <div className="flex items-center gap-2.5">
            <Shield className="w-5 h-5 text-[#2563EB]" />
            <h1 className="font-display text-xl font-bold text-slate-950 dark:text-white">
              {adminStatus?.isClaimed ? 'Admin Console Sign In' : 'Claim Admin Access'}
            </h1>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            {adminStatus?.isClaimed
              ? 'Enter your platform administrator passcode to manage senior verifications, content moderation, and payouts.'
              : 'First-run setup: choose a strong admin passcode (8+ characters) to secure the moderation console. Once claimed, it locks automatically.'}
          </p>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              {adminStatus?.isClaimed ? 'Admin Passcode' : 'Create Admin Passcode'}
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              placeholder="Minimum 8 characters"
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent focus:outline-none focus:border-[#2563EB]"
            />
          </div>
          {authError && (
            <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-xs text-rose-700 dark:text-rose-300">
              {authError}
            </div>
          )}
          <button
            type="submit"
            disabled={authLoading}
            className="w-full py-2.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold cursor-pointer"
          >
            {authLoading
              ? 'Verifying...'
              : adminStatus?.isClaimed
                ? 'Unlock Admin Console'
                : 'Claim & Open Admin Console'}
          </button>
        </form>
      </div>
    );
  }

  if (loading || !overview) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-12 text-sm text-slate-500">
        Loading platform administration data...
      </div>
    );
  }

  const m = overview.metrics;
  const seniorsList = overview.users.filter((u) => u.role === 'senior');
  const chartData = [
    { name: 'Users', count: m.totalUsers },
    { name: 'Verified Seniors', count: m.verifiedSeniors },
    { name: 'Reviews', count: m.totalReviews },
    { name: 'Posts', count: m.totalPosts },
    { name: 'Open Reports', count: m.openReports },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="pb-6 border-b border-slate-200 dark:border-slate-800">
        <p className="text-xs font-medium text-[#2563EB] dark:text-[#60A5FA]">
          Trust, Safety & Platform Operations
        </p>
        <h1 className="font-display text-3xl font-bold text-slate-950 dark:text-white mt-1">
          Campus Unfiltered Admin Console
        </h1>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A]">
          <div className="text-xs text-slate-500">Total Accounts</div>
          <div className="font-mono text-2xl font-bold mt-1">{m.totalUsers}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {m.verifiedSeniors} verified · {m.pendingVerifications} pending
          </div>
        </div>
        <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A]">
          <div className="text-xs text-slate-500">Open Moderation Reports</div>
          <div className="font-mono text-2xl font-bold text-amber-600 dark:text-amber-400 mt-1">
            {m.openReports}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {m.totalReviews} reviews · {m.totalPosts} threads
          </div>
        </div>
        <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A]">
          <div className="text-xs text-slate-500">Subscription Revenue</div>
          <div className="font-mono text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">
            ₹{m.totalRevenueInr.toLocaleString('en-IN')}
          </div>
        </div>
        <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A]">
          <div className="text-xs text-slate-500">Senior Payouts Settled</div>
          <div className="font-mono text-2xl font-bold mt-1">
            ₹{m.totalPayoutsInr.toLocaleString('en-IN')}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Senior Verification Queue */}
        <section className="lg:col-span-7 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A]">
          <h2 className="font-display text-lg font-bold mb-4">
            Senior Verification & User Directory ({seniorsList.length})
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  <th className="py-2.5 pr-3">Senior</th>
                  <th className="py-2.5 px-3">Campus</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 pl-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {seniorsList.map((s) => (
                  <tr key={s.id}>
                    <td className="py-3 pr-3">
                      <div className="font-semibold text-slate-900 dark:text-slate-100">{s.name}</div>
                      <div className="text-slate-500">{s.branch}</div>
                    </td>
                    <td className="py-3 px-3">{s.collegeName || '—'}</td>
                    <td className="py-3 px-3">
                      <span
                        className={`font-medium capitalize ${
                          s.verificationStatus === 'verified'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {s.verificationStatus}
                      </span>
                    </td>
                    <td className="py-3 pl-3 text-right">
                      {s.verificationStatus !== 'verified' ? (
                        <button
                          type="button"
                          onClick={() => handleVerifySenior(s.id, 'verified')}
                          className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <CheckCircle2 className="w-3 h-3" /> Verify
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleVerifySenior(s.id, 'unverified')}
                          className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 hover:text-rose-500 font-medium cursor-pointer"
                        >
                          Revoke
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Platform Analytics Chart */}
        <section className="lg:col-span-5 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A]">
          <h2 className="font-display text-lg font-bold mb-4">Platform Activity Overview</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.2} />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#2563EB" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Moderation Reports Queue */}
      <section className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A]">
        <h2 className="font-display text-lg font-bold mb-4">
          Reported Content Queue ({overview.reports.length})
        </h2>
        {overview.reports.length === 0 ? (
          <p className="text-sm text-slate-500">No reports in the moderation queue.</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {overview.reports.map((r) => (
              <div key={r.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="text-xs text-slate-500">
                    <span className="uppercase font-mono">{r.targetType}</span> · Reported by{' '}
                    {r.reporterName} · <span className="capitalize font-semibold">{r.status}</span>
                  </div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                    “{r.targetExcerpt}”
                  </div>
                  <div className="text-xs text-slate-600 dark:text-slate-400 mt-1">{r.reason}</div>
                </div>
                {r.status === 'open' && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleResolveReport(r.id, 'dismissed')}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                    >
                      <XCircle className="w-3.5 h-3.5" /> Dismiss
                    </button>
                    <button
                      type="button"
                      onClick={() => handleResolveReport(r.id, 'removed')}
                      className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Remove Content
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
