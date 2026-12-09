import * as p from '@clack/prompts';
import type { Command } from 'commander';
import pc from 'picocolors';
import type { BoardColumn, Project } from '@aloja/shared';
import {
  resolveActiveProjectKey,
  writeLocalProjectConfig,
  writeStoredConfig,
} from '../lib/config.js';
import { fail, printJson, printTable } from '../lib/output.js';
import { requireActiveProject, requireAuth } from '../lib/supabase.js';

export function registerProjectCommands(program: Command): void {
  const projectsCmd = program
    .command('projects')
    .alias('project')
    .description('Lista y selecciona proyectos Kanban');

  projectsCmd
    .command('list')
    .alias('ls')
    .description('Lista los proyectos a los que tienes acceso')
    .option('--json', 'Salida en formato JSON')
    .action(async (opts: { json?: boolean }) => {
      try {
        const { supabase } = await requireAuth();
        const activeKey = resolveActiveProjectKey();

        const { data, error } = await supabase
          .from('projects')
          .select('*')
          .order('created_at', { ascending: true });

        if (error) throw new Error(error.message);
        const projects = (data ?? []) as Project[];

        if (opts.json) {
          printJson({
            ok: true,
            activeProjectKey: activeKey,
            projects: projects.map((proj) => ({
              id: proj.id,
              key: proj.key,
              name: proj.name,
              description: proj.description,
              active: proj.key === activeKey,
            })),
          });
          return;
        }

        if (projects.length === 0) {
          console.log(pc.dim('No tienes proyectos asignados todavía.'));
          return;
        }

        printTable(
          ['', 'CLAVE', 'NOMBRE', 'DESCRIPCIÓN'],
          projects.map((proj) => [
            proj.key === activeKey ? pc.green('●') : ' ',
            pc.bold(pc.cyan(proj.key)),
            proj.name,
            pc.dim(proj.description || '—'),
          ])
        );
      } catch (err) {
        fail(err, Boolean(opts.json));
      }
    });

  projectsCmd
    .command('use [key]')
    .description('Selecciona el proyecto activo (global o en .aloja-kanban.json del repo actual)')
    .option('-l, --local', 'Guarda el proyecto en .aloja-kanban.json de la carpeta actual')
    .option('-g, --global', 'Guarda el proyecto como predeterminado global')
    .option('--json', 'Salida en formato JSON')
    .action(async (keyArg: string | undefined, opts: { local?: boolean; global?: boolean; json?: boolean }) => {
      try {
        const { supabase } = await requireAuth();
        const { data, error } = await supabase
          .from('projects')
          .select('*')
          .order('created_at', { ascending: true });

        if (error) throw new Error(error.message);
        const projects = (data ?? []) as Project[];

        if (projects.length === 0) {
          throw new Error('No tienes proyectos disponibles.');
        }

        let selectedKey = keyArg?.trim().toUpperCase();
        if (!selectedKey) {
          if (opts.json || !process.stdin.isTTY) {
            throw new Error('Debes indicar la clave del proyecto: `aloja projects use <KEY>`.');
          }
          const choice = await p.select({
            message: 'Elige el proyecto activo:',
            options: projects.map((proj) => ({
              value: proj.key,
              label: `[${proj.key}] ${proj.name}`,
            })),
          });
          if (p.isCancel(choice)) process.exit(0);
          selectedKey = choice;
        }

        const matched = projects.find((proj) => proj.key.toUpperCase() === selectedKey);
        if (!matched) {
          throw new Error(`No tienes acceso al proyecto "${selectedKey}".`);
        }

        if (opts.local) {
          const filePath = writeLocalProjectConfig(matched.key);
          if (opts.json) {
            printJson({ ok: true, scope: 'local', project: matched.key, filePath });
          } else {
            console.log(
              `${pc.green('✔')} Proyecto activo local: ${pc.bold(matched.key)} (${pc.dim(filePath)})`
            );
          }
        } else {
          writeStoredConfig({ defaultProjectKey: matched.key });
          if (opts.json) {
            printJson({ ok: true, scope: 'global', project: matched.key });
          } else {
            console.log(
              `${pc.green('✔')} Proyecto activo global: ${pc.bold(matched.key)} (${matched.name})`
            );
          }
        }
      } catch (err) {
        fail(err, Boolean(opts.json));
      }
    });

  const columnsCmd = program
    .command('columns')
    .alias('column')
    .description('Consulta las columnas del tablero Kanban');

  columnsCmd
    .command('list')
    .alias('ls')
    .description('Lista las columnas y sus slugs del proyecto activo')
    .option('-p, --project <key>', 'Clave del proyecto')
    .option('--json', 'Salida en formato JSON')
    .action(async (opts: { project?: string; json?: boolean }) => {
      try {
        const { supabase } = await requireAuth();
        const project = await requireActiveProject(supabase, opts.project);

        const { data, error } = await supabase
          .from('board_columns')
          .select('*')
          .eq('project_id', project.id)
          .order('position', { ascending: true });

        if (error) throw new Error(error.message);
        const columns = (data ?? []) as BoardColumn[];

        if (opts.json) {
          printJson({
            ok: true,
            project: { id: project.id, key: project.key, name: project.name },
            columns: columns.map((c) => ({
              id: c.id,
              name: c.name,
              slug: c.slug,
              position: c.position,
              is_done: c.is_done,
              wip_limit: c.wip_limit,
            })),
          });
          return;
        }

        printTable(
          ['POS', 'SLUG', 'NOMBRE', 'FINAL'],
          columns.map((c) => [
            String(c.position),
            pc.cyan(c.slug),
            pc.bold(c.name),
            c.is_done ? pc.green('sí') : pc.dim('no'),
          ])
        );
      } catch (err) {
        fail(err, Boolean(opts.json));
      }
    });
}
