import {
  LayoutDashboard, Users, Calendar, MessageSquare, BookOpen, Shield, Briefcase, CheckCircle,
  BookMarked, Trophy, Sparkles, Zap, Target, FileText,
} from 'lucide-react';

// Sidebar menu per role: groups of links, each with its icon.
export const navGroups = {
  student: [
    { label: 'Overview', items: [
      { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
      { to: '/mentors',   icon: Users,           label: 'Find Alumni' },
      { to: '/sessions',  icon: BookOpen,        label: 'My Sessions' },
    ]},
    { label: 'Community', items: [
      { to: '/jobs',         icon: Briefcase,     label: 'Jobs & Internships' },
      { to: '/events',       icon: Calendar,      label: 'Events' },
      { to: '/forum',        icon: MessageSquare, label: 'Discussion Forum' },
      { to: '/chat',         icon: Zap,           label: 'Live Chat' },
      { to: '/study-groups', icon: BookMarked,    label: 'Study Groups' },
    ]},
    { label: 'AI Tools', items: [
      { to: '/skill-gap',      icon: Target,       label: 'Skill Gap' },
      { to: '/interview-prep', icon: MessageSquare, label: 'Interview Prep' },
      { to: '/ai-jobs',        icon: Sparkles,     label: 'AI Job Match' },
      { to: '/resume',         icon: FileText,     label: 'Resume Analyzer' },
    ]},
    { label: 'Account', items: [
      { to: '/achievements', icon: Trophy,      label: 'Achievements' },
      { to: '/verify',       icon: CheckCircle, label: 'Get Verified' },
    ]},
  ],
  alumni: [
    { label: 'Overview', items: [
      { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
      { to: '/sessions',  icon: BookOpen,        label: 'My Sessions' },
    ]},
    { label: 'Community', items: [
      { to: '/jobs',         icon: Briefcase,     label: 'Post Jobs' },
      { to: '/events',       icon: Calendar,      label: 'Events' },
      { to: '/forum',        icon: MessageSquare, label: 'Discussion Forum' },
      { to: '/chat',         icon: Zap,           label: 'Live Chat' },
      { to: '/study-groups', icon: BookMarked,    label: 'Study Groups' },
    ]},
    { label: 'Account', items: [
      { to: '/achievements', icon: Trophy,      label: 'Achievements' },
      { to: '/verify',       icon: CheckCircle, label: 'Get Verified' },
    ]},
  ],
  admin: [
    { label: 'Management', items: [
      { to: '/dashboard',    icon: LayoutDashboard, label: 'Dashboard' },
      { to: '/admin/verify', icon: Shield,           label: 'Verifications' },
      { to: '/events',       icon: Calendar,         label: 'Events' },
      { to: '/forum',        icon: MessageSquare,    label: 'Forum' },
      { to: '/jobs',         icon: Briefcase,        label: 'Jobs' },
    ]},
  ],
};
