// Colours: primary (the accent) for most numbers, ai for AI-related numbers; green / amber / red / cyan only
// where the colour means something (success, waiting, danger).
export default function StatCard({ label, title, value, icon: Icon, color = 'primary', trend, subtitle }) {
  const displayLabel = label || title;
  const colorMap = {
    primary: { bg: 'bg-primary-50 dark:bg-primary-500/10', text: 'text-primary-600 dark:text-primary-400' },
    ai:      { bg: 'bg-ai-50 dark:bg-ai-500/10',           text: 'text-ai-600 dark:text-ai-400' },
    cyan:    { bg: 'bg-cyan-50 dark:bg-cyan-500/10',       text: 'text-cyan-600 dark:text-cyan-400' },
    amber:   { bg: 'bg-amber-50 dark:bg-amber-500/10',     text: 'text-amber-600 dark:text-amber-400' },
    green:   { bg: 'bg-emerald-50 dark:bg-emerald-500/10', text: 'text-emerald-600 dark:text-emerald-400' },
    red:     { bg: 'bg-rose-50 dark:bg-rose-500/10',       text: 'text-rose-600 dark:text-rose-400' },
  };
  const theme = colorMap[color] || colorMap.primary;

  return (
    <div className="card p-5 hover:shadow-md hover:border-slate-300 dark:hover:border-slate-700">
      <div className="flex items-center justify-between mb-3">
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${theme.bg} ${theme.text}`}>
          <Icon className="w-5 h-5" />
        </div>
        {trend !== undefined && (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400 border border-emerald-200/60 dark:border-emerald-500/20">
            ↑ +{trend}%
          </span>
        )}
      </div>
      <p className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">{value}</p>
      <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-1">{displayLabel}</p>
      {subtitle && <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5">{subtitle}</p>}
    </div>
  );
}
