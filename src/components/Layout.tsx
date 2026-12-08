import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Bell,
  Building2,
  Compass,
  LogOut,
  MessageSquare,
  Moon,
  Shield,
  Sun,
  Users,
  LayoutDashboard,
} from 'lucide-react';
import { useApp, type PageKey } from '../context/AppContext';
import { BrandMark } from './BrandMark';
import { Avatar } from './UI';

const NAV_LINKS: Array<{ label: string; page: PageKey }> = [
  { label: 'Colleges', page: 'colleges' },
  { label: 'Community', page: 'community' },
  { label: 'Seniors', page: 'seniors' },
  { label: 'Messages', page: 'messages' },
  { label: 'Pricing', page: 'pricing' },
];

export function Layout({ children }: { children: React.ReactNode }) {
  const {
    route,
    navigate,
    theme,
    toggleTheme,
    user,
    logout,
    notifications,
    markAllNotificationsRead,
    toasts,
  } = useApp();

  const [notifOpen, setNotifOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const openDashboard = () => {
    setAccountOpen(false);
    if (!user) return navigate('auth');
    if (user.role === 'admin') return navigate('admin');
    if (user.role === 'senior') return navigate('dashboard-senior');
    return navigate('dashboard-student');
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0B132B] dark:bg-[#070B14] dark:text-[#F1F5F9] transition-colors duration-200">
      {/* Strict 3-Zone Top Bar */}
      <header className="sticky top-0 z-40 h-16 border-b border-slate-200/90 dark:border-slate-800/90 bg-white/90 dark:bg-[#070B14]/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
          {/* Zone 1: Clean single-line brand wordmark */}
          <button
            type="button"
            onClick={() => navigate('landing')}
            className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#2563EB] rounded-lg cursor-pointer"
          >
            <BrandMark className="w-7 h-7 shrink-0" />
            <span className="font-display font-bold text-[17px] tracking-tight text-slate-950 dark:text-white">
              Campus Unfiltered
            </span>
          </button>

          {/* Zone 2: 5 clean single-line navigation links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
          >
            {NAV_LINKS.map((item) => {
              const active =
                route.page === item.page ||
                (item.page === 'colleges' && route.page === 'college-detail') ||
                (item.page === 'seniors' && route.page === 'senior-profile');
              return (
                <button
                  key={item.page}
                  type="button"
                  onClick={() => navigate(item.page)}
                  className={`relative py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'text-slate-950 dark:text-white'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
                  }`}
                >
                  {item.label}
                  {active && (
                    <motion.span
                      layoutId="nav-active-underline"
                      className="absolute left-0 right-0 -bottom-[21px] h-[2px] bg-[#2563EB] dark:bg-[#3B82F6]"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Theme + Primary Action / Account */}
          <div className="flex items-center gap-2.5 shrink-0 relative">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
              className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {user ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setNotifOpen((v) => !v);
                    setAccountOpen(false);
                  }}
                  aria-label="Notifications"
                  className="relative w-9 h-9 rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors cursor-pointer"
                >
                  <Bell className="w-4 h-4" />
                  {unreadCount > 0 && (
                    <span className="absolute top-1.5 right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-[#2563EB] text-[10px] font-mono font-semibold text-white flex items-center justify-center">
                      {unreadCount}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setAccountOpen((v) => !v);
                    setNotifOpen(false);
                  }}
                  className="flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-900 transition-colors cursor-pointer"
                >
                  <Avatar
                    src={user.avatarUrl}
                    name={user.name}
                    initials={user.initials}
                    tone={user.avatarTone}
                    size="sm"
                  />
                  <span className="hidden sm:inline text-sm font-medium text-slate-800 dark:text-slate-100 max-w-[110px] truncate">
                    {user.name.split(' ')[0]}
                  </span>
                </button>

                {/* Notifications Popover */}
                <AnimatePresence>
                  {notifOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 6 }}
                      transition={{ duration: 0.16 }}
                      className="absolute right-0 top-12 w-80 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] shadow-xl overflow-hidden z-50"
                    >
                      <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                        <span className="text-sm font-semibold">Notifications</span>
                        {unreadCount > 0 && (
                          <button
                            type="button"
                            onClick={() => markAllNotificationsRead()}
                            className="text-xs font-medium text-[#2563EB] dark:text-[#60A5FA] hover:underline cursor-pointer"
                          >
                            Mark all read
                          </button>
                        )}
                      </div>
                      <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                        {notifications.length === 0 ? (
                          <p className="p-4 text-xs text-slate-500 dark:text-slate-400">
                            No notifications yet. Activity from chats, replies, and bookings will appear here.
                          </p>
                        ) : (
                          notifications.map((n) => (
                            <button
                              key={n.id}
                              type="button"
                              onClick={() => {
                                setNotifOpen(false);
                                navigate((n.linkView as PageKey) || 'landing');
                              }}
                              className={`w-full text-left px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer ${
                                !n.read ? 'bg-blue-50/50 dark:bg-blue-950/20' : ''
                              }`}
                            >
                              <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                                {n.title}
                              </div>
                              <div className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 line-clamp-2">
                                {n.body}
                              </div>
                            </button>
                          ))
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Account Dropdown */}
                <AnimatePresence>
                  {accountOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 6 }}
                      transition={{ duration: 0.16 }}
                      className="absolute right-0 top-12 w-60 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] shadow-xl overflow-hidden z-50"
                    >
                      <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800">
                        <div className="text-sm font-semibold truncate">{user.name}</div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {user.role === 'senior'
                            ? `Senior · ${user.collegeName || 'Campus Mentor'}`
                            : user.role === 'admin'
                              ? 'Platform Administrator'
                              : `Student · ${user.subscriptionPlan} plan`}
                        </div>
                      </div>
                      <div className="p-1.5 space-y-0.5">
                        <button
                          type="button"
                          onClick={openDashboard}
                          className="w-full flex items-center gap-2.5 px-3 py-2 text-sm rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <LayoutDashboard className="w-4 h-4 text-slate-500" />
                          <span>
                            {user.role === 'senior'
                              ? 'Senior Earnings Dashboard'
                              : user.role === 'admin'
                                ? 'Admin Console'
                                : 'Student Dashboard'}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setAccountOpen(false);
                            navigate('messages');
                          }}
                          className="w-full flex items-center gap-2.5 px-3 py-2 text-sm rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <MessageSquare className="w-4 h-4 text-slate-500" />
                          <span>Messages & Sessions</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setAccountOpen(false);
                            navigate('admin');
                          }}
                          className="w-full flex items-center gap-2.5 px-3 py-2 text-sm rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <Shield className="w-4 h-4 text-slate-500" />
                          <span>Admin Console</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setAccountOpen(false);
                            logout();
                          }}
                          className="w-full flex items-center gap-2.5 px-3 py-2 text-sm rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                        >
                          <LogOut className="w-4 h-4" />
                          <span>Sign Out</span>
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </>
            ) : (
              <button
                type="button"
                onClick={() => navigate('auth')}
                className="px-4 py-2 text-sm font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Get Started
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Viewport */}
      <main className="flex-1 pb-20 md:pb-0">
        <AnimatePresence mode="wait">
          <motion.div
            key={`${route.page}-${route.param || ''}`}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          >
            {children}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Toast Notifications */}
      <div
        aria-live="polite"
        className="fixed bottom-20 md:bottom-6 right-4 sm:right-6 z-50 flex flex-col gap-2 max-w-sm"
      >
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: 12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 6, scale: 0.96 }}
              className={`px-4 py-3 rounded-xl border text-sm font-medium shadow-lg ${
                t.tone === 'error'
                  ? 'bg-rose-950 text-rose-100 border-rose-800'
                  : t.tone === 'success'
                    ? 'bg-slate-950 dark:bg-white text-white dark:text-slate-950 border-slate-800 dark:border-slate-200'
                    : 'bg-white dark:bg-[#0F172A] text-slate-900 dark:text-slate-100 border-slate-200 dark:border-slate-800'
              }`}
            >
              {t.title}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#070B14] mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8 pb-10 border-b border-slate-200 dark:border-slate-800">
            <div className="md:col-span-2">
              <div className="flex items-center gap-2.5">
                <BrandMark className="w-6 h-6" />
                <span className="font-display font-bold text-base text-slate-950 dark:text-white">
                  Campus Unfiltered
                </span>
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-3 max-w-md leading-relaxed">
                Before you choose your college, hear the truth from the people who are already there.
                Independent student perspectives across India — never sponsored by colleges.
              </p>
            </div>
            <div>
              <div className="text-xs font-semibold text-slate-900 dark:text-slate-200 mb-3">
                Explore
              </div>
              <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-400">
                <li>
                  <button
                    type="button"
                    onClick={() => navigate('colleges')}
                    className="hover:text-slate-950 dark:hover:text-white cursor-pointer"
                  >
                    College Directory
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => navigate('community')}
                    className="hover:text-slate-950 dark:hover:text-white cursor-pointer"
                  >
                    Student Community
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => navigate('seniors')}
                    className="hover:text-slate-950 dark:hover:text-white cursor-pointer"
                  >
                    Verified Seniors
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => navigate('pricing')}
                    className="hover:text-slate-950 dark:hover:text-white cursor-pointer"
                  >
                    Plans & Pricing
                  </button>
                </li>
              </ul>
            </div>
            <div>
              <div className="text-xs font-semibold text-slate-900 dark:text-slate-200 mb-3">
                Portals
              </div>
              <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-400">
                <li>
                  <button
                    type="button"
                    onClick={() => navigate(user?.role === 'senior' ? 'dashboard-senior' : 'auth')}
                    className="hover:text-slate-950 dark:hover:text-white cursor-pointer"
                  >
                    Join as a College Senior
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => navigate(user ? 'dashboard-student' : 'auth')}
                    className="hover:text-slate-950 dark:hover:text-white cursor-pointer"
                  >
                    Student Dashboard
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => navigate('admin')}
                    className="hover:text-slate-950 dark:hover:text-white cursor-pointer"
                  >
                    Moderation & Admin
                  </button>
                </li>
              </ul>
            </div>
          </div>
          <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
            <span>© {new Date().getFullYear()} Campus Unfiltered. Built for transparent college decisions in India.</span>
            <span>Seed profiles are clearly labeled alongside verified live contributions.</span>
          </div>
        </div>
      </footer>

      {/* Compact Mobile Bottom Navigation (56px height) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 h-14 border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#070B14]/95 backdrop-blur-md grid grid-cols-4"
      >
        {[
          { label: 'Explore', page: 'colleges' as PageKey, icon: Building2 },
          { label: 'Community', page: 'community' as PageKey, icon: Compass },
          { label: 'Seniors', page: 'seniors' as PageKey, icon: Users },
          { label: 'Messages', page: 'messages' as PageKey, icon: MessageSquare },
        ].map((item) => {
          const Icon = item.icon;
          const active = route.page === item.page;
          return (
            <button
              key={item.page}
              type="button"
              onClick={() => navigate(item.page)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium cursor-pointer ${
                active
                  ? 'text-[#2563EB] dark:text-[#60A5FA]'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
