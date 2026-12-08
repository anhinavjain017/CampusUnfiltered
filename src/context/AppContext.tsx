import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { AppNotification, ChatMessage, College, Conversation, UserProfile } from '../types';
import { apiRequest } from '../lib/api';

export type PageKey =
  | 'landing'
  | 'colleges'
  | 'college-detail'
  | 'community'
  | 'seniors'
  | 'senior-profile'
  | 'messages'
  | 'dashboard-student'
  | 'dashboard-senior'
  | 'pricing'
  | 'auth'
  | 'admin';

export interface AppRoute {
  page: PageKey;
  param?: string;
  query?: string;
}

export interface ToastItem {
  id: string;
  title: string;
  tone: 'info' | 'success' | 'error';
}

interface AppContextValue {
  route: AppRoute;
  navigate: (page: PageKey, param?: string, query?: string) => void;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  user: UserProfile | null;
  token: string | null;
  setSession: (token: string, user: UserProfile) => void;
  logout: () => void;
  refreshMe: () => Promise<void>;
  colleges: College[];
  refreshColleges: () => Promise<void>;
  bookmarks: string[];
  toggleBookmark: (collegeId: string) => Promise<void>;
  savedPosts: string[];
  toggleSavedPost: (postId: string) => Promise<void>;
  compareIds: string[];
  toggleCompare: (collegeId: string) => void;
  clearCompare: () => void;
  notifications: AppNotification[];
  markAllNotificationsRead: () => Promise<void>;
  onlineUserIds: string[];
  typingMap: Record<string, string | null>;
  sendTypingSignal: (conversationId: string, isTyping: boolean) => void;
  subscribeToMessages: (cb: (msg: ChatMessage, convo?: Conversation) => void) => () => void;
  toasts: ToastItem[];
  pushToast: (title: string, tone?: 'info' | 'success' | 'error') => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function parsePathToRoute(pathname: string): AppRoute {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/') return { page: 'landing' };
  if (clean === '/colleges') return { page: 'colleges' };
  if (clean.startsWith('/colleges/')) return { page: 'college-detail', param: clean.slice(10) };
  if (clean === '/community') return { page: 'community' };
  if (clean === '/seniors') return { page: 'seniors' };
  if (clean.startsWith('/seniors/')) return { page: 'senior-profile', param: clean.slice(9) };
  if (clean === '/messages') return { page: 'messages' };
  if (clean === '/dashboard/student') return { page: 'dashboard-student' };
  if (clean === '/dashboard/senior') return { page: 'dashboard-senior' };
  if (clean === '/pricing') return { page: 'pricing' };
  if (clean === '/auth') return { page: 'auth' };
  if (clean === '/admin') return { page: 'admin' };
  return { page: 'landing' };
}

function routeToPath(route: AppRoute): string {
  switch (route.page) {
    case 'landing':
      return '/';
    case 'colleges':
      return '/colleges';
    case 'college-detail':
      return `/colleges/${route.param || 'iit-bombay'}`;
    case 'community':
      return '/community';
    case 'seniors':
      return '/seniors';
    case 'senior-profile':
      return `/seniors/${route.param || ''}`;
    case 'messages':
      return '/messages';
    case 'dashboard-student':
      return '/dashboard/student';
    case 'dashboard-senior':
      return '/dashboard/senior';
    case 'pricing':
      return '/pricing';
    case 'auth':
      return '/auth';
    case 'admin':
      return '/admin';
  }
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [route, setRoute] = useState<AppRoute>(() => parsePathToRoute(window.location.pathname));
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      const saved = window.localStorage.getItem('cu_theme');
      if (saved === 'dark' || saved === 'light') return saved;
    } catch {
      // ignore
    }
    return 'dark';
  });

  // Auth token stored strictly in React memory (never localStorage)
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [colleges, setColleges] = useState<College[]>([]);
  const [bookmarks, setBookmarks] = useState<string[]>([]);
  const [savedPosts, setSavedPosts] = useState<string[]>([]);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [onlineUserIds, setOnlineUserIds] = useState<string[]>([]);
  const [typingMap, setTypingMap] = useState<Record<string, string | null>>({});
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const wsRef = useRef<WebSocket | null>(null);
  const messageListenersRef = useRef<Set<(msg: ChatMessage, convo?: Conversation) => void>>(new Set());

  const pushToast = useCallback((title: string, tone: 'info' | 'success' | 'error' = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, title, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      window.localStorage.setItem('cu_theme', theme);
    } catch {
      // ignore
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((t) => (t === 'dark' ? 'light' : 'dark'));
  }, []);

  const navigate = useCallback((page: PageKey, param?: string, query?: string) => {
    const next: AppRoute = { page, param, query };
    setRoute(next);
    const nextPath = routeToPath(next);
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onPop = () => setRoute(parsePathToRoute(window.location.pathname));
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const refreshColleges = useCallback(async () => {
    try {
      const data = await apiRequest<{ colleges: College[] }>('/api/colleges');
      setColleges(data.colleges);
    } catch (err) {
      console.error('Failed to fetch colleges:', err);
    }
  }, []);

  useEffect(() => {
    refreshColleges();
  }, [refreshColleges]);

  const loadUserExtras = useCallback(async (authToken: string, role: string) => {
    try {
      const notifRes = await apiRequest<{ notifications: AppNotification[] }>('/api/notifications', {
        token: authToken,
      });
      setNotifications(notifRes.notifications);
      if (role !== 'admin') {
        const dash = await apiRequest<{
          bookmarkedColleges: College[];
          savedPosts: Array<{ id: string }>;
        }>('/api/student/dashboard', { token: authToken });
        setBookmarks(dash.bookmarkedColleges.map((c) => c.id));
        setSavedPosts(dash.savedPosts.map((p) => p.id));
      }
    } catch {
      // ignore non-critical hydration failure
    }
  }, []);

  const setSession = useCallback(
    (nextToken: string, nextUser: UserProfile) => {
      setToken(nextToken);
      setUser(nextUser);
      loadUserExtras(nextToken, nextUser.role);
    },
    [loadUserExtras]
  );

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
    setBookmarks([]);
    setSavedPosts([]);
    setNotifications([]);
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    pushToast('Signed out successfully', 'info');
    navigate('landing');
  }, [navigate, pushToast]);

  const refreshMe = useCallback(async () => {
    if (!token) return;
    try {
      const data = await apiRequest<{ user: UserProfile }>('/api/auth/me', { token });
      setUser(data.user);
    } catch {
      // ignore
    }
  }, [token]);

  // Real-time WebSocket connection
  useEffect(() => {
    if (!token || !user) return;
    let active = true;
    let reconnectTimer: number | undefined;

    const connect = () => {
      if (!active) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
      wsRef.current = ws;

      ws.onopen = () => {
        ws.send(JSON.stringify({ type: 'auth', token }));
      };

      ws.onmessage = (event) => {
        try {
          const payload = JSON.parse(event.data);
          if (payload.type === 'presence:update' && Array.isArray(payload.onlineUserIds)) {
            setOnlineUserIds(payload.onlineUserIds);
          } else if (payload.type === 'typing' && payload.conversationId) {
            setTypingMap((prev) => ({
              ...prev,
              [payload.conversationId]: payload.isTyping ? payload.userName || 'Senior' : null,
            }));
          } else if (payload.type === 'message:new' && payload.message) {
            for (const listener of messageListenersRef.current) {
              listener(payload.message, payload.conversation);
            }
          } else if (payload.type === 'notification:new' && payload.notification) {
            setNotifications((prev) => {
              if (prev.some((n) => n.id === payload.notification.id)) return prev;
              return [payload.notification, ...prev];
            });
            pushToast(payload.notification.title, 'info');
          }
        } catch {
          // ignore malformed frames
        }
      };

      ws.onclose = () => {
        if (active) {
          reconnectTimer = window.setTimeout(connect, 3000);
        }
      };
    };

    connect();
    return () => {
      active = false;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [token, user, pushToast]);

  const sendTypingSignal = useCallback((conversationId: string, isTyping: boolean) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'typing', conversationId, isTyping }));
    }
  }, []);

  const subscribeToMessages = useCallback(
    (cb: (msg: ChatMessage, convo?: Conversation) => void) => {
      messageListenersRef.current.add(cb);
      return () => {
        messageListenersRef.current.delete(cb);
      };
    },
    []
  );

  const toggleBookmark = useCallback(
    async (collegeId: string) => {
      if (!token) {
        pushToast('Sign in to bookmark colleges', 'info');
        navigate('auth');
        return;
      }
      try {
        const res = await apiRequest<{ bookmarked: boolean; bookmarks: string[] }>(
          `/api/bookmarks/${collegeId}`,
          { method: 'POST', token }
        );
        setBookmarks(res.bookmarks);
        pushToast(res.bookmarked ? 'College saved to shortlist' : 'Removed from shortlist', 'success');
      } catch (err: any) {
        pushToast(err?.message || 'Could not update bookmark', 'error');
      }
    },
    [token, navigate, pushToast]
  );

  const toggleSavedPost = useCallback(
    async (postId: string) => {
      if (!token) {
        pushToast('Sign in to save community discussions', 'info');
        navigate('auth');
        return;
      }
      try {
        const res = await apiRequest<{ saved: boolean; savedPosts: string[] }>(
          `/api/saved-posts/${postId}`,
          { method: 'POST', token }
        );
        setSavedPosts(res.savedPosts);
        pushToast(res.saved ? 'Discussion saved' : 'Removed from saved posts', 'success');
      } catch (err: any) {
        pushToast(err?.message || 'Could not save discussion', 'error');
      }
    },
    [token, navigate, pushToast]
  );

  const toggleCompare = useCallback(
    (collegeId: string) => {
      setCompareIds((prev) => {
        if (prev.includes(collegeId)) return prev.filter((id) => id !== collegeId);
        if (prev.length >= 3) {
          pushToast('You can compare up to 3 colleges side by side', 'info');
          return prev;
        }
        pushToast('Added to comparison tray', 'success');
        return [...prev, collegeId];
      });
    },
    [pushToast]
  );

  const clearCompare = useCallback(() => setCompareIds([]), []);

  const markAllNotificationsRead = useCallback(async () => {
    if (!token) return;
    try {
      await apiRequest('/api/notifications/read-all', { method: 'POST', token });
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    } catch {
      // ignore
    }
  }, [token]);

  return (
    <AppContext.Provider
      value={{
        route,
        navigate,
        theme,
        toggleTheme,
        user,
        token,
        setSession,
        logout,
        refreshMe,
        colleges,
        refreshColleges,
        bookmarks,
        toggleBookmark,
        savedPosts,
        toggleSavedPost,
        compareIds,
        toggleCompare,
        clearCompare,
        notifications,
        markAllNotificationsRead,
        onlineUserIds,
        typingMap,
        sendTypingSignal,
        subscribeToMessages,
        toasts,
        pushToast,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
