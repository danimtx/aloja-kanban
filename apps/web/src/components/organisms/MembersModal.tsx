import { UserMinus, UserPlus } from 'lucide-react';
import { getSpecialtyBadge, type Profile, type Project } from '@aloja/shared';
import { Avatar } from '@/components/atoms/Avatar';
import { Badge } from '@/components/atoms/Badge';
import { Button } from '@/components/atoms/Button';
import { Modal } from '@/components/atoms/Modal';

interface MembersModalProps {
  open: boolean;
  onClose: () => void;
  project: Project | null;
  allProfiles: Profile[];
  memberIds: Set<string>;
  onAddMember: (userId: string) => void;
  onRemoveMember: (userId: string) => void;
}

export function MembersModal({
  open,
  onClose,
  project,
  allProfiles,
  memberIds,
  onAddMember,
  onRemoveMember,
}: MembersModalProps) {
  if (!project) return null;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Integrantes · ${project.name}`}
      subtitle="Asigna o quita usuarios que participan en este proyecto."
      maxWidthClass="w-[min(92vw,520px)]"
    >
      <div className="space-y-2.5">
        {allProfiles.length === 0 ? (
          <p className="py-6 text-center text-xs text-[#71717a]">
            No hay usuarios registrados todavía.
          </p>
        ) : (
          allProfiles.map((user) => {
            const isMember = memberIds.has(user.id);
            const spec = getSpecialtyBadge(user.specialty);

            return (
              <div
                key={user.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-[#25252d] bg-[#121216] px-3.5 py-2.5"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <Avatar
                    src={user.avatar_url}
                    name={user.display_name || user.username}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="truncate text-xs font-semibold text-[#f4f4f5]">
                        {user.display_name || user.username}
                      </p>
                      {spec ? (
                        <Badge bg={spec.bg} text={spec.text}>
                          {spec.label}
                        </Badge>
                      ) : null}
                    </div>
                    <p className="truncate text-[11px] text-[#71717a]">
                      @{user.username}
                    </p>
                  </div>
                </div>

                {isMember ? (
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => onRemoveMember(user.id)}
                  >
                    <UserMinus className="h-3.5 w-3.5" />
                    Quitar
                  </Button>
                ) : (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => onAddMember(user.id)}
                  >
                    <UserPlus className="h-3.5 w-3.5 text-[#a3e635]" />
                    Asignar
                  </Button>
                )}
              </div>
            );
          })
        )}
      </div>
    </Modal>
  );
}
