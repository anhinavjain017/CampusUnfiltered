import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  Bookmark,
  Scale,
  Search,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../lib/api';
import { CollegeCover, EmptyState } from '../components/UI';
import type { AiCollegeMatchResult } from '../types';

export function ExploreCollegesPage() {
  const {
    route,
    colleges,
    navigate,
    bookmarks,
    toggleBookmark,
    compareIds,
    toggleCompare,
    clearCompare,
  } = useApp();

  const [search, setSearch] = useState(route.query || '');
  const [stateFilter, setStateFilter] = useState('All');
  const [typeFilter, setTypeFilter] = useState('All');
  const [maxFee, setMaxFee] = useState(30);
  const [minPlacement, setMinPlacement] = useState(0);
  const [minRating, setMinRating] = useState(0);
  const [compareOpen, setCompareOpen] = useState(false);

  // AI Matcher State
  const [matcherOpen, setMatcherOpen] = useState(false);
  const [examAndScore, setExamAndScore] = useState('JEE Main 98.8 percentile / BITSAT 310');
  const [budgetLakhs, setBudgetLakhs] = useState('18');
  const [preferredStream, setPreferredStream] = useState('Computer Science or ECE');
  const [preferredLocation, setPreferredLocation] = useState('Anywhere in India');
  const [priorities, setPriorities] = useState('Strong placements, honest peer culture, and good ROI');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiResult, setAiResult] = useState<AiCollegeMatchResult | null>(null);

  const states = useMemo(
    () => ['All', ...Array.from(new Set(colleges.map((c) => c.state))).sort()],
    [colleges]
  );
  const types = ['All', 'IIT', 'BITS', 'NIT', 'IIIT', 'State', 'Central', 'Private'];

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return colleges.filter((c) => {
      if (q) {
        const match =
          c.name.toLowerCase().includes(q) ||
          c.shortName.toLowerCase().includes(q) ||
          c.city.toLowerCase().includes(q) ||
          c.state.toLowerCase().includes(q) ||
          c.streams.some((s) => s.toLowerCase().includes(q));
        if (!match) return false;
      }
      if (stateFilter !== 'All' && c.state !== stateFilter) return false;
      if (typeFilter !== 'All' && c.type !== typeFilter) return false;
      if (c.totalFeeLakhs > maxFee) return false;
      if (c.medianPackageLpa < minPlacement) return false;
      if (c.overallRating < minRating) return false;
      return true;
    });
  }, [colleges, search, stateFilter, typeFilter, maxFee, minPlacement, minRating]);

  const comparedColleges = useMemo(
    () => colleges.filter((c) => compareIds.includes(c.id)),
    [colleges, compareIds]
  );

  const runAiMatcher = async (e: React.FormEvent) => {
    e.preventDefault();
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await apiRequest<{ result: AiCollegeMatchResult }>('/api/ai/match-colleges', {
        method: 'POST',
        body: {
          examAndScore,
          budgetLakhs: Number(budgetLakhs) || 18,
          preferredStream,
          preferredLocation,
          priorities,
        },
      });
      setAiResult(res.result);
    } catch (err: any) {
      setAiError(err?.message || 'Unable to run college matching right now.');
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      {/* Page Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 pb-7 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-slate-950 dark:text-white">
            Explore Indian Colleges
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1.5">
            Filter by total fees, median placements, ROI, and verified senior availability.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setMatcherOpen((v) => !v)}
            className="px-4 py-2.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>{matcherOpen ? 'Hide AI College Matcher' : 'AI College Matcher'}</span>
          </button>
          {compareIds.length > 0 && (
            <button
              type="button"
              onClick={() => setCompareOpen(true)}
              className="px-4 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Scale className="w-4 h-4" />
              <span>Compare ({compareIds.length}/3)</span>
            </button>
          )}
        </div>
      </div>

      {/* AI-Assisted College Matching Panel */}
      <AnimatePresence>
        {matcherOpen && (
          <motion.section
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="mt-6 p-6 rounded-2xl border border-blue-200 dark:border-blue-900/60 bg-blue-50/40 dark:bg-[#0F172A]"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-950 dark:text-white">
                  AI-Assisted College Discovery
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                  Shortlists strictly from our verified college catalog metrics and suggests sharp questions to ask real seniors. Never fabricates reviews.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMatcherOpen(false)}
                aria-label="Close AI matcher"
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/60 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={runAiMatcher} className="mt-4 grid grid-cols-1 md:grid-cols-12 gap-3">
              <div className="md:col-span-3">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Exam & Rank / Score
                </label>
                <input
                  type="text"
                  value={examAndScore}
                  onChange={(e) => setExamAndScore(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Max 4-Yr Fee (₹ Lakhs)
                </label>
                <input
                  type="number"
                  min={2}
                  max={50}
                  value={budgetLakhs}
                  onChange={(e) => setBudgetLakhs(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
              <div className="md:col-span-3">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Preferred Stream
                </label>
                <input
                  type="text"
                  value={preferredStream}
                  onChange={(e) => setPreferredStream(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
              <div className="md:col-span-4">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  What matters most to you?
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={priorities}
                    onChange={(e) => setPriorities(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                  <button
                    type="submit"
                    disabled={aiLoading}
                    className="px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-60 text-white text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {aiLoading ? 'Matching...' : 'Match'}
                  </button>
                </div>
              </div>
            </form>

            {aiError && (
              <div className="mt-4 p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300">
                {aiError}
              </div>
            )}

            {aiResult && (
              <div className="mt-5 pt-5 border-t border-slate-200 dark:border-slate-800 space-y-4">
                <p className="text-sm text-slate-800 dark:text-slate-200">{aiResult.summary}</p>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {aiResult.matches.map((m) => {
                    const col = colleges.find((c) => c.id === m.collegeId);
                    return (
                      <div
                        key={m.collegeId}
                        className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 flex flex-col justify-between"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="font-display font-bold text-base text-slate-950 dark:text-white">
                              {m.collegeName}
                            </h3>
                            <span className="text-xs font-medium text-[#2563EB] dark:text-[#60A5FA]">
                              {m.fitLabel}
                            </span>
                          </div>
                          <p className="text-xs text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">
                            {m.rationale}
                          </p>
                          <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                            <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                              Ask a verified senior:
                            </div>
                            <ul className="mt-1 space-y-1 text-xs text-slate-600 dark:text-slate-400">
                              {m.questionsToAskSeniors.map((q, i) => (
                                <li key={i}>· {q}</li>
                              ))}
                            </ul>
                          </div>
                        </div>
                        {col && (
                          <button
                            type="button"
                            onClick={() => navigate('college-detail', col.slug)}
                            className="mt-4 text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA] hover:underline inline-flex items-center gap-1 cursor-pointer"
                          >
                            Open {col.shortName} & Verified Seniors <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">{aiResult.disclaimer}</p>
              </div>
            )}
          </motion.section>
        )}
      </AnimatePresence>

      {/* Filter Bar */}
      <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A]">
        <div className="lg:col-span-4 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search college, city, or course..."
            className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent focus:outline-none focus:border-[#2563EB]"
          />
        </div>

        <div className="lg:col-span-2">
          <select
            aria-label="Filter by state"
            value={stateFilter}
            onChange={(e) => setStateFilter(e.target.value)}
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
          >
            {states.map((s) => (
              <option key={s} value={s}>
                {s === 'All' ? 'All States' : s}
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-2">
          <select
            aria-label="Filter by institute type"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
          >
            {types.map((t) => (
              <option key={t} value={t}>
                {t === 'All' ? 'All Types' : t}
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-2">
          <select
            aria-label="Filter by max total fee"
            value={maxFee}
            onChange={(e) => setMaxFee(Number(e.target.value))}
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
          >
            <option value={30}>Any Total Fee</option>
            <option value={8}>Under ₹8L Total</option>
            <option value={15}>Under ₹15L Total</option>
            <option value={25}>Under ₹25L Total</option>
          </select>
        </div>

        <div className="lg:col-span-2">
          <select
            aria-label="Filter by minimum median package"
            value={minPlacement}
            onChange={(e) => setMinPlacement(Number(e.target.value))}
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
          >
            <option value={0}>Any Median LPA</option>
            <option value={10}>₹10+ LPA Median</option>
            <option value={15}>₹15+ LPA Median</option>
            <option value={20}>₹20+ LPA Median</option>
          </select>
        </div>
      </div>

      {/* Results Count + Quick Rating Toggle */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
        <span>
          Showing <strong className="text-slate-900 dark:text-white font-mono">{filtered.length}</strong> of{' '}
          {colleges.length} colleges
        </span>
        <div className="flex items-center gap-2">
          <span>Rating:</span>
          {[0, 4.0, 4.5].map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setMinRating(r)}
              className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                minRating === r
                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-950'
                  : 'hover:bg-slate-200/70 dark:hover:bg-slate-800'
              }`}
            >
              {r === 0 ? 'All' : `${r}+ ★`}
            </button>
          ))}
        </div>
      </div>

      {/* College Grid */}
      {filtered.length === 0 ? (
        <div className="mt-8">
          <EmptyState
            title="No colleges match these exact filters"
            description="Try widening the total fee ceiling or clearing one of the filters to see more campuses."
            actionLabel="Reset Filters"
            onAction={() => {
              setSearch('');
              setStateFilter('All');
              setTypeFilter('All');
              setMaxFee(30);
              setMinPlacement(0);
              setMinRating(0);
            }}
          />
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((college, idx) => {
            const isBookmarked = bookmarks.includes(college.id);
            const isCompared = compareIds.includes(college.id);
            return (
              <motion.article
                key={college.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2, delay: Math.min(idx * 0.04, 0.2) }}
                className="group border border-slate-200 dark:border-slate-800 rounded-2xl bg-white dark:bg-[#0F172A] overflow-hidden flex flex-col"
              >
                <button
                  type="button"
                  onClick={() => navigate('college-detail', college.slug)}
                  className="text-left block w-full cursor-pointer"
                >
                  <CollegeCover college={college} />
                </button>
                <div className="p-5 flex-1 flex flex-col">
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => navigate('college-detail', college.slug)}
                      className="text-left cursor-pointer"
                    >
                      <h2 className="font-display text-lg font-bold text-slate-950 dark:text-white group-hover:text-[#2563EB] dark:group-hover:text-[#60A5FA] transition-colors">
                        {college.shortName}
                      </h2>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {college.type} · {college.verifiedSeniorCount} verified seniors ·{' '}
                        {college.reviewCount} reviews
                      </div>
                    </button>
                    <div className="flex items-center gap-1 font-mono text-sm font-semibold shrink-0">
                      <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                      {college.overallRating.toFixed(1)}
                    </div>
                  </div>

                  <p className="text-sm text-slate-600 dark:text-slate-400 mt-3 leading-relaxed line-clamp-2 flex-1">
                    {college.groundTruthTakeaway}
                  </p>

                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-3 truncate">
                    {college.streams.slice(0, 3).join(' · ')}
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-3.5 mt-3.5 border-t border-slate-100 dark:border-slate-800 text-xs">
                    <div>
                      <div className="text-slate-500 dark:text-slate-400">Median</div>
                      <div className="font-mono font-semibold text-slate-900 dark:text-white mt-0.5">
                        ₹{college.medianPackageLpa} LPA
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500 dark:text-slate-400">Total Fee</div>
                      <div className="font-mono font-semibold text-slate-900 dark:text-white mt-0.5">
                        ₹{college.totalFeeLakhs}L
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500 dark:text-slate-400">Placed</div>
                      <div className="font-mono font-semibold text-slate-900 dark:text-white mt-0.5">
                        {college.placementRatePct}%
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 mt-4 pt-3 border-t border-slate-100 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => navigate('college-detail', college.slug)}
                      className="flex-1 py-2 px-3 rounded-lg bg-slate-900 dark:bg-slate-800 hover:bg-[#2563EB] dark:hover:bg-[#2563EB] text-white text-xs font-semibold transition-colors cursor-pointer"
                    >
                      View Ground Reality
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleCompare(college.id)}
                      aria-label={`Compare ${college.shortName}`}
                      className={`p-2 rounded-lg border transition-colors cursor-pointer ${
                        isCompared
                          ? 'border-[#2563EB] bg-blue-50 dark:bg-blue-950/40 text-[#2563EB] dark:text-[#60A5FA]'
                          : 'border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      <Scale className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleBookmark(college.id)}
                      aria-label={`Bookmark ${college.shortName}`}
                      className={`p-2 rounded-lg border transition-colors cursor-pointer ${
                        isBookmarked
                          ? 'border-[#2563EB] bg-blue-50 dark:bg-blue-950/40 text-[#2563EB] dark:text-[#60A5FA]'
                          : 'border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      <Bookmark className={`w-4 h-4 ${isBookmarked ? 'fill-current' : ''}`} />
                    </button>
                  </div>
                </div>
              </motion.article>
            );
          })}
        </div>
      )}

      {/* Side-by-Side Comparison Modal */}
      <AnimatePresence>
        {compareOpen && comparedColleges.length > 0 && (
          <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="w-full max-w-5xl max-h-[88vh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6"
            >
              <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
                <div>
                  <h2 className="font-display text-xl font-bold text-slate-950 dark:text-white">
                    Side-by-Side College Comparison
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Comparing fees, median packages, placement percentages, and student-rated trade-offs.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      clearCompare();
                      setCompareOpen(false);
                    }}
                    className="px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-rose-600 cursor-pointer"
                  >
                    Clear all
                  </button>
                  <button
                    type="button"
                    onClick={() => setCompareOpen(false)}
                    className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="mt-5 overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800">
                      <th className="py-3 pr-4 text-xs font-medium text-slate-500 w-40">Metric</th>
                      {comparedColleges.map((c) => (
                        <th key={c.id} className="py-3 px-4 font-display font-bold text-slate-950 dark:text-white">
                          <div className="flex items-center justify-between gap-2">
                            <span>{c.shortName}</span>
                            <button
                              type="button"
                              onClick={() => toggleCompare(c.id)}
                              className="text-slate-400 hover:text-rose-500 cursor-pointer"
                              aria-label={`Remove ${c.shortName}`}
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    <tr>
                      <td className="py-3 pr-4 text-xs text-slate-500">Location & Type</td>
                      {comparedColleges.map((c) => (
                        <td key={c.id} className="py-3 px-4 text-xs">
                          {c.city}, {c.state} · {c.type}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 text-xs text-slate-500">Total Program Fee</td>
                      {comparedColleges.map((c) => (
                        <td key={c.id} className="py-3 px-4 font-mono font-semibold">
                          ₹{c.totalFeeLakhs} Lakhs
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 text-xs text-slate-500">Median / Highest LPA</td>
                      {comparedColleges.map((c) => (
                        <td key={c.id} className="py-3 px-4 font-mono">
                          ₹{c.medianPackageLpa} LPA / ₹{c.highestPackageLpa} LPA
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 text-xs text-slate-500">Placement / Internship %</td>
                      {comparedColleges.map((c) => (
                        <td key={c.id} className="py-3 px-4 font-mono">
                          {c.placementRatePct}% / {c.internshipRatePct}%
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 text-xs text-slate-500">Student ROI Rating</td>
                      {comparedColleges.map((c) => (
                        <td key={c.id} className="py-3 px-4 font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                          {c.ratings.roi.toFixed(1)} / 5.0
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 text-xs text-slate-500">Placements / Academics</td>
                      {comparedColleges.map((c) => (
                        <td key={c.id} className="py-3 px-4 font-mono text-xs">
                          {c.ratings.placements.toFixed(1)} ★ / {c.ratings.academics.toFixed(1)} ★
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 text-xs text-slate-500">Campus Life / Infra</td>
                      {comparedColleges.map((c) => (
                        <td key={c.id} className="py-3 px-4 font-mono text-xs">
                          {c.ratings.campusLife.toFixed(1)} ★ / {c.ratings.infrastructure.toFixed(1)} ★
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 text-xs text-slate-500 align-top">Ground Truth</td>
                      {comparedColleges.map((c) => (
                        <td key={c.id} className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300 leading-relaxed align-top">
                          {c.groundTruthTakeaway}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 text-xs text-slate-500">Verified Seniors</td>
                      {comparedColleges.map((c) => (
                        <td key={c.id} className="py-3 px-4">
                          <button
                            type="button"
                            onClick={() => {
                              setCompareOpen(false);
                              navigate('college-detail', c.slug);
                            }}
                            className="text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA] hover:underline cursor-pointer"
                          >
                            Meet {c.verifiedSeniorCount} senior(s) →
                          </button>
                        </td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
