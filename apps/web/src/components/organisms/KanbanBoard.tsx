import { useMemo, useState } from 'react';
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import type { BoardColumn, Story } from '@aloja/shared';
import { StoryCard } from '@/components/molecules/StoryCard';
import { KanbanColumn } from '@/components/organisms/KanbanColumn';

interface KanbanBoardProps {
  columns: BoardColumn[];
  stories: Story[];
  selectedStoryId?: string | null;
  onAddStory: (columnId: string) => void;
  onSelectStory: (story: Story) => void;
  onMoveStory: (storyId: string, columnId: string, position: number) => void;
}

export function KanbanBoard({
  columns,
  stories,
  selectedStoryId = null,
  onAddStory,
  onSelectStory,
  onMoveStory,
}: KanbanBoardProps) {
  const [activeStoryId, setActiveStoryId] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const storiesByColumn = useMemo(() => {
    const map = new Map<string, Story[]>();
    for (const col of columns) map.set(col.id, []);
    for (const s of stories) {
      const list = map.get(s.column_id);
      if (list) list.push(s);
    }
    for (const list of map.values()) {
      list.sort((a, b) => a.position - b.position);
    }
    return map;
  }, [columns, stories]);

  const activeStory = useMemo(
    () => stories.find((s) => s.id === activeStoryId) ?? null,
    [stories, activeStoryId],
  );

  const handleDragStart = (event: DragStartEvent) => {
    setActiveStoryId(String(event.active.id));
  };

  const handleDragEnd = (event: DragEndEvent) => {
    setActiveStoryId(null);
    const { active, over } = event;
    if (!over) return;

    const draggedId = String(active.id);
    const draggedStory = stories.find((s) => s.id === draggedId);
    if (!draggedStory) return;

    const overId = String(over.id);
    let targetColumnId = draggedStory.column_id;
    let targetIndex = -1;

    if (overId.startsWith('column:')) {
      targetColumnId = overId.replace('column:', '');
    } else {
      const overStory = stories.find((s) => s.id === overId);
      if (!overStory) return;
      targetColumnId = overStory.column_id;
      const targetList = (storiesByColumn.get(targetColumnId) ?? []).filter(
        (s) => s.id !== draggedId,
      );
      targetIndex = targetList.findIndex((s) => s.id === overId);
    }

    const colStories = (storiesByColumn.get(targetColumnId) ?? []).filter(
      (s) => s.id !== draggedId,
    );

    let newPosition: number;
    if (colStories.length === 0) {
      newPosition = 1000;
    } else if (targetIndex === -1 || targetIndex >= colStories.length) {
      newPosition = colStories[colStories.length - 1].position + 1000;
    } else if (targetIndex === 0) {
      newPosition = colStories[0].position / 2;
    } else {
      newPosition =
        (colStories[targetIndex - 1].position + colStories[targetIndex].position) / 2;
    }

    if (
      targetColumnId === draggedStory.column_id &&
      Math.abs(newPosition - draggedStory.position) < 0.001
    ) {
      return;
    }

    onMoveStory(draggedId, targetColumnId, newPosition);
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
    >
      <div className="flex h-full flex-1 gap-4 overflow-x-auto px-4 py-5 lg:px-6">
        {columns.map((column) => (
          <KanbanColumn
            key={column.id}
            column={column}
            stories={storiesByColumn.get(column.id) ?? []}
            selectedStoryId={selectedStoryId}
            onAddStory={onAddStory}
            onSelectStory={onSelectStory}
          />
        ))}
      </div>

      <DragOverlay>
        {activeStory ? (
          <StoryCard story={activeStory} onClick={() => {}} isOverlay />
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
