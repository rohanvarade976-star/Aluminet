import { useEffect, useState } from 'react';

// Profile picture that fills its parent. An uploaded photo is shown as is. With no photo (or if it fails to load)
// the person's initials are shown on a soft colour that is picked from the name, so the same person always gets
// the same colour, at every size and in light and dark mode.
const PALETTE = [
  'bg-rose-100 text-rose-800 dark:bg-rose-500/25 dark:text-rose-200',
  'bg-orange-100 text-orange-800 dark:bg-orange-500/25 dark:text-orange-200',
  'bg-amber-100 text-amber-800 dark:bg-amber-500/25 dark:text-amber-200',
  'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/25 dark:text-emerald-200',
  'bg-teal-100 text-teal-800 dark:bg-teal-500/25 dark:text-teal-200',
  'bg-sky-100 text-sky-800 dark:bg-sky-500/25 dark:text-sky-200',
  'bg-indigo-100 text-indigo-800 dark:bg-indigo-500/25 dark:text-indigo-200',
  'bg-violet-100 text-violet-800 dark:bg-violet-500/25 dark:text-violet-200',
  'bg-fuchsia-100 text-fuchsia-800 dark:bg-fuchsia-500/25 dark:text-fuchsia-200',
];

// First letter of the first and of the last name (one letter for a single name), at most 2
export function initialsOf(name) {
  const words = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  const first = Array.from(words[0])[0];
  const last = words.length > 1 ? Array.from(words[words.length - 1])[0] : '';
  return (first + last).toUpperCase();
}

export function colourFor(name) {
  let hash = 0;
  for (const ch of String(name || '')) hash = (hash * 31 + ch.codePointAt(0)) >>> 0;
  return PALETTE[hash % PALETTE.length];
}

// Callers pass a text size (and older colour classes) in fallbackClassName; only the size is used now.
const SIZE_CLASS = /^text-(xs|sm|base|lg|xl|[2-4]xl|\[\d+px\])$/;

export default function AvatarImage({ src, name, fallbackClassName = '' }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => { setFailed(false); }, [src]);

  if (src && !failed) {
    return <img src={src} alt="" className="w-full h-full object-cover" onError={() => setFailed(true)} />;
  }
  const size = fallbackClassName.split(/\s+/).find((c) => SIZE_CLASS.test(c)) || 'text-sm';
  return (
    <span className={`flex w-full h-full items-center justify-center font-semibold select-none ${size} ${colourFor(name)}`} aria-hidden="true">
      {initialsOf(name)}
    </span>
  );
}
