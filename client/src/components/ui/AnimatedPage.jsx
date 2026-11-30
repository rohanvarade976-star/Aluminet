// A quick fade-in for the page being shown (150ms, no exit animation, so a new page never waits for the old one).
// The animation is switched off for people who prefer reduced motion (see .page-fade in styles/index.css).
export default function AnimatedPage({ children, className = '' }) {
  return (
    <div className={`page-fade flex-1 min-h-0 w-full overflow-y-auto overflow-x-hidden scrollbar-hidden block ${className}`}>
      {children}
    </div>
  );
}
