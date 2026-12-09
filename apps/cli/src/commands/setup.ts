import * as p from '@clack/prompts';
import type { Command } from 'commander';
import pc from 'picocolors';
import type { Project } from '@aloja/shared';
import {
  getConfigDir,
  readStoredConfig,
  resolveConfig,
  writeLocalProjectConfig,
  writeStoredConfig,
} from '../lib/config.js';
import { printBanner } from '../lib/banner.js';
import { fail, printJson } from '../lib/output.js';
import {
  installSkillFiles,
  SKILL_TARGETS,
  type SkillScope,
} from '../lib/skill.js';
import { signInWithUsername } from '../lib/supabase.js';

function assertNotCancelled<T>(value: T | symbol): T {
  if (p.isCancel(value)) {
    p.cancel('Operación cancelada.');
    process.exit(0);
  }
  return value;
}

export async function runSkillInstallInteractive(options: {
  scope?: SkillScope;
  targets?: string[];
  json?: boolean;
}): Promise<{ scope: SkillScope; files: string[] }> {
  let scope = options.scope;
  let targetIds = options.targets;

  if (!scope) {
    scope = assertNotCancelled(
      await p.select({
        message: '¿Dónde deseas instalar la skill de Aloja Kanban para tus agentes de IA?',
        options: [
          {
            value: 'global' as const,
            label: 'Global (todos tus proyectos)',
            hint: '~/.agents/skills/aloja-kanban/SKILL.md',
          },
          {
            value: 'project' as const,
            label: 'Proyecto actual (solo esta carpeta)',
            hint: './.agents/skills/aloja-kanban/SKILL.md',
          },
        ],
      })
    );
  }

  if (!targetIds || targetIds.length === 0) {
    if (options.json || !process.stdin.isTTY) {
      targetIds = ['agents'];
    } else {
      targetIds = assertNotCancelled(
        await p.multiselect({
          message: '¿Para qué agentes / carpetas quieres instalar la skill?',
          options: SKILL_TARGETS.map((t) => ({
            value: t.id,
            label: t.label,
          })),
          initialValues: ['agents'],
          required: true,
        })
      );
    }
  }

  const files = installSkillFiles({ scope, targetIds });
  return { scope, files };
}

export async function runSetupWizard(): Promise<void> {
  printBanner('Configuración inicial · Humanos & Agentes IA');
  p.intro(pc.bgGreen(pc.black(' Configuración inicial ')));

  const existing = resolveConfig();

  // 1. Supabase connection (never hardcoded in repo)
  const supabaseUrl = assertNotCancelled(
    await p.text({
      message: 'URL de tu proyecto Supabase:',
      placeholder: 'https://xxxxxxxxxxxx.supabase.co',
      initialValue: existing?.supabaseUrl ?? '',
      validate(val) {
        if (!val.trim()) return 'La URL es obligatoria.';
        if (!/^https?:\/\/.+/.test(val.trim())) {
          return 'Debe empezar con https:// o http://';
        }
      },
    })
  );

  const supabaseKey = assertNotCancelled(
    await p.text({
      message: 'Publishable Key de Supabase (sb_publishable_...):',
      placeholder: 'sb_publishable_...',
      initialValue: existing?.supabaseKey ?? '',
      validate(val) {
        if (!val.trim()) return 'La Publishable Key es obligatoria.';
      },
    })
  );

  writeStoredConfig({ supabaseUrl, supabaseKey });

  // 2. Login with username + password
  const username = assertNotCancelled(
    await p.text({
      message: 'Usuario de Aloja Kanban:',
      placeholder: 'tu_usuario',
      validate(val) {
        if (!val.trim()) return 'Ingresa tu nombre de usuario.';
      },
    })
  );

  const password = assertNotCancelled(
    await p.password({
      message: 'Contraseña:',
      validate(val) {
        if (!val) return 'Ingresa tu contraseña.';
      },
    })
  );

  const spin = p.spinner();
  spin.start('Iniciando sesión en Aloja Kanban...');
  let auth;
  try {
    auth = await signInWithUsername(username, password);
    spin.stop(`Sesión iniciada como ${pc.green(`@${auth.profile.username}`)} (${auth.profile.role})`);
  } catch (err) {
    spin.stop('Error de autenticación');
    throw err;
  }

  // 3. Install AI Agent Skill (Global vs Project)
  let chosenScope: SkillScope | null = null;
  const wantSkill = assertNotCancelled(
    await p.confirm({
      message: '¿Quieres instalar la Skill (SKILL.md) para que tus agentes de IA operen esta CLI?',
      initialValue: true,
    })
  );

  if (wantSkill) {
    const result = await runSkillInstallInteractive({});
    chosenScope = result.scope;
    p.log.success(
      `Skill instalada (${result.scope === 'global' ? 'Global' : 'Proyecto'}):\n` +
        result.files.map((f) => `  ${pc.dim('→')} ${pc.cyan(f)}`).join('\n')
    );
  }

  // 4. Optional default project selection
  const { data: projects } = await auth.supabase
    .from('projects')
    .select('*')
    .order('created_at', { ascending: true });

  const projectList = (projects ?? []) as Project[];
  if (projectList.length > 0) {
    const selectedKey = assertNotCancelled(
      await p.select({
        message: 'Selecciona un proyecto Kanban por defecto (puedes cambiarlo luego):',
        options: [
          ...projectList.map((proj) => ({
            value: proj.key,
            label: `[${proj.key}] ${proj.name}`,
          })),
          { value: '__skip__', label: 'Omitir por ahora' },
        ],
      })
    );

    if (selectedKey !== '__skip__') {
      if (chosenScope === 'project') {
        const localPath = writeLocalProjectConfig(selectedKey);
        p.log.success(`Proyecto ${pc.green(selectedKey)} vinculado en ${pc.cyan(localPath)}`);
      } else {
        writeStoredConfig({ defaultProjectKey: selectedKey });
        p.log.success(`Proyecto por defecto configurado globalmente: ${pc.green(selectedKey)}`);
      }
    }
  } else {
    p.log.info('Aún no tienes proyectos asignados. Crea uno en la web o pide acceso a un Admin.');
  }

  p.outro(
    `¡Listo! Prueba ${pc.green('aloja stories list --mine')} o ${pc.green('aloja projects list')}.`
  );
}

export function registerSetupCommands(program: Command): void {
  program
    .command('setup')
    .description('Asistente interactivo: configura Supabase, inicia sesión e instala la Skill de IA')
    .action(async () => {
      try {
        await runSetupWizard();
      } catch (err) {
        fail(err, false);
      }
    });

  program
    .command('config')
    .description('Configura o muestra la conexión local a Supabase (sin guardar claves en el repo)')
    .option('--url <supabaseUrl>', 'URL del proyecto Supabase')
    .option('--key <publishableKey>', 'Publishable Key de Supabase')
    .option('--show', 'Muestra la configuración actual')
    .option('--json', 'Salida en formato JSON')
    .action(async (opts: { url?: string; key?: string; show?: boolean; json?: boolean }) => {
      try {
        if (opts.url || opts.key) {
          const updated = writeStoredConfig({
            supabaseUrl: opts.url,
            supabaseKey: opts.key,
          });
          if (opts.json) {
            printJson({
              ok: true,
              configDir: getConfigDir(),
              supabaseUrl: updated.supabaseUrl,
              hasKey: Boolean(updated.supabaseKey),
              defaultProjectKey: updated.defaultProjectKey ?? null,
            });
          } else {
            console.log(`${pc.green('✔')} Configuración guardada en ${pc.dim(getConfigDir())}`);
          }
          return;
        }

        const resolved = resolveConfig();
        const stored = readStoredConfig();
        if (opts.json) {
          printJson({
            ok: true,
            configured: Boolean(resolved),
            configDir: getConfigDir(),
            supabaseUrl: resolved?.supabaseUrl ?? null,
            hasKey: Boolean(resolved?.supabaseKey),
            defaultProjectKey: stored.defaultProjectKey ?? null,
          });
          return;
        }

        if (!resolved) {
          console.log(
            `${pc.yellow('!')} Sin configuración aún. Ejecuta ${pc.green('aloja setup')} o pasa ${pc.cyan('--url')} y ${pc.cyan('--key')}.`
          );
          return;
        }

        console.log(`${pc.bold('Configuración de Aloja CLI')}`);
        console.log(`  Directorio: ${pc.dim(getConfigDir())}`);
        console.log(`  Supabase URL: ${pc.cyan(resolved.supabaseUrl)}`);
        console.log(
          `  Publishable Key: ${pc.dim(resolved.supabaseKey.slice(0, 18) + '…')}`
        );
        if (stored.defaultProjectKey) {
          console.log(`  Proyecto por defecto: ${pc.green(stored.defaultProjectKey)}`);
        }
      } catch (err) {
        fail(err, Boolean(opts.json));
      }
    });

  const skillCmd = program
    .command('skill')
    .description('Gestiona la Skill (SKILL.md) para agentes de IA');

  skillCmd
    .command('install')
    .description('Instala la skill aloja-kanban de forma global o en el proyecto actual')
    .option('-g, --global', 'Instala globalmente en tu usuario (~/.agents/skills/...)')
    .option('-p, --project', 'Instala solo en el proyecto actual (./.agents/skills/...)')
    .option(
      '-t, --targets <list>',
      'Destinos separados por coma: agents,claude,cursor (por defecto interactivo o agents)'
    )
    .option('--json', 'Salida en formato JSON')
    .action(
      async (opts: {
        global?: boolean;
        project?: boolean;
        targets?: string;
        json?: boolean;
      }) => {
        try {
          if (opts.global && opts.project) {
            throw new Error('Usa solo --global o --project, no ambos a la vez.');
          }
          const scope: SkillScope | undefined = opts.global
            ? 'global'
            : opts.project
              ? 'project'
              : undefined;
          const targets = opts.targets
            ? opts.targets
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean)
            : undefined;

          if (opts.json && !scope) {
            throw new Error('Con --json debes especificar --global o --project.');
          }

          const result = await runSkillInstallInteractive({
            scope,
            targets,
            json: Boolean(opts.json),
          });

          if (opts.json) {
            printJson({ ok: true, scope: result.scope, files: result.files });
          } else {
            console.log(
              `${pc.green('✔')} Skill instalada (${result.scope === 'global' ? 'Global' : 'Proyecto'}):`
            );
            for (const f of result.files) {
              console.log(`  ${pc.dim('→')} ${pc.cyan(f)}`);
            }
          }
        } catch (err) {
          fail(err, Boolean(opts.json));
        }
      }
    );
}
