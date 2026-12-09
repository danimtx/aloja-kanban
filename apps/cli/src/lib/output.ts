import pc from 'picocolors';
import type { StoryPriority } from '@aloja/shared';

export function printJson(data: unknown): void {
  process.stdout.write(JSON.stringify(data, null, 2) + '\n');
}

export function fail(error: unknown, jsonMode = false): never {
  const message = error instanceof Error ? error.message : String(error);
  if (jsonMode) {
    process.stdout.write(JSON.stringify({ ok: false, error: message }, null, 2) + '\n');
  } else {
    process.stderr.write(`${pc.red('✖')} ${message}\n`);
  }
  process.exit(1);
}

export function formatPriority(priority: StoryPriority): string {
  switch (priority) {
    case 'urgent':
      return pc.magenta('urgente');
    case 'high':
      return pc.red('alta');
    case 'medium':
      return pc.yellow('media');
    case 'low':
    default:
      return pc.cyan('baja');
  }
}

export function printTable(headers: string[], rows: string[][]): void {
  if (rows.length === 0) return;

  const stripAnsi = (str: string) => str.replace(/\x1B\[[0-9;]*m/g, '');
  const widths = headers.map((header, colIdx) => {
    const maxRow = Math.max(...rows.map((row) => stripAnsi(row[colIdx] ?? '').length), 0);
    return Math.max(stripAnsi(header).length, maxRow);
  });

  const padCell = (value: string, width: number) => {
    const visibleLen = stripAnsi(value).length;
    return value + ' '.repeat(Math.max(0, width - visibleLen));
  };

  const headerLine = headers.map((h, i) => pc.bold(pc.dim(padCell(h, widths[i])))).join('  ');
  const divider = widths.map((w) => pc.dim('─'.repeat(w))).join('  ');

  process.stdout.write(`${headerLine}\n${divider}\n`);
  for (const row of rows) {
    const line = row.map((cell, i) => padCell(cell ?? '', widths[i])).join('  ');
    process.stdout.write(`${line}\n`);
  }
}
