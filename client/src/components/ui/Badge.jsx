// A small pill for a status, a type or a tag. tone: primary | success | warning | danger | neutral | ai.
// (ai is only for AI features.) One size everywhere; the colours live in styles/index.css (.badge-*).
const TONES = {
  primary: 'badge-primary', success: 'badge-success', warning: 'badge-warning',
  danger: 'badge-danger', neutral: 'badge-gray', ai: 'badge-ai',
};

export default function Badge({ tone = 'neutral', className = '', children, ...props }) {
  return <span className={`${TONES[tone] || TONES.neutral} ${className}`} {...props}>{children}</span>;
}
