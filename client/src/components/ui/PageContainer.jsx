// The one wrapper every page uses, so every page has the same width, padding and left edge.
// A page that reads better as a narrower column (the forum, a thread) puts a max-w-* div INSIDE this one:
// the column then starts at the same left edge as every other page.
export default function PageContainer({ children, className = '', ...props }) {
  return (
    <div className={`w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 ${className}`} {...props}>
      {children}
    </div>
  );
}
