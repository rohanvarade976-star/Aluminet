import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard, Users, Briefcase, MessageCircle, Menu,
  BookOpen, Shield, Calendar,
} from 'lucide-react';
import useAuthStore from '../../features/auth/store';

const ROLE_TABS = {
  student: [
    { to: '/dashboard', icon: LayoutDashboard, label: 'Home', end: true },
    { to: '/mentors',   icon: Users,           label: 'Alumni' },
    { to: '/jobs',      icon: Briefcase,       label: 'Jobs' },
    { to: '/chat',      icon: MessageCircle,   label: 'Chat' },
  ],
  alumni: [
    { to: '/dashboard', icon: LayoutDashboard, label: 'Home', end: true },
    { to: '/sessions',  icon: BookOpen,        label: 'Sessions' },
    { to: '/jobs',      icon: Briefcase,       label: 'Jobs' },
    { to: '/chat',      icon: MessageCircle,   label: 'Chat' },
  ],
  admin: [
    { to: '/dashboard',    icon: LayoutDashboard, label: 'Home', end: true },
    { to: '/admin/users',  icon: Users,           label: 'Users' },
    { to: '/admin/verify', icon: Shield,          label: 'Verify' },
    { to: '/events',       icon: Calendar,        label: 'Events' },
  ],
};

// Thumb-friendly bottom navigation bar for mobile & tablet screens (< lg)
export default function MobileBottomNav({ onOpenMenu }) {
  const { user } = useAuthStore();
  const tabs = ROLE_TABS[user?.role] || ROLE_TABS.student;

  return (
    <nav
      aria-label="Mobile navigation"
      className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-lg border-t border-slate-200/80 dark:border-slate-800 px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-[0_-4px_20px_-6px_rgba(15,23,42,0.08)]"
    >
      <div className="grid grid-cols-5 gap-1 max-w-md mx-auto">
        {tabs.map(({ to, icon: Icon, label, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl text-[11px] font-semibold transition-colors ${
                isActive
                  ? 'text-primary-600 dark:text-primary-400 bg-primary-50/80 dark:bg-primary-500/15'
                  : 'text-slate-500 dark:text-slate-400 active:bg-slate-100 dark:active:bg-slate-800'
              }`
            }
          >
            <Icon className="w-5 h-5" />
            <span className="leading-none">{label}</span>
          </NavLink>
        ))}

        <button
          type="button"
          onClick={onOpenMenu}
          className="flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl text-[11px] font-semibold text-slate-500 dark:text-slate-400 active:bg-slate-100 dark:active:bg-slate-800 transition-colors"
        >
          <Menu className="w-5 h-5" />
          <span className="leading-none">More</span>
        </button>
      </div>
    </nav>
  );
}
