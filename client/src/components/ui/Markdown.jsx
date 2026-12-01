import ReactMarkdown from 'react-markdown';
import { Link } from 'react-router-dom';

// Renders text written by the AI model as safe, compact Markdown, sized for a small chat bubble.
// Safe: react-markdown turns Markdown into React elements and never renders raw HTML (no rehype-raw), unsafe link
// schemes such as javascript: are dropped, and images are not allowed at all.
// Use it for assistant text only. What users type stays plain text.

const isInternal = (href) => typeof href === 'string' && href.startsWith('/') && !href.startsWith('//');

const linkClass = 'font-semibold underline underline-offset-2 text-ai-700 hover:text-ai-800 dark:text-ai-300 dark:hover:text-ai-200';

const components = {
  p: ({ children }) => <p className="my-1.5 first:mt-0 last:mb-0">{children}</p>,
  strong: ({ children }) => <strong className="font-semibold text-slate-900 dark:text-white">{children}</strong>,
  em: ({ children }) => <em className="italic">{children}</em>,
  ul: ({ children }) => <ul className="my-1.5 first:mt-0 last:mb-0 list-disc pl-4 space-y-0.5 marker:text-slate-400 dark:marker:text-slate-500">{children}</ul>,
  ol: ({ children }) => <ol className="my-1.5 first:mt-0 last:mb-0 list-decimal pl-4 space-y-0.5 marker:text-slate-400 dark:marker:text-slate-500">{children}</ol>,
  li: ({ children }) => <li className="pl-0.5 [&>p]:my-0">{children}</li>,
  // if the model still sends headings, show them as bold body text
  h1: ({ children }) => <p className="my-1.5 first:mt-0 font-semibold text-slate-900 dark:text-white">{children}</p>,
  h2: ({ children }) => <p className="my-1.5 first:mt-0 font-semibold text-slate-900 dark:text-white">{children}</p>,
  h3: ({ children }) => <p className="my-1.5 first:mt-0 font-semibold text-slate-900 dark:text-white">{children}</p>,
  h4: ({ children }) => <p className="my-1.5 first:mt-0 font-semibold text-slate-900 dark:text-white">{children}</p>,
  h5: ({ children }) => <p className="my-1.5 first:mt-0 font-semibold text-slate-900 dark:text-white">{children}</p>,
  h6: ({ children }) => <p className="my-1.5 first:mt-0 font-semibold text-slate-900 dark:text-white">{children}</p>,
  hr: () => <hr className="my-2 border-slate-300 dark:border-white/15" />,
  blockquote: ({ children }) => <blockquote className="my-1.5 border-l-2 border-slate-300 dark:border-white/20 pl-2.5 text-slate-600 dark:text-slate-300">{children}</blockquote>,
  code: ({ className, children }) => (
    // a fenced block has a language class or newlines; everything else is inline code
    className || String(children).includes('\n')
      ? <code className="block text-xs font-mono">{children}</code>
      : <code className="px-1 py-0.5 rounded bg-slate-200/80 dark:bg-white/10 text-[0.85em] font-mono">{children}</code>
  ),
  pre: ({ children }) => <pre className="my-1.5 overflow-x-auto rounded-lg bg-slate-200/80 dark:bg-black/30 p-2">{children}</pre>,
  a: ({ href, children }) => (isInternal(href)
    ? <Link to={href} className={linkClass}>{children}</Link>
    : <a href={href} target="_blank" rel="noopener noreferrer" className={linkClass}>{children}</a>),
};

// If the model writes "Interview Prep (/interview-prep)" instead of a Markdown link, turn that into
// [Interview Prep](/interview-prep). A correct link has no space before "(", so it is left alone.
// The name is the 1-3 capitalised words just before the path; a lead-in like "Try" is not part of the name.
const BARE_PATH_LINK = /((?:[A-Z][\w'&-]*)(?: +[A-Z][\w'&-]*){0,2}) \((\/[a-z][a-z0-9/-]*)\)/g;
const LEAD_INS = new Set(['Try', 'Check', 'Visit', 'Use', 'Open', 'See', 'Head', 'Go', 'Explore', 'Browse', 'Start']);
export function linkifyPaths(text) {
  return String(text ?? '').replace(BARE_PATH_LINK, (_, name, path) => {
    const words = name.split(/ +/);
    let lead = '';
    if (words.length > 1 && LEAD_INS.has(words[0])) lead = `${words.shift()} `;
    return `${lead}[${words.join(' ')}](${path})`;
  });
}

export default function Markdown({ children, className = '' }) {
  return (
    <div className={`break-words ${className}`}>
      <ReactMarkdown components={components} disallowedElements={['img']} unwrapDisallowed>
        {linkifyPaths(children)}
      </ReactMarkdown>
    </div>
  );
}
