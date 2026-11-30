// The "Load more" button under a paged list, with how much of it is shown
export default function LoadMore({ onClick, loading, shown, total }) {
  return (
    <div className="flex flex-col items-center gap-1.5 pt-4">
      <button type="button" onClick={onClick} disabled={loading} className="btn-secondary text-sm px-4 py-2 disabled:opacity-60">
        {loading ? 'Loading…' : 'Load more'}
      </button>
      {total > 0 && <span className="text-xs text-slate-400 dark:text-slate-500">Showing {shown} of {total}</span>}
    </div>
  );
}
