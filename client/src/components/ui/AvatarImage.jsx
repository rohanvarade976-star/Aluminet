import { useEffect, useState } from 'react';

// Profile picture that fills its parent. Anything starting with http (for example a DiceBear
// URL) is used as is; if the image is missing or fails to load, the initials are shown instead.
export default function AvatarImage({ src, name, fallbackClassName = '', letters = 1 }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => { setFailed(false); }, [src]);

  if (src && !failed) {
    return <img src={src} alt="" className="w-full h-full object-cover" onError={() => setFailed(true)} />;
  }
  const initials = letters > 1 ? (name || '').slice(0, letters).toUpperCase() : (name || '')[0]?.toUpperCase() || '?';
  return <span className={fallbackClassName}>{initials}</span>;
}
