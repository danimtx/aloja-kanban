interface ProjectBadgeProps {
  projectKey: string;
  color: string;
  size?: 'sm' | 'md';
}

export function ProjectBadge({
  projectKey,
  color,
  size = 'sm',
}: ProjectBadgeProps) {
  const dims = size === 'md' ? 'h-8 w-8 text-xs rounded-lg' : 'h-5 w-5 text-[9px] rounded-md';
  return (
    <span
      style={{ backgroundColor: `${color}22`, color, borderColor: `${color}44` }}
      className={`${dims} inline-flex shrink-0 items-center justify-center border font-mono font-bold tracking-tight`}
    >
      {projectKey.slice(0, 2)}
    </span>
  );
}
