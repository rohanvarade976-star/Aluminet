import { NavLink, useNavigate } from 'react-router-dom';
import { GraduationCap, LogOut, CheckCircle, ChevronRight, Moon, Sun } from 'lucide-react';
import toast from 'react-hot-toast';
import useAuthStore from '../../features/auth/store';
import useSocketStore from '../../features/chat/socketStore';
import useThemeStore from '../../store/themeStore';
import { navGroups } from '../../constants/navItems';
import AvatarImage from '../ui/AvatarImage';
import { preloadRoute } from '../../app/routePreload';
import { prefetchRouteData } from '../../app/routePrefetch';

// Real-time connection status shown under the logo
const CONNECTION = {
  live:         { label: 'Live',          dot: 'bg-emerald-400 animate-pulse' },
  connecting:   { label: 'Connecting…',   dot: 'bg-amber-400 animate-pulse' },
  reconnecting: { label: 'Reconnecting…', dot: 'bg-amber-400 animate-pulse' },
  offline:      { label: 'Offline',       dot: 'bg-slate-600' },
};

function NavItem({ to, icon: Icon, label, onNavigate }) {
  const role = useAuthStore(s => s.user?.role);
  const userId = useAuthStore(s => s.user?._id);
  // before the click: start downloading the page's code, and fetch its main data into the cache
  const warm = () => { preloadRoute(to, role); prefetchRouteData(to, role, userId); };
  return (
    <NavLink
      to={to} end={to === '/dashboard'}
      onClick={onNavigate}
      onMouseEnter={warm} onFocus={warm}
      className={({ isActive }) =>
        isActive
          ? 'sidebar-link-active group'
          : 'sidebar-link group'
      }
    >
      {({ isActive }) => (
        <>
          <Icon className={`w-4 h-4 flex-shrink-0 transition-colors ${isActive ? 'text-white' : 'text-slate-400 group-hover:text-white'}`} />
          <span className="flex-1 truncate">{label}</span>
        </>
      )}
    </NavLink>
  );
}

function NavGroup({ label, items, onNavigate }) {
  return (
    <div className="mb-3">
      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-3.5 mb-1">{label}</p>
      <div className="space-y-0.5">
        {items.map(item => <NavItem key={item.to} {...item} onNavigate={onNavigate} />)}
      </div>
    </div>
  );
}

export default function Sidebar({ onNavigate }) {
  const { user, logout } = useAuthStore();
  const { status } = useSocketStore();
  const { theme, toggleTheme } = useThemeStore();
  const navigate = useNavigate();
  const connection = CONNECTION[status] || CONNECTION.offline;

  const handleLogout = async () => {
    await logout();
    toast.success('Logged out successfully');
    navigate('/login');
  };

  const verifStatus = user?.verificationStatus || 'none';
  // Already-verified users don't need the "Get Verified" menu item
  const groups = (navGroups[user?.role] || navGroups.student).map(g => ({
    ...g,
    items: g.items.filter(item => !(item.to === '/verify' && verifStatus === 'approved')),
  }));

  return (
    // Only the nav list scrolls: the logo (and the verification badge) stay at the top, the user card at the bottom.
    <aside className="w-full lg:w-64 h-full min-h-0 flex flex-col flex-shrink-0 bg-[#0B132B] text-slate-100 lg:border-r border-slate-800/60 relative z-20">

      {/* Top (fixed): logo and connection status */}
      <div className="flex-shrink-0 px-5 pr-12 lg:pr-5 py-4 border-b border-slate-800/80">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 bg-primary-600 shadow-sm text-white">
            <GraduationCap className="w-5 h-5" />
          </div>
          <div className="flex-1 min-w-0">
            <h1 className="font-bold text-white text-lg leading-none tracking-tight">AlumiNet</h1>
            <div className="flex items-center gap-1.5 mt-1.5">
              <span className={`w-2 h-2 rounded-full ${connection.dot}`} />
              <span className="text-[10px] text-slate-400 font-semibold tracking-wider uppercase">{connection.label}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Top (fixed): verification status, one compact line */}
      {verifStatus === 'none' && user?.role !== 'admin' && (
        <NavLink to="/verify"
          className="flex-shrink-0 mx-3 mt-3 mb-3 px-2.5 py-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 hover:bg-amber-500/15 transition-colors flex items-center gap-2 group">
          <span className="w-4 h-4 rounded-full bg-amber-500/25 text-amber-400 text-[10px] font-bold flex items-center justify-center flex-shrink-0">!</span>
          <span className="flex-1 min-w-0 text-[11px] font-bold text-amber-300 truncate">Verify your account</span>
          <ChevronRight className="w-3 h-3 text-amber-400/60 group-hover:translate-x-0.5 transition-transform flex-shrink-0" />
        </NavLink>
      )}
      {verifStatus === 'approved' && (
        <div className="flex-shrink-0 mx-3 mt-3 mb-3 px-2.5 py-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 flex items-center gap-1.5">
          <CheckCircle className="w-3 h-3 text-emerald-400 flex-shrink-0" />
          <p className="text-[11px] font-bold text-emerald-300">Verified</p>
        </div>
      )}

      {/* Middle: the only part that scrolls */}
      <nav className="sidebar-scroll flex-1 min-h-0 overflow-y-auto px-3 pt-5 pb-4 scrollbar-hidden">
        {groups.map(g => <NavGroup key={g.label} {...g} onNavigate={onNavigate} />)}
      </nav>

      {/* Bottom (mobile More drawer only: theme toggle + signed-in user; desktop uses top-right Header pill) */}
      <div className="lg:hidden flex-shrink-0 p-3 border-t border-slate-800/80 space-y-2">
        <button
          type="button"
          onClick={toggleTheme}
          className="lg:hidden w-full flex items-center justify-between px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-200 transition-colors"
        >
          <span className="inline-flex items-center gap-2">
            {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-primary-400" />}
            {theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
          </span>
          <span className="text-[10px] uppercase tracking-wider text-slate-400">{theme === 'dark' ? 'On' : 'Off'}</span>
        </button>

        <div className="flex items-center gap-2.5 p-2 rounded-xl bg-white/5 border border-white/10">
          <div className="w-8 h-8 rounded-full bg-primary-600 text-white flex items-center justify-center overflow-hidden flex-shrink-0 font-bold text-xs">
            <AvatarImage src={user?.avatar} name={user?.name} letters={1} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold text-white truncate">{user?.name}</p>
            <p className="text-[10px] text-slate-400 capitalize">{user?.role}</p>
          </div>
          <button onClick={handleLogout} title="Logout"
            className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors">
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </aside>
  );
}
