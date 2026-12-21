import { useEffect, useId, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

export interface SelectOption {
  value: string;
  label: string;
  dotColor?: string;
  badgeBg?: string;
  badgeText?: string;
  sublabel?: string;
}

interface CustomSelectProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  ariaLabel?: string;
  size?: 'sm' | 'md';
  prefix?: string;
  className?: string;
  disabled?: boolean;
}

export function CustomSelect({
  id,
  value,
  onChange,
  options,
  placeholder = 'Seleccionar...',
  ariaLabel,
  size = 'md',
  prefix,
  className = '',
  disabled = false,
}: CustomSelectProps) {
  const [open, setOpen] = useState(false);
  const [highlightedIdx, setHighlightedIdx] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const listboxId = useId();

  const selected = options.find((o) => o.value === value) ?? null;

  useEffect(() => {
    if (!open) return;
    const idx = options.findIndex((o) => o.value === value);
    setHighlightedIdx(idx >= 0 ? idx : 0);

    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open, options, value]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (disabled) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!open) {
        setOpen(true);
      } else {
        setHighlightedIdx((i) => Math.min(options.length - 1, i + 1));
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (open) {
        setHighlightedIdx((i) => Math.max(0, i - 1));
      }
    } else if (e.key === 'Enter' || e.key === ' ') {
      if (open) {
        e.preventDefault();
        const opt = options[highlightedIdx];
        if (opt) {
          onChange(opt.value);
          setOpen(false);
        }
      }
    }
  };

  const triggerClasses =
    size === 'sm'
      ? 'h-8 px-2.5 text-xs rounded-lg gap-1.5'
      : 'h-9 px-3 text-sm rounded-lg gap-2';

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        id={id}
        type="button"
        role="combobox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-activedescendant={open ? `${listboxId}-opt-${highlightedIdx}` : undefined}
        aria-label={ariaLabel}
        disabled={disabled}
        onClick={() => !disabled && setOpen((v) => !v)}
        onKeyDown={handleKeyDown}
        className={`flex w-full cursor-pointer items-center justify-between border border-white/10 bg-[#16161a] text-left text-[#f4f4f5] transition-colors duration-150 hover:border-white/15 focus-visible:border-[#a3e635]/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a3e635]/20 disabled:cursor-not-allowed disabled:opacity-50 ${triggerClasses}`}
      >
        <span className="flex min-w-0 items-center gap-2 truncate">
          {prefix ? (
            <span className="shrink-0 text-[#71717a]">{prefix}</span>
          ) : null}
          {selected?.dotColor ? (
            <span
              style={{ backgroundColor: selected.dotColor }}
              className="h-2 w-2 shrink-0 rounded-full"
            />
          ) : null}
          {selected?.badgeBg ? (
            <span
              style={{
                backgroundColor: selected.badgeBg,
                color: selected.badgeText || '#18181b',
              }}
              className="inline-flex items-center rounded px-1.5 py-0.5 text-[11px] font-semibold leading-none"
            >
              {selected.label}
            </span>
          ) : (
            <span className={selected ? 'truncate text-[#f4f4f5]' : 'truncate text-[#71717a]'}>
              {selected ? selected.label : placeholder}
            </span>
          )}
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-[#71717a] transition-transform duration-150 ${
            open ? 'rotate-180 text-[#a3e635]' : ''
          }`}
        />
      </button>

      {open ? (
        <ul
          id={listboxId}
          role="listbox"
          className="absolute left-0 z-50 mt-1.5 max-h-60 w-full min-w-[176px] overflow-y-auto rounded-xl border border-white/12 bg-[#1a1a1f] p-1 shadow-xl shadow-black/50"
        >
          {options.map((opt, idx) => {
            const isSelected = opt.value === value;
            const isHighlighted = idx === highlightedIdx;
            return (
              <li
                key={opt.value}
                id={`${listboxId}-opt-${idx}`}
                role="option"
                aria-selected={isSelected}
                onMouseEnter={() => setHighlightedIdx(idx)}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                className={`flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs transition-colors ${
                  isHighlighted
                    ? 'bg-[#24242d] text-[#f4f4f5]'
                    : 'text-[#d4d4d8]'
                }`}
              >
                <span className="flex min-w-0 items-center gap-2 truncate">
                  {opt.dotColor ? (
                    <span
                      style={{ backgroundColor: opt.dotColor }}
                      className="h-2 w-2 shrink-0 rounded-full"
                    />
                  ) : null}
                  {opt.badgeBg ? (
                    <span
                      style={{
                        backgroundColor: opt.badgeBg,
                        color: opt.badgeText || '#18181b',
                      }}
                      className="inline-flex items-center rounded px-1.5 py-0.5 text-[11px] font-semibold leading-none"
                    >
                      {opt.label}
                    </span>
                  ) : (
                    <span className="truncate">{opt.label}</span>
                  )}
                  {opt.sublabel ? (
                    <span className="truncate text-[10px] text-[#71717a]">
                      {opt.sublabel}
                    </span>
                  ) : null}
                </span>
                {isSelected ? (
                  <Check className="h-3.5 w-3.5 shrink-0 text-[#a3e635]" />
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
