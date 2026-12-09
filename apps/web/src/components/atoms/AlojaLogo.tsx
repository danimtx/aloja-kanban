export function AlojaLogo({ className = 'h-8 w-8' }: { className?: string }) {
  return (
    <img
      src="/favicon.svg"
      alt="Aloja Kanban"
      className={`shrink-0 rounded-lg ${className}`}
    />
  );
}
