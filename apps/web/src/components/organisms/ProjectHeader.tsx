import {
  Archive,
  CheckSquare,
  LayoutGrid,
  List,
  Lock,
  SlidersHorizontal,
} from 'lucide-react';
import {
  PRIORITY_CONFIG,
  type Profile,
  type Project,
  type StoryPriority,
  type Tag,
} from '@aloja/shared';
import { Button } from '@/components/atoms/Button';
import { CustomSelect, type SelectOption } from '@/components/atoms/CustomSelect';
import { AvatarGroup } from '@/components/molecules/AvatarGroup';
import { ProjectBadge } from '@/components/molecules/ProjectBadge';
import { SearchInput } from '@/components/molecules/SearchInput';

export type BoardViewMode = 'board' | 'list' | 'archived';

interface ProjectHeaderProps {
  project: Project;
  members: Profile[];
  tags: Tag[];
  isAdmin: boolean;
  viewMode: BoardViewMode;
  onViewModeChange: (mode: BoardViewMode) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onlyMine: boolean;
  myStoriesCount: number;
  onToggleOnlyMine: () => void;
  filterPriority: StoryPriority | 'all';
  onFilterPriorityChange: (p: StoryPriority | 'all') => void;
  filterAssignee: string | 'all';
  onFilterAssigneeChange: (id: string | 'all') => void;
  filterTag: string | 'all';
  onFilterTagChange: (id: string | 'all') => void;
  onOpenMembers: () => void;
  onOpenColumns: () => void;
}

export function ProjectHeader({
  project,
  members,
  tags,
  isAdmin,
  viewMode,
  onViewModeChange,
  searchQuery,
  onSearchChange,
  onlyMine,
  myStoriesCount,
  onToggleOnlyMine,
  filterPriority,
  onFilterPriorityChange,
  filterAssignee,
  onFilterAssigneeChange,
  filterTag,
  onFilterTagChange,
  onOpenMembers,
  onOpenColumns,
}: ProjectHeaderProps) {
  const hasFilters =
    Boolean(searchQuery.trim()) ||
    onlyMine ||
    filterPriority !== 'all' ||
    filterAssignee !== 'all' ||
    filterTag !== 'all';

  const priorityOptions: SelectOption[] = [
    { value: 'all', label: 'Todas' },
    ...Object.entries(PRIORITY_CONFIG).map(([key, cfg]) => ({
      value: key,
      label: cfg.label,
      badgeBg: cfg.bg,
      badgeText: cfg.text,
    })),
  ];

  const assigneeOptions: SelectOption[] = [
    { value: 'all', label: 'Todos' },
    { value: 'unassigned', label: 'Sin asignar' },
    ...members.map((m) => ({
      value: m.id,
      label: m.display_name || m.username,
      sublabel: `@${m.username}`,
    })),
  ];

  const tagOptions: SelectOption[] = [
    { value: 'all', label: 'Todas' },
    ...tags.map((t) => ({
      value: t.id,
      label: t.name,
      dotColor: t.color,
    })),
  ];

  return (
    <section className="shrink-0 border-b border-white/[0.07] bg-[#0f0f11] px-4 pt-5 lg:px-6">
      {/* Title Row */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <ProjectBadge projectKey={project.key} color={project.color} size="md" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="truncate text-xl font-semibold tracking-[-0.01em] text-[#f4f4f5]">
                {project.name}
              </h1>
              <span className="inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-[#16161a] px-2 py-0.5 text-[11px] font-medium text-[#a1a1aa]">
                <Lock className="h-3 w-3 text-[#787882]" />
                <span className="font-mono text-[#d4d4d8]">{project.key}</span>
                <span className="text-[#52525b]">·</span>
                <span>Tablero privado</span>
              </span>
            </div>
            {project.description ? (
              <p className="mt-1 truncate text-xs text-[#a1a1aa]">
                {project.description}
              </p>
            ) : null}
          </div>
        </div>

        <div className="flex items-center gap-3">
          <AvatarGroup
            members={members}
            canAdd={isAdmin}
            onAddClick={onOpenMembers}
          />
          <Button variant="secondary" size="sm" onClick={onOpenColumns}>
            <SlidersHorizontal className="h-3.5 w-3.5 text-[#a1a1aa]" />
            Columnas
          </Button>
        </div>
      </div>

      {/* Tabs + Full Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Vistas del proyecto" className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onViewModeChange('board')}
            className={`inline-flex cursor-pointer items-center gap-1.5 border-b-2 px-3 pb-2.5 text-xs font-medium transition-colors ${
              viewMode === 'board'
                ? 'border-[#a3e635] text-[#a3e635]'
                : 'border-transparent text-[#8e8e98] hover:text-[#f4f4f5]'
            }`}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            Tablero
          </button>
          <button
            type="button"
            onClick={() => onViewModeChange('list')}
            className={`inline-flex cursor-pointer items-center gap-1.5 border-b-2 px-3 pb-2.5 text-xs font-medium transition-colors ${
              viewMode === 'list'
                ? 'border-[#a3e635] text-[#a3e635]'
                : 'border-transparent text-[#8e8e98] hover:text-[#f4f4f5]'
            }`}
          >
            <List className="h-3.5 w-3.5" />
            Lista
          </button>
          <button
            type="button"
            onClick={() => onViewModeChange('archived')}
            className={`inline-flex cursor-pointer items-center gap-1.5 border-b-2 px-3 pb-2.5 text-xs font-medium transition-colors ${
              viewMode === 'archived'
                ? 'border-[#a3e635] text-[#a3e635]'
                : 'border-transparent text-[#8e8e98] hover:text-[#f4f4f5]'
            }`}
          >
            <Archive className="h-3.5 w-3.5" />
            Archivadas
          </button>
        </nav>

        {/* Unified Filter Bar */}
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <div className="w-48 sm:w-56">
            <SearchInput
              size="sm"
              value={searchQuery}
              onChange={onSearchChange}
              placeholder="Buscar HU o código"
              shortcut=""
            />
          </div>

          <button
            type="button"
            onClick={onToggleOnlyMine}
            className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors duration-150 ${
              onlyMine
                ? 'border-[#a3e635]/45 bg-[#a3e635]/12 text-[#a3e635]'
                : 'border-white/10 bg-[#16161a] text-[#a1a1aa] hover:border-white/15 hover:text-[#f4f4f5]'
            }`}
          >
            <CheckSquare className="h-3.5 w-3.5" />
            Mis HUs
            <span className="font-mono text-[11px] tabular-nums text-[#787882]">
              {myStoriesCount}
            </span>
          </button>

          <CustomSelect
            size="sm"
            prefix="Prioridad:"
            ariaLabel="Filtrar por prioridad"
            value={filterPriority}
            onChange={(val) => onFilterPriorityChange(val as StoryPriority | 'all')}
            options={priorityOptions}
            className="min-w-[145px]"
          />

          <CustomSelect
            size="sm"
            prefix="Responsable:"
            ariaLabel="Filtrar por responsable"
            value={filterAssignee}
            onChange={onFilterAssigneeChange}
            options={assigneeOptions}
            className="min-w-[165px]"
          />

          <CustomSelect
            size="sm"
            prefix="Etiqueta:"
            ariaLabel="Filtrar por etiqueta"
            value={filterTag}
            onChange={onFilterTagChange}
            options={tagOptions}
            className="min-w-[140px]"
          />

          {hasFilters ? (
            <button
              type="button"
              onClick={() => {
                onSearchChange('');
                if (onlyMine) onToggleOnlyMine();
                onFilterPriorityChange('all');
                onFilterAssigneeChange('all');
                onFilterTagChange('all');
              }}
              className="cursor-pointer px-1 text-xs font-medium text-[#a3e635] hover:underline"
            >
              Limpiar
            </button>
          ) : null}
        </div>
      </div>
    </section>
  );
}
