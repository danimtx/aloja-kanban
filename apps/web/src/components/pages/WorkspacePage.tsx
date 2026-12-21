import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, FolderPlus, KanbanSquare, RefreshCw, X } from 'lucide-react';
import type { Profile, Project, Story, StoryPriority } from '@aloja/shared';
import { useAuth } from '@/hooks/useAuth';
import {
  useAllProfiles,
  useBoardColumns,
  useBoardMutations,
  useProjectMembers,
  useProjectRealtime,
  useProjectStories,
  useProjectTags,
  useProjects,
} from '@/hooks/useBoardData';
import { Button } from '@/components/atoms/Button';
import { Spinner } from '@/components/atoms/Spinner';
import { DashboardLayout } from '@/components/templates/DashboardLayout';
import { Sidebar, type ActiveSection } from '@/components/organisms/Sidebar';
import { TopBar } from '@/components/organisms/TopBar';
import {
  ProjectHeader,
  type BoardViewMode,
} from '@/components/organisms/ProjectHeader';
import { KanbanBoard } from '@/components/organisms/KanbanBoard';
import { StoryListView } from '@/components/organisms/StoryListView';
import { StoryDrawer } from '@/components/organisms/StoryDrawer';

const ProjectsView = lazy(() =>
  import('@/components/organisms/ProjectsView').then((m) => ({
    default: m.ProjectsView,
  })),
);
const UsersView = lazy(() =>
  import('@/components/organisms/UsersView').then((m) => ({
    default: m.UsersView,
  })),
);
const ProfileModal = lazy(() =>
  import('@/components/organisms/ProfileModal').then((m) => ({
    default: m.ProfileModal,
  })),
);
const ProjectModal = lazy(() =>
  import('@/components/organisms/ProjectModal').then((m) => ({
    default: m.ProjectModal,
  })),
);
const MembersModal = lazy(() =>
  import('@/components/organisms/MembersModal').then((m) => ({
    default: m.MembersModal,
  })),
);
const ColumnsModal = lazy(() =>
  import('@/components/organisms/ColumnsModal').then((m) => ({
    default: m.ColumnsModal,
  })),
);

const LAST_PROJECT_KEY = 'aloja-kanban:last-project-id';
const SIDEBAR_COLLAPSED_KEY = 'aloja-kanban:sidebar-collapsed';

function readUrlState(): {
  section: ActiveSection;
  projectParam: string | null;
  view: BoardViewMode;
  storyParam: string | null;
} {
  const params = new URLSearchParams(window.location.search);
  const rawSection = params.get('section');
  const section: ActiveSection =
    rawSection === 'projects' || rawSection === 'users' ? rawSection : 'board';
  const rawView = params.get('view');
  const view: BoardViewMode =
    rawView === 'list' || rawView === 'archived' ? rawView : 'board';
  return {
    section,
    projectParam: params.get('project'),
    view,
    storyParam: params.get('story'),
  };
}

export function WorkspacePage() {
  const { profile, signOut } = useAuth();
  const isAdmin = profile?.role === 'admin';

  const initialUrl = useMemo(() => readUrlState(), []);
  const [activeSection, setActiveSection] = useState<ActiveSection>(
    initialUrl.section,
  );
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(
    () => localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === 'true',
  );
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(
    () => initialUrl.projectParam ?? localStorage.getItem(LAST_PROJECT_KEY),
  );
  const [viewMode, setViewMode] = useState<BoardViewMode>(initialUrl.view);
  const [pendingStoryCode, setPendingStoryCode] = useState<string | null>(
    initialUrl.storyParam,
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [onlyMine, setOnlyMine] = useState(false);
  const [filterPriority, setFilterPriority] = useState<StoryPriority | 'all'>('all');
  const [filterAssignee, setFilterAssignee] = useState<string | 'all'>('all');
  const [filterTag, setFilterTag] = useState<string | 'all'>('all');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // Modals & Drawer state
  const [storyDrawerOpen, setStoryDrawerOpen] = useState(false);
  const [editingStoryId, setEditingStoryId] = useState<string | null>(null);
  const [defaultColumnId, setDefaultColumnId] = useState('');
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [membersModalOpen, setMembersModalOpen] = useState(false);
  const [columnsModalOpen, setColumnsModalOpen] = useState(false);

  const isPoppingHistoryRef = useRef(false);

  const projectsQuery = useProjects(Boolean(profile));
  const projects = projectsQuery.data ?? [];

  const activeProject = useMemo(() => {
    if (projects.length === 0) return null;
    if (selectedProjectId) {
      const byIdOrKey = projects.find(
        (p) =>
          p.id === selectedProjectId ||
          p.key.toLowerCase() === selectedProjectId.toLowerCase(),
      );
      if (byIdOrKey) return byIdOrKey;
    }
    return projects[0];
  }, [projects, selectedProjectId]);

  const activeProjectId = activeProject?.id ?? null;

  useEffect(() => {
    if (activeProjectId) {
      localStorage.setItem(LAST_PROJECT_KEY, activeProjectId);
    }
    if (!pendingStoryCode) {
      setStoryDrawerOpen(false);
      setEditingStoryId(null);
    }
  }, [activeProjectId, pendingStoryCode]);

  const toggleSidebarCollapsed = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(next));
      return next;
    });
  };

  // Realtime subscription
  useProjectRealtime(activeProjectId);

  const columnsQuery = useBoardColumns(activeProjectId);
  const storiesQuery = useProjectStories(activeProjectId);
  const tagsQuery = useProjectTags(activeProjectId);
  const membersQuery = useProjectMembers(activeProjectId);
  const allProfilesQuery = useAllProfiles(Boolean(profile));

  const columns = columnsQuery.data ?? [];
  const allStories = storiesQuery.data ?? [];
  const tags = tagsQuery.data ?? [];
  const allProfiles = allProfilesQuery.data ?? [];

  const projectMembers = useMemo<Profile[]>(() => {
    const map = new Map<string, Profile>();
    for (const row of membersQuery.data ?? []) {
      if (row.profile) map.set(row.profile.id, row.profile);
    }
    return Array.from(map.values());
  }, [membersQuery.data]);

  const memberIds = useMemo(
    () => new Set((membersQuery.data ?? []).map((m) => m.user_id)),
    [membersQuery.data],
  );

  // Assignable users: project members (plus admins if no members yet)
  const assignableUsers = useMemo(() => {
    const map = new Map<string, Profile>();
    for (const m of projectMembers) map.set(m.id, m);
    if (map.size === 0) {
      for (const p of allProfiles) {
        if (p.role === 'admin') map.set(p.id, p);
      }
    }
    return Array.from(map.values());
  }, [projectMembers, allProfiles]);

  const mutations = useBoardMutations(activeProjectId);

  const liveEditingStory = useMemo(() => {
    if (!editingStoryId) return null;
    return allStories.find((s) => s.id === editingStoryId) ?? null;
  }, [allStories, editingStoryId]);

  // Open deep-linked story once stories finish loading
  useEffect(() => {
    if (!pendingStoryCode || allStories.length === 0) return;
    const match = allStories.find(
      (s) =>
        s.id === pendingStoryCode ||
        s.code.toLowerCase() === pendingStoryCode.toLowerCase(),
    );
    if (match) {
      setEditingStoryId(match.id);
      setDefaultColumnId(match.column_id);
      setStoryDrawerOpen(true);
    }
    setPendingStoryCode(null);
  }, [pendingStoryCode, allStories]);

  // Sync navigation state to URL query params so Back/Forward and sharing links work
  useEffect(() => {
    if (isPoppingHistoryRef.current) {
      isPoppingHistoryRef.current = false;
      return;
    }
    const params = new URLSearchParams();
    if (activeSection !== 'board') {
      params.set('section', activeSection);
    } else if (activeProject) {
      params.set('project', activeProject.key);
      if (viewMode !== 'board') params.set('view', viewMode);
      if (storyDrawerOpen && liveEditingStory) {
        params.set('story', liveEditingStory.code);
      }
    }
    const nextSearch = params.toString();
    const nextUrl = nextSearch ? `?${nextSearch}` : window.location.pathname;
    const currentUrl = window.location.search || window.location.pathname;
    if (nextUrl !== currentUrl) {
      window.history.pushState(null, '', nextUrl);
    }
  }, [activeSection, activeProject, viewMode, storyDrawerOpen, liveEditingStory]);

  // Handle browser Back / Forward buttons
  useEffect(() => {
    const handlePopState = () => {
      isPoppingHistoryRef.current = true;
      const next = readUrlState();
      setActiveSection(next.section);
      setViewMode(next.view);
      if (next.projectParam) {
        setSelectedProjectId(next.projectParam);
      }
      if (next.storyParam) {
        const match = allStories.find(
          (s) =>
            s.id === next.storyParam ||
            s.code.toLowerCase() === next.storyParam!.toLowerCase(),
        );
        if (match) {
          setEditingStoryId(match.id);
          setStoryDrawerOpen(true);
        } else {
          setPendingStoryCode(next.storyParam);
        }
      } else {
        setStoryDrawerOpen(false);
        setEditingStoryId(null);
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [allStories]);

  const handleMutationError = useCallback((err: unknown, fallback: string) => {
    setActionError(err instanceof Error ? err.message : fallback);
  }, []);

  const myStoriesCount = useMemo(
    () =>
      allStories.filter(
        (s) => !s.archived_at && s.assignee_id === profile?.id,
      ).length,
    [allStories, profile?.id],
  );

  const filteredStories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allStories.filter((story) => {
      const isArchived = Boolean(story.archived_at);
      if (viewMode === 'archived' ? !isArchived : isArchived) return false;
      if (onlyMine && story.assignee_id !== profile?.id) return false;
      if (filterPriority !== 'all' && story.priority !== filterPriority) return false;
      if (filterAssignee === 'unassigned' && story.assignee_id) return false;
      if (
        filterAssignee !== 'all' &&
        filterAssignee !== 'unassigned' &&
        story.assignee_id !== filterAssignee
      ) {
        return false;
      }
      if (
        filterTag !== 'all' &&
        !(story.tags ?? []).some((t) => t.id === filterTag)
      ) {
        return false;
      }
      if (q) {
        const hay = `${story.code} ${story.title} ${story.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    allStories,
    viewMode,
    onlyMine,
    profile?.id,
    filterPriority,
    filterAssignee,
    filterTag,
    searchQuery,
  ]);

  const storyCountByColumn = useMemo(() => {
    const counts = new Map<string, number>();
    for (const s of allStories) {
      counts.set(s.column_id, (counts.get(s.column_id) ?? 0) + 1);
    }
    return counts;
  }, [allStories]);

  const openNewStoryDrawer = (colId?: string) => {
    setEditingStoryId(null);
    setDefaultColumnId(colId || columns[0]?.id || '');
    setStoryDrawerOpen(true);
  };

  const openEditStoryDrawer = (story: Story) => {
    setEditingStoryId(story.id);
    setDefaultColumnId(story.column_id);
    setStoryDrawerOpen(true);
  };

  const openNewProjectModal = () => {
    setEditingProject(null);
    setProjectModalOpen(true);
  };

  const openEditProjectModal = (project: Project) => {
    setEditingProject(project);
    setProjectModalOpen(true);
  };

  if (!profile) return null;

  return (
    <DashboardLayout
      mobileMenuOpen={mobileMenuOpen}
      onCloseMobileMenu={() => setMobileMenuOpen(false)}
      sidebar={
        <Sidebar
          profile={profile}
          projects={projects}
          activeSection={activeSection}
          activeProjectId={activeProjectId}
          projectMembers={projectMembers}
          collapsed={sidebarCollapsed}
          onToggleCollapse={toggleSidebarCollapsed}
          onOpenProjectsView={() => {
            setActiveSection('projects');
            setMobileMenuOpen(false);
          }}
          onSelectProject={(id) => {
            setSelectedProjectId(id);
            setActiveSection('board');
            setMobileMenuOpen(false);
          }}
          onOpenUsersView={() => {
            setActiveSection('users');
            setMobileMenuOpen(false);
          }}
          onOpenProfileModal={() => {
            setProfileModalOpen(true);
            setMobileMenuOpen(false);
          }}
          onSignOut={() => void signOut()}
        />
      }
      topbar={
        <TopBar
          activeSection={activeSection}
          activeProject={activeProject}
          isAdmin={Boolean(isAdmin)}
          onOpenProjectsView={() => setActiveSection('projects')}
          onNewProject={openNewProjectModal}
          onNewStory={() => openNewStoryDrawer()}
          onToggleMobileMenu={() => setMobileMenuOpen((v) => !v)}
        />
      }
      overlay={
        activeProject ? (
          <StoryDrawer
            open={storyDrawerOpen}
            onClose={() => {
              setStoryDrawerOpen(false);
              setEditingStoryId(null);
            }}
            projectId={activeProject.id}
            currentUserId={profile.id}
            story={liveEditingStory}
            defaultColumnId={defaultColumnId}
            columns={columns}
            members={assignableUsers}
            tags={tags}
            onCreateStory={(input) => mutations.saveStory.mutateAsync(input)}
            onPatchStory={(input) => mutations.patchStory.mutateAsync(input)}
            onSyncTags={(input) => mutations.syncStoryTags.mutateAsync(input)}
            onCreateTag={(input) => mutations.createTag.mutateAsync(input)}
            onUploadAttachment={(input) => mutations.uploadAttachment.mutateAsync(input)}
            onDeleteAttachment={(att) => mutations.deleteAttachment.mutateAsync(att)}
            onToggleArchive={(id, archive) =>
              mutations.toggleArchiveStory.mutateAsync({ id, archive })
            }
            onDeleteStory={(id) => mutations.deleteStory.mutateAsync(id)}
            onStoryCreated={(createdId) => {
              setEditingStoryId(createdId);
            }}
          />
        ) : null
      }
    >
      {actionError ? (
        <div
          role="alert"
          className="mx-4 mt-3 flex items-center justify-between gap-3 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200 lg:mx-6"
        >
          <span className="flex min-w-0 items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
            <span className="truncate">{actionError}</span>
          </span>
          <button
            type="button"
            onClick={() => setActionError(null)}
            aria-label="Cerrar mensaje de error"
            className="shrink-0 cursor-pointer rounded p-0.5 text-red-300/80 transition-colors hover:text-red-100"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : null}

      {projectsQuery.isLoading ? (
        <div className="flex flex-1 items-center justify-center">
          <Spinner className="h-7 w-7" />
        </div>
      ) : projectsQuery.isError ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-red-500/25 bg-red-500/10 text-red-400">
            <AlertCircle className="h-6 w-6" />
          </div>
          <div className="max-w-sm space-y-1">
            <h2 className="text-base font-semibold text-[#f4f4f5]">
              No se pudieron cargar los proyectos
            </h2>
            <p className="text-xs text-[#a1a1aa]">
              {projectsQuery.error instanceof Error
                ? projectsQuery.error.message
                : 'Verifica tu conexión o vuelve a intentarlo.'}
            </p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void projectsQuery.refetch()}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Reintentar
          </Button>
        </div>
      ) : activeSection === 'users' && isAdmin ? (
        <Suspense
          fallback={
            <div className="flex flex-1 items-center justify-center">
              <Spinner className="h-6 w-6" />
            </div>
          }
        >
          <UsersView
            currentUserId={profile.id}
            profiles={allProfiles}
            onChangeRole={(userId, role) =>
              mutations.updateUserRole.mutate(
                { userId, role },
                {
                  onError: (err) =>
                    handleMutationError(err, 'No se pudo actualizar el permiso'),
                },
              )
            }
            onChangeSpecialty={(userId, specialty) =>
              mutations.updateUserSpecialty.mutate(
                { userId, specialty },
                {
                  onError: (err) =>
                    handleMutationError(err, 'No se pudo actualizar el rol técnico'),
                },
              )
            }
          />
        </Suspense>
      ) : activeSection === 'projects' ? (
        <Suspense
          fallback={
            <div className="flex flex-1 items-center justify-center">
              <Spinner className="h-6 w-6" />
            </div>
          }
        >
          <ProjectsView
            projects={projects}
            isAdmin={Boolean(isAdmin)}
            onSelectProject={(id) => {
              setSelectedProjectId(id);
              setActiveSection('board');
            }}
            onNewProject={openNewProjectModal}
            onEditProject={openEditProjectModal}
            onDeleteProject={async (id) => {
              await mutations.deleteProject.mutateAsync(id);
              if (selectedProjectId === id) {
                setSelectedProjectId(null);
              }
            }}
          />
        </Suspense>
      ) : !activeProject ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#26262e] bg-[#16161b] text-[#a3e635]">
            <KanbanSquare className="h-7 w-7" />
          </div>
          <div className="max-w-sm space-y-1">
            <h2 className="text-lg font-semibold text-[#f4f4f5]">
              {isAdmin
                ? 'Crea tu primer tablero Kanban'
                : 'Aún no tienes proyectos asignados'}
            </h2>
            <p className="text-xs text-[#a1a1aa]">
              {isAdmin
                ? 'Organiza Historias de Usuario, columnas personalizadas y colabora con tu equipo y agentes IA.'
                : 'Pide a un administrador que te asigne a un proyecto para comenzar.'}
            </p>
          </div>
          {isAdmin ? (
            <Button variant="primary" onClick={openNewProjectModal}>
              <FolderPlus className="h-4 w-4" />
              Crear primer proyecto
            </Button>
          ) : null}
        </div>
      ) : (
        <>
          <ProjectHeader
            project={activeProject}
            members={projectMembers}
            tags={tags}
            isAdmin={Boolean(isAdmin)}
            viewMode={viewMode}
            onViewModeChange={setViewMode}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            onlyMine={onlyMine}
            myStoriesCount={myStoriesCount}
            onToggleOnlyMine={() => setOnlyMine((v) => !v)}
            filterPriority={filterPriority}
            onFilterPriorityChange={setFilterPriority}
            filterAssignee={filterAssignee}
            onFilterAssigneeChange={setFilterAssignee}
            filterTag={filterTag}
            onFilterTagChange={setFilterTag}
            onOpenMembers={() => setMembersModalOpen(true)}
            onOpenColumns={() => setColumnsModalOpen(true)}
          />

          {columnsQuery.isLoading || storiesQuery.isLoading ? (
            <div className="flex flex-1 items-center justify-center">
              <Spinner className="h-6 w-6" />
            </div>
          ) : columnsQuery.isError || storiesQuery.isError ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-red-500/25 bg-red-500/10 text-red-400">
                <AlertCircle className="h-6 w-6" />
              </div>
              <div className="max-w-sm space-y-1">
                <h2 className="text-base font-semibold text-[#f4f4f5]">
                  No se pudo cargar el tablero
                </h2>
                <p className="text-xs text-[#a1a1aa]">
                  {(columnsQuery.error instanceof Error && columnsQuery.error.message) ||
                    (storiesQuery.error instanceof Error && storiesQuery.error.message) ||
                    'Ocurrió un error al consultar las columnas e historias.'}
                </p>
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  void columnsQuery.refetch();
                  void storiesQuery.refetch();
                }}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Reintentar
              </Button>
            </div>
          ) : viewMode === 'board' ? (
            <KanbanBoard
              columns={columns}
              stories={filteredStories}
              selectedStoryId={storyDrawerOpen ? editingStoryId : null}
              onAddStory={openNewStoryDrawer}
              onSelectStory={openEditStoryDrawer}
              onMoveStory={(storyId, columnId, position) =>
                mutations.moveStory.mutate(
                  { storyId, columnId, position },
                  {
                    onError: (err) =>
                      handleMutationError(err, 'No se pudo mover la Historia de Usuario'),
                  },
                )
              }
            />
          ) : (
            <StoryListView
              stories={filteredStories}
              columns={columns}
              selectedStoryId={storyDrawerOpen ? editingStoryId : null}
              emptyMessage={
                viewMode === 'archived'
                  ? 'No hay Historias de Usuario archivadas'
                  : 'No hay Historias de Usuario que coincidan con los filtros'
              }
              onSelectStory={openEditStoryDrawer}
            />
          )}
        </>
      )}

      <Suspense fallback={null}>
        {profileModalOpen ? (
          <ProfileModal
            open={profileModalOpen}
            onClose={() => setProfileModalOpen(false)}
          />
        ) : null}

        {isAdmin ? (
          <>
            {projectModalOpen ? (
              <ProjectModal
                open={projectModalOpen}
                onClose={() => setProjectModalOpen(false)}
                project={editingProject}
                onSubmit={async (input) => {
                  if (input.id) {
                    await mutations.updateProject.mutateAsync({
                      id: input.id,
                      name: input.name,
                      key: input.key,
                      description: input.description,
                      color: input.color,
                    });
                  } else {
                    const created = await mutations.createProject.mutateAsync({
                      name: input.name,
                      key: input.key,
                      description: input.description,
                      color: input.color,
                      created_by: profile.id,
                      includeCreator: input.includeCreator,
                    });
                    setSelectedProjectId(created.id);
                    setActiveSection('board');
                  }
                }}
              />
            ) : null}

            {membersModalOpen ? (
              <MembersModal
                open={membersModalOpen}
                onClose={() => setMembersModalOpen(false)}
                project={activeProject}
                allProfiles={allProfiles}
                memberIds={memberIds}
                onAddMember={(userId) => {
                  if (activeProject) {
                    mutations.addMember.mutate(
                      { pId: activeProject.id, userId },
                      {
                        onError: (err) =>
                          handleMutationError(err, 'No se pudo agregar al miembro'),
                      },
                    );
                  }
                }}
                onRemoveMember={(userId) => {
                  if (activeProject) {
                    mutations.removeMember.mutate(
                      { pId: activeProject.id, userId },
                      {
                        onError: (err) =>
                          handleMutationError(err, 'No se pudo quitar al miembro'),
                      },
                    );
                  }
                }}
              />
            ) : null}
          </>
        ) : null}

        {activeProject && columnsModalOpen ? (
          <ColumnsModal
            open={columnsModalOpen}
            onClose={() => setColumnsModalOpen(false)}
            columns={columns}
            storyCountByColumn={storyCountByColumn}
            onCreateColumn={async (input) => {
              await mutations.createColumn.mutateAsync({
                ...input,
                project_id: activeProject.id,
              });
            }}
            onUpdateColumn={async (input) => {
              await mutations.updateColumn.mutateAsync({
                ...input,
                project_id: activeProject.id,
              });
            }}
            onDeleteColumn={async (id) => {
              await mutations.deleteColumn.mutateAsync({
                id,
                project_id: activeProject.id,
              });
            }}
          />
        ) : null}
      </Suspense>
    </DashboardLayout>
  );
}
