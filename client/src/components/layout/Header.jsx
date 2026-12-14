import { useState, useRef, useEffect } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { GraduationCap, ChevronDown, Moon, Sun, Search, X, User, Settings, LogOut } from 'lucide-react';
import useAuthStore from '../../features/auth/store';
import useThemeStore from '../../store/themeStore';
import NotificationBell from './NotificationBell';
import GlobalSearch from './GlobalSearch';
import AvatarImage from '../ui/AvatarImage';

// Top bar: clean mobile header (logo, search, bell, profile) and full desktop bar
export default function Header() {
  const { user, logout } = useAuthStore();
  const { theme, toggleTheme } = useThemeStore();
  const navigate = useNavigate();
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onDocClick = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false);
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen]);

  const handleLogout = async () => {
    setMenuOpen(false);
    await logout();
    navigate('/login');
  };

  return (
    <>
      {/* Mobile topbar */}
      <div className="lg:hidden bg-white dark:bg-slate-900 border-b border-slate-200/80 dark:border-slate-800 shadow-sm relative z-20 flex-shrink-0">
        <div className="flex items-center justify-between gap-2 px-4 py-2.5">
          <NavLink to="/dashboard" className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg flex items-center justify-center bg-primary-600 text-white flex-shrink-0 shadow-sm">
              <GraduationCap className="w-4 h-4" />
            </div>
            <span className="font-bold text-slate-900 dark:text-white tracking-tight truncate">AlumiNet</span>
          </NavLink>

          <div className="flex items-center gap-1.5 flex-shrink-0">
            <button
              type="button"
              onClick={() => setMobileSearchOpen(v => !v)}
              aria-label={mobileSearchOpen ? 'Close search' : 'Search'}
              className={`btn-icon ${mobileSearchOpen ? 'bg-primary-50 text-primary-600 dark:bg-primary-500/15 dark:text-primary-400' : 'text-slate-600 dark:text-slate-300'}`}
            >
              {mobileSearchOpen ? <X className="w-4 h-4" /> : <Search className="w-4 h-4" />}
            </button>
            <NotificationBell />
            <NavLink
              to={`/profile/${user?._id}`}
              aria-label="My profile"
              className="ml-0.5 w-8 h-8 rounded-full bg-[#0B132B] text-white flex items-center justify-center font-bold text-xs ring-2 ring-slate-200 dark:ring-slate-700 overflow-hidden flex-shrink-0"
            >
              <AvatarImage src={user?.avatar} name={user?.name || 'AL'} letters={2} />
            </NavLink>
          </div>
        </div>

        {/* Expandable Mobile Global Search */}
        {mobileSearchOpen && (
          <div className="px-3 pb-3 pt-1 border-t border-slate-100 dark:border-slate-800 animate-fade-in">
            <GlobalSearch />
          </div>
        )}
      </div>

      {/* Desktop Header / Topbar */}
      <div className="hidden lg:flex items-center justify-between gap-4 px-8 py-3.5 border-b border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 flex-shrink-0 shadow-sm">
        <GlobalSearch />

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

          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen(v => !v)}
              aria-expanded={menuOpen}
              aria-haspopup="menu"
              className="flex items-center gap-2.5 pl-2 pr-3 py-1.5 rounded-full hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200/80 dark:border-slate-700 transition-all group"
            >
              <div className="w-7 h-7 rounded-full bg-[#0B132B] text-white flex items-center justify-center font-bold text-xs ring-1 ring-slate-300 dark:ring-slate-700 overflow-hidden">
                <AvatarImage src={user?.avatar} name={user?.name || 'AL'} letters={2} />
              </div>
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 group-hover:text-primary-600 transition-colors">
                {user?.name || 'User'}
              </span>
              <ChevronDown className={`w-3.5 h-3.5 text-slate-400 group-hover:text-slate-600 transition-transform ${menuOpen ? 'rotate-180' : ''}`} />
            </button>

            {menuOpen && (
              <div
                role="menu"
                className="absolute right-0 mt-2 w-52 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-xl py-1.5 z-50 animate-scale-in"
              >
                <div className="px-3.5 py-2 border-b border-slate-100 dark:border-slate-800">
                  <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{user?.name}</p>
                  <p className="text-[11px] text-slate-400 capitalize">{user?.role}</p>
                </div>
                <NavLink
                  to={`/profile/${user?._id}`}
                  onClick={() => setMenuOpen(false)}
                  role="menuitem"
                  className="flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                >
                  <User className="w-3.5 h-3.5 text-slate-400" /> My Profile
                </NavLink>
                <NavLink
                  to="/profile/edit"
                  onClick={() => setMenuOpen(false)}
                  role="menuitem"
                  className="flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                >
                  <Settings className="w-3.5 h-3.5 text-slate-400" /> Edit Profile
                </NavLink>
                <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                <button
                  type="button"
                  onClick={handleLogout}
                  role="menuitem"
                  className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" /> Sign Out
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
