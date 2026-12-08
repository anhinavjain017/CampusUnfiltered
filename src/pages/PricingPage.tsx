import React, { useEffect, useState } from 'react';
import { Check, CreditCard, ShieldCheck, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../lib/api';
import type { PaymentRecord, SubscriptionPlan, UserProfile } from '../types';

const PLANS: Array<{
  id: SubscriptionPlan;
  name: string;
  audience: string;
  price: number;
  cadence: string;
  highlight?: boolean;
  features: string[];
}> = [
  {
    id: 'free',
    name: 'Free Explorer',
    audience: 'For early browsing',
    price: 0,
    cadence: 'forever',
    features: [
      'Full Indian college directory & filters',
      'Read verified & anonymous campus reviews',
      'Browse and vote in Reddit-style student communities',
      '1 direct senior conversation thread included',
    ],
  },
  {
    id: 'monthly',
    name: 'Explorer Monthly',
    audience: 'For active shortlisting',
    price: 299,
    cadence: 'per month',
    highlight: true,
    features: [
      'Unlimited direct chat requests with verified seniors',
      'Compare up to 3 colleges side by side with full ROI data',
      'Unlimited AI College Matcher shortlists',
      'Priority reply notifications via real-time chat',
    ],
  },
  {
    id: 'premium',
    name: 'Decision Pro',
    audience: 'For final admission season',
    price: 699,
    cadence: 'for 3 months',
    features: [
      'Everything in Explorer Monthly for 90 full days',
      'All 1-on-1 senior guidance calls included at ₹0 booking fee',
      'Connect with unlimited seniors per college across branches',
      'Dedicated JoSAA / BITSAT / CUET decision support',
    ],
  },
];

export function PricingPage() {
  const { token, user, setSession, navigate, pushToast } = useApp();
  const [selectedPlan, setSelectedPlan] = useState<(typeof PLANS)[number] | null>(null);
  const [method, setMethod] = useState<'UPI (GPay / PhonePe)' | 'Debit / Credit Card' | 'NetBanking'>(
    'UPI (GPay / PhonePe)'
  );
  const [upiId, setUpiId] = useState('student@okaxis');
  const [processing, setProcessing] = useState(false);
  const [history, setHistory] = useState<PaymentRecord[]>([]);

  useEffect(() => {
    if (!token) return;
    apiRequest<{ payments: PaymentRecord[] }>('/api/subscriptions/history', { token })
      .then((res) => setHistory(res.payments))
      .catch(() => {});
  }, [token]);

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPlan) return;
    if (!token) {
      pushToast('Create an account or sign in to activate a plan', 'info');
      navigate('auth');
      return;
    }
    setProcessing(true);
    try {
      const res = await apiRequest<{ payment: PaymentRecord; user: UserProfile }>(
        '/api/subscriptions/checkout',
        {
          method: 'POST',
          token,
          body: { plan: selectedPlan.id, method },
        }
      );
      if (res.user) setSession(token, res.user);
      setHistory((prev) => [res.payment, ...prev]);
      setSelectedPlan(null);
      pushToast(`Plan updated to ${selectedPlan.name}`, 'success');
    } catch (err: any) {
      pushToast(err?.message || 'Checkout failed', 'error');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="max-w-2xl">
        <p className="text-xs font-medium text-[#2563EB] dark:text-[#60A5FA]">
          Student-First Transparent Pricing
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-950 dark:text-white mt-2 text-balance">
          Spend ₹299 to avoid a ₹20 Lakh college mistake.
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-3 leading-relaxed">
          Student subscriptions fund verified senior payouts directly — so Campus Unfiltered never
          needs to accept paid advertisements or sponsorship money from colleges.
        </p>
      </div>

      {/* Pricing Cards */}
      <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-6">
        {PLANS.map((plan) => {
          const isCurrent = user?.subscriptionPlan === plan.id;
          return (
            <div
              key={plan.id}
              className={`p-7 rounded-2xl border flex flex-col justify-between bg-white dark:bg-[#0F172A] ${
                plan.highlight
                  ? 'border-[#2563EB] ring-1 ring-[#2563EB]'
                  : 'border-slate-200 dark:border-slate-800'
              }`}
            >
              <div>
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {plan.audience}
                </div>
                <h2 className="font-display text-xl font-bold text-slate-950 dark:text-white mt-1">
                  {plan.name}
                </h2>
                <div className="mt-4 flex items-baseline gap-1.5">
                  <span className="font-mono text-3xl font-bold text-slate-950 dark:text-white">
                    ₹{plan.price}
                  </span>
                  <span className="text-xs text-slate-500">/ {plan.cadence}</span>
                </div>

                <ul className="mt-6 space-y-3 text-sm text-slate-700 dark:text-slate-300">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2.5">
                      <Check className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA] shrink-0 mt-0.5" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                disabled={isCurrent}
                onClick={() => {
                  if (!token) {
                    pushToast('Sign in to choose a plan', 'info');
                    navigate('auth');
                    return;
                  }
                  setSelectedPlan(plan);
                }}
                className={`mt-8 w-full py-2.5 px-4 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                  isCurrent
                    ? 'bg-slate-100 dark:bg-slate-800 text-slate-500 cursor-default'
                    : plan.highlight
                      ? 'bg-[#2563EB] hover:bg-[#1D4ED8] text-white'
                      : 'bg-slate-950 dark:bg-white text-white dark:text-slate-950 hover:opacity-90'
                }`}
              >
                {isCurrent ? 'Current Active Plan' : plan.price === 0 ? 'Switch to Free' : `Select ${plan.name}`}
              </button>
            </div>
          );
        })}
      </div>

      {/* Concrete Limit Comparison Matrix */}
      <section className="mt-14 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 font-display font-bold text-base">
          Plan Limits Breakdown
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                <th className="py-3 px-6">Capability</th>
                <th className="py-3 px-6">Free Explorer</th>
                <th className="py-3 px-6">Explorer Monthly</th>
                <th className="py-3 px-6">Decision Pro</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs sm:text-sm">
              <tr>
                <td className="py-3.5 px-6 font-medium">Direct Senior Conversations</td>
                <td className="py-3.5 px-6 font-mono">1 thread</td>
                <td className="py-3.5 px-6 font-mono">Unlimited</td>
                <td className="py-3.5 px-6 font-mono">Unlimited</td>
              </tr>
              <tr>
                <td className="py-3.5 px-6 font-medium">1-on-1 Guidance Call Fee</td>
                <td className="py-3.5 px-6 font-mono">Standard senior rate</td>
                <td className="py-3.5 px-6 font-mono">Standard senior rate</td>
                <td className="py-3.5 px-6 font-mono text-emerald-600 dark:text-emerald-400">
                  ₹0 (Included)
                </td>
              </tr>
              <tr>
                <td className="py-3.5 px-6 font-medium">College Discovery & Reviews</td>
                <td className="py-3.5 px-6">Full access</td>
                <td className="py-3.5 px-6">Full access</td>
                <td className="py-3.5 px-6">Full access</td>
              </tr>
              <tr>
                <td className="py-3.5 px-6 font-medium">AI-Assisted College Matcher</td>
                <td className="py-3.5 px-6">Included</td>
                <td className="py-3.5 px-6">Included</td>
                <td className="py-3.5 px-6">Included</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Payment History (if logged in) */}
      {history.length > 0 && (
        <section className="mt-10 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A]">
          <h2 className="font-display text-base font-bold mb-4">Your Billing & Receipt History</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  <th className="py-2 pr-4">Order ID</th>
                  <th className="py-2 px-4">Plan</th>
                  <th className="py-2 px-4">Method</th>
                  <th className="py-2 px-4 text-right">Amount</th>
                  <th className="py-2 pl-4 text-right">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {history.map((p) => (
                  <tr key={p.id}>
                    <td className="py-2.5 pr-4 font-mono">{p.gatewayOrderId}</td>
                    <td className="py-2.5 px-4 capitalize font-medium">{p.plan}</td>
                    <td className="py-2.5 px-4">{p.method}</td>
                    <td className="py-2.5 px-4 text-right font-mono font-semibold">₹{p.amountInr}</td>
                    <td className="py-2.5 pl-4 text-right font-mono text-slate-500">
                      {new Date(p.createdAt).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Razorpay-Ready Indian Checkout Modal */}
      {selectedPlan && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleCheckout}
            className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6 space-y-5"
          >
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-display text-lg font-bold">
                  Razorpay Checkout · {selectedPlan.name}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Test checkout mode (configure RAZORPAY_KEY_ID for live INR settlement)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPlan(null)}
                className="p-1 text-slate-400 hover:text-slate-800 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900 flex items-center justify-between">
              <span className="text-sm font-medium">{selectedPlan.name}</span>
              <span className="font-mono text-lg font-bold">₹{selectedPlan.price}</span>
            </div>

            {selectedPlan.price > 0 && (
              <>
                <div className="space-y-2">
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                    Select Indian Payment Method
                  </label>
                  {(['UPI (GPay / PhonePe)', 'Debit / Credit Card', 'NetBanking'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setMethod(m)}
                      className={`w-full px-3.5 py-2.5 rounded-lg border text-left text-xs font-medium flex items-center justify-between cursor-pointer ${
                        method === m
                          ? 'border-[#2563EB] bg-blue-50/70 dark:bg-blue-950/30 text-[#2563EB] dark:text-[#60A5FA]'
                          : 'border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      <span>{m}</span>
                      <CreditCard className="w-3.5 h-3.5 opacity-60" />
                    </button>
                  ))}
                </div>

                {method === 'UPI (GPay / PhonePe)' && (
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                      UPI ID (Test Mode)
                    </label>
                    <input
                      type="text"
                      value={upiId}
                      onChange={(e) => setUpiId(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                    />
                  </div>
                )}
              </>
            )}

            <div className="flex items-center gap-2 text-[11px] text-slate-500">
              <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
              <span>Instant plan activation · Cancel or switch anytime from your dashboard.</span>
            </div>

            <button
              type="submit"
              disabled={processing}
              className="w-full py-3 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
            >
              {processing
                ? 'Confirming Payment...'
                : selectedPlan.price === 0
                  ? 'Confirm Free Plan'
                  : `Pay ₹${selectedPlan.price} & Activate`}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
