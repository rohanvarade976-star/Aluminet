import { Suspense, useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { X } from 'lucide-react';
import AnimatedPage from '../ui/AnimatedPage';
import Sidebar from './Sidebar';
import Header from './Header';
import RouteFallback from './RouteFallback';
import ErrorBoundary from './ErrorBoundary';
import { preloadNavForRole } from '../../app/routePreload';
import useSocketCache from '../../app/useSocketCache';
import useAuthStore from '../../features/auth/store';
import { isBotVisible } from '../../features/ai/botVisibility';

// The app shell: sidebar (a slide-in drawer on phones), header, and the page being shown.
export default function Layout() {
  const location = useLocation();
  const { user } = useAuthStore();
  // leave room under the content for the floating AI bot, so it never covers anything
  const botPadding = isBotVisible(user, location.pathname) ? 'pb-20 sm:pb-24' : '';
  const [mobileOpen, setMobileOpen] = useState(false);
  useSocketCache(); // socket events (new notification, chat message) go straight into the query cache

  // once the first page is up, fetch the rest of this role's menu while the browser is idle
  useEffect(() => (user?.role ? preloadNavForRole(user.role) : undefined), [user?.role]);

  return (
    <div className="flex h-screen bg-[#F8FAFC] dark:bg-slate-950 text-slate-900 dark:text-white overflow-hidden relative">
      {/* Desktop sidebar */}
      <div className="hidden lg:flex">
        <Sidebar />
      </div>

      {/* Mobile overlay */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <div className="relative w-64 animate-slide-in">
            <button onClick={() => setMobileOpen(false)}
              className="absolute top-4 right-3 z-10 btn-icon text-white hover:bg-white/10">
              <X className="w-4 h-4" />
            </button>
            <Sidebar />
          </div>
        </div>
      )}

      {/* Main Container */}
      <div className="flex-1 flex flex-col overflow-hidden relative z-10">
        <Header onOpenMenu={() => setMobileOpen(true)} />

        <main className={`flex-1 flex flex-col relative z-10 overflow-y-auto min-h-0 bg-[#F8FAFC] dark:bg-slate-950 ${botPadding}`}>
          {/* Only the page can suspend: the sidebar and header above stay mounted */}
          <AnimatedPage key={location.pathname}>
            {/* A page that fails to load shows its error here; the key clears it when you go to another page */}
            <ErrorBoundary inline key={location.pathname}>
              <Suspense fallback={<RouteFallback />}>
                <Outlet />
              </Suspense>
            </ErrorBoundary>
          </AnimatedPage>
        </main>
      </div>
    </div>
  );
}
