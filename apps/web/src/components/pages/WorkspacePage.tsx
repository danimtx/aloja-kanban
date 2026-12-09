import { useEffect, useMemo, useState } from 'react';
import { FolderPlus, KanbanSquare } from 'lucide-react';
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
import { ProjectsView } from '@/components/organisms/ProjectsView';
import { UsersView } from '@/components/organisms/UsersView';
import { StoryDrawer } from '@/components/organisms/StoryDrawer';
import { ProfileModal } from '@/components/organisms/ProfileModal';
import { ProjectModal } from '@/components/organisms/ProjectModal';
import { MembersModal } from '@/components/organisms/MembersModal';
import { ColumnsModal } from '@/components/organisms/ColumnsModal';

const LAST_PROJECT_KEY = 'aloja-kanban:last-project-id';
const SIDEBAR_COLLAPSED_KEY = 'aloja-kanban:sidebar-collapsed';

export function WorkspacePage() {
  const { profile, signOut } = useAuth();
  const isAdmin = profile?.role === 'admin';

  const [activeSection, setActiveSection] = useState<ActiveSection>('board');
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(
    () => localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === 'true',
  );
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(() =>
    localStorage.getItem(LAST_PROJECT_KEY),
  );
  const [viewMode, setViewMode] = useState<BoardViewMode>('board');
  const [searchQuery, setSearchQuery] = useState('');
  const [onlyMine, setOnlyMine] = useState(false);
  const [filterPriority, setFilterPriority] = useState<StoryPriority | 'all'>('all');
  const [filterAssignee, setFilterAssignee] = useState<string | 'all'>('all');
  const [filterTag, setFilterTag] = useState<string | 'all'>('all');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Modals & Drawer state
  const [storyDrawerOpen, setStoryDrawerOpen] = useState(false);
  const [editingStoryId, setEditingStoryId] = useState<string | null>(null);
  const [defaultColumnId, setDefaultColumnId] = useState('');
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [membersModalOpen, setMembersModalOpen] = useState(false);
  const [columnsModalOpen, setColumnsModalOpen] = useState(false);

  const projectsQuery = useProjects(Boolean(profile));
  const projects = projectsQuery.data ?? [];

  const activeProject = useMemo(() => {
    if (projects.length === 0) return null;
    return projects.find((p) => p.id === selectedProjectId) ?? projects[0];
  }, [projects, selectedProjectId]);

  const activeProjectId = activeProject?.id ?? null;

  useEffect(() => {
    if (activeProjectId) {
      localStorage.setItem(LAST_PROJECT_KEY, activeProjectId);
    }
    setStoryDrawerOpen(false);
    setEditingStoryId(null);
  }, [activeProjectId]);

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
      {projectsQuery.isLoading ? (
        <div className="flex flex-1 items-center justify-center">
          <Spinner className="h-7 w-7" />
        </div>
      ) : activeSection === 'users' && isAdmin ? (
        <UsersView
          currentUserId={profile.id}
          profiles={allProfiles}
          onChangeRole={(userId, role) =>
            mutations.updateUserRole.mutate({ userId, role })
          }
          onChangeSpecialty={(userId, specialty) =>
            mutations.updateUserSpecialty.mutate({ userId, specialty })
          }
        />
      ) : activeSection === 'projects' ? (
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
          ) : viewMode === 'board' ? (
            <KanbanBoard
              columns={columns}
              stories={filteredStories}
              selectedStoryId={storyDrawerOpen ? editingStoryId : null}
              onAddStory={openNewStoryDrawer}
              onSelectStory={openEditStoryDrawer}
              onMoveStory={(storyId, columnId, position) =>
                mutations.moveStory.mutate({ storyId, columnId, position })
              }
            />
          ) : (
            <StoryListView
              stories={filteredStories}
              columns={columns}
              selectedStoryId={storyDrawerOpen ? editingStoryId : null}
              emptyMessage={
                viewMode === 'archived'
                  ? 'No hay Historias de Usuario archivadas.'
                  : 'No hay Historias de Usuario que coincidan con los filtros.'
              }
              onSelectStory={openEditStoryDrawer}
            />
          )}
        </>
      )}

      <ProfileModal
        open={profileModalOpen}
        onClose={() => setProfileModalOpen(false)}
      />

      {isAdmin ? (
        <>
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

          <MembersModal
            open={membersModalOpen}
            onClose={() => setMembersModalOpen(false)}
            project={activeProject}
            allProfiles={allProfiles}
            memberIds={memberIds}
            onAddMember={(userId) => {
              if (activeProject) {
                mutations.addMember.mutate({ pId: activeProject.id, userId });
              }
            }}
            onRemoveMember={(userId) => {
              if (activeProject) {
                mutations.removeMember.mutate({ pId: activeProject.id, userId });
              }
            }}
          />

          {activeProject ? (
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
        </>
      ) : null}
    </DashboardLayout>
  );
}
