import { Plus } from 'lucide-react';
import type { Profile } from '@aloja/shared';
import { Avatar } from '@/components/atoms/Avatar';

interface AvatarGroupProps {
  members: Profile[];
  max?: number;
  canAdd?: boolean;
  onAddClick?: () => void;
}

export function AvatarGroup({
  members,
  max = 4,
  canAdd = false,
  onAddClick,
}: AvatarGroupProps) {
  const visible = members.slice(0, max);
  const overflow = members.length - visible.length;

  return (
    <div className="flex items-center">
      <div className="flex -space-x-2">
        {visible.map((m) => (
          <Avatar
            key={m.id}
            src={m.avatar_url}
            name={m.display_name || m.username}
            size="sm"
          />
        ))}
        {overflow > 0 ? (
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#27272e] text-[11px] font-semibold text-[#d4d4d8] ring-2 ring-[#121215]">
            +{overflow}
          </span>
        ) : null}
      </div>
      {canAdd && onAddClick ? (
        <button
          type="button"
          onClick={onAddClick}
          aria-label="Gestionar miembros del proyecto"
          title="Gestionar miembros"
          className="ml-1.5 inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-dashed border-[#3a3a45] bg-[#18181d] text-[#a1a1aa] transition-colors hover:border-[#a3e635] hover:text-[#a3e635]"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      ) : null}
    </div>
  );
}
