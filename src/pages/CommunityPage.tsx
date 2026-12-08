import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowBigDown,
  ArrowBigUp,
  Bookmark,
  CheckCircle2,
  Flag,
  MessageSquare,
  Plus,
  Search,
  Send,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../lib/api';
import { EmptyState, SkeletonCard } from '../components/UI';
import type { CommunityComment, CommunityPost } from '../types';

const COMMUNITIES = [
  'All',
  'c/jee-counselling',
  'c/placements-2026',
  'c/hostel-life',
  'c/iit-bombay',
  'c/bits-pilani',
  'c/nit-trichy',
  'c/srcc-delhi',
];

const CATEGORIES = ['All', 'Question', 'Ground Reality', 'Placements', 'Hostel & Life', 'Admissions', 'Review'];

export function CommunityPage() {
  const { token, user, colleges, savedPosts, toggleSavedPost, navigate, pushToast } = useApp();

  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [commentsByPost, setCommentsByPost] = useState<Record<string, CommunityComment[]>>({});
  const [loading, setLoading] = useState(true);
  const [community, setCommunity] = useState('All');
  const [category, setCategory] = useState('All');
  const [sort, setSort] = useState<'trending' | 'top' | 'new'>('trending');
  const [search, setSearch] = useState('');
  const [expandedPostId, setExpandedPostId] = useState<string | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);

  // Composer state
  const [newCommunity, setNewCommunity] = useState('c/jee-counselling');
  const [newCategory, setNewCategory] = useState<CommunityPost['category']>('Question');
  const [newCollegeId, setNewCollegeId] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newBody, setNewBody] = useState('');
  const [newAnon, setNewAnon] = useState(false);
  const [posting, setPosting] = useState(false);

  // Reply state
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [replyAnon, setReplyAnon] = useState(false);
  const [reportPost, setReportPost] = useState<CommunityPost | null>(null);
  const [reportReason, setReportReason] = useState('');

  const loadPosts = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (community !== 'All') params.set('community', community);
      if (category !== 'All') params.set('category', category);
      if (search.trim()) params.set('q', search.trim());
      params.set('sort', sort);

      const data = await apiRequest<{
        posts: CommunityPost[];
        commentsByPost: Record<string, CommunityComment[]>;
      }>(`/api/posts?${params.toString()}`);
      setPosts(data.posts);
      setCommentsByPost(data.commentsByPost);
      if (!expandedPostId && data.posts.length > 0) {
        setExpandedPostId(data.posts[0].id);
      }
    } catch (err: any) {
      pushToast(err?.message || 'Failed to load discussions', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPosts();
  }, [community, category, sort]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    loadPosts();
  };

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      pushToast('Sign in to start a discussion', 'info');
      navigate('auth');
      return;
    }
    setPosting(true);
    try {
      const res = await apiRequest<{ post: CommunityPost }>('/api/posts', {
        method: 'POST',
        token,
        body: {
          community: newCommunity,
          category: newCategory,
          collegeId: newCollegeId || undefined,
          title: newTitle,
          body: newBody,
          isAnonymous: newAnon,
        },
      });
      setPosts((prev) => [res.post, ...prev]);
      setExpandedPostId(res.post.id);
      setComposerOpen(false);
      setNewTitle('');
      setNewBody('');
      pushToast(
        user?.role === 'senior'
          ? 'Discussion live! +20 credibility pts & ₹50 added.'
          : 'Discussion posted to community.',
        'success'
      );
    } catch (err: any) {
      pushToast(err?.message || 'Could not publish post', 'error');
    } finally {
      setPosting(false);
    }
  };

  const handleVote = async (postId: string, direction: 1 | -1) => {
    if (!token) {
      pushToast('Sign in to vote on discussions', 'info');
      navigate('auth');
      return;
    }
    try {
      const res = await apiRequest<{ post: CommunityPost }>(`/api/posts/${postId}/vote`, {
        method: 'POST',
        token,
        body: { direction },
      });
      setPosts((prev) => prev.map((p) => (p.id === postId ? res.post : p)));
    } catch (err: any) {
      pushToast(err?.message || 'Vote failed', 'error');
    }
  };

  const handleReply = async (e: React.FormEvent, postId: string) => {
    e.preventDefault();
    if (!token) {
      pushToast('Sign in to reply to discussions', 'info');
      navigate('auth');
      return;
    }
    const body = (replyDrafts[postId] || '').trim();
    if (body.length < 4) return;
    try {
      const res = await apiRequest<{ comment: CommunityComment; post: CommunityPost }>(
        `/api/posts/${postId}/comments`,
        {
          method: 'POST',
          token,
          body: { body, isAnonymous: replyAnon },
        }
      );
      setCommentsByPost((prev) => ({
        ...prev,
        [postId]: [...(prev[postId] || []), res.comment],
      }));
      setPosts((prev) => prev.map((p) => (p.id === postId ? res.post : p)));
      setReplyDrafts((prev) => ({ ...prev, [postId]: '' }));
      pushToast(
        user?.role === 'senior'
          ? 'Reply posted! +15 credibility pts & ₹40 earned.'
          : 'Reply posted.',
        'success'
      );
    } catch (err: any) {
      pushToast(err?.message || 'Failed to reply', 'error');
    }
  };

  const handleCommentUpvote = async (postId: string, commentId: string) => {
    if (!token) {
      navigate('auth');
      return;
    }
    try {
      const res = await apiRequest<{ comment: CommunityComment }>(
        `/api/comments/${commentId}/upvote`,
        { method: 'POST', token }
      );
      setCommentsByPost((prev) => ({
        ...prev,
        [postId]: (prev[postId] || []).map((c) => (c.id === commentId ? res.comment : c)),
      }));
    } catch {
      // ignore
    }
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !reportPost) {
      navigate('auth');
      return;
    }
    try {
      await apiRequest('/api/reports', {
        method: 'POST',
        token,
        body: {
          targetType: 'post',
          targetId: reportPost.id,
          targetExcerpt: reportPost.title,
          reason: reportReason,
        },
      });
      setReportPost(null);
      setReportReason('');
      pushToast('Reported for moderation review', 'success');
    } catch (err: any) {
      pushToast(err?.message || 'Could not report post', 'error');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-slate-950 dark:text-white">
            Student Community
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Candid threads on JoSAA choices, real placement cutoffs, hostels, and campus life.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setComposerOpen((v) => !v)}
          className="px-4 py-2.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold inline-flex items-center gap-2 self-start sm:self-auto cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>{composerOpen ? 'Close Composer' : 'New Discussion'}</span>
        </button>
      </div>

      <div className="mt-7 grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Sidebar: Communities */}
        <aside className="lg:col-span-3 space-y-6">
          <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A]">
            <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 mb-3">
              Campus Communities
            </div>
            <div className="space-y-1">
              {COMMUNITIES.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCommunity(c)}
                  className={`w-full text-left px-3 py-2 rounded-lg text-sm transition-colors cursor-pointer ${
                    community === c
                      ? 'bg-slate-900 dark:bg-slate-800 text-white font-medium'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60'
                  }`}
                >
                  {c === 'All' ? 'All Communities' : c}
                </button>
              ))}
            </div>
          </div>

          <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] text-xs text-slate-600 dark:text-slate-400 space-y-2 leading-relaxed">
            <div className="font-semibold text-slate-900 dark:text-slate-100">
              Community Ground Rules
            </div>
            <p>1. Share first-hand data, batch years, and realistic context.</p>
            <p>2. Coaching promo links or astroturfing are removed on sight.</p>
            <p>3. Anonymous posting protects privacy while account verification prevents spam.</p>
          </div>
        </aside>

        {/* Right Main Feed */}
        <div className="lg:col-span-9 space-y-5">
          {/* New Post Composer */}
          {composerOpen && (
            <form
              onSubmit={handleCreatePost}
              className="p-6 rounded-2xl border border-blue-200 dark:border-blue-900 bg-white dark:bg-[#0F172A] space-y-4"
            >
              <div className="text-sm font-bold text-slate-950 dark:text-white">
                Start a Campus Discussion
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <select
                  value={newCommunity}
                  onChange={(e) => setNewCommunity(e.target.value)}
                  className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  {COMMUNITIES.filter((c) => c !== 'All').map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value as CommunityPost['category'])}
                  className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  {CATEGORIES.filter((c) => c !== 'All').map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <select
                  value={newCollegeId}
                  onChange={(e) => setNewCollegeId(e.target.value)}
                  className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  <option value="">Tag a college (optional)</option>
                  {colleges.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.shortName}
                    </option>
                  ))}
                </select>
              </div>
              <input
                type="text"
                required
                minLength={8}
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Ask a specific question or share a candid campus insight..."
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
              />
              <textarea
                rows={4}
                required
                minLength={15}
                value={newBody}
                onChange={(e) => setNewBody(e.target.value)}
                placeholder="Include relevant details like branch, rank/budget, or hostel context..."
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
              />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newAnon}
                    onChange={(e) => setNewAnon(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  <span>Post anonymously</span>
                </label>
                <button
                  type="submit"
                  disabled={posting}
                  className="px-5 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
                >
                  {posting ? 'Posting...' : 'Publish Discussion'}
                </button>
              </div>
            </form>
          )}

          {/* Controls: Search + Sort + Category */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A]">
            <form onSubmit={handleSearch} className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search threads, colleges, placements..."
                className="w-full pl-9 pr-3 py-1.5 text-sm bg-transparent focus:outline-none"
              />
            </form>
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Filter category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c === 'All' ? 'All Topics' : c}
                  </option>
                ))}
              </select>
              <div className="flex items-center p-1 bg-slate-100 dark:bg-slate-900 rounded-lg text-xs">
                {(['trending', 'top', 'new'] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSort(s)}
                    className={`px-2.5 py-1 rounded-md capitalize font-medium cursor-pointer ${
                      sort === s
                        ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white'
                        : 'text-slate-500'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Posts List */}
          {loading ? (
            <div className="space-y-4">
              <SkeletonCard />
              <SkeletonCard />
            </div>
          ) : posts.length === 0 ? (
            <EmptyState
              title="No discussions found here yet"
              description="Try another community channel or start the first honest thread."
              actionLabel="Start a Discussion"
              onAction={() => setComposerOpen(true)}
            />
          ) : (
            <div className="space-y-4">
              {posts.map((post) => {
                const netVotes = post.upvotes - post.downvotes;
                const myVote = user ? post.votesBy[user.id] : undefined;
                const isExpanded = expandedPostId === post.id;
                const comments = commentsByPost[post.id] || [];
                const isSaved = savedPosts.includes(post.id);

                return (
                  <article
                    key={post.id}
                    className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] overflow-hidden"
                  >
                    <div className="p-5 flex gap-4">
                      {/* Vertical Vote Rail */}
                      <div className="flex flex-col items-center gap-1 pt-0.5 shrink-0">
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.82 }}
                          onClick={() => handleVote(post.id, 1)}
                          aria-label="Upvote post"
                          className={`p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer ${
                            myVote === 1
                              ? 'text-[#2563EB] dark:text-[#60A5FA]'
                              : 'text-slate-400'
                          }`}
                        >
                          <ArrowBigUp className={`w-5 h-5 ${myVote === 1 ? 'fill-current' : ''}`} />
                        </motion.button>
                        <span className="font-mono text-xs font-bold text-slate-800 dark:text-slate-200">
                          {netVotes}
                        </span>
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.82 }}
                          onClick={() => handleVote(post.id, -1)}
                          aria-label="Downvote post"
                          className={`p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer ${
                            myVote === -1 ? 'text-rose-500' : 'text-slate-400'
                          }`}
                        >
                          <ArrowBigDown className={`w-5 h-5 ${myVote === -1 ? 'fill-current' : ''}`} />
                        </motion.button>
                      </div>

                      {/* Post Body */}
                      <div className="flex-1 min-w-0">
                        <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-1.5">
                          <span className="font-semibold text-slate-900 dark:text-slate-100">
                            {post.community}
                          </span>
                          <span>·</span>
                          <span>{post.category}</span>
                          <span>·</span>
                          <span>
                            {post.authorName}
                            {post.authorCollege ? ` (${post.authorCollege})` : ''}
                          </span>
                          {post.isVerified && (
                            <>
                              <span>·</span>
                              <span className="text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-0.5 font-medium">
                                <CheckCircle2 className="w-3 h-3" /> Verified
                              </span>
                            </>
                          )}
                          {post.isDemoSeed && (
                            <>
                              <span>·</span>
                              <span className="text-amber-600 dark:text-amber-400">Seed sample</span>
                            </>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => setExpandedPostId(isExpanded ? null : post.id)}
                          className="text-left block mt-1.5 cursor-pointer"
                        >
                          <h2 className="font-display text-lg font-bold text-slate-950 dark:text-white hover:text-[#2563EB] dark:hover:text-[#60A5FA] transition-colors">
                            {post.title}
                          </h2>
                        </button>
                        <p className="text-sm text-slate-700 dark:text-slate-300 mt-2 leading-relaxed whitespace-pre-line">
                          {post.body}
                        </p>

                        <div className="mt-4 flex flex-wrap items-center gap-5 text-xs text-slate-500 dark:text-slate-400">
                          <button
                            type="button"
                            onClick={() => setExpandedPostId(isExpanded ? null : post.id)}
                            className="inline-flex items-center gap-1.5 font-medium hover:text-slate-900 dark:hover:text-white cursor-pointer"
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                            <span>
                              {post.commentCount} {post.commentCount === 1 ? 'Reply' : 'Replies'}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleSavedPost(post.id)}
                            className={`inline-flex items-center gap-1.5 font-medium cursor-pointer ${
                              isSaved
                                ? 'text-[#2563EB] dark:text-[#60A5FA]'
                                : 'hover:text-slate-900 dark:hover:text-white'
                            }`}
                          >
                            <Bookmark className={`w-3.5 h-3.5 ${isSaved ? 'fill-current' : ''}`} />
                            <span>{isSaved ? 'Saved' : 'Save'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setReportPost(post)}
                            className="inline-flex items-center gap-1 hover:text-rose-500 cursor-pointer"
                          >
                            <Flag className="w-3.5 h-3.5" />
                            <span>Report</span>
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Expandable Threaded Replies */}
                    {isExpanded && (
                      <div className="px-5 pb-5 pt-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 space-y-4">
                        {comments.length === 0 ? (
                          <p className="text-xs text-slate-500">
                            No replies yet. Share an honest perspective below.
                          </p>
                        ) : (
                          <div className="space-y-3">
                            {comments.map((c) => (
                              <div
                                key={c.id}
                                className={`p-3.5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#0F172A] ${
                                  c.parentId ? 'ml-6' : ''
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                                      {c.authorName}
                                    </span>
                                    {c.authorCollege && (
                                      <>
                                        <span>·</span>
                                        <span>{c.authorCollege}</span>
                                      </>
                                    )}
                                    {c.isVerified && (
                                      <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                                    )}
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => handleCommentUpvote(post.id, c.id)}
                                    className="font-mono text-xs hover:text-[#2563EB] inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <ArrowBigUp className="w-4 h-4" />
                                    {c.upvotes}
                                  </button>
                                </div>
                                <p className="text-sm text-slate-700 dark:text-slate-300 mt-1.5 leading-relaxed">
                                  {c.body}
                                </p>
                              </div>
                            ))}
                          </div>
                        )}

                        <form
                          onSubmit={(e) => handleReply(e, post.id)}
                          className="flex flex-col sm:flex-row gap-2.5 pt-2"
                        >
                          <input
                            type="text"
                            value={replyDrafts[post.id] || ''}
                            onChange={(e) =>
                              setReplyDrafts((prev) => ({ ...prev, [post.id]: e.target.value }))
                            }
                            placeholder="Write a helpful reply..."
                            className="flex-1 px-3.5 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 focus:outline-none focus:border-[#2563EB]"
                          />
                          <label className="inline-flex items-center gap-1.5 text-xs text-slate-500 px-1 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={replyAnon}
                              onChange={(e) => setReplyAnon(e.target.checked)}
                            />
                            <span>Anon</span>
                          </label>
                          <button
                            type="submit"
                            className="px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <Send className="w-3.5 h-3.5" />
                            <span>Reply</span>
                          </button>
                        </form>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Report Post Modal */}
      {reportPost && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleReportSubmit}
            className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6 space-y-4"
          >
            <h3 className="font-display text-lg font-bold">Report Discussion</h3>
            <p className="text-xs text-slate-500">Flagging: “{reportPost.title}”</p>
            <textarea
              rows={3}
              required
              minLength={5}
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              placeholder="Tell moderators why this thread violates guidelines..."
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReportPost(null)}
                className="px-4 py-2 text-xs font-medium text-slate-500 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-rose-600 text-white text-xs font-semibold cursor-pointer"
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
