import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Archive,
  ArchiveRestore,
  ExternalLink,
  ImagePlus,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  PASTEL_TAG_PRESETS,
  PRIORITY_CONFIG,
  type AcceptanceCriterion,
  type BoardColumn,
  type Profile,
  type Story,
  type StoryAttachment,
  type StoryPriority,
  type Tag,
} from '@aloja/shared';
import { supabase } from '@/lib/supabase';
import { Badge } from '@/components/atoms/Badge';
import { Button } from '@/components/atoms/Button';
import { CustomSelect, type SelectOption } from '@/components/atoms/CustomSelect';
import { Input, Textarea } from '@/components/atoms/Input';
import { Modal } from '@/components/atoms/Modal';
import { FormField } from '@/components/molecules/FormField';

interface StoryModalProps {
  open: boolean;
  onClose: () => void;
  projectId: string;
  currentUserId: string;
  story: Story | null;
  defaultColumnId: string;
  columns: BoardColumn[];
  members: Profile[];
  tags: Tag[];
  onSave: (input: {
    id?: string;
    project_id: string;
    column_id: string;
    title: string;
    description: string;
    design_url: string | null;
    acceptance_criteria: AcceptanceCriterion[];
    priority: StoryPriority;
    due_date: string | null;
    assignee_id: string | null;
    created_by?: string | null;
    tagIds: string[];
  }) => Promise<string>;
  onCreateTag: (input: {
    project_id: string;
    name: string;
    color: string;
    text_color: string;
  }) => Promise<Tag>;
  onUploadAttachment: (input: {
    projectId: string;
    storyId: string;
    file: File;
    uploadedBy: string;
  }) => Promise<void>;
  onDeleteAttachment: (att: StoryAttachment) => Promise<void>;
  onToggleArchive: (id: string, archive: boolean) => Promise<void>;
  onDeleteStory: (id: string) => Promise<void>;
}

export function StoryModal({
  open,
  onClose,
  projectId,
  currentUserId,
  story,
  defaultColumnId,
  columns,
  members,
  tags,
  onSave,
  onCreateTag,
  onUploadAttachment,
  onDeleteAttachment,
  onToggleArchive,
  onDeleteStory,
}: StoryModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [designUrl, setDesignUrl] = useState('');
  const [columnId, setColumnId] = useState(defaultColumnId);
  const [priority, setPriority] = useState<StoryPriority>('medium');
  const [dueDate, setDueDate] = useState('');
  const [assigneeId, setAssigneeId] = useState('');
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([]);
  const [criteria, setCriteria] = useState<AcceptanceCriterion[]>([]);
  const [newCriterion, setNewCriterion] = useState('');

  // Inline tag creator
  const [showNewTag, setShowNewTag] = useState(false);
  const [newTagName, setNewTagName] = useState('');
  const [newTagPresetIdx, setNewTagPresetIdx] = useState(0);

  // Attachments
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [signedUrls, setSignedUrls] = useState<Record<string, string>>({});
  const [uploading, setUploading] = useState(false);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setPendingFiles([]);
    setShowNewTag(false);
    setNewTagName('');
    setNewCriterion('');

    if (story) {
      setTitle(story.title);
      setDescription(story.description ?? '');
      setDesignUrl(story.design_url ?? '');
      setColumnId(story.column_id);
      setPriority(story.priority);
      setDueDate(story.due_date ?? '');
      setAssigneeId(story.assignee_id ?? '');
      setSelectedTagIds((story.tags ?? []).map((t) => t.id));
      setCriteria(
        Array.isArray(story.acceptance_criteria) ? story.acceptance_criteria : [],
      );
    } else {
      setTitle('');
      setDescription('');
      setDesignUrl('');
      setColumnId(defaultColumnId || columns[0]?.id || '');
      setPriority('medium');
      setDueDate('');
      setAssigneeId('');
      setSelectedTagIds([]);
      setCriteria([]);
    }
  }, [open, story, defaultColumnId, columns]);

  // Resolve signed URLs for existing attachments
  useEffect(() => {
    if (!open || !story?.attachments?.length) {
      setSignedUrls({});
      return;
    }
    let cancelled = false;
    Promise.all(
      story.attachments.map(async (att) => {
        const { data } = await supabase.storage
          .from('story-attachments')
          .createSignedUrl(att.file_path, 3600);
        return [att.id, data?.signedUrl ?? ''] as const;
      }),
    ).then((entries) => {
      if (!cancelled) {
        setSignedUrls(Object.fromEntries(entries.filter(([, url]) => Boolean(url))));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [open, story?.attachments]);

  const toggleTag = (tagId: string) => {
    setSelectedTagIds((prev) =>
      prev.includes(tagId) ? prev.filter((id) => id !== tagId) : [...prev, tagId],
    );
  };

  const handleAddCriterion = () => {
    const text = newCriterion.trim();
    if (!text) return;
    setCriteria((prev) => [
      ...prev,
      { id: crypto.randomUUID(), text, done: false },
    ]);
    setNewCriterion('');
  };

  const handleCreateInlineTag = async () => {
    if (!newTagName.trim()) return;
    const preset = PASTEL_TAG_PRESETS[newTagPresetIdx] ?? PASTEL_TAG_PRESETS[0];
    try {
      const created = await onCreateTag({
        project_id: projectId,
        name: newTagName.trim(),
        color: preset.color,
        text_color: preset.text_color,
      });
      setSelectedTagIds((prev) => [...prev, created.id]);
      setNewTagName('');
      setShowNewTag(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo crear la etiqueta.');
    }
  };

  const handleFileSelect = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;

    if (story) {
      setUploading(true);
      setError(null);
      try {
        for (const file of files) {
          await onUploadAttachment({
            projectId,
            storyId: story.id,
            file,
            uploadedBy: currentUserId,
          });
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Error subiendo imagen.');
      } finally {
        setUploading(false);
        e.target.value = '';
      }
    } else {
      setPendingFiles((prev) => [...prev, ...files]);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('El título es obligatorio.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const savedId = await onSave({
        id: story?.id,
        project_id: projectId,
        column_id: columnId,
        title: title.trim(),
        description,
        design_url: designUrl.trim() || null,
        acceptance_criteria: criteria,
        priority,
        due_date: dueDate || null,
        assignee_id: assigneeId || null,
        created_by: story ? story.created_by : currentUserId,
        tagIds: selectedTagIds,
      });

      if (!story && pendingFiles.length > 0) {
        for (const file of pendingFiles) {
          await onUploadAttachment({
            projectId,
            storyId: savedId,
            file,
            uploadedBy: currentUserId,
          });
        }
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar la HU.');
    } finally {
      setSaving(false);
    }
  };

  const columnOptions: SelectOption[] = columns.map((c) => ({
    value: c.id,
    label: c.name,
    dotColor: c.color,
  }));

  const priorityOptions: SelectOption[] = Object.entries(PRIORITY_CONFIG).map(
    ([k, cfg]) => ({
      value: k,
      label: cfg.label,
      badgeBg: cfg.bg,
      badgeText: cfg.text,
    }),
  );

  const assigneeOptions: SelectOption[] = [
    { value: '', label: 'Sin asignar' },
    ...members.map((m) => ({
      value: m.id,
      label: m.display_name || m.username,
      sublabel: `@${m.username}`,
    })),
  ];

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={story ? `${story.code} · Editar Historia de Usuario` : 'Nueva Historia de Usuario'}
      subtitle="Formato 3 C's (Card, Conversation, Confirmation) · Sincronizado con la CLI"
      maxWidthClass="w-[min(94vw,760px)]"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        <FormField id="hu-title" label="Título (Card)" required>
          <Input
            id="hu-title"
            required
            placeholder="Ej. Adjuntar capturas de pantalla a una HU"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </FormField>

        {/* Metadata Grid */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <FormField id="hu-col" label="Columna">
            <CustomSelect
              id="hu-col"
              value={columnId}
              onChange={setColumnId}
              options={columnOptions}
            />
          </FormField>

          <FormField id="hu-priority" label="Prioridad">
            <CustomSelect
              id="hu-priority"
              value={priority}
              onChange={(val) => setPriority(val as StoryPriority)}
              options={priorityOptions}
            />
          </FormField>

          <FormField id="hu-assignee" label="Responsable">
            <CustomSelect
              id="hu-assignee"
              value={assigneeId}
              onChange={setAssigneeId}
              options={assigneeOptions}
            />
          </FormField>

          <FormField id="hu-due" label="Fecha límite">
            <Input
              id="hu-due"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
            />
          </FormField>
        </div>

        {/* Tags */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#d4d4d8]">Etiquetas</span>
            <button
              type="button"
              onClick={() => setShowNewTag((v) => !v)}
              className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-medium text-[#a3e635] hover:underline"
            >
              <Plus className="h-3 w-3" />
              Nueva etiqueta
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {tags.map((tag) => {
              const selected = selectedTagIds.includes(tag.id);
              return (
                <button
                  key={tag.id}
                  type="button"
                  onClick={() => toggleTag(tag.id)}
                  className={`cursor-pointer rounded-md transition-all ${
                    selected
                      ? 'ring-2 ring-[#a3e635] ring-offset-1 ring-offset-[#16161a]'
                      : 'opacity-55 hover:opacity-90'
                  }`}
                >
                  <Badge bg={tag.color} text={tag.text_color}>
                    {tag.name}
                  </Badge>
                </button>
              );
            })}
          </div>

          {showNewTag ? (
            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-[#26262e] bg-[#121216] p-2.5">
              <Input
                placeholder="Nombre (ej. QA, API, Refactor)"
                value={newTagName}
                onChange={(e) => setNewTagName(e.target.value)}
                className="h-8 flex-1 text-xs"
              />
              <div className="flex items-center gap-1">
                {PASTEL_TAG_PRESETS.map((p, idx) => (
                  <button
                    key={p.name}
                    type="button"
                    onClick={() => setNewTagPresetIdx(idx)}
                    style={{ backgroundColor: p.color }}
                    aria-label={p.name}
                    className={`h-5 w-5 cursor-pointer rounded-full ${
                      newTagPresetIdx === idx ? 'ring-2 ring-white' : ''
                    }`}
                  />
                ))}
              </div>
              <Button size="sm" variant="primary" onClick={handleCreateInlineTag}>
                Crear
              </Button>
            </div>
          ) : null}
        </div>

        {/* Description */}
        <FormField
          id="hu-desc"
          label="Descripción (Conversation)"
          hint="Formato sugerido: Como [rol], quiero [acción], para [beneficio]."
        >
          <Textarea
            id="hu-desc"
            rows={3}
            placeholder="Como miembro del equipo, quiero..., para..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </FormField>

        {/* Design URL */}
        <FormField id="hu-design" label="Enlace de diseño (opcional)">
          <div className="flex items-center gap-2">
            <Input
              id="hu-design"
              type="url"
              placeholder="https://figma.com/file/..."
              value={designUrl}
              onChange={(e) => setDesignUrl(e.target.value)}
            />
            {designUrl ? (
              <a
                href={designUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-9 shrink-0 items-center gap-1 rounded-lg border border-[#2a2a32] bg-[#1d1d22] px-3 text-xs text-[#a3e635] hover:bg-[#25252c]"
              >
                Abrir
                <ExternalLink className="h-3 w-3" />
              </a>
            ) : null}
          </div>
        </FormField>

        {/* Acceptance Criteria */}
        <div className="space-y-2">
          <span className="block text-xs font-medium text-[#d4d4d8]">
            Criterios de aceptación (Confirmation)
          </span>
          <div className="space-y-1.5">
            {criteria.map((item) => (
              <div
                key={item.id}
                className="flex items-center gap-2 rounded-lg border border-[#24242c] bg-[#121216] px-3 py-1.5"
              >
                <input
                  type="checkbox"
                  checked={item.done}
                  onChange={() =>
                    setCriteria((prev) =>
                      prev.map((c) =>
                        c.id === item.id ? { ...c, done: !c.done } : c,
                      ),
                    )
                  }
                  className="cursor-pointer accent-[#a3e635]"
                />
                <span
                  className={`flex-1 text-xs ${
                    item.done ? 'text-[#71717a] line-through' : 'text-[#e4e4e7]'
                  }`}
                >
                  {item.text}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setCriteria((prev) => prev.filter((c) => c.id !== item.id))
                  }
                  aria-label="Quitar criterio"
                  className="cursor-pointer text-[#71717a] hover:text-red-400"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
          <div className="flex gap-2">
            <Input
              placeholder="Agregar criterio verificable y presionar Añadir..."
              value={newCriterion}
              onChange={(e) => setNewCriterion(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddCriterion();
                }
              }}
            />
            <Button variant="secondary" onClick={handleAddCriterion}>
              <Plus className="h-4 w-4" />
              Añadir
            </Button>
          </div>
        </div>

        {/* Attachments */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#d4d4d8]">
              Capturas e imágenes adjuntas
            </span>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#2a2a32] bg-[#1d1d22] px-2.5 py-1 text-xs font-medium text-[#e4e4e7] transition-colors hover:border-[#a3e635] hover:text-[#a3e635]">
              <ImagePlus className="h-3.5 w-3.5" />
              {uploading ? 'Subiendo...' : 'Subir imágenes'}
              <input
                type="file"
                multiple
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={handleFileSelect}
                disabled={uploading}
                className="sr-only"
              />
            </label>
          </div>

          {story?.attachments && story.attachments.length > 0 ? (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {story.attachments.map((att) => (
                <div
                  key={att.id}
                  className="group relative overflow-hidden rounded-xl border border-[#26262e] bg-[#121216]"
                >
                  {signedUrls[att.id] ? (
                    <a
                      href={signedUrls[att.id]}
                      target="_blank"
                      rel="noreferrer"
                      className="block aspect-video overflow-hidden bg-[#0e0e11]"
                    >
                      <img
                        src={signedUrls[att.id]}
                        alt={att.file_name}
                        className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                      />
                    </a>
                  ) : (
                    <div className="flex aspect-video items-center justify-center text-[11px] text-[#71717a]">
                      Cargando...
                    </div>
                  )}
                  <div className="flex items-center justify-between gap-1 px-2 py-1.5">
                    <span className="truncate text-[11px] text-[#a1a1aa]">
                      {att.file_name}
                    </span>
                    <button
                      type="button"
                      onClick={() => void onDeleteAttachment(att)}
                      aria-label={`Eliminar ${att.file_name}`}
                      className="cursor-pointer text-[#71717a] hover:text-red-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : null}

          {pendingFiles.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {pendingFiles.map((f, idx) => (
                <span
                  key={`${f.name}-${idx}`}
                  className="inline-flex items-center gap-1 rounded-md border border-[#2a2a32] bg-[#1c1c22] px-2 py-1 text-[11px] text-[#d4d4d8]"
                >
                  {f.name}
                  <button
                    type="button"
                    onClick={() =>
                      setPendingFiles((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="cursor-pointer text-[#71717a] hover:text-red-400"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          ) : null}
        </div>

        {error ? (
          <p
            role="alert"
            className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300"
          >
            {error}
          </p>
        ) : null}

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#26262e] pt-4">
          <div className="flex items-center gap-2">
            {story ? (
              <>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={async () => {
                    await onToggleArchive(story.id, !story.archived_at);
                    onClose();
                  }}
                >
                  {story.archived_at ? (
                    <>
                      <ArchiveRestore className="h-3.5 w-3.5 text-[#a3e635]" />
                      Restaurar
                    </>
                  ) : (
                    <>
                      <Archive className="h-3.5 w-3.5" />
                      Archivar
                    </>
                  )}
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  onClick={async () => {
                    await onDeleteStory(story.id);
                    onClose();
                  }}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Eliminar
                </Button>
              </>
            ) : null}
          </div>

          <div className="flex items-center gap-2">
            <Button variant="ghost" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? 'Guardando...' : story ? 'Guardar HU' : 'Crear HU'}
            </Button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
