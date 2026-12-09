import { useState } from 'react';
import { ArrowRight, FolderPlus, Pencil, Trash2 } from 'lucide-react';
import type { Project } from '@aloja/shared';
import { Button } from '@/components/atoms/Button';
import { Modal } from '@/components/atoms/Modal';
import { ProjectBadge } from '@/components/molecules/ProjectBadge';

interface ProjectsViewProps {
  projects: Project[];
  isAdmin: boolean;
  onSelectProject: (projectId: string) => void;
  onNewProject: () => void;
  onEditProject: (project: Project) => void;
  onDeleteProject: (projectId: string) => Promise<void>;
}

export function ProjectsView({
  projects,
  isAdmin,
  onSelectProject,
  onNewProject,
  onEditProject,
  onDeleteProject,
}: ProjectsViewProps) {
  const [confirmDelete, setConfirmDelete] = useState<Project | null>(null);
  const [deleting, setDeleting] = useState(false);

  const handleConfirmDelete = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      await onDeleteProject(confirmDelete.id);
      setConfirmDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto px-4 py-6 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-[#f4f4f5]">
              Proyectos
            </h1>
            <p className="mt-1 text-xs text-[#a1a1aa]">
              {isAdmin
                ? 'Administra tus tableros, edita detalles o elimina proyectos completos.'
                : 'Selecciona un proyecto asignado para abrir su tablero Kanban.'}
            </p>
          </div>

          {isAdmin ? (
            <Button variant="primary" onClick={onNewProject}>
              <FolderPlus className="h-4 w-4" />
              Nuevo Proyecto
            </Button>
          ) : null}
        </div>

        {projects.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#2a2a33] bg-[#131317] px-6 py-16 text-center">
            <p className="text-sm font-medium text-[#e4e4e7]">
              {isAdmin
                ? 'Todavía no has creado ningún proyecto.'
                : 'Aún no tienes proyectos asignados.'}
            </p>
            <p className="mt-1 text-xs text-[#71717a]">
              {isAdmin
                ? 'Crea tu primer proyecto para comenzar a gestionar Historias de Usuario.'
                : 'Pide a un administrador que te agregue a un proyecto.'}
            </p>
            {isAdmin ? (
              <Button
                variant="primary"
                className="mt-4"
                onClick={onNewProject}
              >
                <FolderPlus className="h-4 w-4" />
                Crear proyecto
              </Button>
            ) : null}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {projects.map((project) => (
              <article
                key={project.id}
                className="group flex flex-col justify-between rounded-2xl border border-[#25252e] bg-[#16161b] p-5 transition-colors hover:border-[#363642] hover:bg-[#1a1a20]"
              >
                <div>
                  <div className="mb-3 flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-3">
                      <ProjectBadge
                        projectKey={project.key}
                        color={project.color}
                        size="md"
                      />
                      <div className="min-w-0">
                        <h2 className="truncate text-sm font-semibold text-[#f4f4f5]">
                          {project.name}
                        </h2>
                        <span className="font-mono text-[11px] text-[#71717a]">
                          {project.key}
                        </span>
                      </div>
                    </div>

                    {isAdmin ? (
                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => onEditProject(project)}
                          aria-label={`Editar ${project.name}`}
                          title="Editar proyecto"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setConfirmDelete(project)}
                          aria-label={`Eliminar ${project.name}`}
                          title="Eliminar proyecto"
                          className="hover:text-red-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    ) : null}
                  </div>

                  <p className="line-clamp-2 min-h-[34px] text-xs leading-relaxed text-[#a1a1aa]">
                    {project.description || 'Sin descripción.'}
                  </p>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-[#24242d] pt-3.5">
                  <span className="text-[11px] text-[#71717a]">
                    {project.story_counter} HU(s) creadas
                  </span>
                  <button
                    type="button"
                    onClick={() => onSelectProject(project.id)}
                    className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-[#a3e635] transition-transform group-hover:translate-x-0.5"
                  >
                    Abrir tablero
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {/* Delete confirmation modal */}
      <Modal
        open={Boolean(confirmDelete)}
        onClose={() => !deleting && setConfirmDelete(null)}
        title="Eliminar proyecto"
        subtitle="Esta acción es irreversible."
        maxWidthClass="w-[min(92vw,440px)]"
      >
        <div className="space-y-4">
          <p className="text-xs leading-relaxed text-[#d4d4d8]">
            ¿Seguro que deseas eliminar{' '}
            <strong className="text-[#f4f4f5]">{confirmDelete?.name}</strong>? Se
            borrarán permanentemente todas sus columnas, Historias de Usuario,
            etiquetas y capturas adjuntas.
          </p>
          <div className="flex justify-end gap-2">
            <Button
              variant="ghost"
              disabled={deleting}
              onClick={() => setConfirmDelete(null)}
            >
              Cancelar
            </Button>
            <Button
              variant="danger"
              disabled={deleting}
              onClick={handleConfirmDelete}
            >
              {deleting ? 'Eliminando...' : 'Sí, eliminar todo'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
