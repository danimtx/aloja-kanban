import { useEffect, useState, type FormEvent } from 'react';
import { PROJECT_COLOR_PRESETS, type Project } from '@aloja/shared';
import { Button } from '@/components/atoms/Button';
import { Input, Textarea } from '@/components/atoms/Input';
import { Modal } from '@/components/atoms/Modal';
import { FormField } from '@/components/molecules/FormField';

interface ProjectModalProps {
  open: boolean;
  onClose: () => void;
  project?: Project | null;
  onSubmit: (input: {
    id?: string;
    name: string;
    key: string;
    description: string;
    color: string;
    includeCreator: boolean;
  }) => Promise<void>;
}

export function ProjectModal({
  open,
  onClose,
  project,
  onSubmit,
}: ProjectModalProps) {
  const isEditing = Boolean(project);
  const [name, setName] = useState('');
  const [key, setKey] = useState('');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState(PROJECT_COLOR_PRESETS[0]);
  const [includeCreator, setIncludeCreator] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (project) {
      setName(project.name);
      setKey(project.key);
      setDescription(project.description ?? '');
      setColor(project.color || PROJECT_COLOR_PRESETS[0]);
      setIncludeCreator(true);
    } else {
      setName('');
      setKey('');
      setDescription('');
      setColor(PROJECT_COLOR_PRESETS[0]);
      setIncludeCreator(true);
    }
  }, [open, project]);

  const handleNameChange = (val: string) => {
    setName(val);
    if (!isEditing && !key) {
      const autoKey = val
        .replace(/[^a-zA-Z0-9]/g, '')
        .slice(0, 4)
        .toUpperCase();
      if (autoKey.length >= 2) setKey(autoKey);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleanKey = key.trim().toUpperCase();
    if (!/^[A-Z0-9]{2,10}$/.test(cleanKey)) {
      setError('La clave debe tener 2-10 letras mayúsculas o números (ej. KAN).');
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit({
        id: project?.id,
        name: name.trim(),
        key: cleanKey,
        description,
        color,
        includeCreator,
      });
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo guardar el proyecto.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEditing ? 'Editar proyecto' : 'Nuevo proyecto'}
      subtitle={
        isEditing
          ? 'Actualiza el nombre, clave, descripción o color del proyecto.'
          : 'Se crearán automáticamente las 4 columnas base y etiquetas iniciales.'
      }
      maxWidthClass="w-[min(92vw,460px)]"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <FormField id="proj-name" label="Nombre del proyecto" required>
          <Input
            id="proj-name"
            required
            placeholder="ej. Aloja Web App"
            value={name}
            onChange={(e) => handleNameChange(e.target.value)}
          />
        </FormField>

        <FormField
          id="proj-key"
          label="Clave (prefijo de HUs)"
          hint="Ej. KAN generará códigos KAN-1, KAN-2..."
          required
        >
          <Input
            id="proj-key"
            required
            maxLength={10}
            className="font-mono uppercase"
            placeholder="KAN"
            value={key}
            onChange={(e) => setKey(e.target.value.toUpperCase())}
          />
        </FormField>

        <FormField id="proj-desc" label="Descripción (opcional)">
          <Textarea
            id="proj-desc"
            rows={2}
            placeholder="Objetivo breve del tablero..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </FormField>

        <div className="space-y-1.5">
          <span className="block text-xs font-medium text-[#d4d4d8]">
            Color identificador
          </span>
          <div className="flex items-center gap-2">
            {PROJECT_COLOR_PRESETS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                aria-label={`Color ${c}`}
                style={{ backgroundColor: c }}
                className={`h-7 w-7 cursor-pointer rounded-full transition-transform ${
                  color === c
                    ? 'scale-110 ring-2 ring-white ring-offset-2 ring-offset-[#16161a]'
                    : 'opacity-75 hover:opacity-100'
                }`}
              />
            ))}
          </div>
        </div>

        {!isEditing ? (
          <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[#26262e] bg-[#121216] p-3">
            <input
              type="checkbox"
              checked={includeCreator}
              onChange={(e) => setIncludeCreator(e.target.checked)}
              className="mt-0.5 h-4 w-4 cursor-pointer accent-[#a3e635]"
            />
            <span className="text-xs leading-snug text-[#d4d4d8]">
              <strong className="block font-medium text-[#f4f4f5]">
                Añadirme como integrante del proyecto
              </strong>
              <span className="text-[11px] text-[#71717a]">
                Desmárcalo si solo estás creando el tablero para otro equipo y no quieres aparecer como miembro asignado.
              </span>
            </span>
          </label>
        ) : null}

        {error ? (
          <p
            role="alert"
            className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300"
          >
            {error}
          </p>
        ) : null}

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" variant="primary" disabled={submitting}>
            {submitting
              ? 'Guardando...'
              : isEditing
                ? 'Guardar cambios'
                : 'Crear proyecto'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
