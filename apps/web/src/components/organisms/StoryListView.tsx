import { Calendar, CheckSquare, Paperclip } from 'lucide-react';
import { PRIORITY_CONFIG, type BoardColumn, type Story } from '@aloja/shared';
import { Avatar } from '@/components/atoms/Avatar';
import { Badge } from '@/components/atoms/Badge';
import { formatDueDate, isOverdue } from '@/lib/date';

interface StoryListViewProps {
  stories: Story[];
  columns: BoardColumn[];
  selectedStoryId?: string | null;
  emptyMessage?: string;
  onSelectStory: (story: Story) => void;
}

export function StoryListView({
  stories,
  columns,
  selectedStoryId = null,
  emptyMessage = 'No hay historias de usuario que coincidan',
  onSelectStory,
}: StoryListViewProps) {
  const columnMap = new Map(columns.map((c) => [c.id, c]));

  if (stories.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-center p-10 text-sm text-[#71717a]">
        {emptyMessage}
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-auto px-4 py-5 lg:px-6">
      <div className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#16161a]">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-white/[0.08] bg-[#1a1a1f] text-xs font-medium text-[#a1a1aa]">
              <th className="px-4 py-3">Código</th>
              <th className="px-4 py-3">Historia de Usuario</th>
              <th className="px-4 py-3">Columna</th>
              <th className="px-4 py-3">Prioridad &amp; Tags</th>
              <th className="px-4 py-3">Fecha límite</th>
              <th className="px-4 py-3">Criterios</th>
              <th className="px-4 py-3 text-right">Asignado</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#202027]">
            {stories.map((story) => {
              const col = columnMap.get(story.column_id);
              const prio = PRIORITY_CONFIG[story.priority] ?? PRIORITY_CONFIG.medium;
              const due = formatDueDate(story.due_date);
              const overdue = isOverdue(story.due_date);
              const criteria = story.acceptance_criteria ?? [];
              const doneCount = criteria.filter((c) => c.done).length;

              return (
                <tr
                  key={story.id}
                  onClick={() => onSelectStory(story)}
                  className={`cursor-pointer transition-colors ${
                    story.id === selectedStoryId
                      ? 'bg-[#a3e635]/8 hover:bg-[#a3e635]/12'
                      : 'hover:bg-[#1c1c22]'
                  }`}
                >
                  <td className="px-4 py-3 font-mono font-medium text-[#a3e635]">
                    {story.code}
                  </td>
                  <td className="max-w-xs px-4 py-3 font-medium text-[#f4f4f5]">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectStory(story);
                        }}
                        className="min-w-0 cursor-pointer truncate rounded text-left transition-colors hover:text-[#a3e635] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a3e635]"
                      >
                        {story.title}
                      </button>
                      {(story.attachments?.length ?? 0) > 0 ? (
                        <Paperclip className="h-3 w-3 shrink-0 text-[#71717a]" />
                      ) : null}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    {col ? (
                      <span className="inline-flex items-center gap-1.5 text-[#d4d4d8]">
                        <span
                          style={{ backgroundColor: col.color }}
                          className="h-2 w-2 rounded-full"
                        />
                        {col.name}
                      </span>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      <Badge bg={prio.bg} text={prio.text}>
                        {prio.label}
                      </Badge>
                      {story.tags?.slice(0, 2).map((t) => (
                        <Badge key={t.id} bg={t.color} text={t.text_color}>
                          {t.name}
                        </Badge>
                      ))}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    {due ? (
                      <span
                        className={`inline-flex items-center gap-1 ${
                          overdue ? 'text-red-400' : 'text-[#a1a1aa]'
                        }`}
                      >
                        <Calendar className="h-3 w-3" />
                        {due}
                      </span>
                    ) : (
                      <span className="text-[#52525b]">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-[#a1a1aa]">
                    {criteria.length > 0 ? (
                      <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                        <CheckSquare className="h-3 w-3" />
                        {doneCount}/{criteria.length}
                      </span>
                    ) : (
                      <span className="text-[#52525b]">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {story.assignee ? (
                      <div className="inline-flex items-center gap-2">
                        <span className="text-[#a1a1aa]">
                          @{story.assignee.username}
                        </span>
                        <Avatar
                          src={story.assignee.avatar_url}
                          name={story.assignee.display_name || story.assignee.username}
                          size="xs"
                        />
                      </div>
                    ) : (
                      <span className="text-[#52525b]">Sin asignar</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
