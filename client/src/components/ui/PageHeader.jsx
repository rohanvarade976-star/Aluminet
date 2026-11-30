import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';

/**
 * The title block of a page: the same size, spacing and layout everywhere.
 *   title      required, text-2xl (md:text-3xl)
 *   subtitle   one line under it
 *   icon       an optional lucide icon in a small tile (iconTone="ai" for AI tools)
 *   actions    optional buttons on the right (they wrap under the title on a phone)
 *   breadcrumb [{ label, to? }]
 */
export default function PageHeader({
  title,
  subtitle,
  icon: Icon,
  iconTone = 'primary',
  actions,
  breadcrumb,
  className = '',
}) {
  const tile = iconTone === 'ai'
    ? 'bg-ai-50 dark:bg-ai-500/15 border-ai-100 dark:border-ai-500/30 text-ai-600 dark:text-ai-300'
    : 'bg-primary-50 dark:bg-primary-500/15 border-primary-100 dark:border-primary-500/30 text-primary-600 dark:text-primary-300';

  return (
    <motion.header
      initial={{ opacity: 0, y: -12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: 'easeOut' }}
      className={`page-header ${className}`}
    >
      {breadcrumb?.length > 0 && (
        <nav className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400 mb-3 flex-wrap">
          {breadcrumb.map((item, i) => (
            <span key={item.label} className="flex items-center gap-1.5">
              {i > 0 && <span className="text-slate-300 dark:text-slate-600">/</span>}
              {item.to ? (
                <Link to={item.to} className="hover:text-primary-600 dark:hover:text-primary-400 transition-colors">
                  {item.label}
                </Link>
              ) : (
                <span className="text-slate-700 dark:text-slate-200">{item.label}</span>
              )}
            </span>
          ))}
        </nav>
      )}
      <div className="flex items-start justify-between gap-x-4 gap-y-3 flex-wrap">
        <div className="flex items-start gap-3 min-w-0">
          {Icon && (
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 border ${tile}`}>
              <Icon className="w-5 h-5" />
            </div>
          )}
          <div className="min-w-0">
            <h1 className="page-title">{title}</h1>
            {subtitle && <p className="page-subtitle">{subtitle}</p>}
          </div>
        </div>
        {actions && <div className="flex items-center gap-2 flex-wrap">{actions}</div>}
      </div>
    </motion.header>
  );
}
