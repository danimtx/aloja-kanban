import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import {
  AlertCircle,
  Archive,
  ArchiveRestore,
  Calendar,
  Check,
  CheckCircle2,
  Circle,
  Columns3,
  Copy,
  ExternalLink,
  Flag,
  ImagePlus,
  Link2,
  Loader2,
  Maximize2,
  Minimize2,
  PanelRightClose,
  Plus,
  Tag as TagIcon,
  Trash2,
  User,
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
import { formatDateTime } from '@/lib/date';
import { AutoResizeTextarea } from '@/components/atoms/AutoResizeTextarea';
import { Avatar } from '@/components/atoms/Avatar';
import { Badge } from '@/components/atoms/Badge';
import { Button } from '@/components/atoms/Button';
import { CustomSelect, type SelectOption } from '@/components/atoms/CustomSelect';
import { DatePicker } from '@/components/atoms/DatePicker';
import { Input } from '@/components/atoms/Input';

const DRAWER_WIDTH_KEY = 'aloja-kanban:story-drawer-width';
const DEFAULT_WIDTH = 560;
const MIN_WIDTH = 420;
const MAX_WIDTH = 920;

type SaveState = 'idle' | 'saving' | 'saved' | 'error';

export interface StoryPatchPayload {
  column_id?: string;
  title?: string;
  description?: string;
  design_url?: string | null;
  acceptance_criteria?: AcceptanceCriterion[];
  priority?: StoryPriority;
  due_date?: string | null;
  assignee_id?: string | null;
}

interface StoryDrawerProps {
  open: boolean;
  onClose: () => void;
  projectId: string;
  currentUserId: string;
  story: Story | null;
  defaultColumnId: string;
  columns: BoardColumn[];
  members: Profile[];
  tags: Tag[];
  onCreateStory: (input: {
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
  onPatchStory: (input: {
    storyId: string;
    projectId: string;
    patch: StoryPatchPayload;
    optimisticAssignee?: Profile | null;
  }) => Promise<void>;
  onSyncTags: (input: {
    storyId: string;
    projectId: string;
    tags: Tag[];
  }) => Promise<void>;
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
  onStoryCreated?: (storyId: string) => void;
}

export function StoryDrawer({
  open,
  onClose,
  projectId,
  currentUserId,
  story,
  defaultColumnId,
  columns,
  members,
  tags,
  onCreateStory,
  onPatchStory,
  onSyncTags,
  onCreateTag,
  onUploadAttachment,
  onDeleteAttachment,
  onToggleArchive,
  onDeleteStory,
  onStoryCreated,
}: StoryDrawerProps) {
  const isEditing = Boolean(story);

  // Form state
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

  // UI state
  const [drawerWidth, setDrawerWidth] = useState<number>(() => {
    const raw = Number(localStorage.getItem(DRAWER_WIDTH_KEY));
    if (Number.isFinite(raw) && raw >= MIN_WIDTH && raw <= MAX_WIDTH) return raw;
    return DEFAULT_WIDTH;
  });
  const [isWideMode, setIsWideMode] = useState(false);
  const [descExpanded, setDescExpanded] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmDeleteAttId, setConfirmDeleteAttId] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [previewImage, setPreviewImage] = useState<{ url: string; name: string } | null>(null);

  // Inline tag creator
  const [showNewTag, setShowNewTag] = useState(false);
  const [newTagName, setNewTagName] = useState('');
  const [newTagPresetIdx, setNewTagPresetIdx] = useState(0);

  // Attachments
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [signedUrls, setSignedUrls] = useState<Record<string, string>>({});
  const [uploading, setUploading] = useState(false);

  // Save state
  const [saveState, setSaveState] = useState<SaveState>('idle');
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  // Refs for debounced auto-save & safe flushing when switching stories
  const titleInputRef = useRef<HTMLTextAreaElement | null>(null);
  const activeFieldRef = useRef<'title' | 'description' | 'design_url' | null>(null);
  const debounceTimerRef = useRef<number | null>(null);
  const savedBadgeTimerRef = useRef<number | null>(null);
  const pendingPatchRef = useRef<{
    storyId: string;
    patch: StoryPatchPayload;
  } | null>(null);

  const memberMap = useMemo(
    () => new Map(members.map((m) => [m.id, m])),
    [members],
  );
  const tagMap = useMemo(() => new Map(tags.map((t) => [t.id, t])), [tags]);

  const doneColumn = useMemo(
    () => columns.find((c) => c.is_done) ?? null,
    [columns],
  );
  const firstNonDoneColumn = useMemo(
    () => columns.find((c) => !c.is_done) ?? columns[0] ?? null,
    [columns],
  );
  const isInDoneColumn = Boolean(doneColumn && columnId === doneColumn.id);

  // Execute an immediate patch against Supabase with optimistic cache update
  const runPatch = useCallback(
    async (
      targetStoryId: string,
      patch: StoryPatchPayload,
      optimisticAssignee?: Profile | null,
    ) => {
      setSaveState('saving');
      setError(null);
      if (savedBadgeTimerRef.current) {
        window.clearTimeout(savedBadgeTimerRef.current);
      }
      try {
        await onPatchStory({
          storyId: targetStoryId,
          projectId,
          patch,
          optimisticAssignee,
        });
        setSaveState('saved');
        savedBadgeTimerRef.current = window.setTimeout(() => {
          setSaveState((prev) => (prev === 'saved' ? 'idle' : prev));
        }, 2200);
      } catch (err) {
        setSaveState('error');
        setError(
          err instanceof Error ? err.message : 'No se pudo guardar el cambio.',
        );
      }
    },
    [onPatchStory, projectId],
  );

  // Flush any pending debounced text edits immediately
  const flushPendingText = useCallback(() => {
    if (debounceTimerRef.current) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    const pending = pendingPatchRef.current;
    if (!pending) return;
    pendingPatchRef.current = null;
    void runPatch(pending.storyId, pending.patch);
  }, [runPatch]);

  // Queue a debounced text field patch (title, description, design_url)
  const queueTextPatch = useCallback(
    (patch: StoryPatchPayload) => {
      if (!story) return;
      const existing = pendingPatchRef.current;
      if (existing && existing.storyId === story.id) {
        pendingPatchRef.current = {
          storyId: story.id,
          patch: { ...existing.patch, ...patch },
        };
      } else {
        if (existing) flushPendingText();
        pendingPatchRef.current = { storyId: story.id, patch };
      }

      setSaveState('saving');
      if (debounceTimerRef.current) {
        window.clearTimeout(debounceTimerRef.current);
      }
      debounceTimerRef.current = window.setTimeout(() => {
        flushPendingText();
      }, 450);
    },
    [story, flushPendingText],
  );

  // Flush pending text changes before switching story or closing drawer
  const prevStoryIdRef = useRef<string | null>(null);
  useEffect(() => {
    const nextId = story?.id ?? null;
    if (prevStoryIdRef.current && prevStoryIdRef.current !== nextId) {
      flushPendingText();
    }
    prevStoryIdRef.current = nextId;
  }, [story?.id, flushPendingText]);

  useEffect(() => {
    if (!open) {
      flushPendingText();
      setDescExpanded(false);
      setPreviewImage(null);
      setConfirmDelete(false);
      setConfirmDeleteAttId(null);
    }
  }, [open, flushPendingText]);

  // Cleanup timers on unmount
  useEffect(() => {
    return () => {
      flushPendingText();
      if (savedBadgeTimerRef.current) {
        window.clearTimeout(savedBadgeTimerRef.current);
      }
    };
  }, [flushPendingText]);

  // Sync local state when opening or switching to another story
  useEffect(() => {
    if (!open) return;
    setError(null);
    setConfirmDelete(false);
    setPendingFiles([]);
    setShowNewTag(false);
    setNewTagName('');
    setNewCriterion('');
    setSaveState('idle');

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
      requestAnimationFrame(() => titleInputRef.current?.focus());
    }
    // Only reset completely when opening or switching story ID
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, story?.id, defaultColumnId]);

  // Keep non-focused fields synchronized with live Realtime / optimistic updates
  useEffect(() => {
    if (!open || !story) return;
    if (activeFieldRef.current !== 'title') setTitle(story.title);
    if (activeFieldRef.current !== 'description') {
      setDescription(story.description ?? '');
    }
    if (activeFieldRef.current !== 'design_url') {
      setDesignUrl(story.design_url ?? '');
    }
    setColumnId(story.column_id);
    setPriority(story.priority);
    setDueDate(story.due_date ?? '');
    setAssigneeId(story.assignee_id ?? '');
    setSelectedTagIds((story.tags ?? []).map((t) => t.id));
    setCriteria(
      Array.isArray(story.acceptance_criteria) ? story.acceptance_criteria : [],
    );
  }, [open, story]);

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

  // Escape key closes preview -> expanded description -> drawer
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (previewImage) {
        setPreviewImage(null);
      } else if (descExpanded) {
        setDescExpanded(false);
      } else {
        flushPendingText();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, previewImage, descExpanded, flushPendingText, onClose]);

  // Drag left edge to resize drawer width
  const handleStartResize = (e: React.MouseEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startWidth = drawerWidth;
    setIsWideMode(false);

    const onMouseMove = (moveEvent: MouseEvent) => {
      const delta = startX - moveEvent.clientX;
      const next = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, startWidth + delta));
      setDrawerWidth(next);
    };
    const onMouseUp = (upEvent: MouseEvent) => {
      const delta = startX - upEvent.clientX;
      const finalWidth = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, startWidth + delta));
      localStorage.setItem(DRAWER_WIDTH_KEY, String(Math.round(finalWidth)));
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
  };

  // Field change handlers (auto-save when editing)
  const handleTitleChange = (next: string) => {
    setTitle(next);
    if (story) {
      const trimmed = next.trim();
      if (trimmed) {
        queueTextPatch({ title: trimmed });
      }
    }
  };

  const handleTitleBlur = () => {
    activeFieldRef.current = null;
    if (!story) return;
    if (!title.trim()) {
      // Restore last valid title if emptied
      setTitle(story.title);
      return;
    }
    flushPendingText();
  };

  const handleDescriptionChange = (next: string) => {
    setDescription(next);
    if (story) {
      queueTextPatch({ description: next });
    }
  };

  const handleDescriptionBlur = () => {
    activeFieldRef.current = null;
    if (story) flushPendingText();
  };

  const handleDesignUrlChange = (next: string) => {
    setDesignUrl(next);
    if (story) {
      queueTextPatch({ design_url: next.trim() || null });
    }
  };

  const handleDesignUrlBlur = () => {
    activeFieldRef.current = null;
    if (story) flushPendingText();
  };

  const handleColumnChange = (nextColId: string) => {
    setColumnId(nextColId);
    if (story && nextColId !== story.column_id) {
      void runPatch(story.id, { column_id: nextColId });
    }
  };

  const handlePriorityChange = (nextPriority: StoryPriority) => {
    setPriority(nextPriority);
    if (story && nextPriority !== story.priority) {
      void runPatch(story.id, { priority: nextPriority });
    }
  };

  const handleAssigneeChange = (nextAssigneeId: string) => {
    setAssigneeId(nextAssigneeId);
    if (story) {
      const normalized = nextAssigneeId || null;
      const profileObj = normalized ? (memberMap.get(normalized) ?? null) : null;
      void runPatch(story.id, { assignee_id: normalized }, profileObj);
    }
  };

  const handleDueDateChange = (nextDueDate: string) => {
    setDueDate(nextDueDate);
    if (story) {
      void runPatch(story.id, { due_date: nextDueDate || null });
    }
  };

  const handleToggleComplete = () => {
    if (!doneColumn) return;
    const targetCol = isInDoneColumn
      ? (firstNonDoneColumn?.id ?? columnId)
      : doneColumn.id;
    handleColumnChange(targetCol);
  };

  const persistTags = async (nextTagIds: string[]) => {
    setSelectedTagIds(nextTagIds);
    if (!story) return;
    const nextTagObjects = nextTagIds
      .map((id) => tagMap.get(id))
      .filter(Boolean) as Tag[];
    setSaveState('saving');
    setError(null);
    try {
      await onSyncTags({
        storyId: story.id,
        projectId,
        tags: nextTagObjects,
      });
      setSaveState('saved');
      if (savedBadgeTimerRef.current) window.clearTimeout(savedBadgeTimerRef.current);
      savedBadgeTimerRef.current = window.setTimeout(() => {
        setSaveState((prev) => (prev === 'saved' ? 'idle' : prev));
      }, 2200);
    } catch (err) {
      setSaveState('error');
      setError(
        err instanceof Error ? err.message : 'No se pudieron actualizar las etiquetas.',
      );
    }
  };

  const toggleTag = (tagId: string) => {
    const next = selectedTagIds.includes(tagId)
      ? selectedTagIds.filter((id) => id !== tagId)
      : [...selectedTagIds, tagId];
    void persistTags(next);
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
      const nextIds = [...selectedTagIds, created.id];
      setSelectedTagIds(nextIds);
      setNewTagName('');
      setShowNewTag(false);

      if (story) {
        const nextTagObjs = [
          ...selectedTagIds.map((id) => tagMap.get(id)).filter(Boolean) as Tag[],
          created,
        ];
        setSaveState('saving');
        await onSyncTags({
          storyId: story.id,
          projectId,
          tags: nextTagObjs,
        });
        setSaveState('saved');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo crear la etiqueta.');
    }
  };

  const updateCriteria = (nextCriteria: AcceptanceCriterion[]) => {
    setCriteria(nextCriteria);
    if (story) {
      void runPatch(story.id, { acceptance_criteria: nextCriteria });
    }
  };

  const handleAddCriterion = () => {
    const text = newCriterion.trim();
    if (!text) return;
    const next = [...criteria, { id: crypto.randomUUID(), text, done: false }];
    setNewCriterion('');
    updateCriteria(next);
  };

  const handleToggleCriterion = (id: string) => {
    const next = criteria.map((c) => (c.id === id ? { ...c, done: !c.done } : c));
    updateCriteria(next);
  };

  const handleRemoveCriterion = (id: string) => {
    const next = criteria.filter((c) => c.id !== id);
    updateCriteria(next);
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

  const handleCreateSubmit = async (e?: FormEvent) => {
    e?.preventDefault();
    if (story) return;
    if (!title.trim()) {
      setError('El título es obligatorio.');
      titleInputRef.current?.focus();
      return;
    }
    setCreating(true);
    setError(null);
    try {
      const createdId = await onCreateStory({
        project_id: projectId,
        column_id: columnId || columns[0]?.id || '',
        title: title.trim(),
        description,
        design_url: designUrl.trim() || null,
        acceptance_criteria: criteria,
        priority,
        due_date: dueDate || null,
        assignee_id: assigneeId || null,
        created_by: currentUserId,
        tagIds: selectedTagIds,
      });

      if (pendingFiles.length > 0) {
        for (const file of pendingFiles) {
          await onUploadAttachment({
            projectId,
            storyId: createdId,
            file,
            uploadedBy: currentUserId,
          });
        }
      }

      if (onStoryCreated) {
        onStoryCreated(createdId);
      } else {
        onClose();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo crear la HU.');
    } finally {
      setCreating(false);
    }
  };

  const handleCopyCode = () => {
    if (!story) return;
    void navigator.clipboard?.writeText(story.code);
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 1500);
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

  const doneCriteria = criteria.filter((c) => c.done).length;
  const createdAtLabel = formatDateTime(story?.created_at);
  const updatedAtLabel = formatDateTime(story?.updated_at);

  if (!open) return null;

  const computedWidth = isWideMode ? '100%' : `${drawerWidth}px`;

  return (
    <>
      {/* Mobile-only backdrop (on desktop it stays non-blocking like Asana) */}
      <div
        onClick={() => {
          flushPendingText();
          onClose();
        }}
        aria-hidden="true"
        className="fixed inset-0 z-30 bg-black/60 backdrop-blur-[2px] lg:hidden"
      />

      {/* Asana-style Right Side Panel (flush to Sidebar when expanded) */}
      <aside
        role="complementary"
        aria-label={story ? `Detalle de ${story.code}` : 'Nueva Historia de Usuario'}
        style={{ ['--drawer-w' as string]: computedWidth }}
        className={`fixed inset-y-0 right-0 z-40 flex w-full flex-col bg-[#141417] lg:absolute lg:w-[var(--drawer-w)] ${
          isWideMode
            ? 'border-l-0 shadow-none'
            : 'border-l border-white/[0.08] shadow-[-16px_0_40px_rgba(0,0,0,0.45)]'
        }`}
      >
        {/* Left-edge Resize Handle (Desktop, hidden in full-pane mode) */}
        {!isWideMode ? (
          <div
            onMouseDown={handleStartResize}
            title="Arrastra para ajustar el ancho del panel"
            aria-hidden="true"
            className="group absolute inset-y-0 left-0 z-20 hidden w-2 -translate-x-1 cursor-col-resize items-center justify-center lg:flex"
          >
            <span className="h-12 w-0.5 rounded-full bg-transparent transition-colors group-hover:bg-[#a3e635]/70" />
          </div>
        ) : null}

        {/* Sticky Asana Top Toolbar */}
        <header className="flex shrink-0 items-center justify-between gap-2 border-b border-white/[0.07] bg-[#16161a] px-4 py-2.5 sm:px-5">
          <div className="flex min-w-0 items-center gap-2">
            {isEditing && doneColumn ? (
              <button
                type="button"
                onClick={handleToggleComplete}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors duration-150 ${isInDoneColumn
                    ? 'border-[#a3e635]/40 bg-[#a3e635]/12 text-[#a3e635] hover:bg-[#a3e635]/18'
                    : 'border-white/10 bg-[#1a1a1f] text-[#d4d4d8] hover:border-white/20 hover:text-[#f4f4f5]'
                  }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {isInDoneColumn ? 'Completada' : 'Marcar completada'}
              </button>
            ) : null}

            {story ? (
              <button
                type="button"
                onClick={handleCopyCode}
                title="Copiar código de la HU"
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-white/10 bg-[#1a1a1f] px-2 py-1 font-mono text-xs font-medium text-[#a3e635] transition-colors duration-150 hover:border-white/20"
              >
                {story.code}
                {copiedCode ? (
                  <Check className="h-3 w-3 text-[#a3e635]" />
                ) : (
                  <Copy className="h-3 w-3 text-[#787882]" />
                )}
              </button>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-md bg-[#a3e635]/12 px-2.5 py-1 text-xs font-medium text-[#a3e635]">
                Nueva HU
              </span>
            )}

            {/* Live Auto-save status indicator */}
            {isEditing ? (
              <span
                aria-live="polite"
                className="hidden items-center gap-1 text-[11px] sm:inline-flex"
              >
                {saveState === 'saving' ? (
                  <span className="inline-flex items-center gap-1 text-[#a1a1aa]">
                    <Loader2 className="h-3 w-3 animate-spin text-[#a3e635]" />
                    Guardando...
                  </span>
                ) : saveState === 'saved' ? (
                  <span className="inline-flex items-center gap-1 text-[#a3e635]">
                    <Check className="h-3 w-3" />
                    Guardado
                  </span>
                ) : saveState === 'error' ? (
                  <span className="inline-flex items-center gap-1 text-red-400">
                    <AlertCircle className="h-3 w-3" />
                    Error al guardar
                  </span>
                ) : null}
              </span>
            ) : null}
          </div>

          {/* Right Toolbar Actions */}
          <div className="flex items-center gap-1">
            {story ? (
              <>
                <button
                  type="button"
                  onClick={async () => {
                    await onToggleArchive(story.id, !story.archived_at);
                  }}
                  title={story.archived_at ? 'Restaurar HU' : 'Archivar HU'}
                  aria-label={story.archived_at ? 'Restaurar HU' : 'Archivar HU'}
                  className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[#8e8e98] transition-colors hover:bg-[#23232c] hover:text-[#f4f4f5]"
                >
                  {story.archived_at ? (
                    <ArchiveRestore className="h-4 w-4 text-[#a3e635]" />
                  ) : (
                    <Archive className="h-4 w-4" />
                  )}
                </button>

                {confirmDelete ? (
                  <div className="flex items-center gap-1 rounded-lg border border-red-500/35 bg-red-500/10 px-2 py-1">
                    <span className="text-[11px] font-medium text-red-300">
                      ¿Eliminar?
                    </span>
                    <button
                      type="button"
                      onClick={async () => {
                        await onDeleteStory(story.id);
                        onClose();
                      }}
                      className="cursor-pointer rounded bg-red-500/80 px-1.5 py-0.5 text-[11px] font-semibold text-white hover:bg-red-500"
                    >
                      Sí
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="cursor-pointer rounded px-1.5 py-0.5 text-[11px] text-[#a1a1aa] hover:text-white"
                    >
                      No
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    title="Eliminar HU"
                    aria-label="Eliminar HU"
                    className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[#8e8e98] transition-colors hover:bg-red-500/12 hover:text-red-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </>
            ) : null}

            <button
              type="button"
              onClick={() => setIsWideMode((v) => !v)}
              title={isWideMode ? 'Reducir ancho del panel' : 'Ampliar panel'}
              aria-label={isWideMode ? 'Reducir ancho del panel' : 'Ampliar panel'}
              className="hidden h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[#8e8e98] transition-colors hover:bg-[#23232c] hover:text-[#f4f4f5] lg:inline-flex"
            >
              {isWideMode ? (
                <Minimize2 className="h-4 w-4" />
              ) : (
                <Maximize2 className="h-4 w-4" />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                flushPendingText();
                onClose();
              }}
              title="Cerrar panel (Esc)"
              aria-label="Cerrar panel"
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[#8e8e98] transition-colors hover:bg-[#23232c] hover:text-[#f4f4f5]"
            >
              <PanelRightClose className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Scrollable Body */}
        <div
          className="flex-1 overflow-y-auto px-5 py-5 sm:px-6"
          onKeyDown={(e) => {
            if (!isEditing && (e.metaKey || e.ctrlKey) && e.key === 'Enter') {
              e.preventDefault();
              void handleCreateSubmit();
            }
          }}
        >
          <div className={isWideMode ? 'mx-auto w-full max-w-4xl' : 'w-full'}>
          {story?.archived_at ? (
            <div className="mb-4 flex items-center justify-between rounded-xl border border-amber-500/25 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-200">
              <span>Esta Historia de Usuario está archivada.</span>
              <button
                type="button"
                onClick={() => void onToggleArchive(story.id, false)}
                className="cursor-pointer font-semibold text-[#a3e635] hover:underline"
              >
                Restaurar
              </button>
            </div>
          ) : null}

          {error ? (
            <div
              role="alert"
              className="mb-4 flex items-center justify-between gap-2 rounded-xl border border-red-500/35 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-300"
            >
              <span>{error}</span>
              <button
                type="button"
                onClick={() => setError(null)}
                aria-label="Cerrar error"
                className="cursor-pointer text-red-300/80 hover:text-red-200"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : null}

          {/* Inline Asana Title */}
          <div className="mb-5">
            <AutoResizeTextarea
              ref={titleInputRef}
              aria-label="Título de la Historia de Usuario"
              minHeight={40}
              placeholder="Escribe el título de la Historia de Usuario..."
              value={title}
              onFocus={() => {
                activeFieldRef.current = 'title';
              }}
              onChange={(e) => handleTitleChange(e.target.value)}
              onBlur={handleTitleBlur}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  (e.currentTarget as HTMLTextAreaElement).blur();
                }
              }}
              className="-mx-2 w-[calc(100%+1rem)] resize-none rounded-xl border border-transparent bg-transparent px-2 py-1.5 text-xl font-semibold leading-snug text-[#f4f4f5] placeholder:text-[#52525b] transition-colors hover:border-[#2a2a34] hover:bg-[#1a1a20]/60 focus:border-[#a3e635]/60 focus:bg-[#1a1a20] focus:outline-none"
            />
          </div>

          {/* Asana-style Key-Value Properties Table */}
          <div className="mb-6 space-y-2.5 border-b border-white/[0.07] pb-6">
            {/* Assignee */}
            <div className="grid grid-cols-[128px_1fr] items-center gap-3">
              <label
                htmlFor="drawer-assignee"
                className="flex items-center gap-2 text-xs font-medium text-[#a1a1aa]"
              >
                <User className="h-3.5 w-3.5 text-[#787882]" />
                Responsable
              </label>
              <CustomSelect
                id="drawer-assignee"
                size="sm"
                value={assigneeId}
                onChange={handleAssigneeChange}
                options={assigneeOptions}
              />
            </div>

            {/* Due Date */}
            <div className="grid grid-cols-[128px_1fr] items-center gap-3">
              <label
                htmlFor="drawer-due"
                className="flex items-center gap-2 text-xs font-medium text-[#a1a1aa]"
              >
                <Calendar className="h-3.5 w-3.5 text-[#787882]" />
                Fecha límite
              </label>
              <DatePicker
                id="drawer-due"
                value={dueDate}
                onChange={handleDueDateChange}
              />
            </div>

            {/* Column */}
            <div className="grid grid-cols-[128px_1fr] items-center gap-3">
              <label
                htmlFor="drawer-col"
                className="flex items-center gap-2 text-xs font-medium text-[#a1a1aa]"
              >
                <Columns3 className="h-3.5 w-3.5 text-[#787882]" />
                Columna
              </label>
              <CustomSelect
                id="drawer-col"
                size="sm"
                value={columnId}
                onChange={handleColumnChange}
                options={columnOptions}
              />
            </div>

            {/* Priority */}
            <div className="grid grid-cols-[128px_1fr] items-center gap-3">
              <label
                htmlFor="drawer-priority"
                className="flex items-center gap-2 text-xs font-medium text-[#a1a1aa]"
              >
                <Flag className="h-3.5 w-3.5 text-[#787882]" />
                Prioridad
              </label>
              <CustomSelect
                id="drawer-priority"
                size="sm"
                value={priority}
                onChange={(val) => handlePriorityChange(val as StoryPriority)}
                options={priorityOptions}
              />
            </div>

            {/* Tags */}
            <div className="grid grid-cols-[128px_1fr] items-start gap-3 pt-0.5">
              <span className="flex items-center gap-2 pt-1 text-xs font-medium text-[#a1a1aa]">
                <TagIcon className="h-3.5 w-3.5 text-[#787882]" />
                Etiquetas
              </span>
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {tags.map((tag) => {
                    const selected = selectedTagIds.includes(tag.id);
                    return (
                      <button
                        key={tag.id}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => toggleTag(tag.id)}
                        className={`cursor-pointer rounded-md transition-opacity duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a3e635] ${
                          selected
                            ? 'opacity-100'
                            : 'opacity-40 hover:opacity-80'
                        }`}
                      >
                        <Badge bg={tag.color} text={tag.text_color}>
                          {selected ? <Check className="h-3 w-3 shrink-0" /> : null}
                          {tag.name}
                        </Badge>
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => setShowNewTag((v) => !v)}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-dashed border-white/15 px-2 py-0.5 text-[11px] font-medium text-[#a1a1aa] transition-colors duration-150 hover:border-white/30 hover:text-[#f4f4f5]"
                  >
                    <Plus className="h-3 w-3" />
                    Nueva
                  </button>
                </div>

                {showNewTag ? (
                  <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#282832] bg-[#1a1a21] p-2">
                    <Input
                      aria-label="Nombre de nueva etiqueta"
                      placeholder="Nombre (ej. QA, API)"
                      value={newTagName}
                      onChange={(e) => setNewTagName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          void handleCreateInlineTag();
                        }
                      }}
                      className="h-7 min-w-[120px] flex-1 text-xs"
                    />
                    <div className="flex items-center gap-1">
                      {PASTEL_TAG_PRESETS.map((p, idx) => (
                        <button
                          key={p.name}
                          type="button"
                          onClick={() => setNewTagPresetIdx(idx)}
                          style={{ backgroundColor: p.color }}
                          aria-label={p.name}
                          className={`h-4 w-4 cursor-pointer rounded-full ${newTagPresetIdx === idx ? 'ring-2 ring-white' : ''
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
            </div>

            {/* Design URL */}
            <div className="grid grid-cols-[128px_1fr] items-center gap-3">
              <label
                htmlFor="drawer-design"
                className="flex items-center gap-2 text-xs font-medium text-[#a1a1aa]"
              >
                <Link2 className="h-3.5 w-3.5 text-[#787882]" />
                Diseño
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  id="drawer-design"
                  type="url"
                  placeholder="https://figma.com/file/..."
                  value={designUrl}
                  onFocus={() => {
                    activeFieldRef.current = 'design_url';
                  }}
                  onChange={(e) => handleDesignUrlChange(e.target.value)}
                  onBlur={handleDesignUrlBlur}
                  className="h-8 flex-1 rounded-lg border border-transparent bg-transparent px-2.5 text-xs text-[#f4f4f5] placeholder:text-[#52525b] transition-colors hover:border-[#2a2a33] hover:bg-[#191920] focus:border-[#a3e635] focus:bg-[#141418] focus:outline-none"
                />
                {designUrl.trim() ? (
                  <a
                    href={designUrl}
                    target="_blank"
                    rel="noreferrer"
                    title="Abrir enlace de diseño"
                    className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-[#2a2a33] bg-[#1b1b22] px-2.5 text-[11px] font-medium text-[#a3e635] transition-colors hover:border-[#a3e635]/50 hover:bg-[#23232c]"
                  >
                    Abrir
                    <ExternalLink className="h-3 w-3" />
                  </a>
                ) : null}
              </div>
            </div>
          </div>

          {/* Description — Auto-growing + Expandable */}
          <section className="mb-6">
            <div className="mb-2 flex items-center justify-between gap-2">
              <label
                htmlFor="drawer-desc"
                className="text-xs font-medium text-[#d4d4d8]"
              >
                Descripción
              </label>
              <button
                type="button"
                onClick={() => setDescExpanded(true)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/10 bg-[#1a1a1f] px-2.5 py-1 text-xs font-medium text-[#a1a1aa] transition-colors duration-150 hover:border-white/20 hover:text-[#f4f4f5]"
              >
                <Maximize2 className="h-3 w-3" />
                Agrandar
              </button>
            </div>

            <div className="rounded-xl border border-white/10 bg-[#121215] transition-colors duration-150 hover:border-white/15 focus-within:border-[#a3e635]/55 focus-within:ring-2 focus-within:ring-[#a3e635]/15">
              <AutoResizeTextarea
                id="drawer-desc"
                minHeight={116}
                placeholder="Contexto, objetivo o formato: Como [rol], quiero [acción], para [beneficio]"
                value={description}
                onFocus={() => {
                  activeFieldRef.current = 'description';
                }}
                onChange={(e) => handleDescriptionChange(e.target.value)}
                onBlur={handleDescriptionBlur}
                className="w-full resize-y rounded-xl bg-transparent px-4 py-3 text-sm leading-relaxed text-[#e4e4e7] placeholder:text-[#52525b] focus:outline-none"
              />
            </div>
          </section>

          {/* Acceptance Criteria (Asana Subtasks style) */}
          <section className="mb-6">
            <div className="mb-2.5 flex items-center justify-between">
              <span className="text-xs font-medium text-[#d4d4d8]">
                Criterios de aceptación
              </span>
              {criteria.length > 0 ? (
                <span
                  className={`font-mono text-xs tabular-nums ${doneCriteria === criteria.length
                      ? 'text-[#a3e635]'
                      : 'text-[#787882]'
                    }`}
                >
                  {doneCriteria}/{criteria.length} completados
                </span>
              ) : null}
            </div>

            {criteria.length > 0 ? (
              <div className="mb-3 h-1 w-full overflow-hidden rounded-full bg-white/[0.08]">
                <div
                  style={{
                    transform: `scaleX(${doneCriteria / criteria.length})`,
                  }}
                  className={`h-full w-full origin-left rounded-full transition-[transform,background-color] duration-200 ${doneCriteria === criteria.length ? 'bg-[#a3e635]' : 'bg-[#a1a1aa]'
                    }`}
                />
              </div>
            ) : null}

            <div className="space-y-1">
              {criteria.map((item) => (
                <div
                  key={item.id}
                  className="group flex items-start gap-2.5 rounded-lg border border-transparent px-2 py-1.5 transition-colors hover:border-[#262630] hover:bg-[#1a1a21]"
                >
                  <button
                    type="button"
                    onClick={() => handleToggleCriterion(item.id)}
                    aria-label={
                      item.done
                        ? `Desmarcar "${item.text}"`
                        : `Completar "${item.text}"`
                    }
                    className="mt-0.5 shrink-0 cursor-pointer text-[#71717a] transition-colors hover:text-[#a3e635]"
                  >
                    {item.done ? (
                      <CheckCircle2 className="h-4 w-4 text-[#a3e635]" />
                    ) : (
                      <Circle className="h-4 w-4" />
                    )}
                  </button>
                  <span
                    className={`flex-1 text-[13px] leading-snug ${item.done ? 'text-[#71717a] line-through' : 'text-[#e4e4e7]'
                      }`}
                  >
                    {item.text}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRemoveCriterion(item.id)}
                    aria-label="Quitar criterio"
                    className="shrink-0 cursor-pointer text-[#52525b] opacity-0 transition-[opacity,color] duration-150 hover:text-red-400 group-hover:opacity-100 focus:opacity-100"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <div className="mt-2 flex items-center gap-2">
              <input
                type="text"
                aria-label="Agregar criterio de aceptación"
                placeholder="Agregar criterio verificable y presionar Enter"
                value={newCriterion}
                onChange={(e) => setNewCriterion(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddCriterion();
                  }
                }}
                className="h-8 flex-1 rounded-lg border border-[#262630] bg-[#111115] px-3 text-xs text-[#f4f4f5] placeholder:text-[#63636e] transition-colors focus:border-[#a3e635]/60 focus:outline-none"
              />
              {newCriterion.trim() ? (
                <Button size="sm" variant="secondary" onClick={handleAddCriterion}>
                  Añadir
                </Button>
              ) : null}
            </div>
          </section>

          {/* Attachments */}
          <section className="pb-4">
            <div className="mb-2.5 flex items-center justify-between">
              <span className="text-xs font-semibold tracking-wide text-[#d4d4d8]">
                Capturas e imágenes
                {(story?.attachments?.length ?? 0) > 0
                  ? ` (${story!.attachments!.length})`
                  : ''}
              </span>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#2a2a33] bg-[#1a1a21] px-2.5 py-1 text-[11px] font-medium text-[#e4e4e7] transition-colors hover:border-[#a3e635]/60 hover:text-[#a3e635]">
                <ImagePlus className="h-3.5 w-3.5" />
                {uploading ? 'Optimizando y subiendo...' : 'Adjuntar'}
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
                    className="group relative overflow-hidden rounded-xl border border-[#262630] bg-[#111115]"
                  >
                    {signedUrls[att.id] ? (
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewImage({
                            url: signedUrls[att.id],
                            name: att.file_name,
                          })
                        }
                        className="block aspect-video w-full cursor-zoom-in overflow-hidden bg-[#0c0c0f]"
                      >
                        <img
                          src={signedUrls[att.id]}
                          alt={att.file_name}
                          loading="lazy"
                          className="h-full w-full object-cover transition-opacity duration-150 group-hover:opacity-90"
                        />
                      </button>
                    ) : (
                      <div className="flex aspect-video items-center justify-center text-[11px] text-[#71717a]">
                        Cargando...
                      </div>
                    )}
                    <div className="flex items-center justify-between gap-1 px-2 py-1.5">
                      <span className="truncate text-[11px] text-[#a1a1aa]">
                        {att.file_name}
                      </span>
                      {confirmDeleteAttId === att.id ? (
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await onDeleteAttachment(att);
                                setConfirmDeleteAttId(null);
                              } catch (err) {
                                setError(
                                  err instanceof Error
                                    ? err.message
                                    : 'No se pudo eliminar la imagen',
                                );
                              }
                            }}
                            className="cursor-pointer rounded bg-red-500/80 px-1.5 py-0.5 text-[10px] font-medium text-white hover:bg-red-500"
                          >
                            Sí
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteAttId(null)}
                            className="cursor-pointer rounded px-1 py-0.5 text-[10px] text-[#a1a1aa] hover:text-[#f4f4f5]"
                          >
                            No
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteAttId(att.id)}
                          aria-label={`Eliminar ${att.file_name}`}
                          className="cursor-pointer text-[#71717a] transition-colors hover:text-red-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : !pendingFiles.length ? (
              <p className="rounded-xl border border-dashed border-white/10 px-4 py-4 text-center text-xs text-[#787882]">
                Sin imágenes adjuntas
              </p>
            ) : null}

            {pendingFiles.length > 0 ? (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {pendingFiles.map((f, idx) => (
                  <span
                    key={`${f.name}-${idx}`}
                    className="inline-flex items-center gap-1 rounded-md border border-[#2a2a33] bg-[#1c1c23] px-2 py-1 text-[11px] text-[#d4d4d8]"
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
          </section>

          {/* Audit Footer: Created by & Last modified by */}
          {story && (story.creator || createdAtLabel || story.updater || updatedAtLabel) ? (
            <section className="mt-2 space-y-2 border-t border-white/[0.07] pt-4 text-xs text-[#787882]">
              {story.creator || createdAtLabel ? (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="text-[#63636e]">Creada por</span>
                    {story.creator ? (
                      <span className="inline-flex min-w-0 items-center gap-1.5 font-medium text-[#d4d4d8]">
                        <Avatar
                          src={story.creator.avatar_url}
                          name={story.creator.display_name || story.creator.username}
                          size="xs"
                        />
                        <span className="truncate">
                          {story.creator.display_name || story.creator.username}
                        </span>
                      </span>
                    ) : (
                      <span className="text-[#8e8e98]">—</span>
                    )}
                  </div>
                  {createdAtLabel ? (
                    <span className="shrink-0 tabular-nums text-[#8e8e98]">
                      {createdAtLabel}
                    </span>
                  ) : null}
                </div>
              ) : null}

              {story.updater || updatedAtLabel ? (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="text-[#63636e]">Última modificación por</span>
                    {story.updater ? (
                      <span className="inline-flex min-w-0 items-center gap-1.5 font-medium text-[#d4d4d8]">
                        <Avatar
                          src={story.updater.avatar_url}
                          name={story.updater.display_name || story.updater.username}
                          size="xs"
                        />
                        <span className="truncate">
                          {story.updater.display_name || story.updater.username}
                        </span>
                      </span>
                    ) : (
                      <span className="text-[#8e8e98]">—</span>
                    )}
                  </div>
                  {updatedAtLabel ? (
                    <span className="shrink-0 tabular-nums text-[#8e8e98]">
                      {updatedAtLabel}
                    </span>
                  ) : null}
                </div>
              ) : null}
            </section>
          ) : null}
          </div>
        </div>

        {/* Footer ONLY in Create Mode (existing stories auto-save without buttons!) */}
        {!isEditing ? (
          <footer className="flex shrink-0 items-center justify-between gap-2 border-t border-[#24242d] bg-[#16161b] px-5 py-3">
            <span className="text-[11px] text-[#71717a]">
              Tip: <kbd className="rounded bg-[#23232c] px-1.5 py-0.5 font-mono text-[10px] text-[#a1a1aa]">Ctrl+Enter</kbd> para crear
            </span>
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="sm" onClick={onClose}>
                Cancelar
              </Button>
              <Button
                variant="primary"
                size="sm"
                disabled={creating || !title.trim()}
                onClick={() => void handleCreateSubmit()}
              >
                {creating ? 'Creando...' : 'Crear HU'}
              </Button>
            </div>
          </footer>
        ) : null}
      </aside>

      {/* Expanded Description Focus Overlay */}
      {descExpanded ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Descripción ampliada"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm sm:p-6"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDescExpanded(false);
          }}
        >
          <div className="flex h-[min(86dvh,780px)] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#2c2c36] bg-[#141418] shadow-2xl shadow-black/80">
            <header className="flex shrink-0 items-center justify-between gap-3 border-b border-[#24242d] bg-[#18181e] px-5 py-3.5">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  {story ? (
                    <span className="font-mono text-xs font-medium text-[#a3e635]">
                      {story.code}
                    </span>
                  ) : null}
                  <h3 className="truncate text-sm font-semibold text-[#f4f4f5]">
                    {title || 'Descripción de la Historia de Usuario'}
                  </h3>
                </div>
                <p className="text-[11px] text-[#8e8e98]">
                  Vista ampliada · Los cambios se guardan automáticamente
                </p>
              </div>

              <div className="flex items-center gap-2">
                {isEditing ? (
                  <span className="text-[11px] text-[#8e8e98]">
                    {saveState === 'saving'
                      ? 'Guardando...'
                      : saveState === 'saved'
                        ? 'Guardado ✓'
                        : ''}
                  </span>
                ) : null}
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setDescExpanded(false)}
                >
                  <Minimize2 className="h-3.5 w-3.5" />
                  Reducir
                </Button>
              </div>
            </header>

            <div className="flex-1 overflow-y-auto p-5 sm:p-6">
              <div className="rounded-xl border border-transparent p-2 -m-2 transition-colors focus-within:border-[#a3e635]/45">
                <AutoResizeTextarea
                  autoFocus
                  aria-label="Descripción ampliada de la Historia de Usuario"
                  minHeight={420}
                  placeholder="Detalles, casos borde, notas técnicas o formato: Como [rol], quiero [acción], para [beneficio]"
                  value={description}
                  onFocus={() => {
                    activeFieldRef.current = 'description';
                  }}
                  onChange={(e) => handleDescriptionChange(e.target.value)}
                  onBlur={handleDescriptionBlur}
                  className="w-full resize-none bg-transparent text-[15px] leading-[1.75] text-[#f4f4f5] placeholder:text-[#52525b] focus:outline-none"
                />
              </div>
            </div>

            <footer className="flex shrink-0 items-center justify-between border-t border-[#24242d] bg-[#16161b] px-5 py-2.5 text-[11px] text-[#71717a]">
              <span>{description.length} caracteres</span>
              <span>Presiona Esc para volver al panel</span>
            </footer>
          </div>
        </div>
      ) : null}

      {/* Image Attachment Lightbox */}
      {previewImage ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={previewImage.name}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
          onClick={() => setPreviewImage(null)}
        >
          <div
            className="mb-3 flex w-full max-w-4xl items-center justify-between gap-2 text-xs text-[#d4d4d8]"
            onClick={(e) => e.stopPropagation()}
          >
            <span className="truncate font-medium">{previewImage.name}</span>
            <div className="flex items-center gap-2">
              <a
                href={previewImage.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-lg border border-[#30303a] bg-[#1a1a21] px-2.5 py-1 text-[#a3e635] hover:bg-[#24242d]"
              >
                Abrir original
                <ExternalLink className="h-3 w-3" />
              </a>
              <button
                type="button"
                onClick={() => setPreviewImage(null)}
                aria-label="Cerrar vista previa"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[#30303a] bg-[#1a1a21] text-[#d4d4d8] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
          <img
            src={previewImage.url}
            alt={previewImage.name}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[82dvh] max-w-[92vw] rounded-xl border border-[#2c2c36] object-contain shadow-2xl"
          />
        </div>
      ) : null}
    </>
  );
}
