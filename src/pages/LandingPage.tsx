import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Bookmark,
  CheckCircle2,
  Scale,
  Search,
  Star,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../lib/api';
import { AnimatedCounter, Avatar, CollegeCover } from '../components/UI';

interface PlatformStats {
  collegesCount: number;
  reviewsCount: number;
  verifiedSeniorsCount: number;
  discussionsCount: number;
  totalStudentsHelped: number;
  sessionsCompletedDisplay: number;
}

const HERO_IMG = '/src/assets/images/hero_campus_courtyard_1796712872037.jpg';
const AARAV_IMG = '/src/assets/images/senior_portrait_aarav_1796712872518.jpg';
const ANANYA_IMG = '/src/assets/images/senior_portrait_ananya_1796712874645.jpg';

const TESTIMONIALS = [
  {
    name: 'Riya Deshpande',
    context: 'Joined IIIT Hyderabad CSE · Formerly torn between 3 offers',
    quote:
      'Every YouTube channel praised the same packages without mentioning the 85% attendance rule or year-one assignment load. Speaking to two verified seniors here gave me clarity in 30 minutes.',
  },
  {
    name: 'Devansh Agrawal',
    context: 'Joined NIT Trichy ECE · Saved ₹16 Lakhs in education loans',
    quote:
      'Comparing real hostel notes and placement shortlists side by side with seniors from both campuses convinced my family to prioritize ROI over glossy brochure rankings.',
  },
  {
    name: 'Sneha Sundaram',
    context: 'Joined BITS Pilani Dual Economics · Prepared for year-1 CGPA cutoff',
    quote:
      'Ananya walked me through the exact first-year CGPA distribution for CS dual upgrades before I locked my seat. Zero sugarcoating, zero coaching sales pitch.',
  },
];

export function LandingPage() {
  const { colleges, navigate, bookmarks, toggleBookmark, compareIds, toggleCompare } = useApp();
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const [stats, setStats] = useState<PlatformStats>({
    collegesCount: 8,
    reviewsCount: 6,
    verifiedSeniorsCount: 7,
    discussionsCount: 4,
    totalStudentsHelped: 306,
    sessionsCompletedDisplay: 1480,
  });

  useEffect(() => {
    apiRequest<PlatformStats>('/api/platform/stats')
      .then(setStats)
      .catch(() => {});
  }, []);

  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return colleges.slice(0, 4);
    return colleges
      .filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.shortName.toLowerCase().includes(q) ||
          c.city.toLowerCase().includes(q) ||
          c.streams.some((s) => s.toLowerCase().includes(q))
      )
      .slice(0, 5);
  }, [colleges, query]);

  const featuredColleges = useMemo(() => colleges.slice(0, 3), [colleges]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (suggestions.length === 1) {
      navigate('college-detail', suggestions[0].slug);
    } else {
      navigate('colleges', undefined, query);
    }
  };

  return (
    <div>
      {/* Hero Section: Balanced 2-Column Editorial Split */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-14 lg:pt-14 lg:pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          {/* Left Narrative & Live Search */}
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-sm font-medium text-[#2563EB] dark:text-[#60A5FA]">
              Real Seniors · Honest Opinions · Smarter College Decisions
            </p>
            <h1 className="font-display text-[clamp(2.25rem,4vw,3.5rem)] font-extrabold tracking-tight leading-[1.08] text-slate-950 dark:text-white mt-3 text-balance">
              Before you choose your college, hear the truth from students already there.
            </h1>
            <p className="text-base text-slate-600 dark:text-slate-400 mt-5 leading-relaxed max-w-xl">
              Skip sponsored YouTube tours and brochure averages. Compare unfiltered reviews, browse
              candid student threads, and talk directly 1-on-1 with multiple verified seniors from
              your target Indian campuses.
            </p>

            {/* Instant Search Bar */}
            <form onSubmit={handleSearchSubmit} className="relative mt-7 max-w-xl">
              <div className="flex items-center rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F172A] p-1.5 focus-within:border-[#2563EB] transition-colors">
                <Search className="w-4 h-4 text-slate-400 ml-3 shrink-0" />
                <input
                  type="text"
                  value={query}
                  onFocus={() => setFocused(true)}
                  onBlur={() => window.setTimeout(() => setFocused(false), 160)}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search IIT Bombay, BITS Pilani, NIT Trichy, CSE, Mumbai..."
                  aria-label="Search Indian colleges"
                  className="w-full px-3 py-2 text-sm bg-transparent text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Search
                </button>
              </div>

              {focused && suggestions.length > 0 && (
                <div className="absolute left-0 right-0 top-full mt-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] shadow-xl overflow-hidden z-30">
                  {suggestions.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onMouseDown={() => navigate('college-detail', c.slug)}
                      className="w-full px-4 py-3 text-left flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors cursor-pointer"
                    >
                      <div>
                        <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {c.shortName}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {c.city}, {c.state} · Median ₹{c.medianPackageLpa} LPA
                        </div>
                      </div>
                      <span className="font-mono text-xs text-slate-600 dark:text-slate-300">
                        {c.overallRating.toFixed(1)} / 5
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </form>

            {/* Primary Journey Actions */}
            <div className="flex flex-wrap items-center gap-4 mt-6">
              <button
                type="button"
                onClick={() => navigate('colleges')}
                className="px-5 py-2.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
              >
                <span>Explore Colleges</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => navigate('seniors')}
                className="px-5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-900 text-slate-800 dark:text-slate-200 text-sm font-medium transition-colors whitespace-nowrap cursor-pointer"
              >
                Find Verified Seniors
              </button>
              <button
                type="button"
                onClick={() => navigate('auth')}
                className="text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white underline underline-offset-4 cursor-pointer"
              >
                Earn as a Senior
              </button>
            </div>
          </div>

          {/* Right Editorial Photography Anchor with Floating Verified Senior Context */}
          <div className="lg:col-span-6 relative min-h-[360px] lg:min-h-[460px] rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-900">
            <img
              src={HERO_IMG}
              alt="Indian university students discussing college decisions on sunlit campus steps"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/35 to-transparent" />

            {/* Floating Interactive Senior Insight Cards */}
            <div className="absolute bottom-5 left-5 right-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <motion.button
                type="button"
                whileHover={{ y: -3 }}
                transition={{ duration: 0.18 }}
                onClick={() => navigate('senior-profile', 'sen-aarav')}
                className="text-left p-3.5 rounded-xl bg-slate-950/80 backdrop-blur-md border border-white/15 text-white cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <Avatar src={AARAV_IMG} name="Aarav Deshmukh" initials="AD" size="sm" />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold truncate">Aarav Deshmukh</div>
                    <div className="text-[11px] text-slate-300 truncate">
                      IIT Bombay · EE ’26
                    </div>
                  </div>
                </div>
                <p className="text-xs text-slate-200 mt-2.5 line-clamp-2 leading-relaxed">
                  “CS minor is completely doable from Electrical if you keep first-year CPI above 8.2.”
                </p>
                <div className="mt-2 text-[11px] font-mono text-blue-300">
                  4.9 ★ · 64 juniors guided
                </div>
              </motion.button>

              <motion.button
                type="button"
                whileHover={{ y: -3 }}
                transition={{ duration: 0.18 }}
                onClick={() => navigate('senior-profile', 'sen-ananya')}
                className="text-left p-3.5 rounded-xl bg-slate-950/80 backdrop-blur-md border border-white/15 text-white cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <Avatar src={ANANYA_IMG} name="Ananya Iyer" initials="AI" size="sm" />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold truncate">Ananya Iyer</div>
                    <div className="text-[11px] text-slate-300 truncate">
                      BITS Pilani · Eco + CS ’26
                    </div>
                  </div>
                </div>
                <p className="text-xs text-slate-200 mt-2.5 line-clamp-2 leading-relaxed">
                  “Zero attendance is liberating, just plan the 5-year ~30L total cost realistically.”
                </p>
                <div className="mt-2 text-[11px] font-mono text-blue-300">
                  4.9 ★ · 51 juniors guided
                </div>
              </motion.button>
            </div>
          </div>
        </div>

        {/* Full-Width 4-Column Quantitative Strip */}
        <div className="mt-10 grid grid-cols-2 lg:grid-cols-4 border-y border-slate-200 dark:border-slate-800 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800">
          <div className="py-6 pr-6">
            <div className="text-2xl sm:text-3xl font-bold text-slate-950 dark:text-white">
              <AnimatedCounter value={stats.sessionsCompletedDisplay} suffix="+" />
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              1-on-1 senior guidance sessions
            </div>
          </div>
          <div className="py-6 lg:px-6">
            <div className="text-2xl sm:text-3xl font-bold text-slate-950 dark:text-white">
              <AnimatedCounter value={stats.verifiedSeniorsCount} />
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Verified campus mentors online
            </div>
          </div>
          <div className="py-6 lg:px-6">
            <div className="text-2xl sm:text-3xl font-bold text-slate-950 dark:text-white">
              <AnimatedCounter value={stats.collegesCount} />
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Detailed Indian campus dossiers
            </div>
          </div>
          <div className="py-6 lg:pl-6">
            <div className="text-2xl sm:text-3xl font-bold text-slate-950 dark:text-white font-mono">
              ₹0
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Paid college sponsorships accepted
            </div>
          </div>
        </div>
      </section>

      {/* Asymmetric Bento Platform Mechanism */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="max-w-2xl">
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 dark:text-white text-balance">
            Designed around how real students actually decide.
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-2.5 leading-relaxed">
            One opinion can be biased. Five candid voices across branches, hostels, and graduation
            years give you the true signal.
          </p>
        </div>

        <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 p-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] flex flex-col justify-between">
            <div>
              <div className="text-xs font-mono text-[#2563EB] dark:text-[#60A5FA]">
                01. Direct Senior-to-Junior Access
              </div>
              <h3 className="font-display text-xl font-bold text-slate-950 dark:text-white mt-2">
                Talk to multiple verified students at every shortlisted campus.
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-3 leading-relaxed">
                Ask about strict attendance policies, real placement shortlists by CGPA, hostel Wi-Fi,
                professor flexibility, and loan ROI. Unlimited seniors can join each college so you
                never depend on a single voice.
              </p>
            </div>
            <div className="mt-6 pt-5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Real-time chat + scheduled 1-on-1 sessions
              </span>
              <button
                type="button"
                onClick={() => navigate('seniors')}
                className="text-sm font-semibold text-[#2563EB] dark:text-[#60A5FA] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                Browse Senior Directory <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 p-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] flex flex-col justify-between">
            <div>
              <div className="text-xs font-mono text-[#2563EB] dark:text-[#60A5FA]">
                02. Unbiased Reward Model
              </div>
              <h3 className="font-display text-xl font-bold text-slate-950 dark:text-white mt-2">
                Seniors earn for honesty and helpfulness, never positive ratings.
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-3 leading-relaxed">
                Credibility points and payouts track verified contributions and junior helpfulness
                votes. High credibility improves visibility, never guarantees agreement.
              </p>
            </div>
            <div className="mt-6 pt-5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Direct UPI & bank payouts for mentors
              </span>
              <button
                type="button"
                onClick={() => navigate('community')}
                className="text-sm font-semibold text-[#2563EB] dark:text-[#60A5FA] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                Open Community Feed <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Colleges */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 dark:text-white">
              Featured campus dossiers
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1.5">
              Compare ground-truth trade-offs, median packages, and verified senior availability.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('colleges')}
            className="text-sm font-semibold text-[#2563EB] dark:text-[#60A5FA] hover:underline inline-flex items-center gap-1.5 self-start sm:self-auto cursor-pointer"
          >
            View all {colleges.length} colleges <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-7 grid grid-cols-1 md:grid-cols-3 gap-6">
          {featuredColleges.map((college, idx) => {
            const isBookmarked = bookmarks.includes(college.id);
            const isCompared = compareIds.includes(college.id);
            return (
              <motion.article
                key={college.id}
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-40px' }}
                transition={{ duration: 0.25, delay: idx * 0.06 }}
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
                  <div className="flex items-start justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => navigate('college-detail', college.slug)}
                      className="text-left cursor-pointer"
                    >
                      <h3 className="font-display text-lg font-bold text-slate-950 dark:text-white group-hover:text-[#2563EB] dark:group-hover:text-[#60A5FA] transition-colors">
                        {college.shortName}
                      </h3>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {college.type} · {college.verifiedSeniorCount} verified seniors ·{' '}
                        {college.reviewCount} reviews
                      </div>
                    </button>
                    <div className="flex items-center gap-1 font-mono text-sm font-semibold text-slate-900 dark:text-white shrink-0">
                      <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                      {college.overallRating.toFixed(1)}
                    </div>
                  </div>

                  <p className="text-sm text-slate-600 dark:text-slate-400 mt-3 leading-relaxed line-clamp-2 flex-1">
                    {college.groundTruthTakeaway}
                  </p>

                  <div className="grid grid-cols-3 gap-2 pt-4 mt-4 border-t border-slate-100 dark:border-slate-800 text-xs">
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
                      <div className="text-slate-500 dark:text-slate-400">ROI Score</div>
                      <div className="font-mono font-semibold text-slate-900 dark:text-white mt-0.5">
                        {college.ratings.roi.toFixed(1)} / 5
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 mt-4 pt-3 border-t border-slate-100 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => navigate('college-detail', college.slug)}
                      className="flex-1 py-2 px-3 rounded-lg bg-slate-900 dark:bg-slate-800 hover:bg-[#2563EB] dark:hover:bg-[#2563EB] text-white text-xs font-semibold transition-colors cursor-pointer"
                    >
                      Read Reviews & Seniors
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
      </section>

      {/* Student Outcomes / Testimonials + Final CTA */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {TESTIMONIALS.map((t) => (
            <div
              key={t.name}
              className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] flex flex-col justify-between"
            >
              <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                “{t.quote}”
              </p>
              <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800">
                <div className="text-sm font-semibold text-slate-950 dark:text-white flex items-center gap-1.5">
                  <span>{t.name}</span>
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{t.context}</div>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-12 p-8 sm:p-10 rounded-2xl bg-[#0B132B] dark:bg-[#0F172A] border border-slate-800 text-white flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-balance">
              Four years and ₹10–30 Lakhs deserve more than an ad brochure.
            </h2>
            <p className="text-sm text-slate-300 mt-2.5 leading-relaxed">
              Start free with verified campus reviews, or connect 1-on-1 with seniors who lived through
              the exact branch and hostel you are considering.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => navigate('colleges')}
              className="px-5 py-3 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
            >
              Start College Discovery
            </button>
            <button
              type="button"
              onClick={() => navigate('pricing')}
              className="px-5 py-3 rounded-lg border border-slate-600 hover:bg-slate-800 text-white text-sm font-medium transition-colors whitespace-nowrap cursor-pointer"
            >
              See Student Plans
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
