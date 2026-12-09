import crypto from 'node:crypto';
import * as p from '@clack/prompts';
import type { Command } from 'commander';
import pc from 'picocolors';
import type {
  AcceptanceCriterion,
  BoardColumn,
  Profile,
  Story,
  StoryAttachment,
  StoryPriority,
  Tag,
} from '@aloja/shared';
import { fail, formatPriority, printJson, printTable } from '../lib/output.js';
import { requireActiveProject, requireAuth } from '../lib/supabase.js';

interface StoryRow extends Story {
  column?: Pick<BoardColumn, 'id' | 'name' | 'slug' | 'is_done'> | null;
  story_tags?: Array<{ tag: Tag | null }>;
}

function collectList(value: string, previous: string[]): string[] {
  return [...previous, value];
}

function normalizePriority(input?: string): StoryPriority | undefined {
  if (!input) return undefined;
  const val = input.trim().toLowerCase();
  if (val === 'low' || val === 'medium' || val === 'high' || val === 'urgent') {
    return val;
  }
  throw new Error(`Prioridad inválida "${input}". Usa: low, medium, high o urgent.`);
}

async function resolveStoryByCode(
  supabase: Awaited<ReturnType<typeof requireAuth>>['supabase'],
  code: string
): Promise<StoryRow> {
  const normalized = code.trim().toUpperCase();
  const { data, error } = await supabase
    .from('stories')
    .select(
      `
      *,
      assignee:profiles!stories_assignee_id_fkey(*),
      column:board_columns!stories_column_id_fkey(id, name, slug, is_done),
      story_tags(tag:tags(*)),
      attachments:story_attachments(*)
    `
    )
    .eq('code', normalized)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!data) {
    throw new Error(`No se encontró la HU "${normalized}" o no tienes acceso a su proyecto.`);
  }
  return data as StoryRow;
}

export function registerStoryCommands(program: Command): void {
  const storiesCmd = program
    .command('stories')
    .alias('story')
    .alias('hu')
    .description('Gestiona Historias de Usuario (HUs) en el tablero Kanban');

  // LIST
  storiesCmd
    .command('list')
    .alias('ls')
    .description('Lista las Historias de Usuario del proyecto activo')
    .option('-p, --project <key>', 'Clave del proyecto')
    .option('-m, --mine', 'Filtra solo las HUs asignadas a ti')
    .option('-c, --column <slug>', 'Filtra por slug de columna (ej. todo, in-progress)')
    .option('--priority <level>', 'Filtra por prioridad (low|medium|high|urgent)')
    .option('-s, --search <text>', 'Busca por código o título')
    .option('--archived', 'Incluye HUs archivadas')
    .option('--json', 'Salida en formato JSON')
    .action(
      async (opts: {
        project?: string;
        mine?: boolean;
        column?: string;
        priority?: string;
        search?: string;
        archived?: boolean;
        json?: boolean;
      }) => {
        try {
          const { supabase, userId } = await requireAuth();
          const project = await requireActiveProject(supabase, opts.project);
          const priority = normalizePriority(opts.priority);

          const { data: columnsData, error: colErr } = await supabase
            .from('board_columns')
            .select('*')
            .eq('project_id', project.id)
            .order('position', { ascending: true });

          if (colErr) throw new Error(colErr.message);
          const columns = (columnsData ?? []) as BoardColumn[];
          const colById = new Map(columns.map((c) => [c.id, c]));

          let columnFilterId: string | undefined;
          if (opts.column) {
            const targetCol = columns.find(
              (c) =>
                c.slug.toLowerCase() === opts.column!.trim().toLowerCase() ||
                c.name.toLowerCase() === opts.column!.trim().toLowerCase()
            );
            if (!targetCol) {
              throw new Error(
                `Columna "${opts.column}" no existe. Disponibles: ${columns.map((c) => c.slug).join(', ')}`
              );
            }
            columnFilterId = targetCol.id;
          }

          let query = supabase
            .from('stories')
            .select(
              `
              *,
              assignee:profiles!stories_assignee_id_fkey(id, username, display_name, specialty),
              story_tags(tag:tags(id, name, color))
            `
            )
            .eq('project_id', project.id)
            .order('position', { ascending: true });

          if (!opts.archived) {
            query = query.is('archived_at', null);
          }
          if (opts.mine) {
            query = query.eq('assignee_id', userId);
          }
          if (columnFilterId) {
            query = query.eq('column_id', columnFilterId);
          }
          if (priority) {
            query = query.eq('priority', priority);
          }

          const { data, error } = await query;
          if (error) throw new Error(error.message);

          let stories = (data ?? []) as StoryRow[];
          if (opts.search?.trim()) {
            const q = opts.search.trim().toLowerCase();
            stories = stories.filter(
              (s) =>
                s.code.toLowerCase().includes(q) || s.title.toLowerCase().includes(q)
            );
          }

          // Sort by column position then story position
          stories.sort((a, b) => {
            const colA = colById.get(a.column_id)?.position ?? 999;
            const colB = colById.get(b.column_id)?.position ?? 999;
            if (colA !== colB) return colA - colB;
            return a.position - b.position;
          });

          if (opts.json) {
            printJson({
              ok: true,
              project: { id: project.id, key: project.key, name: project.name },
              count: stories.length,
              stories: stories.map((s) => {
                const col = colById.get(s.column_id);
                return {
                  id: s.id,
                  code: s.code,
                  title: s.title,
                  priority: s.priority,
                  column: col ? { name: col.name, slug: col.slug } : null,
                  assignee: s.assignee
                    ? { username: s.assignee.username, display_name: s.assignee.display_name }
                    : null,
                  due_date: s.due_date,
                  tags: (s.story_tags ?? []).map((st) => st.tag?.name).filter(Boolean),
                  criteria_done: (s.acceptance_criteria ?? []).filter((c) => c.done).length,
                  criteria_total: (s.acceptance_criteria ?? []).length,
                };
              }),
            });
            return;
          }

          if (stories.length === 0) {
            console.log(pc.dim(`No hay HUs que coincidan en ${project.key}.`));
            return;
          }

          printTable(
            ['CÓDIGO', 'ESTADO', 'PRIORIDAD', 'ASIGNADO', 'VENCE', 'TÍTULO'],
            stories.map((s) => {
              const col = colById.get(s.column_id);
              return [
                pc.bold(pc.green(s.code)),
                pc.cyan(col?.slug ?? '—'),
                formatPriority(s.priority),
                s.assignee ? `@${s.assignee.username}` : pc.dim('sin asignar'),
                s.due_date ? pc.dim(s.due_date) : pc.dim('—'),
                s.title,
              ];
            })
          );
        } catch (err) {
          fail(err, Boolean(opts.json));
        }
      }
    );

  // GET DETAIL (with signed URLs for attachments)
  storiesCmd
    .command('get <code>')
    .alias('show')
    .description('Muestra el detalle completo de una HU (criterios, tags y URLs de imágenes)')
    .option('--json', 'Salida en formato JSON')
    .action(async (code: string, opts: { json?: boolean }) => {
      try {
        const { supabase } = await requireAuth();
        const story = await resolveStoryByCode(supabase, code);

        const rawAttachments = (story.attachments ?? []) as StoryAttachment[];
        const attachmentsWithUrls = await Promise.all(
          rawAttachments.map(async (att) => {
            const { data: signed } = await supabase.storage
              .from('story-attachments')
              .createSignedUrl(att.file_path, 3600);
            return {
              id: att.id,
              file_name: att.file_name,
              mime_type: att.mime_type,
              size_bytes: att.size_bytes,
              url: signed?.signedUrl ?? null,
            };
          })
        );

        const tags = (story.story_tags ?? [])
          .map((st) => st.tag)
          .filter((t): t is Tag => Boolean(t));

        const payload = {
          id: story.id,
          code: story.code,
          title: story.title,
          description: story.description,
          design_url: story.design_url,
          priority: story.priority,
          due_date: story.due_date,
          column: story.column ?? null,
          assignee: story.assignee
            ? {
                id: story.assignee.id,
                username: story.assignee.username,
                display_name: story.assignee.display_name,
                specialty: story.assignee.specialty,
              }
            : null,
          acceptance_criteria: story.acceptance_criteria ?? [],
          tags: tags.map((t) => ({ id: t.id, name: t.name })),
          attachments: attachmentsWithUrls,
          created_at: story.created_at,
          updated_at: story.updated_at,
        };

        if (opts.json) {
          printJson({ ok: true, story: payload });
          return;
        }

        console.log(`\n${pc.bold(pc.green(payload.code))}  ${pc.bold(payload.title)}`);
        console.log(
          `${pc.dim('Estado:')} ${pc.cyan(payload.column?.name ?? '—')} (${pc.dim(payload.column?.slug ?? '—')})  ` +
            `${pc.dim('Prioridad:')} ${formatPriority(payload.priority)}  ` +
            `${pc.dim('Asignado:')} ${payload.assignee ? `@${payload.assignee.username}` : pc.dim('sin asignar')}`
        );
        if (payload.due_date) {
          console.log(`${pc.dim('Fecha límite:')} ${payload.due_date}`);
        }
        if (payload.design_url) {
          console.log(`${pc.dim('Diseño:')} ${pc.underline(payload.design_url)}`);
        }
        if (payload.tags.length > 0) {
          console.log(
            `${pc.dim('Etiquetas:')} ${payload.tags.map((t) => pc.bgBlack(pc.white(` ${t.name} `))).join(' ')}`
          );
        }

        console.log(`\n${pc.bold('Descripción')}`);
        console.log(payload.description?.trim() ? payload.description : pc.dim('(sin descripción)'));

        if (payload.acceptance_criteria.length > 0) {
          console.log(`\n${pc.bold('Criterios de aceptación')}`);
          payload.acceptance_criteria.forEach((c, idx) => {
            const mark = c.done ? pc.green('[x]') : pc.dim('[ ]');
            console.log(`  ${idx + 1}. ${mark} ${c.text}`);
          });
        }

        if (payload.attachments.length > 0) {
          console.log(`\n${pc.bold('Adjuntos / Capturas (URL válida 1h)')}`);
          for (const att of payload.attachments) {
            console.log(`  • ${att.file_name}`);
            if (att.url) console.log(`    ${pc.cyan(att.url)}`);
          }
        }
        console.log('');
      } catch (err) {
        fail(err, Boolean(opts.json));
      }
    });

  // CREATE
  storiesCmd
    .command('create')
    .alias('new')
    .description('Crea una nueva Historia de Usuario')
    .option('-p, --project <key>', 'Clave del proyecto')
    .option('-t, --title <title>', 'Título de la HU')
    .option('-d, --description <text>', 'Descripción de la HU')
    .option('--priority <level>', 'Prioridad (low|medium|high|urgent)', 'medium')
    .option('-c, --column <slug>', 'Slug de la columna destino (por defecto la primera)')
    .option('-a, --assignee <username>', 'Usuario asignado')
    .option('--due <YYYY-MM-DD>', 'Fecha límite (YYYY-MM-DD)')
    .option('--design <url>', 'URL de diseño (Figma, etc.)')
    .option('--criteria <text>', 'Criterio de aceptación (repetible)', collectList, [])
    .option('--json', 'Salida en formato JSON')
    .action(
      async (opts: {
        project?: string;
        title?: string;
        description?: string;
        priority?: string;
        column?: string;
        assignee?: string;
        due?: string;
        design?: string;
        criteria: string[];
        json?: boolean;
      }) => {
        try {
          const { supabase, userId } = await requireAuth();
          const project = await requireActiveProject(supabase, opts.project);
          const priority = normalizePriority(opts.priority) ?? 'medium';

          let title = opts.title?.trim();
          let description = opts.description ?? '';

          if (!title) {
            if (opts.json || !process.stdin.isTTY) {
              throw new Error('Debes indicar --title al crear una HU.');
            }
            const t = await p.text({
              message: 'Título de la Historia de Usuario:',
              validate(v) {
                if (!v.trim()) return 'El título es obligatorio.';
              },
            });
            if (p.isCancel(t)) process.exit(0);
            title = t.trim();

            if (!opts.description) {
              const d = await p.text({
                message: 'Descripción (opcional):',
                placeholder: 'Como <rol> quiero <acción> para <beneficio>...',
              });
              if (p.isCancel(d)) process.exit(0);
              description = d ?? '';
            }
          }

          const { data: cols, error: colErr } = await supabase
            .from('board_columns')
            .select('*')
            .eq('project_id', project.id)
            .order('position', { ascending: true });

          if (colErr) throw new Error(colErr.message);
          const columns = (cols ?? []) as BoardColumn[];
          if (columns.length === 0) {
            throw new Error(`El proyecto ${project.key} no tiene columnas configuradas.`);
          }

          let targetColumn = columns[0];
          if (opts.column) {
            const found = columns.find(
              (c) =>
                c.slug.toLowerCase() === opts.column!.trim().toLowerCase() ||
                c.name.toLowerCase() === opts.column!.trim().toLowerCase()
            );
            if (!found) {
              throw new Error(
                `Columna "${opts.column}" no encontrada. Disponibles: ${columns.map((c) => c.slug).join(', ')}`
              );
            }
            targetColumn = found;
          }

          let assigneeId: string | null = null;
          if (opts.assignee) {
            const targetUser = opts.assignee.replace(/^@/, '').trim().toLowerCase();
            const { data: prof, error: profErr } = await supabase
              .from('profiles')
              .select('id, username')
              .eq('username', targetUser)
              .maybeSingle();
            if (profErr) throw new Error(profErr.message);
            if (!prof) throw new Error(`Usuario "@${targetUser}" no encontrado.`);
            assigneeId = (prof as Profile).id;
          }

          const { count } = await supabase
            .from('stories')
            .select('id', { count: 'exact', head: true })
            .eq('column_id', targetColumn.id)
            .is('archived_at', null);

          const criteria: AcceptanceCriterion[] = (opts.criteria ?? []).map((text) => ({
            id: crypto.randomUUID(),
            text: text.trim(),
            done: false,
          }));

          const { data: created, error: createErr } = await supabase
            .from('stories')
            .insert({
              project_id: project.id,
              column_id: targetColumn.id,
              title,
              description,
              priority,
              assignee_id: assigneeId,
              due_date: opts.due || null,
              design_url: opts.design || null,
              acceptance_criteria: criteria,
              position: count ?? 0,
              created_by: userId,
            })
            .select('*')
            .single();

          if (createErr || !created) {
            throw new Error(createErr?.message || 'No se pudo crear la HU.');
          }

          const story = created as Story;
          if (opts.json) {
            printJson({
              ok: true,
              story: {
                id: story.id,
                code: story.code,
                title: story.title,
                priority: story.priority,
                column: { name: targetColumn.name, slug: targetColumn.slug },
              },
            });
          } else {
            console.log(
              `${pc.green('✔')} HU creada: ${pc.bold(pc.green(story.code))} — ${story.title} (${pc.cyan(targetColumn.slug)})`
            );
          }
        } catch (err) {
          fail(err, Boolean(opts.json));
        }
      }
    );

  // EDIT
  storiesCmd
    .command('edit <code>')
    .description('Edita título, descripción, prioridad, fecha límite o criterios de una HU')
    .option('-t, --title <title>', 'Nuevo título')
    .option('-d, --description <text>', 'Nueva descripción')
    .option('--priority <level>', 'Nueva prioridad (low|medium|high|urgent)')
    .option('--due <YYYY-MM-DD|none>', 'Fecha límite (o "none" para quitarla)')
    .option('--design <url|none>', 'URL de diseño (o "none" para quitarla)')
    .option('--add-criteria <text>', 'Agrega un criterio de aceptación (repetible)', collectList, [])
    .option('--check <number>', 'Marca como completado el criterio #N (1-based, repetible)', collectList, [])
    .option('--uncheck <number>', 'Desmarca el criterio #N (1-based, repetible)', collectList, [])
    .option('--json', 'Salida en formato JSON')
    .action(
      async (
        code: string,
        opts: {
          title?: string;
          description?: string;
          priority?: string;
          due?: string;
          design?: string;
          addCriteria: string[];
          check: string[];
          uncheck: string[];
          json?: boolean;
        }
      ) => {
        try {
          const { supabase } = await requireAuth();
          const story = await resolveStoryByCode(supabase, code);

          const patch: Record<string, unknown> = {};
          if (opts.title !== undefined) patch.title = opts.title.trim();
          if (opts.description !== undefined) patch.description = opts.description;
          if (opts.priority !== undefined) patch.priority = normalizePriority(opts.priority);
          if (opts.due !== undefined) {
            patch.due_date = opts.due.toLowerCase() === 'none' ? null : opts.due;
          }
          if (opts.design !== undefined) {
            patch.design_url = opts.design.toLowerCase() === 'none' ? null : opts.design;
          }

          if (
            opts.addCriteria.length > 0 ||
            opts.check.length > 0 ||
            opts.uncheck.length > 0
          ) {
            const criteria: AcceptanceCriterion[] = [...(story.acceptance_criteria ?? [])];
            for (const text of opts.addCriteria) {
              criteria.push({ id: crypto.randomUUID(), text: text.trim(), done: false });
            }
            for (const idxStr of opts.check) {
              const idx = Number.parseInt(idxStr, 10) - 1;
              if (criteria[idx]) criteria[idx] = { ...criteria[idx], done: true };
            }
            for (const idxStr of opts.uncheck) {
              const idx = Number.parseInt(idxStr, 10) - 1;
              if (criteria[idx]) criteria[idx] = { ...criteria[idx], done: false };
            }
            patch.acceptance_criteria = criteria;
          }

          if (Object.keys(patch).length === 0) {
            throw new Error('No indicaste ningún campo para actualizar.');
          }

          const { data: updated, error } = await supabase
            .from('stories')
            .update(patch)
            .eq('id', story.id)
            .select('*')
            .single();

          if (error || !updated) throw new Error(error?.message || 'Error al actualizar la HU.');

          if (opts.json) {
            printJson({ ok: true, story: updated });
          } else {
            console.log(`${pc.green('✔')} HU ${pc.bold(story.code)} actualizada.`);
          }
        } catch (err) {
          fail(err, Boolean(opts.json));
        }
      }
    );

  // ASSIGN
  storiesCmd
    .command('assign <code> <username>')
    .description('Asigna una HU a un usuario del proyecto (usa "none" para desasignar)')
    .option('--json', 'Salida en formato JSON')
    .action(async (code: string, usernameArg: string, opts: { json?: boolean }) => {
      try {
        const { supabase } = await requireAuth();
        const story = await resolveStoryByCode(supabase, code);

        let assigneeId: string | null = null;
        let assigneeUsername: string | null = null;

        const clean = usernameArg.replace(/^@/, '').trim().toLowerCase();
        if (clean !== 'none' && clean !== 'null' && clean !== '-') {
          const { data: prof, error: profErr } = await supabase
            .from('profiles')
            .select('id, username')
            .eq('username', clean)
            .maybeSingle();

          if (profErr) throw new Error(profErr.message);
          if (!prof) throw new Error(`Usuario "@${clean}" no encontrado.`);
          assigneeId = (prof as Profile).id;
          assigneeUsername = (prof as Profile).username;
        }

        const { error } = await supabase
          .from('stories')
          .update({ assignee_id: assigneeId })
          .eq('id', story.id);

        if (error) throw new Error(error.message);

        if (opts.json) {
          printJson({
            ok: true,
            code: story.code,
            assignee: assigneeUsername,
          });
        } else {
          console.log(
            assigneeUsername
              ? `${pc.green('✔')} ${pc.bold(story.code)} asignada a ${pc.cyan(`@${assigneeUsername}`)}.`
              : `${pc.green('✔')} ${pc.bold(story.code)} desasignada.`
          );
        }
      } catch (err) {
        fail(err, Boolean(opts.json));
      }
    });

  // MOVE
  storiesCmd
    .command('move <code> <column>')
    .description('Mueve una HU a otra columna usando su slug (ej. in-progress, in-review, done)')
    .option('--json', 'Salida en formato JSON')
    .action(async (code: string, columnArg: string, opts: { json?: boolean }) => {
      try {
        const { supabase } = await requireAuth();
        const story = await resolveStoryByCode(supabase, code);

        const { data: cols, error: colErr } = await supabase
          .from('board_columns')
          .select('*')
          .eq('project_id', story.project_id)
          .order('position', { ascending: true });

        if (colErr) throw new Error(colErr.message);
        const columns = (cols ?? []) as BoardColumn[];

        const needle = columnArg.trim().toLowerCase();
        const target = columns.find(
          (c) => c.slug.toLowerCase() === needle || c.name.toLowerCase() === needle
        );

        if (!target) {
          throw new Error(
            `Columna "${columnArg}" no existe en este proyecto. Slugs disponibles: ${columns
              .map((c) => c.slug)
              .join(', ')}`
          );
        }

        const { count } = await supabase
          .from('stories')
          .select('id', { count: 'exact', head: true })
          .eq('column_id', target.id)
          .is('archived_at', null);

        const { error } = await supabase
          .from('stories')
          .update({ column_id: target.id, position: count ?? 0 })
          .eq('id', story.id);

        if (error) throw new Error(error.message);

        if (opts.json) {
          printJson({
            ok: true,
            code: story.code,
            from: story.column?.slug ?? null,
            to: target.slug,
            columnName: target.name,
          });
        } else {
          console.log(
            `${pc.green('✔')} ${pc.bold(story.code)} movida a ${pc.cyan(target.name)} (${pc.dim(target.slug)})`
          );
        }
      } catch (err) {
        fail(err, Boolean(opts.json));
      }
    });
}
