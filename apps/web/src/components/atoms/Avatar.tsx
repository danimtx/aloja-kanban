import { useMemo } from 'react';

const AVATAR_PALETTE = [
  { bg: '#e9d5ff', text: '#4c1d95' },
  { bg: '#bfdbfe', text: '#1e3a8a' },
  { bg: '#bbf7d0', text: '#14532d' },
  { bg: '#fde68a', text: '#713f12' },
  { bg: '#fecaca', text: '#7f1d1d' },
  { bg: '#99f6e4', text: '#134e4a' },
];

function hashString(str: string): number {
  let h = 0;
  for (let i = 0; i < str.length; i += 1) {
    h = (h * 31 + str.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

interface AvatarProps {
  src?: string | null;
  name?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<AvatarProps['size']>, string> = {
  xs: 'h-6 w-6 text-[10px]',
  sm: 'h-7 w-7 text-[11px]',
  md: 'h-9 w-9 text-xs',
  lg: 'h-14 w-14 text-base',
};

export function Avatar({ src, name, size = 'sm', className = '' }: AvatarProps) {
  const label = (name || '?').trim();
  const initials = useMemo(() => {
    const parts = label.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return label.slice(0, 2).toUpperCase();
  }, [label]);

  const colors = useMemo(
    () => AVATAR_PALETTE[hashString(label) % AVATAR_PALETTE.length],
    [label],
  );

  if (src) {
    return (
      <img
        src={src}
        alt={label}
        className={`${SIZE_CLASSES[size]} shrink-0 rounded-full object-cover ring-2 ring-[#121215] ${className}`}
      />
    );
  }

  return (
    <span
      aria-label={label}
      title={label}
      style={{ backgroundColor: colors.bg, color: colors.text }}
      className={`${SIZE_CLASSES[size]} inline-flex shrink-0 items-center justify-center rounded-full font-semibold ring-2 ring-[#121215] select-none ${className}`}
    >
      {initials}
    </span>
  );
}
