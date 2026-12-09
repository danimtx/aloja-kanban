import * as p from '@clack/prompts';
import type { Command } from 'commander';
import pc from 'picocolors';
import {
  clearSession,
  findLocalProjectConfig,
  resolveActiveProjectKey,
  resolveConfig,
} from '../lib/config.js';
import { printBanner } from '../lib/banner.js';
import { fail, printJson } from '../lib/output.js';
import { requireAuth, signInWithUsername } from '../lib/supabase.js';

export function registerAuthCommands(program: Command): void {
  program
    .command('login')
    .description('Inicia sesión con tu usuario y contraseña de Aloja Kanban')
    .option('-u, --username <username>', 'Nombre de usuario')
    .option('-p, --password <password>', 'Contraseña')
    .option('--json', 'Salida en formato JSON')
    .action(async (opts: { username?: string; password?: string; json?: boolean }) => {
      try {
        if (!opts.json) {
          printBanner('Inicia sesión en tu espacio de trabajo');
        }

        let username = opts.username;
        let password = opts.password;

        if (!username) {
          if (opts.json || !process.stdin.isTTY) {
            throw new Error('Debes indicar --username y --password en modo no interactivo.');
          }
          const res = await p.text({
            message: 'Usuario:',
            validate(v) {
              if (!v.trim()) return 'Ingresa tu usuario.';
            },
          });
          if (p.isCancel(res)) process.exit(0);
          username = res;
        }

        if (!password) {
          if (opts.json || !process.stdin.isTTY) {
            throw new Error('Debes indicar --password en modo no interactivo.');
          }
          const res = await p.password({
            message: 'Contraseña:',
            validate(v) {
              if (!v) return 'Ingresa tu contraseña.';
            },
          });
          if (p.isCancel(res)) process.exit(0);
          password = res;
        }

        const { profile } = await signInWithUsername(username, password);

        if (opts.json) {
          printJson({
            ok: true,
            user: {
              id: profile.id,
              username: profile.username,
              display_name: profile.display_name,
              role: profile.role,
              specialty: profile.specialty,
            },
          });
        } else {
          console.log(
            `${pc.green('✔')} Sesión iniciada como ${pc.bold(`@${profile.username}`)} (${profile.role})`
          );
        }
      } catch (err) {
        fail(err, Boolean(opts.json));
      }
    });

  program
    .command('logout')
    .description('Cierra la sesión local guardada')
    .option('--json', 'Salida en formato JSON')
    .action((opts: { json?: boolean }) => {
      clearSession();
      if (opts.json) {
        printJson({ ok: true, loggedOut: true });
      } else {
        console.log(`${pc.green('✔')} Sesión cerrada.`);
      }
    });

  program
    .command('whoami')
    .description('Muestra el usuario autenticado y el proyecto activo')
    .option('--json', 'Salida en formato JSON')
    .action(async (opts: { json?: boolean }) => {
      try {
        const { profile } = await requireAuth();
        const activeProjectKey = resolveActiveProjectKey();
        const localFile = findLocalProjectConfig();
        const config = resolveConfig();

        if (opts.json) {
          printJson({
            ok: true,
            user: {
              id: profile.id,
              username: profile.username,
              display_name: profile.display_name,
              role: profile.role,
              specialty: profile.specialty,
            },
            activeProjectKey,
            localProjectConfig: localFile?.filePath ?? null,
            supabaseUrl: config?.supabaseUrl ?? null,
          });
          return;
        }

        console.log(`${pc.green('●')} ${pc.bold(`@${profile.username}`)} ${pc.dim(`(${profile.role})`)}`);
        if (profile.display_name) console.log(`  Nombre: ${profile.display_name}`);
        if (profile.specialty) console.log(`  Especialidad: ${profile.specialty}`);
        console.log(
          `  Proyecto activo: ${activeProjectKey ? pc.cyan(activeProjectKey) : pc.dim('ninguno')}`
        );
        if (localFile) {
          console.log(`  Config local: ${pc.dim(localFile.filePath)}`);
        }
      } catch (err) {
        fail(err, Boolean(opts.json));
      }
    });
}
