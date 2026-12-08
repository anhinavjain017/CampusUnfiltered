import React, { useState } from 'react';
import { ShieldCheck, GraduationCap, Award, ArrowRight } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../lib/api';
import type { UserProfile } from '../types';

const EXPERTISE_OPTIONS = [
  'Placements',
  'Hostels & Mess',
  'Academics & Grading',
  'Internships',
  'Campus Clubs',
  'JoSAA / Admissions',
  'ROI & Loans',
  'UG Research',
];

export function AuthPage() {
  const { colleges, setSession, navigate, pushToast } = useApp();
  const [mode, setMode] = useState<'signup' | 'login'>('signup');
  const [role, setRole] = useState<'student' | 'senior'>('student');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [collegeId, setCollegeId] = useState(colleges[0]?.id || 'col-iitb');
  const [branch, setBranch] = useState('Computer Science & Engineering');
  const [batchYear, setBatchYear] = useState('2026');
  const [bio, setBio] = useState('');
  const [expertise, setExpertise] = useState<string[]>(['Placements', 'Hostels & Mess']);
  const [sessionRateInr, setSessionRateInr] = useState('199');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleExpertise = (tag: string) => {
    setExpertise((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : prev.length < 5 ? [...prev, tag] : prev
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (mode === 'login') {
        const res = await apiRequest<{ token: string; user: UserProfile }>('/api/auth/login', {
          method: 'POST',
          body: { email, password },
        });
        setSession(res.token, res.user);
        pushToast(`Welcome back, ${res.user.name.split(' ')[0]}`, 'success');
        navigate(res.user.role === 'senior' ? 'dashboard-senior' : 'dashboard-student');
      } else {
        const res = await apiRequest<{ token: string; user: UserProfile }>('/api/auth/signup', {
          method: 'POST',
          body: {
            name,
            email,
            password,
            role,
            collegeId: role === 'senior' ? collegeId : undefined,
            branch: role === 'senior' ? branch : undefined,
            batchYear: role === 'senior' ? Number(batchYear) : undefined,
            bio: role === 'senior' ? bio : undefined,
            expertise: role === 'senior' ? expertise : undefined,
            sessionRateInr: role === 'senior' ? Number(sessionRateInr) : undefined,
          },
        });
        setSession(res.token, res.user);
        pushToast(
          role === 'senior'
            ? 'Senior profile created! You can now publish reviews and mentor juniors.'
            : 'Account created! Start exploring colleges and messaging seniors.',
          'success'
        );
        navigate(role === 'senior' ? 'dashboard-senior' : 'dashboard-student');
      }
    } catch (err: any) {
      setError(err?.message || 'Authentication failed. Please check your details.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Left Value Proposition */}
        <div className="lg:col-span-5 space-y-6">
          <div>
            <p className="text-xs font-medium text-[#2563EB] dark:text-[#60A5FA]">
              Campus Unfiltered Account
            </p>
            <h1 className="font-display text-3xl font-bold tracking-tight text-slate-950 dark:text-white mt-2 text-balance">
              {mode === 'signup'
                ? 'Hear the ground reality before you pay tuition.'
                : 'Sign back in to your conversations.'}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-3 leading-relaxed">
              Whether you are shortlisting colleges after JEE/BITSAT/CUET or you are a current
              student ready to guide juniors honestly, your account unlocks full persistence.
            </p>
          </div>

          <div className="space-y-4 pt-4 border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-start gap-3">
              <GraduationCap className="w-5 h-5 text-[#2563EB] dark:text-[#60A5FA] shrink-0 mt-0.5" />
              <div>
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  For Prospective Students
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                  Bookmark colleges, vote and comment in communities, message multiple seniors, and book 1-on-1 calls.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Award className="w-5 h-5 text-[#2563EB] dark:text-[#60A5FA] shrink-0 mt-0.5" />
              <div>
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  For Current Seniors & Alumni
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                  Earn credibility points and INR payouts for balanced reviews, helpful Q&A, and 1-on-1 sessions — never for hype.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-[#2563EB] dark:text-[#60A5FA] shrink-0 mt-0.5" />
              <div>
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Privacy & Session Security
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                  Passwords are salted and hashed server-side; anonymous posting keeps your identity protected while preventing spam.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Right Form Card */}
        <div className="lg:col-span-7 border border-slate-200 dark:border-slate-800 rounded-2xl bg-white dark:bg-[#0F172A] p-6 sm:p-8">
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 rounded-lg mb-6">
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setError(null);
              }}
              className={`flex-1 py-2 text-sm font-medium rounded-md transition-colors cursor-pointer ${
                mode === 'signup'
                  ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Create Account
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`flex-1 py-2 text-sm font-medium rounded-md transition-colors cursor-pointer ${
                mode === 'login'
                  ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Sign In
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'signup' && (
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
                  I am joining as
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setRole('student')}
                    className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                      role === 'student'
                        ? 'border-[#2563EB] bg-blue-50/70 dark:bg-blue-950/30 text-slate-950 dark:text-white'
                        : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <div className="text-sm font-semibold">Prospective Student</div>
                    <div className="text-xs opacity-80 mt-0.5">Discover & talk to seniors</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setRole('senior')}
                    className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                      role === 'senior'
                        ? 'border-[#2563EB] bg-blue-50/70 dark:bg-blue-950/30 text-slate-950 dark:text-white'
                        : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <div className="text-sm font-semibold">College Senior / Alumni</div>
                    <div className="text-xs opacity-80 mt-0.5">Guide juniors & earn rewards</div>
                  </button>
                </div>
              </div>
            )}

            {mode === 'signup' && (
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Siddharth Menon"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 focus:outline-none focus:border-[#2563EB]"
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@college.ac.in"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 focus:outline-none focus:border-[#2563EB]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Password
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 focus:outline-none focus:border-[#2563EB]"
                />
              </div>
            </div>

            {mode === 'signup' && role === 'senior' && (
              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-4">
                <div className="text-xs font-semibold text-slate-900 dark:text-slate-200">
                  Senior Campus Profile Setup
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Your College
                    </label>
                    <select
                      value={collegeId}
                      onChange={(e) => setCollegeId(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 focus:outline-none focus:border-[#2563EB]"
                    >
                      {colleges.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.shortName} ({c.city})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Department / Branch
                    </label>
                    <input
                      type="text"
                      value={branch}
                      onChange={(e) => setBranch(e.target.value)}
                      placeholder="e.g. Electrical Engineering"
                      className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 focus:outline-none focus:border-[#2563EB]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Graduating Batch Year
                    </label>
                    <input
                      type="number"
                      min={2016}
                      max={2031}
                      value={batchYear}
                      onChange={(e) => setBatchYear(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 focus:outline-none focus:border-[#2563EB]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      1-on-1 Session Fee (INR)
                    </label>
                    <input
                      type="number"
                      min={99}
                      max={1500}
                      value={sessionRateInr}
                      onChange={(e) => setSessionRateInr(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 focus:outline-none focus:border-[#2563EB]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Candid Bio (what can juniors ask you?)
                  </label>
                  <textarea
                    rows={2}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder="Share your year, clubs, internship experience, and honest perspective..."
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 focus:outline-none focus:border-[#2563EB]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
                    Topics you can advise on (select up to 5)
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {EXPERTISE_OPTIONS.map((tag) => {
                      const active = expertise.includes(tag);
                      return (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => toggleExpertise(tag)}
                          className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                            active
                              ? 'border-[#2563EB] bg-[#2563EB] text-white'
                              : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-slate-400'
                          }`}
                        >
                          {tag}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {error && (
              <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 px-4 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <span>
                {loading
                  ? 'Please wait...'
                  : mode === 'signup'
                    ? role === 'senior'
                      ? 'Create Senior Profile'
                      : 'Create Student Account'
                    : 'Sign In'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
