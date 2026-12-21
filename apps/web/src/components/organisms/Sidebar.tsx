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
      className={`flex h-full shrink-0 flex-col border-r border-white/[0.07] bg-[#121215] ${
        collapsed ? 'w-16' : 'w-64'
      }`}
    >
      {/* Workspace Brand + Collapse Toggle */}
      <div
        className={`flex h-14 items-center border-b border-white/[0.07] ${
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
      <div className="flex-1 overflow-y-auto px-3 py-4">
        {!collapsed ? (
          <p className="mb-2 px-2 text-xs font-medium text-[#787882]">
            Menú principal
          </p>
        ) : null}

        {/* Projects Section */}
        <div className="mb-1">
          <button
            type="button"
            onClick={onOpenProjectsView}
            title="Proyectos"
            className={`flex h-8 w-full cursor-pointer items-center rounded-lg px-2 text-xs font-medium transition-colors duration-150 ${
              collapsed ? 'justify-center' : 'justify-between'
            } ${
              activeSection === 'projects'
                ? 'bg-[#1e1e24] text-[#f4f4f5] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]'
                : 'text-[#d4d4d8] hover:bg-[#1a1a1f] hover:text-[#f4f4f5]'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <FolderKanban
                className={`h-4 w-4 shrink-0 ${
                  activeSection === 'projects' ? 'text-[#a3e635]' : 'text-[#787882]'
                }`}
              />
              {!collapsed ? <span>Proyectos</span> : null}
            </span>
            {!collapsed ? (
              <span className="font-mono text-[11px] tabular-nums text-[#787882]">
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
                  : 'mt-1.5 ml-3 space-y-0.5 border-l border-white/[0.07] pl-2.5'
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
                      className={`flex cursor-pointer items-center gap-2 rounded-lg text-left text-xs transition-colors duration-150 ${
                        collapsed
                          ? 'h-9 w-9 justify-center p-0'
                          : 'h-8 w-full px-2'
                      } ${
                        active
                          ? 'bg-[#1e1e24] font-medium text-[#f4f4f5] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]'
                          : 'text-[#a1a1aa] hover:bg-[#18181d] hover:text-[#f4f4f5]'
                      }`}
                    >
                      <ProjectBadge projectKey={project.key} color={project.color} />
                      {!collapsed ? (
                        <span className="min-w-0 flex-1 truncate">{project.name}</span>
                      ) : null}
                      {!collapsed && active ? (
                        <span
                          className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#a3e635]"
                          aria-hidden="true"
                        />
                      ) : null}
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : !collapsed ? (
            <p className="mt-1.5 ml-5 text-xs text-[#787882]">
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
            className={`mt-1 flex h-8 w-full cursor-pointer items-center gap-2.5 rounded-lg px-2 text-xs font-medium transition-colors duration-150 ${
              collapsed ? 'justify-center' : ''
            } ${
              activeSection === 'users'
                ? 'bg-[#1e1e24] text-[#f4f4f5] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]'
                : 'text-[#a1a1aa] hover:bg-[#1a1a1f] hover:text-[#f4f4f5]'
            }`}
          >
            <Users
              className={`h-4 w-4 shrink-0 ${
                activeSection === 'users' ? 'text-[#a3e635]' : 'text-[#787882]'
              }`}
            />
            {!collapsed ? <span>Usuarios y accesos</span> : null}
          </button>
        ) : null}

        {/* Core Team (only when expanded and viewing a board with members) */}
        {!collapsed && activeSection === 'board' && projectMembers.length > 0 ? (
          <div className="mt-6 border-t border-white/[0.07] pt-4">
            <p className="mb-2 px-2 text-xs font-medium text-[#787882]">
              Equipo del proyecto
            </p>
            <ul className="space-y-1">
              {projectMembers.map((member) => (
                <li
                  key={member.id}
                  className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-xs text-[#d4d4d8]"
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
                    <p className="truncate text-[11px] text-[#787882]">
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
      <div className="border-t border-white/[0.07] p-3">
        {collapsed ? (
          <div className="flex flex-col items-center gap-2">
            <button
              type="button"
              onClick={onOpenProfileModal}
              title={`${profile.display_name || profile.username} — Editar perfil`}
              className="cursor-pointer rounded-full ring-1 ring-transparent transition-colors duration-150 hover:ring-white/20"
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
              className="cursor-pointer rounded-lg p-1.5 text-[#787882] transition-colors duration-150 hover:bg-[#1e1e24] hover:text-red-400"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.06] bg-[#16161a] p-2">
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
                <p className="truncate text-xs font-medium text-[#f4f4f5]">
                  {profile.display_name || profile.username}
                </p>
                <p className="truncate text-[11px] text-[#787882]">
                  {profile.specialty || `@${profile.username}`}
                </p>
              </div>
            </button>
            <button
              type="button"
              onClick={onSignOut}
              title="Cerrar sesión"
              aria-label="Cerrar sesión"
              className="cursor-pointer rounded-lg p-1.5 text-[#787882] transition-colors duration-150 hover:bg-[#1e1e24] hover:text-red-400"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}
