import { NavLink } from 'react-router-dom';
import { GraduationCap, ChevronDown, Menu, Moon, Sun } from 'lucide-react';
import useAuthStore from '../../features/auth/store';
import useThemeStore from '../../store/themeStore';
import NotificationBell from './NotificationBell';
import GlobalSearch from './GlobalSearch';
import AvatarImage from '../ui/AvatarImage';

// Top bar: a compact one for phones (menu button) and the full one for desktop (search, bell, profile)
export default function Header({ onOpenMenu }) {
  const { user } = useAuthStore();
  const { theme, toggleTheme } = useThemeStore();

  return (
    <>
      {/* Mobile topbar */}
      <div className="lg:hidden flex items-center justify-between gap-3 px-4 py-3 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 shadow-sm relative z-20">
        <button onClick={onOpenMenu} className="btn-icon text-slate-900 dark:text-white">
          <Menu className="w-5 h-5" />
        </button>
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg flex items-center justify-center bg-primary-600 text-white">
            <GraduationCap className="w-4 h-4" />
          </div>
          <span className="font-bold text-slate-900 dark:text-white tracking-tight">AlumiNet</span>
        </div>
        <div className="flex items-center gap-2">
          <NotificationBell />
          <button type="button" onClick={toggleTheme} className="btn-icon text-slate-700 dark:text-slate-200">
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Desktop Header / Topbar (Matching the Reference UI) */}
      <div className="hidden lg:flex items-center justify-between gap-4 px-8 py-3.5 border-b border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 flex-shrink-0 shadow-sm">
        {/* Global search (all roles): people, jobs, events and discussions. Ctrl/Cmd+K focuses it. */}
        <GlobalSearch />

        {/* Right Header Items: Notifications & User profile pill */}
        <div className="flex items-center gap-3 ml-auto">
          <NotificationBell />
          <button
            type="button"
            onClick={toggleTheme}
            className="btn-icon text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
            title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          {/* User Profile Pill */}
          <NavLink
            to={`/profile/${user?._id}`}
            className="flex items-center gap-2.5 pl-2 pr-3 py-1.5 rounded-full hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200/80 dark:border-slate-700 transition-all group"
          >
            <div className="w-7 h-7 rounded-full bg-[#0B132B] text-white flex items-center justify-center font-bold text-xs ring-1 ring-slate-300 dark:ring-slate-700 overflow-hidden">
              <AvatarImage src={user?.avatar} name={user?.name || 'AL'} letters={2} />
            </div>
            <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 group-hover:text-primary-600 transition-colors">
              {user?.name || 'User'}
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-600 transition-colors" />
          </NavLink>
        </div>
      </div>
    </>
  );
}
