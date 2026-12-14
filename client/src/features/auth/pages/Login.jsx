import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import useAuthStore from '../store';
import {
  GraduationCap, Briefcase, Shield, Mail, Lock, Eye, EyeOff,
  ArrowRight, Video, Sparkles, CheckCircle2,
} from 'lucide-react';

const DEMO_MODE = import.meta.env.VITE_DEMO_MODE === 'true';

const demoRoles = [
  { label: 'Student', icon: GraduationCap, email: '202201049026@mitaoe.ac.in' },
  { label: 'Alumni',  icon: Briefcase,     email: '201501049001@mitaoe.ac.in' },
  { label: 'Admin',   icon: Shield,        email: 'aluminet.admin@mitaoe.ac.in' },
];

export default function Login() {
  const [form, setForm] = useState({ email: '', password: '' });
  const [showPw, setShowPw] = useState(false);
  const [loggingIn, setLoggingIn] = useState(false);
  const { login } = useAuthStore();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoggingIn(true);
    const res = await login(form.email, form.password);
    setLoggingIn(false);
    if (res.success) {
      toast.success('Welcome back!');
      navigate('/dashboard', { replace: true });
    } else {
      toast.error(res.error);
    }
  };

  return (
    <div className="min-h-[100dvh] flex bg-[#F8FAFC] dark:bg-slate-950">
      {/* ── Left Showcase Panel (Desktop) ── */}
      <div
        className="hidden lg:flex lg:w-[48%] xl:w-[50%] relative overflow-hidden p-12 xl:p-16 flex-col justify-between text-white"
        style={{ background: 'linear-gradient(155deg, #070d1f 0%, #0d1a3a 55%, #162d66 100%)' }}
      >
        {/* Subtle grid lines */}
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage: 'linear-gradient(to right, #fff 1px, transparent 1px), linear-gradient(to bottom, #fff 1px, transparent 1px)',
            backgroundSize: '48px 48px',
          }}
        />
        <div
          className="pointer-events-none absolute -bottom-40 -right-24 w-[480px] h-[480px] rounded-full opacity-25 blur-3xl"
          style={{ background: 'radial-gradient(circle, #2563eb, transparent 70%)' }}
        />

        {/* Brand */}
        <div className="relative z-10 flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-primary-600 flex items-center justify-center shadow-lg shadow-primary-600/30 ring-1 ring-white/20">
            <GraduationCap className="w-5 h-5 text-white" />
          </div>
          <span className="font-bold text-lg tracking-tight">AlumiNet</span>
        </div>

        {/* Headline + Minimal Product Preview Mockup */}
        <div className="relative z-10 max-w-md my-auto space-y-8">
          <div>
            <h2 className="text-4xl xl:text-[42px] font-extrabold tracking-tight leading-[1.13] text-white">
              Bridge the gap between campus and career.
            </h2>
            <p className="text-slate-300/85 text-sm xl:text-base leading-relaxed mt-3.5">
              1-on-1 alumni mentorship, curated job referrals, and AI-powered career tools in one connected network.
            </p>
          </div>

          {/* Clean Product UI Preview Card (no personal data) */}
          <div className="rounded-2xl bg-white/[0.06] border border-white/12 p-5 backdrop-blur-md shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary-200">
                <Sparkles className="w-3.5 h-3.5 text-primary-400" /> AI Mentor Match
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                92% Fit
              </span>
            </div>

            <div className="h-px bg-white/10" />

            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-primary-500/20 border border-primary-400/30 flex items-center justify-center text-primary-300">
                  <Video className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-white">System Design &amp; Career Review</p>
                  <p className="text-xs text-slate-400">Mutually scheduled · Meeting link ready</p>
                </div>
              </div>
              <CheckCircle2 className="w-5 h-5 text-emerald-400 flex-shrink-0" />
            </div>

            <div className="grid grid-cols-3 gap-2 pt-1">
              {[
                ['1-on-1 Calls', 'Direct chat'],
                ['Job Board', 'Alumni referrals'],
                ['AI Prep', 'Resume & skills'],
              ].map(([title, sub]) => (
                <div key={title} className="rounded-xl bg-white/[0.04] border border-white/10 px-3 py-2">
                  <p className="text-xs font-semibold text-white">{title}</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">{sub}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        <p className="relative z-10 text-xs text-slate-400/80">
          Alumni &amp; Student Mentorship Platform
        </p>
      </div>

      {/* ── Right Sign-In Panel ── */}
      <div className="flex-1 flex flex-col justify-center items-center px-5 py-8 sm:p-10 relative overflow-hidden">
        {/* Subtle mobile ambient top tint */}
        <div
          className="lg:hidden pointer-events-none absolute inset-x-0 top-0 h-64 opacity-80 dark:opacity-40"
          style={{ background: 'radial-gradient(ellipse at 50% 0%, rgba(37,99,235,0.12), transparent 70%)' }}
        />

        <div className="w-full max-w-[400px] animate-fade-in relative z-10">
          {/* Mobile Centered Brand */}
          <div className="lg:hidden flex flex-col items-center text-center mb-6">
            <div className="w-11 h-11 rounded-2xl bg-primary-600 flex items-center justify-center shadow-lg shadow-primary-600/25 mb-2.5">
              <GraduationCap className="w-6 h-6 text-white" />
            </div>
            <span className="font-extrabold text-xl text-slate-900 dark:text-white tracking-tight">AlumiNet</span>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Mentorship, referrals &amp; career guidance
            </p>
          </div>

          <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-[0_20px_50px_-20px_rgba(15,23,42,0.12)] p-6 sm:p-8">
            <div className="mb-6">
              <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                Welcome back
              </h1>
              <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">
                Sign in to your AlumiNet account
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="label">Email address</label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="email"
                    required
                    className="input pl-10 h-11"
                    placeholder="you@example.com"
                    value={form.email}
                    onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="label mb-0">Password</label>
                  <Link
                    to="/forgot-password"
                    className="text-xs text-primary-600 hover:text-primary-700 font-semibold dark:text-primary-400"
                  >
                    Forgot password?
                  </Link>
                </div>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type={showPw ? 'text' : 'password'}
                    required
                    className="input pl-10 pr-10 h-11"
                    placeholder="Enter your password"
                    value={form.password}
                    onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw(v => !v)}
                    aria-label={showPw ? 'Hide password' : 'Show password'}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  >
                    {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button type="submit" disabled={loggingIn} className="btn-primary w-full h-11 rounded-xl mt-1">
                {loggingIn
                  ? <><span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />Signing in…</>
                  : <><span>Sign In</span><ArrowRight className="w-4 h-4" /></>}
              </button>
            </form>

            <p className="text-center text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-5 pt-5 border-t border-slate-100 dark:border-slate-800">
              Don&apos;t have an account?{' '}
              <Link to="/register" className="text-primary-600 dark:text-primary-400 font-bold hover:underline">
                Create account
              </Link>
            </p>
          </div>

          {DEMO_MODE && (
            <div className="mt-6">
              <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider text-center mb-2.5">
                Quick Demo
              </p>
              <div className="grid grid-cols-3 gap-2">
                {demoRoles.map(({ label, icon: RoleIcon, email }) => {
                  const selected = form.email === email;
                  return (
                    <button
                      key={label}
                      type="button"
                      onClick={() => setForm({ email, password: 'demo123' })}
                      className={`text-xs py-2.5 px-2 rounded-xl font-semibold transition-all inline-flex items-center justify-center gap-1.5 border ${
                        selected
                          ? 'bg-primary-50 dark:bg-primary-500/15 border-primary-300 dark:border-primary-500/40 text-primary-700 dark:text-primary-300 shadow-sm'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <RoleIcon className="w-3.5 h-3.5" /> {label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
