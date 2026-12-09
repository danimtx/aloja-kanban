import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { usernameToEmail, type Profile } from '@aloja/shared';
import { callEdgeFunction, supabase } from '@/lib/supabase';
import { optimizeImageFile } from '@/lib/imageOptimizer';

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  signIn: (username: string, password: string, specialty?: string) => Promise<void>;
  signUp: (
    username: string,
    password: string,
    displayName?: string,
    specialty?: string,
  ) => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  updateUsername: (newUsername: string) => Promise<void>;
  updateDisplayName: (displayName: string) => Promise<void>;
  updateSpecialty: (specialty: string | null) => Promise<void>;
  updatePassword: (newPassword: string) => Promise<void>;
  uploadAvatar: (file: File) => Promise<string>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchProfile = useCallback(async (userId: string) => {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();
    if (!error && data) {
      setProfile(data as Profile);
    }
  }, []);

  useEffect(() => {
    let mounted = true;

    supabase.auth.getSession().then(async ({ data }) => {
      if (!mounted) return;
      setSession(data.session);
      if (data.session?.user) {
        await fetchProfile(data.session.user.id);
      }
      if (mounted) setLoading(false);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      if (nextSession?.user) {
        void fetchProfile(nextSession.user.id);
      } else {
        setProfile(null);
      }
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, [fetchProfile]);

  const signIn = useCallback(
    async (username: string, password: string, specialty?: string) => {
      const email = usernameToEmail(username);
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (error) {
        throw new Error(
          error.message.toLowerCase().includes('invalid')
            ? 'Usuario o contraseña incorrectos.'
            : error.message,
        );
      }
      if (data.user) {
        if (specialty) {
          await supabase
            .from('profiles')
            .update({ specialty })
            .eq('id', data.user.id);
        }
        await fetchProfile(data.user.id);
      }
    },
    [fetchProfile],
  );

  const signUp = useCallback(
    async (
      username: string,
      password: string,
      displayName?: string,
      specialty?: string,
    ) => {
      await callEdgeFunction('auth-register', {
        username: username.trim().toLowerCase(),
        password,
        displayName: displayName?.trim() || undefined,
      });
      await signIn(username, password, specialty);
    },
    [signIn],
  );

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    setProfile(null);
    setSession(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (session?.user) {
      await fetchProfile(session.user.id);
    }
  }, [session, fetchProfile]);

  const updateUsername = useCallback(
    async (newUsername: string) => {
      if (!session?.access_token) throw new Error('Sesión no válida');
      await callEdgeFunction(
        'auth-update-username',
        { username: newUsername.trim().toLowerCase() },
        session.access_token,
      );
      await supabase.auth.refreshSession();
      await fetchProfile(session.user.id);
    },
    [session, fetchProfile],
  );

  const updateDisplayName = useCallback(
    async (displayName: string) => {
      if (!session?.user) throw new Error('Sesión no válida');
      const { error } = await supabase
        .from('profiles')
        .update({ display_name: displayName.trim() || null })
        .eq('id', session.user.id);
      if (error) throw new Error(error.message);
      await fetchProfile(session.user.id);
    },
    [session, fetchProfile],
  );

  const updateSpecialty = useCallback(
    async (specialty: string | null) => {
      if (!session?.user) throw new Error('Sesión no válida');
      const { error } = await supabase
        .from('profiles')
        .update({ specialty: specialty || null })
        .eq('id', session.user.id);
      if (error) throw new Error(error.message);
      await fetchProfile(session.user.id);
    },
    [session, fetchProfile],
  );

  const updatePassword = useCallback(async (newPassword: string) => {
    if (newPassword.length < 6) {
      throw new Error('La contraseña debe tener al menos 6 caracteres.');
    }
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) throw new Error(error.message);
  }, []);

  const uploadAvatar = useCallback(
    async (file: File) => {
      if (!session?.user) throw new Error('Sesión no válida');
      const optimized = await optimizeImageFile(file, {
        maxDimension: 512,
        quality: 0.82,
      });
      const ext = optimized.name.split('.').pop()?.toLowerCase() || 'webp';
      const filePath = `${session.user.id}/avatar.${ext}`;
      const { error: uploadErr } = await supabase.storage
        .from('avatars')
        .upload(filePath, optimized, {
          upsert: true,
          contentType: optimized.type,
        });
      if (uploadErr) throw new Error(uploadErr.message);

      const { data: pub } = supabase.storage.from('avatars').getPublicUrl(filePath);
      const avatarUrl = `${pub.publicUrl}?t=${Date.now()}`;

      const { error: profErr } = await supabase
        .from('profiles')
        .update({ avatar_url: avatarUrl })
        .eq('id', session.user.id);
      if (profErr) throw new Error(profErr.message);

      await fetchProfile(session.user.id);
      return avatarUrl;
    },
    [session, fetchProfile],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      profile,
      loading,
      signIn,
      signUp,
      signOut,
      refreshProfile,
      updateUsername,
      updateDisplayName,
      updateSpecialty,
      updatePassword,
      uploadAvatar,
    }),
    [
      session,
      profile,
      loading,
      signIn,
      signUp,
      signOut,
      refreshProfile,
      updateUsername,
      updateDisplayName,
      updateSpecialty,
      updatePassword,
      uploadAvatar,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return ctx;
}
