import {
  CalendarClock, CalendarCheck, CalendarX, ShieldCheck, ShieldAlert, MessageSquare, ThumbsUp,
  Mic, Briefcase, BookOpen, Trophy, AtSign, Bell, Info,
} from 'lucide-react';

// One map from the server's notification types (notifications.model.js) to an icon and a colour.
// The bell and the notifications page both use it. The class names are written out in full so Tailwind finds them.
const TONES = {
  primary: { icon: 'text-primary-600 dark:text-primary-300', bg: 'bg-primary-50 dark:bg-primary-500/15', ring: 'border-primary-100 dark:border-primary-500/25' },
  success: { icon: 'text-emerald-600 dark:text-emerald-300', bg: 'bg-emerald-50 dark:bg-emerald-500/15', ring: 'border-emerald-100 dark:border-emerald-500/25' },
  danger:  { icon: 'text-rose-600 dark:text-rose-300',       bg: 'bg-rose-50 dark:bg-rose-500/15',       ring: 'border-rose-100 dark:border-rose-500/25' },
  warning: { icon: 'text-amber-600 dark:text-amber-300',     bg: 'bg-amber-50 dark:bg-amber-500/15',     ring: 'border-amber-100 dark:border-amber-500/25' },
  ai:      { icon: 'text-ai-600 dark:text-ai-300',           bg: 'bg-ai-50 dark:bg-ai-500/15',           ring: 'border-ai-100 dark:border-ai-500/25' },
  neutral: { icon: 'text-slate-500 dark:text-slate-300',     bg: 'bg-slate-100 dark:bg-white/10',        ring: 'border-slate-200 dark:border-white/10' },
};

const TYPES = {
  // sessions
  session_request:       { icon: CalendarClock, tone: 'warning', label: 'Session request' },
  session_confirmed:     { icon: CalendarCheck, tone: 'success', label: 'Session confirmed' },
  session_cancelled:     { icon: CalendarX,     tone: 'danger',  label: 'Session cancelled' },
  // verification
  verification_approved: { icon: ShieldCheck,   tone: 'success', label: 'Verification approved' },
  verification_rejected: { icon: ShieldAlert,   tone: 'danger',  label: 'Verification rejected' },
  // forum
  forum_reply:           { icon: MessageSquare, tone: 'primary', label: 'Forum reply' },
  post_upvoted:          { icon: ThumbsUp,      tone: 'primary', label: 'Post upvoted' },
  // events, jobs, groups, achievements
  event_reminder:        { icon: Mic,           tone: 'primary', label: 'Event' },
  job_posted:            { icon: Briefcase,     tone: 'primary', label: 'New job' },
  study_group_invite:    { icon: BookOpen,      tone: 'primary', label: 'Study group' },
  achievement_earned:    { icon: Trophy,        tone: 'warning', label: 'Achievement' },
  mention:               { icon: AtSign,        tone: 'primary', label: 'Mention' },
  // not in the server list today; kept so a future type still gets a sensible icon
  message:               { icon: MessageSquare, tone: 'primary', label: 'Message' },
  system:                { icon: Info,          tone: 'neutral', label: 'System' },
};

const FALLBACK = { icon: Bell, tone: 'neutral', label: 'Notification' };

// { Icon, label, classes: { icon, bg, ring } } for a notification type
export function notificationMeta(type) {
  const t = TYPES[type] || FALLBACK;
  return { Icon: t.icon, label: t.label, classes: TONES[t.tone] };
}

// The row background of an unread notification: a light tint in light mode, a soft glow in dark mode
export const UNREAD_ROW = 'bg-primary-50/70 dark:bg-primary-500/10';
