import { QueryClient } from '@tanstack/react-query';

// Errors that retrying cannot fix: not logged in, not allowed, not there.
const NO_RETRY = new Set([401, 403, 404]);

// The one query cache of the app. It is a module (not created inside a component) so code outside React,
// such as the auth store, the token refresh and the socket handlers, can clear or update it.
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60 * 1000,        // fresh for a minute: no refetch when you come back to a page
      gcTime: 10 * 60 * 1000,      // kept for 10 minutes after the last page using it closed
      retry: (failureCount, error) => failureCount < 1 && !NO_RETRY.has(error?.response?.status),
      refetchOnWindowFocus: true,
    },
    mutations: { retry: 0 },
  },
});

// Forget everything. Called whenever the account changes (login, register, logout, a failed token refresh),
// so one account can never see another account's cached data.
export const clearQueryCache = () => queryClient.clear();
