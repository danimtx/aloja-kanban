import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export type SkillScope = 'global' | 'project';

export interface SkillTarget {
  id: string;
  label: string;
  globalDir: string;
  projectDir: string;
}

export const SKILL_TARGETS: SkillTarget[] = [
  {
    id: 'agents',
    label: 'Estándar universal (.agents/skills — Antigravity, Codex, OpenCode, etc.)',
    globalDir: path.join(os.homedir(), '.agents', 'skills', 'aloja-kanban'),
    projectDir: path.join('.agents', 'skills', 'aloja-kanban'),
  },
  {
    id: 'claude',
    label: 'Claude Code (.claude/skills)',
    globalDir: path.join(os.homedir(), '.claude', 'skills', 'aloja-kanban'),
    projectDir: path.join('.claude', 'skills', 'aloja-kanban'),
  },
  {
    id: 'cursor',
    label: 'Cursor (.cursor/skills)',
    globalDir: path.join(os.homedir(), '.cursor', 'skills', 'aloja-kanban'),
    projectDir: path.join('.cursor', 'skills', 'aloja-kanban'),
  },
];

export const ALOJA_SKILL_CONTENT = `---
name: aloja-kanban
description: Gestiona Historias de Usuario (HUs), columnas y proyectos en Aloja Kanban usando la CLI \`aloja\`. Úsala cuando el usuario pida consultar sus HUs, revisar detalles/criterios de aceptación/capturas, crear nuevas HUs, asignar responsables o mover tarjetas entre columnas del tablero Kanban.
---

# Aloja Kanban CLI — Guía para Agentes de IA

Usa el binario \`aloja\` con la bandera \`--json\` para obtener salidas estructuradas y confiables sin prompts interactivos.

## 1. Verificar sesión y proyecto activo

\`\`\`bash
aloja whoami --json
aloja projects list --json
\`\`\`

Si no hay proyecto activo configurado en \`.aloja-kanban.json\` o de forma global, selecciona uno con:

\`\`\`bash
aloja projects use <KEY> --local
\`\`\`

(O pasa \`--project <KEY>\` en cada comando.)

## 2. Consultar columnas disponibles (slugs)

Las columnas son dinámicas por proyecto. Consulta sus \`slug\` antes de mover o filtrar HUs:

\`\`\`bash
aloja columns list --json
\`\`\`

Ejemplos típicos de \`slug\`: \`todo\`, \`in-progress\`, \`in-review\`, \`done\`.

## 3. Listar Historias de Usuario (HUs)

\`\`\`bash
# Solo las asignadas al usuario autenticado
aloja stories list --mine --json

# Todas las HUs del proyecto activo
aloja stories list --json

# Filtrar por columna, prioridad o texto
aloja stories list --column todo --priority high --search "login" --json
\`\`\`

## 4. Leer el detalle completo de una HU antes de programar

Incluye descripción, criterios de aceptación (checklist), etiquetas, enlace de diseño y **URLs firmadas de las imágenes adjuntas**:

\`\`\`bash
aloja stories get <CODE> --json
\`\`\`

Ejemplo: \`aloja stories get APP-12 --json\`.

## 5. Flujo recomendado al trabajar en una HU

1. Lee la HU con \`aloja stories get <CODE> --json\`.
2. Muévela a progreso:
   \`\`\`bash
   aloja stories move <CODE> in-progress --json
   \`\`\`
3. Implementa los cambios cumpliendo cada criterio de aceptación.
4. Al terminar, actualiza los criterios completados si corresponde y mueve la HU a revisión o hecho:
   \`\`\`bash
   aloja stories move <CODE> in-review --json
   \`\`\`

## 6. Crear, editar y asignar HUs

\`\`\`bash
# Crear HU
aloja stories create \\
  --title "Implementar filtro por etiquetas" \\
  --description "Como miembro quiero filtrar el tablero por tag..." \\
  --priority medium \\
  --column todo \\
  --assignee <username> \\
  --due 2026-05-01 \\
  --criteria "Filtro visible en cabecera" \\
  --criteria "Combinable con búsqueda por texto" \\
  --json

# Editar HU
aloja stories edit <CODE> --title "Nuevo título" --priority high --json

# Asignar responsable (o "none" para desasignar)
aloja stories assign <CODE> <username> --json
\`\`\`

## 7. Manejo de errores

- Si \`aloja\` responde que falta configuración o sesión, indica al usuario que ejecute \`aloja setup\` o \`aloja login\` en su terminal (nunca pidas ni guardes contraseñas en archivos del repositorio).
- Si una columna no existe, consulta \`aloja columns list --json\` para usar el \`slug\` exacto.
`;

export function detectGlobalSkillTargets(): string[] {
  const targets = ['agents'];
  if (fs.existsSync(path.join(os.homedir(), '.claude'))) {
    targets.push('claude');
  }
  if (fs.existsSync(path.join(os.homedir(), '.cursor'))) {
    targets.push('cursor');
  }
  return targets;
}

export function installSkillFiles(options: {
  scope: SkillScope;
  targetIds: string[];
  cwd?: string;
}): string[] {
  const cwd = path.resolve(options.cwd ?? process.cwd());
  const writtenPaths: string[] = [];

  for (const targetId of options.targetIds) {
    const target = SKILL_TARGETS.find((t) => t.id === targetId);
    if (!target) continue;

    const dir =
      options.scope === 'global' ? target.globalDir : path.join(cwd, target.projectDir);
    fs.mkdirSync(dir, { recursive: true });
    const filePath = path.join(dir, 'SKILL.md');
    fs.writeFileSync(filePath, ALOJA_SKILL_CONTENT, 'utf8');
    writtenPaths.push(filePath);
  }

  return writtenPaths;
}
