import { useState, type FormEvent } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { USER_SPECIALTIES, USERNAME_REGEX } from '@aloja/shared';
import { useAuth } from '@/hooks/useAuth';
import { AlojaLogo } from '@/components/atoms/AlojaLogo';
import { Button } from '@/components/atoms/Button';
import { CustomSelect, type SelectOption } from '@/components/atoms/CustomSelect';
import { Input } from '@/components/atoms/Input';
import { FormField } from '@/components/molecules/FormField';

export function AuthPage() {
  const { signIn, signUp } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [specialty, setSpecialty] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const specialtyOptions: SelectOption[] = [
    { value: '', label: 'Seleccionar rol (opcional)' },
    ...USER_SPECIALTIES.map((s) => ({
      value: s.value,
      label: s.label,
      badgeBg: s.bg,
      badgeText: s.text,
    })),
  ];

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanUser = username.trim().toLowerCase();
    if (!USERNAME_REGEX.test(cleanUser)) {
      setError('El usuario debe tener 3-30 caracteres (a-z, 0-9, ., _ o -).');
      return;
    }
    if (password.length < 6) {
      setError('La contraseña debe tener al menos 6 caracteres.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'login') {
        await signIn(cleanUser, password);
      } else {
        await signUp(cleanUser, password, displayName, specialty || undefined);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ocurrió un error al autenticar.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="flex min-h-dvh items-center justify-center bg-[#0d0d0f] px-4 py-10">
      <div className="w-full max-w-sm rounded-2xl border border-[#26262e] bg-[#141418] p-7 shadow-2xl shadow-black/60">
        {/* Brand */}
        <div className="mb-6 flex items-center gap-3">
          <AlojaLogo className="h-10 w-10" />
          <div>
            <h1 className="text-lg font-bold tracking-tight text-[#f4f4f5]">
              Aloja Kanban
            </h1>
            <p className="text-xs text-[#a1a1aa]">
              Historias de Usuario · Humanos &amp; Agentes IA
            </p>
          </div>
        </div>

        {/* Mode Switch */}
        <div
          role="tablist"
          aria-label="Modo de acceso"
          className="mb-6 grid grid-cols-2 rounded-lg border border-[#24242b] bg-[#0e0e11] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className={`cursor-pointer rounded-md py-1.5 text-xs font-semibold transition-colors ${
              mode === 'login'
                ? 'bg-[#222229] text-[#f4f4f5]'
                : 'text-[#71717a] hover:text-[#d4d4d8]'
            }`}
          >
            Iniciar sesión
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'register'}
            onClick={() => {
              setMode('register');
              setError(null);
            }}
            className={`cursor-pointer rounded-md py-1.5 text-xs font-semibold transition-colors ${
              mode === 'register'
                ? 'bg-[#222229] text-[#f4f4f5]'
                : 'text-[#71717a] hover:text-[#d4d4d8]'
            }`}
          >
            Crear cuenta
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <FormField
            id="auth-username"
            label="Nombre de usuario"
            required
            hint={
              mode === 'register'
                ? 'Minúsculas, números, punto, guion o guion bajo (3-30).'
                : undefined
            }
          >
            <Input
              id="auth-username"
              name="username"
              type="text"
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="next"
              required
              placeholder="ej. carlos.dev"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
          </FormField>

          {mode === 'register' ? (
            <>
              <FormField id="auth-display-name" label="Nombre visible (opcional)">
                <Input
                  id="auth-display-name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  enterKeyHint="next"
                  placeholder="ej. Carlos Méndez"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                />
              </FormField>

              <FormField id="auth-specialty" label="Rol técnico (opcional)">
                <CustomSelect
                  id="auth-specialty"
                  value={specialty}
                  onChange={setSpecialty}
                  options={specialtyOptions}
                  placeholder="Seleccionar rol (opcional)"
                />
              </FormField>
            </>
          ) : null}

          <FormField id="auth-password" label="Contraseña" required>
            <div className="relative">
              <Input
                id="auth-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                enterKeyHint="done"
                required
                minLength={6}
                placeholder="Mínimo 6 caracteres"
                className="pr-10"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer text-[#71717a] hover:text-[#f4f4f5]"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </FormField>

          {error ? (
            <div
              role="alert"
              className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300"
            >
              {error}
            </div>
          ) : null}

          <Button
            type="submit"
            variant="primary"
            size="lg"
            disabled={submitting}
            className="w-full"
          >
            {submitting
              ? 'Procesando...'
              : mode === 'login'
                ? 'Iniciar sesión'
                : 'Crear cuenta'}
          </Button>
        </form>
      </div>
    </main>
  );
}
