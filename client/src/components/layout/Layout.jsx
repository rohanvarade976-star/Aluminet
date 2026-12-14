import { Suspense, useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { X } from 'lucide-react';
import AnimatedPage from '../ui/AnimatedPage';
import Sidebar from './Sidebar';
import Header from './Header';
import MobileBottomNav from './MobileBottomNav';
import RouteFallback from './RouteFallback';
import ErrorBoundary from './ErrorBoundary';
import { preloadNavForRole } from '../../app/routePreload';
import useSocketCache from '../../app/useSocketCache';
import useAuthStore from '../../features/auth/store';
import { isBotVisible } from '../../features/ai/botVisibility';

// The app shell: sidebar (slide-in drawer + bottom nav on phones), header, and the page being shown.
export default function Layout() {
  const location = useLocation();
  const { user } = useAuthStore();
  const isChat = location.pathname.startsWith('/chat');
  const botShown = isBotVisible(user, location.pathname);
  // On mobile: reserve space for bottom nav (+ floating bot when shown). On desktop: only for bot when shown.
  const bottomPadding = isChat
    ? 'pb-16 lg:pb-0'
    : botShown
      ? 'pb-36 lg:pb-24'
      : 'pb-20 lg:pb-6';
  const [mobileOpen, setMobileOpen] = useState(false);
  useSocketCache();

  // Auto-close the mobile drawer whenever the route changes
  useEffect(() => { setMobileOpen(false); }, [location.pathname]);

  // Once the first page is up, fetch the rest of this role's menu while the browser is idle
  useEffect(() => (user?.role ? preloadNavForRole(user.role) : undefined), [user?.role]);

  // Keep ChatPage mounted when switching between conversations (/chat/:room) so it never blinks
  const pageKey = isChat ? '/chat' : location.pathname;

  return (
    <div className="flex h-[100dvh] bg-[#F8FAFC] dark:bg-slate-950 text-slate-900 dark:text-white overflow-hidden relative">
      {/* Desktop sidebar */}
      <div className="hidden lg:flex">
        <Sidebar />
      </div>

      {/* Mobile slide-in drawer (right side, matching the More tab) */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex justify-end">
          <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm animate-fade-in" onClick={() => setMobileOpen(false)} />
          <div className="relative w-72 max-w-[84vw] h-full rounded-l-3xl overflow-hidden shadow-2xl border-l border-slate-800/80 animate-slide-in-right">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close menu"
              className="absolute top-3.5 right-3.5 z-30 w-8 h-8 rounded-xl bg-white/5 hover:bg-white/15 border border-white/10 flex items-center justify-center text-slate-300 hover:text-white transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
            <Sidebar onNavigate={() => setMobileOpen(false)} />
          </div>
        </div>
      )}

      {/* Main Container */}
      <div className="flex-1 flex flex-col overflow-hidden relative z-10 min-w-0">
        <Header onOpenMenu={() => setMobileOpen(true)} />

        <main className="flex-1 flex flex-col relative z-10 overflow-hidden min-h-0 bg-[#F8FAFC] dark:bg-slate-950">
          <AnimatedPage key={pageKey} className={bottomPadding}>
            <ErrorBoundary inline key={pageKey}>
              <Suspense fallback={<RouteFallback />}>
                <Outlet />
              </Suspense>
            </ErrorBoundary>
          </AnimatedPage>
        </main>

        {/* Mobile Bottom Navigation */}
        <MobileBottomNav onOpenMenu={() => setMobileOpen(true)} />
      </div>
    </div>
  );
}
