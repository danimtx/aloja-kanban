import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { usernameToEmail, type Profile, type Project } from '@aloja/shared';
import {
  clearSession,
  readSession,
  resolveActiveProjectKey,
  resolveConfig,
  writeSession,
} from './config.js';

export interface AuthContext {
  supabase: SupabaseClient;
  userId: string;
  profile: Profile;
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
  const session = readSession();
  if (!session) {
    throw new Error('No has iniciado sesión. Ejecuta `aloja login` o `aloja setup`.');
  }

  const supabase = createBaseSupabaseClient();
  const { data, error } = await supabase.auth.setSession({
    access_token: session.access_token,
    refresh_token: session.refresh_token,
  });

  if (error || !data.session || !data.user) {
    clearSession();
    throw new Error('Tu sesión expiró o es inválida. Inicia sesión de nuevo con `aloja login`.');
  }

  // Persist refreshed tokens if Supabase rotated them
  if (
    data.session.access_token !== session.access_token ||
    data.session.refresh_token !== session.refresh_token
  ) {
    writeSession({
      ...session,
      access_token: data.session.access_token,
      refresh_token: data.session.refresh_token,
      saved_at: new Date().toISOString(),
    });
  }

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', data.user.id)
    .single();

  if (profileError || !profile) {
    throw new Error(profileError?.message || 'No se pudo cargar tu perfil.');
  }

  return {
    supabase,
    userId: data.user.id,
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
