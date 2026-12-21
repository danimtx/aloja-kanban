import { useDroppable } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { Plus } from 'lucide-react';
import type { BoardColumn, Story } from '@aloja/shared';
import { StoryCard } from '@/components/molecules/StoryCard';

interface KanbanColumnProps {
  column: BoardColumn;
  stories: Story[];
  selectedStoryId?: string | null;
  onAddStory: (columnId: string) => void;
  onSelectStory: (story: Story) => void;
}

export function KanbanColumn({
  column,
  stories,
  selectedStoryId = null,
  onAddStory,
  onSelectStory,
}: KanbanColumnProps) {
  const { setNodeRef, isOver } = useDroppable({
    id: `column:${column.id}`,
    data: { type: 'column', columnId: column.id },
  });

  return (
    <section
      aria-label={`Columna ${column.name}`}
      className="flex h-full w-[296px] shrink-0 flex-col"
    >
      {/* Column Header */}
      <header className="mb-3 flex items-center justify-between px-1">
        <div className="flex min-w-0 items-center gap-2">
          <span
            style={{ backgroundColor: column.color }}
            className="h-2 w-2 shrink-0 rounded-full"
            aria-hidden="true"
          />
          <h2 className="truncate text-sm font-medium text-[#f4f4f5]">
            {column.name}
          </h2>
          <span className="font-mono text-xs tabular-nums text-[#787882]">
            {stories.length}
          </span>
        </div>

        <button
          type="button"
          onClick={() => onAddStory(column.id)}
          aria-label={`Agregar HU en ${column.name}`}
          title={`Agregar HU en ${column.name}`}
          className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-[#71717a] transition-colors hover:bg-[#1d1d22] hover:text-[#f4f4f5]"
        >
          <Plus className="h-4 w-4" />
        </button>
      </header>

      {/* Cards Container */}
      <div
        ref={setNodeRef}
        className={`flex flex-1 flex-col gap-2.5 overflow-y-auto rounded-xl p-1 transition-colors ${
          isOver ? 'bg-[#a3e635]/8 ring-1 ring-[#a3e635]/35' : ''
        }`}
      >
        <SortableContext
          items={stories.map((s) => s.id)}
          strategy={verticalListSortingStrategy}
        >
          {stories.map((story) => (
            <StoryCard
              key={story.id}
              story={story}
              isSelected={story.id === selectedStoryId}
              onClick={onSelectStory}
            />
          ))}
        </SortableContext>

        <button
          type="button"
          onClick={() => onAddStory(column.id)}
          className="mt-1 flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-dashed border-white/10 text-xs font-medium text-[#787882] transition-colors duration-150 hover:border-white/20 hover:bg-[#16161a] hover:text-[#d4d4d8]"
        >
          <Plus className="h-3.5 w-3.5" />
          Agregar HU
        </button>
      </div>
    </section>
  );
}
