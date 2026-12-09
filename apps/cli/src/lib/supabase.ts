import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { usernameToEmail, type Profile, type Project } from '@aloja/shared';
import {
  clearSession,
  readSession,
  resolveActiveProjectKey,
  resolveConfig,
  writeSession,
  type AlojaSession,
} from './config.js';

export interface AuthContext {
  supabase: SupabaseClient;
  userId: string;
  profile: Profile;
}

function getJwtExp(token: string): number | null {
  try {
    const parts = token.split('.');
    if (parts.length < 2) return null;
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')) as {
      exp?: number;
    };
    return typeof payload.exp === 'number' ? payload.exp : null;
  } catch {
    return null;
  }
}

function isTokenExpiringSoon(session: AlojaSession, bufferSeconds = 120): boolean {
  const exp = session.expires_at ?? getJwtExp(session.access_token);
  if (!exp) return true;
  const nowSec = Math.floor(Date.now() / 1000);
  return exp - nowSec <= bufferSeconds;
}

function isAuthInvalidError(err: { status?: number; code?: string; message?: string } | null): boolean {
  if (!err) return false;
  const msg = (err.message || '').toLowerCase();
  const code = (err.code || '').toLowerCase();
  if (
    code.includes('refresh_token') ||
    code.includes('invalid_grant') ||
    code.includes('session_not_found') ||
    msg.includes('refresh token') ||
    msg.includes('invalid grant') ||
    msg.includes('already used')
  ) {
    return true;
  }
  return err.status === 400 || err.status === 401;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function createBaseSupabaseClient(): SupabaseClient {
  const config = resolveConfig();
  if (!config) {
    throw new Error(
      'Aloja CLI no está configurada. Ejecuta `aloja setup` o `aloja config` para ingresar tu Supabase URL y Publishable Key.'
    );
  }

  return createClient(config.supabaseUrl, config.supabaseKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

export async function signInWithUsername(
  username: string,
  password: string
): Promise<AuthContext> {
  const supabase = createBaseSupabaseClient();
  const normalized = username.trim().toLowerCase();
  const email = usernameToEmail(normalized);

  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error || !data.session || !data.user) {
    throw new Error(error?.message || 'Credenciales inválidas.');
  }

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', data.user.id)
    .single();

  if (profileError || !profile) {
    throw new Error(profileError?.message || 'No se pudo cargar el perfil del usuario.');
  }

  writeSession({
    access_token: data.session.access_token,
    refresh_token: data.session.refresh_token,
    expires_at: data.session.expires_at ?? getJwtExp(data.session.access_token) ?? undefined,
    user_id: data.user.id,
    username: (profile as Profile).username,
    saved_at: new Date().toISOString(),
  });

  return {
    supabase,
    userId: data.user.id,
    profile: profile as Profile,
  };
}

export async function requireAuth(): Promise<AuthContext> {
  let session = readSession();
  if (!session) {
    throw new Error('No has iniciado sesión. Ejecuta `aloja login` o `aloja setup`.');
  }

  const supabase = createBaseSupabaseClient();

  let activeSession: {
    access_token: string;
    refresh_token: string;
    expires_at?: number;
  } | null = null;
  let activeUserId: string | null = null;

  if (isTokenExpiringSoon(session)) {
    // Proactively refresh using refresh_token (stays logged in indefinitely)
    const { data, error } = await supabase.auth.refreshSession({
      refresh_token: session.refresh_token,
    });

    if (data.session && data.user) {
      activeSession = data.session;
      activeUserId = data.user.id;
      writeSession({
        ...session,
        access_token: data.session.access_token,
        refresh_token: data.session.refresh_token,
        expires_at: data.session.expires_at ?? getJwtExp(data.session.access_token) ?? undefined,
        saved_at: new Date().toISOString(),
      });
    } else {
      // Check if another concurrent CLI process (e.g. parallel AI agent call) already refreshed the token
      await sleep(200);
      const latestOnDisk = readSession();
      if (latestOnDisk && latestOnDisk.refresh_token !== session.refresh_token) {
        session = latestOnDisk;
        const retry = await supabase.auth.setSession({
          access_token: session.access_token,
          refresh_token: session.refresh_token,
        });
        if (retry.data.session && retry.data.user) {
          activeSession = retry.data.session;
          activeUserId = retry.data.user.id;
        }
      }

      if (!activeSession) {
        if (isAuthInvalidError(error)) {
          clearSession();
          throw new Error(
            'Tu sesión expiró o fue revocada. Inicia sesión de nuevo con `aloja login`.'
          );
        }
        throw new Error(
          `No se pudo renovar la sesión (error temporal de red/servidor): ${error?.message || 'desconocido'}. Reintenta en unos segundos.`
        );
      }
    }
  } else {
    const { data, error } = await supabase.auth.setSession({
      access_token: session.access_token,
      refresh_token: session.refresh_token,
    });

    if (data.session && data.user) {
      activeSession = data.session;
      activeUserId = data.user.id;

      if (
        data.session.access_token !== session.access_token ||
        data.session.refresh_token !== session.refresh_token
      ) {
        writeSession({
          ...session,
          access_token: data.session.access_token,
          refresh_token: data.session.refresh_token,
          expires_at: data.session.expires_at ?? getJwtExp(data.session.access_token) ?? undefined,
          saved_at: new Date().toISOString(),
        });
      }
    } else {
      // Fallback: try explicit refreshSession before giving up
      const refreshed = await supabase.auth.refreshSession({
        refresh_token: session.refresh_token,
      });
      if (refreshed.data.session && refreshed.data.user) {
        activeSession = refreshed.data.session;
        activeUserId = refreshed.data.user.id;
        writeSession({
          ...session,
          access_token: refreshed.data.session.access_token,
          refresh_token: refreshed.data.session.refresh_token,
          expires_at:
            refreshed.data.session.expires_at ??
            getJwtExp(refreshed.data.session.access_token) ??
            undefined,
          saved_at: new Date().toISOString(),
        });
      } else {
        if (isAuthInvalidError(refreshed.error ?? error)) {
          clearSession();
          throw new Error(
            'Tu sesión expiró o es inválida. Inicia sesión de nuevo con `aloja login`.'
          );
        }
        throw new Error(
          `No se pudo validar tu sesión (error temporal): ${(refreshed.error ?? error)?.message || 'desconocido'}.`
        );
      }
    }
  }

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', activeUserId!)
    .single();

  if (profileError || !profile) {
    throw new Error(profileError?.message || 'No se pudo cargar tu perfil.');
  }

  return {
    supabase,
    userId: activeUserId!,
    profile: profile as Profile,
  };
}

export async function requireActiveProject(
  supabase: SupabaseClient,
  explicitKey?: string
): Promise<Project> {
  const key = resolveActiveProjectKey(explicitKey);
  if (!key) {
    throw new Error(
      'No hay un proyecto activo. Usa `aloja projects list` y luego `aloja projects use <KEY>` (o pasa `--project <KEY>`).'
    );
  }

  const { data, error } = await supabase
    .from('projects')
    .select('*')
    .eq('key', key)
    .maybeSingle();

  if (error) {
    throw new Error(`Error al consultar proyecto ${key}: ${error.message}`);
  }
  if (!data) {
    throw new Error(
      `No tienes acceso o no existe el proyecto con clave "${key}". Ejecuta \`aloja projects list\`.`
    );
  }

  return data as Project;
}
