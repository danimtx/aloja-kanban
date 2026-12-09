import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  slugifyColumnName,
  type AcceptanceCriterion,
  type BoardColumn,
  type Profile,
  type Project,
  type Story,
  type StoryAttachment,
  type StoryPriority,
  type Tag,
} from '@aloja/shared';
import { supabase } from '@/lib/supabase';
import { optimizeImageFile } from '@/lib/imageOptimizer';

export function useProjects(enabled = true) {
  return useQuery({
    queryKey: ['projects'],
    enabled,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('projects')
        .select('*')
        .order('created_at', { ascending: true });
      if (error) throw new Error(error.message);
      return (data ?? []) as Project[];
    },
  });
}

export function useAllProfiles(enabled = true) {
  return useQuery({
    queryKey: ['profiles'],
    enabled,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .order('username', { ascending: true });
      if (error) throw new Error(error.message);
      return (data ?? []) as Profile[];
    },
  });
}

export function useProjectMembers(projectId: string | null) {
  return useQuery({
    queryKey: ['project-members', projectId],
    enabled: Boolean(projectId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('project_members')
        .select('project_id, user_id, added_at, profile:profiles(*)')
        .eq('project_id', projectId!);
      if (error) throw new Error(error.message);
      return (data ?? []).map((row: Record<string, unknown>) => ({
        project_id: row.project_id as string,
        user_id: row.user_id as string,
        added_at: row.added_at as string,
        profile: row.profile as Profile | undefined,
      }));
    },
  });
}

export function useBoardColumns(projectId: string | null) {
  return useQuery({
    queryKey: ['board-columns', projectId],
    enabled: Boolean(projectId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('board_columns')
        .select('*')
        .eq('project_id', projectId!)
        .order('position', { ascending: true });
      if (error) throw new Error(error.message);
      return (data ?? []) as BoardColumn[];
    },
  });
}

export function useProjectTags(projectId: string | null) {
  return useQuery({
    queryKey: ['project-tags', projectId],
    enabled: Boolean(projectId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('tags')
        .select('*')
        .eq('project_id', projectId!)
        .order('name', { ascending: true });
      if (error) throw new Error(error.message);
      return (data ?? []) as Tag[];
    },
  });
}

export function useProjectStories(projectId: string | null) {
  return useQuery({
    queryKey: ['stories', projectId],
    enabled: Boolean(projectId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('stories')
        .select(
          `
          *,
          assignee:profiles!stories_assignee_id_fkey(*),
          creator:profiles!stories_created_by_fkey(*),
          updater:profiles!stories_updated_by_fkey(*),
          story_tags(tag:tags(*)),
          attachments:story_attachments(*)
        `,
        )
        .eq('project_id', projectId!)
        .order('position', { ascending: true });
      if (error) throw new Error(error.message);

      return (data ?? []).map((row: Record<string, unknown>) => {
        const rawTags = (row.story_tags as Array<{ tag: Tag | null }> | null) ?? [];
        return {
          ...(row as unknown as Story),
          acceptance_criteria: Array.isArray(row.acceptance_criteria)
            ? (row.acceptance_criteria as AcceptanceCriterion[])
            : [],
          tags: rawTags.map((t) => t.tag).filter(Boolean) as Tag[],
          attachments: (row.attachments as StoryAttachment[] | null) ?? [],
        };
      });
    },
  });
}

export function useProjectRealtime(projectId: string | null) {
  const qc = useQueryClient();

  useEffect(() => {
    if (!projectId) return;

    const channel = supabase
      .channel(`project-board-${projectId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'stories', filter: `project_id=eq.${projectId}` },
        () => {
          void qc.invalidateQueries({ queryKey: ['stories', projectId] });
        },
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'board_columns', filter: `project_id=eq.${projectId}` },
        () => {
          void qc.invalidateQueries({ queryKey: ['board-columns', projectId] });
        },
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'tags', filter: `project_id=eq.${projectId}` },
        () => {
          void qc.invalidateQueries({ queryKey: ['project-tags', projectId] });
        },
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'story_tags' },
        () => {
          void qc.invalidateQueries({ queryKey: ['stories', projectId] });
        },
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'story_attachments', filter: `project_id=eq.${projectId}` },
        () => {
          void qc.invalidateQueries({ queryKey: ['stories', projectId] });
        },
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'project_members', filter: `project_id=eq.${projectId}` },
        () => {
          void qc.invalidateQueries({ queryKey: ['project-members', projectId] });
          void qc.invalidateQueries({ queryKey: ['projects'] });
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [projectId, qc]);
}

export function useBoardMutations(projectId: string | null) {
  const qc = useQueryClient();

  const createProject = useMutation({
    mutationFn: async (input: {
      name: string;
      key: string;
      description?: string;
      color: string;
      created_by: string;
      includeCreator?: boolean;
    }) => {
      const { data, error } = await supabase
        .from('projects')
        .insert({
          name: input.name.trim(),
          key: input.key.trim().toUpperCase(),
          description: input.description?.trim() ?? '',
          color: input.color,
          created_by: input.created_by,
        })
        .select('*')
        .single();
      if (error) throw new Error(error.message);

      if (input.includeCreator !== false) {
        await supabase.from('project_members').insert({
          project_id: data.id,
          user_id: input.created_by,
        });
      }

      return data as Project;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['projects'] });
      void qc.invalidateQueries({ queryKey: ['project-members'] });
    },
  });

  const updateProject = useMutation({
    mutationFn: async (input: {
      id: string;
      name: string;
      key: string;
      description: string;
      color: string;
    }) => {
      const { error } = await supabase
        .from('projects')
        .update({
          name: input.name.trim(),
          key: input.key.trim().toUpperCase(),
          description: input.description.trim(),
          color: input.color,
        })
        .eq('id', input.id);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['projects'] });
    },
  });

  const deleteProject = useMutation({
    mutationFn: async (id: string) => {
      // Remove any stored attachments in Storage before cascading delete
      const { data: attachments } = await supabase
        .from('story_attachments')
        .select('file_path')
        .eq('project_id', id);
      if (attachments && attachments.length > 0) {
        await supabase.storage
          .from('story-attachments')
          .remove(attachments.map((a) => a.file_path as string));
      }

      const { error } = await supabase.from('projects').delete().eq('id', id);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['projects'] });
    },
  });

  const addMember = useMutation({
    mutationFn: async ({ pId, userId }: { pId: string; userId: string }) => {
      const { error } = await supabase
        .from('project_members')
        .insert({ project_id: pId, user_id: userId });
      if (error) throw new Error(error.message);
    },
    onSuccess: (_d, vars) => {
      void qc.invalidateQueries({ queryKey: ['project-members', vars.pId] });
    },
  });

  const removeMember = useMutation({
    mutationFn: async ({ pId, userId }: { pId: string; userId: string }) => {
      const { error } = await supabase
        .from('project_members')
        .delete()
        .eq('project_id', pId)
        .eq('user_id', userId);
      if (error) throw new Error(error.message);
    },
    onSuccess: (_d, vars) => {
      void qc.invalidateQueries({ queryKey: ['project-members', vars.pId] });
    },
  });

  const updateUserRole = useMutation({
    mutationFn: async ({ userId, role }: { userId: string; role: 'admin' | 'member' }) => {
      const { error } = await supabase
        .from('profiles')
        .update({ role })
        .eq('id', userId);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['profiles'] });
    },
  });

  const updateUserSpecialty = useMutation({
    mutationFn: async ({
      userId,
      specialty,
    }: {
      userId: string;
      specialty: string | null;
    }) => {
      const { error } = await supabase
        .from('profiles')
        .update({ specialty: specialty || null })
        .eq('id', userId);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['profiles'] });
      void qc.invalidateQueries({ queryKey: ['project-members'] });
    },
  });

  const createColumn = useMutation({
    mutationFn: async (input: {
      project_id: string;
      name: string;
      color: string;
      position: number;
      is_done?: boolean;
    }) => {
      const slug = slugifyColumnName(input.name);
      const { data, error } = await supabase
        .from('board_columns')
        .insert({
          project_id: input.project_id,
          name: input.name.trim(),
          slug,
          color: input.color,
          position: input.position,
          is_done: Boolean(input.is_done),
        })
        .select('*')
        .single();
      if (error) throw new Error(error.message);
      return data as BoardColumn;
    },
    onSuccess: (_d, vars) => {
      void qc.invalidateQueries({ queryKey: ['board-columns', vars.project_id] });
    },
  });

  const updateColumn = useMutation({
    mutationFn: async (input: {
      id: string;
      project_id: string;
      name?: string;
      color?: string;
      position?: number;
      is_done?: boolean;
    }) => {
      const patch: Record<string, unknown> = {};
      if (input.name !== undefined) {
        patch.name = input.name.trim();
        patch.slug = slugifyColumnName(input.name);
      }
      if (input.color !== undefined) patch.color = input.color;
      if (input.position !== undefined) patch.position = input.position;
      if (input.is_done !== undefined) patch.is_done = input.is_done;

      const { error } = await supabase
        .from('board_columns')
        .update(patch)
        .eq('id', input.id);
      if (error) throw new Error(error.message);
    },
    onSuccess: (_d, vars) => {
      void qc.invalidateQueries({ queryKey: ['board-columns', vars.project_id] });
    },
  });

  const deleteColumn = useMutation({
    mutationFn: async ({ id }: { id: string; project_id: string }) => {
      const { error } = await supabase.from('board_columns').delete().eq('id', id);
      if (error) throw new Error(error.message);
    },
    onSuccess: (_d, vars) => {
      void qc.invalidateQueries({ queryKey: ['board-columns', vars.project_id] });
    },
  });

  const createTag = useMutation({
    mutationFn: async (input: {
      project_id: string;
      name: string;
      color: string;
      text_color: string;
    }) => {
      const { data, error } = await supabase
        .from('tags')
        .insert({
          project_id: input.project_id,
          name: input.name.trim(),
          color: input.color,
          text_color: input.text_color,
        })
        .select('*')
        .single();
      if (error) throw new Error(error.message);
      return data as Tag;
    },
    onSuccess: (_d, vars) => {
      void qc.invalidateQueries({ queryKey: ['project-tags', vars.project_id] });
    },
  });

  const saveStory = useMutation({
    mutationFn: async (input: {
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
      position?: number;
      created_by?: string | null;
      tagIds: string[];
    }) => {
      let storyId = input.id;

      if (storyId) {
        const { error } = await supabase
          .from('stories')
          .update({
            column_id: input.column_id,
            title: input.title.trim(),
            description: input.description,
            design_url: input.design_url?.trim() || null,
            acceptance_criteria: input.acceptance_criteria,
            priority: input.priority,
            due_date: input.due_date || null,
            assignee_id: input.assignee_id || null,
          })
          .eq('id', storyId);
        if (error) throw new Error(error.message);
      } else {
        const { data, error } = await supabase
          .from('stories')
          .insert({
            project_id: input.project_id,
            column_id: input.column_id,
            code: '',
            title: input.title.trim(),
            description: input.description,
            design_url: input.design_url?.trim() || null,
            acceptance_criteria: input.acceptance_criteria,
            priority: input.priority,
            due_date: input.due_date || null,
            assignee_id: input.assignee_id || null,
            position: input.position ?? Date.now(),
            created_by: input.created_by ?? null,
          })
          .select('id')
          .single();
        if (error) throw new Error(error.message);
        storyId = data.id as string;
      }

      // Sync story_tags
      await supabase.from('story_tags').delete().eq('story_id', storyId);
      if (input.tagIds.length > 0) {
        const { error: tagErr } = await supabase
          .from('story_tags')
          .insert(input.tagIds.map((tag_id) => ({ story_id: storyId!, tag_id })));
        if (tagErr) throw new Error(tagErr.message);
      }

      return storyId;
    },
    onSuccess: async (_d, vars) => {
      await qc.invalidateQueries({ queryKey: ['stories', vars.project_id] });
    },
  });

  const patchStory = useMutation({
    mutationFn: async (input: {
      storyId: string;
      projectId: string;
      patch: Partial<{
        column_id: string;
        title: string;
        description: string;
        design_url: string | null;
        acceptance_criteria: AcceptanceCriterion[];
        priority: StoryPriority;
        due_date: string | null;
        assignee_id: string | null;
      }>;
      optimisticAssignee?: Profile | null;
    }) => {
      const { error } = await supabase
        .from('stories')
        .update(input.patch)
        .eq('id', input.storyId);
      if (error) throw new Error(error.message);
    },
    onMutate: async (vars) => {
      await qc.cancelQueries({ queryKey: ['stories', vars.projectId] });
      const previous = qc.getQueryData<Story[]>(['stories', vars.projectId]);
      if (previous) {
        qc.setQueryData<Story[]>(
          ['stories', vars.projectId],
          previous.map((s) => {
            if (s.id !== vars.storyId) return s;
            const next: Story = {
              ...s,
              ...vars.patch,
            };
            if ('assignee_id' in vars.patch && vars.optimisticAssignee !== undefined) {
              next.assignee = vars.optimisticAssignee;
            }
            return next;
          }),
        );
      }
      return { previous, projectId: vars.projectId };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.previous) {
        qc.setQueryData(['stories', ctx.projectId], ctx.previous);
      }
    },
    onSettled: (_d, _err, vars) => {
      void qc.invalidateQueries({ queryKey: ['stories', vars.projectId] });
    },
  });

  const syncStoryTags = useMutation({
    mutationFn: async (input: {
      storyId: string;
      projectId: string;
      tags: Tag[];
    }) => {
      const { error: delErr } = await supabase
        .from('story_tags')
        .delete()
        .eq('story_id', input.storyId);
      if (delErr) throw new Error(delErr.message);

      if (input.tags.length > 0) {
        const { error: insErr } = await supabase
          .from('story_tags')
          .insert(input.tags.map((t) => ({ story_id: input.storyId, tag_id: t.id })));
        if (insErr) throw new Error(insErr.message);
      }
    },
    onMutate: async (vars) => {
      await qc.cancelQueries({ queryKey: ['stories', vars.projectId] });
      const previous = qc.getQueryData<Story[]>(['stories', vars.projectId]);
      if (previous) {
        qc.setQueryData<Story[]>(
          ['stories', vars.projectId],
          previous.map((s) =>
            s.id === vars.storyId ? { ...s, tags: vars.tags } : s,
          ),
        );
      }
      return { previous, projectId: vars.projectId };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.previous) {
        qc.setQueryData(['stories', ctx.projectId], ctx.previous);
      }
    },
    onSettled: (_d, _err, vars) => {
      void qc.invalidateQueries({ queryKey: ['stories', vars.projectId] });
    },
  });

  const moveStory = useMutation({
    mutationFn: async (input: {
      storyId: string;
      columnId: string;
      position: number;
    }) => {
      const { error } = await supabase
        .from('stories')
        .update({ column_id: input.columnId, position: input.position })
        .eq('id', input.storyId);
      if (error) throw new Error(error.message);
    },
    onMutate: async (vars) => {
      if (!projectId) return;
      await qc.cancelQueries({ queryKey: ['stories', projectId] });
      const previous = qc.getQueryData<Story[]>(['stories', projectId]);
      if (previous) {
        qc.setQueryData<Story[]>(
          ['stories', projectId],
          previous
            .map((s) =>
              s.id === vars.storyId
                ? { ...s, column_id: vars.columnId, position: vars.position }
                : s,
            )
            .sort((a, b) => a.position - b.position),
        );
      }
      return { previous };
    },
    onError: (_err, _vars, ctx) => {
      if (projectId && ctx?.previous) {
        qc.setQueryData(['stories', projectId], ctx.previous);
      }
    },
    onSettled: () => {
      if (projectId) {
        void qc.invalidateQueries({ queryKey: ['stories', projectId] });
      }
    },
  });

  const toggleArchiveStory = useMutation({
    mutationFn: async ({ id, archive }: { id: string; archive: boolean }) => {
      const { error } = await supabase
        .from('stories')
        .update({ archived_at: archive ? new Date().toISOString() : null })
        .eq('id', id);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      if (projectId) void qc.invalidateQueries({ queryKey: ['stories', projectId] });
    },
  });

  const deleteStory = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('stories').delete().eq('id', id);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      if (projectId) void qc.invalidateQueries({ queryKey: ['stories', projectId] });
    },
  });

  const uploadAttachment = useMutation({
    mutationFn: async (input: {
      projectId: string;
      storyId: string;
      file: File;
      uploadedBy: string;
    }) => {
      const optimized = await optimizeImageFile(input.file, {
        maxDimension: 1600,
        quality: 0.8,
      });
      const safeName = optimized.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      const filePath = `${input.projectId}/${input.storyId}/${Date.now()}-${safeName}`;

      const { error: upErr } = await supabase.storage
        .from('story-attachments')
        .upload(filePath, optimized, { contentType: optimized.type });
      if (upErr) throw new Error(upErr.message);

      const { error: dbErr } = await supabase.from('story_attachments').insert({
        story_id: input.storyId,
        project_id: input.projectId,
        file_path: filePath,
        file_name: optimized.name,
        mime_type: optimized.type,
        size_bytes: optimized.size,
        uploaded_by: input.uploadedBy,
      });
      if (dbErr) throw new Error(dbErr.message);
    },
    onSuccess: (_d, vars) => {
      void qc.invalidateQueries({ queryKey: ['stories', vars.projectId] });
    },
  });

  const deleteAttachment = useMutation({
    mutationFn: async (att: StoryAttachment) => {
      await supabase.storage.from('story-attachments').remove([att.file_path]);
      const { error } = await supabase
        .from('story_attachments')
        .delete()
        .eq('id', att.id);
      if (error) throw new Error(error.message);
    },
    onSuccess: (_d, att) => {
      void qc.invalidateQueries({ queryKey: ['stories', att.project_id] });
    },
  });

  return {
    createProject,
    updateProject,
    deleteProject,
    addMember,
    removeMember,
    updateUserRole,
    updateUserSpecialty,
    createColumn,
    updateColumn,
    deleteColumn,
    createTag,
    saveStory,
    patchStory,
    syncStoryTags,
    moveStory,
    toggleArchiveStory,
    deleteStory,
    uploadAttachment,
    deleteAttachment,
  };
}
