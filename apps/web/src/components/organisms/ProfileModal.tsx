import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { Camera, Check } from 'lucide-react';
import { USER_SPECIALTIES, USERNAME_REGEX } from '@aloja/shared';
import { useAuth } from '@/hooks/useAuth';
import { Avatar } from '@/components/atoms/Avatar';
import { Button } from '@/components/atoms/Button';
import { CustomSelect, type SelectOption } from '@/components/atoms/CustomSelect';
import { Input } from '@/components/atoms/Input';
import { Modal } from '@/components/atoms/Modal';
import { FormField } from '@/components/molecules/FormField';

interface ProfileModalProps {
  open: boolean;
  onClose: () => void;
}

const SPECIALTY_OPTIONS: SelectOption[] = [
  { value: '', label: 'Sin rol técnico' },
  ...USER_SPECIALTIES.map((s) => ({
    value: s.value,
    label: s.label,
    badgeBg: s.bg,
    badgeText: s.text,
  })),
];

export function ProfileModal({ open, onClose }: ProfileModalProps) {
  const {
    profile,
    updateUsername,
    updateDisplayName,
    updateSpecialty,
    updatePassword,
    uploadAvatar,
  } = useAuth();

  const [username, setUsername] = useState(profile?.username ?? '');
  const [displayName, setDisplayName] = useState(profile?.display_name ?? '');
  const [specialty, setSpecialty] = useState(profile?.specialty ?? '');
  const [newPassword, setNewPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !profile) return;
    setUsername(profile.username);
    setDisplayName(profile.display_name ?? '');
    setSpecialty(profile.specialty ?? '');
    setNewPassword('');
    setMessage(null);
    setError(null);
  }, [open, profile]);

  if (!profile) return null;

  const handleAvatarChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setMessage(null);
    setUploadingAvatar(true);
    try {
      await uploadAvatar(file);
      setMessage('Foto optimizada (WebP) y actualizada.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo subir la imagen.');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);

    const cleanUser = username.trim().toLowerCase();
    if (!USERNAME_REGEX.test(cleanUser)) {
      setError('El usuario debe tener 3-30 caracteres (a-z, 0-9, ., _ o -).');
      return;
    }

    setSaving(true);
    try {
      if (cleanUser !== profile.username) {
        await updateUsername(cleanUser);
      }
      if (displayName.trim() !== (profile.display_name ?? '')) {
        await updateDisplayName(displayName);
      }
      if ((specialty || null) !== (profile.specialty ?? null)) {
        await updateSpecialty(specialty || null);
      }
      if (newPassword.trim()) {
        await updatePassword(newPassword.trim());
        setNewPassword('');
      }
      setMessage('Perfil actualizado correctamente.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al guardar cambios.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Mi perfil"
      subtitle={`Permiso: ${profile.role === 'admin' ? 'Administrador' : 'Miembro'}`}
      maxWidthClass="w-[min(92vw,480px)]"
    >
      <div className="space-y-6">
        {/* Avatar Upload */}
        <div className="flex items-center gap-4 rounded-xl border border-[#26262e] bg-[#121216] p-4">
          <Avatar
            src={profile.avatar_url}
            name={profile.display_name || profile.username}
            size="lg"
          />
          <div className="flex-1">
            <p className="text-sm font-semibold text-[#f4f4f5]">
              {profile.display_name || profile.username}
            </p>
            <p className="text-xs text-[#71717a]">@{profile.username}</p>
            <label className="mt-2 inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#2c2c35] bg-[#1d1d22] px-3 py-1.5 text-xs font-medium text-[#e4e4e7] transition-colors hover:border-[#a3e635] hover:text-[#a3e635]">
              <Camera className="h-3.5 w-3.5" />
              {uploadingAvatar ? 'Optimizando y subiendo...' : 'Cambiar foto'}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={handleAvatarChange}
                disabled={uploadingAvatar}
                className="sr-only"
              />
            </label>
          </div>
        </div>

        <form onSubmit={handleSaveProfile} className="space-y-4">
          <FormField
            id="profile-username"
            label="Nombre de usuario"
            hint="Se usa para iniciar sesión en la Web y en la CLI."
            required
          >
            <Input
              id="profile-username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              required
            />
          </FormField>

          <FormField id="profile-display-name" label="Nombre visible">
            <Input
              id="profile-display-name"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Tu nombre en el tablero"
            />
          </FormField>

          <FormField id="profile-specialty" label="Rol técnico">
            <CustomSelect
              id="profile-specialty"
              value={specialty}
              onChange={setSpecialty}
              options={SPECIALTY_OPTIONS}
              placeholder="Selecciona tu especialidad"
            />
          </FormField>

          <FormField
            id="profile-new-password"
            label="Nueva contraseña (opcional)"
            hint="Déjalo vacío si no deseas cambiarla."
          >
            <Input
              id="profile-new-password"
              type="password"
              autoComplete="new-password"
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Mínimo 6 caracteres"
            />
          </FormField>

          {error ? (
            <p
              role="alert"
              className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300"
            >
              {error}
            </p>
          ) : null}

          {message ? (
            <p className="flex items-center gap-1.5 rounded-lg border border-[#a3e635]/30 bg-[#a3e635]/10 px-3 py-2 text-xs text-[#a3e635]">
              <Check className="h-3.5 w-3.5" />
              {message}
            </p>
          ) : null}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={onClose}>
              Cerrar
            </Button>
            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? 'Guardando...' : 'Guardar cambios'}
            </Button>
          </div>
        </form>
      </div>
    </Modal>
  );
}
