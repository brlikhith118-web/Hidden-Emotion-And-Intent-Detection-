import React, { useState } from 'react';
import { 
  FileText, 
  Clock, 
  PieChart, 
  User, 
  Moon, 
  Sun, 
  CheckCircle2, 
  LogOut, 
  LogIn, 
  ChevronDown 
} from 'lucide-react';
import { User as UserType } from '../../services/authService';

export type ActiveView = 'workspace' | 'history' | 'analytics' | 'admin';

interface NavbarProps {
  activeView: ActiveView;
  onSelectView: (view: ActiveView) => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  currentUser: UserType | null;
  onOpenAuth: (mode: 'login' | 'signup') => void;
  onLogout: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeView,
  onSelectView,
  darkMode,
  onToggleDarkMode,
  currentUser,
  onOpenAuth,
  onLogout
}) => {
  const [showUserMenu, setShowUserMenu] = useState<boolean>(false);

  const getRoleBadgeColor = (role?: string) => {
    switch (role) {
      case 'admin':
        return 'bg-purple-600 text-white';
      case 'analyst':
        return 'bg-emerald-600 text-white';
      default:
        return 'bg-blue-600 text-white';
    }
  };

  return (
    <header className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 sticky top-0 z-40 px-6 py-3 shadow-2xs transition-colors duration-200">
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
        {/* Left: Brand Logo & Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-5">
          {/* Brand Logo */}
          <div 
            className="flex items-center gap-2.5 cursor-pointer select-none" 
            onClick={() => onSelectView('workspace')}
          >
            <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-purple-600 via-fuchsia-500 to-indigo-600 flex items-center justify-center text-white shadow-xs">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" className="w-5 h-5">
                <path d="M12 21a9 9 0 0 1-9-9c0-3 2-6 5-7 1.5 1 2.5 3 4 3s2.5-2 4-3c3 1 5 4 5 7a9 9 0 0 1-9 9z" />
                <path d="M12 8v8" />
              </svg>
            </div>
            <span className="text-xl font-extrabold tracking-tight bg-gradient-to-r from-purple-600 to-fuchsia-600 bg-clip-text text-transparent">
              SENTIMENTAI
            </span>
          </div>

          {/* Navigation Pill Buttons */}
          <nav className="flex items-center gap-2">
            <button
              onClick={() => onSelectView('workspace')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors ${
                activeView === 'workspace'
                  ? 'bg-fuchsia-600 text-white shadow-sm'
                  : 'bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Workspace</span>
            </button>

            <button
              onClick={() => onSelectView('history')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors ${
                activeView === 'history'
                  ? 'bg-fuchsia-600 text-white shadow-sm'
                  : 'bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>Analysis History</span>
            </button>

            <button
              onClick={() => onSelectView('analytics')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors ${
                activeView === 'analytics'
                  ? 'bg-fuchsia-600 text-white shadow-sm'
                  : 'bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700'
              }`}
            >
              <PieChart className="w-3.5 h-3.5" />
              <span>Visual Analytics</span>
            </button>

            <button
              onClick={() => onSelectView('admin')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors ${
                activeView === 'admin'
                  ? 'bg-fuchsia-600 text-white shadow-sm'
                  : 'bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700'
              }`}
            >
              <User className="w-3.5 h-3.5" />
              <span>Admin Portal</span>
            </button>
          </nav>
        </div>

        {/* Right Status Controls */}
        <div className="flex items-center gap-3">
          {/* Functional Dark Mode Toggle */}
          <button
            onClick={onToggleDarkMode}
            className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium flex items-center gap-1.5 transition-colors shadow-2xs select-none"
          >
            {darkMode ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5 text-blue-600" />}
            <span>{darkMode ? 'Light Mode' : 'Dark Mode'}</span>
          </button>

          {/* System Operational Pill */}
          <div className="bg-emerald-100/90 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/80 text-emerald-800 dark:text-emerald-300 rounded-full px-3 py-1 text-xs font-semibold flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>System Operational</span>
          </div>

          {/* Authentication User Pill / Profile Dropdown */}
          {currentUser ? (
            <div className="relative">
              <button
                onClick={() => setShowUserMenu(!showUserMenu)}
                className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-xl px-3 py-1 text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-2 shadow-2xs transition-colors"
              >
                <div className="w-5 h-5 rounded-full bg-slate-200 dark:bg-slate-700 flex items-center justify-center text-[10px] font-bold text-slate-700 dark:text-slate-200">
                  {currentUser.avatarInitials}
                </div>
                <span>{currentUser.username}</span>
                <span className={`text-[10px] font-bold px-1.5 py-0.2 rounded uppercase ${getRoleBadgeColor(currentUser.role)}`}>
                  {currentUser.role}
                </span>
                <ChevronDown className="w-3 h-3 text-slate-400" />
              </button>

              {/* Dropdown Menu */}
              {showUserMenu && (
                <>
                  <div 
                    className="fixed inset-0 z-30" 
                    onClick={() => setShowUserMenu(false)} 
                  />
                  <div className="absolute right-0 mt-2 w-56 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl p-3 z-40 animate-in fade-in zoom-in-95 duration-100">
                    <div className="pb-2.5 border-b border-slate-100 dark:border-slate-700/80">
                      <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {currentUser.name}
                      </div>
                      <div className="text-[11px] text-slate-400 truncate font-mono">
                        {currentUser.email}
                      </div>
                    </div>

                    <div className="pt-2 space-y-1">
                      <button
                        onClick={() => {
                          setShowUserMenu(false);
                          onOpenAuth('login');
                        }}
                        className="w-full flex items-center gap-2 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors text-left"
                      >
                        <User className="w-3.5 h-3.5 text-slate-400" />
                        <span>Switch Account</span>
                      </button>

                      <button
                        onClick={() => {
                          setShowUserMenu(false);
                          onLogout();
                        }}
                        className="w-full flex items-center gap-2 px-2.5 py-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-colors text-left"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>Sign Out</span>
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <button
                onClick={() => onOpenAuth('login')}
                className="px-3 py-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors shadow-2xs flex items-center gap-1.5"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign In</span>
              </button>
              <button
                onClick={() => onOpenAuth('signup')}
                className="px-3 py-1 rounded-xl bg-fuchsia-600 hover:bg-fuchsia-700 text-xs font-semibold text-white transition-colors shadow-xs"
              >
                Sign Up
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
