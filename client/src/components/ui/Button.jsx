import { forwardRef } from 'react';

// One button. variant: primary | secondary | ghost | danger. size: md (default, h-10) | sm (h-8).
// The look lives in styles/index.css (.btn-*), so a plain <button className="btn-primary"> matches it exactly.
// Render as another element with `as`, for example <Button as={Link} to="/jobs" variant="secondary">.
const VARIANTS = { primary: 'btn-primary', secondary: 'btn-secondary', ghost: 'btn-ghost', danger: 'btn-danger' };

const Button = forwardRef(function Button({ variant = 'primary', size = 'md', as: Tag = 'button', className = '', type, ...props }, ref) {
  const classes = [VARIANTS[variant] || VARIANTS.primary, size === 'sm' ? 'btn-sm' : '', className].filter(Boolean).join(' ');
  // a <button> inside a form must not submit it unless asked to
  const buttonProps = Tag === 'button' ? { type: type || 'button' } : {};
  return <Tag ref={ref} className={classes} {...buttonProps} {...props} />;
});

export default Button;
