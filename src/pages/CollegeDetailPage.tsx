import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  CheckCircle2,
  Flag,
  MessageSquare,
  Scale,
  Star,
  ThumbsUp,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../lib/api';
import { Avatar, CollegeCover, InteractiveStars, SkeletonCard } from '../components/UI';
import type { College, CollegeRatings, CollegeReview, CommunityPost, UserProfile } from '../types';

export function CollegeDetailPage({ slug }: { slug: string }) {
  const {
    token,
    user,
    navigate,
    bookmarks,
    toggleBookmark,
    compareIds,
    toggleCompare,
    refreshColleges,
    pushToast,
  } = useApp();

  const [loading, setLoading] = useState(true);
  const [college, setCollege] = useState<College | null>(null);
  const [reviews, setReviews] = useState<CollegeReview[]>([]);
  const [seniors, setSeniors] = useState<UserProfile[]>([]);
  const [discussions, setDiscussions] = useState<CommunityPost[]>([]);
  const [reviewFilter, setReviewFilter] = useState<'all' | 'verified'>('all');
  const [writeOpen, setWriteOpen] = useState(false);

  // Review Form State
  const [title, setTitle] = useState('');
  const [pros, setPros] = useState('');
  const [cons, setCons] = useState('');
  const [hostelNote, setHostelNote] = useState('');
  const [placementNote, setPlacementNote] = useState('');
  const [branch, setBranch] = useState(user?.branch || 'Computer Science');
  const [batchYear, setBatchYear] = useState(String(user?.batchYear || 2026));
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [ratings, setRatings] = useState<CollegeRatings>({
    placements: 4,
    academics: 4,
    campusLife: 4,
    faculty: 4,
    infrastructure: 4,
    roi: 4,
  });
  const [submitting, setSubmitting] = useState(false);
  const [reportTarget, setReportTarget] = useState<CollegeReview | null>(null);
  const [reportReason, setReportReason] = useState('');

  const loadDetail = async () => {
    setLoading(true);
    try {
      const data = await apiRequest<{
        college: College;
        reviews: CollegeReview[];
        seniors: UserProfile[];
        discussions: CommunityPost[];
      }>(`/api/colleges/${slug}`);
      setCollege(data.college);
      setReviews(data.reviews);
      setSeniors(data.seniors);
      setDiscussions(data.discussions);
    } catch (err: any) {
      pushToast(err?.message || 'Could not load college dossier', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDetail();
  }, [slug]);

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !college) {
      pushToast('Please sign in to publish a review', 'info');
      navigate('auth');
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiRequest<{ review: CollegeReview; college: College }>(
        `/api/colleges/${college.id}/reviews`,
        {
          method: 'POST',
          token,
          body: {
            title,
            pros,
            cons,
            hostelNote,
            placementNote,
            branch,
            batchYear: Number(batchYear),
            isAnonymous,
            ratings,
          },
        }
      );
      setReviews((prev) => [res.review, ...prev]);
      setCollege(res.college);
      refreshColleges();
      setWriteOpen(false);
      setTitle('');
      setPros('');
      setCons('');
      setHostelNote('');
      setPlacementNote('');
      pushToast(
        user?.role === 'senior'
          ? 'Review published! +40 credibility pts & ₹150 added to your earnings.'
          : 'Your review is now live.',
        'success'
      );
    } catch (err: any) {
      pushToast(err?.message || 'Could not publish review', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleHelpful = async (reviewId: string) => {
    if (!token) {
      pushToast('Sign in to mark reviews helpful', 'info');
      navigate('auth');
      return;
    }
    try {
      const res = await apiRequest<{ review: CollegeReview }>(`/api/reviews/${reviewId}/helpful`, {
        method: 'POST',
        token,
      });
      setReviews((prev) => prev.map((r) => (r.id === reviewId ? res.review : r)));
    } catch (err: any) {
      pushToast(err?.message || 'Could not record vote', 'error');
    }
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !reportTarget) {
      navigate('auth');
      return;
    }
    try {
      await apiRequest('/api/reports', {
        method: 'POST',
        token,
        body: {
          targetType: 'review',
          targetId: reportTarget.id,
          targetExcerpt: reportTarget.title,
          reason: reportReason,
        },
      });
      setReportTarget(null);
      setReportReason('');
      pushToast('Report submitted to Campus Unfiltered moderation queue', 'success');
    } catch (err: any) {
      pushToast(err?.message || 'Failed to submit report', 'error');
    }
  };

  const startSeniorChat = async (seniorId: string) => {
    if (!token) {
      pushToast('Sign in to connect directly with seniors', 'info');
      navigate('auth');
      return;
    }
    try {
      await apiRequest('/api/conversations', {
        method: 'POST',
        token,
        body: {
          seniorId,
          topic: `Ground reality at ${college?.shortName}`,
        },
      });
      navigate('messages');
    } catch (err: any) {
      if (err?.code === 'SUBSCRIPTION_REQUIRED') {
        pushToast(err.message, 'info');
        navigate('pricing');
      } else {
        pushToast(err?.message || 'Could not start conversation', 'error');
      }
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 grid grid-cols-1 lg:grid-cols-3 gap-6">
        <SkeletonCard />
        <SkeletonCard />
        <SkeletonCard />
      </div>
    );
  }

  if (!college) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <h1 className="font-display text-2xl font-bold">College not found</h1>
        <button
          type="button"
          onClick={() => navigate('colleges')}
          className="mt-4 px-4 py-2 rounded-lg bg-[#2563EB] text-white text-sm font-medium cursor-pointer"
        >
          Return to Directory
        </button>
      </div>
    );
  }

  const isBookmarked = bookmarks.includes(college.id);
  const isCompared = compareIds.includes(college.id);
  const visibleReviews =
    reviewFilter === 'verified' ? reviews.filter((r) => r.isVerified) : reviews;

  const ratingAxes: Array<{ key: keyof CollegeRatings; label: string }> = [
    { key: 'placements', label: 'Placements' },
    { key: 'academics', label: 'Academics' },
    { key: 'campusLife', label: 'Campus Life' },
    { key: 'faculty', label: 'Faculty' },
    { key: 'infrastructure', label: 'Infrastructure' },
    { key: 'roi', label: 'Return on Investment' },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <button
        type="button"
        onClick={() => navigate('colleges')}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white mb-5 cursor-pointer"
      >
        <ArrowLeft className="w-3.5 h-3.5" /> Back to College Directory
      </button>

      {/* Top Split Header */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-5 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800">
          <CollegeCover college={college} aspect="aspect-[4/3] lg:h-full" />
        </div>

        <div className="lg:col-span-7 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs font-medium text-[#2563EB] dark:text-[#60A5FA]">
                {college.type} Institute · {college.city}, {college.state} · NIRF #{college.nirfRank}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => toggleCompare(college.id)}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                    isCompared
                      ? 'border-[#2563EB] bg-blue-50 dark:bg-blue-950/40 text-[#2563EB] dark:text-[#60A5FA]'
                      : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <Scale className="w-3.5 h-3.5" />
                  <span>{isCompared ? 'Comparing' : 'Compare'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => toggleBookmark(college.id)}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                    isBookmarked
                      ? 'border-[#2563EB] bg-blue-50 dark:bg-blue-950/40 text-[#2563EB] dark:text-[#60A5FA]'
                      : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <Bookmark className={`w-3.5 h-3.5 ${isBookmarked ? 'fill-current' : ''}`} />
                  <span>{isBookmarked ? 'Saved' : 'Save'}</span>
                </button>
              </div>
            </div>

            <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-slate-950 dark:text-white mt-2">
              {college.name}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-3 leading-relaxed">
              {college.groundTruthTakeaway}
            </p>
          </div>

          {/* 4 Core Tabular Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-6 pt-6 border-t border-slate-200 dark:border-slate-800">
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Median Package</div>
              <div className="font-mono text-xl font-bold text-slate-950 dark:text-white mt-0.5">
                ₹{college.medianPackageLpa} LPA
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Highest Package</div>
              <div className="font-mono text-xl font-bold text-slate-950 dark:text-white mt-0.5">
                ₹{college.highestPackageLpa} LPA
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Total Program Fee</div>
              <div className="font-mono text-xl font-bold text-slate-950 dark:text-white mt-0.5">
                ₹{college.totalFeeLakhs}L
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Student Rating</div>
              <div className="font-mono text-xl font-bold text-slate-950 dark:text-white mt-0.5 flex items-center gap-1">
                <Star className="w-4 h-4 fill-amber-500 text-amber-500" />
                {college.overallRating.toFixed(1)}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content + Seniors Sidebar */}
      <div className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left 8 Cols: Ground Reality Breakdown + Reviews */}
        <div className="lg:col-span-8 space-y-8">
          {/* 6-Axis Ratings & Campus Facts */}
          <section className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A]">
            <h2 className="font-display text-lg font-bold text-slate-950 dark:text-white">
              Ground Reality Breakdown
            </h2>
            <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-4">
              {ratingAxes.map((axis) => {
                const score = college.ratings[axis.key];
                return (
                  <div key={axis.key}>
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="text-slate-700 dark:text-slate-300 font-medium">
                        {axis.label}
                      </span>
                      <span className="font-mono font-semibold text-slate-900 dark:text-white">
                        {score.toFixed(1)} / 5.0
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#2563EB]"
                        style={{ width: `${(score / 5) * 100}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-7 pt-6 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-6 text-sm">
              <div>
                <h3 className="font-semibold text-slate-950 dark:text-white">Academics & Policy</h3>
                <p className="text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">
                  {college.academicsSummary}
                </p>
              </div>
              <div>
                <h3 className="font-semibold text-slate-950 dark:text-white">Hostels & Living</h3>
                <p className="text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">
                  {college.hostelSummary}
                </p>
              </div>
              <div>
                <h3 className="font-semibold text-slate-950 dark:text-white">Campus Culture</h3>
                <p className="text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">
                  {college.campusCulture}
                </p>
              </div>
              <div>
                <h3 className="font-semibold text-slate-950 dark:text-white">
                  Infrastructure & Recruiters
                </h3>
                <p className="text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">
                  {college.infrastructureSummary}
                </p>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-2">
                  Top recruiters: {college.topRecruiters.join(' · ')}
                </div>
              </div>
            </div>
          </section>

          {/* Student & Alumni Reviews */}
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-bold text-slate-950 dark:text-white">
                  Honest Student & Alumni Reviews ({visibleReviews.length})
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Multiple perspectives across branches and batches. Demo samples are clearly marked.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <div className="flex items-center p-1 bg-slate-100 dark:bg-slate-900 rounded-lg text-xs">
                  <button
                    type="button"
                    onClick={() => setReviewFilter('all')}
                    className={`px-3 py-1 rounded-md font-medium cursor-pointer ${
                      reviewFilter === 'all'
                        ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white'
                        : 'text-slate-500'
                    }`}
                  >
                    All
                  </button>
                  <button
                    type="button"
                    onClick={() => setReviewFilter('verified')}
                    className={`px-3 py-1 rounded-md font-medium cursor-pointer ${
                      reviewFilter === 'verified'
                        ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white'
                        : 'text-slate-500'
                    }`}
                  >
                    Verified
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setWriteOpen((v) => !v)}
                  className="px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                >
                  {writeOpen ? 'Cancel' : 'Write a Review'}
                </button>
              </div>
            </div>

            {writeOpen && (
              <form
                onSubmit={handleSubmitReview}
                className="p-6 rounded-2xl border border-blue-200 dark:border-blue-900 bg-white dark:bg-[#0F172A] space-y-4"
              >
                <div className="text-sm font-bold text-slate-950 dark:text-white">
                  Share Your Candid Experience at {college.shortName}
                </div>
                <input
                  type="text"
                  required
                  minLength={8}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="One-line ground truth summary (e.g. Great coding culture, strict 75% attendance)"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <input
                    type="text"
                    value={branch}
                    onChange={(e) => setBranch(e.target.value)}
                    placeholder="Branch / Department"
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                  />
                  <input
                    type="number"
                    value={batchYear}
                    onChange={(e) => setBatchYear(e.target.value)}
                    placeholder="Graduating Batch Year"
                    className="w-full px-3.5 py-2 text-sm font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                      What genuinely works well (Pros)
                    </label>
                    <textarea
                      rows={3}
                      required
                      minLength={15}
                      value={pros}
                      onChange={(e) => setPros(e.target.value)}
                      placeholder="Peer network, labs, clubs, placements..."
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                      Honest trade-offs & cons
                    </label>
                    <textarea
                      rows={3}
                      required
                      minLength={15}
                      value={cons}
                      onChange={(e) => setCons(e.target.value)}
                      placeholder="Attendance rules, fee hikes, hostel issues, batch size..."
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <input
                    type="text"
                    value={hostelNote}
                    onChange={(e) => setHostelNote(e.target.value)}
                    placeholder="Hostel & mess note (optional)"
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                  />
                  <input
                    type="text"
                    value={placementNote}
                    onChange={(e) => setPlacementNote(e.target.value)}
                    placeholder="Placement & internship reality (optional)"
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                  {ratingAxes.map((axis) => (
                    <InteractiveStars
                      key={axis.key}
                      label={axis.label}
                      value={ratings[axis.key]}
                      onChange={(v) => setRatings((prev) => ({ ...prev, [axis.key]: v }))}
                    />
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isAnonymous}
                      onChange={(e) => setIsAnonymous(e.target.checked)}
                      className="rounded border-slate-300"
                    />
                    <span>Post anonymously (verified account still tracked for abuse prevention)</span>
                  </label>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-5 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
                  >
                    {submitting ? 'Publishing...' : 'Publish Review'}
                  </button>
                </div>
              </form>
            )}

            <div className="space-y-4">
              {visibleReviews.map((review) => {
                const liked = user ? review.helpfulBy.includes(user.id) : false;
                return (
                  <article
                    key={review.id}
                    className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A]"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-1.5">
                          <span className="font-semibold text-slate-900 dark:text-slate-100">
                            {review.authorName}
                          </span>
                          <span>·</span>
                          <span>{review.authorBranch}</span>
                          <span>·</span>
                          <span>Batch {review.authorBatch}</span>
                          <span>·</span>
                          {review.isVerified ? (
                            <span className="text-emerald-600 dark:text-emerald-400 font-medium inline-flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3" /> Verified student
                            </span>
                          ) : (
                            <span>Unverified</span>
                          )}
                          {review.isDemoSeed && (
                            <>
                              <span>·</span>
                              <span className="text-amber-600 dark:text-amber-400">Seed sample</span>
                            </>
                          )}
                        </div>
                        <h3 className="font-display text-base font-bold text-slate-950 dark:text-white mt-1.5">
                          {review.title}
                        </h3>
                      </div>
                      <div className="font-mono text-sm font-bold text-slate-950 dark:text-white flex items-center gap-1 shrink-0">
                        <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                        {review.overallRating.toFixed(1)}
                      </div>
                    </div>

                    <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                      <div>
                        <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                          What works well
                        </div>
                        <p className="text-slate-700 dark:text-slate-300 mt-1 leading-relaxed">
                          {review.pros}
                        </p>
                      </div>
                      <div>
                        <div className="text-xs font-semibold text-rose-700 dark:text-rose-400">
                          Honest trade-offs
                        </div>
                        <p className="text-slate-700 dark:text-slate-300 mt-1 leading-relaxed">
                          {review.cons}
                        </p>
                      </div>
                    </div>

                    {(review.hostelNote || review.placementNote) && (
                      <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs text-slate-600 dark:text-slate-400">
                        {review.hostelNote && (
                          <div>
                            <span className="font-semibold text-slate-800 dark:text-slate-200">
                              Hostel reality:{' '}
                            </span>
                            {review.hostelNote}
                          </div>
                        )}
                        {review.placementNote && (
                          <div>
                            <span className="font-semibold text-slate-800 dark:text-slate-200">
                              Placements:{' '}
                            </span>
                            {review.placementNote}
                          </div>
                        )}
                      </div>
                    )}

                    <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                      <button
                        type="button"
                        onClick={() => handleHelpful(review.id)}
                        className={`inline-flex items-center gap-1.5 font-medium transition-colors cursor-pointer ${
                          liked
                            ? 'text-[#2563EB] dark:text-[#60A5FA]'
                            : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        <ThumbsUp className="w-3.5 h-3.5" />
                        <span>Helpful ({review.helpfulCount})</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setReportTarget(review)}
                        className="inline-flex items-center gap-1 text-slate-400 hover:text-rose-500 cursor-pointer"
                      >
                        <Flag className="w-3.5 h-3.5" />
                        <span>Report</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        </div>

        {/* Right 4 Cols: Verified Seniors from This College + Related Threads */}
        <aside className="lg:col-span-4 space-y-6">
          <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A]">
            <h2 className="font-display text-lg font-bold text-slate-950 dark:text-white">
              Talk to {college.shortName} Seniors
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Get multiple independent opinions before locking your branch or loan.
            </p>

            <div className="mt-5 space-y-4">
              {seniors.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No seniors listed yet for this campus. Are you a current student here? Join as a Senior to mentor juniors and earn.
                </p>
              ) : (
                seniors.map((sen) => (
                  <div
                    key={sen.id}
                    className="pb-4 border-b border-slate-100 dark:border-slate-800 last:border-0 last:pb-0"
                  >
                    <div className="flex items-start gap-3">
                      <Avatar
                        src={sen.avatarUrl}
                        name={sen.name}
                        initials={sen.initials}
                        tone={sen.avatarTone}
                        size="md"
                      />
                      <div className="min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => navigate('senior-profile', sen.id)}
                          className="text-sm font-semibold text-slate-950 dark:text-white hover:text-[#2563EB] dark:hover:text-[#60A5FA] text-left cursor-pointer"
                        >
                          {sen.name}
                        </button>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {sen.branch} · ’{String(sen.batchYear || 2026).slice(-2)}
                        </div>
                        <div className="text-xs font-mono text-slate-700 dark:text-slate-300 mt-1">
                          {sen.rating.toFixed(1)} ★ · {sen.credibilityPoints} pts · ₹{sen.sessionRateInr}/call
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 mt-3">
                      <button
                        type="button"
                        onClick={() => startSeniorChat(sen.id)}
                        className="flex-1 py-2 px-3 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>Direct Chat</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate('senior-profile', sen.id)}
                        className="py-2 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        Profile
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {discussions.length > 0 && (
            <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A]">
              <h3 className="font-display text-base font-bold text-slate-950 dark:text-white">
                Active Discussions
              </h3>
              <div className="mt-4 space-y-3">
                {discussions.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => navigate('community')}
                    className="w-full text-left pb-3 border-b border-slate-100 dark:border-slate-800 last:border-0 last:pb-0 cursor-pointer group"
                  >
                    <div className="text-xs text-slate-500">{d.community}</div>
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100 group-hover:text-[#2563EB] mt-0.5 line-clamp-2">
                      {d.title}
                    </div>
                    <div className="text-xs font-mono text-slate-400 mt-1">
                      {d.upvotes - d.downvotes} votes · {d.commentCount} replies
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </aside>
      </div>

      {/* Report Modal */}
      {reportTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleReportSubmit}
            className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6 space-y-4"
          >
            <h3 className="font-display text-lg font-bold">Report Review</h3>
            <p className="text-xs text-slate-500">
              Flagged reviews are inspected by our moderation team for promotional spam or abusive language.
            </p>
            <textarea
              rows={3}
              required
              minLength={5}
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              placeholder="Explain why this review should be reviewed..."
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReportTarget(null)}
                className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-400 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer"
              >
                Submit Report
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
