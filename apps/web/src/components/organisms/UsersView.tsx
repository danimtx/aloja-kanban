import { useMemo, useState } from 'react';
import { USER_SPECIALTIES, type Profile } from '@aloja/shared';
import { Avatar } from '@/components/atoms/Avatar';
import { CustomSelect, type SelectOption } from '@/components/atoms/CustomSelect';
import { SearchInput } from '@/components/molecules/SearchInput';

interface UsersViewProps {
  currentUserId: string;
  profiles: Profile[];
  onChangeRole: (userId: string, role: 'admin' | 'member') => void;
  onChangeSpecialty: (userId: string, specialty: string | null) => void;
}

const ROLE_OPTIONS: SelectOption[] = [
  { value: 'admin', label: 'Admin', badgeBg: '#a3e635', badgeText: '#0d0d0f' },
  { value: 'member', label: 'Miembro', badgeBg: '#27272e', badgeText: '#d4d4d8' },
];

const SPECIALTY_OPTIONS: SelectOption[] = [
  { value: '', label: 'Sin rol técnico' },
  ...USER_SPECIALTIES.map((s) => ({
    value: s.value,
    label: s.label,
    badgeBg: s.bg,
    badgeText: s.text,
  })),
];

export function UsersView({
  currentUserId,
  profiles,
  onChangeRole,
  onChangeSpecialty,
}: UsersViewProps) {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return profiles;
    return profiles.filter((u) => {
      const hay = `${u.username} ${u.display_name ?? ''} ${u.specialty ?? ''} ${u.role}`.toLowerCase();
      return hay.includes(q);
    });
  }, [profiles, query]);

  return (
    <div className="flex-1 overflow-y-auto px-4 py-6 lg:px-8">
      <div className="mx-auto max-w-5xl">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-[#f4f4f5]">
              Usuarios y accesos
            </h1>
            <p className="mt-1 text-xs text-[#a1a1aa]">
              Asigna roles técnicos (Frontend, Backend, Full Stack, QA, etc.) y permisos del workspace.
            </p>
          </div>
          <div className="w-64">
            <SearchInput
              value={query}
              onChange={setQuery}
              placeholder="Buscar usuario o rol..."
              shortcut=""
            />
          </div>
        </div>

        <div className="rounded-2xl border border-[#25252e] bg-[#141418]">
          <div className="grid grid-cols-12 items-center border-b border-[#24242c] bg-[#18181d] px-5 py-3 text-[11px] font-semibold text-[#8e8e98]">
            <div className="col-span-5">Usuario</div>
            <div className="col-span-4">Rol técnico</div>
            <div className="col-span-3 text-right">Permiso</div>
          </div>

          {filtered.length === 0 ? (
            <p className="py-12 text-center text-xs text-[#71717a]">
              No se encontraron usuarios.
            </p>
          ) : (
            <ul className="divide-y divide-[#202028]">
              {filtered.map((user) => {
                const isSelf = user.id === currentUserId;
                return (
                  <li
                    key={user.id}
                    className="grid grid-cols-12 items-center gap-3 px-5 py-3.5 transition-colors hover:bg-[#19191f]"
                  >
                    <div className="col-span-12 flex min-w-0 items-center gap-3 sm:col-span-5">
                      <Avatar
                        src={user.avatar_url}
                        name={user.display_name || user.username}
                        size="md"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-[#f4f4f5]">
                          {user.display_name || user.username}
                          {isSelf ? (
                            <span className="ml-1.5 text-[11px] text-[#a3e635]">
                              (Tú)
                            </span>
                          ) : null}
                        </p>
                        <p className="truncate text-xs text-[#71717a]">
                          @{user.username}
                        </p>
                      </div>
                    </div>

                    <div className="col-span-6 sm:col-span-4">
                      <CustomSelect
                        size="sm"
                        ariaLabel={`Rol técnico de ${user.username}`}
                        value={user.specialty ?? ''}
                        onChange={(val) =>
                          onChangeSpecialty(user.id, val || null)
                        }
                        options={SPECIALTY_OPTIONS}
                        className="max-w-[200px]"
                      />
                    </div>

                    <div className="col-span-6 flex justify-end sm:col-span-3">
                      <CustomSelect
                        size="sm"
                        ariaLabel={`Permiso de ${user.username}`}
                        value={user.role}
                        disabled={isSelf}
                        onChange={(val) =>
                          onChangeRole(user.id, val as 'admin' | 'member')
                        }
                        options={ROLE_OPTIONS}
                        className="w-32"
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
