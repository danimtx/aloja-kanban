import { FolderKanban, LayoutGrid, Menu, Plus, Users } from 'lucide-react';
import type { Project } from '@aloja/shared';
import { Button } from '@/components/atoms/Button';
import type { ActiveSection } from '@/components/organisms/Sidebar';

interface TopBarProps {
  activeSection: ActiveSection;
  activeProject: Project | null;
  isAdmin: boolean;
  onOpenProjectsView: () => void;
  onNewProject: () => void;
  onNewStory: () => void;
  onToggleMobileMenu: () => void;
}

export function TopBar({
  activeSection,
  activeProject,
  isAdmin,
  onOpenProjectsView,
  onNewProject,
  onNewStory,
  onToggleMobileMenu,
}: TopBarProps) {
  return (
    <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-[#222228] bg-[#0f0f12] px-4 lg:px-6">
      <div className="flex min-w-0 items-center gap-2.5 text-sm">
        <Button
          variant="ghost"
          size="icon"
          onClick={onToggleMobileMenu}
          aria-label="Abrir menú lateral"
          className="lg:hidden"
        >
          <Menu className="h-4 w-4" />
        </Button>

        {activeSection === 'users' ? (
          <>
            <Users className="hidden h-4 w-4 text-[#71717a] sm:block" />
            <span className="font-medium text-[#e4e4e7]">Usuarios y accesos</span>
          </>
        ) : activeSection === 'projects' ? (
          <>
            <FolderKanban className="hidden h-4 w-4 text-[#71717a] sm:block" />
            <span className="font-medium text-[#e4e4e7]">Todos los proyectos</span>
          </>
        ) : (
          <>
            <FolderKanban className="hidden h-4 w-4 text-[#71717a] sm:block" />
            <button
              type="button"
              onClick={onOpenProjectsView}
              className="hidden cursor-pointer text-[#71717a] hover:text-[#f4f4f5] sm:inline"
            >
              Proyectos
            </button>
            {activeProject ? (
              <>
                <span className="hidden text-[#3f3f46] sm:inline">/</span>
                <span className="truncate font-medium text-[#e4e4e7]">
                  {activeProject.name}
                </span>
              </>
            ) : null}
          </>
        )}
      </div>

      <div className="flex items-center gap-2.5">
        {activeSection === 'board' ? (
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={onOpenProjectsView}
              className="hidden sm:inline-flex"
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Ver proyectos
            </Button>
            {activeProject ? (
              <Button variant="primary" size="sm" onClick={onNewStory}>
                <Plus className="h-3.5 w-3.5" />
                Nueva HU
              </Button>
            ) : null}
          </>
        ) : null}

        {activeSection === 'projects' && isAdmin ? (
          <Button variant="primary" size="sm" onClick={onNewProject}>
            <Plus className="h-3.5 w-3.5" />
            Nuevo Proyecto
          </Button>
        ) : null}
      </div>
    </header>
  );
}
