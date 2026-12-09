import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export interface AlojaConfig {
  supabaseUrl: string;
  supabaseKey: string;
  defaultProjectKey?: string;
}

export interface AlojaSession {
  access_token: string;
  refresh_token: string;
  expires_at?: number;
  user_id: string;
  username: string;
  saved_at: string;
}

export interface LocalProjectConfig {
  projectKey: string;
}

const CONFIG_DIR = path.join(os.homedir(), '.aloja-kanban');
const CONFIG_FILE = path.join(CONFIG_DIR, 'config.json');
const SESSION_FILE = path.join(CONFIG_DIR, 'session.json');
const LOCAL_PROJECT_FILE = '.aloja-kanban.json';

function ensureConfigDir(): void {
  if (!fs.existsSync(CONFIG_DIR)) {
    fs.mkdirSync(CONFIG_DIR, { recursive: true, mode: 0o700 });
  }
}

export function getConfigDir(): string {
  return CONFIG_DIR;
}

export function readStoredConfig(): Partial<AlojaConfig> {
  if (!fs.existsSync(CONFIG_FILE)) return {};
  try {
    return JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8')) as Partial<AlojaConfig>;
  } catch {
    return {};
  }
}

export function writeStoredConfig(patch: Partial<AlojaConfig>): AlojaConfig {
  ensureConfigDir();
  const current = readStoredConfig();
  const next: AlojaConfig = {
    supabaseUrl: (patch.supabaseUrl ?? current.supabaseUrl ?? '').trim().replace(/\/+$/, ''),
    supabaseKey: (patch.supabaseKey ?? current.supabaseKey ?? '').trim(),
    defaultProjectKey: patch.defaultProjectKey ?? current.defaultProjectKey,
  };
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(next, null, 2) + '\n', {
    encoding: 'utf8',
    mode: 0o600,
  });
  return next;
}

export function resolveConfig(): AlojaConfig | null {
  const stored = readStoredConfig();
  const supabaseUrl = (
    process.env.ALOJA_SUPABASE_URL ||
    process.env.VITE_SUPABASE_URL ||
    stored.supabaseUrl ||
    ''
  )
    .trim()
    .replace(/\/+$/, '');

  const supabaseKey = (
    process.env.ALOJA_SUPABASE_KEY ||
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    stored.supabaseKey ||
    ''
  ).trim();

  if (!supabaseUrl || !supabaseKey) return null;

  return {
    supabaseUrl,
    supabaseKey,
    defaultProjectKey: stored.defaultProjectKey,
  };
}

export function readSession(): AlojaSession | null {
  if (!fs.existsSync(SESSION_FILE)) return null;
  try {
    return JSON.parse(fs.readFileSync(SESSION_FILE, 'utf8')) as AlojaSession;
  } catch {
    return null;
  }
}

export function writeSession(session: AlojaSession): void {
  ensureConfigDir();
  const tmpFile = `${SESSION_FILE}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(session, null, 2) + '\n', {
    encoding: 'utf8',
    mode: 0o600,
  });
  fs.renameSync(tmpFile, SESSION_FILE);
}

export function clearSession(): void {
  if (fs.existsSync(SESSION_FILE)) {
    fs.unlinkSync(SESSION_FILE);
  }
}

export function findLocalProjectConfig(startDir = process.cwd()): {
  filePath: string;
  config: LocalProjectConfig;
} | null {
  let dir = path.resolve(startDir);
  while (true) {
    const candidate = path.join(dir, LOCAL_PROJECT_FILE);
    if (fs.existsSync(candidate)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(candidate, 'utf8')) as LocalProjectConfig;
        if (parsed.projectKey) {
          return { filePath: candidate, config: parsed };
        }
      } catch {
        // Ignore malformed local file and keep searching
      }
    }
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return null;
}

export function writeLocalProjectConfig(projectKey: string, targetDir = process.cwd()): string {
  const filePath = path.join(path.resolve(targetDir), LOCAL_PROJECT_FILE);
  const payload: LocalProjectConfig = { projectKey: projectKey.trim().toUpperCase() };
  fs.writeFileSync(filePath, JSON.stringify(payload, null, 2) + '\n', 'utf8');
  return filePath;
}

export function resolveActiveProjectKey(explicitKey?: string): string | null {
  if (explicitKey?.trim()) return explicitKey.trim().toUpperCase();
  if (process.env.ALOJA_PROJECT?.trim()) return process.env.ALOJA_PROJECT.trim().toUpperCase();

  const local = findLocalProjectConfig();
  if (local?.config.projectKey) return local.config.projectKey.toUpperCase();

  const stored = readStoredConfig();
  if (stored.defaultProjectKey) return stored.defaultProjectKey.toUpperCase();

  return null;
}
