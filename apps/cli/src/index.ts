import { Command } from 'commander';
import { registerAuthCommands } from './commands/auth.js';
import { registerProjectCommands } from './commands/projects.js';
import { registerSetupCommands, runSetupWizard } from './commands/setup.js';
import { registerStoryCommands } from './commands/stories.js';
import { readSession, resolveConfig } from './lib/config.js';

const program = new Command();

program
  .name('aloja')
  .description('CLI de Aloja Kanban para gestionar Historias de Usuario (humanos y agentes de IA)')
  .version('0.1.0');

registerSetupCommands(program);
registerAuthCommands(program);
registerProjectCommands(program);
registerStoryCommands(program);

// If invoked with no arguments in an interactive terminal and not yet configured, launch setup wizard
const args = process.argv.slice(2);
if (args.length === 0) {
  if (process.stdin.isTTY && (!resolveConfig() || !readSession())) {
    runSetupWizard().catch((err) => {
      console.error(err instanceof Error ? err.message : String(err));
      process.exit(1);
    });
  } else {
    program.help();
  }
} else {
  program.parseAsync(process.argv).catch((err) => {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  });
}
