import { useEffect, useState } from 'react';
import PageSkeleton from '../ui/PageSkeleton';

// Suspense fallback for a page chunk that is still downloading: a thin progress bar and a page-shaped skeleton.
// It shows nothing for the first 200ms, so a fast load never flashes.
export default function RouteFallback({ delay = 200 }) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setVisible(true), delay);
    return () => clearTimeout(t);
  }, [delay]);
  if (!visible) return null;
  return (
    <>
      <div className="fixed top-0 left-0 right-0 h-0.5 z-[60] overflow-hidden bg-primary-100 dark:bg-primary-950" role="progressbar" aria-label="Loading page">
        <div className="h-full w-1/3 bg-primary-600 animate-route-progress" />
      </div>
      <PageSkeleton />
    </>
  );
}
