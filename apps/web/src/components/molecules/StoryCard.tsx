import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Calendar, CheckSquare, Paperclip } from 'lucide-react';
import { PRIORITY_CONFIG, type Story } from '@aloja/shared';
import { Avatar } from '@/components/atoms/Avatar';
import { Badge } from '@/components/atoms/Badge';
import { formatDueDate, isOverdue } from '@/lib/date';

interface StoryCardProps {
  story: Story;
  onClick: (story: Story) => void;
  isOverlay?: boolean;
}

export function StoryCard({ story, onClick, isOverlay = false }: StoryCardProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: story.id,
    data: { type: 'story', story },
    disabled: isOverlay,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const priority = PRIORITY_CONFIG[story.priority] ?? PRIORITY_CONFIG.medium;
  const dueDateLabel = formatDueDate(story.due_date);
  const overdue = isOverdue(story.due_date);
  const criteria = Array.isArray(story.acceptance_criteria)
    ? story.acceptance_criteria
    : [];
  const doneCriteria = criteria.filter((c) => c.done).length;
  const attachmentCount = story.attachments?.length ?? 0;

  return (
    <article
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      onClick={() => onClick(story)}
      className={`group cursor-grab rounded-xl border border-[#26262d] bg-[#1d1d22] p-3.5 transition-all duration-150 hover:border-[#363640] hover:bg-[#222228] active:cursor-grabbing ${
        isDragging ? 'opacity-35' : ''
      } ${isOverlay ? 'rotate-1 shadow-2xl shadow-black/70 ring-1 ring-[#a3e635]/50' : ''}`}
    >
      {/* Code + Title */}
      <div className="mb-2 flex items-start justify-between gap-2">
        <span className="font-mono text-[11px] font-medium text-[#71717a] group-hover:text-[#a3e635]">
          {story.code}
        </span>
        {story.archived_at ? (
          <span className="rounded bg-[#27272e] px-1.5 py-0.5 text-[10px] text-[#a1a1aa]">
            Archivada
          </span>
        ) : null}
      </div>

      <h3 className="mb-3 line-clamp-2 text-[13px] font-medium leading-snug text-[#f4f4f5]">
        {story.title}
      </h3>

      {/* Pastel Priority + Tag Pills */}
      <div className="mb-3.5 flex flex-wrap gap-1.5">
        <Badge bg={priority.bg} text={priority.text}>
          {priority.label}
        </Badge>
        {story.tags?.slice(0, 3).map((tag) => (
          <Badge key={tag.id} bg={tag.color} text={tag.text_color}>
            {tag.name}
          </Badge>
        ))}
        {(story.tags?.length ?? 0) > 3 ? (
          <Badge bg="#27272e" text="#a1a1aa">
            +{(story.tags?.length ?? 0) - 3}
          </Badge>
        ) : null}
      </div>

      {/* Footer: Date, AC progress, attachments, assignee */}
      <div className="flex items-center justify-between gap-2 border-t border-[#26262e] pt-2.5 text-[11px] text-[#71717a]">
        <div className="flex items-center gap-2.5">
          {dueDateLabel ? (
            <span
              className={`inline-flex items-center gap-1 ${
                overdue ? 'text-red-400' : 'text-[#8e8e98]'
              }`}
            >
              <Calendar className="h-3 w-3" />
              {dueDateLabel}
            </span>
          ) : null}

          {criteria.length > 0 ? (
            <span
              className={`inline-flex items-center gap-1 ${
                doneCriteria === criteria.length ? 'text-[#a3e635]' : 'text-[#8e8e98]'
              }`}
              title="Criterios de aceptación completados"
            >
              <CheckSquare className="h-3 w-3" />
              {doneCriteria}/{criteria.length}
            </span>
          ) : null}

          {attachmentCount > 0 ? (
            <span
              className="inline-flex items-center gap-1 text-[#8e8e98]"
              title="Imágenes adjuntas"
            >
              <Paperclip className="h-3 w-3" />
              {attachmentCount}
            </span>
          ) : null}
        </div>

        {story.assignee ? (
          <Avatar
            src={story.assignee.avatar_url}
            name={story.assignee.display_name || story.assignee.username}
            size="xs"
          />
        ) : (
          <span
            title="Sin asignar"
            className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-dashed border-[#34343f] text-[10px] text-[#52525b]"
          >
            —
          </span>
        )}
      </div>
    </article>
  );
}
