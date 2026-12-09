import pc from 'picocolors';

const PALETTE: Record<string, [number, number, number] | null> = {
  '.': null, // transparente (esquinas redondeadas)
  G: [163, 230, 53], // #A3E635 fondo verde lima
  K: [13, 13, 15], // #0D0D0F contorno oscuro y barras Kanban
  F: [254, 243, 199], // #FEF3C7 espuma cremosa
  A: [240, 194, 115], // #F0C273 aloja superior
  B: [201, 138, 62], // #C98A3E aloja inferior
};

// 15x14 px -> 7 filas de terminal usando bloques medios (▀)
const LOGO_GRID = [
  '..GGGGGGGGGGG..',
  '.GGGGGGGGGGGGG.',
  'GGGGKKKKKKKGGGG',
  'GGGKFFFFFFFKGGG',
  'GGKFFFFFFFFFKGG',
  'GGGKKKKKKKKKGGG',
  'GGGKAAAAAAAKGGG',
  'GGGKAKAKAKAKGGG',
  'GGGKAKAKAKAKGGG',
  'GGGKAKAKAKAKGGG',
  'GGGKBKBBBKBKGGG',
  'GGGKBBBBBKBKGGG',
  'GGGGKKKKKKKGGGG',
  '.GGGGGGGGGGGGG.',
];

const RESET = '\x1b[0m';
const LIME_FG = '\x1b[38;2;163;230;53m';
const AMBER_FG = '\x1b[38;2;246;208;138m';

function fg(rgb: [number, number, number]): string {
  return `\x1b[38;2;${rgb[0]};${rgb[1]};${rgb[2]}m`;
}

function bg(rgb: [number, number, number]): string {
  return `\x1b[48;2;${rgb[0]};${rgb[1]};${rgb[2]}m`;
}

function renderLogoLines(): string[] {
  const lines: string[] = [];

  for (let y = 0; y < LOGO_GRID.length; y += 2) {
    const topRow = LOGO_GRID[y];
    const bottomRow = LOGO_GRID[y + 1] ?? '.'.repeat(topRow.length);
    let line = '';

    for (let x = 0; x < topRow.length; x++) {
      const top = PALETTE[topRow[x]] ?? null;
      const bottom = PALETTE[bottomRow[x]] ?? null;

      if (!top && !bottom) {
        line += `${RESET} `;
      } else if (top && !bottom) {
        line += `${RESET}${fg(top)}▀`;
      } else if (!top && bottom) {
        line += `${RESET}${fg(bottom)}▄`;
      } else if (top && bottom) {
        line += `${fg(top)}${bg(bottom)}▀`;
      }
    }

    lines.push(`${line}${RESET}`);
  }

  return lines;
}

export function printBanner(subtitle = 'Tablero Kanban CLI · Humanos & Agentes IA'): void {
  const logo = renderLogoLines();
  const textLines = [
    '',
    `${LIME_FG}${pc.bold('▄▀█ █   █▀█   █ ▄▀█')}${RESET}  ${pc.bold(pc.white('KANBAN'))}`,
    `${LIME_FG}${pc.bold('█▀█ █▄▄ █▄█ █▄█ █▀█')}${RESET}  ${AMBER_FG}v0.1.0${RESET}`,
    '',
    pc.dim(subtitle),
    pc.dim('─────────────────────────────────────────'),
    `${pc.dim('by')} ${LIME_FG}${pc.bold('danimtx')}${RESET}`,
  ];

  process.stdout.write('\n');
  for (let i = 0; i < logo.length; i++) {
    process.stdout.write(`  ${logo[i]}   ${textLines[i] ?? ''}\n`);
  }
  process.stdout.write('\n');
}
