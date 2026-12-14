import { GraduationCap } from 'lucide-react';

export default function Spinner({ full = false, label = 'Connecting your network…' }) {
  if (full) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="fixed inset-0 z-[100] flex items-center justify-center bg-white dark:bg-[#060b18] select-none"
      >
        <div className="flex flex-col items-center gap-5 px-6">
          {/* Clean Circular Emblem + Generously Spaced Orbital Ring */}
          <div className="relative w-24 h-24 flex items-center justify-center">
            <svg className="absolute inset-0 w-full h-full animate-preloader-orbit" viewBox="0 0 96 96" fill="none">
              <circle cx="48" cy="48" r="45" stroke="rgba(37,99,235,0.12)" strokeWidth="2.5" />
              <path d="M48 3 A45 45 0 0 1 93 48" stroke="#2563eb" strokeWidth="2.5" strokeLinecap="round" />
              <path d="M48 93 A45 45 0 0 1 3 48" stroke="#60a5fa" strokeWidth="2.5" strokeLinecap="round" />
            </svg>
            <div
              className="w-16 h-16 rounded-full flex items-center justify-center shadow-[0_12px_28px_-6px_rgba(37,99,235,0.45)] ring-1 ring-white/25"
              style={{ background: 'linear-gradient(135deg, #3b82f6 0%, #2563eb 55%, #1d4ed8 100%)' }}
            >
              <GraduationCap className="w-7 h-7 text-white" />
            </div>
          </div>

          <div className="flex flex-col items-center gap-2">
            <span className="text-slate-900 dark:text-white text-xl font-extrabold tracking-tight">AlumiNet</span>
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</span>
            <div className="w-52 h-1 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden mt-1">
              <div
                className="h-full w-1/2 rounded-full animate-preloader-sweep"
                style={{ background: 'linear-gradient(90deg, transparent, #2563eb, #60a5fa, transparent)' }}
              />
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-center py-12" role="status" aria-label="Loading">
      <div className="relative w-9 h-9">
        <div className="absolute inset-0 rounded-full border-2 border-primary-100 dark:border-primary-500/20" />
        <div className="absolute inset-0 rounded-full border-2 border-transparent border-t-primary-600 dark:border-t-primary-400 animate-spin" />
      </div>
    </div>
  );
}
