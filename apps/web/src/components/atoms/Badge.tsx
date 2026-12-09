import type { ReactNode } from 'react';

interface BadgeProps {
  children: ReactNode;
  bg?: string;
  text?: string;
  className?: string;
}

export function Badge({
  children,
  bg = '#27272e',
  text = '#f4f4f5',
  className = '',
}: BadgeProps) {
  return (
    <span
      style={{ backgroundColor: bg, color: text }}
      className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold leading-tight whitespace-nowrap ${className}`}
    >
      {children}
    </span>
  );
}
