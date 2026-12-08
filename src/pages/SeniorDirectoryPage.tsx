import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { CheckCircle2, MessageSquare, Search, Star } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../lib/api';
import { Avatar, EmptyState, SkeletonCard } from '../components/UI';
import type { UserProfile } from '../types';

export function SeniorDirectoryPage() {
  const { colleges, token, navigate, onlineUserIds, pushToast } = useApp();
  const [seniors, setSeniors] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [collegeFilter, setCollegeFilter] = useState('All');
  const [sort, setSort] = useState<'credibility' | 'rating' | 'helped'>('credibility');

  const fetchSeniors = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('q', search.trim());
      if (collegeFilter !== 'All') params.set('collegeId', collegeFilter);
      params.set('sort', sort);
      const data = await apiRequest<{ seniors: UserProfile[] }>(`/api/seniors?${params.toString()}`);
      setSeniors(data.seniors);
    } catch (err: any) {
      pushToast(err?.message || 'Could not load seniors', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSeniors();
  }, [collegeFilter, sort]);

  const startChat = async (senior: UserProfile) => {
    if (!token) {
      pushToast('Sign in to start a direct conversation with a senior', 'info');
      navigate('auth');
      return;
    }
    try {
      await apiRequest('/api/conversations', {
        method: 'POST',
        token,
        body: {
          seniorId: senior.id,
          topic: `Questions about ${senior.collegeName || 'college life'}`,
        },
      });
      navigate('messages');
    } catch (err: any) {
      if (err?.code === 'SUBSCRIPTION_REQUIRED') {
        pushToast(err.message, 'info');
        navigate('pricing');
      } else {
        pushToast(err?.message || 'Could not start chat', 'error');
      }
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-7 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-slate-950 dark:text-white">
            Verified Senior Directory
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1.5 max-w-2xl">
            Connect directly with current students and recent alumni across departments. Credibility
            points reward helpfulness and verification — never guaranteed agreement.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('auth')}
          className="px-4 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-sm font-semibold self-start lg:self-auto whitespace-nowrap cursor-pointer"
        >
          Join as a College Senior
        </button>
      </div>

      {/* Filters */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          fetchSeniors();
        }}
        className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A]"
      >
        <div className="lg:col-span-5 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by senior name, branch, or topic (e.g. Placements, Dual Degree)..."
            className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent focus:outline-none focus:border-[#2563EB]"
          />
        </div>
        <div className="lg:col-span-3">
          <select
            aria-label="Filter by college"
            value={collegeFilter}
            onChange={(e) => setCollegeFilter(e.target.value)}
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
          >
            <option value="All">All Colleges</option>
            {colleges.map((c) => (
              <option key={c.id} value={c.id}>
                {c.shortName}
              </option>
            ))}
          </select>
        </div>
        <div className="lg:col-span-3">
          <select
            aria-label="Sort seniors"
            value={sort}
            onChange={(e) => setSort(e.target.value as 'credibility' | 'rating' | 'helped')}
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
          >
            <option value="credibility">Sort by Credibility Points</option>
            <option value="rating">Sort by Student Rating</option>
            <option value="helped">Sort by Juniors Helped</option>
          </select>
        </div>
        <div className="lg:col-span-1">
          <button
            type="submit"
            className="w-full py-2 px-3 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold cursor-pointer"
          >
            Go
          </button>
        </div>
      </form>

      {/* Seniors Grid */}
      {loading ? (
        <div className="mt-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : seniors.length === 0 ? (
        <div className="mt-8">
          <EmptyState
            title="No seniors match that search"
            description="Clear the search filter to browse all available seniors across Indian campuses."
            actionLabel="Show All Seniors"
            onAction={() => {
              setSearch('');
              setCollegeFilter('All');
            }}
          />
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {seniors.map((sen, idx) => {
            const isOnline = onlineUserIds.includes(sen.id);
            return (
              <motion.article
                key={sen.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2, delay: Math.min(idx * 0.04, 0.2) }}
                className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start gap-3.5">
                    <Avatar
                      src={sen.avatarUrl}
                      name={sen.name}
                      initials={sen.initials}
                      tone={sen.avatarTone}
                      size="lg"
                    />
                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => navigate('senior-profile', sen.id)}
                        className="font-display text-base font-bold text-slate-950 dark:text-white hover:text-[#2563EB] dark:hover:text-[#60A5FA] text-left cursor-pointer"
                      >
                        {sen.name}
                      </button>
                      <div className="text-xs font-medium text-slate-700 dark:text-slate-300 mt-0.5">
                        {sen.collegeName || 'Independent Mentor'} · Batch {sen.batchYear || 2026}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {sen.branch}
                      </div>
                      <div className="text-[11px] mt-1.5 flex flex-wrap items-center gap-1.5 text-slate-500 dark:text-slate-400">
                        {sen.verificationStatus === 'verified' ? (
                          <span className="text-emerald-600 dark:text-emerald-400 font-medium inline-flex items-center gap-0.5">
                            <CheckCircle2 className="w-3 h-3" /> Verified ID
                          </span>
                        ) : (
                          <span>Verification pending</span>
                        )}
                        {isOnline && (
                          <>
                            <span>·</span>
                            <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                              Online now
                            </span>
                          </>
                        )}
                        {sen.isDemoSeed && (
                          <>
                            <span>·</span>
                            <span className="text-amber-600 dark:text-amber-400">Seed profile</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <p className="text-sm text-slate-600 dark:text-slate-400 mt-4 leading-relaxed line-clamp-3">
                    {sen.bio}
                  </p>

                  <div className="mt-3 text-xs text-slate-500 dark:text-slate-400 truncate">
                    Advises on: {sen.expertise.join(' · ')}
                  </div>
                </div>

                <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800">
                  <div className="grid grid-cols-3 gap-2 text-xs mb-4">
                    <div>
                      <div className="text-slate-500 dark:text-slate-400">Rating</div>
                      <div className="font-mono font-semibold text-slate-900 dark:text-white mt-0.5 flex items-center gap-1">
                        <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                        {sen.rating.toFixed(1)}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500 dark:text-slate-400">Credibility</div>
                      <div className="font-mono font-semibold text-slate-900 dark:text-white mt-0.5">
                        {sen.credibilityPoints} pts
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500 dark:text-slate-400">Helped</div>
                      <div className="font-mono font-semibold text-slate-900 dark:text-white mt-0.5">
                        {sen.studentsHelped} ({sen.helpfulPercentage}%)
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => startChat(sen)}
                      className="flex-1 py-2.5 px-3 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>Direct Chat</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('senior-profile', sen.id)}
                      className="py-2.5 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold cursor-pointer"
                    >
                      Book ₹{sen.sessionRateInr}
                    </button>
                  </div>
                </div>
              </motion.article>
            );
          })}
        </div>
      )}
    </div>
  );
}
