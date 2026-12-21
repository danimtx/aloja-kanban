import { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { formatFullDate, isOverdue } from '@/lib/date';

const FULL_MONTHS_ES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

const WEEKDAYS_ES = ['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do'];

function toIsoDate(year: number, monthIndex: number, day: number): string {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function getTodayIso(): string {
  const now = new Date();
  return toIsoDate(now.getFullYear(), now.getMonth(), now.getDate());
}

function parseIsoDate(value: string): { year: number; month: number; day: number } | null {
  if (!value) return null;
  const [y, m, d] = value.split('-').map(Number);
  if (!y || !m || !d) return null;
  return { year: y, month: m - 1, day: d };
}

interface DatePickerProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}

export function DatePicker({
  id,
  value,
  onChange,
  placeholder = 'Sin fecha',
  className = '',
}: DatePickerProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const parsed = parseIsoDate(value);
  const todayIso = getTodayIso();
  const overdue = isOverdue(value || null);
  const formattedLabel = formatFullDate(value);

  const [viewYear, setViewYear] = useState<number>(
    () => parsed?.year ?? new Date().getFullYear(),
  );
  const [viewMonth, setViewMonth] = useState<number>(
    () => parsed?.month ?? new Date().getMonth(),
  );

  // Sync displayed month when opening or when value changes
  useEffect(() => {
    if (!open) return;
    const p = parseIsoDate(value);
    if (p) {
      setViewYear(p.year);
      setViewMonth(p.month);
    } else {
      const now = new Date();
      setViewYear(now.getFullYear());
      setViewMonth(now.getMonth());
    }
  }, [open, value]);

  // Close on outside click or Escape
  useEffect(() => {
    if (!open) return;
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
    document.addEventListener('keydown', handleEsc, true);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc, true);
    };
  }, [open]);

  const calendarCells = useMemo(() => {
    const firstOfMonth = new Date(viewYear, viewMonth, 1);
    // Monday-based offset: Mon=0 .. Sun=6
    const startOffset = (firstOfMonth.getDay() + 6) % 7;
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const daysInPrevMonth = new Date(viewYear, viewMonth, 0).getDate();

    const cells: Array<{ iso: string; day: number; inMonth: boolean }> = [];

    // Leading days from previous month
    for (let i = startOffset - 1; i >= 0; i--) {
      const d = daysInPrevMonth - i;
      const prevDate = new Date(viewYear, viewMonth - 1, d);
      cells.push({
        iso: toIsoDate(prevDate.getFullYear(), prevDate.getMonth(), prevDate.getDate()),
        day: d,
        inMonth: false,
      });
    }

    // Days in current month
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({
        iso: toIsoDate(viewYear, viewMonth, d),
        day: d,
        inMonth: true,
      });
    }

    // Trailing days from next month to fill full weeks (35 or 42 cells)
    const remaining = cells.length % 7 === 0 ? 0 : 7 - (cells.length % 7);
    for (let d = 1; d <= remaining; d++) {
      const nextDate = new Date(viewYear, viewMonth + 1, d);
      cells.push({
        iso: toIsoDate(nextDate.getFullYear(), nextDate.getMonth(), nextDate.getDate()),
        day: d,
        inMonth: false,
      });
    }

    return cells;
  }, [viewYear, viewMonth]);

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleSelect = (iso: string) => {
    onChange(iso);
    setOpen(false);
  };

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <div className="flex items-center gap-1.5">
        <button
          id={id}
          type="button"
          aria-expanded={open}
          aria-haspopup="dialog"
          onClick={() => setOpen((v) => !v)}
          className={`flex h-8 flex-1 cursor-pointer items-center justify-between gap-2 rounded-lg border bg-[#16161a] px-2.5 text-left text-xs transition-colors duration-150 focus-visible:border-[#a3e635]/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a3e635]/20 ${
            overdue
              ? 'border-red-500/35 text-red-300 hover:border-red-400/50'
              : 'border-white/10 text-[#f4f4f5] hover:border-white/15'
          }`}
        >
          <span className="flex min-w-0 items-center gap-2 truncate">
            <CalendarIcon
              className={`h-3.5 w-3.5 shrink-0 ${
                overdue
                  ? 'text-red-400'
                  : formattedLabel
                    ? 'text-[#a1a1aa]'
                    : 'text-[#787882]'
              }`}
            />
            <span className={formattedLabel ? 'truncate' : 'truncate text-[#71717a]'}>
              {formattedLabel ?? placeholder}
            </span>
            {overdue ? (
              <span className="rounded bg-red-500/15 px-1.5 py-0.5 text-[10px] font-medium text-red-300">
                Vencida
              </span>
            ) : null}
          </span>
        </button>

        {value ? (
          <button
            type="button"
            onClick={() => onChange('')}
            title="Quitar fecha límite"
            aria-label="Quitar fecha límite"
            className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-white/10 bg-[#1a1a1f] text-[#787882] transition-colors duration-150 hover:border-white/15 hover:text-[#f4f4f5]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        ) : null}
      </div>

      {open ? (
        <div
          role="dialog"
          aria-label="Selector de fecha"
          className="absolute left-0 z-50 mt-1.5 w-[280px] rounded-xl border border-white/12 bg-[#1a1a1f] p-3 shadow-xl shadow-black/50"
        >
          {/* Month / Year Header */}
          <div className="mb-2.5 flex items-center justify-between">
            <button
              type="button"
              onClick={goPrevMonth}
              aria-label="Mes anterior"
              className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-[#a1a1aa] transition-colors hover:bg-[#252530] hover:text-[#f4f4f5]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            <span className="text-xs font-semibold text-[#f4f4f5]">
              {FULL_MONTHS_ES[viewMonth]} {viewYear}
            </span>

            <button
              type="button"
              onClick={goNextMonth}
              aria-label="Mes siguiente"
              className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-[#a1a1aa] transition-colors hover:bg-[#252530] hover:text-[#f4f4f5]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {/* Weekdays */}
          <div className="mb-1 grid grid-cols-7 text-center text-[11px] font-medium text-[#787882]">
            {WEEKDAYS_ES.map((wd) => (
              <span key={wd} className="py-1">
                {wd}
              </span>
            ))}
          </div>

          {/* Day Grid */}
          <div className="grid grid-cols-7 gap-0.5">
            {calendarCells.map((cell) => {
              const isSelected = cell.iso === value;
              const isToday = cell.iso === todayIso;
              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() => handleSelect(cell.iso)}
                  className={`flex h-8 w-full cursor-pointer items-center justify-center rounded-lg text-xs tabular-nums transition-colors duration-150 ${
                    isSelected
                      ? 'bg-[#a3e635] font-semibold text-[#0f0f11]'
                      : isToday
                        ? 'border border-[#a3e635]/40 bg-[#a3e635]/10 font-medium text-[#a3e635] hover:bg-[#a3e635]/15'
                        : cell.inMonth
                          ? 'text-[#e4e4e7] hover:bg-[#24242b]'
                          : 'text-[#52525b] hover:bg-[#202026] hover:text-[#8e8e98]'
                  }`}
                >
                  {cell.day}
                </button>
              );
            })}
          </div>

          {/* Quick Footer Actions */}
          <div className="mt-2.5 flex items-center justify-between border-t border-[#262630] pt-2">
            <button
              type="button"
              onClick={() => handleSelect(todayIso)}
              className="cursor-pointer rounded-md px-2 py-1 text-[11px] font-medium text-[#a3e635] transition-colors hover:bg-[#a3e635]/12"
            >
              Hoy
            </button>
            {value ? (
              <button
                type="button"
                onClick={() => handleSelect('')}
                className="cursor-pointer rounded-md px-2 py-1 text-[11px] font-medium text-[#8e8e98] transition-colors hover:bg-[#252530] hover:text-[#f4f4f5]"
              >
                Quitar fecha
              </button>
            ) : (
              <span className="text-[11px] text-[#52525b]">Esc para cerrar</span>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
