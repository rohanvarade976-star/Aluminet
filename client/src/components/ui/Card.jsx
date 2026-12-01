// One card: rounded-2xl, 1px border, shadow-sm. padding: md (p-5, default) | lg (p-6) | none.
// hover lifts it (for clickable cards). as: render as another element, for example <Card as={Link} to=...>.
const PADDING = { none: '', md: 'p-5', lg: 'p-6' };

export default function Card({ as: Tag = 'div', padding = 'md', hover = false, className = '', children, ...props }) {
  return (
    <Tag className={`${hover ? 'card-hover' : 'card'} ${PADDING[padding] ?? PADDING.md} ${className}`} {...props}>
      {children}
    </Tag>
  );
}
