import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Calendar,
  CheckCircle2,
  MessageSquare,
  Star,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../lib/api';
import { Avatar, SkeletonCard } from '../components/UI';
import type { College, CollegeReview, UserProfile } from '../types';

export function SeniorProfilePage({ seniorId }: { seniorId: string }) {
  const { token, user, navigate, pushToast } = useApp();
  const [loading, setLoading] = useState(true);
  const [senior, setSenior] = useState<UserProfile | null>(null);
  const [college, setCollege] = useState<College | null>(null);
  const [reviews, setReviews] = useState<CollegeReview[]>([]);
  const [isOnline, setIsOnline] = useState(false);

  const [selectedSlot, setSelectedSlot] = useState('');
  const [bookingTopic, setBookingTopic] = useState('');
  const [bookingLoading, setBookingLoading] = useState(false);

  const [chatQuestion, setChatQuestion] = useState('');
  const [chatLoading, setChatLoading] = useState(false);

  useEffect(() => {
    setLoading(true);
    apiRequest<{
      senior: UserProfile;
      college?: College;
      reviews: CollegeReview[];
      isOnline: boolean;
    }>(`/api/seniors/${seniorId}`)
      .then((data) => {
        setSenior(data.senior);
        setCollege(data.college || null);
        setReviews(data.reviews);
        setIsOnline(data.isOnline);
        if (data.senior.availabilitySlots.length > 0) {
          setSelectedSlot(data.senior.availabilitySlots[0]);
        }
      })
      .catch((err: any) => pushToast(err?.message || 'Could not load senior profile', 'error'))
      .finally(() => setLoading(false));
  }, [seniorId]);

  const handleBookSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !senior) {
      pushToast('Sign in to book a 1-on-1 counselling session', 'info');
      navigate('auth');
      return;
    }
    setBookingLoading(true);
    try {
      await apiRequest('/api/sessions', {
        method: 'POST',
        token,
        body: {
          seniorId: senior.id,
          slotLabel: selectedSlot,
          topic: bookingTopic || `1-on-1 Guidance on ${senior.collegeName}`,
        },
      });
      pushToast(`Session booked with ${senior.name} for ${selectedSlot}`, 'success');
      setBookingTopic('');
      navigate('dashboard-student');
    } catch (err: any) {
      pushToast(err?.message || 'Booking failed', 'error');
    } finally {
      setBookingLoading(false);
    }
  };

  const handleStartChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !senior) {
      pushToast('Sign in to send a direct chat request', 'info');
      navigate('auth');
      return;
    }
    setChatLoading(true);
    try {
      await apiRequest('/api/conversations', {
        method: 'POST',
        token,
        body: {
          seniorId: senior.id,
          topic: `Questions about ${senior.collegeName || 'campus life'}`,
          openingMessage: chatQuestion,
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
    } finally {
      setChatLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-10 grid grid-cols-1 lg:grid-cols-3 gap-6">
        <SkeletonCard />
        <SkeletonCard />
        <SkeletonCard />
      </div>
    );
  }

  if (!senior) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <h1 className="font-display text-2xl font-bold">Senior profile not found</h1>
        <button
          type="button"
          onClick={() => navigate('seniors')}
          className="mt-4 px-4 py-2 rounded-lg bg-[#2563EB] text-white text-sm font-semibold cursor-pointer"
        >
          Back to Senior Directory
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <button
        type="button"
        onClick={() => navigate('seniors')}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white mb-5 cursor-pointer"
      >
        <ArrowLeft className="w-3.5 h-3.5" /> Back to Senior Directory
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left 7 Cols: Dossier */}
        <div className="lg:col-span-7 space-y-6">
          <section className="p-6 sm:p-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A]">
            <div className="flex flex-col sm:flex-row sm:items-start gap-5">
              <Avatar
                src={senior.avatarUrl}
                name={senior.name}
                initials={senior.initials}
                tone={senior.avatarTone}
                size="xl"
              />
              <div className="flex-1">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  {senior.verificationStatus === 'verified' ? (
                    <span className="text-emerald-600 dark:text-emerald-400 font-semibold inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Verified Campus ID
                    </span>
                  ) : (
                    <span>Campus verification pending</span>
                  )}
                  {isOnline && (
                    <>
                      <span>·</span>
                      <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                        Online right now
                      </span>
                    </>
                  )}
                  {senior.isDemoSeed && (
                    <>
                      <span>·</span>
                      <span className="text-amber-600 dark:text-amber-400">Seed profile</span>
                    </>
                  )}
                </div>

                <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-950 dark:text-white mt-1">
                  {senior.name}
                </h1>
                <div className="text-sm text-slate-700 dark:text-slate-300 mt-1">
                  {college ? (
                    <button
                      type="button"
                      onClick={() => navigate('college-detail', college.slug)}
                      className="font-semibold text-[#2563EB] dark:text-[#60A5FA] hover:underline cursor-pointer"
                    >
                      {college.shortName}
                    </button>
                  ) : (
                    <span>{senior.collegeName}</span>
                  )}{' '}
                  · {senior.branch} · Batch {senior.batchYear}
                </div>
                <p className="text-sm text-slate-600 dark:text-slate-400 mt-4 leading-relaxed">
                  {senior.bio}
                </p>
              </div>
            </div>

            {/* 4-Metric Credibility Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-6 pt-6 border-t border-slate-100 dark:border-slate-800">
              <div>
                <div className="text-xs text-slate-500">Student Rating</div>
                <div className="font-mono text-xl font-bold text-slate-950 dark:text-white mt-0.5 flex items-center gap-1">
                  <Star className="w-4 h-4 fill-amber-500 text-amber-500" />
                  {senior.rating.toFixed(1)}
                </div>
                <div className="text-[11px] text-slate-400">{senior.ratingCount} ratings</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Credibility</div>
                <div className="font-mono text-xl font-bold text-slate-950 dark:text-white mt-0.5">
                  {senior.credibilityPoints}
                </div>
                <div className="text-[11px] text-slate-400">transparent pts</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Students Helped</div>
                <div className="font-mono text-xl font-bold text-slate-950 dark:text-white mt-0.5">
                  {senior.studentsHelped}
                </div>
                <div className="text-[11px] text-slate-400">{senior.reviewsPublished} reviews</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Helpful Rate</div>
                <div className="font-mono text-xl font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">
                  {senior.helpfulPercentage}%
                </div>
                <div className="text-[11px] text-slate-400">student-voted</div>
              </div>
            </div>

            {/* Expertise & Earned Milestones */}
            <div className="mt-6 pt-5 border-t border-slate-100 dark:border-slate-800 space-y-3 text-xs">
              <div>
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  Guidance Areas:{' '}
                </span>
                <span className="text-slate-600 dark:text-slate-400">
                  {senior.expertise.join(' · ')}
                </span>
              </div>
              {senior.badges.length > 0 && (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-slate-700 dark:text-slate-300">
                  <span className="font-semibold text-slate-900 dark:text-slate-100 inline-flex items-center gap-1">
                    <Award className="w-3.5 h-3.5 text-[#2563EB]" /> Milestones:
                  </span>
                  <span>{senior.badges.join(' · ')}</span>
                </div>
              )}
              <p className="text-[11px] text-slate-500 dark:text-slate-400 pt-1">
                Note: Credibility points reflect verified contributions and helpfulness feedback. Always speak to 2+ seniors to balance perspectives.
              </p>
            </div>
          </section>

          {/* Senior's Published Reviews */}
          <section className="space-y-4">
            <h2 className="font-display text-lg font-bold text-slate-950 dark:text-white">
              Published Campus Reviews ({reviews.length})
            </h2>
            {reviews.length === 0 ? (
              <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] text-sm text-slate-500">
                No public reviews authored yet. Start a direct chat to ask questions directly.
              </div>
            ) : (
              reviews.map((r) => (
                <article
                  key={r.id}
                  className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A]"
                >
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="font-display font-bold text-base text-slate-950 dark:text-white">
                      {r.title}
                    </h3>
                    <span className="font-mono text-sm font-bold shrink-0">
                      {r.overallRating.toFixed(1)} ★
                    </span>
                  </div>
                  <p className="text-sm text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">
                    <strong className="text-slate-900 dark:text-slate-200">Pros:</strong> {r.pros}
                  </p>
                  <p className="text-sm text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">
                    <strong className="text-slate-900 dark:text-slate-200">Trade-offs:</strong>{' '}
                    {r.cons}
                  </p>
                </article>
              ))
            )}
          </section>
        </div>

        {/* Right 5 Cols: Direct Chat + 1-on-1 Session Booking */}
        <aside className="lg:col-span-5 space-y-6">
          {/* Direct Chat Card */}
          <form
            onSubmit={handleStartChat}
            className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] space-y-4"
          >
            <div className="flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA]" />
              <h2 className="font-display text-base font-bold text-slate-950 dark:text-white">
                Send Direct Chat Request
              </h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Start a real-time conversation with {senior.name.split(' ')[0]}. Free plan includes 1
              senior thread; Explorer & Decision Pro unlock unlimited seniors.
            </p>
            <textarea
              rows={3}
              value={chatQuestion}
              onChange={(e) => setChatQuestion(e.target.value)}
              placeholder={`Ask ${senior.name.split(' ')[0]} about placements, hostel rooms, professors, or branch changes...`}
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent focus:outline-none focus:border-[#2563EB]"
            />
            <button
              type="submit"
              disabled={chatLoading}
              className="w-full py-2.5 px-4 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
            >
              {chatLoading ? 'Opening Chat...' : `Message ${senior.name.split(' ')[0]}`}
            </button>
          </form>

          {/* 1-on-1 Counselling Calendar Booking */}
          <form
            onSubmit={handleBookSession}
            className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] space-y-4"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA]" />
                <h2 className="font-display text-base font-bold text-slate-950 dark:text-white">
                  Book 1-on-1 Guidance Call
                </h2>
              </div>
              <span className="font-mono text-sm font-bold text-slate-950 dark:text-white">
                {user?.subscriptionPlan === 'premium' ? 'Included (Pro)' : `₹${senior.sessionRateInr}`}
              </span>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-2">
                Available Slots (30-min call)
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {senior.availabilitySlots.map((slot) => (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => setSelectedSlot(slot)}
                    className={`px-3 py-2 text-xs font-medium rounded-lg border text-left transition-colors cursor-pointer ${
                      selectedSlot === slot
                        ? 'border-[#2563EB] bg-blue-50 dark:bg-blue-950/40 text-[#2563EB] dark:text-[#60A5FA]'
                        : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {slot}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                What should {senior.name.split(' ')[0]} prepare for?
              </label>
              <input
                type="text"
                value={bookingTopic}
                onChange={(e) => setBookingTopic(e.target.value)}
                placeholder="e.g. Comparing IITB EE vs BITS CS, hostel life, fee ROI"
                className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent focus:outline-none focus:border-[#2563EB]"
              />
            </div>

            <button
              type="submit"
              disabled={bookingLoading || !selectedSlot}
              className="w-full py-2.5 px-4 rounded-lg bg-slate-950 dark:bg-white text-white dark:text-slate-950 hover:opacity-90 disabled:opacity-50 text-sm font-semibold cursor-pointer"
            >
              {bookingLoading ? 'Booking Slot...' : 'Confirm 1-on-1 Session'}
            </button>
          </form>
        </aside>
      </div>
    </div>
  );
}
