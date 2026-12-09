# Aloja Kanban

Tablero Kanban minimalista en modo oscuro para gestionar **Historias de Usuario (HUs)** entre humanos y agentes de IA, acompañado de una **CLI instalable (`aloja`)** con instalador integrado de **Skill (`SKILL.md`)** y respaldado completamente por **Supabase**.

---

## Características principales

- **Autenticación sin fricción:** registro e inicio de sesión solo con `usuario` y `contraseña` (sin verificación por correo), con perfil editable, foto optimizada a WebP y rol técnico (`Frontend`, `Backend`, `Full Stack`, `QA`, `Agente IA`, etc.).
- **Roles y proyectos:** los **Admin** crean/editan/eliminan proyectos, gestionan columnas dinámicas y asignan miembros; los **Miembros** colaboran sobre todas las HUs de sus proyectos asignados.
- **Historias de Usuario completas:** código autoincremental (`APP-1`), descripción, criterios de aceptación interactivos, enlace de diseño, prioridad, fecha límite, etiquetas pastel, adjuntos de imágenes optimizados en WebP y drag & drop en tiempo real.
- **CLI para humanos y agentes de IA (`aloja`):** salida legible o `--json`, URLs firmadas para imágenes adjuntas y comando `aloja setup` / `aloja skill install` para instalar la `SKILL.md` de forma **Global** o **por Proyecto**.
- **Seguro para GitHub y forks:** ninguna credencial de Supabase se guarda en el repositorio. Cada persona o equipo conecta su propia instancia de Supabase localmente.

---

## Estructura del Monorepo

```text
aloja-kanban/
├── apps/
│   ├── web/          # React + Vite + TypeScript + Tailwind CSS v4 (Atomic Design)
│   └── cli/          # CLI instalable (`aloja`) + instalador de SKILL.md
├── packages/
│   └── shared/       # Tipos, constantes y helpers compartidos
└── supabase/
    ├── config.toml   # Configuración de Edge Functions
    └── functions/    # auth-register y auth-update-username (@supabase/server)
```

---

## 1. Configurar tu propia instancia de Supabase (para forks o despliegues propios)

Si clonaste o hiciste fork de este repositorio, puedes conectar tu propio proyecto gratuito de [Supabase](https://supabase.com):

1. Crea un proyecto nuevo en Supabase y obtén en **Project Settings → API**:
   - **Project URL** (`https://<tu-ref>.supabase.co`)
   - **Publishable Key** (`sb_publishable_...`)
2. Despliega las dos Edge Functions incluidas en `supabase/functions/`:
   ```bash
   npx supabase login
   npx supabase link --project-ref <TU_PROJECT_REF>
   npx supabase functions deploy auth-register --no-verify-jwt
   npx supabase functions deploy auth-update-username
   ```
3. Aplica el esquema SQL de tablas (`profiles`, `projects`, `project_members`, `board_columns`, `tags`, `stories`, `story_tags`, `story_attachments`), políticas RLS y buckets de Storage (`avatars` público y `story-attachments` privado).

> **Seguridad:** Nunca subas tu `Secret Key` ni contraseñas de Postgres al repositorio. Tanto la web como la CLI usan únicamente la `Project URL` y la `Publishable Key`, protegidas por Row Level Security (RLS) y el JWT de cada usuario.

---

## 2. Levantar la aplicación Web en local

1. Copia el archivo de ejemplo de variables de entorno:
   ```bash
   cp apps/web/.env.example apps/web/.env
   ```
2. Completa `apps/web/.env` con tu instancia de Supabase:
   ```env
   VITE_SUPABASE_URL=https://TU_PROYECTO.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_TU_KEY
   ```
3. Instala dependencias y ejecuta el servidor de desarrollo:
   ```bash
   npm install
   npm run dev
   ```
4. Abre `http://localhost:5173`.

---

## Despliegue de la Web en Vercel

El repositorio ya incluye [vercel.json](./vercel.json) configurado para compilar el monorepo directamente desde la raíz (`apps/web/dist`) con soporte SPA.

1. Importa el repositorio en [Vercel](https://vercel.com) (deja el **Root Directory** en la raíz `./`).
2. Agrega estas 2 variables de entorno en **Settings → Environment Variables**:
   - `VITE_SUPABASE_URL` = `https://TU_PROYECTO.supabase.co`
   - `VITE_SUPABASE_PUBLISHABLE_KEY` = `sb_publishable_TU_KEY`
3. Haz clic en **Deploy**.

---

## 3. Instalar y usar la CLI (`aloja`)

### Opción A — Instalar con un comando desde GitHub (CLI + Skill global)
```bash
npm install -g https://github.com/danimtx/aloja-kanban/archive/refs/heads/main.tar.gz
```
Al instalarse, el `postinstall` instala automáticamente la Skill (`SKILL.md`) de forma global en `~/.agents/skills/aloja-kanban/SKILL.md` (y en `~/.claude/skills` / `~/.cursor/skills` si existen).

### Opción B — Instalar localmente desde este repositorio
```bash
npm install
npm run build:cli
npm link --workspace=@aloja/cli
```

### Configuración inicial + Instalación de la Skill para Agentes IA

Ejecuta el asistente interactivo:

```bash
aloja setup
```

El asistente te guiará paso a paso:
1. **Conexión a Supabase:** te pedirá tu `Supabase URL` y `Publishable Key` y las guardará localmente en `~/.aloja-kanban/config.json` *(también puedes usar las variables de entorno `ALOJA_SUPABASE_URL` y `ALOJA_SUPABASE_KEY`)*.
2. **Inicio de sesión:** ingresa tu `usuario` y `contraseña` (sesión guardada en `~/.aloja-kanban/session.json`).
3. **Skill para Agentes IA (`SKILL.md`):** te preguntará si deseas instalarla de forma:
   - **Global** (`~/.agents/skills/aloja-kanban/SKILL.md`, y opcionalmente `.claude/skills` o `.cursor/skills`) para usarla en cualquier repositorio.
   - **De proyecto** (`./.agents/skills/aloja-kanban/SKILL.md`) solo en la carpeta actual, vinculando además `.aloja-kanban.json` con tu proyecto Kanban.

También puedes instalar o actualizar la skill en cualquier momento con:

```bash
aloja skill install                # interactivo (pregunta Global vs Proyecto)
aloja skill install --global       # directo global
aloja skill install --project      # directo en el proyecto actual
```

---

## Comandos principales de la CLI

Todos los comandos soportan `--json` para integrarse con agentes de IA o scripts.

```bash
# Sesión y configuración
aloja setup
aloja config --show
aloja login
aloja logout
aloja whoami --json

# Proyectos y columnas
aloja projects list --json
aloja projects use APP --local     # guarda .aloja-kanban.json en el repo actual
aloja projects use APP --global    # guarda proyecto por defecto global
aloja columns list --json

# Historias de Usuario (HUs)
aloja stories list --mine --json
aloja stories list --column todo --priority high --search "login" --json
aloja stories get APP-12 --json    # incluye criterios y URLs firmadas de imágenes

aloja stories create \
  --title "Agregar filtro por etiquetas" \
  --description "Como usuario quiero filtrar tarjetas por tag" \
  --priority medium \
  --column todo \
  --assignee juan \
  --due 2026-05-01 \
  --criteria "Filtro visible en cabecera" \
  --json

aloja stories edit APP-12 --priority high --check 1 --json
aloja stories assign APP-12 maria --json
aloja stories move APP-12 in-review --json
```

---

## Scripts del monorepo

```bash
npm run dev         # Levanta la web (Vite)
npm run build       # Compila web + CLI
npm run build:web   # Compila solo la web
npm run build:cli   # Compila solo la CLI (bundle autocontenido en apps/cli/dist/index.js)
npm run typecheck   # Verifica TypeScript en web y CLI
```
