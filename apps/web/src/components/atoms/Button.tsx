import type { ButtonHTMLAttributes, ReactNode } from 'react';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
type ButtonSize = 'sm' | 'md' | 'lg' | 'icon';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  children: ReactNode;
}

const VARIANT_STYLES: Record<ButtonVariant, string> = {
  primary:
    'bg-[#a3e635] text-[#0f0f11] font-semibold hover:bg-[#b4f04b] active:bg-[#93d625]',
  secondary:
    'bg-[#1c1c21] text-[#f4f4f5] font-medium border border-white/10 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] hover:bg-[#24242b] hover:border-white/15',
  ghost:
    'bg-transparent text-[#a1a1aa] font-medium hover:bg-[#1c1c21] hover:text-[#f4f4f5]',
  danger:
    'bg-red-500/12 text-red-300 font-medium border border-red-500/25 hover:bg-red-500/20 hover:text-red-200',
};

const SIZE_STYLES: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-xs rounded-lg gap-1.5',
  md: 'h-9 px-3.5 text-sm rounded-lg gap-2',
  lg: 'h-10 px-4 text-sm rounded-lg gap-2',
  icon: 'h-8 w-8 rounded-lg justify-center p-0',
};

export function Button({
  variant = 'secondary',
  size = 'md',
  className = '',
  type = 'button',
  disabled,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled}
      className={`inline-flex cursor-pointer items-center justify-center transition-[background-color,border-color,color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a3e635] disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100 ${VARIANT_STYLES[variant]} ${SIZE_STYLES[size]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
