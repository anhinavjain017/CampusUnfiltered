import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Calendar, CheckCircle2, Send, MessageSquare } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../lib/api';
import { Avatar, EmptyState } from '../components/UI';
import type { ChatMessage, Conversation, UserProfile } from '../types';

interface HydratedConversation extends Conversation {
  otherUser: UserProfile | null;
}

export function MessagingPage() {
  const {
    token,
    user,
    navigate,
    onlineUserIds,
    typingMap,
    sendTypingSignal,
    subscribeToMessages,
    pushToast,
  } = useApp();

  const [conversations, setConversations] = useState<HydratedConversation[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const typingTimeoutRef = useRef<number | null>(null);

  const loadConversations = async () => {
    if (!token) return;
    setLoading(true);
    try {
      const data = await apiRequest<{ conversations: HydratedConversation[] }>(
        '/api/conversations',
        { token }
      );
      setConversations(data.conversations);
      if (!selectedId && data.conversations.length > 0) {
        setSelectedId(data.conversations[0].id);
      }
    } catch (err: any) {
      pushToast(err?.message || 'Could not load conversations', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) loadConversations();
    else setLoading(false);
  }, [token]);

  useEffect(() => {
    if (!token || !selectedId) return;
    apiRequest<{ messages: ChatMessage[] }>(`/api/conversations/${selectedId}/messages`, { token })
      .then((res) => setMessages(res.messages))
      .catch(() => {});
  }, [token, selectedId]);

  useEffect(() => {
    const unsub = subscribeToMessages((incoming, convo) => {
      if (incoming.conversationId === selectedId) {
        setMessages((prev) => (prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming]));
      }
      if (convo) {
        setConversations((prev) => {
          const exists = prev.some((c) => c.id === convo.id);
          if (!exists) {
            loadConversations();
            return prev;
          }
          return prev
            .map((c) =>
              c.id === convo.id
                ? {
                    ...c,
                    lastMessagePreview: convo.lastMessagePreview,
                    lastMessageAt: convo.lastMessageAt,
                  }
                : c
            )
            .sort(
              (a, b) => new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime()
            );
        });
      }
    });
    return unsub;
  }, [selectedId, subscribeToMessages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, selectedId]);

  const handleTypingChange = (val: string) => {
    setDraft(val);
    if (!selectedId) return;
    sendTypingSignal(selectedId, val.length > 0);
    if (typingTimeoutRef.current) window.clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = window.setTimeout(() => {
      sendTypingSignal(selectedId, false);
    }, 1800);
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !selectedId || !draft.trim() || sending) return;
    setSending(true);
    const body = draft.trim();
    setDraft('');
    sendTypingSignal(selectedId, false);
    try {
      const res = await apiRequest<{ message: ChatMessage }>(
        `/api/conversations/${selectedId}/messages`,
        {
          method: 'POST',
          token,
          body: { body },
        }
      );
      setMessages((prev) =>
        prev.some((m) => m.id === res.message.id) ? prev : [...prev, res.message]
      );
      setConversations((prev) =>
        prev.map((c) =>
          c.id === selectedId
            ? {
                ...c,
                lastMessagePreview: res.message.body.slice(0, 90),
                lastMessageAt: res.message.createdAt,
              }
            : c
        )
      );
    } catch (err: any) {
      setDraft(body);
      pushToast(err?.message || 'Message failed to send', 'error');
    } finally {
      setSending(false);
    }
  };

  if (!token || !user) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16">
        <EmptyState
          title="Sign in to access Direct Senior Messaging"
          description="Connect 1-on-1 with verified Indian college seniors in real time, review your chat history, and book counselling calls."
          actionLabel="Sign In or Create Account"
          onAction={() => navigate('auth')}
        />
      </div>
    );
  }

  const activeConvo = conversations.find((c) => c.id === selectedId) || null;
  const activeOther = activeConvo?.otherUser || null;
  const otherIsOnline = activeOther ? onlineUserIds.includes(activeOther.id) : false;
  const typingName = selectedId ? typingMap[selectedId] : null;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex items-center justify-between pb-5 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-950 dark:text-white">
            Direct Counselling & Messages
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Real-time conversations powered by WebSockets with persisted history.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('seniors')}
          className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold cursor-pointer"
        >
          Find Another Senior
        </button>
      </div>

      {!loading && conversations.length === 0 ? (
        <div className="mt-8">
          <EmptyState
            title="No conversations started yet"
            description="Browse the Verified Senior Directory and send a direct chat request to a student at your target college."
            actionLabel="Browse Verified Seniors"
            onAction={() => navigate('seniors')}
          />
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 border border-slate-200 dark:border-slate-800 rounded-2xl bg-white dark:bg-[#0F172A] overflow-hidden min-h-[580px]">
          {/* Conversation List */}
          <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 flex flex-col">
            <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 text-xs font-semibold text-slate-500">
              Conversations ({conversations.length})
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
              {conversations.map((c) => {
                const other = c.otherUser;
                const isSelected = c.id === selectedId;
                const online = other ? onlineUserIds.includes(other.id) : false;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSelectedId(c.id)}
                    className={`w-full text-left p-4 flex items-start gap-3 transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-blue-50/70 dark:bg-blue-950/30'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <Avatar
                      src={other?.avatarUrl}
                      name={other?.name || 'Member'}
                      initials={other?.initials || 'CU'}
                      tone={other?.avatarTone}
                      size="md"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-slate-950 dark:text-white truncate">
                          {other?.name || 'Campus Member'}
                        </span>
                        {online && (
                          <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 shrink-0">
                            Online
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {other?.collegeName ? `${other.collegeName} · ` : ''}
                        {c.topic}
                      </div>
                      <div className="text-xs text-slate-600 dark:text-slate-400 mt-1 truncate">
                        {c.lastMessagePreview}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Active Thread */}
          <div className="lg:col-span-8 flex flex-col h-[580px]">
            {activeConvo && activeOther ? (
              <>
                <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar
                      src={activeOther.avatarUrl}
                      name={activeOther.name}
                      initials={activeOther.initials}
                      tone={activeOther.avatarTone}
                      size="md"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-bold text-slate-950 dark:text-white truncate">
                          {activeOther.name}
                        </span>
                        {activeOther.verificationStatus === 'verified' && (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                        )}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {activeOther.collegeName || 'Prospective Student'} ·{' '}
                        {otherIsOnline ? 'Active now' : 'Offline (messages saved)'}
                      </div>
                    </div>
                  </div>
                  {activeOther.role === 'senior' && (
                    <button
                      type="button"
                      onClick={() => navigate('senior-profile', activeOther.id)}
                      className="px-3.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                    >
                      <Calendar className="w-3.5 h-3.5" />
                      <span>Book 1-on-1 Call</span>
                    </button>
                  )}
                </div>

                <div className="flex-1 overflow-y-auto p-5 space-y-3 bg-slate-50/50 dark:bg-slate-950/40">
                  {messages.map((m) => {
                    const isMine = m.senderId === user.id;
                    return (
                      <motion.div
                        key={m.id}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.15 }}
                        className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}
                      >
                        <div
                          className={`max-w-[78%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                            isMine
                              ? 'bg-[#2563EB] text-white'
                              : 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          <div className="whitespace-pre-wrap">{m.body}</div>
                          <div
                            className={`text-[10px] font-mono mt-1 ${
                              isMine ? 'text-blue-100' : 'text-slate-400'
                            }`}
                          >
                            {new Date(m.createdAt).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </div>
                        </div>
                      </motion.div>
                    );
                  })}
                  {typingName && (
                    <div className="text-xs text-slate-500 italic px-1">
                      {typingName} is typing...
                    </div>
                  )}
                  <div ref={bottomRef} />
                </div>

                <form
                  onSubmit={handleSend}
                  className="p-4 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2.5 bg-white dark:bg-[#0F172A]"
                >
                  <input
                    type="text"
                    value={draft}
                    onChange={(e) => handleTypingChange(e.target.value)}
                    placeholder={`Write a message to ${activeOther.name.split(' ')[0]}...`}
                    className="flex-1 px-4 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent focus:outline-none focus:border-[#2563EB]"
                  />
                  <button
                    type="submit"
                    disabled={sending || !draft.trim()}
                    className="px-4 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                    <span>Send</span>
                  </button>
                </form>
              </>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-slate-500 p-8 text-center">
                <MessageSquare className="w-8 h-8 mb-3 opacity-40" />
                <p className="text-sm">Select a conversation on the left to start chatting.</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
