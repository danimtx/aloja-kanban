import {
  FolderKanban,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Users,
} from 'lucide-react';
import type { Profile, Project } from '@aloja/shared';
import { AlojaLogo } from '@/components/atoms/AlojaLogo';
import { Avatar } from '@/components/atoms/Avatar';
import { ProjectBadge } from '@/components/molecules/ProjectBadge';

export type ActiveSection = 'board' | 'projects' | 'users';

interface SidebarProps {
  profile: Profile;
  projects: Project[];
  activeSection: ActiveSection;
  activeProjectId: string | null;
  projectMembers: Profile[];
  collapsed: boolean;
  onToggleCollapse: () => void;
  onOpenProjectsView: () => void;
  onSelectProject: (projectId: string) => void;
  onOpenUsersView: () => void;
  onOpenProfileModal: () => void;
  onSignOut: () => void;
}

export function Sidebar({
  profile,
  projects,
  activeSection,
  activeProjectId,
  projectMembers,
  collapsed,
  onToggleCollapse,
  onOpenProjectsView,
  onSelectProject,
  onOpenUsersView,
  onOpenProfileModal,
  onSignOut,
}: SidebarProps) {
  const isAdmin = profile.role === 'admin';

  return (
    <aside
      className={`flex h-full shrink-0 flex-col border-r border-[#222228] bg-[#121215] transition-[width] duration-200 ${
        collapsed ? 'w-[68px]' : 'w-64'
      }`}
    >
      {/* Workspace Brand + Collapse Toggle */}
      <div
        className={`flex h-14 items-center border-b border-[#1f1f25] ${
          collapsed ? 'justify-center px-2' : 'justify-between px-4'
        }`}
      >
        {collapsed ? (
          <button
            type="button"
            onClick={onToggleCollapse}
            title="Expandir menú"
            aria-label="Expandir menú lateral"
            className="group relative flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg transition-colors hover:bg-[#1d1d22]"
          >
            <span className="transition-opacity duration-150 group-hover:opacity-0 group-focus-visible:opacity-0">
              <AlojaLogo className="h-8 w-8" />
            </span>
            <PanelLeftOpen className="pointer-events-none absolute h-4 w-4 text-[#a3e635] opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100" />
          </button>
        ) : (
          <>
            <div className="flex min-w-0 items-center gap-2.5">
              <AlojaLogo className="h-8 w-8" />
              <div className="min-w-0 leading-tight">
                <p className="truncate text-sm font-semibold text-[#f4f4f5]">
                  Aloja Kanban
                </p>
                <p className="truncate text-[11px] text-[#71717a]">
                  {isAdmin ? 'Administrador' : 'Miembro'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onToggleCollapse}
              title="Contraer menú"
              aria-label="Contraer menú lateral"
              className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[#8e8e98] transition-colors hover:bg-[#1d1d22] hover:text-[#f4f4f5]"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          </>
        )}
      </div>

      {/* Main Navigation */}
      <div className="flex-1 overflow-y-auto px-2.5 py-3">
        {!collapsed ? (
          <p className="mb-2 px-2 text-[10px] font-semibold tracking-wider text-[#52525b] uppercase">
            Menú principal
          </p>
        ) : null}

        {/* Projects Section */}
        <div className="mb-2">
          <button
            type="button"
            onClick={onOpenProjectsView}
            title="Proyectos"
            className={`flex w-full cursor-pointer items-center rounded-lg px-2.5 py-2 text-xs font-medium transition-colors ${
              collapsed ? 'justify-center' : 'justify-between'
            } ${
              activeSection === 'projects'
                ? 'bg-[#a3e635]/15 text-[#a3e635]'
                : 'bg-[#19191e] text-[#f4f4f5] hover:bg-[#222229]'
            }`}
          >
            <span className="flex items-center gap-2">
              <FolderKanban className="h-4 w-4 shrink-0" />
              {!collapsed ? <span>Proyectos</span> : null}
            </span>
            {!collapsed ? (
              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#a3e635] px-1.5 text-[10px] font-bold text-[#0d0d0f]">
                {projects.length}
              </span>
            ) : null}
          </button>

          {/* Project list */}
          {projects.length > 0 ? (
            <ul
              className={
                collapsed
                  ? 'mt-2 flex flex-col items-center gap-1.5'
                  : 'mt-1.5 ml-3 space-y-0.5 border-l border-[#24242b] pl-2.5'
              }
            >
              {projects.map((project) => {
                const active =
                  activeSection === 'board' && project.id === activeProjectId;
                return (
                  <li key={project.id} className={collapsed ? '' : 'w-full'}>
                    <button
                      type="button"
                      onClick={() => onSelectProject(project.id)}
                      title={`${project.name} (${project.key})`}
                      className={`flex cursor-pointer items-center gap-2 rounded-lg text-left text-xs transition-colors ${
                        collapsed
                          ? 'h-9 w-9 justify-center p-0'
                          : 'w-full px-2 py-1.5'
                      } ${
                        active
                          ? 'bg-[#1d1d23] font-semibold text-[#a3e635] ring-1 ring-[#a3e635]/30'
                          : 'text-[#a1a1aa] hover:bg-[#19191f] hover:text-[#f4f4f5]'
                      }`}
                    >
                      <ProjectBadge projectKey={project.key} color={project.color} />
                      {!collapsed ? (
                        <span className="truncate">{project.name}</span>
                      ) : null}
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : !collapsed ? (
            <p className="mt-1.5 ml-5 text-xs text-[#71717a]">
              Sin proyectos asignados
            </p>
          ) : null}
        </div>

        {/* Admin: Users & Access View */}
        {isAdmin ? (
          <button
            type="button"
            onClick={onOpenUsersView}
            title="Usuarios y accesos"
            className={`mt-1 flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium transition-colors ${
              collapsed ? 'justify-center' : ''
            } ${
              activeSection === 'users'
                ? 'bg-[#a3e635]/15 text-[#a3e635]'
                : 'text-[#a1a1aa] hover:bg-[#19191f] hover:text-[#f4f4f5]'
            }`}
          >
            <Users className="h-4 w-4 shrink-0" />
            {!collapsed ? <span>Usuarios y accesos</span> : null}
          </button>
        ) : null}

        {/* Core Team (only when expanded and viewing a board with members) */}
        {!collapsed && activeSection === 'board' && projectMembers.length > 0 ? (
          <div className="mt-4 border-t border-[#1f1f25] pt-4">
            <p className="mb-2.5 px-2 text-[10px] font-semibold tracking-wider text-[#52525b] uppercase">
              Equipo del proyecto
            </p>
            <ul className="space-y-1.5 px-1">
              {projectMembers.map((member) => (
                <li
                  key={member.id}
                  className="flex items-center gap-2.5 rounded-lg px-1.5 py-1 text-xs text-[#d4d4d8]"
                >
                  <Avatar
                    src={member.avatar_url}
                    name={member.display_name || member.username}
                    size="xs"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-[#e4e4e7]">
                      {member.display_name || member.username}
                    </p>
                    <p className="truncate text-[10px] text-[#71717a]">
                      {member.specialty || `@${member.username}`}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>

      {/* Bottom Profile Card */}
      <div className="border-t border-[#1f1f25] p-2.5">
        {collapsed ? (
          <div className="flex flex-col items-center gap-2">
            <button
              type="button"
              onClick={onOpenProfileModal}
              title={`${profile.display_name || profile.username} — Editar perfil`}
              className="cursor-pointer rounded-full transition-transform hover:scale-105"
            >
              <Avatar
                src={profile.avatar_url}
                name={profile.display_name || profile.username}
                size="md"
              />
            </button>
            <button
              type="button"
              onClick={onSignOut}
              title="Cerrar sesión"
              aria-label="Cerrar sesión"
              className="cursor-pointer rounded-lg p-1.5 text-[#71717a] transition-colors hover:bg-[#23232a] hover:text-red-400"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2 rounded-xl bg-[#17171c] p-2">
            <button
              type="button"
              onClick={onOpenProfileModal}
              title="Editar mi perfil"
              className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 text-left"
            >
              <Avatar
                src={profile.avatar_url}
                name={profile.display_name || profile.username}
                size="md"
              />
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-[#f4f4f5]">
                  {profile.display_name || profile.username}
                </p>
                <p className="truncate text-[11px] text-[#71717a]">
                  {profile.specialty || `@${profile.username}`}
                </p>
              </div>
            </button>
            <button
              type="button"
              onClick={onSignOut}
              title="Cerrar sesión"
              aria-label="Cerrar sesión"
              className="cursor-pointer rounded-lg p-1.5 text-[#71717a] transition-colors hover:bg-[#23232a] hover:text-red-400"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}
