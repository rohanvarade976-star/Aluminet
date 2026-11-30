import { NavLink, useNavigate } from 'react-router-dom';
import { GraduationCap, Users, LogOut, CheckCircle, ChevronRight } from 'lucide-react';
import toast from 'react-hot-toast';
import useAuthStore from '../../features/auth/store';
import useSocketStore from '../../features/chat/socketStore';
import { navGroups } from '../../constants/navItems';
import { ROLES } from '../../constants/roles';
import AvatarImage from '../ui/AvatarImage';

// Real-time connection status shown under the logo
const CONNECTION = {
  live:         { label: 'Live',          dot: 'bg-emerald-400 animate-pulse' },
  connecting:   { label: 'Connecting…',   dot: 'bg-amber-400 animate-pulse' },
  reconnecting: { label: 'Reconnecting…', dot: 'bg-amber-400 animate-pulse' },
  offline:      { label: 'Offline',       dot: 'bg-slate-600' },
};

function NavItem({ to, icon: Icon, label }) {
  return (
    <NavLink
      to={to} end={to === '/dashboard'}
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

function NavGroup({ label, items }) {
  return (
    <div className="mb-4">
      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-3.5 mb-1.5">{label}</p>
      <div className="space-y-1">
        {items.map(item => <NavItem key={item.to} {...item} />)}
      </div>
    </div>
  );
}

export default function Sidebar() {
  const { user, logout } = useAuthStore();
  const { status } = useSocketStore();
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
    <aside className="w-64 flex flex-col flex-shrink-0 h-full bg-[#0B132B] text-slate-100 border-r border-slate-800/60 relative z-20">

      {/* Logo */}
      <div className="px-5 py-5 border-b border-slate-800/80">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 bg-blue-600 shadow-sm text-white">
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

      {/* Verification banner */}
      {verifStatus === 'none' && user?.role !== 'admin' && (
        <NavLink to="/verify"
          className="mx-3 mt-3 p-3 rounded-xl border border-amber-500/30 bg-amber-500/10 hover:bg-amber-500/15 transition-all flex items-center gap-2.5 group">
          <div className="w-7 h-7 rounded-lg bg-amber-500/20 flex items-center justify-center flex-shrink-0">
            <span className="text-amber-400 text-xs font-bold">!</span>
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold text-amber-300">Verify Account</p>
            <p className="text-[10px] text-amber-400/70 truncate">Unlock full network</p>
          </div>
          <ChevronRight className="w-3.5 h-3.5 text-amber-400/60 group-hover:translate-x-0.5 transition-transform" />
        </NavLink>
      )}
      {verifStatus === 'approved' && (
        <div className="mx-3 mt-3 p-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 flex items-center gap-2">
          <CheckCircle className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" />
          <p className="text-[11px] font-bold text-emerald-300">Verified Account</p>
        </div>
      )}

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto px-3.5 pt-5 pb-2 scrollbar-hidden">
        {groups.map(g => <NavGroup key={g.label} {...g} />)}
      </nav>

      {/* Grow your network CTA Card (as in reference UI) */}
      <div className="p-3.5 border-t border-slate-800/80">
        {user?.role === ROLES.STUDENT && (
          <div className="rounded-2xl bg-gradient-to-br from-blue-950/60 to-slate-900 border border-blue-500/20 p-3.5 text-center mb-3">
            <div className="w-9 h-9 mx-auto mb-2 rounded-xl bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-blue-400">
              <GraduationCap className="w-4 h-4" />
            </div>
            <p className="text-xs font-bold text-white mb-0.5">Grow your network</p>
            <p className="text-[10px] text-slate-400 mb-2.5">with AlumiNet</p>
            <NavLink
              to="/mentors"
              className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold shadow-sm transition-all"
            >
              <Users className="w-3.5 h-3.5" /> Find Alumni
            </NavLink>
          </div>
        )}

        {/* User Card */}
        <div className="flex items-center gap-2.5 p-2 rounded-xl bg-white/5 border border-white/10 mb-2">
          <div className="w-8 h-8 rounded-full bg-blue-600 text-white flex items-center justify-center overflow-hidden flex-shrink-0 font-bold text-xs">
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
