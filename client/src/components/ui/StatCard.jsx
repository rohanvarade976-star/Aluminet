import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';

// Structured KPI stat card with clear label, prominent figure, optional context subtitle, and optional link.
export default function StatCard({ label, title, value, subtitle, icon: Icon, color = 'primary', to }) {
  const displayLabel = label || title;
  const colorMap = {
    primary: {
      bg: 'bg-primary-50 dark:bg-primary-500/15',
      text: 'text-primary-600 dark:text-primary-400',
      ring: 'ring-primary-100 dark:ring-primary-500/25',
      glow: 'from-primary-500/10 via-transparent to-transparent',
    },
    ai: {
      bg: 'bg-ai-50 dark:bg-ai-500/15',
      text: 'text-ai-600 dark:text-ai-400',
      ring: 'ring-ai-100 dark:ring-ai-500/25',
      glow: 'from-ai-500/10 via-transparent to-transparent',
    },
    cyan: {
      bg: 'bg-cyan-50 dark:bg-cyan-500/15',
      text: 'text-cyan-600 dark:text-cyan-400',
      ring: 'ring-cyan-100 dark:ring-cyan-500/25',
      glow: 'from-cyan-500/10 via-transparent to-transparent',
    },
    amber: {
      bg: 'bg-amber-50 dark:bg-amber-500/15',
      text: 'text-amber-600 dark:text-amber-400',
      ring: 'ring-amber-100 dark:ring-amber-500/25',
      glow: 'from-amber-500/10 via-transparent to-transparent',
    },
    green: {
      bg: 'bg-emerald-50 dark:bg-emerald-500/15',
      text: 'text-emerald-600 dark:text-emerald-400',
      ring: 'ring-emerald-100 dark:ring-emerald-500/25',
      glow: 'from-emerald-500/10 via-transparent to-transparent',
    },
    red: {
      bg: 'bg-rose-50 dark:bg-rose-500/15',
      text: 'text-rose-600 dark:text-rose-400',
      ring: 'ring-rose-100 dark:ring-rose-500/25',
      glow: 'from-rose-500/10 via-transparent to-transparent',
    },
  };
  const theme = colorMap[color] || colorMap.primary;

  const content = (
    <div className={`card p-5 flex flex-col justify-between h-full group ${to ? 'hover:border-primary-200/90 dark:hover:border-primary-500/35 hover:shadow-md hover:-translate-y-0.5 cursor-pointer' : 'hover:border-slate-300/80 dark:hover:border-slate-700'}`}>
      {/* Subtle corner radial tint */}
      <div className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${theme.glow} opacity-80`} />

      <div className="relative z-10 flex items-start justify-between gap-3">
        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 tracking-wide truncate" title={displayLabel}>
          {displayLabel}
        </span>
        <div className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 ring-1 ${theme.bg} ${theme.text} ${theme.ring}`}>
          <Icon className="w-4 h-4" />
        </div>
      </div>

      <div className="relative z-10 mt-3 flex items-end justify-between gap-2">
        <div className="min-w-0">
          <p className="text-3xl font-extrabold leading-none text-slate-900 dark:text-white tracking-tight tabular-nums">
            {value}
          </p>
          {subtitle && (
            <p className="text-[11px] font-medium text-slate-400 dark:text-slate-500 mt-1.5 truncate">
              {subtitle}
            </p>
          )}
        </div>
        {to && (
          <ArrowUpRight className="w-4 h-4 text-slate-300 dark:text-slate-600 group-hover:text-primary-600 dark:group-hover:text-primary-400 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all flex-shrink-0" />
        )}
      </div>
    </div>
  );

  return to ? <Link to={to} className="block h-full">{content}</Link> : content;
}
