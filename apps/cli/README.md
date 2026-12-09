# @aloja/cli (`aloja`)

CLI de **Aloja Kanban** para humanos y agentes de IA.

## Inicio rápido

```bash
# 1. Configurar Supabase, iniciar sesión e instalar la Skill (Global o Proyecto)
aloja setup

# 2. Ver tus proyectos y seleccionar uno
aloja projects list
aloja projects use <KEY> --local

# 3. Ver y mover Historias de Usuario
aloja stories list --mine
aloja stories get <CODE> --json
aloja stories move <CODE> in-progress --json
```

## Variables de entorno opcionales

En lugar de guardar la conexión en `~/.aloja-kanban/config.json`, puedes exportar:

- `ALOJA_SUPABASE_URL`
- `ALOJA_SUPABASE_KEY`
- `ALOJA_PROJECT`

## Instalar solo la Skill para agentes de IA

```bash
aloja skill install            # pregunta Global o Proyecto
aloja skill install --global
aloja skill install --project
```
