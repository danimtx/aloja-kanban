import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  Calendar,
  CheckCircle2,
  Link2,
  Paperclip,
} from 'lucide-react';
import { PRIORITY_CONFIG, type Story } from '@aloja/shared';
import { Avatar } from '@/components/atoms/Avatar';
import { Badge } from '@/components/atoms/Badge';
import { formatDueDate, isOverdue } from '@/lib/date';

interface StoryCardProps {
  story: Story;
  onClick: (story: Story) => void;
  isSelected?: boolean;
  isOverlay?: boolean;
}

export function StoryCard({
  story,
  onClick,
  isSelected = false,
  isOverlay = false,
}: StoryCardProps) {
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
  const criteriaPercent =
    criteria.length > 0 ? Math.round((doneCriteria / criteria.length) * 100) : 0;
  const allCriteriaDone = criteria.length > 0 && doneCriteria === criteria.length;
  const attachmentCount = story.attachments?.length ?? 0;
  const hasDescription = Boolean(story.description?.trim());
  const hasDesignUrl = Boolean(story.design_url?.trim());

  return (
    <article
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      onClick={() => onClick(story)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick(story);
        }
      }}
      aria-selected={isSelected}
      className={`group relative cursor-grab rounded-xl border p-3.5 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a3e635] active:cursor-grabbing ${
        isSelected
          ? 'border-[#a3e635]/65 bg-[#22232b] shadow-lg shadow-black/40 ring-1 ring-[#a3e635]/25'
          : 'border-[#25252d] bg-[#1a1a20] hover:border-[#373744] hover:bg-[#1f1f26] hover:shadow-md hover:shadow-black/30'
      } ${isDragging ? 'opacity-35' : ''} ${
        isOverlay ? 'rotate-1 shadow-2xl shadow-black/75 ring-1 ring-[#a3e635]/60' : ''
      }`}
    >
      {/* Top Row: Code + Priority / Archived */}
      <div className="mb-2 flex items-center justify-between gap-2">
        <span
          className={`font-mono text-[11px] font-medium tracking-tight transition-colors ${
            isSelected
              ? 'text-[#a3e635]'
              : 'text-[#71717a] group-hover:text-[#a3e635]'
          }`}
        >
          {story.code}
        </span>

        <div className="flex items-center gap-1.5">
          {story.archived_at ? (
            <span className="rounded-md bg-[#27272e] px-1.5 py-0.5 text-[10px] font-medium text-[#a1a1aa]">
              Archivada
            </span>
          ) : null}
          <Badge bg={priority.bg} text={priority.text} className="text-[10.5px]">
            {priority.label}
          </Badge>
        </div>
      </div>

      {/* Title */}
      <h3 className="line-clamp-2 text-[13.5px] font-medium leading-[1.35] text-[#f4f4f5]">
        {story.title}
      </h3>

      {/* Optional 1-line Description Preview */}
      {hasDescription ? (
        <p className="mt-1.5 line-clamp-2 text-[11.5px] leading-relaxed text-[#8e8e98]">
          {story.description.trim()}
        </p>
      ) : null}

      {/* Tag Pills */}
      {story.tags && story.tags.length > 0 ? (
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {story.tags.slice(0, 3).map((tag) => (
            <Badge key={tag.id} bg={tag.color} text={tag.text_color}>
              {tag.name}
            </Badge>
          ))}
          {story.tags.length > 3 ? (
            <Badge bg="#27272e" text="#a1a1aa">
              +{story.tags.length - 3}
            </Badge>
          ) : null}
        </div>
      ) : null}

      {/* Acceptance Criteria Mini Progress Bar */}
      {criteria.length > 0 ? (
        <div className="mt-3 flex items-center gap-2">
          <div
            className="h-1 flex-1 overflow-hidden rounded-full bg-[#272730]"
            aria-hidden="true"
          >
            <div
              style={{ width: `${criteriaPercent}%` }}
              className={`h-full rounded-full transition-all duration-300 ${
                allCriteriaDone ? 'bg-[#a3e635]' : 'bg-[#6366f1]'
              }`}
            />
          </div>
          <span
            className={`inline-flex items-center gap-1 text-[10.5px] font-medium tabular-nums ${
              allCriteriaDone ? 'text-[#a3e635]' : 'text-[#8e8e98]'
            }`}
            title="Criterios de aceptación completados"
          >
            <CheckCircle2 className="h-3 w-3" />
            {doneCriteria}/{criteria.length}
          </span>
        </div>
      ) : null}

      {/* Footer: Date, metadata icons & assignee */}
      <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#26262f]/80 pt-2.5 text-[11px] text-[#71717a]">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          {dueDateLabel ? (
            <span
              className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10.5px] font-medium ${
                overdue
                  ? 'bg-red-500/12 text-red-300'
                  : 'bg-[#23232b] text-[#a1a1aa]'
              }`}
            >
              <Calendar className="h-3 w-3" />
              {dueDateLabel}
            </span>
          ) : null}

          {attachmentCount > 0 ? (
            <span
              className="inline-flex items-center gap-1 text-[#8e8e98]"
              title={`${attachmentCount} imagen${attachmentCount === 1 ? '' : 'es'} adjunta${attachmentCount === 1 ? '' : 's'}`}
            >
              <Paperclip className="h-3 w-3" />
              <span className="tabular-nums">{attachmentCount}</span>
            </span>
          ) : null}

          {hasDesignUrl ? (
            <span
              className="inline-flex items-center text-[#8e8e98]"
              title="Incluye enlace de diseño"
            >
              <Link2 className="h-3 w-3" />
            </span>
          ) : null}
        </div>

        {story.assignee ? (
          <div
            title={`Responsable: ${story.assignee.display_name || story.assignee.username} (@${story.assignee.username})`}
            className="shrink-0"
          >
            <Avatar
              src={story.assignee.avatar_url}
              name={story.assignee.display_name || story.assignee.username}
              size="xs"
            />
          </div>
        ) : (
          <span
            title="Sin asignar"
            className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-dashed border-[#34343f] text-[10px] text-[#52525b]"
          >
            —
          </span>
        )}
      </div>
    </article>
  );
}
