// A compact stat: the icon on the left, the number and its label on the right.
// Colours: primary (the accent) for most numbers, ai for AI-related numbers; green / amber / red / cyan only
// where the colour means something (success, waiting, danger).
export default function StatCard({ label, title, value, icon: Icon, color = 'primary' }) {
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
    <div className="card px-4 py-3 flex items-center gap-3 h-full hover:shadow-md hover:border-slate-300 dark:hover:border-slate-700">
      <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${theme.bg} ${theme.text}`}>
        <Icon className="w-5 h-5" />
      </div>
      <div className="min-w-0">
        <p className="text-xl font-bold leading-tight text-slate-900 dark:text-white tracking-tight">{value}</p>
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate" title={displayLabel}>{displayLabel}</p>
      </div>
    </div>
  );
}
