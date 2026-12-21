import { Search, X } from 'lucide-react';

interface SearchInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  shortcut?: string;
  size?: 'sm' | 'md';
}

export function SearchInput({
  value,
  onChange,
  placeholder = 'Buscar HU o código',
  shortcut = '⌘K',
  size = 'sm',
}: SearchInputProps) {
  const heightClass = size === 'sm' ? 'h-8' : 'h-9';
  return (
    <div className="relative flex items-center">
      <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[#787882]" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className={`${heightClass} w-full rounded-lg border border-white/10 bg-[#16161a] pl-8 pr-8 text-xs text-[#f4f4f5] placeholder:text-[#787882] transition-colors duration-150 hover:border-white/15 focus:border-[#a3e635]/70 focus:outline-none`}
      />
      {value ? (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="Limpiar búsqueda"
          className="absolute right-2 cursor-pointer rounded p-0.5 text-[#787882] transition-colors hover:text-[#f4f4f5]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      ) : shortcut ? (
        <kbd className="pointer-events-none absolute right-2 rounded border border-white/10 bg-[#1c1c21] px-1.5 py-0.5 font-mono text-[10px] text-[#787882]">
          {shortcut}
        </kbd>
      ) : null}
    </div>
  );
}
