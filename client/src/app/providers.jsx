import { lazy, Suspense, useEffect } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "react-hot-toast";
import ErrorBoundary from "../components/layout/ErrorBoundary";
import Spinner from "../components/ui/Spinner";
import useAuthStore from "../features/auth/store";
import useSocketStore from "../features/chat/socketStore";
import useThemeStore from "../store/themeStore";
import { queryClient } from "../lib/queryClient";

// The query devtools exist only in development builds (the condition becomes false in production)
const Devtools = import.meta.env.DEV
  ? lazy(() => import("@tanstack/react-query-devtools").then((m) => ({ default: m.ReactQueryDevtools })))
  : null;

// Everything the app needs around the router: error boundary, toast notifications, the theme,
// the login session (restored on load) and the real-time socket that follows it.
export default function Providers({ children }) {
  const { init, user, accessToken, loading } = useAuthStore();
  const { connect, disconnect } = useSocketStore();
  const { theme, initTheme } = useThemeStore();

  useEffect(() => {
    init();
    initTheme();
  }, []);

  useEffect(() => {
    if (user && accessToken) connect(accessToken);
    else disconnect();
  }, [user, accessToken]);

  if (loading) return <Spinner full />;

  return (
    <QueryClientProvider client={queryClient}>
    <ErrorBoundary>
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 3500,
          style: theme === 'dark'
            ? { background: '#1e293b', color: '#f8fafc', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '12px', fontSize: '14px', fontWeight: '500', boxShadow: '0 8px 24px rgba(0,0,0,0.4)' }
            : { background: '#fff', color: '#1e293b', border: '1px solid #e2e8f0', borderRadius: '12px', fontSize: '14px', fontWeight: '500', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' },
          success: { iconTheme: { primary: '#16a34a', secondary: theme === 'dark' ? '#1e293b' : '#fff' } },
          error: { iconTheme: { primary: '#dc2626', secondary: theme === 'dark' ? '#1e293b' : '#fff' } },
        }}
      />
      {children}
      {Devtools && <Suspense fallback={null}><Devtools initialIsOpen={false} /></Suspense>}
    </ErrorBoundary>
    </QueryClientProvider>
  );
}
