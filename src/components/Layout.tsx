import React from 'react';
import {
  Bell,
  BookOpen,
  Home,
  Moon,
  PlusCircle,
  Search,
  Shield,
  Sun,
  User,
  FileText,
  ShieldCheck,
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';

export type NavPath = string;

interface LayoutProps {
  currentPath: string;
  onNavigate: (path: string) => void;
  children: React.ReactNode;
}

export function Layout({ currentPath, onNavigate, children }: LayoutProps) {
  const { theme, toggleTheme } = useTheme();
  const { user, unreadCount } = useAuth();

  const isActive = (target: string) => {
    if (target === '/') return currentPath === '/';
    return currentPath === target || currentPath.startsWith(`${target}/`);
  };

  const navLinks = [
    { label: 'Home', path: '/' },
    { label: 'Browse', path: '/browse' },
    { label: 'Rules', path: '/rules' },
    { label: 'My Posts', path: '/my-posts' },
    ...(user?.role === 'admin' ? [{ label: 'Admin Dashboard', path: '/admin' }] : []),
  ];

  const handleLinkClick = (e: React.MouseEvent, path: string) => {
    e.preventDefault();
    onNavigate(path);
  };

  const mobileTabs = [
    { label: 'Home', path: '/', icon: Home },
    { label: 'Browse', path: '/browse', icon: Search },
    { label: 'Report', path: '/report', icon: PlusCircle },
    { label: 'Rules', path: '/rules', icon: BookOpen },
    {
      label: 'Alerts',
      path: '/notifications',
      icon: Bell,
      badge: unreadCount > 0 ? unreadCount : 0,
    },
    user?.role === 'admin'
      ? { label: 'Admin', path: '/admin', icon: Shield }
      : { label: user ? 'Profile' : 'Sign in', path: user ? '/profile' : '/login', icon: User },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 dark:bg-[#0b1120] dark:text-slate-100 transition-colors">
      {/* Desktop & Mobile Top Navigation */}
      <header className="sticky top-0 z-30 h-14 md:h-16 bg-[#102747] text-white shadow-sm">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 lg:gap-8">
          <a
            href="/"
            onClick={(e) => handleLinkClick(e, '/')}
            className="flex items-center gap-2.5 font-display text-[15px] sm:text-[17px] font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-md bg-white text-[#102747]">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </span>
            <span>Campus Lost and Found</span>
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-4 lg:gap-6 text-sm font-medium"
          >
            {navLinks.map((link) => (
              <a
                key={link.path}
                href={link.path}
                onClick={(e) => handleLinkClick(e, link.path)}
                className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                  isActive(link.path)
                    ? 'text-white border-white'
                    : 'text-blue-100 border-transparent hover:text-white'
                }`}
              >
                {link.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
              className="w-10 h-10 flex items-center justify-center rounded-lg text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
            >
              {theme === 'dark' ? <Sun className="w-[18px] h-[18px]" /> : <Moon className="w-[18px] h-[18px]" />}
            </button>

            {user && (
              <a
                href="/notifications"
                onClick={(e) => handleLinkClick(e, '/notifications')}
                aria-label="Notifications"
                className="hidden md:flex relative w-10 h-10 items-center justify-center rounded-lg text-white hover:bg-white/10 transition-colors shrink-0"
              >
                <Bell className="w-[18px] h-[18px]" />
                {unreadCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 min-w-[16px] h-4 px-1 flex items-center justify-center rounded-full bg-blue-600 text-white text-[10px] font-semibold leading-none tabular-nums">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </a>
            )}

            {user ? (
              <a
                href="/profile"
                onClick={(e) => handleLinkClick(e, '/profile')}
                className="hidden md:inline-flex items-center h-10 px-3 text-sm font-medium text-white hover:bg-white/10 rounded-lg transition-colors whitespace-nowrap shrink-0 max-w-[150px]"
              >
                <span className="truncate">{user.name.split(' ')[0]}</span>
              </a>
            ) : (
              <a
                href="/login"
                onClick={(e) => handleLinkClick(e, '/login')}
                className="hidden md:inline-flex items-center h-10 px-3 text-sm font-medium text-white hover:bg-white/10 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Sign in
              </a>
            )}

            <button
              type="button"
              onClick={() => onNavigate('/report')}
              className="hidden md:inline-flex items-center h-10 px-4 text-sm font-semibold text-[#102747] bg-white hover:bg-blue-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Report Item
            </button>

            <button
              type="button"
              onClick={() => onNavigate('/my-posts')}
              aria-label="My Posts"
              className="md:hidden w-10 h-10 flex items-center justify-center rounded-lg text-white hover:bg-white/10 cursor-pointer shrink-0"
            >
              <FileText className="w-[18px] h-[18px]" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-10 pb-24 md:pb-12">
        {children}
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 md:pb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-sm text-slate-600 dark:text-slate-300">
          <div className="space-y-1">
            <p className="font-display font-semibold text-slate-900 dark:text-white">
              Campus Lost and Found
            </p>
            <p>Help Desk: Main Block, Ground Floor</p>
            <p>Security Office: Main Gate</p>
          </div>
          <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <a href="/browse" onClick={(e) => handleLinkClick(e, '/browse')} className="hover:text-[#102747] dark:hover:text-white transition-colors">Browse</a>
            <a href="/report" onClick={(e) => handleLinkClick(e, '/report')} className="hover:text-[#102747] dark:hover:text-white transition-colors">Report an item</a>
            <a href="/rules" onClick={(e) => handleLinkClick(e, '/rules')} className="hover:text-[#102747] dark:hover:text-white transition-colors">Rules</a>
            <a href="/profile" onClick={(e) => handleLinkClick(e, '/profile')} className="hover:text-[#102747] dark:hover:text-white transition-colors">Account</a>
          </nav>
          <p className="text-xs">&copy; {new Date().getFullYear()} Campus Lost and Found</p>
        </div>
      </footer>

      {/* Mobile Fixed Bottom Navigation Bar (thumb-friendly, compact) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 pb-safe"
      >
        <div className="grid grid-cols-6 h-16">
          {mobileTabs.map((tab) => {
            const Icon = tab.icon;
            const active = isActive(tab.path);
            return (
              <button
                key={tab.label}
                type="button"
                onClick={() => onNavigate(tab.path)}
                className={`relative flex flex-col items-center justify-center min-h-[44px] text-[11px] font-medium transition-colors cursor-pointer ${
                  active
                    ? 'text-blue-600 dark:text-blue-400'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <span className="relative">
                  <Icon className="w-5 h-5" strokeWidth={active ? 2.25 : 1.75} />
                  {tab.badge && tab.badge > 0 ? (
                    <span className="absolute -top-1 -right-2 min-w-[15px] h-[15px] px-1 flex items-center justify-center rounded-full bg-blue-600 text-white text-[9px] font-semibold tabular-nums">
                      {tab.badge > 9 ? '9+' : tab.badge}
                    </span>
                  ) : null}
                </span>
                <span className="mt-1 leading-none whitespace-nowrap">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
