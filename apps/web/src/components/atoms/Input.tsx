import type {
  InputHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react';

const BASE_CONTROL =
  'w-full rounded-lg border border-[#2a2a32] bg-[#141418] px-3 py-2 text-sm text-[#f4f4f5] placeholder:text-[#71717a] transition-colors focus:border-[#a3e635] focus:outline-none focus:ring-2 focus:ring-[#a3e635]/20 disabled:opacity-50';

export function Input({
  className = '',
  ...props
}: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={`${BASE_CONTROL} ${className}`} {...props} />;
}

export function Textarea({
  className = '',
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={`${BASE_CONTROL} resize-y ${className}`} {...props} />;
}
