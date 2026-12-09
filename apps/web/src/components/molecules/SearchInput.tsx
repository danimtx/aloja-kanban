import { Search, X } from 'lucide-react';

interface SearchInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  shortcut?: string;
}

export function SearchInput({
  value,
  onChange,
  placeholder = 'Buscar HUs...',
  shortcut = '⌘K',
}: SearchInputProps) {
  return (
    <div className="relative flex items-center">
      <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[#71717a]" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="h-9 w-full rounded-lg border border-[#24242b] bg-[#16161a] pl-8 pr-11 text-xs text-[#f4f4f5] placeholder:text-[#71717a] transition-colors focus:border-[#a3e635] focus:outline-none"
      />
      {value ? (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="Limpiar búsqueda"
          className="absolute right-2 cursor-pointer rounded p-0.5 text-[#71717a] hover:text-[#f4f4f5]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      ) : shortcut ? (
        <kbd className="pointer-events-none absolute right-2 rounded border border-[#2b2b34] bg-[#1d1d22] px-1.5 py-0.5 font-mono text-[10px] text-[#71717a]">
          {shortcut}
        </kbd>
      ) : null}
    </div>
  );
}
